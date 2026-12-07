import { functionsUrl, getSession, getSupabase } from "../supabase";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DOCS = 5;
/** Past this, a "processing" document is treated as stuck (the background job was likely killed). Matches the server. */
export const STUCK_MS = 10 * 60 * 1000;
export const ACCEPTED_EXTENSIONS = [".pdf", ".doc", ".docx", ".xlsx", ".xls", ".csv", ".txt", ".md"];

const BUCKET = "rag-docs";

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
};

export type RagDocument = {
  id: string;
  name: string;
  mime: string;
  size_bytes: number;
  storage_path: string;
  status: "processing" | "ready" | "failed";
  chunk_count: number;
  page_count: number | null;
  error: string | null;
  created_at: string;
};

export type Citation = {
  n: number;
  documentId: string;
  documentName: string;
  page: number | null;
  sheet: string | null;
  rowStart: number | null;
  rowEnd: number | null;
  chunkIndex: number;
  snippet: string;
  similarity: number;
};

export type Quota = { remaining: number; limit: number; resetAt: string };

export type ChatTurn = { role: "user" | "assistant"; content: string };

export class RagApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public resetAt?: string,
  ) {
    super(message);
  }
}

function extensionOf(name: string): string {
  return name.toLowerCase().split(".").pop() ?? "";
}

/** Storage keys must be ASCII-safe; the original name is kept in the documents table. */
function storageSafeName(name: string): string {
  const ascii = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-");
  return ascii.slice(-80) || "document";
}

async function accessToken(): Promise<string> {
  const session = await getSession();
  if (!session) throw new RagApiError(401, "UNAUTHORIZED", "Session expired. Reload the page.");
  return session.access_token;
}

async function callFunction(name: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(functionsUrl(name), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await accessToken()}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? "",
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new RagApiError(
      response.status,
      data.error ?? "HTTP_ERROR",
      data.message ?? `Request failed (${response.status}).`,
      data.resetAt,
    );
  }
  return response;
}

export function validateFile(file: File, currentCount: number): string | null {
  if (!MIME_BY_EXT[extensionOf(file.name)]) return "UNSUPPORTED_TYPE";
  if (file.size === 0) return "EMPTY_FILE";
  if (file.size > MAX_FILE_BYTES) return "FILE_TOO_LARGE";
  if (currentCount >= MAX_DOCS) return "DOC_LIMIT";
  return null;
}

export async function listDocuments(): Promise<RagDocument[]> {
  const { data, error } = await getSupabase()
    .from("documents")
    .select("id,name,mime,size_bytes,storage_path,status,chunk_count,page_count,error,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as RagDocument[];
}

export async function uploadDocument(file: File, userId: string): Promise<{ document: RagDocument; quota: Quota }> {
  const ext = extensionOf(file.name);
  const path = `${userId}/${crypto.randomUUID()}-${storageSafeName(file.name)}`;
  const supabase = getSupabase();

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: MIME_BY_EXT[ext], upsert: false });
  if (uploadError) {
    // The storage insert policy rejects uploads once the user (or the system) has no room left.
    const message = uploadError.message ?? "";
    if (/row-level security|policy|403|Unauthorized/i.test(message)) {
      throw new RagApiError(409, "DOC_LIMIT", message);
    }
    if (/size|too large|413/i.test(message)) throw new RagApiError(413, "FILE_TOO_LARGE", message);
    throw new RagApiError(400, "UPLOAD_FAILED", message);
  }

  try {
    const response = await callFunction("rag-ingest", { storage_path: path, name: file.name });
    return (await response.json()) as { document: RagDocument; quota: Quota };
  } catch (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
}

/** Types the browser can render itself. Text is re-labelled UTF-8 so Vietnamese renders correctly. */
const PREVIEW_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  markdown: "text/plain; charset=utf-8",
  csv: "text/plain; charset=utf-8",
};

/** pdf: browser PDF viewer · text: raw file · extracted: Word/Excel shown as the text the parser extracted. */
export type PreviewKind = "pdf" | "text" | "extracted";

export function previewKind(name: string): PreviewKind {
  const type = PREVIEW_TYPES[extensionOf(name)];
  if (type === "application/pdf") return "pdf";
  return type ? "text" : "extracted";
}

/** Downloads the original file through Storage RLS, so only the owner's files are reachable. */
export async function fetchOriginal(doc: Pick<RagDocument, "name" | "storage_path">): Promise<Blob> {
  const { data, error } = await getSupabase().storage.from(BUCKET).download(doc.storage_path);
  if (error || !data) throw new RagApiError(500, "OPEN_FAILED", error?.message ?? "Empty download");
  const type = PREVIEW_TYPES[extensionOf(doc.name)];
  return type ? new Blob([data], { type }) : data;
}

