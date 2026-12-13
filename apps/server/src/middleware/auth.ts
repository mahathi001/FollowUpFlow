import type { NextFunction, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabase.js";
import { unauthorized } from "../lib/errors.js";
import { resolveApiKey } from "../services/apiKeys.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

function bearer(req: Request): string | null {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token.trim() : null;
}

/** Web app requests: verifies the Supabase session JWT sent by the browser. */
export async function requireUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = bearer(req);
    if (!token) throw unauthorized();
    // getClaims verifies the JWT signature locally against the project's public
    // signing keys (JWKS, cached), so most requests need no round trip to Supabase Auth.
    const { data, error } = await supabaseAdmin().auth.getClaims(token);
    const userId = data?.claims?.sub;
    if (error || !userId || data.claims.role !== "authenticated") {
      throw unauthorized("Session expired. Please log in again.");
    }
    req.userId = userId;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Claude's connector dialog can send a key as "Authorization: Bearer <key>",
 * as a bare "Authorization: <key>", or as "x-api-key: <key>". Accept all three.
 */
function apiKeyFrom(req: Request): string | null {
  const xApiKey = req.headers["x-api-key"];
  if (typeof xApiKey === "string" && xApiKey.trim()) return xApiKey.trim();
  const auth = (req.headers.authorization ?? "").trim();
  if (!auth) return null;
  return bearer(req) ?? (auth.includes(" ") ? null : auth);
}

/** Claude (MCP) requests: verifies the user's personal API key. */
export async function requireApiKey(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = apiKeyFrom(req);
    if (!token) {
      throw unauthorized(
        "Missing API key. Add the header 'Authorization: Bearer <your FollowUpFlow API key>'.",
      );
    }
    const userId = await resolveApiKey(token);
    if (!userId) throw unauthorized("Invalid API key. Generate a new one on the Connect Claude page.");
    req.userId = userId;
    next();
  } catch (err) {
    next(err);
  }
}
