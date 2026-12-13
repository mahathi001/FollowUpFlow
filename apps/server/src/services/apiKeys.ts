import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "../lib/supabase.js";
import { AppError } from "../lib/errors.js";

/**
 * Personal API keys let Claude act on behalf of one user over MCP.
 *
 * - The full key is shown to the user exactly once, when generated.
 * - We store only its SHA-256 hash (like a password), plus a short prefix for display.
 * - A key is 32 random bytes, so a fast hash is fine: brute-forcing 2^256 is infeasible,
 *   which is why we don't need a slow hash such as bcrypt here.
 */

const KEY_PREFIX = "ffk_";

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateRawKey(): string {
  return KEY_PREFIX + randomBytes(32).toString("base64url");
}

export interface ApiKeyInfo {
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

export async function getApiKeyInfo(userId: string): Promise<ApiKeyInfo | null> {
  const { data, error } = await supabaseAdmin()
    .from("api_keys")
    .select("key_prefix, created_at, last_used_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new AppError(500, "database_error", "Could not load API key");
  return data;
}

/** Creates or replaces (rotates) the user's key. Returns the raw key once. */
export async function rotateApiKey(userId: string): Promise<{ key: string } & ApiKeyInfo> {
  const key = generateRawKey();
  const row = {
    user_id: userId,
    key_hash: hashKey(key),
    key_prefix: key.slice(0, 12),
    created_at: new Date().toISOString(),
    last_used_at: null,
  };
  const { error } = await supabaseAdmin().from("api_keys").upsert(row, { onConflict: "user_id" });
  if (error) throw new AppError(500, "database_error", "Could not create API key");
  return { key, key_prefix: row.key_prefix, created_at: row.created_at, last_used_at: null };
}

/** Returns the owning user id for a raw key, or null if the key is unknown. */
export async function resolveApiKey(rawKey: string): Promise<string | null> {
  if (!rawKey.startsWith(KEY_PREFIX)) return null;
  const { data, error } = await supabaseAdmin()
    .from("api_keys")
    .select("user_id")
    .eq("key_hash", hashKey(rawKey))
    .maybeSingle();
  if (error) throw new AppError(500, "database_error", "Could not verify API key");
  if (!data) return null;
  // Awaited (not fire-and-forget) because serverless functions may freeze
  // as soon as the response is sent. A failure here is logged, not fatal.
  const { error: touchError } = await supabaseAdmin()
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("user_id", data.user_id);
  if (touchError) console.warn("[api-key] could not update last_used_at", touchError.message);
  return data.user_id as string;
}
