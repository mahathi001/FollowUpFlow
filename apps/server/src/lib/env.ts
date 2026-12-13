/**
 * Central place to read configuration. Values are read lazily so that
 * importing the app (e.g. in tests) does not crash when a var is missing;
 * the error surfaces only when the value is actually needed.
 */
function required(name: string, fallbackName?: string): string {
  const raw = process.env[name] ?? (fallbackName ? process.env[fallbackName] : undefined);
  // Values pasted into a hosting dashboard often carry stray spaces or quotes.
  const value = raw?.trim().replace(/^["']|["']$/g, "").trim();
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export const env = {
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  /** Secret (service role) key. Server-side only: bypasses Row Level Security. */
  get supabaseSecretKey() {
    return required("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
  },
  /** Public URL of the web app, used for links we hand back to Claude. */
  get appUrl() {
    return (process.env.APP_URL ?? "http://localhost:5173").replace(/\/$/, "");
  },
};
