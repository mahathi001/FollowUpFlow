import { Bot } from "lucide-react";
import type { Followup } from "../lib/types";

const priorityStyles = {
  high: "bg-red-50 text-red-700 ring-red-600/20",
  medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
  low: "bg-slate-50 text-slate-600 ring-slate-500/20",
};

const statusStyles = {
  pending: "bg-blue-50 text-blue-700 ring-blue-600/20",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-500/20",
};

const pill = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset";

export const PriorityBadge = ({ value }: { value: Followup["priority"] }) => (
  <span className={`${pill} ${priorityStyles[value]}`}>{value}</span>
);

export const StatusBadge = ({ value }: { value: Followup["status"] }) => (
  <span className={`${pill} ${statusStyles[value]}`}>{value}</span>
);

export const ClaudeBadge = () => (
  <span className={`${pill} bg-violet-50 text-violet-700 ring-violet-600/20`} title="Created by Claude via MCP">
    <Bot size={12} /> via Claude
  </span>
);
