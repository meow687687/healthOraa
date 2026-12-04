export type LockerFilter = "all" | "blood" | "imaging" | "prescriptions";

export const FILTER_OPTIONS: { id: LockerFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "blood", label: "Blood Panels" },
  { id: "imaging", label: "Imaging/Scans" },
  { id: "prescriptions", label: "Prescriptions" },
];
