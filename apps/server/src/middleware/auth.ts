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
    const { data, error } = await supabaseAdmin().auth.getUser(token);
    if (error || !data.user) throw unauthorized("Session expired. Please log in again.");
    req.userId = data.user.id;
    next();
  } catch (err) {
    next(err);
  }
}

/** Claude (MCP) requests: verifies the user's personal API key. */
export async function requireApiKey(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = bearer(req);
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
