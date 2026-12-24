import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { ArrowUpRight, Images } from "lucide-react";
import type { GalleryItem } from "../types/site";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { getImageDimensions } from "../lib/imageDimensions";

interface GalleryCardProps {
  item: GalleryItem;
  index: number;
  onOpen: (item: GalleryItem) => void;
}

const spanClassMap: Record<GalleryItem["span"], string> = {
  feature: "w-[85vw] sm:w-[550px] md:w-[680px] flex-shrink-0 snap-start",
  portrait: "w-[76vw] sm:w-[370px] md:w-[430px] flex-shrink-0 snap-start",
  landscape: "w-[82vw] sm:w-[480px] md:w-[580px] flex-shrink-0 snap-start",
  square: "w-[78vw] sm:w-[420px] md:w-[500px] flex-shrink-0 snap-start",
};

const categoryLabelMap: Record<string, string> = {
  "Private Interior": "Частный интерьер",
  HoReCa: "HoReCa",
  Hospitality: "Общественные зоны",
  Retail: "Retail",
  "Details / Materials": "Детали и материалы",
};

function extractMaterialTags(materials?: string): string[] {
  if (!materials) return [];
  return materials
    .split(",")
    .map((part) => part.replace(/\.$/, "").trim())
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => (part.length > 34 ? `${part.slice(0, 32).trim()}…` : part));
}

export function GalleryCard({ item, index, onOpen }: GalleryCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const shouldReduceMotion = useReducedMotion();
  const isFinePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  const enableTilt = isFinePointer && !shouldReduceMotion;

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, {
    stiffness: 220,
    damping: 24,
    mass: 0.6,
  });
  const rotateY = useSpring(rawRotateY, {
    stiffness: 220,
    damping: 24,
    mass: 0.6,
  });

  const totalPhotos = 1 + (item.images?.length ?? 0);
  const materialTags = extractMaterialTags(item.materials);
  const categoryLabel = categoryLabelMap[item.category] ?? item.category;

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enableTilt || !cardRef.current) {
      return;
    }

    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));

    // Max tilt angle strictly ±4.5deg
    rawRotateY.set((px - 0.5) * 9);
    rawRotateX.set((0.5 - py) * 9);

    const gx = event.clientX - rect.left;
    const gy = event.clientY - rect.top;

    if (!rafRef.current && glareRef.current) {
      rafRef.current = window.requestAnimationFrame(() => {
        if (glareRef.current) {
          glareRef.current.style.setProperty("--gx", `${gx.toFixed(1)}px`);
          glareRef.current.style.setProperty("--gy", `${gy.toFixed(1)}px`);
        }
        rafRef.current = 0;
      });
    }
  };

  const handlePointerLeave = () => {
    if (!enableTilt) {
      return;
    }
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{
        duration: 0.55,
        delay: Math.min(index * 0.04, 0.2),
        ease: [0.22, 1, 0.36, 1],
      }}
      style={enableTilt ? { perspective: 1100 } : undefined}
      className={spanClassMap[item.span]}
    >
      <motion.article
        ref={cardRef}
        onClick={() => onOpen(item)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) {
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(item);
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`${item.title} (${categoryLabel}). Открыть спецификацию и фотографии кейса`}
        style={
          enableTilt
            ? {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="group relative isolate flex h-[28.5rem] md:h-[34rem] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-md border border-white/10 bg-[var(--color-graphite)] transition-colors duration-300 hover:border-brass/40"
      >
        <div className="absolute inset-0 z-0 overflow-hidden rounded-[inherit]">
          <img
            src={item.image}
            alt={item.alt}
            {...getImageDimensions(item.image)}
            className="editorial-photo h-full w-full object-cover group-hover:scale-[1.035]"
            loading="lazy"
            decoding="async"
            sizes="(max-width: 640px) 85vw, (max-width: 768px) 550px, 680px"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[linear-gradient(180deg,rgba(7,7,6,0.62)_0%,transparent_100%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_28%,rgba(7,7,6,0.66)_58%,rgba(7,7,6,0.95)_100%)]" />
        </div>

        <div
          ref={glareRef}
          aria-hidden="true"
          style={
            {
              "--gx": "50%",
              "--gy": "28%",
              background:
                "radial-gradient(440px circle at var(--gx) var(--gy), rgba(243, 238, 229, 0.17), rgba(197, 164, 109, 0.08) 40%, transparent 72%)",
            } as React.CSSProperties
          }
          className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        />

        <div
          style={enableTilt ? { transform: "translateZ(18px)" } : undefined}
          className="pointer-events-none relative z-20 flex items-center justify-between gap-3 p-5 md:p-6"
        >
          <span className="rounded border border-white/12 bg-ink/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--color-brass-bright)] backdrop-blur-md">
            {categoryLabel}
          </span>

          {totalPhotos > 1 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brass/35 bg-ink/78 px-3 py-1 text-[11px] font-medium text-[var(--color-white)] backdrop-blur-md">
              <Images className="h-3.5 w-3.5 text-[var(--color-brass-bright)]" />
              {totalPhotos} фото
            </span>
          ) : null}
        </div>

        <div
          style={enableTilt ? { transform: "translateZ(24px)" } : undefined}
          className="relative z-20 mt-auto p-5 md:p-7"
        >
          <h3 className="max-w-[17ch] font-display text-2xl md:text-3xl leading-[1.05] tracking-display text-[var(--color-white)] transition-colors duration-300 group-hover:text-[var(--color-brass-bright)]">
            {item.title}
          </h3>

          <p className="mt-2.5 line-clamp-2 sm:line-clamp-3 max-w-xl text-xs md:text-sm leading-6 text-[var(--color-muted)]">
            {item.description}
          </p>

          {materialTags.length > 0 ? (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {materialTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-white/10 bg-ink/65 px-2.5 py-1 text-[11px] leading-none text-paper/82 backdrop-blur-sm"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--color-brass-bright)] transition-colors duration-300 group-hover:text-[var(--color-white)]">
              Смотреть кейс и узлы
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-300 ease-editorial group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={2}
              />
            </span>
          </div>
        </div>
      </motion.article>
    </motion.div>
  );
}
