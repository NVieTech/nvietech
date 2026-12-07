// System alerts to a Telegram channel. Fire-and-forget: never throws, never delays the response.
//
// Env: TELEGRAM_BOT_TOKEN (required to send; alerts are skipped without it), TELEGRAM_CHAT_ID
// (default the ops channel), TELEGRAM_COOLDOWN_SECONDS (default 300: one alert per key per window,
// so a rate-limit storm sends one message, not hundreds).

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

export type AlertLevel = "info" | "warn" | "error";

const ICON: Record<AlertLevel, string> = { info: "🟢", warn: "🟠", error: "🔴" };
const DEFAULT_CHAT_ID = "-5358453141";
const SEND_TIMEOUT_MS = 5_000;
const MAX_TEXT = 3_500; // Telegram caps messages at 4096 chars.

// Per function instance: enough to stop bursts, cheap, no database round trip.
const lastSent = new Map<string, number>();

function cooldownMs(): number {
  const value = Number(Deno.env.get("TELEGRAM_COOLDOWN_SECONDS"));
  return (Number.isFinite(value) && value >= 0 ? value : 300) * 1000;
}

/** Readable text for any thrown value: Error (with code/cause), PostgrestError-like objects, or anything else. */
export function describe(value: unknown): string {
  if (value instanceof Error) {
    const code = (value as { code?: unknown }).code;
    const cause = value.cause ? ` (cause: ${describe(value.cause)})` : "";
    return `${value.name}${code ? ` ${code}` : ""}: ${value.message}${cause}`;
  }
  if (value && typeof value === "object") {
    const { message, code, details, hint } = value as Record<string, unknown>;
    if (typeof message === "string") {
      return [code ? `[${code}]` : "", message, details ? `details: ${details}` : "", hint ? `hint: ${hint}` : ""]
        .filter(Boolean)
        .join(" ");
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function format(level: AlertLevel, title: string, fields: Record<string, unknown>): string {
  const lines = [`${ICON[level]} ${title}`];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === "") continue;
    const text = describe(value);
    lines.push(`• ${key}: ${text}`);
  }
  const env = Deno.env.get("SB_REGION") ?? Deno.env.get("DENO_REGION");
  lines.push(`🕒 ${new Date().toISOString()}${env ? ` · ${env}` : ""}`);
  const message = lines.join("\n");
  return message.length > MAX_TEXT ? `${message.slice(0, MAX_TEXT)}…` : message;
}

async function send(text: string): Promise<void> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return;
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID") || DEFAULT_CHAT_ID;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) console.warn("Telegram alert failed", response.status, (await response.text()).slice(0, 200));
  } catch (error) {
    console.warn("Telegram alert failed", error instanceof Error ? error.message : error);
  }
}

// Repeats swallowed by the cooldown, reported with the next message for the same key so no count is lost.
const suppressed = new Map<string, number>();

/**
 * Sends an alert. `key` groups repeats of the same event for the cooldown; omit it to always send
 * (for one-off events such as an upload result). `cooldownSeconds` overrides the default for that key.
 */
export function alert(
  level: AlertLevel,
  title: string,
  fields: Record<string, unknown> = {},
  key?: string,
  cooldownSeconds?: number,
): void {
  let repeats = 0;
  if (key) {
    const now = Date.now();
    const previous = lastSent.get(key) ?? 0;
    const window = cooldownSeconds !== undefined ? cooldownSeconds * 1000 : cooldownMs();
    if (now - previous < window) {
      suppressed.set(key, (suppressed.get(key) ?? 0) + 1);
      return;
    }
    lastSent.set(key, now);
    repeats = suppressed.get(key) ?? 0;
    suppressed.delete(key);
  }
  const extra = repeats > 0 ? { "lặp lại (đã gộp từ lần báo trước)": `${repeats} lần` } : {};
  const job = send(format(level, title, { ...fields, ...extra }));
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(job);
}

/** Short, stable id for logs: enough to find the user, without the full UUID. */
export function shortId(id: string): string {
  return id.slice(0, 8);
}