/** Saves the original file under its uploaded name. */
export async function saveOriginal(doc: Pick<RagDocument, "name" | "storage_path">): Promise<void> {
  const url = URL.createObjectURL(await fetchOriginal(doc));
  const link = document.createElement("a");
  link.href = url;
  link.download = doc.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type ExtractedChunk = {
  chunkIndex: number;
  page: number | null;
  sheet: string | null;
  rowStart: number | null;
  rowEnd: number | null;
  content: string;
};

/**
 * Prose chunks repeat the previous chunk's tail (overlap) before a newline. Drop that repeat so the
 * extracted text reads once, top to bottom.
 */
function stripOverlap(previous: string, next: string): string {
  let cut = 0;
  for (let i = next.indexOf("\n"); i > 0 && i <= 200; i = next.indexOf("\n", i + 1)) {
    if (previous.endsWith(next.slice(0, i))) cut = i + 1;
  }
  return next.slice(cut);
}

/** The text the parser extracted for a document, in reading order (used to preview Word and Excel). */
export async function listExtractedChunks(documentId: string): Promise<ExtractedChunk[]> {
  const { data, error } = await getSupabase()
    .from("chunks")
    .select("chunk_index,page,sheet,row_start,row_end,content")
    .eq("document_id", documentId)
    .order("chunk_index");
  if (error) throw new RagApiError(500, "OPEN_FAILED", error.message);
  const rows = (data ?? []) as {
    chunk_index: number;
    page: number | null;
    sheet: string | null;
    row_start: number | null;
    row_end: number | null;
    content: string;
  }[];
  return rows.map((row, i) => {
    const previous = rows[i - 1];
    const sameRun = previous && previous.row_start === null && row.row_start === null && previous.page === row.page;
    return {
      chunkIndex: row.chunk_index,
      page: row.page,
      sheet: row.sheet,
      rowStart: row.row_start,
      rowEnd: row.row_end,
      content: sameRun ? stripOverlap(previous.content, row.content) : row.content,
    };
  });
}

/**
 * Removes the file first: storage objects count toward the upload cap, so a leftover file would keep
 * blocking uploads even after its document row is gone.
 */
export async function deleteDocument(document: RagDocument): Promise<void> {
  const supabase = getSupabase();
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([document.storage_path]);
  if (storageError) throw storageError;
  const { error } = await supabase.from("documents").delete().eq("id", document.id);
  if (error) throw error;
}

/**
 * Deletes files in the user's folder that never became documents (an upload whose ingest call failed and
 * whose cleanup did not run, e.g. the tab was closed). Recent files are skipped: they may still be ingesting.
 */
export async function removeOrphanFiles(userId: string, documents: RagDocument[]): Promise<void> {
  const supabase = getSupabase();
  const { data, error } = await supabase.storage.from(BUCKET).list(userId, { limit: 100 });
  if (error || !data) return;
  const known = new Set(documents.map((document) => document.storage_path));
  const cutoff = Date.now() - 5 * 60 * 1000;
  const orphans = data
    .filter((object) => !known.has(`${userId}/${object.name}`))
    .filter((object) => new Date(object.created_at ?? 0).getTime() < cutoff)
    .map((object) => `${userId}/${object.name}`);
  if (orphans.length) await supabase.storage.from(BUCKET).remove(orphans);
}

/** Realtime updates for the caller's documents (RLS scopes the feed). Returns an unsubscribe function. */
export function subscribeDocuments(userId: string, onChange: () => void): () => void {
  const supabase = getSupabase();
  const channel = supabase
    .channel(`rag-documents-${userId}-${crypto.randomUUID()}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "documents", filter: `user_id=eq.${userId}` }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function fetchChatQuota(): Promise<Quota> {
  const response = await callFunction("rag-chat", { peek: true });
  const data = (await response.json()) as { quota: Quota };
  return data.quota;
}

type AskOptions = {
  question: string;
  /** Fallback only: the server reads an existing thread's history itself. */
  history: ChatTurn[];
  /** The conversation to continue; null starts a new one. */
  threadId: string | null;
  signal?: AbortSignal;
  /** threadId: the thread the question was recorded in (null if recording failed). */
  onMeta: (meta: { citations: Citation[]; quota: Quota; threadId: string | null }) => void;
  onDelta: (text: string) => void;
  /** The assistant used a tool: searched the documents (with its query) or listed them. */
  onTool?: (step: AgentStep) => void;
  /** Drop the text streamed so far: the assistant was narrating before it looked something up. */
  onRetract?: () => void;
};

export type AgentStep = { name: "search_documents" | "list_documents" | string; query?: string };

/**
 * Streams an answer over SSE: `meta` (citations + quota + thread id, re-sent as searches add sources), `tool` (each
 * search the assistant runs), `delta` tokens, then `done` or `error`.
 */
export async function askStream({ question, history, threadId, signal, onMeta, onDelta, onTool, onRetract }: AskOptions): Promise<{ grounded: boolean }> {
  const response = await callFunction("rag-chat", { question, history, thread_id: threadId }, signal);
  if (!response.body) throw new RagApiError(500, "NO_STREAM", "Empty response.");

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let grounded = false;
  let finished = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const raw of events) {
      let event = "message";
      let data = "";
      for (const line of raw.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (!data) continue;
      const payload = JSON.parse(data);
      if (event === "meta") onMeta(payload);
      else if (event === "delta") onDelta(payload.text ?? "");
      else if (event === "tool") onTool?.(payload as AgentStep);
      else if (event === "retract") onRetract?.();
      else if (event === "done") {
        grounded = Boolean(payload.grounded);
        finished = true;
      }
      else if (event === "error") throw new RagApiError(502, payload.error ?? "STREAM_FAILED", payload.message ?? "");
    }
  }
  // A connection that drops mid-answer ends the stream without "done": report it instead of a partial answer.
  if (!finished) throw new RagApiError(502, "STREAM_FAILED", "The answer was interrupted. Please try again.");
  return { grounded };
}
