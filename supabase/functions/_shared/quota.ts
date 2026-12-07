import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { envInt, HttpError } from "./http.ts";
import { alert, shortId } from "./telegram.ts";

export type QuotaAction = "chat" | "ingest";

type Rule = { key: string; max: number; window_seconds: number; cost?: number; report?: boolean };

const HOUR = 3600;
const DAY = 86400;

export function quotaLimits(action: QuotaAction) {
  if (action === "chat") {
    return {
      userPerHour: envInt("RAG_CHAT_PER_HOUR", 5),
      ipPerHour: envInt("RAG_IP_CHAT_PER_HOUR", 20),
      globalPerHour: envInt("RAG_GLOBAL_CHAT_PER_HOUR", 100),
      globalPerDay: envInt("RAG_GLOBAL_CHAT_PER_DAY", 500),
    };
  }
  return {
    userPerHour: envInt("RAG_INGEST_PER_HOUR", 10),
    ipPerHour: envInt("RAG_IP_INGEST_PER_HOUR", 20),
    globalPerHour: envInt("RAG_GLOBAL_INGEST_PER_HOUR", 30),
    globalPerDay: envInt("RAG_GLOBAL_INGEST_PER_DAY", 100),
  };
}

export type QuotaResult = { remaining: number; limit: number; resetAt: string };

/** What was consumed, so it can be refunded. Server-side only: never send it to the client. */
export type QuotaReceipt = { rules: Rule[]; at: string };

function minutesUntil(iso: string): number {
  return Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 60000));
}

/**
 * Consumes one unit from the user, IP and global buckets atomically.
 * Throws 429 when the user/IP bucket is empty, 503 when a global bucket is.
 */
export async function consumeQuota(
  admin: SupabaseClient,
  action: QuotaAction,
  userId: string,
  ip: string,
): Promise<{ quota: QuotaResult; receipt: QuotaReceipt }> {
  const limits = quotaLimits(action);
  // Captured before the call: consume_quotas uses the DB clock, which is close enough for picking the window.
  const at = new Date().toISOString();
  const rules: Rule[] = [
    { key: `user:${userId}:${action}`, max: limits.userPerHour, window_seconds: HOUR, report: true },
    { key: `ip:${ip}:${action}`, max: limits.ipPerHour, window_seconds: HOUR },
    { key: `global:${action}`, max: limits.globalPerHour, window_seconds: HOUR },
    { key: `global:${action}`, max: limits.globalPerDay, window_seconds: DAY },
  ];

  const { data, error } = await admin.rpc("consume_quotas", { p_rules: rules });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;

  if (!row?.allowed) {
    const blocked = String(row?.blocked_key ?? "");
    const resetAt = String(row?.reset_at ?? new Date(Date.now() + HOUR * 1000).toISOString());
    const retryAfter = String(Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000)));
    const minutes = minutesUntil(resetAt);
    if (blocked.startsWith("global:")) {
      alert("error", `Hết quota hệ thống (${action})`, { bucket: blocked, resetAt }, `quota:${blocked}`);
      throw new HttpError(
        503,
        "SYSTEM_BUSY",
        `The system is at capacity. Please try again in ${minutes} minute(s).`,
        { "Retry-After": retryAfter },
        { resetAt },
      );
    }
    const scope = blocked.startsWith("ip:") ? "IP_RATE_LIMITED" : "RATE_LIMITED";
    alert(
      "warn",
      `Rate limit ${scope === "IP_RATE_LIMITED" ? "theo IP" : "theo user"} (${action})`,
      { user: shortId(userId), ip, resetAt },
      `ratelimit:${blocked}`,
    );
    throw new HttpError(
      429,
      scope,
      `You have used all your ${action === "chat" ? "questions" : "uploads"} for this hour. Try again in ${minutes} minute(s).`,
      { "Retry-After": retryAfter, "X-RateLimit-Reset": resetAt, "X-RateLimit-Remaining": "0" },
      { resetAt, limit: limits.userPerHour },
    );
  }

  return {
    quota: { remaining: row.remaining ?? 0, limit: limits.userPerHour, resetAt: row.reset_at },
    receipt: { rules, at },
  };
}

