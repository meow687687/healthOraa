import { lazy, Suspense, useState, useTransition } from "react";
import { Apple, Calendar, Stethoscope, UserCheck, Users } from "lucide-react";
import { PortalRail, SHEET, SkeletonBlock, SkipLink } from "@healthoraa/ui";
import { TopBar } from "./components/shell/TopBar";
import { useDoctor } from "./context/DoctorContext";
import { usePractitionerProfile } from "./hooks/usePractitionerProfile";

const ConsultationQueueView = lazy(
  () => import("./components/queue/ConsultationQueueView"),
);
const PractitionerProfileView = lazy(
  () => import("./components/profile/PractitionerProfileView"),
);
const PatientsView = lazy(() => import("./components/patients/PatientsView"));
const ScheduleView = lazy(() => import("./components/schedule/ScheduleView"));
const NutritionClientsView = lazy(
  () => import("./components/nutrition/NutritionClientsView"),
);

export type DoctorView = "queue" | "schedule" | "patients" | "nutrition" | "profile";

const PAGE_TITLES: Record<DoctorView, string> = {
  queue: "Queue",
  schedule: "Schedule",
  patients: "Patients",
  nutrition: "Nutrition clients",
  profile: "Profile",
};

const GROUPS = [
  {
    id: "main",
    title: null,
    items: [
      { id: "queue" as const, label: "Queue", icon: Stethoscope },
      { id: "schedule" as const, label: "Schedule", icon: Calendar },
      { id: "patients" as const, label: "Patients", icon: Users },
      { id: "profile" as const, label: "Profile", icon: UserCheck },
    ],
  },
];

const NUTRITION_GROUPS = [
  {
    id: "nutrition",
    title: null,
    items: [
      { id: "nutrition" as const, label: "Programs", icon: Apple },
      { id: "profile" as const, label: "Profile", icon: UserCheck },
    ],
  },
];

export default function App() {
  const [view, setView] = useState<DoctorView>("queue");
  const [isPending, startTransition] = useTransition();
  const { activeConsultationId, setActiveConsultationId } = useDoctor();
  const profile = usePractitionerProfile();

  if (profile.isPending) {
    return (
      <div className="min-h-screen bg-frame p-2 md:p-4">
        <div className={SHEET}>
          <main className="mx-auto w-full max-w-5xl space-y-5 p-6" aria-busy="true" aria-label="Loading practitioner workspace">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-72" />
          </main>
        </div>
      </div>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <main role="alert" className="flex min-h-screen items-center justify-center bg-aura-canvas p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-text-primary">Could not load your practitioner profile</h1>
          <p className="text-sm text-text-secondary">{profile.error?.message ?? "Try again in a moment."}</p>
          <button type="button" className="min-h-11 rounded bg-accent-action px-5 py-2.5 text-sm font-semibold text-ink" onClick={() => void profile.refetch()}>Retry</button>
        </div>
      </main>
    );
  }

  const isNutritionist = profile.data.practitionerType === "nutritionist";
  const groups = isNutritionist ? NUTRITION_GROUPS : GROUPS;
  const activeView = isNutritionist && view !== "profile" ? "nutrition" : view;

  const selectView = (nextView: DoctorView): void => {
    if (nextView !== "queue") setActiveConsultationId(null);
    startTransition(() => setView(nextView));
  };

  const pageTitle =
    activeView === "queue" && activeConsultationId
      ? "Consultation room"
      : PAGE_TITLES[activeView];

  return (
    <div className="h-dvh w-full overflow-hidden bg-frame font-sans text-text-primary antialiased md:h-auto md:min-h-screen md:overflow-visible">
      <SkipLink />
      <PortalRail groups={groups} active={activeView} onSelect={selectView} />

      <div className="flex h-full min-h-0 min-w-0 flex-col md:h-auto md:min-h-screen md:pl-16 xl:pl-[232px]">
        <div className={SHEET}>
          <TopBar pageTitle={pageTitle} />
          <main
            id="main-content"
            tabIndex={-1}
            aria-busy={isPending}
            className="mx-auto mb-[calc(5rem+env(safe-area-inset-bottom))] min-h-0 w-full max-w-5xl flex-1 overflow-y-auto p-4 pb-6 md:mb-0 md:overflow-visible md:p-6 md:pb-8 lg:p-8"
          >
            <Suspense
              fallback={
                <div
                  aria-busy="true"
                  aria-label="Loading workspace"
                  className="min-h-[20rem] space-y-5"
                >
                  <SkeletonBlock className="h-8 w-48" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <SkeletonBlock className="h-36" />
                    <SkeletonBlock className="h-36" />
                  </div>
                  <SkeletonBlock className="h-48" />
                </div>
              }
            >
              <div key={activeView} className="portal-view-enter">
                {!isNutritionist && view === "queue" && <ConsultationQueueView />}
                {!isNutritionist && view === "schedule" && <ScheduleView />}
                {!isNutritionist && view === "patients" && <PatientsView />}
                {activeView === "nutrition" && <NutritionClientsView />}
                {view === "profile" && <PractitionerProfileView />}
              </div>
            </Suspense>
          </main>
        </div>
      </div>
    </div>
  );
}
