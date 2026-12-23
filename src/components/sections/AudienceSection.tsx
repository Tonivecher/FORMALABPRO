import { ArrowUpRight } from "lucide-react";
import { audienceSegments } from "../../data/siteContent";
import { requestContactIntent } from "../../hooks/useContactIntent";
import { useSmoothScroll } from "../../hooks/useSmoothScroll";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function AudienceSection() {
  const { scrollTo } = useSmoothScroll();

  return (
    <section id="audience" className="section-rule py-[var(--section-space)] bg-[var(--color-black)]">
      <div className="page-grid">
        <div className="grid gap-y-8 md:grid-cols-2 md:gap-x-6 lg:items-end">
          <SectionReveal className="min-w-0">
            <p className="section-kicker">для кого мы производим</p>
            <h2 className="section-title max-w-full xl:max-w-[13ch]">
              Инженерия под ваши сценарии.
            </h2>
          </SectionReveal>

          <SectionReveal className="min-w-0">
            <p className="section-copy max-w-none text-[var(--color-muted)]">
              Проектируем и собираем встроенные мебельные системы, сложные узлы примыкания и коммерческое оборудование для залов с высокой нагрузкой. Работаем по чертежам архитектурных бюро, выпускаем рабочую документацию КД и ведем объект до чистового монтажа.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-2">
          {audienceSegments.map((segment, index) => (
            <SectionReveal key={segment.id} delay={index * 0.08} className="h-full">
              <SpotlightCard className="group h-full rounded-md border border-white/8 bg-[var(--color-graphite)] p-6 md:p-8 transition-colors duration-300 hover:border-brass/25">
                <div>
                  <h3 className="font-display text-2xl md:text-3xl tracking-tight text-white group-hover:text-[var(--color-brass-bright)] transition-colors duration-300">
                    {segment.title}
                  </h3>
                  <p className="mt-4 text-sm leading-7 text-white/65 min-h-[4rem]">
                    {segment.description}
                  </p>

                  <ul className="mt-6 space-y-3 border-t border-white/8 pt-6">
                    {segment.points.map((point, idx) => (
                      <li key={idx} className="flex items-center gap-2.5 text-xs md:text-sm text-white/75">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rotate-45 bg-[var(--color-brass)]"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      scrollTo("#contact", { offset: -72 });
                      setTimeout(() => {
                        requestContactIntent({
                          projectType:
                            segment.id === "architects"
                              ? "other"
                              : segment.id === "residential"
                                ? "private"
                                : segment.id,
                        });
                      }, 800);
                    }}
                    className="group/btn inline-flex min-h-[2.5rem] items-center gap-2 whitespace-nowrap text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-brass)] hover:text-[var(--color-brass-bright)] transition-colors duration-300"
                  >
                    Обсудить{" "}
                    {segment.id === "architects"
                      ? "проект"
                      : segment.id === "residential"
                        ? "интерьер"
                        : segment.id === "horeca"
                          ? "HoReCa"
                          : "ритейл"}
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                  </button>
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
