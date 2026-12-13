import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env.js";

let admin: SupabaseClient | null = null;

/**
 * Server-side Supabase client using the secret key.
 * Every query made with it MUST filter by user_id explicitly, because the
 * secret key bypasses Row Level Security. The service layer enforces this.
 */
export function supabaseAdmin(): SupabaseClient {
  if (!admin) {
    admin = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}
