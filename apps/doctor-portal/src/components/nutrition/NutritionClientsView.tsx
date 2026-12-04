import { useState } from "react";
import { Apple, MessageCircle, Users } from "lucide-react";
import { Badge, ERROR_BOX, PANEL, SkeletonBlock } from "@healthoraa/ui";
import { useAssignedNutritionPrograms } from "../../hooks/useNutritionPrograms";
import type { NutritionProgram } from "../../hooks/useNutritionPrograms";
import { NutritionProgramThread } from "./NutritionProgramThread";

function ProgramClientCard({ program, open, onToggle }: { program: NutritionProgram; open: boolean; onToggle: () => void }) {
  return (
    <article className={`${PANEL} border border-aura-line`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-aura-s2 font-display text-sm font-medium text-text-secondary">
            {(program.patient?.full_name ?? "Client").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-medium text-text-primary">{program.patient?.full_name ?? "Client"}</h2>
            <p className="mt-1 text-sm text-text-secondary">{program.program?.title ?? "Nutrition program"}</p>
            <p className="mt-2 text-xs text-text-muted">Started {new Date(program.started_at).toLocaleDateString()} · Ends {new Date(program.expires_at).toLocaleDateString()}</p>
          </div>
        </div>
        <button type="button" onClick={onToggle} aria-expanded={open} className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded border border-aura-line2 bg-aura-s1 px-4 text-sm font-medium text-text-primary transition-colors hover:bg-aura-s2">
          <MessageCircle className="h-4 w-4 text-accent-blue" aria-hidden="true" />
          {open ? "Close messages" : "Open messages"}
        </button>
      </div>
      {open && <NutritionProgramThread program={program} />}
    </article>
  );
}

export default function NutritionClientsView() {
  const clients = useAssignedNutritionPrograms();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-2xl border border-accent-emerald/20 bg-accent-emerald/10 p-3 text-accent-emerald"><Apple className="h-5 w-5" aria-hidden="true" /></span>
          <div><h2 className="text-xl font-bold tracking-tight text-text-primary">Nutrition clients</h2><p className="mt-1 text-sm text-text-secondary">Active programs assigned to your care</p></div>
        </div>
        <Badge tone="blue"><Users className="h-3.5 w-3.5" />{clients.data?.length ?? 0} active</Badge>
      </header>
      {clients.isPending && <div className="space-y-3" aria-busy="true" aria-label="Loading clients"><SkeletonBlock className="h-28" /><SkeletonBlock className="h-28" /></div>}
      {clients.isError && <div role="alert" className={ERROR_BOX}>Could not load assigned clients: {clients.error.message} <button type="button" onClick={() => void clients.refetch()} className="ml-2 min-h-[44px] underline underline-offset-4">Try again</button></div>}
      {clients.data?.length === 0 && (
        <div className={`${PANEL} py-12 text-center`}>
          <Users className="mx-auto h-6 w-6 text-text-muted" aria-hidden="true" />
          <h2 className="mt-3 font-semibold text-text-primary">No active clients assigned</h2>
          <p className="mt-1 text-sm text-text-secondary">New program clients will appear here after assignment.</p>
        </div>
      )}
      {clients.data && clients.data.length > 0 && (
        <div className="space-y-3">
          {clients.data.map((program) => (
            <ProgramClientCard
              key={program.id}
              program={program}
              open={openId === program.id}
              onToggle={() => setOpenId((current) => current === program.id ? null : program.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
