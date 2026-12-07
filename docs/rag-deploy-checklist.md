# RAG Agent deploy checklist

Work through it top to bottom. Architecture and limits: [rag-agent.md](rag-agent.md).

Placeholders: `<ref>` = Supabase project ref, `<site>` = frontend origin, `https://nvietech.github.io` (scheme + host only, no path). The demo is served at `https://nvietech.github.io/nvietech/demos/rag-agent`.

## 0. Before you start

- [ ] Branch `feat/rag-agent-supabase` is reviewed and merged into `main` (or you are deliberately deploying from the branch).
- [ ] No secret files are committed: `supabase/.env`, `supabase/functions/.env` and `.env.local` are all matched by `.gitignore`. Check that `git status` does not list them.
- [ ] Delete the root `deno.lock` if unused (the one in use is `supabase/functions/deno.lock`).
- [ ] Confirm that removing `.gitattributes` (Git LFS) and committing the real PNGs is intended: GitHub Pages does not serve LFS files.
- [ ] Local build passes: `npm run build`.
- [ ] Functions type-check: `cd supabase/functions && deno check rag-chat/index.ts rag-ingest/index.ts rag-cleanup/index.ts`.
- [ ] Ready: Supabase CLI logged in (`supabase login`), a DeepSeek API key with credit, a Gemini API key.
- [ ] Know your Supabase plan (free: functions run at most 150 s; paid: 400 s). The default file caps are sized for the free plan.

## 1. Database

```bash
supabase link --project-ref <ref>
supabase db push
```

- [ ] `db push` applies all three migrations: `20261206000000_rag_agent.sql`, `20261207000000_rag_cleanup_and_refunds.sql`, `20261208000000_rag_grants.sql` (table privileges: newer projects do not grant API roles access to new tables by default).
- [ ] Privileges are in place (expect rows for `service_role` on all five tables, `authenticated` on `documents` and `chunks`):
  ```sql
  select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type)
  from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('service_role', 'authenticated', 'anon')
    and table_name in ('documents', 'chunks', 'rate_limits', 'usage_log', 'rag_settings')
  group by 1, 2 order by 1, 2;
  ```
- [ ] Database → Extensions: `vector`, `unaccent`, `pg_cron`, `pg_net` are enabled.
- [ ] Storage: bucket `rag-docs` exists, is **private**, 10 MB limit.
- [ ] The cleanup functions can read the `auth` tables (SQL editor, no permission error):
  ```sql
  select * from public.rag_stale_anonymous_users(48, 5);
  select * from public.rag_orphan_objects(60, 5);
  ```
- [ ] The cron job is registered: `select jobname, schedule from cron.job;` shows `rag-cleanup`, `17 * * * *`.
- [ ] (Optional) Adjust document caps: `update rag_settings set value = ... where key in ('max_docs_per_user', 'max_docs_global');`

## 2. Edge Function secrets

Do not push your local `supabase/functions/.env` as is: it may hold local-only values (localhost origins, `RAG_LOG_IP=1`). Create a separate file, for example `supabase/functions/.env.production` (matched by `.gitignore`), then:

```bash
supabase secrets set --env-file supabase/functions/.env.production
supabase secrets list
```

Required:

- [ ] `DEEPSEEK_API_KEY`
- [ ] `GEMINI_API_KEY`
- [ ] `RAG_CLEANUP_SECRET`: a long random string, `openssl rand -hex 32`. Keep it: step 4 needs it.
- [ ] `ALLOWED_ORIGINS=https://nvietech.github.io`: the origin only, without `/nvietech/` or a trailing `/` (browsers send the `Origin` header without a path). Do not leave it empty (the default is `*`).

Recommended:

- [ ] `TELEGRAM_BOT_TOKEN` (no alerts without it), and `TELEGRAM_CHAT_ID` if not the default channel.

Do not set:

