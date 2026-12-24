import { useState } from "react";
import { processSteps } from "../../data/siteContent";
import type { ProcessStep } from "../../types/site";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";

interface ProcessPhase {
  id: string;
  roman: string;
  milestone: string;
  range: string;
  title: string;
  steps: ProcessStep[];
}

const phases: ProcessPhase[] = [
  {
    id: "phase-1",
    roman: "I",
    milestone: "01 · Бриф",
    range: "01—02",
    title: "Бриф и рабочая документация КД",
    steps: processSteps.slice(0, 2),
  },
  {
    id: "phase-2",
    roman: "II",
    milestone: "04 · Выкрасы",
    range: "03—04",
    title: "Каркас, узлы и живые образцы",
    steps: processSteps.slice(2, 4),
  },
  {
    id: "phase-3",
    roman: "III",
    milestone: "06 · Цех",
    range: "05—06",
    title: "Смета, ЧПУ-раскрой и сухая сборка",
    steps: processSteps.slice(4, 6),
  },
  {
    id: "phase-4",
    roman: "IV",
    milestone: "08 · Монтаж",
    range: "07—08",
    title: "Чистый монтаж и постсервис",
    steps: processSteps.slice(6, 8),
  },
];

/**
 * Atoll Digital Horizontal Spine Accordion (`ATOLL_DOSSIER.md` §4.4 `#process_block`),
 * adapted for FORMALAB PRO's 8 engineering stages grouped into 4 tactile spine columns.
 */
export function ProcessSection() {
  const [activePhaseIndex, setActivePhaseIndex] = useState(0);

  return (
    <section
      id="process"
      className="section-rule relative bg-[var(--color-black)] py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-8 lg:items-end">
          <div className="col-span-12 lg:col-span-6">
            <SectionReveal>
              <p className="section-kicker">
                <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                  06 /
                </span>
                <span>как мы работаем</span>
              </p>
            </SectionReveal>
            <EditorialHeading
              as="h2"
              lines={["Инженерная", "дисциплина этапов."]}
              className="section-title max-w-[13ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy max-w-xl text-[var(--color-muted)]">
              Подключаемся на этапе идеи, дизайн-проекта или готовой рабочей документации. Проверяем конструктив, согласуем живые выкрасы и ведем изделие от ЧПУ-цеха до чистовой сборки на объекте.
            </p>
          </SectionReveal>
        </div>

        {/* Milestone Strip */}
        <SectionReveal className="mt-10 flex flex-wrap items-center gap-2.5 border-b border-white/10 pb-6">
          {phases.map((phase, idx) => {
            const isActive = idx === activePhaseIndex;
            return (
              <button
                key={phase.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActivePhaseIndex(idx)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition-[border-color,background-color,color] duration-300 num-tabular ${
                  isActive
                    ? "border-[var(--color-brass)] bg-brass/18 text-[var(--color-brass-bright)]"
                    : "border-white/10 bg-graphite/70 text-white/55 hover:border-white/25 hover:text-white"
                }`}
              >
                <span>{phase.milestone}</span>
              </button>
            );
          })}
        </SectionReveal>

        {/* Desktop Atoll Horizontal Spine Accordion (lg+) */}
        <div
          className="mt-10 hidden min-h-[31rem] overflow-hidden rounded-xl border border-white/12 bg-[#0b0c0f] lg:flex"
          role="region"
          aria-label="Этапы производства мебели FORMALAB PRO"
        >
          {phases.map((phase, idx) => {
            const isExpanded = idx === activePhaseIndex;

            return (
              <div
                key={phase.id}
                onMouseEnter={() => setActivePhaseIndex(idx)}
                style={{
                  flexGrow: isExpanded ? 1 : 0,
                  flexShrink: 0,
                  flexBasis: isExpanded ? "0%" : "6.4rem",
                  transition:
                    "flex-grow 680ms var(--power4-out), flex-basis 680ms var(--power4-out), background-color 420ms ease",
                }}
                className={`relative flex min-w-0 flex-col overflow-hidden border-r border-white/10 last:border-r-0 ${
                  isExpanded
                    ? "atoll-surface"
                    : "cursor-pointer bg-[#0b0c0e] hover:bg-[#111318]"
                }`}
              >
                {!isExpanded ? (
                  <button
                    type="button"
                    onClick={() => setActivePhaseIndex(idx)}
                    onFocus={() => setActivePhaseIndex(idx)}
                    aria-expanded={false}
                    aria-label={`Раскрыть фазу ${phase.range}: ${phase.title}`}
                    className="flex h-full w-full flex-col items-center justify-between px-3 py-7 text-center"
                  >
                    <span className="font-editorial text-2xl font-light italic text-brass/80 num-tabular">
                      {phase.range}
                    </span>

                    <span
                      className="whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.26em] text-white/55 transition-colors hover:text-[var(--color-brass-bright)]"
                      style={{
                        writingMode: "vertical-rl",
                        transform: "rotate(180deg)",
                      }}
                    >
                      {phase.title}
                    </span>

                    <span className="inline-block h-2 w-2 rotate-45 border border-brass/55 bg-brass/20" />
                  </button>
                ) : (
                  <div className="flex h-full min-w-[28rem] flex-col justify-between p-8 xl:p-10">
                    <div className="flex items-baseline justify-between border-b border-white/10 pb-5">
                      <div className="flex items-baseline gap-4">
                        <span className="font-editorial text-3xl font-light italic text-[var(--color-brass-bright)] num-tabular">
                          {phase.range}
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--color-muted)]">
                          {phase.title}
                        </span>
                      </div>
                      <span className="rounded-full border border-brass/35 bg-brass/12 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--color-brass-bright)] num-tabular">
                        {phase.milestone}
                      </span>
                    </div>

                    <div className="mt-8 grid flex-1 grid-cols-2 gap-8 divide-x divide-white/10">
                      {phase.steps.map((step, sIdx) => (
                        <article
                          key={step.number}
                          className={`flex flex-col justify-between ${
                            sIdx > 0 ? "pl-8" : ""
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-3">
                              <span className="font-editorial text-4xl font-light leading-none text-[var(--color-brass)] num-tabular">
                                {step.number}
                              </span>
                              <span className="h-px w-7 bg-brass/40" />
                              <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--color-muted)]">
                                {step.subtitle}
                              </span>
                            </div>

                            <h3 className="mt-5 font-display text-2xl tracking-tight text-white">
                              {step.title}
                            </h3>

                            <p className="mt-4 text-sm leading-7 text-white/66">
                              {step.description}
                            </p>
                          </div>

                          <div className="mt-6 h-px w-full bg-[linear-gradient(90deg,rgba(197,164,109,0.45)_0%,transparent_100%)]" />
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Mobile & Tablet Clean Editorial Stack (< lg) — all 8 steps visible */}
        <div className="mt-8 grid gap-5 lg:hidden">
          {processSteps.map((step) => (
            <article
              key={step.number}
              className="atoll-surface rounded-lg border border-white/10 p-5 sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="font-editorial text-3xl font-light leading-none text-[var(--color-brass-bright)] num-tabular">
                  {step.number}
                </span>
                <span className="h-px w-6 bg-brass/40" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--color-muted)]">
                  {step.subtitle}
                </span>
              </div>
              <h3 className="mt-3.5 font-display text-xl tracking-tight text-white sm:text-2xl">
                {step.title}
              </h3>
              <p className="mt-3 text-xs leading-6 text-white/64 sm:text-sm sm:leading-7">
                {step.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
