import { HttpError, requireEnv } from "./http.ts";
import { alert } from "./telegram.ts";

const MODEL = Deno.env.get("GEMINI_EMBEDDING_MODEL") ?? "gemini-embedding-001";
const DIMENSIONS = 768;
const BATCH_SIZE = 100; // API max requests per batchEmbedContents call
const BASE_URL = Deno.env.get("GEMINI_BASE_URL") ?? "https://generativelanguage.googleapis.com";
const ENDPOINT = `${BASE_URL}/v1beta/models/${MODEL}:batchEmbedContents`;

function envNumber(name: string, fallback: number): number {
  const value = Number(Deno.env.get(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

// Tokens per minute the key may send (shared budget enforced by embedPacer). Free tier: 30,000.
const TOKENS_PER_MINUTE = envNumber("GEMINI_EMBED_TPM", 30_000);
// Tokens per request, kept well under the per-minute cap so one batch never trips it.
const BATCH_TOKENS = Math.min(envNumber("GEMINI_EMBED_BATCH_TOKENS", 8_000), TOKENS_PER_MINUTE);
const MAX_RETRY_WAIT_MS = 65_000;

/** Conservative token estimate: Vietnamese text tokenizes denser than English. */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3) + 8;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wait time Google asks for on 429 (Retry-After header or RetryInfo.retryDelay), in ms. */
function retryDelayMs(response: Response, detail: string): number | null {
  const header = Number(response.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const match = detail.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/);
  return match ? Math.ceil(Number(match[1]) * 1000) : null;
}

/** Provider details stay in the logs; users only see that the system is busy. */
function overloaded(): HttpError {
  return new HttpError(503, "OVERLOADED", "The system is overloaded right now. Please try again in a few minutes.");
}

type TaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

// A chat question waits on its query embedding; giving up quickly beats a minute of silence.
const QUERY_MAX_RETRY_WAIT_MS = 5_000;

async function embedBatch(
  texts: string[],
  taskType: TaskType,
  title?: string,
  maxRetryWaitMs = MAX_RETRY_WAIT_MS,
): Promise<number[][]> {
  const body = JSON.stringify({
    requests: texts.map((text) => ({
      model: `models/${MODEL}`,
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: DIMENSIONS,
      ...(taskType === "RETRIEVAL_DOCUMENT" && title ? { title } : {}),
    })),
  });

  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": requireEnv("GEMINI_API_KEY") },
      body,
    });

    if (response.ok) {
      const data = (await response.json()) as { embeddings?: { values: number[] }[] };
      if (!data.embeddings || data.embeddings.length !== texts.length) {
        throw new Error("Embedding response size mismatch");
      }
      return data.embeddings.map((item) => item.values);
    }

    const detail = await response.text();
    const retryable = response.status === 429 || response.status >= 500;
    if (retryable && attempt < maxAttempts - 1) {
      // 429 quotas are per minute: honor the server's delay instead of a short backoff.
      const asked = response.status === 429 ? retryDelayMs(response, detail) : null;
      const wait = Math.min(asked ?? 2000 * 2 ** attempt, MAX_RETRY_WAIT_MS);
      if (response.status === 429) {
        alert("warn", "Gemini embedding bị rate limit (429)", { retryIn: `${Math.round(wait / 1000)}s`, detail: detail.slice(0, 300) }, "gemini-429");
      }
      if (wait > maxRetryWaitMs) {
        console.error(`Gemini embedding ${response.status}, retry wait ${Math.round(wait / 1000)}s exceeds the limit`);
        throw overloaded();
      }
      console.warn(`Gemini embedding ${response.status}, retrying in ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    console.error("Gemini embedding error", response.status, detail.slice(0, 500));
    alert(
      "error",
      response.status === 429 ? "Gemini hết quota (429 sau nhiều lần retry)" : `Gemini embedding lỗi ${response.status}`,
      { status: response.status, detail: detail.slice(0, 500) },
      `gemini-${response.status}`,
    );
    throw overloaded();
  }
  throw overloaded();
}

/** Split texts into batches bounded by BATCH_SIZE items and BATCH_TOKENS estimated tokens. */
function planBatches(texts: string[], title?: string): { start: number; end: number; tokens: number }[] {
  const titleTokens = title ? estimateTokens(title) : 0;
  const batches: { start: number; end: number; tokens: number }[] = [];
  let start = 0;
  let tokens = 0;
  texts.forEach((text, i) => {
    const cost = estimateTokens(text) + titleTokens;
    if (i > start && (i - start >= BATCH_SIZE || tokens + cost > BATCH_TOKENS)) {
      batches.push({ start, end: i, tokens });
      start = i;
      tokens = 0;
    }
    tokens += cost;
  });
  if (texts.length > start) batches.push({ start, end: texts.length, tokens });
  return batches;
}

/** Waits until `tokens` may be sent under the key's per-minute quota (see embedPacer in quota.ts). */
export type Pacer = (tokens: number) => Promise<void>;

export async function embedDocuments(texts: string[], pace: Pacer, title?: string): Promise<number[][]> {
  const vectors: number[][] = [];
  for (const batch of planBatches(texts, title)) {
    await pace(batch.tokens);
    vectors.push(...(await embedBatch(texts.slice(batch.start, batch.end), "RETRIEVAL_DOCUMENT", title)));
  }
  return vectors;
}

export async function embedQuery(text: string, pace: Pacer): Promise<number[]> {
  await pace(estimateTokens(text));
  const [vector] = await embedBatch([text], "RETRIEVAL_QUERY", undefined, QUERY_MAX_RETRY_WAIT_MS);
  return vector;
}

/** pgvector text literal. */
export function toVector(values: number[]): string {
  return `[${values.join(",")}]`;
}
