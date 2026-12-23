import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle2, ArrowUpRight } from "lucide-react";
import type { GalleryItem } from "../types/site";
import { requestContactIntent } from "../hooks/useContactIntent";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useSmoothScroll } from "../hooks/useSmoothScroll";

interface GalleryModalProps {
  item: GalleryItem | null;
  onClose: () => void;
}

export function GalleryModal({ item, onClose }: GalleryModalProps) {
  const { scrollTo } = useSmoothScroll();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useBodyScrollLock(Boolean(item));

  useEffect(() => {
    if (!item) {
      return;
    }

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    window.setTimeout(() => closeButtonRef.current?.focus(), 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") {
        return;
      }

      const dialog = dialogRef.current;
      if (!dialog) {
        return;
      }

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("disabled") && element.offsetParent !== null);

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [item]);

  if (!item) return null;

  const titleId = `case-modal-title-${item.id}`;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto p-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] sm:items-center sm:p-6 md:p-10">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/95 backdrop-blur-md transition-all duration-300"
        />

        <motion.div
          ref={dialogRef}
          initial={{ opacity: 0, scale: 0.95, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 30 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-md border border-white/10 bg-[var(--color-graphite)] text-white shadow-2xl sm:max-h-[calc(100dvh-3rem)] md:h-[80dvh] md:flex-row"
        >
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-50 rounded-full border border-white/5 bg-black/40 p-2.5 text-white transition-all duration-300 hover:bg-white/10 active:scale-90"
            aria-label="Закрыть окно"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative flex h-[38dvh] max-h-[320px] items-center justify-center overflow-hidden bg-black md:h-full md:max-h-none md:w-3/5">
            <img
              src={item.image}
              alt={item.alt}
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
              loading="eager"
              decoding="async"
              sizes="(max-width: 768px) 100vw, 60vw"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/30 pointer-events-none" />
          </div>

          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto p-6 scrollbar-none sm:p-8 md:h-full md:w-2/5 md:p-10">
            <div>
              <div className="flex items-center pb-4 border-b border-white/5">
                <span className="rounded border border-white/10 bg-white/5 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--color-brass)] sm:text-[10px]">
                  {item.category}
                </span>
              </div>

              <h3 className="mt-6 font-display text-2xl uppercase leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl" id={titleId}>
                {item.title}
              </h3>

              <p className="mt-4 text-xs leading-relaxed text-white/60 sm:text-sm">
                {item.description}
              </p>

              <div className="mt-8 space-y-5 text-xs">
                {item.task && (
                  <div className="border-l-2 border-[var(--color-brass)]/30 pl-4">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-white/40">
                      цель проекта //
                    </span>
                    <p className="mt-1 font-semibold leading-relaxed text-white/90">
                      {item.task}
                    </p>
                  </div>
                )}

                {item.materials && (
                  <div className="border-l-2 border-[var(--color-brass)]/30 pl-4">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-white/40">
                      материалы //
                    </span>
                    <p className="mt-1 leading-relaxed text-white/90">
                      {item.materials}
                    </p>
                  </div>
                )}

                {item.scope && (
                  <div className="border-l-2 border-[var(--color-brass)]/30 pl-4">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-white/40">
                      объем работ //
                    </span>
                    <p className="mt-1 leading-relaxed text-white/90">
                      {item.scope}
                    </p>
                  </div>
                )}

                {item.result && (
                  <div className="border-l-2 border-[var(--color-brass)]/30 pl-4">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-[var(--color-lime)]">
                      результат //
                    </span>
                    <p className="mt-1 flex items-start gap-1.5 font-bold leading-relaxed text-[var(--color-lime)]">
                      <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
                      {item.result}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-white/5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  scrollTo("#contact", { offset: -72 });
                  window.setTimeout(() => {
                    requestContactIntent(`Здравствуйте! Хочу обсудить аналогичное решение для проекта: ${item.title}.\n`);
                  }, 450);
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded border border-[var(--color-brass)] bg-[var(--color-brass)] px-5 py-3 text-xs font-bold uppercase tracking-widest text-black transition-all duration-300 hover:bg-white hover:text-black active:scale-[0.98]"
              >
                обсудить аналогичное изделие
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
