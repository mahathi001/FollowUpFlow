import { createClient } from "@supabase/supabase-js";

/** Env values pasted into a dashboard often carry stray spaces or quotes; strip them. */
function clean(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim().replace(/^["']|["']$/g, "").trim();
  return v || undefined;
}

function isHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

const url = clean(import.meta.env.VITE_SUPABASE_URL);
const key = clean(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY);

/** Human-readable reason the browser config is unusable, or null when it is fine. */
export const supabaseConfigError: string | null = !url
  ? "VITE_SUPABASE_URL is not set."
  : !isHttpUrl(url)
    ? `VITE_SUPABASE_URL must be a full URL starting with https:// (got "${url}").`
    : !key
      ? "VITE_SUPABASE_PUBLISHABLE_KEY is not set."
      : null;

export const supabaseConfigured = supabaseConfigError === null;

/**
 * Browser Supabase client: used ONLY for sign-up / login / session handling.
 * It holds the public (publishable) key, which is safe to ship to browsers.
 * All follow-up data goes through our own API, never directly from here.
 * With a bad config we build a harmless placeholder client instead of throwing,
 * so the app can render an explanation rather than a blank page.
 */
export const supabase = createClient(
  supabaseConfigured ? url! : "http://localhost",
  supabaseConfigured ? key! : "missing-key",
);
