/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { AuthSplash, UnauthorizedCard, isAuthEnabled, useAuthSession } from "@healthoraa/ui";
import type { AuthSession, AuthUser } from "@healthoraa/ui";
import { supabase } from "../lib/supabase";
import LoginView from "../components/auth/LoginView";
import { ThemeToggle } from "../components/shell/ThemeToggle";

// Supabase sign-in is on unless VITE_AUTH_ENABLED=false, which keeps the offline prototype identity.
const AUTH_ENABLED = isAuthEnabled(import.meta.env);

const PROTOTYPE_USER: AuthUser = {
  id: "00000000-0000-4000-8000-00000000ad31",
  email: "admin@healthoraa.com",
  role: "admin",
  fullName: "Demo Admin",
};

interface AuthValue {
  user: AuthUser;
  isPrototype: boolean;
  isDemoData: boolean;
  signOut: AuthSession["signOut"];
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useAuthSession(supabase, { enabled: AUTH_ENABLED, requiredRole: "admin" });
  const isPrototype = session.status === "bypass";
  const isDemoData = isPrototype || import.meta.env.VITE_DEMO_DATA === "true";
  const user = isPrototype ? PROTOTYPE_USER : session.status === "authorized" ? session.user : null;

  if (!user) {
    if (session.status === "loading") return <AuthSplash label="Checking your session" />;
    if (session.status === "unauthorized") {
      return (
        <div className="relative">
          <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
            <ThemeToggle className="border-0 bg-aura-s1/80 shadow-sm backdrop-blur-sm" />
          </div>
          <UnauthorizedCard
            portalLabel="Admin Console"
            requiredRole="admin"
            email={session.email}
            role={session.user?.role ?? null}
            problem={session.problem}
            onSignOut={session.signOut}
          />
        </div>
      );
    }
    return <LoginView onSignIn={session.signIn} />;
  }

  return (
    <AuthContext.Provider value={{ user, isPrototype, isDemoData, signOut: session.signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
