-- RAG agent demo: documents, chunks (pgvector + full-text), hybrid search, quotas, usage log, storage bucket.
-- Ingestion and quota writes happen only through Edge Functions (service role).

create extension if not exists vector with schema extensions;
create extension if not exists unaccent with schema extensions;

-- unaccent() is only STABLE (its dictionary could change); this pinned wrapper is IMMUTABLE so it can
-- feed a generated column.
create or replace function public.rag_unaccent(value text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, value)
$$;

-- ---------------------------------------------------------------------------
-- Settings (tunable without a new migration)
-- ---------------------------------------------------------------------------
create table public.rag_settings (
  key text primary key,
  value integer not null
);

insert into public.rag_settings (key, value) values
  ('max_docs_per_user', 5),
  ('max_docs_global', 300);

alter table public.rag_settings enable row level security;
-- No policies: clients cannot read or write settings.

create or replace function public.rag_setting(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select value from public.rag_settings where key = p_key), p_default);
$$;

-- ---------------------------------------------------------------------------
-- Documents
-- ---------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 255),
  mime text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  storage_path text not null unique,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  chunk_count integer not null default 0,
  page_count integer,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index documents_user_created_idx on public.documents (user_id, created_at desc);

alter table public.documents enable row level security;

create policy "Users read own documents"
  on public.documents for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users delete own documents"
  on public.documents for delete to authenticated
  using (user_id = (select auth.uid()));

-- Per-user and global document caps. The advisory lock serializes concurrent
-- inserts so parallel uploads cannot exceed the caps.
create or replace function public.enforce_document_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('rag_documents_insert'));

  select count(*) into v_count from public.documents where user_id = new.user_id;
  if v_count >= public.rag_setting('max_docs_per_user', 5) then
    raise exception 'USER_DOC_LIMIT' using errcode = 'P0001';
  end if;

  select count(*) into v_count from public.documents;
  if v_count >= public.rag_setting('max_docs_global', 300) then
    raise exception 'GLOBAL_DOC_LIMIT' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger documents_enforce_limits
  before insert on public.documents
  for each row execute function public.enforce_document_limits();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger documents_touch_updated_at
  before update on public.documents
  for each row execute function public.touch_updated_at();

-- Clients follow ingestion status through Realtime (RLS applies).
alter publication supabase_realtime add table public.documents;

-- ---------------------------------------------------------------------------
-- Chunks
-- ---------------------------------------------------------------------------
create table public.chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  user_id uuid not null,
  chunk_index integer not null,
  page integer,
  sheet text,
  row_start integer,
  row_end integer,
  content text not null,
  embedding extensions.vector(768) not null,
  -- Keyword index for BM25. Vietnamese has no Postgres stemmer: 'simple' splits on whitespace
  -- (syllables) and lowercases. Indexed as written and without diacritics, so "hop dong" still
  -- matches "hợp đồng" while accented queries rank exact spellings higher.
  fts tsvector generated always as (
    to_tsvector('simple'::regconfig, content)
      || to_tsvector('simple'::regconfig, public.rag_unaccent(content))
  ) stored
);

-- Search is always scoped to one user (at most a few thousand chunks), so an
-- exact scan over the user's rows is cheap and never misses results the way a
-- post-filtered ANN index can.
create index chunks_user_idx on public.chunks (user_id);
create index chunks_document_idx on public.chunks (document_id);
create index chunks_fts_idx on public.chunks using gin (fts);

alter table public.chunks enable row level security;

create policy "Users read own chunks"
  on public.chunks for select to authenticated
  using (user_id = (select auth.uid()));

