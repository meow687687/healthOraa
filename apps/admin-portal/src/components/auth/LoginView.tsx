import { LoginCard } from "@healthoraa/ui";
import type { DevPersona } from "@healthoraa/ui";
import { ThemeToggle } from "../shell/ThemeToggle";

// One-click persona only in development builds, so the shared password never ships to production.
const PERSONAS: DevPersona[] = [
  { label: "Sign in as Demo Admin", email: "admin@healthoraa.com", password: "HealthOraa@2026" },
];

export default function LoginView({ onSignIn }: { onSignIn: (email: string, password: string) => Promise<string | null> }) {
  return (
    <div className="relative">
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle className="border-0 bg-aura-s1/80 shadow-sm backdrop-blur-sm" />
      </div>
      <LoginCard portalLabel="Admin Console" personas={import.meta.env.DEV ? PERSONAS : []} onSignIn={onSignIn} />
    </div>
  );
}
