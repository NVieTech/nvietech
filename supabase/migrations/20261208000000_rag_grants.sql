-- Explicit table privileges for the RAG agent.
-- Newer Supabase projects no longer grant the API roles access to new tables in `public` by default, so
-- the earlier migrations worked locally but failed in production with "permission denied for table".
-- RLS still applies to `authenticated`: these grants only let the policies be evaluated.

-- Edge Functions (service role): ingestion, quotas, usage log, cleanup.
grant select, insert, update, delete on table
  public.documents,
  public.chunks,
  public.rate_limits,
  public.usage_log,
  public.rag_settings
to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Signed-in (anonymous) users, scoped by the RLS policies:
--   documents: list, Realtime status updates, delete own · chunks: preview text, hybrid search (security invoker)
grant select, delete on table public.documents to authenticated;
grant select on table public.chunks to authenticated;

-- Internal tables stay closed to clients.
revoke all on table public.rate_limits, public.usage_log, public.rag_settings from anon, authenticated;
revoke all on table public.documents, public.chunks from anon;