-- Hybrid search. Postgres full-text ranking (ts_rank) has no IDF and BM25 extensions (pg_search) are not
-- available on hosted Supabase, so BM25 is computed here in SQL. Search is always scoped to one user's
-- ready chunks (at most a few thousand rows), so scoring every candidate on the fly stays cheap.
-- Runs as the caller, so RLS and auth.uid() scope results to their own data.
--   semantic: cosine similarity >= min_similarity, best 2k candidates
--   keyword:  Okapi BM25 (k1 = 1.2, b = 0.75) over the caller's chunks, best 2k candidates
--   fused:    RRF score = 1/(rrf_k + semantic rank) + 1/(rrf_k + keyword rank); top k returned
create or replace function public.match_chunks_hybrid(
  query_text text,
  query_embedding extensions.vector(768),
  match_count integer default 20,
  min_similarity double precision default 0.5,
  rrf_k integer default 60
)
returns table (
  id bigint,
  document_id uuid,
  document_name text,
  chunk_index integer,
  page integer,
  sheet text,
  row_start integer,
  row_end integer,
  content text,
  similarity double precision,
  keyword_score double precision,
  rrf_score double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select least(greatest(match_count, 1), 50) as k
  ),
  owned as (
    select c.id, c.content, c.fts, c.embedding, length(c.content)::double precision as dl
    from public.chunks c
    join public.documents d on d.id = c.document_id
    where c.user_id = (select auth.uid())
      and d.status = 'ready'
  ),
  semantic as (
    select
      o.id,
      row_number() over (order by o.embedding operator(extensions.<=>) query_embedding) as rank
    from owned o
    where 1 - (o.embedding operator(extensions.<=>) query_embedding) >= min_similarity
    order by o.embedding operator(extensions.<=>) query_embedding
    limit (select k * 2 from params)
  ),
  terms as (
    select distinct t.lexeme
    from unnest(
      tsvector_to_array(
        to_tsvector('simple'::regconfig, coalesce(query_text, ''))
          || to_tsvector('simple'::regconfig, public.rag_unaccent(coalesce(query_text, '')))
      )
    ) as t(lexeme)
  ),
  stats as (
    select count(*)::double precision as n, greatest(avg(o.dl), 1)::double precision as avgdl
    from owned o
  ),
  hits as (
    select o.id, o.dl, t.lexeme, coalesce(array_length(t.positions, 1), 1)::double precision as tf
    from owned o
    cross join lateral unnest(o.fts) as t(lexeme, positions, weights)
    where t.lexeme in (select lexeme from terms)
  ),
  df as (
    select h.lexeme, count(*)::double precision as df
    from hits h
    group by h.lexeme
  ),
  keyword as (
    select
      h.id,
      sum(
        ln(1 + (s.n - f.df + 0.5) / (f.df + 0.5))
          * (h.tf * (1.2 + 1)) / (h.tf + 1.2 * (1 - 0.75 + 0.75 * h.dl / s.avgdl))
      ) as score
    from hits h
    join df f on f.lexeme = h.lexeme
    cross join stats s
    -- No stop-word list: IDF already gives syllables found in most chunks ("của", "và", "là") a near-zero
    -- weight, and a hard df cutoff would drop the key terms of a single-topic document.
    group by h.id
    order by score desc
    limit (select k * 2 from params)
  ),
  keyword_ranked as (
    select kw.id, kw.score, row_number() over (order by kw.score desc) as rank
    from keyword kw
  ),
  fused as (
    select
      coalesce(sm.id, kr.id) as id,
      kr.score as keyword_score,
      (coalesce(1.0 / (rrf_k + sm.rank), 0) + coalesce(1.0 / (rrf_k + kr.rank), 0))::double precision as rrf_score
    from semantic sm
    full outer join keyword_ranked kr on kr.id = sm.id
  )
  select
    c.id,
    c.document_id,
    d.name as document_name,
    c.chunk_index,
    c.page,
    c.sheet,
    c.row_start,
    c.row_end,
    c.content,
    1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity,
    f.keyword_score,
    f.rrf_score
  from fused f
  join public.chunks c on c.id = f.id
  join public.documents d on d.id = c.document_id
  order by f.rrf_score desc, c.id
  limit (select k from params);
$$;

-- ---------------------------------------------------------------------------
-- Quotas (fixed windows)
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;
-- No policies: only the service role touches this table.

