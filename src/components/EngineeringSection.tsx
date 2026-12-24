import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EditorialHeading } from "./EditorialHeading";
import { SectionReveal } from "./SectionReveal";
import { withBase } from "../lib/utils";

interface CadHotspot {
  id: number;
  code: string;
  title: string;
  tolerance: string;
  description: string;
  xPercent: number;
  yPercent: number;
  showJointCrossSection?: boolean;
  jointCaption?: string;
}

const cadHotspots: CadHotspot[] = [
  {
    id: 1,
    code: "01",
    title: "Примыкание и теневой зазор 1.5 мм",
    tolerance: "Теневой шов 1.5 мм",
    description:
      "Точная посадка корпусов и столешницы в геометрию стен и потолка без нащельников и декоративных уголков. Компенсационный профиль гасит неровности штукатурки и сезонную усадку.",
    xPercent: 16,
    yPercent: 28,
    showJointCrossSection: true,
    jointCaption: "Сечение теневого профиля сопряжения со стеной",
  },
  {
    id: 2,
    code: "02",
    title: "Скрытый металлокаркас",
    tolerance: "Сталь 40×20 мм",
    description:
      "Внутренние стальные рамы жесткости распределяют вес каменных столешниц, консольных вылетов и тяжелых фасадов. Исключают провисание широких пролетов и перекос зазоров.",
    xPercent: 35,
    yPercent: 52,
  },
  {
    id: 3,
    code: "03",
    title: "Вентиляционный контур",
    tolerance: "Отвод ≥ 200 см²",
    description:
      "Расчет скрытых каналов циркуляции воздуха и тепловых экранов в цоколе и за корпусами встроенной техники и холодильных агрегатов — без прорезных решеток на лицевых фасадах.",
    xPercent: 53,
    yPercent: 74,
  },
  {
    id: 4,
    code: "04",
    title: "Запил 45° и ЧПУ-допуск 0.5 мм",
    tolerance: "Допуск ЧПУ ±0.5 мм",
    description:
      "Сведение шпона, камня и латуни под 45° с предварительной сухой контрольной сборкой модуля в цеху без видимого крепежа. На объект узел приезжает выверенным в размер.",
    xPercent: 84,
    yPercent: 23,
    showJointCrossSection: true,
    jointCaption: "Узел сведения плоскостей и скрытого паза",
  },
];

