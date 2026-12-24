import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "../lib/utils";

interface AtollScrambleTextProps {
  phrases: readonly string[];
  intervalMs?: number;
  className?: string;
}

const GLYPHS = "⁄·—+×°±#0145";

/**
 * Atoll Digital TextScramble decoder engine (`ATOLL_DOSSIER.md` §3),
 * adapted for architectural tolerances & workshop metrics.
 */
export function AtollScrambleText({
  phrases,
  intervalMs = 3800,
  className,
}: AtollScrambleTextProps) {
  const shouldReduceMotion = useReducedMotion();
  const spanRef = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion || phrases.length <= 1) {
      return;
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setIndex((prev) => (prev + 1) % phrases.length);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [phrases.length, intervalMs, shouldReduceMotion]);

  useEffect(() => {
    const el = spanRef.current;
    const target = phrases[index] ?? phrases[0] ?? "";
    if (!el) {
      return;
    }

    if (shouldReduceMotion) {
      el.textContent = target;
      return;
    }

    const fromText = el.textContent ?? target;
    if (fromText === target) {
      return;
    }

    const maxLen = Math.max(fromText.length, target.length);
    const queue = Array.from({ length: maxLen }, (_, i) => {
      const start = Math.floor(Math.random() * 14);
      const end = start + 10 + Math.floor(Math.random() * 16);
      return {
        from: fromText[i] ?? "",
        to: target[i] ?? "",
        start,
        end,
        char: "",
      };
    });

    let frame = 0;
    let rafId = 0;

    const tick = () => {
      let complete = 0;
      const frag = document.createDocumentFragment();

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (frame >= item.end) {
          complete++;
          if (item.to) {
            frag.appendChild(document.createTextNode(item.to));
          }
        } else if (frame >= item.start) {
          if (!item.char || Math.random() < 0.28) {
            item.char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
          const glyph = document.createElement("span");
          glyph.style.opacity = "0.52";
          glyph.style.color = "var(--color-brass)";
          glyph.textContent = item.char;
          frag.appendChild(glyph);
        } else if (item.from) {
          frag.appendChild(document.createTextNode(item.from));
        }
      }

      el.textContent = "";
      el.appendChild(frag);

      if (complete < queue.length) {
        frame++;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [index, phrases, shouldReduceMotion]);

  const activePhrase = phrases[index] ?? phrases[0] ?? "";

  return (
    <span className={cn("inline-flex items-center num-tabular", className)}>
      <span className="sr-only">{activePhrase}</span>
      <span ref={spanRef} aria-hidden="true">
        {phrases[0] ?? ""}
      </span>
    </span>
  );
}
