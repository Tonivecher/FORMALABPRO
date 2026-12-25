import { useState } from "react";
import { processPhases, processSteps } from "../../data/siteContent";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";

export function ProcessSection() {
  const [activePhaseIndex, setActivePhaseIndex] = useState(0);

  return (
    <section
      id="process"
      className="section-rule relative bg-ink py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-6 lg:items-end">
          <div className="col-span-12 lg:col-span-6">
            <EditorialHeading
              as="h2"
              lines={["Инженерная", "дисциплина этапов."]}
              className="section-title max-w-[14ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy">
              Подключаемся на этапе идеи, дизайн-проекта или готовой рабочей документации. Проверяем конструктив, согласуем живые выкрасы и ведем изделие от ЧПУ-цеха до чистовой сборки на объекте.
            </p>
          </SectionReveal>
        </div>

        <SectionReveal className="mt-10 flex flex-wrap items-center gap-2.5 border-b border-white/10 pb-6">
          {processPhases.map((phase, idx) => {
            const isActive = idx === activePhaseIndex;
            return (
              <button
                key={phase.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActivePhaseIndex(idx)}
                className={`inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-[border-color,background-color,color] duration-300 num-tabular ${
                  isActive
                    ? "border-brass bg-brass/18 text-brass-bright"
                    : "border-white/12 bg-graphite/70 text-paper/68 hover:border-white/25 hover:text-paper"
                }`}
              >
                <span>{phase.milestone}</span>
              </button>
            );
          })}
        </SectionReveal>

        <div
          className="mt-10 hidden min-h-[30rem] overflow-hidden rounded-xl border border-white/12 bg-surface lg:flex"
          role="region"
          aria-label="Этапы производства мебели FORMALAB PRO"
        >
          {processPhases.map((phase, idx) => {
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
                    : "cursor-pointer bg-surface hover:bg-graphite-soft"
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
                    <span className="font-editorial text-2xl font-light italic text-brass/85 num-tabular">
                      {phase.range}
                    </span>

                    <span
                      className="whitespace-nowrap text-xs font-normal text-paper/65 transition-colors hover:text-brass-bright"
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
                    <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-5">
                      <div className="flex items-baseline gap-4">
                        <span className="font-editorial text-3xl font-light italic text-brass-bright num-tabular">
                          {phase.range}
                        </span>
                        <span className="text-sm font-semibold text-muted">
                          {phase.title}
                        </span>
                      </div>
                      <span className="whitespace-nowrap rounded-full border border-brass/35 bg-brass/12 px-3 py-1 text-xs font-semibold text-brass-bright num-tabular">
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
                              <span className="font-editorial text-4xl font-light leading-none text-brass num-tabular">
                                {step.number}
                              </span>
                              <span className="h-px w-6 bg-brass/40" />
                              <span className="text-xs font-semibold text-muted">
                                {step.subtitle}
                              </span>
                            </div>

                            <h3 className="mt-5 font-display text-2xl tracking-display text-paper">
                              {step.title}
                            </h3>

                            <p className="mt-3.5 max-w-[44ch] text-sm leading-7 text-paper/70">
                              {step.description}
                            </p>
                          </div>

                          <div
                            className="mt-6 h-px w-full"
                            style={{ backgroundImage: "var(--gradient-brass-fade)" }}
                          />
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 grid gap-5 lg:hidden">
          {processSteps.map((step) => (
            <article
              key={step.number}
              className="atoll-surface rounded-lg border border-white/10 p-5 sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="font-editorial text-3xl font-light leading-none text-brass-bright num-tabular">
                  {step.number}
                </span>
                <span className="h-px w-6 bg-brass/40" />
                <span className="text-xs font-semibold text-muted">
                  {step.subtitle}
                </span>
              </div>
              <h3 className="mt-3.5 font-display text-xl tracking-display text-paper sm:text-2xl">
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-paper/70">
                {step.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