export function EngineeringSection() {
  const [activeSpotId, setActiveSpotId] = useState<number>(1);
  const shouldReduceMotion = useReducedMotion();

  const activeSpot =
    cadHotspots.find((spot) => spot.id === activeSpotId) ?? cadHotspots[0];

  return (
    <section
      id="engineering"
      className="section-rule py-[var(--section-space)] bg-[#0c0c0b] border-t border-white/5 overflow-hidden"
    >
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-12 md:gap-x-12 lg:gap-x-14 items-start">
          <div className="col-span-12 lg:col-span-5 min-w-0 flex flex-col justify-center">
            <SectionReveal>
              <p className="section-kicker">
                <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                  04 /
                </span>
                <span>конструкторская дисциплина</span>
              </p>
            </SectionReveal>
            <EditorialHeading
              as="h2"
              lines={["Прецизионное", "проектирование."]}
              className="mt-5 max-w-full font-editorial text-[clamp(2.2rem,3.8vw,3.85rem)] font-light leading-[0.96] tracking-editorial text-white"
            />

            <SectionReveal className="mt-8 space-y-6">
              <p className="section-copy text-[var(--color-muted)] leading-relaxed">
                Каждое изделие в FORMALAB PRO начинается с рабочих чертежей КД. Мы рассчитываем нагрузки, жесткость пролетов и узлы сопряжения с чистовыми покрытиями стен, пола и потолка.
              </p>
              <p className="section-copy text-[var(--color-muted)] leading-relaxed">
                Заранее закладываем в 3D-модель скрытый крепеж, стальные рамы усиления, трассы кабель-каналов, вентиляционные зазоры для встроенной техники и компенсаторы усадки. Детали со станка с ЧПУ сходятся на монтаже без подгонки по месту.
              </p>
            </SectionReveal>

            <SectionReveal className="mt-10 grid sm:grid-cols-2 gap-6 pt-8 border-t border-white/8">
              <div className="border-l border-brass/40 pl-4">
                <span className="text-[10px] font-semibold text-[var(--color-brass)] uppercase tracking-[0.22em] block">
                  Стандарты КД
                </span>
                <p className="mt-2 text-xs font-medium text-white/82 leading-relaxed">
                  Полная трехмерная деталировка всех узлов примыканий мебели к стенам, полу и потолку до запуска в раскрой.
                </p>
              </div>

              <div className="border-l border-brass/40 pl-4">
                <span className="text-[10px] font-semibold text-[var(--color-brass)] uppercase tracking-[0.22em] block">
                  Инженерная защита
                </span>
                <p className="mt-2 text-xs font-medium text-white/82 leading-relaxed">
                  Проектирование вентиляционных баз и тепловых экранов, защищающих фасады и встроенные агрегаты от перегрева.
                </p>
              </div>
            </SectionReveal>
          </div>

          <div className="col-span-12 lg:col-span-7 relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 z-0 opacity-20"
              style={{
                backgroundImage: "radial-gradient(var(--color-brass) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            />

            <div className="relative z-10 space-y-4">
              {/* Interactive CAD Blueprint Stage */}
              <div className="relative overflow-hidden rounded-md border border-white/12 bg-[var(--color-graphite)] shadow-2xl">
                <img
                  src={withBase("/projects/engineering-cad-details.webp")}
                  alt="Интерактивный 3D САПР-чертеж мебельного модуля с ключевыми узлами конструкции"
                  width={2560}
                  height={1590}
                  className="block w-full h-auto object-cover select-none"
                  loading="lazy"
                  decoding="async"
                />
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(7,7,6,0.38)_100%)]" />

                <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 rounded border border-white/12 bg-ink/80 px-3 py-1.5 backdrop-blur-md">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--color-brass-bright)]">
                    САПР-модель модуля · выберите точку узла
                  </span>
                </div>

                {/* 4 Clickable & Keyboard-Focusable Hotspots */}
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
                      }}
                      className={`group/spot absolute -translate-x-1/2 -translate-y-1/2 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border transition-[transform,background-color,border-color,color,box-shadow] duration-300 ${
                        isActive
                          ? "scale-110 border-brass-bright bg-brass text-ink shadow-[0_0_0_6px_rgba(197,164,109,0.28),0_8px_24px_rgba(0,0,0,0.65)]"
                          : "border-brass/80 bg-ink/90 text-paper shadow-[0_4px_16px_rgba(0,0,0,0.7)] hover:scale-105 hover:border-brass-bright hover:bg-ink"
                      }`}
                    >
                      <span className="text-[11px] font-bold tracking-wider">
                        {spot.code}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Keyboard/Touch Node Switcher Strip */}
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                role="group"
                aria-label="Быстрый выбор конструкторского узла"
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
                      className={`flex items-center gap-2 rounded border px-3 py-2 text-left transition-colors duration-200 ${
                        isActive
                          ? "border-brass bg-brass/16 text-paper"
                          : "border-white/10 bg-graphite/80 text-white/65 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      <span
                        className={`text-[11px] font-bold ${
                          isActive ? "text-[var(--color-brass-bright)]" : "text-brass/70"
                        }`}
                      >
                        {spot.code}
                      </span>
                      <span className="truncate text-[11px] font-medium">
                        {spot.title.split(" и ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Animated Detail Specification Card */}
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
                    className="grid grid-cols-12 gap-5 items-center"
                  >
                    <div
                      className={
                        activeSpot.showJointCrossSection
                          ? "col-span-12 sm:col-span-8"
                          : "col-span-12"
                      }
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center rounded bg-brass/18 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-brass-bright border border-brass/35">
                          Узел {activeSpot.code}
                        </span>
                        <span className="inline-flex items-center rounded border border-white/12 bg-black/45 px-2.5 py-1 text-[11px] font-medium text-[var(--color-muted)]">
                          {activeSpot.tolerance}
                        </span>
                      </div>

                      <h3 className="mt-3 font-display text-xl sm:text-2xl text-[var(--color-white)] tracking-tight">
                        {activeSpot.title}
                      </h3>

                      <p className="mt-2.5 text-xs sm:text-sm leading-6 text-white/70">
                        {activeSpot.description}
                      </p>
                    </div>

                    {activeSpot.showJointCrossSection ? (
                      <div className="col-span-12 sm:col-span-4">
                        <div className="overflow-hidden rounded border border-white/12 bg-black/50">
                          <img
                            src={withBase("/projects/engineering-cad-joint.webp")}
                            alt={activeSpot.jointCaption ?? "САПР-сечение узла примыкания"}
                            width={2560}
                            height={1590}
                            loading="lazy"
                            decoding="async"
                            className="h-28 w-full object-cover"
                          />
                          <div className="border-t border-white/8 bg-ink/85 px-2.5 py-1.5">
                            <span className="block text-[10px] leading-4 text-[var(--color-muted)]">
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
