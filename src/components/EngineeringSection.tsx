import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  cadHotspots,
  cadMedia,
  cadTelemetryPhrases,
} from "../data/siteContent";
import { getImageDimensions } from "../lib/imageDimensions";
import { AtollScrambleText } from "./AtollScrambleText";
import { EditorialHeading } from "./EditorialHeading";
import { SectionReveal } from "./SectionReveal";

export function EngineeringSection() {
  const [activeSpotId, setActiveSpotId] = useState<number>(cadHotspots[0].id);
  const shouldReduceMotion = useReducedMotion();

  const activeSpot =
    cadHotspots.find((spot) => spot.id === activeSpotId) ?? cadHotspots[0];

  return (
    <section
      id="engineering"
      className="section-rule overflow-hidden bg-surface py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid grid-cols-12 items-start gap-y-12 md:gap-x-12 lg:gap-x-14">
          <div className="col-span-12 flex min-w-0 flex-col justify-center lg:col-span-5">
            <EditorialHeading
              as="h2"
              lines={["Прецизионное", "проектирование."]}
              className="section-title max-w-full"
            />

            <SectionReveal className="mt-8 space-y-5">
              <p className="section-copy">
                Каждое изделие в FORMALAB PRO начинается с рабочих чертежей КД. Мы рассчитываем нагрузки, жесткость пролетов и узлы сопряжения с чистовыми покрытиями стен, пола и потолка.
              </p>
              <p className="section-copy">
                Заранее закладываем в 3D-модель скрытый крепеж, стальные рамы усиления, трассы кабель-каналов, вентиляционные зазоры для встроенной техники и компенсаторы усадки. Детали со станка с ЧПУ сходятся на монтаже без подгонки по месту.
              </p>
            </SectionReveal>

            <SectionReveal className="mt-10 grid gap-6 border-t border-white/10 pt-8 sm:grid-cols-2">
              <div className="border-t border-brass/40 pt-4">
                <p className="text-xs font-semibold text-brass-bright">
                  Стандарты КД
                </p>
                <p className="mt-2 text-sm leading-6 text-paper/80">
                  Полная трехмерная деталировка всех узлов примыканий мебели к стенам, полу и потолку до запуска в раскрой.
                </p>
              </div>

              <div className="border-t border-brass/40 pt-4">
                <p className="text-xs font-semibold text-brass-bright">
                  Инженерная защита
                </p>
                <p className="mt-2 text-sm leading-6 text-paper/80">
                  Проектирование вентиляционных баз и тепловых экранов, защищающих фасады и встроенные агрегаты от перегрева.
                </p>
              </div>
            </SectionReveal>
          </div>

          <div className="relative col-span-12 lg:col-span-7">
            <div className="relative z-content space-y-4">
              <div className="relative overflow-hidden rounded-md border border-white/12 bg-graphite">
                <img
                  src={cadMedia.mainImage}
                  alt={cadMedia.mainAlt}
                  {...getImageDimensions(cadMedia.mainImage)}
                  className="block h-auto w-full select-none object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundImage: "var(--gradient-cad-vignette)" }}
                />

                <div className="pointer-events-none absolute left-3 top-3 rounded border border-white/12 bg-ink/88 px-3 py-1.5 sm:left-4 sm:top-4">
                  <AtollScrambleText
                    phrases={cadTelemetryPhrases}
                    className="text-xs font-normal text-brass-bright"
                  />
                </div>

                {cadHotspots.map((spot) => {
                  const isActive = spot.id === activeSpot.id;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      aria-expanded={isActive}
                      aria-controls="cad-node-inspector"
                      aria-label={`Узел ${spot.code}: ${spot.title}`}
                      onClick={() => setActiveSpotId(spot.id)}
                      style={{
                        left: `${spot.xPercent}%`,
                        top: `${spot.yPercent}%`,
                        boxShadow: isActive
                          ? "var(--shadow-hotspot-active)"
                          : "var(--shadow-hotspot-idle)",
                      }}
                      className={`group/spot absolute z-overlay flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border transition-[transform,background-color,border-color,color,box-shadow] duration-300 ${
                        isActive
                          ? "scale-110 border-brass-bright bg-brass text-ink"
                          : "border-brass/80 bg-ink/90 text-paper hover:scale-105 hover:border-brass-bright hover:bg-ink"
                      }`}
                    >
                      <span className="text-xs font-semibold num-tabular">
                        {spot.code}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                role="group"
                aria-label="Выбор конструкторского узла"
              >
                {cadHotspots.map((spot) => {
                  const isActive = spot.id === activeSpot.id;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      aria-expanded={isActive}
                      aria-controls="cad-node-inspector"
                      onClick={() => setActiveSpotId(spot.id)}
                      className={`flex min-h-[44px] items-center gap-2 rounded border px-3 py-2 text-left transition-colors duration-200 ${
                        isActive
                          ? "border-brass bg-brass/16 text-paper"
                          : "border-white/10 bg-graphite/80 text-paper/70 hover:border-white/25 hover:text-paper"
                      }`}
                    >
                      <span
                        className={`text-xs font-semibold num-tabular ${
                          isActive ? "text-brass-bright" : "text-brass/75"
                        }`}
                      >
                        {spot.code}
                      </span>
                      <span className="truncate text-xs font-normal">
                        {spot.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                id="cad-node-inspector"
                role="region"
                aria-live="polite"
                className="atoll-surface rounded-lg border border-brass/30 p-5 sm:p-6"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeSpot.id}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-12 items-center gap-5"
                  >
                    <div
                      className={
                        activeSpot.showJointCrossSection
                          ? "col-span-12 sm:col-span-8"
                          : "col-span-12"
                      }
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center rounded border border-brass/35 bg-brass/18 px-2.5 py-1 text-xs font-semibold text-brass-bright num-tabular">
                          Узел {activeSpot.code}
                        </span>
                        <span className="inline-flex items-center rounded border border-white/12 bg-ink/60 px-2.5 py-1 text-xs font-normal text-muted">
                          {activeSpot.tolerance}
                        </span>
                      </div>

                      <h3 className="mt-3 font-display text-xl tracking-display text-paper sm:text-2xl">
                        {activeSpot.title}
                      </h3>

                      <p className="mt-2.5 max-w-[58ch] text-sm leading-6 text-paper/75">
                        {activeSpot.description}
                      </p>
                    </div>

                    {activeSpot.showJointCrossSection ? (
                      <div className="col-span-12 sm:col-span-4">
                        <div className="overflow-hidden rounded border border-white/12 bg-ink/60">
                          <img
                            src={cadMedia.jointImage}
                            alt={activeSpot.jointCaption ?? cadMedia.jointAlt}
                            {...getImageDimensions(cadMedia.jointImage)}
                            loading="lazy"
                            decoding="async"
                            className="h-28 w-full object-cover"
                          />
                          <div className="border-t border-white/8 bg-ink/88 px-3 py-2">
                            <span className="block text-xs leading-4 text-muted">
                              {activeSpot.jointCaption}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
