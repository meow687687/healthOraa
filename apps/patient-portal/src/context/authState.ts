import { createContext, useContext } from "react";
import type { AuthSession, AuthUser } from "@healthoraa/ui";

export interface AuthValue {
  user: AuthUser;
  isPrototype: boolean;
  isDemoData: boolean;
  signOut: AuthSession["signOut"];
}

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
