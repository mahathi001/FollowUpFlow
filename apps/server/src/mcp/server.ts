import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z, ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { env } from "../lib/env.js";
import {
  CHANNELS,
  DUE_FILTERS,
  PRIORITIES,
  STATUSES,
  createFollowupSchema,
  listFollowupsSchema,
  updateFollowupSchema,
  type Followup,
} from "../schemas/followup.js";
import * as svc from "../services/followups.js";

/**
 * Builds an MCP server whose tools act on behalf of ONE user.
 *
 * Important: this app contains no AI. Claude does the language understanding
 * (e.g. turning "next Friday at 3pm" into an ISO date) and then calls these
 * plain, deterministic tools. Our job is to validate, store and serve the data.
 */

const DATE_HINT =
  "ISO 8601 date-time with timezone offset, e.g. 2026-12-20T15:00:00+05:30. Convert relative phrases like 'next Friday' yourself; if the user gave no time, use 09:00 in their timezone.";

// Tool input shapes (what Claude sees). Kept permissive in type, strict in validation:
// every call is re-validated with the same zod schemas the REST API uses.
const followupInput = {
  customer_name: z.string().describe("Customer's full name"),
  title: z.string().describe("Short description of what the follow-up is about, e.g. 'Send pricing proposal'"),
  due_at: z.string().describe(`When to follow up. ${DATE_HINT}`),
  company: z.string().optional().describe("Customer's company"),
  contact_email: z.string().optional().describe("Customer's email address"),
  contact_phone: z.string().optional().describe("Customer's phone number"),
  notes: z.string().optional().describe("Any context worth remembering for the follow-up"),
  channel: z.enum(CHANNELS).optional().describe("How to follow up. Default: other"),
  priority: z.enum(PRIORITIES).optional().describe("Default: medium"),
};

function link(f: Followup) {
  return `${env.appUrl}/app?open=${f.id}`;
}

function summarize(f: Followup) {
  const who = f.company ? `${f.customer_name} (${f.company})` : f.customer_name;
  return `- [${f.status}] ${f.title} with ${who}, due ${f.due_at}, priority ${f.priority}, id ${f.id}`;
}

function ok(text: string, data: unknown): CallToolResult {
  return { content: [{ type: "text", text: `${text}\n\n${JSON.stringify(data, null, 2)}` }] };
}

/** Turns validation and not-found errors into messages Claude can act on. */
async function run(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (err) {
    let message = "Unexpected error. Please try again.";
    if (err instanceof ZodError) {
      message = "Invalid input: " + err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    } else if (err instanceof AppError) {
      message = err.message;
    } else {
      console.error("[mcp tool]", err);
    }
    return { isError: true, content: [{ type: "text", text: message }] };
  }
}

export function buildMcpServer(userId: string): McpServer {
  const server = new McpServer(
    { name: "followupflow", version: "1.0.0" },
    {
      instructions:
        "FollowUpFlow stores the user's customer follow-ups (who to contact, about what, and when). " +
        "Use create_followup when the user asks to remember, schedule or log a follow-up. " +
        "Use list_followups to find records (e.g. before updating or deleting by name). " +
        "Always pass dates as ISO 8601 with a timezone offset. After creating or changing a record, share its app link.",
    },
  );

  server.registerTool(
    "create_followup",
    {
      title: "Create follow-up",
      description:
        "Create a new customer follow-up in FollowUpFlow. It appears immediately in the user's web dashboard, marked as created by Claude.",
      inputSchema: followupInput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    (args) =>
      run(async () => {
        const input = createFollowupSchema.parse(args);
        const f = await svc.createFollowup(userId, input, "claude");
        return ok(`Created follow-up. Open in app: ${link(f)}`, f);
      }),
  );

  server.registerTool(
    "list_followups",
    {
      title: "List follow-ups",
      description:
        "List the user's follow-ups, soonest due first. Filter by status, by due window (overdue, today, upcoming), by date range, or by a search term matching customer, company, title or notes.",
      inputSchema: {
        status: z.enum(STATUSES).optional(),
        due: z.enum(DUE_FILTERS).optional().describe("overdue = pending and past due; today = due today; upcoming = pending and due after today"),
        search: z.string().optional().describe("Text to match in customer name, company, title or notes"),
        due_after: z.string().optional().describe(`Only items due at or after this time. ${DATE_HINT}`),
        due_before: z.string().optional().describe(`Only items due before this time. ${DATE_HINT}`),
        day_start: z.string().optional().describe("Start of 'today' in the user's timezone (used with due=today/upcoming)"),
        day_end: z.string().optional().describe("End of 'today' in the user's timezone"),
        limit: z.number().int().min(1).max(200).optional().describe("Max results, default 50"),
      },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      run(async () => {
        const filters = listFollowupsSchema.parse({ ...args, limit: args.limit ?? 50 });
        const items = await svc.listFollowups(userId, filters);
        const text = items.length
          ? `Found ${items.length} follow-up(s):\n${items.map(summarize).join("\n")}`
          : "No follow-ups match.";
        return ok(text, items);
      }),
  );

  server.registerTool(
    "get_followup",
    {
      title: "Get follow-up",
      description: "Get one follow-up by its id.",
      inputSchema: { id: z.string().describe("Follow-up id (UUID)") },
      annotations: { readOnlyHint: true },
    },
    ({ id }) =>
      run(async () => {
        const f = await svc.getFollowup(userId, id);
        return ok(`Follow-up (${link(f)}):\n${summarize(f)}`, f);
      }),
  );

  server.registerTool(
    "update_followup",
    {
      title: "Update follow-up",
      description:
        "Change fields of an existing follow-up: reschedule (due_at), edit details, or set status to 'completed' or 'cancelled'. Only the fields you pass are changed. Pass an empty string to clear an optional text field.",
      inputSchema: {
        id: z.string().describe("Follow-up id (UUID). Use list_followups to find it."),
        ...Object.fromEntries(Object.entries(followupInput).map(([k, v]) => [k, v.optional()])),
        status: z.enum(STATUSES).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ id, ...patch }) =>
      run(async () => {
        const f = await svc.updateFollowup(userId, String(id), updateFollowupSchema.parse(patch));
        return ok(`Updated follow-up. Open in app: ${link(f)}`, f);
      }),
  );

  server.registerTool(
    "delete_followup",
    {
      title: "Delete follow-up",
      description: "Permanently delete a follow-up. Confirm with the user before deleting.",
      inputSchema: { id: z.string().describe("Follow-up id (UUID)") },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    ({ id }) =>
      run(async () => {
        const f = await svc.deleteFollowup(userId, id);
        return ok(`Deleted follow-up "${f.title}" with ${f.customer_name}.`, { id: f.id });
      }),
  );

  return server;
}
