import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "./cn";

interface RevealProps {
  children: ReactNode;
  // Milliseconds to wait before the reveal starts, so neighbouring blocks can cascade.
  delay?: number;
  className?: string;
}

// True when the browser can observe scroll position and the user has not asked for less motion.
const canAnimate = (): boolean =>
  typeof window !== "undefined" &&
  typeof IntersectionObserver !== "undefined" &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Fades and rises a block into place the first time it scrolls into view. The hidden state is applied only
// once the observer can run, so content is never stuck hidden without JavaScript or with reduced motion.
export function Reveal({ children, delay = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed] = useState<boolean>(canAnimate);
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!armed || !node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        } else {
          setPending(true);
        }
      },
      // Any visible overlap starts the reveal. A tall block that only peeks above the phone's bottom bar must still show.
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [armed]);

  const style = { "--reveal-delay": `${delay}ms` } as CSSProperties;
  return (
    <div ref={ref} style={style} className={cn(armed && "reveal", pending && "is-pending", visible && "is-visible", className)}>
      {children}
    </div>
  );
}
