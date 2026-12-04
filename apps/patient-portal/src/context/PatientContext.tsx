import { useMemo } from "react";
import type { ReactNode } from "react";
import { useAuth } from "./authState";
import { PatientContext } from "./patientState";
import type { PatientIdentity } from "./patientState";

export function PatientProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const value = useMemo<PatientIdentity>(() => ({ id: user.id, displayName: user.fullName }), [user]);
  return <PatientContext.Provider value={value}>{children}</PatientContext.Provider>;
}
