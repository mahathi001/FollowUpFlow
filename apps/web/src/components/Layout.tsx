import { NavLink, Outlet, useNavigate } from "react-router";
import { LayoutDashboard, LogOut, Plug } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Logo } from "./Logo";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"
  }`;

export function Layout() {
  const { session } = useAuth();
  const navigate = useNavigate();

  async function logout() {
    await supabase.auth.signOut();
    navigate("/login");
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <NavLink to="/app">
            <Logo />
          </NavLink>
          <nav className="flex items-center gap-1">
            <NavLink to="/app" end className={navClass}>
              <LayoutDashboard size={16} /> <span className="hidden sm:inline">Dashboard</span>
            </NavLink>
            <NavLink to="/connect" className={navClass}>
              <Plug size={16} /> <span className="hidden sm:inline">Connect Claude</span>
            </NavLink>
            <span className="mx-2 hidden h-6 w-px bg-slate-200 md:block" />
            <span className="hidden max-w-48 truncate text-sm text-slate-500 md:block">{session?.user.email}</span>
            <button onClick={logout} className="btn-ghost px-3" title="Log out">
              <LogOut size={16} />
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
