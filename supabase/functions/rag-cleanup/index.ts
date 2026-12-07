// Hourly cleanup, called by pg_cron (public.rag_trigger_cleanup) with a shared secret:
//   1. Anonymous users idle for RAG_ANON_TTL_HOURS: delete their files, then the user. Documents and
//      chunks go with the user through on delete cascade.
//   2. Uploaded files that never became a document (ingest rejected or never called).
//   3. Documents stuck in "processing" (the background job was killed by runtime limits): marked failed with
//      TIMED_OUT and their partial chunks removed, so the user sees why and can delete them.
// Without this, the global document cap fills up for good and blocks every new upload.
// Storage objects can only be deleted through the Storage API, which is why this is a function and not SQL.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { createAdminClient } from "../_shared/auth.ts";
import { envInt, HttpError, json, requireEnv, serve } from "../_shared/http.ts";
import { alert, describe, shortId } from "../_shared/telegram.ts";

const BUCKET = "rag-docs";
const TTL_HOURS = envInt("RAG_ANON_TTL_HOURS", 48);
const USER_BATCH = envInt("RAG_CLEANUP_BATCH", 50);
// Gives a slow upload time to reach rag-ingest before its file counts as orphaned.
const ORPHAN_AFTER_MINUTES = 60;
// Same threshold as rag-ingest and the client (STUCK_MS): no ingest job runs this long.
const STALE_PROCESSING_MS = 10 * 60 * 1000;
// Same threshold as rag-ingest's STALE_PROCESSING_MS.
const STALE_PROCESSING_MINUTES = 10;

function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

async function listUserFiles(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin.storage.from(BUCKET).list(userId, { limit: 1000 });
  if (error) throw error;
  return (data ?? []).map((item) => `${userId}/${item.name}`);
}

async function removeFiles(admin: SupabaseClient, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await admin.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}

serve(async (req) => {
  const secret = req.headers.get("x-cleanup-secret") ?? "";
  if (!secret || !safeEqual(secret, requireEnv("RAG_CLEANUP_SECRET"))) {
    alert(
      "warn",
      "Gọi rag-cleanup sai secret",
      { ip: req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "unknown", hasSecret: secret ? "yes" : "no" },
      "cleanup-unauthorized",
    );
    throw new HttpError(401, "UNAUTHORIZED", "Invalid cleanup secret.");
  }
  const admin = createAdminClient();

  // Uploads whose worker was killed mid-processing (timeout, CPU/memory limit): no success or failure
  // was ever reported for them, so report it here for every user, not only those who upload again.
  const { data: timedOut, error: timedOutError } = await admin
    .from("documents")
    .update({ status: "failed", error: "TIMED_OUT" })
    .eq("status", "processing")
    .lt("created_at", new Date(Date.now() - STALE_PROCESSING_MINUTES * 60_000).toISOString())
    .select("user_id,name,size_bytes");
  if (timedOutError) throw timedOutError;
  for (const doc of (timedOut ?? []) as { user_id: string; name: string; size_bytes: number }[]) {
    alert("error", "User upload thất bại", {
      user: shortId(doc.user_id),
      file: doc.name,
      size: `${(doc.size_bytes / 1024).toFixed(1)} KB`,
      code: "TIMED_OUT",
      reason: "Worker bị dừng giữa chừng (timeout / giới hạn CPU-RAM của Edge runtime)",
    });
  }

  const { data: stale, error: staleError } = await admin.rpc("rag_stale_anonymous_users", {
    p_ttl_hours: TTL_HOURS,
    p_limit: USER_BATCH,
  });
  if (staleError) throw staleError;

  let usersDeleted = 0;
  let filesDeleted = 0;
  const failures: string[] = [];
  for (const { id } of (stale ?? []) as { id: string }[]) {
    try {
      // Files first: if this fails the user stays and the next run retries, instead of leaving files
      // nobody owns.
      const files = await listUserFiles(admin, id);
      await removeFiles(admin, files);
      filesDeleted += files.length;
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
      usersDeleted++;
    } catch (error) {
      console.error("Cleanup failed for user", id, error);
      failures.push(`${shortId(id)}: ${describe(error).slice(0, 200)}`);
    }
  }

  const { data: orphans, error: orphanError } = await admin.rpc("rag_orphan_objects", {
    p_older_than_minutes: ORPHAN_AFTER_MINUTES,
    p_limit: 500,
  });
  if (orphanError) throw orphanError;
  const orphanPaths = ((orphans ?? []) as { name: string }[]).map((row) => row.name);
  await removeFiles(admin, orphanPaths);

  const result = {
    usersDeleted,
    filesDeleted,
    orphansDeleted: orphanPaths.length,
    timedOut: timedOut?.length ?? 0,
    failures: failures.length,
  };
  console.log("rag-cleanup", result);
  if (failures.length > 0) {
    alert("warn", "Cleanup lỗi một số user", { ...result, errors: `\n${failures.join("\n")}` }, "cleanup-failures");
  }
  return json(req, 200, result);
});
