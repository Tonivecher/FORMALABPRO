import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  X,
  CheckCircle2,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { GalleryItem, GallerySlide } from "../types/site";
import { requestContactIntent } from "../hooks/useContactIntent";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import { getImageDimensions } from "../lib/imageDimensions";

interface GalleryModalProps {
  item: GalleryItem | null;
  onClose: () => void;
}

const categoryLabelMap: Record<string, string> = {
  "Private Interior": "Частный интерьер",
  HoReCa: "HoReCa",
  Hospitality: "Общественные зоны",
  Retail: "Retail",
  "Details / Materials": "Детали и материалы",
};

export function GalleryModal({ item, onClose }: GalleryModalProps) {
  const { scrollTo } = useSmoothScroll();
  const shouldReduceMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const [slideState, setSlideState] = useState<{
    itemId: string | null;
    index: number;
  }>({
    itemId: null,
    index: 0,
  });

  const currentItemId = item?.id ?? null;
  const activeIndex =
    slideState.itemId === currentItemId ? slideState.index : 0;

  const slides: GallerySlide[] = useMemo(() => {
    if (!item) return [];
    const primary: GallerySlide = {
      src: item.image,
      alt: item.alt,
      caption:
        item.images && item.images.length > 0
          ? `Основной ракурс: ${item.title}`
          : undefined,
    };
    return [primary, ...(item.images ?? [])];
  }, [item]);

  const setSlideIndex = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setSlideState((prev) => {
        const baseIndex = prev.itemId === currentItemId ? prev.index : 0;
        const nextIndex =
          typeof updater === "function" ? updater(baseIndex) : updater;
        return { itemId: currentItemId, index: nextIndex };
      });
    },
    [currentItemId],
  );

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length, setSlideIndex]);

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length, setSlideIndex]);

  useBodyScrollLock(Boolean(item));

  useEffect(() => {
    if (!item) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "ArrowLeft" && slides.length > 1) {
        event.preventDefault();
        goPrev();
        return;
      }

      if (event.key === "ArrowRight" && slides.length > 1) {
        event.preventDefault();
        goNext();
        return;
      }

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
      ).filter(
        (element) =>
          !element.hasAttribute("disabled") && element.offsetParent !== null,
      );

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
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [item, onClose, slides.length, goPrev, goNext]);

  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (slides.length <= 1) return;
    swipeStartXRef.current = event.clientX;
  };

  const handleStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (slides.length <= 1 || swipeStartXRef.current === null) return;
    const deltaX = event.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;

    if (Math.abs(deltaX) > 44) {
      if (deltaX < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  const safeIndex = Math.min(activeIndex, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeIndex];
  const hasMultipleSlides = slides.length > 1;

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {item && currentSlide ? (
        <div className="fixed inset-0 z-modal flex items-start justify-center overflow-y-auto p-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] sm:items-center sm:p-6 md:p-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/94"
          />

          <motion.div
            ref={dialogRef}
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.96, y: 24 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 20 }
            }
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`case-modal-title-${item.id}`}
            className="relative z-content flex max-h-[calc(100dvh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-md border border-white/15 bg-graphite text-paper shadow-2xl sm:max-h-[calc(100dvh-3rem)] md:h-[84dvh] md:flex-row"
          >
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="absolute right-3.5 top-3.5 z-controls flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-ink/90 text-paper transition-[transform,background-color,border-color] duration-200 hover:border-brass/60 hover:bg-graphite-soft active:scale-90"
              aria-label="Закрыть окно кейса"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative flex flex-col border-b border-white/8 bg-ink md:h-full md:w-[58%] md:border-b-0 md:border-r">
              <div
                onPointerDown={handleStagePointerDown}
                onPointerUp={handleStagePointerUp}
                className="relative flex h-[36dvh] min-h-[230px] max-h-[340px] flex-1 select-none items-center justify-center overflow-hidden md:h-auto md:max-h-none"
              >
                <img
                  src={currentSlide.src}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-28 blur-2xl"
                />
                <div className="pointer-events-none absolute inset-0 bg-ink/35" />

                <AnimatePresence mode="wait" initial={false}>
                  <motion.img
                    key={currentSlide.src}
                    src={currentSlide.src}
                    alt={currentSlide.alt}
                    {...getImageDimensions(currentSlide.src)}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="relative z-content max-h-full max-w-full object-contain"
                    loading="eager"
                    decoding="async"
                    sizes="(max-width: 768px) 100vw, 58vw"
                  />
                </AnimatePresence>

                {hasMultipleSlides ? (
                  <>
                    <div
                      aria-live="polite"
                      className="pointer-events-none absolute left-3.5 top-3.5 z-controls rounded-full border border-brass/40 bg-ink/90 px-3.5 py-1 text-xs font-semibold text-paper num-tabular"
                    >
                      {safeIndex + 1} / {slides.length}
                    </div>

                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Предыдущий кадр"
                      className="absolute left-3 top-1/2 z-controls flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-ink/90 text-paper transition-[transform,border-color,color,background-color] duration-200 hover:border-brass/60 hover:text-brass-bright active:scale-90"
                    >
                      <ChevronLeft className="h-5 w-5" strokeWidth={2} />
                    </button>

                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Следующий кадр"
                      className="absolute right-3 top-1/2 z-controls flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-ink/90 text-paper transition-[transform,border-color,color,background-color] duration-200 hover:border-brass/60 hover:text-brass-bright active:scale-90"
                    >
                      <ChevronRight className="h-5 w-5" strokeWidth={2} />
                    </button>
                  </>
                ) : null}
              </div>

              {hasMultipleSlides ? (
                <div className="border-t border-white/8 bg-surface px-4 py-3 sm:px-5">
                  {currentSlide.caption ? (
                    <p className="mb-2.5 text-xs leading-5 text-muted">
                      {currentSlide.caption}
                    </p>
                  ) : null}

                  <div
                    className="flex items-center gap-2.5 overflow-x-auto pb-0.5"
                    role="group"
                    aria-label="Миниатюры фотографий кейса"
                  >
                    {slides.map((slide, idx) => {
                      const isCurrent = idx === safeIndex;
                      return (
                        <button
                          key={slide.src}
                          type="button"
                          onClick={() => setSlideIndex(idx)}
                          aria-label={`Показать кадр ${idx + 1} из ${slides.length}`}
                          aria-current={isCurrent ? "true" : undefined}
                          className={`relative h-14 w-20 flex-shrink-0 overflow-hidden rounded border transition-[transform,border-color,opacity] duration-200 ${
                            isCurrent
                              ? "border-brass-bright opacity-100 ring-1 ring-brass"
                              : "border-white/12 opacity-50 hover:border-white/30 hover:opacity-85"
                          }`}
                        >
                          <img
                            src={slide.src}
                            alt=""
                            aria-hidden="true"
                            width={80}
                            height={56}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto p-5 scrollbar-none sm:p-7 md:h-full md:w-[42%] md:p-9">
              <div>
                <div className="flex items-center gap-3 border-b border-white/8 pb-4 pr-10">
                  <span className="rounded border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-normal text-brass-bright">
                    {categoryLabelMap[item.category] ?? item.category}
                  </span>
                  {hasMultipleSlides ? (
                    <span className="text-xs text-paper/55">
                      {slides.length} ракурса
                    </span>
                  ) : null}
                </div>

                <h3
                  className="mt-5 font-display text-2xl leading-tight tracking-display text-paper sm:text-3xl"
                  id={`case-modal-title-${item.id}`}
                >
                  {item.title}
                </h3>

                <p className="mt-3.5 text-sm leading-6 text-muted">
                  {item.description}
                </p>

                <dl className="mt-6 divide-y divide-white/8 border-y border-white/8 text-sm">
                  {item.task ? (
                    <div className="py-3.5">
                      <dt className="text-xs font-semibold text-paper/55">
                        Цель проекта
                      </dt>
                      <dd className="mt-1 leading-6 text-paper/90">
                        {item.task}
                      </dd>
                    </div>
                  ) : null}

                  {item.materials ? (
                    <div className="py-3.5">
                      <dt className="text-xs font-semibold text-paper/55">
                        Материалы
                      </dt>
                      <dd className="mt-1 leading-6 text-paper/88">
                        {item.materials}
                      </dd>
                    </div>
                  ) : null}

                  {item.scope ? (
                    <div className="py-3.5">
                      <dt className="text-xs font-semibold text-paper/55">
                        Объем работ
                      </dt>
                      <dd className="mt-1 leading-6 text-paper/88">
                        {item.scope}
                      </dd>
                    </div>
                  ) : null}

                  {item.result ? (
                    <div className="py-3.5">
                      <dt className="text-xs font-semibold text-brass">
                        Результат
                      </dt>
                      <dd className="mt-1 flex items-start gap-2 font-semibold leading-6 text-brass-bright">
                        <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-brass" />
                        <span>{item.result}</span>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>

              <div className="mt-7 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    scrollTo("#contact", { offset: -72 });
                    window.setTimeout(() => {
                      requestContactIntent(
                        `Здравствуйте! Хочу обсудить аналогичное решение для проекта: ${item.title}.\n`,
                      );
                    }, 450);
                  }}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded border border-brass bg-brass px-5 py-3 text-sm font-semibold text-ink transition-[transform,background-color,border-color] duration-200 hover:border-brass-bright hover:bg-brass-bright active:scale-[0.98]"
                >
                  Обсудить аналогичное изделие
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
