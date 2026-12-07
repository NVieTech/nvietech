-- RAG agent: conversation history for later user-intent analysis.
--   chat_threads   one conversation (the chat until the user clears it)
--   chat_messages  each question and answer, with the searches the agent ran and the sources it cited
--                  (citations keep each source's document id and name, so they outlive the document)
-- Only rag-chat (service role) writes these tables; users can read their own rows.
--
-- Retention: the hourly cleanup deletes idle anonymous users with their documents. Threads outlive them
-- (user_id becomes null), so the conversations stay available for analysis after the user is gone.

-- ---------------------------------------------------------------------------
-- Threads
-- ---------------------------------------------------------------------------
create table public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  -- The first question, shortened.
  title text not null default '' check (char_length(title) <= 200),
  message_count integer not null default 0,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index chat_threads_user_idx on public.chat_threads (user_id, last_message_at desc);
create index chat_threads_created_idx on public.chat_threads (created_at);

alter table public.chat_threads enable row level security;

create policy "Users read own threads"
  on public.chat_threads for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Messages
-- ---------------------------------------------------------------------------
create table public.chat_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  -- Assistant only. steps: [{ name, query? }] in order, the agent's own reading of the question.
  steps jsonb not null default '[]'::jsonb,
  -- Assistant only. citations: every source the searches returned; cited: the source ids the answer used.
  citations jsonb not null default '[]'::jsonb,
  cited integer[] not null default '{}',
  -- Assistant only. grounded = false: it searched and found nothing.
  grounded boolean,
  status text check (status in ('complete', 'error', 'aborted')),
  error text,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  latency_ms integer,
  created_at timestamptz not null default now(),
  check ((role = 'user') = (status is null))
);

create index chat_messages_thread_idx on public.chat_messages (thread_id, id);
create index chat_messages_created_idx on public.chat_messages (created_at);

alter table public.chat_messages enable row level security;

create policy "Users read own messages"
  on public.chat_messages for select to authenticated
  using (exists (
    select 1 from public.chat_threads t
    where t.id = thread_id and t.user_id = (select auth.uid())
  ));

create or replace function public.chat_threads_touch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.chat_threads
  set message_count = message_count + 1,
      last_message_at = greatest(last_message_at, new.created_at)
  where id = new.thread_id;
  return new;
end;
$$;

revoke execute on function public.chat_threads_touch() from public, anon, authenticated;

create trigger chat_messages_touch_thread
  after insert on public.chat_messages
  for each row execute function public.chat_threads_touch();

-- ---------------------------------------------------------------------------
-- Privileges (see 20261208000000_rag_grants.sql: new tables get no API grants by default)
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on table
  public.chat_threads,
  public.chat_messages
to service_role;
grant usage, select on all sequences in schema public to service_role;

grant select on table public.chat_threads, public.chat_messages to authenticated;
revoke all on table public.chat_threads, public.chat_messages from anon;
