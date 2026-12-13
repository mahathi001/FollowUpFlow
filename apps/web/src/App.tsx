import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { AuthProvider, useAuth } from "./lib/auth";
import { supabaseConfigured } from "./lib/supabase";
import { Layout } from "./components/Layout";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Connect } from "./pages/Connect";

/** Sends logged-out users to /login, remembering where they were going (e.g. a link from Claude). */
function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="p-8 text-center text-sm text-slate-500">Loading...</p>;
  if (!session) {
    sessionStorage.setItem("returnTo", location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function ReturnTo() {
  const target = sessionStorage.getItem("returnTo");
  sessionStorage.removeItem("returnTo");
  return <Navigate to={target && target.startsWith("/app") ? target : "/app"} replace />;
}

export default function App() {
  if (!supabaseConfigured) {
    return (
      <p className="p-8 text-center text-sm text-red-700">
        Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY. See README.
      </p>
    );
  }
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login mode="login" />} />
          <Route path="/signup" element={<Login mode="signup" />} />
          <Route path="/welcome" element={<Protected><ReturnTo /></Protected>} />
          <Route element={<Protected><Layout /></Protected>}>
            <Route path="/app" element={<Dashboard />} />
            <Route path="/connect" element={<Connect />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
