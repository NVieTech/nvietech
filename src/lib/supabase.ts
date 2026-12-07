import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;


let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabaseUrl || !supabaseAnonKey) throw new Error("Supabase is not configured.");
  client ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "nvietech-rag-auth" },
  });
  return client;
}

export function functionsUrl(name: string): string {
  return `${supabaseUrl}/functions/v1/${name}`;
}

/**
 * Returns the stored session only if the server still accepts it. A stored anonymous session can outlive
 * its user (database reset, user cleanup); reusing it would make every request fail until storage is cleared.
 */
export async function getSession(): Promise<Session | null> {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const { error } = await supabase.auth.getUser();
  if (error) {
    await supabase.auth.signOut({ scope: "local" });
    return null;
  }
  return data.session;
}

export async function signInAnonymously(captchaToken?: string): Promise<Session> {
  const { data, error } = await getSupabase().auth.signInAnonymously(
    captchaToken ? { options: { captchaToken } } : undefined,
  );
  if (error || !data.session) throw error ?? new Error("Could not start a session.");
  return data.session;
}
