import { AccountMenu, Badge } from "@healthoraa/ui";
import { isSeededDemoPractitionerId } from "@healthoraa/types";
import { useAuth } from "../../context/AuthContext";
import { useDoctor } from "../../context/DoctorContext";
import { usePractitionerProfile } from "../../hooks/usePractitionerProfile";

// "Dr. Arishta Sharma, MD" -> "AS"
const initialsOf = (displayName: string): string =>
  displayName
    .replace(/^Dr\.\s*/, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

export function TopBar({ pageTitle }: { pageTitle: string }) {
  const { doctor, isAccepting, toggleAccepting } = useDoctor();
  const { user, isPrototype, isDemoData, signOut } = useAuth();
  const profile = usePractitionerProfile();
  const isDemoPractitioner = isSeededDemoPractitionerId(doctor.id);
  const canToggleAcceptance =
    !isDemoPractitioner &&
    profile.data?.dataSource === "live" &&
    profile.data.verificationStatus === "verified";
  const blockedStatus = isDemoPractitioner
    ? "Demo · not audited"
    : profile.isPending
      ? "Checking verification"
      : profile.isError
        ? "Acceptance unavailable"
        : profile.data?.verificationStatus === "pending"
          ? "Verification pending"
          : profile.data?.verificationStatus === "rejected"
            ? "Verification rejected"
            : "Consultations paused";

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-aura-line bg-aura-s1/90 px-4 py-3 backdrop-blur-md lg:h-20 lg:flex-nowrap lg:px-8 lg:py-0">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aura-s3 text-xs font-bold text-text-primary">
          {initialsOf(doctor.displayName)}
        </div>
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-medium tracking-tight text-text-primary lg:text-xl">
            {pageTitle}
          </h1>
          <p className="truncate text-sm text-text-secondary">
            {doctor.displayName}
          </p>
          {doctor.registrationNumber && (
            <p className="truncate font-mono text-xs text-text-muted">
              {doctor.registrationNumber}
            </p>
          )}
        </div>
        {!isPrototype ? (
          <AccountMenu
            email={user.email}
            role={user.role}
            displayName={doctor.displayName}
            onSignOut={() => void signOut()}
          />
        ) : null}
      </div>

      <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap">
        {canToggleAcceptance ? (
          <button
            type="button"
            onClick={toggleAccepting}
            aria-pressed={isAccepting}
            title="Toggle whether new consultations can be booked"
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue"
          >
            <Badge tone={isAccepting ? "emerald" : "neutral"}>
              <span className="sm:hidden">
                {isAccepting ? "Accepting" : "Paused"}
              </span>
              <span className="hidden sm:inline">
                {isAccepting
                  ? "Accepting Consultations"
                  : "Consultations Paused"}
              </span>
            </Badge>
          </button>
        ) : (
          <Badge tone={isDemoPractitioner ? "violet" : "amber"}>
            <span className="sm:hidden">
              {isDemoPractitioner ? "Demo · not audited" : "Paused"}
            </span>
            <span className="hidden sm:inline">{blockedStatus}</span>
          </Badge>
        )}
        {isDemoData ? (
          <Badge tone="violet" className="text-xs">
            <span className="sm:hidden">Demo records</span>
            <span className="hidden sm:inline">
              Demo data · synthetic records
            </span>
          </Badge>
        ) : null}
      </div>
    </header>
  );
}
