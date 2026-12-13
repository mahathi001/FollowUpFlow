import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as
  | string
  | undefined;

export const supabaseConfigured = Boolean(url && key);

/**
 * Browser Supabase client: used ONLY for sign-up / login / session handling.
 * It holds the public (publishable) key, which is safe to ship to browsers.
 * All follow-up data goes through our own API, never directly from here.
 */
export const supabase = createClient(url ?? "http://localhost", key ?? "missing-key");
