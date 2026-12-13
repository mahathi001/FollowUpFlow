import { CheckCheck } from "lucide-react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">
        <CheckCheck size={18} />
      </span>
      FollowUpFlow
    </span>
  );
}
