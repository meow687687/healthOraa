import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./cn";
import { LABEL } from "./tokens";

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  // Appended after the default hull classes, so width and padding can be overridden per drawer.
  className?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const FIELD =
  "input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled])";

// Shared slide-out hull for every form drawer and detail drawer.
// Owns Escape-to-close, focus entry/trap/restore, and body scroll lock.
export function Drawer({
  isOpen,
  onClose,
  labelledBy,
  children,
  className,
}: DrawerProps) {
  const asideRef = useRef<HTMLElement>(null);
  // Keep the latest onClose without re-running the focus effect on every parent render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = (): HTMLElement[] =>
      Array.from(
        asideRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [],
      );

    // Wait one frame so the aside is no longer inert/translated before focusing.
    const frame = requestAnimationFrame(() => {
      const field = asideRef.current?.querySelector<HTMLElement>(FIELD);
      (field ?? focusables()[0])?.focus();
    });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !asideRef.current?.contains(active);
      const activeIsFocusable = items.includes(active as HTMLElement);

      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      } else if (active instanceof HTMLElement && !activeIsFocusable) {
        const adjacent = event.shiftKey
          ? [...items]
              .reverse()
              .find((item) =>
                Boolean(
                  active.compareDocumentPosition(item) &
                  Node.DOCUMENT_POSITION_PRECEDING,
                ),
              )
          : items.find((item) =>
              Boolean(
                active.compareDocumentPosition(item) &
                Node.DOCUMENT_POSITION_FOLLOWING,
              ),
            );
        event.preventDefault();
        (adjacent ?? (event.shiftKey ? last : first)).focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [isOpen]);

  return (
    <div
      inert={!isOpen}
      className={cn(
        "healthoraa-drawer-overlay fixed inset-0 z-50",
        isOpen ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      data-state={isOpen ? "open" : "closed"}
      aria-hidden={!isOpen}
    >
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => onCloseRef.current()}
      />
      <aside
        ref={asideRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        data-state={isOpen ? "open" : "closed"}
        className={cn(
          "healthoraa-drawer-panel fixed right-0 top-0 h-full w-full max-w-lg bg-aura-s1 border-l border-aura-line p-8 shadow-2xl flex flex-col justify-between overflow-y-auto",
          isOpen ? "translate-x-0" : "translate-x-full",
          className,
        )}
      >
        {children}
      </aside>
    </div>
  );
}

interface DrawerHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  titleId: string;
  onClose: () => void;
  children?: ReactNode;
}

export function DrawerHeader({
  eyebrow,
  title,
  titleId,
  onClose,
  children,
}: DrawerHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-4 pb-6 border-b border-aura-line">
      <div className="min-w-0 space-y-2">
        {eyebrow && <p className={LABEL}>{eyebrow}</p>}
        <h2
          id={titleId}
          tabIndex={-1}
          className="rounded-sm font-display text-subheading font-medium text-text-primary tracking-tight break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-aura-s1"
        >
          {title}
        </h2>
        {children}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close drawer"
        className="shrink-0 flex h-11 w-11 items-center justify-center rounded-full border border-aura-line bg-aura-s2 text-text-muted transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-aura-s1"
      >
        <X className="w-4 h-4" />
      </button>
    </header>
  );
}
