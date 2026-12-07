-- RAG agent demo, follow-up:
--   1. Quota refunds for requests that fail on our side.
--   2. Hourly cleanup of idle anonymous users and orphaned uploads, so the global document cap frees up.
--      Files can only be deleted through the Storage API (storage.objects has a delete guard), so pg_cron
--      calls the rag-cleanup Edge Function, which deletes files first and then the user (documents and
--      chunks follow through on delete cascade).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Quota refunds
-- ---------------------------------------------------------------------------
-- p_rules: the rules passed to consume_quotas. p_at: when they were consumed, so the refund lands in the
-- same fixed window even if the request ran past the window boundary.
create or replace function public.refund_quotas(p_rules jsonb, p_at timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.rate_limits rl
  set count = greatest(rl.count - coalesce((rule ->> 'cost')::integer, 1), 0)
  from jsonb_array_elements(p_rules) as rule
  where rl.key = (rule ->> 'key') || ':' || (rule ->> 'window_seconds')
    and rl.window_start = to_timestamp(
      floor(extract(epoch from p_at) / (rule ->> 'window_seconds')::integer) * (rule ->> 'window_seconds')::integer
    );
$$;

revoke execute on function public.refund_quotas(jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.refund_quotas(jsonb, timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- Cleanup candidates
-- ---------------------------------------------------------------------------
-- Anonymous users with no activity for p_ttl_hours. Activity: sign-in, token refresh (an open tab refreshes
-- hourly), a question (usage_log) or an upload.
create or replace function public.rag_stale_anonymous_users(p_ttl_hours integer, p_limit integer)
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  where u.is_anonymous
    and greatest(
      u.created_at,
      coalesce(u.last_sign_in_at, u.created_at),
      coalesce((select max(rt.updated_at) from auth.refresh_tokens rt where rt.user_id = u.id::text), u.created_at),
      coalesce((select max(s.updated_at) from auth.sessions s where s.user_id = u.id), u.created_at),
      coalesce((select max(l.created_at) from public.usage_log l where l.user_id = u.id), u.created_at),
      coalesce((select max(d.created_at) from public.documents d where d.user_id = u.id), u.created_at)
    ) < now() - make_interval(hours => greatest(p_ttl_hours, 1))
  order by u.created_at
  limit least(greatest(p_limit, 1), 500);
$$;

-- Files in rag-docs with no document row: uploads whose ingest call never came or was rejected.
create or replace function public.rag_orphan_objects(p_older_than_minutes integer, p_limit integer)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'rag-docs'
    and o.created_at < now() - make_interval(mins => greatest(p_older_than_minutes, 1))
    and not exists (select 1 from public.documents d where d.storage_path = o.name)
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;

revoke execute on function public.rag_stale_anonymous_users(integer, integer) from public, anon, authenticated;
revoke execute on function public.rag_orphan_objects(integer, integer) from public, anon, authenticated;
grant execute on function public.rag_stale_anonymous_users(integer, integer) to service_role;
grant execute on function public.rag_orphan_objects(integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Schedule
-- ---------------------------------------------------------------------------
-- Reads the function URL and shared secret from Vault, so neither lives in a migration:
--   select vault.create_secret('https://<ref>.supabase.co', 'rag_project_url');
--   select vault.create_secret('<same value as RAG_CLEANUP_SECRET>', 'rag_cleanup_secret');
-- Does nothing until both exist.
create or replace function public.rag_trigger_cleanup()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'rag_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'rag_cleanup_secret';
  if v_url is null or v_secret is null then
    raise log 'rag_trigger_cleanup: vault secrets rag_project_url / rag_cleanup_secret are not set';
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/rag-cleanup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cleanup-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.rag_trigger_cleanup() from public, anon, authenticated;

select cron.schedule('rag-cleanup', '17 * * * *', 'select public.rag_trigger_cleanup()');
