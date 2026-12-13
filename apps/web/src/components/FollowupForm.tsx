import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { CHANNELS, PRIORITIES, STATUSES, type Followup, type FollowupInput } from "../lib/types";
import { fromLocalInput, toLocalInput } from "../lib/dates";
import { ClaudeBadge } from "./Badges";

interface Props {
  initial?: Followup;
  onSubmit: (input: FollowupInput) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function defaultDue() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

/** Create/edit form. Validates on the client for fast feedback; the server validates again. */
export function FollowupForm({ initial, onSubmit, onDelete, onCancel }: Props) {
  const [values, setValues] = useState({
    customer_name: initial?.customer_name ?? "",
    company: initial?.company ?? "",
    contact_email: initial?.contact_email ?? "",
    contact_phone: initial?.contact_phone ?? "",
    title: initial?.title ?? "",
    notes: initial?.notes ?? "",
    channel: initial?.channel ?? "call",
    priority: initial?.priority ?? "medium",
    status: initial?.status ?? "pending",
    due_local: toLocalInput(initial?.due_at ?? defaultDue()),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (k: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  function validate() {
    const e: Record<string, string> = {};
    if (!values.customer_name.trim()) e.customer_name = "Customer name is required";
    if (!values.title.trim()) e.title = "What is this follow-up about?";
    if (!values.due_local || Number.isNaN(Date.parse(values.due_local))) e.due_local = "Pick a date and time";
    if (values.contact_email.trim() && !EMAIL_RE.test(values.contact_email.trim())) e.contact_email = "Enter a valid email";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setServerError("");
    try {
      const { due_local, status, ...rest } = values;
      await onSubmit({
        ...rest,
        due_at: fromLocalInput(due_local),
        ...(initial ? { status } : {}),
      } as FollowupInput);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  const field = (name: string) => (errors[name] ? "input border-red-400 focus:border-red-500 focus:ring-red-500/20" : "input");
  const err = (name: string) => errors[name] && <p className="mt-1 text-xs text-red-600">{errors[name]}</p>;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {initial?.source === "claude" && (
        <div className="flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-800">
          <ClaudeBadge /> This follow-up was created by Claude. Review and edit anything below.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="customer_name">Customer name *</label>
          <input id="customer_name" className={field("customer_name")} value={values.customer_name} onChange={set("customer_name")} maxLength={120} autoFocus={!initial} />
          {err("customer_name")}
        </div>
        <div>
          <label className="label" htmlFor="company">Company</label>
          <input id="company" className="input" value={values.company} onChange={set("company")} maxLength={120} />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="title">Follow up about *</label>
        <input id="title" className={field("title")} value={values.title} onChange={set("title")} maxLength={200} placeholder="e.g. Send pricing proposal" />
        {err("title")}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className="label" htmlFor="due">Due *</label>
          <input id="due" type="datetime-local" className={field("due_local")} value={values.due_local} onChange={set("due_local")} />
          {err("due_local")}
        </div>
        <div>
          <label className="label" htmlFor="channel">Channel</label>
          <select id="channel" className="input capitalize" value={values.channel} onChange={set("channel")}>
            {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="priority">Priority</label>
          <select id="priority" className="input capitalize" value={values.priority} onChange={set("priority")}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className={field("contact_email")} value={values.contact_email} onChange={set("contact_email")} />
          {err("contact_email")}
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone</label>
          <input id="phone" type="tel" className="input" value={values.contact_phone} onChange={set("contact_phone")} maxLength={40} />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="notes">Notes</label>
        <textarea id="notes" rows={4} className="input" value={values.notes} onChange={set("notes")} maxLength={5000} placeholder="Context, what was promised, next steps..." />
      </div>

      {initial && (
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" className="input capitalize sm:w-48" value={values.status} onChange={set("status")}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      )}

      {serverError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {onDelete && !confirmDelete && (
            <button type="button" className="btn-ghost text-red-600 hover:bg-red-50" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Delete
            </button>
          )}
          {onDelete && confirmDelete && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-600">Delete permanently?</span>
              <button type="button" className="btn-danger" onClick={() => onDelete()}>Yes, delete</button>
              <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>No</button>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary flex-1 sm:flex-none" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn-primary flex-1 sm:flex-none" disabled={saving}>
            {saving ? "Saving..." : initial ? "Save changes" : "Create follow-up"}
          </button>
        </div>
      </div>
    </form>
  );
}
