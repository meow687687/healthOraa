import { useState } from "react";
import type { ReactNode } from "react";
import { AuthSplash, UnauthorizedCard, isAuthEnabled, useAuthSession } from "@healthoraa/ui";
import type { AuthUser } from "@healthoraa/ui";
import { supabase } from "../lib/supabase";
import {
  clearDeviceBookings,
  dismissLegacyBookingNotice,
  hasLegacyBookingNotice,
} from "../lib/deviceBookingStore";
import LoginView from "../components/auth/LoginView";
import { AuthContext } from "./authState";

// Supabase sign-in is on unless VITE_AUTH_ENABLED=false, which keeps the offline prototype identity.
const AUTH_ENABLED = isAuthEnabled(import.meta.env);

const PROTOTYPE_USER: AuthUser = {
  id: "22222222-2222-2222-2222-222222222222",
  email: "patient@healthoraa.com",
  role: "patient",
  fullName: "Priya Mehta",
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [showLegacyBookingNotice, setShowLegacyBookingNotice] = useState(
    hasLegacyBookingNotice,
  );
  const session = useAuthSession(supabase, { enabled: AUTH_ENABLED, requiredRole: "patient" });
  const signOut = async (): Promise<void> => {
    clearDeviceBookings();
    await session.signOut();
  };
  const isPrototype = session.status === "bypass";
  const isDemoData = isPrototype || import.meta.env.VITE_DEMO_DATA === "true";
  const user = isPrototype ? PROTOTYPE_USER : session.status === "authorized" ? session.user : null;

  if (!user) {
    if (session.status === "loading") return <AuthSplash label="Checking your session..." />;
    if (session.status === "unauthorized") {
      return (
        <UnauthorizedCard
          portalLabel="Patient Portal"
          requiredRole="patient"
          email={session.email}
          role={session.user?.role ?? null}
          problem={session.problem}
          onSignOut={session.signOut}
        />
      );
    }
    return <LoginView onSignIn={session.signIn} />;
  }

  return (
    <AuthContext.Provider value={{ user, isPrototype, isDemoData, signOut }}>
      {children}
      {showLegacyBookingNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom)+0.75rem)] z-50 mx-auto flex max-w-lg items-start gap-3 rounded-featured border border-aura-line2 bg-aura-s1 p-4 text-text-primary shadow-xl lg:bottom-5"
        >
          <p className="min-w-0 flex-1 text-sm leading-relaxed text-text-secondary">
            A previous unsent visit request was cleared from this device to
            protect your privacy. It was not sent to the clinic or confirmed.
            If you still need an appointment, please book again.
          </p>
          <button
            type="button"
            onClick={() => {
              dismissLegacyBookingNotice();
              setShowLegacyBookingNotice(false);
            }}
            className="min-h-11 shrink-0 rounded-full px-3 text-sm font-medium text-text-primary transition-colors hover:bg-aura-s2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </AuthContext.Provider>
  );
}