- [ ] `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Supabase provides them.
- [ ] `RAG_LOG_IP`: only turn it on briefly to debug client IPs.

Optional (leave unset for the default):

| Variable | Default | Notes |
|---|---|---|
| `RAG_CHAT_PER_HOUR` / `RAG_INGEST_PER_HOUR` | 5 / 10 | per user |
| `RAG_IP_CHAT_PER_HOUR` / `RAG_IP_INGEST_PER_HOUR` | 20 / 20 | per IP |
| `RAG_GLOBAL_CHAT_PER_HOUR` / `_PER_DAY` | 100 / 500 | whole system |
| `RAG_GLOBAL_INGEST_PER_HOUR` / `_PER_DAY` | 30 / 100 | whole system |
| `RAG_DAILY_TOKEN_BUDGET` | 10,000,000 | LLM tokens per day |
| `RAG_MAX_CHUNKS` / `RAG_MAX_TEXT_CHARS` | 120 / 120,000 | raise only on a paid plan or with a higher embedding quota |
| `GEMINI_EMBED_TPM` | 30,000 | must match the Gemini key's real quota |
| `RAG_ANON_TTL_HOURS` | 48 | idle anonymous users are deleted after this |

## 3. Deploy Edge Functions

```bash
supabase functions deploy rag-ingest
supabase functions deploy rag-chat
supabase functions deploy rag-cleanup --no-verify-jwt
```

- [ ] Dashboard → Edge Functions: all 3 are listed; "Verify JWT" is off for `rag-cleanup` and on for the other two.
- [ ] Calls without credentials get 401:
  ```bash
  curl -i -X POST https://<ref>.supabase.co/functions/v1/rag-chat
  curl -i -X POST https://<ref>.supabase.co/functions/v1/rag-cleanup   # 401 Invalid cleanup secret
  ```

## 4. Cleanup schedule (pg_cron + Vault)

In the SQL editor, using **exactly** the `RAG_CLEANUP_SECRET` value from step 2:

```sql
select vault.create_secret('https://<ref>.supabase.co', 'rag_project_url');
select vault.create_secret('<RAG_CLEANUP_SECRET>', 'rag_cleanup_secret');
```

If a secret already exists (`duplicate key value violates unique constraint "secrets_name_idx"`), update it instead:

```sql
select vault.update_secret((select id from vault.secrets where name = 'rag_project_url'), 'https://<ref>.supabase.co');
select vault.update_secret((select id from vault.secrets where name = 'rag_cleanup_secret'), '<RAG_CLEANUP_SECRET>');
```

Check what is stored (prints only the secret's length):

```sql
select name, case when name = 'rag_project_url' then decrypted_secret else 'len=' || length(decrypted_secret) end as value
from vault.decrypted_secrets where name in ('rag_project_url', 'rag_cleanup_secret');
```

- [ ] Run it once now instead of waiting for cron. `pg_net` sends the request only after the transaction commits, so run these **as two separate queries**, a few seconds apart (the first returns an empty `void` result):
  ```sql
  select public.rag_trigger_cleanup();
  ```
  ```sql
  select status_code, content, error_msg, timed_out, created
  from net._http_response order by created desc limit 3;
  ```
  Expected: `200`, with `usersDeleted`, `orphansDeleted`, `timedOut` in the body. `401` means the Vault secret differs from the function's `RAG_CLEANUP_SECRET`; `404` means `rag-cleanup` is not deployed or `rag_project_url` is wrong. No new row at all means a Vault secret is missing: the function only logs and returns.
- [ ] After the next hour at :17: `select status, return_message from cron.job_run_details order by start_time desc limit 5;` shows `succeeded`.

## 5. Auth settings (dashboard)

`config.toml` only applies locally; set these by hand in production:

- [ ] Authentication → Sign In / Providers: enable **Anonymous sign-ins**.
- [ ] Authentication → Rate Limits: anonymous sign-ins around 10 per hour per IP.
- [ ] Authentication → URL Configuration: Site URL = `https://nvietech.github.io/nvietech/`.
- [ ] (Optional) Authentication → Attack Protection: enable CAPTCHA with Turnstile and paste the Turnstile **secret key**. If you enable it, the frontend **must** have `VITE_TURNSTILE_SITE_KEY`, or nobody can sign in. `nvietech.github.io` must be in the Turnstile widget's hostname list.

## 6. Frontend (GitHub Pages)

Settings → Secrets and variables → Actions → **Variables** tab (or Secrets; the workflow reads both). These values are public: they end up in the JS bundle.

- [ ] `VITE_SUPABASE_URL` = `https://<ref>.supabase.co`
- [ ] `VITE_SUPABASE_ANON_KEY` = anon / publishable key (**never** the service role key)
- [ ] `VITE_TURNSTILE_SITE_KEY`: only if CAPTCHA is enabled in step 5
- [ ] Push to `main` → the `deploy-pages` workflow is green.
- [ ] Without these secrets the demo builds in mock mode. Check the live page is not the mock.

## 7. Production smoke test

Open `https://nvietech.github.io/nvietech/demos/rag-agent`:

- [ ] The page starts an anonymous session (through Turnstile if enabled). Reloading keeps your documents.
- [ ] Opening the demo URL directly (not from the home page) does not 404 (`404.html` is copied at build time).
- [ ] Upload one of each: PDF, DOCX, XLSX, CSV, TXT → each goes from `processing` to `ready`.
- [ ] Upload the largest allowed file (a text-heavy ~50-page PDF) → `ready` within 2–3 minutes, not stuck in `processing`.
- [ ] Upload a scanned (image-only) PDF → clear error message.
- [ ] Ask something the documents answer → the answer has `[n]` citations; clicking one opens the right page/passage.
- [ ] Ask something the documents do not cover → "not found", no made-up answer.
- [ ] Ask in English about a Vietnamese document → the answer is in English.
- [ ] The question counter goes down after each question; after 5 you are blocked with a wait time.
- [ ] Delete a document → it disappears from the list and you can upload again.
- [ ] Open another private browser window → the previous session's documents are not visible (RLS).
- [ ] Telegram receives the successful-upload alert ("User upload thành công").
- [ ] No CORS errors in the browser console (if any: check `ALLOWED_ORIGINS` matches the origin exactly, with no trailing `/`).

## 8. After deploy

- [ ] First day: check the `rag-ingest` / `rag-chat` logs (Dashboard → Edge Functions → Logs) for `wall clock`, `CPU time`, `memory`.
- [ ] Daily token spend:
  ```sql
  select date_trunc('day', created_at), sum(prompt_tokens + completion_tokens)
  from usage_log group by 1 order by 1 desc;
  ```
- [ ] Stuck or failed documents:
  ```sql
  select status, error, count(*) from documents group by 1, 2;
  ```
- [ ] DeepSeek balance: the Telegram alert "DeepSeek hết số dư / hết token (402)" means top up the account.

## Rollback

- Take the live demo down fast: delete the `VITE_SUPABASE_URL` GitHub secret and re-run the workflow → the page falls back to mock mode.
- Stop chat and uploads without a deploy: `supabase secrets set RAG_GLOBAL_CHAT_PER_HOUR=0 RAG_GLOBAL_INGEST_PER_HOUR=0`.
- Stop the cron job: `select cron.unschedule('rag-cleanup');`
