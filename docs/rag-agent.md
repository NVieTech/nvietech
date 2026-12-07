# RAG agent demo (Supabase + Edge Functions + DeepSeek)

Live version of `/demos/rag-agent`: upload internal documents (PDF, DOC, DOCX, XLSX, XLS, CSV, TXT, MD), then ask questions and get answers that cite the passages they came from. Without Supabase env vars the page keeps the original mock workspace.

## Architecture

```
Browser (React)
 ├─ signInAnonymously()                   one anonymous user per browser, data isolated by RLS
 ├─ upload → Storage rag-docs/{uid}/…     private bucket, 10 MB, PDF/Word/Excel/CSV/TXT/MD only
 ├─ POST rag-ingest {storage_path, name}  → 202, then status via Realtime (+ polling fallback)
 └─ POST rag-chat {question, thread_id}   → SSE: meta (citations, quota, threadId) · tool (each search) · delta · done | error

Edge Functions (Deno)
 rag-ingest  auth → quota → download → insert document (DB trigger caps docs)
             → background: parse (unpdf / DOCX XML) → chunk → Gemini embeddings → chunks → ready
 rag-chat    auth → token budget → quota → agent loop (DeepSeek tool calling, streamed):
               search_documents(query) → embed → match_chunks_hybrid (own docs only)
               list_documents()        → names, types, pages
             → cited answer → usage_log (tokens summed over all rounds)
             → chat_threads / chat_messages (conversation record)

Postgres     documents · chunks (pgvector 768 + tsvector) · rate_limits · usage_log · rag_settings
             chat_threads · chat_messages
```

| Piece | Choice |
|---|---|
| LLM | DeepSeek `deepseek-chat` (OpenAI-compatible API, streaming, tool calling) |
| Agent | The model decides when to search and writes its own queries (rewrites follow-ups, splits multi-topic questions). At most `RAG_MAX_SEARCHES` (3) searches and `RAG_MAX_TOOL_ROUNDS` (4) tool rounds per question, then it must answer. Source ids are numbered across searches; a passage found twice keeps its first id. Each search is shown to the user ("Searched your documents: …") |
| Embeddings | Gemini `gemini-embedding-001`, 768 dims, `RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY` |
| PDF parsing | `npm:unpdf` in the Edge Function, page numbers kept for citations |
| DOCX parsing | unzip (`npm:fflate`) and read `word/document.xml`; table rows kept as `cell \| cell` lines |
| DOC parsing | `npm:word-extractor` (Word 97–2003) |
| XLSX / XLS / CSV | SheetJS 0.20.3 (CDN build; the npm 0.18.5 build has a known prototype-pollution issue). Header = fullest of the first 10 rows; rows become `Row N: Column: value; …` and are grouped (~1000 chars) with sheet + row range for citations. Max 20 sheets, 2,000 data rows. CSV: UTF-8, fallback windows-1258 |
| Citations | The model cites as `[[n]]` over `<source id="n">` blocks. A plain `[1]` inside document text (footnotes, legal refs) stays text; unknown ids are dropped |
| Search | Hybrid, over the caller's own chunks (at most about 2,000 rows per user): exact cosine search (similarity ≥ `RAG_MIN_SIMILARITY`) and Okapi BM25 (k1 1.2, b 0.75, computed in SQL since hosted Supabase has no BM25 extension) each give 2k candidates, fused with Reciprocal Rank Fusion (k = 60); top `RAG_MATCH_COUNT` (default 20, max 50) per search go to the model |
| Keyword index | `chunks.fts`: `simple` config (Vietnamese syllables, no stemming), indexed as written and without diacritics (`unaccent`), so "hop dong" finds "hợp đồng" and accented queries rank exact spellings higher |

Code: `supabase/migrations/20261206000000_rag_agent.sql`, `supabase/functions/{rag-ingest,rag-chat,_shared}`, `src/lib/rag/api.ts`, `src/pages/demos/rag/`.

## Conversation record (for intent analysis)

`rag-chat` records every question in `supabase/migrations/20261209000000_rag_threads.sql`'s tables, server-side with the service role, so clients cannot write or alter them (they can only read their own rows).

