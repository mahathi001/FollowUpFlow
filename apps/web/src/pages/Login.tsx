import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Logo } from "../components/Logo";

export function Login({ mode }: { mode: "login" | "signup" }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to="/welcome" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (password.length < 8) return setError("Password must be at least 8 characters");
    setBusy(true);
    const res =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    if (mode === "signup" && !res.data.session) {
      return setInfo("Check your inbox to confirm your email, then log in.");
    }
    navigate("/welcome"); // returns to the page they were sent from, e.g. a link from Claude
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex justify-center">
          <Logo className="text-xl" />
        </Link>
        <div className="card p-6">
          <h1 className="text-xl font-semibold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="mb-5 mt-1 text-sm text-slate-500">
            {mode === "login" ? "Log in to see your follow-ups." : "Free while in beta. No credit card."}
          </p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            {info && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}
            </button>
          </form>
        </div>
        <p className="mt-4 text-center text-sm text-slate-500">
          {mode === "login" ? (
            <>No account? <Link className="font-medium text-indigo-600" to="/signup">Sign up</Link></>
          ) : (
            <>Already have an account? <Link className="font-medium text-indigo-600" to="/login">Log in</Link></>
          )}
        </p>
      </div>
    </div>
  );
}
