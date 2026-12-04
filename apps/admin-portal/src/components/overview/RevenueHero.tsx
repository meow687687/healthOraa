import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { HERO, cn } from "@healthoraa/ui";
import { formatCount, formatInrCompact, formatInrFull, percentChange } from "../../lib/format";
import type { DashboardSummary, Pair } from "../../hooks/useDashboardSummary";

// The headline figure of the last week, set in display type on the indigo hero. The other counts sit in tiles beneath it.
export function RevenueHero({ summary }: { summary: DashboardSummary }) {
  const revenue = summary.kpis.revenue_inr;
  return (
    <article aria-labelledby="hero-revenue" className={cn(HERO, "flex h-full min-h-[320px] flex-col justify-between gap-10")}>
      <div className="relative">
        <p id="hero-revenue" className="font-display text-body font-medium text-white/85">
          Captured revenue, 7 days
        </p>
        <p className="mt-3 font-display text-heading-lg font-medium leading-none tracking-tight tabular-nums md:text-display">
          {formatInrCompact(revenue.current)}
        </p>
        <p className="mt-4 text-body text-white/85">
          {formatInrFull(revenue.current)} captured. <Delta pair={revenue} />
        </p>
      </div>
      <dl className="relative grid grid-cols-1 gap-3 sm:grid-cols-3">
        <HeroTile label="Shop orders" value={formatCount(summary.kpis.orders.current)} pair={summary.kpis.orders} />
        <HeroTile label="Consultations booked" value={formatCount(summary.kpis.bookings.current)} pair={summary.kpis.bookings} />
        <HeroTile label="New enrolments" value={formatCount(summary.kpis.enrolments.current)} pair={summary.kpis.enrolments} />
      </dl>
    </article>
  );
}
// Change against the week before. A figure that had no earlier activity reads as new, not as an infinite rise.
function Delta({ pair }: { pair: Pair }) {
  const change = percentChange(pair.current, pair.previous);
  if (change === null) return <span>{pair.current > 0 ? "New this week" : "No activity"}</span>;
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Icon className="h-4 w-4" aria-hidden="true" />
      {Math.abs(change).toFixed(0)}% vs last week
    </span>
  );
}

function HeroTile({ label, value, pair }: { label: string; value: string; pair: Pair }) {
  return (
    <div className="border-t border-white/25 pt-4">
      <dt className="text-[13px] font-medium text-white/85">{label}</dt>
      <dd className="mt-2 font-display text-subheading font-medium tabular-nums">{value}</dd>
      <dd className="mt-1 text-[13px] text-white/80">
        <Delta pair={pair} />
      </dd>
    </div>
  );
}
