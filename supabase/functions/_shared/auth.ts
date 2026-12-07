import { createClient, type SupabaseClient, type User } from "jsr:@supabase/supabase-js@2";
import { HttpError, requireEnv } from "./http.ts";

export type AuthContext = {
  user: User;
  /** Acts as the caller: RLS applies. */
  userClient: SupabaseClient;
  /** Service role: bypasses RLS. Use only for writes the caller is allowed to trigger. */
  adminClient: SupabaseClient;
};

export async function authenticate(req: Request): Promise<AuthContext> {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new HttpError(401, "UNAUTHORIZED", "Missing session.");
  }

  const url = requireEnv("SUPABASE_URL");
  const userClient = createClient(url, requireEnv("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await userClient.auth.getUser(authorization.slice("Bearer ".length));
  if (error || !data.user) throw new HttpError(401, "UNAUTHORIZED", "Invalid or expired session.");

  return { user: data.user, userClient, adminClient: createAdminClient() };
}

/** Service role client: bypasses RLS. */
export function createAdminClient(): SupabaseClient {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Client IP for rate limiting.
 *
 * Supabase serves Edge Functions behind Cloudflare, which overwrites `cf-connecting-ip` with the address
 * that opened the connection, so callers cannot forge it. `x-forwarded-for` is only a fallback: proxies
 * append to it, so its leftmost entry is whatever the caller sent. The rightmost entry is the one the
 * nearest proxy added, so it is the hardest to forge.
 *
 * IPv6 addresses are reduced to their /64 prefix: one connection usually controls a whole /64, so
 * counting single addresses would let a caller rotate through millions of them.
 */
export function clientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  const forwarded = req.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean);
  const ip = cf || forwarded?.at(-1) || req.headers.get("x-real-ip")?.trim() || "unknown";

  if (Deno.env.get("RAG_LOG_IP") === "1") {
    console.log("clientIp", {
      chosen: ip,
      cf: req.headers.get("cf-connecting-ip"),
      xff: req.headers.get("x-forwarded-for"),
      xRealIp: req.headers.get("x-real-ip"),
    });
  }
  return ipv6Prefix(ip) ?? ip;
}

/** First four groups of an IPv6 address (its /64), or null when the value is not IPv6. */
function ipv6Prefix(ip: string): string | null {
  if (!ip.includes(":")) return null;
  const address = ip.split("%")[0].toLowerCase();
  // IPv4-mapped (::ffff:1.2.3.4): count the IPv4 address, not a /64 shared by every IPv4 caller.
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  const [head, tail] = address.split("::");
  const headGroups = head ? head.split(":") : [];
  if (tail === undefined) return `${headGroups.slice(0, 4).join(":")}::/64`;
  const tailGroups = tail ? tail.split(":") : [];
  const missing = Math.max(0, 8 - headGroups.length - tailGroups.length);
  const groups = [...headGroups, ...Array(missing).fill("0"), ...tailGroups];
  return `${groups.slice(0, 4).map((group) => group || "0").join(":")}::/64`;
}
