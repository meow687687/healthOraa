import { createContext, useContext } from "react";

export interface PatientIdentity {
  id: string;
  displayName: string;
}

export const PatientContext = createContext<PatientIdentity | null>(null);

export function usePatient(): PatientIdentity {
  const ctx = useContext(PatientContext);
  if (!ctx) throw new Error("usePatient must be used inside PatientProvider");
  return ctx;
}
