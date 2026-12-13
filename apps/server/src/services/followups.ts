import { supabaseAdmin } from "../lib/supabase.js";
import { AppError, notFound } from "../lib/errors.js";
import type {
  CreateFollowupInput,
  Followup,
  ListFollowupsInput,
  UpdateFollowupInput,
} from "../schemas/followup.js";

/**
 * The single source of business rules for follow-ups.
 * Both the REST API (web app) and the MCP server (Claude) call these functions,
 * so validation and ownership checks behave the same no matter who is calling.
 *
 * Every query is scoped with .eq("user_id", userId): a user can never read or
 * change another user's rows, even though the server uses the secret key.
 */

const TABLE = "followups";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(id: string) {
  // Avoids a Postgres "invalid input syntax for type uuid" 500 on bad ids.
  if (!UUID_RE.test(id)) throw notFound();
}

function dbError(error: { message: string; code?: string }): never {
  console.error("[db]", error.code, error.message);
  throw new AppError(500, "database_error", "Database request failed");
}

/** Characters that have meaning inside a PostgREST or() filter or a LIKE pattern. */
function sanitizeSearch(term: string) {
  return term.replace(/[,()%*_\\]/g, " ").trim();
}

function utcDayBounds(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export async function listFollowups(userId: string, f: ListFollowupsInput): Promise<Followup[]> {
  const nowIso = new Date().toISOString();
  const day = {
    start: f.day_start ?? utcDayBounds().start,
    end: f.day_end ?? utcDayBounds().end,
  };

  let q = supabaseAdmin().from(TABLE).select("*").eq("user_id", userId);

  if (f.status) q = q.eq("status", f.status);
  if (f.due === "overdue") q = q.eq("status", "pending").lt("due_at", nowIso);
  if (f.due === "today") q = q.gte("due_at", day.start).lt("due_at", day.end);
  if (f.due === "upcoming") q = q.eq("status", "pending").gte("due_at", day.end);
  if (f.due_after) q = q.gte("due_at", f.due_after);
  if (f.due_before) q = q.lt("due_at", f.due_before);

  if (f.search) {
    const term = sanitizeSearch(f.search);
    if (term) {
      const like = `%${term}%`;
      q = q.or(
        `customer_name.ilike.${like},company.ilike.${like},title.ilike.${like},notes.ilike.${like}`,
      );
    }
  }

  const { data, error } = await q.order("due_at", { ascending: true }).limit(f.limit);
  if (error) dbError(error);
  return data as Followup[];
}

export async function getFollowup(userId: string, id: string): Promise<Followup> {
  assertUuid(id);
  const { data, error } = await supabaseAdmin()
    .from(TABLE)
    .select("*")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) dbError(error);
  if (!data) throw notFound();
  return data as Followup;
}

export async function createFollowup(
  userId: string,
  input: CreateFollowupInput,
  source: "web" | "claude",
): Promise<Followup> {
  // user_id and source are always set by the server, never by the caller.
  const { data, error } = await supabaseAdmin()
    .from(TABLE)
    .insert({ ...input, user_id: userId, source })
    .select("*")
    .single();
  if (error) dbError(error);
  return data as Followup;
}

export async function updateFollowup(
  userId: string,
  id: string,
  patch: UpdateFollowupInput,
): Promise<Followup> {
  assertUuid(id);
  // completed_at is maintained by a database trigger when status changes.
  const { data, error } = await supabaseAdmin()
    .from(TABLE)
    .update(patch)
    .eq("user_id", userId)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) dbError(error);
  if (!data) throw notFound();
  return data as Followup;
}

export async function deleteFollowup(userId: string, id: string): Promise<Followup> {
  assertUuid(id);
  const { data, error } = await supabaseAdmin()
    .from(TABLE)
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) dbError(error);
  if (!data) throw notFound();
  return data as Followup;
}

export interface FollowupStats {
  overdue: number;
  today: number;
  upcoming: number;
  completed: number;
}

export async function followupStats(
  userId: string,
  day?: { start?: string; end?: string },
): Promise<FollowupStats> {
  const bounds = { ...utcDayBounds(), ...stripUndefined(day ?? {}) };
  const nowIso = new Date().toISOString();
  const base = () =>
    supabaseAdmin().from(TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId);

  // Four small COUNT queries run in parallel: O(1) round-trip latency, and the
  // (user_id, status, due_at) index keeps each one cheap.
  const [overdue, today, upcoming, completed] = await Promise.all([
    base().eq("status", "pending").lt("due_at", nowIso),
    base().eq("status", "pending").gte("due_at", bounds.start).lt("due_at", bounds.end),
    base().eq("status", "pending").gte("due_at", bounds.end),
    base().eq("status", "completed"),
  ]);
  for (const r of [overdue, today, upcoming, completed]) if (r.error) dbError(r.error);
  return {
    overdue: overdue.count ?? 0,
    today: today.count ?? 0,
    upcoming: upcoming.count ?? 0,
    completed: completed.count ?? 0,
  };
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}
