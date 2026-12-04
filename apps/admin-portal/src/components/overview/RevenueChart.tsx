import {
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Line,
  ComposedChart,
} from "recharts";
import { EmptyState } from "@healthoraa/ui";
import { BarChart3 } from "lucide-react";
import {
  formatInrCompact,
  formatInrFull,
  formatIstDay,
} from "../../lib/format";
import type { DashboardSummary } from "../../hooks/useDashboardSummary";
import { ChartCard, ValueTable } from "./ChartCard";

// Loaded on demand from OverviewView, so the rest of the admin does not download Recharts.
export default function RevenueChart({
  summary,
}: {
  summary: DashboardSummary;
}) {
  const previous = summary.revenue_previous_daily.map(
    (point) => point.revenue_inr,
  );
  const rows = summary.daily.map((point, index) => ({
    day: point.day,
    label: formatIstDay(point.day),
    current: point.revenue_inr,
    previous: previous[index] ?? 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.current, 0);
  const previousTotal = rows.reduce((sum, row) => sum + row.previous, 0);
  const hasData = rows.some((row) => row.current > 0 || row.previous > 0);

  return (
    <ChartCard
      className="lg:col-span-8"
      title="Captured revenue"
      description={`Last ${summary.window_days} days, against the ${summary.window_days} days before. ${formatInrFull(total)} captured.`}
      chart={
        hasData ? (
          <div className="space-y-2">
            <ul
              aria-label="Revenue chart series"
              className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-text-muted"
            >
              <li className="inline-flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-sm bg-accent-teal"
                  aria-hidden="true"
                />
                This period
              </li>
              <li className="inline-flex items-center gap-2">
                <span
                  className="w-4 border-t border-dashed border-text-muted"
                  aria-hidden="true"
                />
                Previous period
              </li>
            </ul>
            <div
              className="h-64 w-full"
              role="img"
              aria-label={`Captured revenue over the last ${summary.window_days} days. This period: ${formatInrFull(total)}. Previous period: ${formatInrFull(previousTotal)}.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={rows}
                  margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={formatInrCompact}
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--chart-axis)", strokeOpacity: 0.4 }}
                    contentStyle={{
                      background: "var(--chart-tooltip-background)",
                      border: "1px solid var(--chart-tooltip-border)",
                      borderRadius: 4,
                      color: "var(--chart-tooltip-text)",
                      fontSize: 13,
                    }}
                    formatter={(value, name) => [
                      formatInrFull(Number(value)),
                      name === "current" ? "This period" : "Previous period",
                    ]}
                    labelFormatter={(label) => String(label)}
                  />
                  <Line
                    type="monotone"
                    dataKey="previous"
                    stroke="var(--chart-previous)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="current"
                    stroke="var(--chart-current)"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{
                      r: 4,
                      fill: "var(--chart-current)",
                      stroke: "var(--chart-current-outline)",
                      strokeWidth: 2,
                    }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={BarChart3}
            title="No captured payments yet"
            description="Revenue appears here once payments are captured."
          />
        )
      }
      table={
        <ValueTable
          columns={["This period", "Previous period"]}
          caption="Captured revenue by day"
          rows={rows.map((row) => ({
            label: row.label,
            values: [formatInrFull(row.current), formatInrFull(row.previous)],
          }))}
        />
      }
    />
  );
}
