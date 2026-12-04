import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

// Heading block for the current admin view. The sticky shell header already provides the page-level h1.
export function ViewHeader({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-aura-line pb-6">
      <div className="flex min-w-0 items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded border border-aura-line bg-aura-s1 text-text-secondary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-heading-sm font-medium tracking-tight text-text-primary md:text-heading">{title}</h2>
          <p className="mt-1.5 max-w-2xl text-caption leading-relaxed text-text-secondary">{subtitle}</p>
        </div>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}