/**
 * Gives back a consumed unit when the request failed on our side (provider down, capacity), so users do not
 * lose a question or an upload to an error they could not avoid. Never throws: a failed refund is only logged.
 */
export async function refundQuota(admin: SupabaseClient, receipt: QuotaReceipt): Promise<void> {
  const { error } = await admin.rpc("refund_quotas", { p_rules: receipt.rules, p_at: receipt.at });
  if (error) {
    console.error("Quota refund failed", error);
    alert("warn", "Hoàn quota thất bại", { error: error.message }, "refund-failed");
  }
}

export async function peekQuota(admin: SupabaseClient, action: QuotaAction, userId: string): Promise<QuotaResult> {
  const limits = quotaLimits(action);
  const { data, error } = await admin.rpc("peek_quota", {
    p_key: `user:${userId}:${action}`,
    p_max: limits.userPerHour,
    p_window_seconds: HOUR,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return { remaining: row?.remaining ?? limits.userPerHour, limit: limits.userPerHour, resetAt: row?.reset_at };
}

/**
 * Global daily LLM token budget. Checked before consuming per-user quota.
 * Default 10M: the 500 questions/day cap at ~20k tokens each (2–3 searches), so the question caps bind first
 * on a normal day and this only stops runaway usage.
 */
export async function assertTokenBudget(admin: SupabaseClient): Promise<void> {
  const budget = envInt("RAG_DAILY_TOKEN_BUDGET", 10_000_000);
  const { data, error } = await admin.rpc("rag_tokens_today");
  if (error) throw error;
  const used = Number(data ?? 0);
  if (used < budget && used >= budget * 0.8) {
    // Once an hour is enough: the number only creeps up.
    alert("warn", "Token budget LLM sắp hết (≥80%)", { used, budget, percent: `${Math.round((used / budget) * 100)}%` }, "token-budget-80", 3600);
  }
  if (used >= budget) {
    alert("error", "Hết token budget LLM trong ngày", { used, budget }, "token-budget");
    const tomorrow = new Date();
    tomorrow.setUTCHours(24, 0, 0, 0);
    const resetAt = tomorrow.toISOString();
    throw new HttpError(
      503,
      "SYSTEM_BUSY",
      `The system is at capacity today. Please try again in ${minutesUntil(resetAt)} minute(s).`,
      { "Retry-After": String(Math.ceil((tomorrow.getTime() - Date.now()) / 1000)) },
      { resetAt },
    );
  }
}

/**
 * Shared per-minute token budget for the Gemini embedding key, across every function instance (in-memory
 * pacing only sees its own requests). Waits for the next minute window when the current one is full; throws
 * 503 if that would take longer than maxWaitMs.
 */
export function embedPacer(admin: SupabaseClient, maxWaitMs: number) {
  const tokensPerMinute = envInt("GEMINI_EMBED_TPM", 30_000);
  return async (tokens: number): Promise<void> => {
    const cost = Math.max(1, Math.min(Math.ceil(tokens), tokensPerMinute));
    const deadline = Date.now() + maxWaitMs;
    for (;;) {
      const { data, error } = await admin.rpc("consume_quotas", {
        p_rules: [{ key: "global:embed-tokens", max: tokensPerMinute, window_seconds: 60, cost }],
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (row?.allowed) return;

      const resetAt = new Date(String(row?.reset_at ?? Date.now() + 60_000)).getTime();
      const wait = Math.max(250, resetAt - Date.now() + 250 + Math.floor(Math.random() * 500));
      if (Date.now() + wait > deadline) {
        alert("warn", "Embedding quota/phút đã đầy (OVERLOADED)", { tokensPerMinute, requested: cost }, "embed-pacer");
        throw new HttpError(503, "OVERLOADED", "The system is overloaded right now. Please try again in a few minutes.");
      }
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  };
}
