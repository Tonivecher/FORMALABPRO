import { useState, useRef, useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { galleryItems } from "../data/siteContent";
import { GalleryCard } from "./GalleryCard";
import { EditorialHeading } from "./EditorialHeading";
import { SectionReveal } from "./SectionReveal";
import { GalleryModal } from "./GalleryModal";
import type { GalleryItem } from "../types/site";

interface FilterConfig {
  id: string;
  label: string;
  category?: string;
  categories?: string[];
}

const filters: FilterConfig[] = [
  { id: "all", label: "Все" },
  { id: "private", label: "Частные интерьеры", category: "Private Interior" },
  { id: "horeca", label: "HoReCa", categories: ["HoReCa", "Hospitality"] },
  { id: "retail", label: "Retail", category: "Retail" },
  { id: "materials", label: "Детали и материалы", category: "Details / Materials" },
];

function matchesFilter(item: GalleryItem, filter: FilterConfig): boolean {
  if (filter.id === "all") return true;
  if (filter.categories) {
    return filter.categories.includes(item.category);
  }
  return item.category === filter.category;
}

export function GallerySection() {
  const [activeFilter, setActiveFilter] = useState("all");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const filter of filters) {
      counts[filter.id] = galleryItems.filter((item) => matchesFilter(item, filter)).length;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const current = filters.find((f) => f.id === activeFilter);
    if (!current) return galleryItems;
    return galleryItems.filter((item) => matchesFilter(item, current));
  }, [activeFilter]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    const pct = (el.scrollLeft / maxScroll) * 100;
    setScrollProgress(pct);
  };

  const handleFilterChange = (filterId: string) => {
    setActiveFilter(filterId);
    setScrollProgress(0);
    scrollRef.current?.scrollTo({ left: 0 });
  };

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;

    const cards = Array.from(el.children).filter(
      (child) => child instanceof HTMLElement,
    ) as HTMLElement[];

    if (cards.length === 0) return;

    const currentScroll = el.scrollLeft;
    const containerWidth = el.clientWidth;
    let targetScroll = currentScroll;

    const padding = window.innerWidth >= 640 ? 32 : 16;

    if (direction === "right") {
      const nextCard = cards.find((card) => card.offsetLeft > currentScroll + padding + 10);
      if (nextCard) {
        targetScroll = nextCard.offsetLeft - padding;
      } else {
        targetScroll = currentScroll + containerWidth * 0.75;
      }
    } else {
      const prevCard = [...cards]
        .reverse()
        .find((card) => card.offsetLeft < currentScroll - padding - 10);
      if (prevCard) {
        targetScroll = prevCard.offsetLeft - padding;
      } else {
        targetScroll = 0;
      }
    }

    const maxScroll = el.scrollWidth - containerWidth;
    targetScroll = Math.max(0, Math.min(targetScroll, maxScroll));

    el.scrollTo({
      left: targetScroll,
      behavior: "smooth",
    });
  };

  return (
    <section id="gallery" className="section-rule py-[var(--section-space)] bg-[var(--color-black)] overflow-hidden">
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-8">
          <div className="col-span-12 lg:col-span-6">
            <SectionReveal>
              <p className="section-kicker">
                <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                  03 /
                </span>
                <span>кейсы и объекты</span>
              </p>
            </SectionReveal>
            <EditorialHeading
              as="h2"
              lines={["Реализованные", "объекты."]}
              className="section-title max-w-[13ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:col-start-7 lg:self-end">
            <p className="section-copy max-w-xl text-[var(--color-muted)]">
              В каждой карточке объекта собраны исходная задача, спецификация материалов, конструкторский объем работ и итог монтажа на площадке.
            </p>
          </SectionReveal>
        </div>

        <SectionReveal className="mt-12 flex items-center justify-between border-b border-white/8 pb-6">
          <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Фильтр объектов по категориям">
            {filters.map((filter) => {
              const isActive = activeFilter === filter.id;
              const count = filterCounts[filter.id] ?? 0;

              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleFilterChange(filter.id)}
                  className={`relative isolate inline-flex min-h-[44px] items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] transition-colors duration-300 ${
                    isActive
                      ? "border-[var(--color-brass)] text-[var(--color-black)]"
                      : "border-white/10 bg-graphite/80 text-white/68 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="gallery-filter-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 32 }
                      }
                      className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-[var(--color-brass)] shadow-[0_6px_22px_rgba(197,164,109,0.24)]"
                    />
                  ) : null}
                  <span>{filter.label}</span>
                  <span
                    className={`inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none transition-colors duration-300 ${
                      isActive
                        ? "bg-black/18 text-[var(--color-black)]"
                        : "bg-white/[0.07] text-[var(--color-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </SectionReveal>

        <div className="relative mt-12 group/gallery">
          <button
            type="button"
            onClick={() => scroll("left")}
            aria-disabled={scrollProgress <= 1}
            tabIndex={scrollProgress <= 1 ? -1 : 0}
            className={`absolute left-4 top-1/2 -translate-y-1/2 z-30 w-14 h-14 rounded-full bg-black/85 hover:bg-black backdrop-blur-md border border-white/20 hover:border-brass/50 hidden md:flex items-center justify-center text-white hover:text-[var(--color-brass-bright)] transition-[transform,opacity,border-color,color,background-color] duration-300 active:scale-90 shadow-[0_8px_32px_rgba(0,0,0,0.8)] ${
              scrollProgress <= 1 ? "md:opacity-0 pointer-events-none" : "md:opacity-100"
            }`}
            aria-label="Листать назад"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={() => scroll("right")}
            aria-disabled={scrollProgress >= 99}
            tabIndex={scrollProgress >= 99 ? -1 : 0}
            className={`absolute right-4 top-1/2 -translate-y-1/2 z-30 w-14 h-14 rounded-full bg-black/85 hover:bg-black backdrop-blur-md border border-white/20 hover:border-brass/50 hidden md:flex items-center justify-center text-white hover:text-[var(--color-brass-bright)] transition-[transform,opacity,border-color,color,background-color] duration-300 active:scale-90 shadow-[0_8px_32px_rgba(0,0,0,0.8)] ${
              scrollProgress >= 99 ? "md:opacity-0 pointer-events-none" : "md:opacity-100"
            }`}
            aria-label="Листать вперед"
          >
            <ChevronRight className="h-6 w-6" strokeWidth={2.2} />
          </button>

          <motion.div
            layout
            ref={scrollRef}
            onScroll={handleScroll}
            data-lenis-prevent
            className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-6 -mx-4 px-4 sm:-mx-8 sm:px-8 scrollbar-thin select-none"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
            }}
          >
            <AnimatePresence mode="popLayout">
              {filteredItems.map((item, index) => (
                <GalleryCard key={item.id} item={item} index={index} onOpen={setSelectedItem} />
              ))}
            </AnimatePresence>
          </motion.div>
        </div>

        <div className="mt-6 h-[2px] w-full bg-white/8 rounded overflow-hidden relative">
          <div
            className="absolute inset-y-0 left-0 w-full origin-left bg-[var(--color-brass)] transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${Math.max(0.04, scrollProgress / 100)})` }}
          />
        </div>
      </div>

      <GalleryModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </section>
  );
}
