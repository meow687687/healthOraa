import { Moon, Sun } from "lucide-react";
import { useAdminTheme } from "../../context/ThemeContext";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useAdminTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Dark mode"
      aria-pressed={isDark}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
      className={`theme-switcher relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-aura-line bg-aura-s2 text-text-secondary transition-colors hover:bg-aura-s3 hover:text-text-primary ${className}`}
    >
      <Sun
        aria-hidden="true"
        className={`theme-switcher__icon absolute h-[18px] w-[18px] ${isDark ? "theme-switcher__icon--hidden" : "theme-switcher__icon--visible"}`}
      />
      <Moon
        aria-hidden="true"
        className={`theme-switcher__icon absolute h-[18px] w-[18px] ${isDark ? "theme-switcher__icon--visible" : "theme-switcher__icon--hidden"}`}
      />
    </button>
  );
}
