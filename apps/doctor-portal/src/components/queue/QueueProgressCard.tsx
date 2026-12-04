import { Gauge, PEACH, cn } from "@healthoraa/ui";

interface QueueProgressCardProps {
  total: number;
  completed: number;
  inProgress: number;
  scheduled: number;
}

// Share of today's consultations already completed, with the live counts beside it.
export function QueueProgressCard({ total, completed, inProgress, scheduled }: QueueProgressCardProps) {
  const share = total > 0 ? completed / total : 0;
  return (
    <article aria-labelledby="queue-progress-title" className={cn(PEACH, "flex h-full flex-col gap-6")}>
      <div>
        <h3 id="queue-progress-title" className="text-base font-semibold">
          Today&apos;s progress
        </h3>
        <p className="mt-1 text-[13px] text-peach-ink/80">
          {completed} of {total} consultation{total === 1 ? "" : "s"} completed
        </p>
      </div>
      <Gauge value={share} label="Consultations completed today" className="text-accent-blue" />
      <dl className="mt-auto grid grid-cols-3 gap-2 text-center">
        <Stat label="In room" value={inProgress} />
        <Stat label="Scheduled" value={scheduled} />
        <Stat label="Completed" value={completed} />
      </dl>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white/60 px-2 py-3">
      <dt className="text-[12px] text-peach-ink/80">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
