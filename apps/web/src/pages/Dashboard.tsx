import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { AlertCircle, CalendarClock, CheckCircle2, Clock, Mail, MessageCircle, Phone, Plus, Search, Users, Check } from "lucide-react";
import { api } from "../lib/api";
import { formatDue, relative } from "../lib/dates";
import type { Followup, FollowupInput, Stats } from "../lib/types";
import { ClaudeBadge, PriorityBadge, StatusBadge } from "../components/Badges";
import { Modal } from "../components/Modal";
import { FollowupForm } from "../components/FollowupForm";

type Tab = "all" | "overdue" | "today" | "upcoming" | "completed";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
];

const channelIcon = { call: Phone, email: Mail, meeting: Users, whatsapp: MessageCircle, other: Clock };

/** How often to refresh so records created from Claude show up without a reload. */
const POLL_MS = 8000;

export function Dashboard() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [items, setItems] = useState<Followup[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Followup | null>(null);
  const [toast, setToast] = useState("");

  // Debounce search input: one request after typing pauses, not one per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const filter =
        tab === "completed" ? { status: "completed" } : tab === "all" ? {} : { due: tab };
      const [list, s] = await Promise.all([api.list({ ...filter, search: debounced }), api.stats()]);
      setItems(list);
      setStats(s);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load follow-ups");
    }
  }, [tab, debounced]);

  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
    window.addEventListener("focus", load);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  // Deep link from Claude: /app?open=<id> opens that follow-up in the editor.
  useEffect(() => {
    const id = params.get("open");
    if (!id) return;
    api
      .get(id)
      .then(setEditing)
      .catch(() => flash("That follow-up was not found"))
      .finally(() => setParams({}, { replace: true }));
  }, [params, setParams]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function create(input: FollowupInput) {
    await api.create(input);
    setCreating(false);
    flash("Follow-up created");
    load();
  }

  async function save(input: FollowupInput) {
    if (!editing) return;
    await api.update(editing.id, input);
    setEditing(null);
    flash("Changes saved");
    load();
  }

  async function remove() {
    if (!editing) return;
    await api.remove(editing.id);
    setEditing(null);
    flash("Follow-up deleted");
    load();
  }

  async function toggleDone(f: Followup) {
    // Optimistic update: flip the status immediately, roll back if the request fails.
    const next = f.status === "completed" ? "pending" : "completed";
    setItems((list) => list?.map((x) => (x.id === f.id ? { ...x, status: next } : x)) ?? null);
    try {
      await api.update(f.id, { status: next });
      flash(next === "completed" ? "Marked as done" : "Reopened");
    } catch {
      flash("Could not update. Please try again.");
    }
    load();
  }

  const statCards = [
    { id: "overdue" as Tab, label: "Overdue", value: stats?.overdue, icon: AlertCircle, color: "text-red-600 bg-red-50" },
    { id: "today" as Tab, label: "Due today", value: stats?.today, icon: CalendarClock, color: "text-amber-600 bg-amber-50" },
    { id: "upcoming" as Tab, label: "Upcoming", value: stats?.upcoming, icon: Clock, color: "text-blue-600 bg-blue-50" },
    { id: "completed" as Tab, label: "Completed", value: stats?.completed, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Follow-ups</h1>
          <p className="text-sm text-slate-500">Everything you promised to get back to customers about, in one place.</p>
        </div>
        <button className="btn-primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> New follow-up
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((c) => (
          <button key={c.id} onClick={() => setTab(c.id)} className={`card flex items-center gap-3 p-4 text-left transition hover:border-indigo-300 ${tab === c.id ? "border-indigo-400 ring-2 ring-indigo-100" : ""}`}>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${c.color}`}>
              <c.icon size={20} />
            </span>
            <span>
              <span className="block text-2xl font-semibold leading-none">{c.value ?? "–"}</span>
              <span className="text-xs text-slate-500">{c.label}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative md:w-72">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="Search customer, company, notes" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search follow-ups" />
          </div>
        </div>

        {error && <p className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {items === null && !error && <p className="p-8 text-center text-sm text-slate-500">Loading...</p>}

        {items?.length === 0 && (
          <div className="p-10 text-center">
            <p className="font-medium">No follow-ups here</p>
            <p className="mt-1 text-sm text-slate-500">
              Create one, or ask Claude: <em>"Remind me to call Priya at Acme next Friday about the proposal."</em>
            </p>
          </div>
        )}

        <ul className="divide-y divide-slate-100">
          {items?.map((f) => {
            const Icon = channelIcon[f.channel];
            const overdue = f.status === "pending" && new Date(f.due_at).getTime() < Date.now();
            return (
              <li key={f.id} className="flex items-start gap-3 p-4 hover:bg-slate-50">
                <button
                  onClick={() => toggleDone(f)}
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition ${f.status === "completed" ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-emerald-500"}`}
                  aria-label={f.status === "completed" ? "Mark as pending" : "Mark as done"}
                  title={f.status === "completed" ? "Mark as pending" : "Mark as done"}
                >
                  {f.status === "completed" && <Check size={12} strokeWidth={3} />}
                </button>
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(f)}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-medium ${f.status !== "pending" ? "text-slate-400 line-through" : ""}`}>{f.title}</span>
                    {f.source === "claude" && <ClaudeBadge />}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Icon size={14} /> {f.customer_name}
                      {f.company && <span className="text-slate-400">· {f.company}</span>}
                    </span>
                    <span className={`inline-flex items-center gap-1 ${overdue ? "font-medium text-red-600" : ""}`}>
                      <CalendarClock size={14} /> {formatDue(f.due_at)} ({relative(f.due_at)})
                    </span>
                  </div>
                  {f.notes && <p className="mt-1 line-clamp-1 text-sm text-slate-400">{f.notes}</p>}
                </button>
                <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                  <PriorityBadge value={f.priority} />
                  {f.status !== "pending" && <StatusBadge value={f.status} />}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {creating && (
        <Modal title="New follow-up" onClose={() => setCreating(false)}>
          <FollowupForm onSubmit={create} onCancel={() => setCreating(false)} />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit follow-up" onClose={() => setEditing(null)}>
          <FollowupForm key={editing.id} initial={editing} onSubmit={save} onDelete={remove} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
