import { cn } from "./cn";

interface GaugeProps {
  // A share from 0 to 1. Values outside that range are clamped.
  value: number;
  // Spoken with the percentage, so the arc is never the only signal.
  label: string;
  className?: string;
}

const ARC = "M 20 100 A 80 80 0 0 1 180 100";
const ARC_LENGTH = Math.PI * 80;

// Half-ring gauge for one share. The percentage is printed under the arc, so the shape is never the only signal.
export function Gauge({ value, label, className }: GaugeProps) {
  const share = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  const percent = Math.round(share * 100);
  return (
    <div role="img" aria-label={`${label}: ${percent} percent`} className={cn("relative mx-auto w-full max-w-[240px]", className)}>
      <svg viewBox="0 0 200 112" className="block w-full overflow-visible" aria-hidden="true">
        <path d={ARC} fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="16" strokeLinecap="round" />
        <path
          d={ARC}
          fill="none"
          stroke="currentColor"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${ARC_LENGTH * share} ${ARC_LENGTH}`}
          className="transition-[stroke-dasharray] duration-300 ease-out"
        />
      </svg>
      <p aria-hidden="true" className="-mt-9 text-center text-4xl font-semibold tracking-tight tabular-nums">
        {percent}%
      </p>
    </div>
  );
}
