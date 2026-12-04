import { useEffect, useState } from "react";
import { Clock3, MessageCircle } from "lucide-react";
import { BTN_PRIMARY, ERROR_TEXT, SkeletonBlock } from "@healthoraa/ui";
import { usePatient } from "../../context/PatientContext";
import { useActiveProgram } from "../../hooks/useActiveProgram";
import { useSaveDayLog } from "../../hooks/useSaveDayLog";
import { WATER_MAX_ML, WATER_STEP_ML } from "../../lib/meals";
import type { ActiveProgramData, DayLog, MealId } from "../../types/program";
import { ProgressTracker } from "./ProgressTracker";
import { WaterCard } from "./WaterCard";
import { MealComplianceCard } from "./MealComplianceCard";
import { DietitianNoteBanner } from "./DietitianNoteBanner";
import { ProgramChatDrawer } from "../chat/ProgramChatDrawer";
import { NextVisitCard } from "../today/NextVisitCard";

// Re-renders every minute so the visit countdown stays current.
const useNow = (): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

// The landing screen: what is next, today's plan, then the programme as a whole.
export default function ActiveProgramView({ onOpenConsultations }: { onOpenConsultations: () => void }) {
  const patient = usePatient();
  const query = useActiveProgram();
  const now = useNow();

  // The visit summary sits outside the programme guards, so a programme failure never hides it.
  return (
    <div className="space-y-6">
      <NextVisitCard now={now} onOpen={onOpenConsultations} />
      {query.isPending && <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Loading your program"><SkeletonBlock className="h-48" /><SkeletonBlock className="h-48" /></div>}
      {query.isError && (
        <div role="alert" className="rounded-2xl border border-aura-line2 bg-aura-s1 p-5 text-sm text-text-secondary">
          <p>Could not load your program</p>
          <button type="button" onClick={() => void query.refetch()} className="mt-3 min-h-[44px] rounded border border-aura-line2 px-4 text-text-primary hover:bg-aura-s2">Try again</button>
        </div>
      )}
      {query.data && <ProgramDashboard patientId={patient.id} data={query.data} />}
    </div>
  );
}

function ProgramDashboard({ patientId, data }: { patientId: string; data: ActiveProgramData }) {
  const { program, dayLogs } = data;
  const [chatOpen, setChatOpen] = useState(false);
  const save = useSaveDayLog(patientId, program);

  const today: DayLog = dayLogs.find((day) => day.dayNumber === program.currentDay) ?? {
    dayNumber: program.currentDay,
    waterMl: 0,
    meals: [],
  };

  const addWater = () => save.mutate({ ...today, waterMl: Math.min(today.waterMl + WATER_STEP_ML, WATER_MAX_ML) });

  const toggleMeal = (meal: MealId) =>
    save.mutate({
      ...today,
      meals: today.meals.includes(meal) ? today.meals.filter((item) => item !== meal) : [...today.meals, meal],
    });

  return (
    <div className="space-y-6">
      <section aria-labelledby="today-plan-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="today-plan-title" className="text-lg font-semibold text-text-primary">Today&apos;s plan</h2>
            <p className="text-sm text-text-secondary">Day {program.currentDay} of {program.durationDays}</p>
          </div>
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            disabled={program.assignmentStatus !== "assigned" || !program.nutritionist}
            className={BTN_PRIMARY}
          >
            {program.assignmentStatus === "assigned" && program.nutritionist
              ? <MessageCircle className="h-4 w-4" aria-hidden="true" />
              : <Clock3 className="h-4 w-4" aria-hidden="true" />}
            {program.assignmentStatus === "assigned" && program.nutritionist ? "Message dietitian" : "Nutritionist being assigned"}
          </button>
        </div>
        {program.assignmentStatus === "pending" && (
          <div role="status" className="rounded-2xl border border-accent-blue/20 bg-accent-blue/10 p-4">
            <p className="text-sm font-semibold text-text-primary">Your nutritionist is being assigned</p>
            <p className="mt-1 text-sm text-text-secondary">Your program is active. Messaging will be available as soon as your nutritionist is assigned.</p>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <WaterCard waterMl={today.waterMl} onAdd={addWater} />
          <MealComplianceCard meals={today.meals} onToggle={toggleMeal} />
        </div>
        {save.isError && <p role="alert" className={ERROR_TEXT}>Could not save today&apos;s log: {save.error.message}</p>}
      </section>

      {program.assignmentStatus === "assigned" && (
        <DietitianNoteBanner note={program.latestNote} nutritionistName={program.nutritionist?.name ?? null} />
      )}

      <section aria-labelledby="programme-title" className="space-y-4">
        <h2 id="programme-title" className="text-lg font-semibold text-text-primary">Your programme</h2>
        <ProgressTracker program={program} />
      </section>

      <ProgramChatDrawer isOpen={chatOpen} onClose={() => setChatOpen(false)} program={program} />
    </div>
  );
}
