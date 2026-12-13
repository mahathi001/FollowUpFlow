import { useEffect, useState } from "react";
import { KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import type { ApiKeyInfo } from "../lib/types";
import { CopyField } from "../components/CopyField";

const EXAMPLES = [
  "Remind me to call Priya Shah from Acme next Friday at 3pm about the renewal. High priority.",
  "What follow-ups do I have overdue?",
  "Move my follow-up with Rahul to Monday morning and add a note that he asked for a discount.",
  "Mark the Acme renewal follow-up as done.",
];

export function Connect() {
  const [info, setInfo] = useState<ApiKeyInfo | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  useEffect(() => {
    api.getApiKey().then(setInfo).catch((e) => setError(e.message));
  }, []);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const res = await api.rotateApiKey();
      setInfo(res);
      setNewKey(res.key?.key ?? null);
      setConfirmRotate(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create key");
    } finally {
      setBusy(false);
    }
  }

  const mcpUrl = info?.mcp_url ?? `${window.location.origin}/mcp`;
  const hasKey = Boolean(info?.key);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Connect Claude</h1>
        <p className="text-sm text-slate-500">
          Add FollowUpFlow to Claude once. Then just tell Claude about follow-ups in plain English and they appear on your dashboard.
        </p>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <section className="card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-semibold"><KeyRound size={18} /> 1. Your connection details</h2>
        <CopyField label="MCP server URL" value={mcpUrl} />

        {newKey ? (
          <div className="space-y-2">
            <CopyField label="Your API key (shown only once)" value={newKey} secret />
            <p className="text-xs text-amber-700">Copy it now. For your security we store only a hash and can't show it again.</p>
          </div>
        ) : hasKey ? (
          <div>
            <span className="label">API key</span>
            <p className="text-sm text-slate-600">
              Active key <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{info!.key!.key_prefix}…</code>
              {info!.key!.last_used_at
                ? `, last used ${new Date(info!.key!.last_used_at).toLocaleString()}`
                : ", not used yet"}
            </p>
          </div>
        ) : null}

        {!hasKey && !newKey && (
          <button className="btn-primary" onClick={generate} disabled={busy || !info}>
            <KeyRound size={16} /> {busy ? "Generating..." : "Generate API key"}
          </button>
        )}
        {hasKey && !confirmRotate && (
          <button className="btn-secondary" onClick={() => setConfirmRotate(true)}>
            <RefreshCw size={16} /> Generate a new key
          </button>
        )}
        {confirmRotate && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            The old key stops working immediately, so you'll need to update it in Claude.
            <button className="btn-primary" onClick={generate} disabled={busy}>Yes, replace key</button>
            <button className="btn-ghost" onClick={() => setConfirmRotate(false)}>Cancel</button>
          </div>
        )}
        <p className="flex items-start gap-2 text-xs text-slate-500">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" />
          The key only lets Claude manage <strong>your</strong> follow-ups. FollowUpFlow has no AI inside; Claude does the thinking on your own Claude plan.
        </p>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">2. Add it to Claude (claude.ai or the Claude desktop app)</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>Open <a className="font-medium text-indigo-600 underline" href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">claude.ai → Customize → Connectors</a>.</li>
          <li>Click <strong>Add</strong> → <strong>Add custom connector</strong>.</li>
          <li>Name: <strong>FollowUpFlow</strong>. URL: paste the <strong>MCP server URL</strong> above, then click <strong>Continue</strong>.</li>
          <li>
            For sign-in choose <strong>API key</strong> and paste your key, sending it as an <code className="rounded bg-slate-100 px-1 font-mono text-xs">Authorization: Bearer</code> header.
            If your dialog has no API key option, choose <strong>No sign-in</strong>, open <strong>Request headers</strong> (under Advanced), pick <code className="rounded bg-slate-100 px-1 font-mono text-xs">authorization</code> and enter <code className="rounded bg-slate-100 px-1 font-mono text-xs">Bearer &lt;your key&gt;</code>.
          </li>
          <li>Click <strong>Add</strong>. In a new chat, make sure FollowUpFlow is enabled in the tools menu.</li>
        </ol>
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-slate-700">Using Claude Code instead?</summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
{`claude mcp add --transport http followupflow ${mcpUrl} \\
  --header "Authorization: Bearer <your key>"`}
          </pre>
        </details>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">3. Try asking Claude</h2>
        <ul className="space-y-2">
          {EXAMPLES.map((e) => (
            <li key={e} className="rounded-lg bg-slate-50 px-3 py-2 text-sm italic text-slate-700">"{e}"</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
