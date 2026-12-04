// Demo catalogues and sample records are used only when a development build turns demo data on
// (see setDemoDataMode). Otherwise a failed query reaches the caller as an error, and an empty
// result stays empty, so the screen shows its real error or empty state instead of invented data.
let demoDataEnabled = false;

export const setDemoDataMode = (enabled: boolean): void => {
  demoDataEnabled = enabled;
};

export const isDemoDataMode = (): boolean => demoDataEnabled;

// Runs a Supabase list query. In demo mode, falls back when the query fails or returns no rows.
export const withFallback = async <T>(
  load: () => Promise<T[]>,
  fallback: T[],
  label: string,
): Promise<T[]> => {
  if (!demoDataEnabled) return load();
  try {
    const rows = await load();
    if (rows.length > 0) return rows;
  } catch (err) {
    console.warn(`[ui] ${label}: query failed, using demo data`, err);
    return fallback;
  }
  return fallback;
};

// Single-record variant. In demo mode, falls back when the query fails or throws.
// Outside demo mode a throw reaches the caller, so "not found" surfaces as an error state.
export const withSingleFallback = async <T>(load: () => Promise<T>, fallback: T, label: string): Promise<T> => {
  if (!demoDataEnabled) return load();
  try {
    return await load();
  } catch (err) {
    console.warn(`[ui] ${label}: query failed, using demo data`, err);
    return fallback;
  }
};
