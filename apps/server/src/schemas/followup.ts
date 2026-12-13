import { z } from "zod";

export const CHANNELS = ["call", "email", "meeting", "whatsapp", "other"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;
export const STATUSES = ["pending", "completed", "cancelled"] as const;
export const DUE_FILTERS = ["overdue", "today", "upcoming"] as const;

/** Optional text: trims, and turns "" into null so the field can be cleared. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

/** Accepts any string Date can parse (ISO 8601 recommended) and normalises to UTC ISO. */
export const isoDate = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Must be a valid date/time, e.g. 2026-12-20T10:00:00+05:30")
  .transform((v) => new Date(v).toISOString());

export const followupFields = {
  customer_name: z.string().trim().min(1, "Customer name is required").max(120),
  title: z.string().trim().min(1, "Title is required").max(200),
  due_at: isoDate,
  company: optionalText(120),
  contact_email: z
    .union([z.literal(""), z.email("Must be a valid email address").max(254)])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  contact_phone: optionalText(40),
  notes: optionalText(5000),
  channel: z.enum(CHANNELS).optional(),
  priority: z.enum(PRIORITIES).optional(),
};

export const createFollowupSchema = z.object(followupFields).strict();

export const updateFollowupSchema = z
  .object({
    ...followupFields,
    customer_name: followupFields.customer_name.optional(),
    title: followupFields.title.optional(),
    due_at: isoDate.optional(),
    status: z.enum(STATUSES).optional(),
  })
  .strict()
  .refine((o) => Object.keys(o).length > 0, "Provide at least one field to update");

export const listFollowupsSchema = z.object({
  status: z.enum(STATUSES).optional(),
  due: z.enum(DUE_FILTERS).optional(),
  search: z.string().trim().max(100).optional(),
  due_after: isoDate.optional(),
  due_before: isoDate.optional(),
  /** Start/end of "today" in the caller's timezone; defaults to the UTC day. */
  day_start: isoDate.optional(),
  day_end: isoDate.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type CreateFollowupInput = z.output<typeof createFollowupSchema>;
export type UpdateFollowupInput = z.output<typeof updateFollowupSchema>;
export type ListFollowupsInput = z.output<typeof listFollowupsSchema>;

export interface Followup {
  id: string;
  user_id: string;
  customer_name: string;
  company: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  title: string;
  notes: string | null;
  channel: (typeof CHANNELS)[number];
  priority: (typeof PRIORITIES)[number];
  status: (typeof STATUSES)[number];
  due_at: string;
  completed_at: string | null;
  source: "web" | "claude";
  created_at: string;
  updated_at: string;
}