-- p_rules: [{ "key": "user:<uid>:chat", "max": 5, "window_seconds": 3600, "cost": 1, "report": true }, ...]
-- Checks every rule first and only increments when all of them pass, so a
-- request blocked by a global limit does not use up the caller's own quota.
create or replace function public.consume_quotas(p_rules jsonb)
returns table (allowed boolean, blocked_key text, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count integer;
  v_report_remaining integer;
  v_report_reset timestamptz;
begin
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;

  create temporary table if not exists _quota_rules (
    key text, max integer, cost integer, window_start timestamptz, reset_at timestamptz, report boolean
  ) on commit drop;
  truncate _quota_rules;

  insert into _quota_rules
  select
    (rule ->> 'key') || ':' || (rule ->> 'window_seconds'),
    (rule ->> 'max')::integer,
    coalesce((rule ->> 'cost')::integer, 1),
    to_timestamp(floor(extract(epoch from now()) / (rule ->> 'window_seconds')::integer) * (rule ->> 'window_seconds')::integer),
    to_timestamp((floor(extract(epoch from now()) / (rule ->> 'window_seconds')::integer) + 1) * (rule ->> 'window_seconds')::integer),
    coalesce((rule ->> 'report')::boolean, false)
  from jsonb_array_elements(p_rules) as rule;

  insert into public.rate_limits (key, window_start, count)
  select q.key, q.window_start, 0 from _quota_rules q
  on conflict (key, window_start) do nothing;

  -- Lock in a stable order to avoid deadlocks between concurrent requests.
  for r in
    select q.*, rl.count as current_count
    from _quota_rules q
    join public.rate_limits rl on rl.key = q.key and rl.window_start = q.window_start
    order by q.key
    for update of rl
  loop
    if r.current_count + r.cost > r.max then
      return query select false, r.key, greatest(r.max - r.current_count, 0), r.reset_at;
      return;
    end if;
    if r.report then
      v_report_remaining := r.max - r.current_count - r.cost;
      v_report_reset := r.reset_at;
    end if;
  end loop;

  update public.rate_limits rl
  set count = rl.count + q.cost
  from _quota_rules q
  where rl.key = q.key and rl.window_start = q.window_start;

  return query select true, null::text, v_report_remaining, v_report_reset;
end;
$$;

-- Read-only peek used to show remaining questions without consuming one.
create or replace function public.peek_quota(p_key text, p_max integer, p_window_seconds integer)
returns table (remaining integer, reset_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    greatest(p_max - coalesce((
      select rl.count from public.rate_limits rl
      where rl.key = p_key || ':' || p_window_seconds
        and rl.window_start = to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds)
    ), 0), 0),
    to_timestamp((floor(extract(epoch from now()) / p_window_seconds) + 1) * p_window_seconds);
$$;

-- ---------------------------------------------------------------------------
-- Usage log (LLM cost tracking + global daily token budget)
-- ---------------------------------------------------------------------------
create table public.usage_log (
  id bigint generated always as identity primary key,
  user_id uuid,
  action text not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  created_at timestamptz not null default now()
);

create index usage_log_created_idx on public.usage_log (created_at);

alter table public.usage_log enable row level security;
-- No policies: service role only.

create or replace function public.rag_tokens_today()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(prompt_tokens + completion_tokens), 0)::bigint
  from public.usage_log
  where created_at >= date_trunc('day', now());
$$;

-- ---------------------------------------------------------------------------
-- Storage: private bucket, one folder per user, object caps
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rag-docs',
  'rag-docs',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'text/plain',
    'text/markdown'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Stops clients from filling storage with files that never become documents.
create or replace function public.rag_storage_has_room(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from storage.objects
      where bucket_id = 'rag-docs' and (storage.foldername(name))[1] = p_user::text)
      < public.rag_setting('max_docs_per_user', 5)
    and
    (select count(*) from storage.objects where bucket_id = 'rag-docs')
      < public.rag_setting('max_docs_global', 300);
$$;

create policy "RAG users upload into own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'rag-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.rag_storage_has_room((select auth.uid()))
  );

create policy "RAG users read own files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'rag-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "RAG users delete own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'rag-docs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Function privileges: internal helpers are service-role only.
-- ---------------------------------------------------------------------------
revoke execute on function public.consume_quotas(jsonb) from public, anon, authenticated;
revoke execute on function public.peek_quota(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.rag_tokens_today() from public, anon, authenticated;
revoke execute on function public.rag_setting(text, integer) from public, anon;
revoke execute on function public.rag_storage_has_room(uuid) from public, anon;
revoke execute on function public.match_chunks_hybrid(text, extensions.vector, integer, double precision, integer) from public, anon;
revoke execute on function public.rag_unaccent(text) from public, anon;

grant execute on function public.consume_quotas(jsonb) to service_role;
grant execute on function public.peek_quota(text, integer, integer) to service_role;
grant execute on function public.rag_tokens_today() to service_role;
grant execute on function public.match_chunks_hybrid(text, extensions.vector, integer, double precision, integer) to authenticated, service_role;
grant execute on function public.rag_unaccent(text) to authenticated, service_role;
grant execute on function public.rag_storage_has_room(uuid) to authenticated, service_role;
grant execute on function public.rag_setting(text, integer) to authenticated, service_role;
