import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyField({ value, label, secret }: { value: string; label: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <code className={`input flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs ${secret ? "bg-amber-50" : "bg-slate-50"}`}>{value}</code>
        <button type="button" onClick={copy} className="btn-secondary shrink-0" aria-label={`Copy ${label}`}>
          {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
          <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
    </div>
  );
}
