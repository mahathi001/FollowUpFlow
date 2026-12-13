export const CHANNELS = ["call", "email", "meeting", "whatsapp", "other"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;
export const STATUSES = ["pending", "completed", "cancelled"] as const;

export type Channel = (typeof CHANNELS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

export interface Followup {
  id: string;
  customer_name: string;
  company: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  title: string;
  notes: string | null;
  channel: Channel;
  priority: Priority;
  status: Status;
  due_at: string;
  completed_at: string | null;
  source: "web" | "claude";
  created_at: string;
  updated_at: string;
}

export interface FollowupInput {
  customer_name: string;
  title: string;
  due_at: string;
  company?: string;
  contact_email?: string;
  contact_phone?: string;
  notes?: string;
  channel?: Channel;
  priority?: Priority;
  status?: Status;
}

export interface Stats {
  overdue: number;
  today: number;
  upcoming: number;
  completed: number;
}

export interface ApiKeyInfo {
  mcp_url: string;
  key: { key?: string; key_prefix: string; created_at: string; last_used_at: string | null } | null;
}
