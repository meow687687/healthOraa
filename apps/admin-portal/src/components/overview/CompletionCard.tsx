import { Gauge, PEACH, cn } from "@healthoraa/ui";
import { formatCount } from "../../lib/format";
import type { DashboardSummary } from "../../hooks/useDashboardSummary";

// Share of booked consultations that were completed in the window. Built from the funnel the summary already returns.
export function CompletionCard({ summary }: { summary: DashboardSummary }) {
  const { booked, paid, completed } = summary.funnel;
  const completedShare = booked > 0 ? completed / booked : 0;
  const paidShare = booked > 0 ? Math.min(100, Math.round((paid / booked) * 100)) : 0;

  return (
    <article aria-labelledby="completion-title" className={cn(PEACH, "flex h-full flex-col gap-6")}>
      <div>
        <h3 id="completion-title" className="text-base font-semibold">
          Consultations completed
        </h3>
        <p className="mt-1 text-[13px] text-peach-ink/80">Last {summary.window_days} days</p>
      </div>
      <Gauge value={completedShare} label="Consultations completed" className="text-accent-blue" />
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Booked" value={formatCount(booked)} />
        <Stat label="Paid" value={formatCount(paid)} />
        <Stat label="Completed" value={formatCount(completed)} />
      </dl>
      <p className="mt-auto text-[13px] text-peach-ink/80">{paidShare}% of bookings were paid before the consultation.</p>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-aura-s1/60 px-2 py-3">
      <dt className="text-[12px] text-peach-ink/80">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