| Table | Holds |
|---|---|
| `chat_threads` | One conversation: from the first question until the user clears the chat. `title` = first question, `message_count`, `last_message_at` (kept by a trigger) |
| `chat_messages` | Each question (`role = user`) and answer (`role = assistant`): answer text as shown, `steps` (the agent's searches and their queries, in order), `citations` (sources returned, each with `documentId` and `documentName`), `cited` (source ids the answer used), `grounded`, `status` (`complete` / `error` / `aborted`), `error` code, tokens, `latency_ms` |

- The client sends `thread_id` (from the last `meta` event, kept in `sessionStorage` per user so a reload continues the same thread) and gets a new thread when it sends none or one that is not the caller's. "New chat" starts a new thread; nothing is deleted. The empty chat tells users that questions are stored anonymously. An existing thread's history is read from `chat_messages`; the `history` the client sends is only a fallback.
- Recording is best-effort: a failed write goes to the logs and Telegram (`record-*`), and the question is still answered.
- Documents are linked through the answers' `citations`, which copy the document id and name, so the link survives the document being deleted.
- Retention: kept indefinitely. When cleanup deletes an idle anonymous user, their threads stay with `user_id = null`.

Useful starting points:

```sql
-- Questions with the agent's own search queries and whether the answer was found
select m.created_at, m.content as question, a.steps, a.grounded, a.status
from chat_messages m
join lateral (
  select * from chat_messages a where a.thread_id = m.thread_id and a.id > m.id and a.role = 'assistant'
  order by a.id limit 1
) a on true
where m.role = 'user'
order by m.created_at desc;

-- Documents the answers actually used
select c ->> 'documentName' as document, count(*) as times_cited
from chat_messages a
cross join lateral jsonb_array_elements(a.citations) c
where a.role = 'assistant' and (c ->> 'n')::int = any (a.cited)
group by 1 order by times_cited desc;
```

## Limits

All defaults can be changed through Edge Function secrets (see `supabase/functions/.env.example`). The document caps live in the `rag_settings` table.

| Scope | Chat | Upload | Over the limit |
|---|---|---|---|
| Per user | 5 / hour | 10 / hour | 429 |
| Per IP | 20 / hour | 20 / hour | 429 |
| Global | 100 / hour, 500 / day | 30 / hour, 100 / day | 503 "system at capacity" |
| Global LLM tokens | 10M / day (`usage_log`) | | 503 |
| Gemini embedding | 30k tokens / minute, shared by all functions (`GEMINI_EMBED_TPM`) | same | waits, then 503 |
| Documents | 5 per user, 300 total (`rag_settings`) | | 409 / 503 |
| File | 10 MB, PDF ≤ 50 pages, spreadsheet ≤ 2,000 rows, ≤ 120k characters (`RAG_MAX_TEXT_CHARS`), ≤ 120 chunks (`RAG_MAX_CHUNKS`), DOCX/XLSX ≤ 50 MB uncompressed | | `failed` status |

- Failures on our side give the unit back (`refund_quotas`): a chat whose model or embedding call fails, an upload rejected with 5xx or whose processing fails for a reason other than the file itself. 4xx (missing file, duplicate, unreadable file) keeps it.
- Uploads are checked against the per-user document cap before a unit is spent.
- `consume_quotas` checks every bucket first and increments only when all of them pass, so a request blocked by a global limit does not use up the user's own quota.
- **Changing IP or creating new anonymous users:** quotas follow the `user_id`, so a new IP with the same session keeps its quota. A new user is limited by Supabase Auth (`anonymous_users = 10` per IP per hour), optional Turnstile CAPTCHA and the global caps. The global caps are the final protection for cost.
- **Client IP** (`clientIp` in `_shared/auth.ts`): `cf-connecting-ip` first (Cloudflare overwrites it, so callers cannot forge it), then the rightmost `x-forwarded-for` entry, then `x-real-ip`. IPv6 is counted per /64. To confirm what the platform sends, set the secret `RAG_LOG_IP=1`, send a request with a forged `X-Forwarded-For`, check the function logs, then unset it.
- **Cleanup** (`rag-cleanup`, hourly via pg_cron): deletes anonymous users idle for `RAG_ANON_TTL_HOURS` (default 48; activity = sign-in, token refresh, question or upload) with their files, documents and chunks, plus uploaded files that never became a document after 1 hour, and marks documents stuck in `processing` for over 10 minutes (ingest job killed by runtime limits) as `failed` / `TIMED_OUT`. Without it the 300-document global cap fills up for good.
- File caps are sized so one ingest fits the Edge Function wall clock (150 s on the free plan): 120 chunks ≈ 40k embedding tokens, at most one wait for the next `GEMINI_EMBED_TPM` window. Raise `RAG_MAX_CHUNKS` only on a paid plan (400 s) or with a higher embedding quota.
- Scanned (image-only) PDFs have no text layer and fail with a clear message.

## Local development

Requires Docker and the Supabase CLI.

```bash
echo "TURNSTILE_SECRET=1x0000000000000000000000000000000AA" > supabase/.env   # Cloudflare test secret (always passes)
supabase start                      # applies migrations, creates the rag-docs bucket
cp supabase/functions/.env.example supabase/functions/.env   # fill DEEPSEEK_API_KEY, GEMINI_API_KEY
supabase functions serve --env-file supabase/functions/.env

cp .env.example .env.local          # VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY from `supabase status`,
                                    # VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA (test key, matches the secret above)
npm run dev                         # open http://localhost:5173/demos/rag-agent
```

`config.toml` enables captcha, so both Turnstile values are required locally: without them anonymous sign-in fails.

To run cleanup locally, add `RAG_CLEANUP_SECRET` to `supabase/functions/.env` and call it directly (the cron job needs the Vault secrets below):

```bash
curl -X POST http://127.0.0.1:54321/functions/v1/rag-cleanup -H "x-cleanup-secret: <RAG_CLEANUP_SECRET>"
```

## Deploy

Step-by-step checklist with verification and rollback: [rag-deploy-checklist.md](rag-deploy-checklist.md).

```bash
supabase link --project-ref <ref>
supabase db push
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy rag-ingest
supabase functions deploy rag-chat
supabase functions deploy rag-cleanup --no-verify-jwt
```

Cleanup schedule: set `RAG_CLEANUP_SECRET` (any long random string, e.g. `openssl rand -hex 32`) in the function secrets, then store the URL and the same secret in Vault (SQL editor):

```sql
select vault.create_secret('https://<ref>.supabase.co', 'rag_project_url');
select vault.create_secret('<RAG_CLEANUP_SECRET>', 'rag_cleanup_secret');
```

Until both exist the cron job does nothing. Check runs with `select * from cron.job_run_details order by start_time desc limit 5;` and the rag-cleanup function logs.

In the Supabase dashboard:
1. Authentication → Sign In / Providers: enable **Anonymous sign-ins**.
2. Authentication → Rate Limits: set anonymous sign-ins per hour (for example 10).
3. Optional: Authentication → Attack Protection: enable Turnstile, and set `VITE_TURNSTILE_SITE_KEY` for the frontend.
4. Add the site URL (for example `https://nvietech.github.io`) to `ALLOWED_ORIGINS`.

GitHub Pages: add the repository secrets `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and optionally `VITE_TURNSTILE_SITE_KEY`. The workflow passes them to the build. Without them the demo builds in mock mode.

## Tuning

- Change the document caps without deploying: `update rag_settings set value = 10 where key = 'max_docs_per_user';`
- Check spend: `select date_trunc('day', created_at), sum(prompt_tokens + completion_tokens) from usage_log group by 1 order by 1 desc;`
- If answers miss relevant passages, lower `RAG_MIN_SIMILARITY` (default 0.5); it only gates the vector side, keyword hits still come in through BM25.
- `RAG_MATCH_COUNT` (default 20) sets how many passages each answer gets. 20 passages of about 1,000 characters is roughly 6–10k prompt tokens per search. Every later round resends earlier results, so a question with 2–3 searches can use 20–40k tokens and the 10M/day budget covers roughly 250–500 questions. Lower `RAG_MATCH_COUNT` or `RAG_MAX_SEARCHES` to stretch it.
