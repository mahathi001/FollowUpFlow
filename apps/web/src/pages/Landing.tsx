import { Link, Navigate } from "react-router";
import { Bot, CalendarCheck, LayoutDashboard, ShieldCheck } from "lucide-react";
import { Logo } from "../components/Logo";
import { useAuth } from "../lib/auth";

const FEATURES = [
  { icon: Bot, title: "Just tell Claude", text: "\"Remind me to call Priya at Acme next Friday about the renewal.\" Claude fills in the details and saves it here." },
  { icon: LayoutDashboard, title: "One dashboard", text: "See what's overdue, due today and coming up. Edit, reschedule or mark done in a click." },
  { icon: CalendarCheck, title: "Remembers after the chat ends", text: "Chats get forgotten. Your follow-ups don't. Every promise to a customer has a home and a due date." },
  { icon: ShieldCheck, title: "No AI bill", text: "FollowUpFlow has no AI inside. Your own Claude plan does the thinking; we just keep your data safe and live." },
];

export function Landing() {
  const { session } = useAuth();
  if (session) return <Navigate to="/app" replace />;
  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <div className="flex gap-2">
          <Link to="/login" className="btn-ghost">Log in</Link>
          <Link to="/signup" className="btn-primary">Get started</Link>
        </div>
      </header>
      <section className="mx-auto max-w-3xl px-4 pb-12 pt-10 text-center sm:pt-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Never forget to get back to a customer.</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">
          Tell Claude who you promised to follow up with. FollowUpFlow keeps every follow-up on one dashboard, so deals don't slip through the cracks.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/signup" className="btn-primary px-6 py-3 text-base">Start free</Link>
          <Link to="/login" className="btn-secondary px-6 py-3 text-base">Log in</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-20 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.title} className="card p-5">
            <f.icon className="text-indigo-600" size={22} />
            <h3 className="mt-3 font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{f.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
