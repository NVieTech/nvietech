// Ingests an uploaded document: validates, records it, then parses/chunks/embeds in the background.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { authenticate, clientIp } from "../_shared/auth.ts";
import { chunkPages } from "../_shared/chunk.ts";
import { embedDocuments, toVector } from "../_shared/gemini.ts";
import { envInt, HttpError, json, serve } from "../_shared/http.ts";
import { kindFromName, MIME_BY_KIND, type DocumentKind, ParseError, parseDocument } from "../_shared/parse.ts";
import { consumeQuota, embedPacer, type QuotaReceipt, type QuotaResult, refundQuota } from "../_shared/quota.ts";
import { alert, shortId } from "../_shared/telegram.ts";

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

const BUCKET = "rag-docs";
const MAX_BYTES = 10 * 1024 * 1024;
// Sized so the background job fits the Edge Function wall clock (150 s on the free plan): 120 chunks of
// ~1000 chars is ~40k embedding tokens, at most one wait for the next 30k-tokens/minute window.
const MAX_TEXT_CHARS = envInt("RAG_MAX_TEXT_CHARS", 120_000);
const MAX_CHUNKS = envInt("RAG_MAX_CHUNKS", 120);
const INSERT_BATCH = 100;
const STALE_PROCESSING_MS = 10 * 60 * 1000;
// Longest one embedding batch waits for room in the shared per-minute quota (a bit over one window).
const EMBED_MAX_WAIT_MS = 70_000;

type IngestBody = { storage_path?: unknown; name?: unknown };

type DocumentRow = {
  id: string;
  user_id: string;
  name: string;
  mime: string;
  size_bytes: number;
  storage_path: string;
  status: string;
  chunk_count: number;
  page_count: number | null;
  error: string | null;
  created_at: string;
};

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

function validate(body: IngestBody, userId: string): { path: string; name: string; kind: DocumentKind } {
  const path = typeof body.storage_path === "string" ? body.storage_path : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 255) : "";
  if (!path || !name) throw new HttpError(400, "BAD_REQUEST", "storage_path and name are required.");
  if (!path.startsWith(`${userId}/`) || path.includes("..") || path.length > 512) {
    throw new HttpError(403, "FORBIDDEN_PATH", "You can only ingest files from your own folder.");
  }
  const kind = kindFromName(name);
  if (!kind) throw new HttpError(415, "UNSUPPORTED_TYPE", "Only PDF, DOC, DOCX, XLSX, XLS, CSV, TXT and MD files are supported.");
  return { path, name, kind };
}

async function processDocument(
  admin: SupabaseClient,
  doc: DocumentRow,
  bytes: Uint8Array,
  kind: DocumentKind,
  receipt: QuotaReceipt,
) {
  try {
    const pages = await parseDocument(bytes, kind);
    const totalChars = pages.reduce((sum, page) => sum + page.text.length, 0);
    if (totalChars > MAX_TEXT_CHARS) {
      throw new ParseError("TOO_LONG", `Document is too long (${totalChars.toLocaleString()} characters; max ${MAX_TEXT_CHARS.toLocaleString()}).`);
    }

    const chunks = chunkPages(pages);
    if (chunks.length === 0) throw new ParseError("NO_TEXT", "The document has no readable text.");
    if (chunks.length > MAX_CHUNKS) {
      throw new ParseError("TOO_LONG", `Document produces too many chunks (${chunks.length}; max ${MAX_CHUNKS}).`);
    }

    const vectors = await embedDocuments(
      chunks.map((chunk) => chunk.content),
      embedPacer(admin, EMBED_MAX_WAIT_MS),
      doc.name,
    );

    for (let start = 0; start < chunks.length; start += INSERT_BATCH) {
      const rows = chunks.slice(start, start + INSERT_BATCH).map((chunk, offset) => ({
        document_id: doc.id,
        user_id: doc.user_id,
        chunk_index: chunk.index,
        page: chunk.page,
        sheet: chunk.sheet ?? null,
        row_start: chunk.rowStart ?? null,
        row_end: chunk.rowEnd ?? null,
        content: chunk.content,
        embedding: toVector(vectors[start + offset]),
      }));
      const { error } = await admin.from("chunks").insert(rows);
      if (error) throw error;
    }

    const pageCount = kind === "pdf" ? pages.length : null;
    const { error } = await admin
      .from("documents")
      .update({ status: "ready", chunk_count: chunks.length, page_count: pageCount, error: null })
      .eq("id", doc.id);
    if (error) throw error;
    alert("info", "User upload thành công", {
      user: shortId(doc.user_id),
      file: doc.name,
      type: kind,
      size: kb(doc.size_bytes),
      pages: pageCount ?? undefined,
      chunks: chunks.length,
    });
  } catch (error) {
    console.error("Ingest failed", doc.id, error);
    // Store a code, not text: the client shows its own plain-language, translated message for it.
    const message =
      error instanceof ParseError || error instanceof HttpError ? error.code : "PROCESSING_FAILED";
    // Unreadable files are the uploader's problem: worth a note, not an alarm.
    alert(error instanceof ParseError ? "warn" : "error", "User upload thất bại", {
      user: shortId(doc.user_id),
      file: doc.name,
      type: kind,
      size: kb(doc.size_bytes),
      code: message,
      reason: error,
    });
    const { error: chunkError } = await admin.from("chunks").delete().eq("document_id", doc.id);
    const { error: statusError } = await admin.from("documents").update({ status: "failed", error: message }).eq("id", doc.id);
    if (chunkError || statusError) {
      // The document may stay "processing" until the timeout sweep, or keep half its chunks.
      alert("error", "Không dọn được tài liệu lỗi", {
        user: shortId(doc.user_id),
        file: doc.name,
        chunks: chunkError ?? undefined,
        status: statusError ?? undefined,
      });
    }
    // A file we cannot read is the uploader's problem; anything else (provider, database) is ours.
    if (!(error instanceof ParseError)) await refundQuota(admin, receipt);
  }
}

