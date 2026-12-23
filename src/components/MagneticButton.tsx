import {
  useRef,
  type ButtonHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type PropsWithChildren,
} from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";

import { useMediaQuery } from "../hooks/useMediaQuery";
import { cn } from "../lib/utils";

type MagneticButtonProps = PropsWithChildren<
  Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "onAnimationStart" | "onDrag" | "onDragEnd" | "onDragStart"
  >
>;

export function MagneticButton({
  children,
  className,
  onPointerMove,
  onPointerLeave,
  onBlur,
  ...props
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const isFinePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  const isMagnetic = isFinePointer && !shouldReduceMotion;

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 20 });
  const y = useSpring(rawY, { stiffness: 260, damping: 20 });

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(event);
    if (!isMagnetic || !buttonRef.current) {
      return;
    }

    const bounds = buttonRef.current.getBoundingClientRect();
    const offsetX = event.clientX - (bounds.left + bounds.width / 2);
    const offsetY = event.clientY - (bounds.top + bounds.height / 2);

    rawX.set(offsetX * 0.18);
    rawY.set(offsetY * 0.18);
  };

  const resetOffset = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      ref={buttonRef}
      style={isMagnetic ? { x, y } : undefined}
      onPointerMove={handlePointerMove}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        resetOffset();
      }}
      onBlur={(event) => {
        onBlur?.(event);
        resetOffset();
      }}
      className={cn(
        "group/magnetic relative isolate inline-flex min-h-[3.25rem] items-center gap-3 overflow-hidden rounded-md border border-brass/35 bg-[var(--color-white)] px-6 text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-[var(--color-black)] transition-[transform,background-color,border-color,color] duration-300 ease-editorial hover:border-[var(--color-brass-bright)] hover:bg-[var(--color-brass-bright)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:transition-transform [&_svg]:duration-300 [&_svg]:ease-editorial group-hover/magnetic:[&_svg]:translate-x-0.5 group-hover/magnetic:[&_svg]:-translate-y-0.5",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
      >
        <span className="absolute inset-y-0 -left-1/2 w-1/2 -translate-x-[130%] skew-x-[-22deg] bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.62)_50%,transparent_100%)] transition-transform duration-700 ease-editorial group-hover/magnetic:translate-x-[420%]" />
      </span>
      <span className="relative z-10 inline-flex items-center gap-3">
        {children}
      </span>
    </motion.button>
  );
}
