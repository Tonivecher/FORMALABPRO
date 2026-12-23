import {
  useEffect,
  useRef,
  type HTMLAttributes,
  type PropsWithChildren,
} from "react";
import { useReducedMotion } from "framer-motion";

import { cn } from "../lib/utils";

type SpotlightCardProps = PropsWithChildren<HTMLAttributes<HTMLDivElement>>;

export function SpotlightCard({
  children,
  className,
  ...props
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof window === "undefined" || shouldReduceMotion) {
      return;
    }

    const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!finePointerQuery.matches) {
      return;
    }

    let frameId = 0;
    let nextX = 0;
    let nextY = 0;

    const commitPosition = () => {
      el.style.setProperty("--mx", `${nextX.toFixed(1)}px`);
      el.style.setProperty("--my", `${nextY.toFixed(1)}px`);
      frameId = 0;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      nextX = event.clientX - rect.left;
      nextY = event.clientY - rect.top;

      if (!frameId) {
        frameId = window.requestAnimationFrame(commitPosition);
      }
    };

    el.addEventListener("pointermove", handlePointerMove, { passive: true });

    return () => {
      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
      el.removeEventListener("pointermove", handlePointerMove);
    };
  }, [shouldReduceMotion]);

  return (
    <div
      ref={cardRef}
      className={cn("spotlight-card relative isolate overflow-hidden", className)}
      {...props}
    >
      <div
        aria-hidden="true"
        className="spotlight-glow pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
      />
      <div
        aria-hidden="true"
        className="spotlight-border pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
      />
      <div className="relative z-10 flex h-full w-full flex-col justify-between">
        {children}
      </div>
    </div>
  );
}
