/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

export type AdminTheme = "light" | "dark";

interface ThemeValue {
  theme: AdminTheme;
  toggleTheme: () => void;
}

const STORAGE_KEY = "healthoraa-admin-theme";
const ThemeContext = createContext<ThemeValue | null>(null);

function getInitialTheme(): AdminTheme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(theme: AdminTheme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;

  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Keep the current page usable when browser storage is disabled.
  }
}

export function AdminThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<AdminTheme>(getInitialTheme);
  const transitionTimer = useRef<number | null>(null);
  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    const nextTheme: AdminTheme = root.dataset.theme === "dark" ? "light" : "dark";
    root.classList.add("theme-changing");
    applyTheme(nextTheme);
    setTheme(nextTheme);
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => {
      root.classList.remove("theme-changing");
      transitionTimer.current = null;
    }, 280);
  }, []);
  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAdminTheme(): ThemeValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useAdminTheme must be used inside AdminThemeProvider");
  return context;
}
