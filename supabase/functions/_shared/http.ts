import { alert, describe } from "./telegram.ts";

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "*")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowAll = allowedOrigins.includes("*");
  const allowOrigin = allowAll ? "*" : allowedOrigins.includes(origin) ? origin : allowedOrigins[0] ?? "";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Expose-Headers": "retry-after, x-ratelimit-remaining, x-ratelimit-reset",
    Vary: "Origin",
  };
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public headers: Record<string, string> = {},
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export function json(req: Request, status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json", ...headers },
  });
}

export function errorResponse(req: Request, error: unknown): Response {
  if (error instanceof HttpError) {
    return json(req, error.status, { error: error.code, message: error.message, ...error.extra }, error.headers);
  }
  console.error(error);
  const fn = new URL(req.url).pathname.split("/").filter(Boolean).pop() ?? "unknown";
  const message = describe(error);
  alert("error", "Lỗi hệ thống (500)", { function: fn, error: message }, `500:${fn}:${message.slice(0, 80)}`);
  return json(req, 500, { error: "INTERNAL", message: "Unexpected server error." });
}

export function envInt(name: string, fallback: number): number {
  const raw = Deno.env.get(name);
  const value = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    alert("error", "Thiếu cấu hình env", { name }, `env:${name}`);
    throw new HttpError(500, "MISCONFIGURED", `Server is missing ${name}.`);
  }
  return value;
}

/** Wraps a handler with CORS preflight, method check and error mapping. */
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
    if (req.method !== "POST") return json(req, 405, { error: "METHOD_NOT_ALLOWED", message: "Use POST." });
    try {
      return await handler(req);
    } catch (error) {
      return errorResponse(req, error);
    }
  });
}
