// Kept free of heavy imports so pages can check configuration without pulling in the Supabase client.

/** False in builds without Supabase env vars: the RAG demo then falls back to its mock. */
export const isSupabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

/** When set, anonymous sign-in requires a Cloudflare Turnstile token (enable captcha in Supabase Auth too). */
export const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "";