serve(async (req) => {
  const { user, adminClient } = await authenticate(req);
  const body = (await req.json().catch(() => ({}))) as IngestBody;
  const { path, name, kind } = validate(body, user.id);

  try {
    // Cheap check before spending an upload: the insert trigger still enforces the cap under concurrency.
    await assertRoomForDocument(adminClient, user.id);

    const { quota, receipt } = await consumeQuota(adminClient, "ingest", user.id, clientIp(req));
    try {
      return await ingest(req, adminClient, user.id, path, name, kind, quota, receipt);
    } catch (error) {
      // 4xx is about the request itself (missing file, duplicate...) and keeps the unit, so it cannot be
      // used to probe for free. Capacity and server errors give it back.
      if (!(error instanceof HttpError) || error.status >= 500) await refundQuota(adminClient, receipt);
      throw error;
    }
  } catch (error) {
    alert(error instanceof HttpError && error.status < 500 ? "warn" : "error", "User upload thất bại", {
      user: shortId(user.id),
      file: name,
      type: kind,
      code: error instanceof HttpError ? error.code : "INTERNAL",
      reason: error,
    });
    throw error;
  }
});

async function assertRoomForDocument(admin: SupabaseClient, userId: string) {
  const [{ count, error }, { data: max, error: settingError }] = await Promise.all([
    admin.from("documents").select("id", { count: "exact", head: true }).eq("user_id", userId),
    admin.rpc("rag_setting", { p_key: "max_docs_per_user", p_default: 5 }),
  ]);
  if (error) throw error;
  if (settingError) throw settingError;
  if ((count ?? 0) >= Number(max ?? 5)) {
    throw new HttpError(409, "DOC_LIMIT", "You have reached the document limit. Delete a document to upload another.");
  }
}

async function ingest(
  req: Request,
  adminClient: SupabaseClient,
  userId: string,
  path: string,
  name: string,
  kind: DocumentKind,
  quota: QuotaResult,
  receipt: QuotaReceipt,
): Promise<Response> {
  // A background job killed by runtime limits leaves its document in "processing" forever.
  const { data: timedOut } = await adminClient
    .from("documents")
    .update({ status: "failed", error: "TIMED_OUT" })
    .eq("user_id", userId)
    .eq("status", "processing")
    .lt("created_at", new Date(Date.now() - STALE_PROCESSING_MS).toISOString())
    .select("name,size_bytes");
  for (const stale of (timedOut ?? []) as { name: string; size_bytes: number }[]) {
    alert("error", "User upload thất bại", {
      user: shortId(userId),
      file: stale.name,
      size: kb(stale.size_bytes),
      code: "TIMED_OUT",
      reason: "Worker bị dừng giữa chừng (timeout / giới hạn CPU-RAM của Edge runtime)",
    });
  }

  const { data: blob, error: downloadError } = await adminClient.storage.from(BUCKET).download(path);
  if (downloadError || !blob) {
    throw new HttpError(404, "FILE_NOT_FOUND", "Uploaded file was not found. Please upload it again.");
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
    await adminClient.storage.from(BUCKET).remove([path]);
    throw new HttpError(413, "FILE_TOO_LARGE", "Files must be between 1 byte and 10 MB.");
  }

  const { data: doc, error: insertError } = await adminClient
    .from("documents")
    .insert({
      user_id: userId,
      name,
      mime: MIME_BY_KIND[kind],
      size_bytes: bytes.byteLength,
      storage_path: path,
    })
    .select()
    .single<DocumentRow>();

  if (insertError || !doc) {
    const message = insertError?.message ?? "";
    if (message.includes("USER_DOC_LIMIT") || message.includes("GLOBAL_DOC_LIMIT")) {
      await adminClient.storage.from(BUCKET).remove([path]);
    }
    if (message.includes("USER_DOC_LIMIT")) {
      throw new HttpError(409, "DOC_LIMIT", "You have reached the document limit. Delete a document to upload another.");
    }
    if (message.includes("GLOBAL_DOC_LIMIT")) {
      alert("error", "Hết dung lượng tài liệu toàn hệ thống (GLOBAL_DOC_LIMIT)", {}, "global-doc-limit");
      throw new HttpError(503, "SYSTEM_BUSY", "The system has reached its storage capacity. Please try again later.");
    }
    if (insertError?.code === "23505") {
      throw new HttpError(409, "DUPLICATE", "This file has already been ingested.");
    }
    throw insertError ?? new Error("Insert failed");
  }

  const job = processDocument(adminClient, doc, bytes, kind, receipt);
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(job);
  else await job;

  return json(req, 202, { document: doc, quota }, { "X-RateLimit-Remaining": String(quota.remaining) });
}
