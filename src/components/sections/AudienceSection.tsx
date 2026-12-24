import { ArrowUpRight } from "lucide-react";
import { audienceSegments } from "../../data/siteContent";
import { requestContactIntent } from "../../hooks/useContactIntent";
import { useSmoothScroll } from "../../hooks/useSmoothScroll";
import { EditorialHeading } from "../EditorialHeading";
import { LinkLadder } from "../LinkLadder";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function AudienceSection() {
  const { scrollTo } = useSmoothScroll();

  return (
    <section
      id="audience"
      className="section-rule bg-[var(--color-black)] py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid gap-y-8 md:grid-cols-2 md:gap-x-8 lg:items-end">
          <div className="min-w-0">
            <SectionReveal>
              <p className="section-kicker">
                <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                  01 /
                </span>
                <span>для кого мы производим</span>
              </p>
            </SectionReveal>
            <EditorialHeading
              as="h2"
              lines={["Инженерия под", "ваши сценарии."]}
              className="section-title max-w-full"
            />
          </div>

          <SectionReveal className="min-w-0">
            <p className="section-copy max-w-none text-[var(--color-muted)]">
              Проектируем и собираем встроенные мебельные системы, сложные узлы примыкания и коммерческое оборудование для залов с высокой нагрузкой. Работаем по чертежам архитектурных бюро, выпускаем рабочую документацию КД и ведем объект до чистового монтажа.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-2">
          {audienceSegments.map((segment, index) => {
            const actionText = `Обсудить ${
              segment.id === "architects"
                ? "проект"
                : segment.id === "residential"
                  ? "интерьер"
                  : segment.id === "horeca"
                    ? "HoReCa"
                    : "ритейл"
            }`;

            return (
              <SectionReveal key={segment.id} delay={index * 0.07} className="h-full">
                <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-6 transition-colors duration-300 hover:border-brass/35 md:p-8">
                  <div>
                    <div className="flex items-baseline justify-between gap-4 border-b border-white/8 pb-4">
                      <h3 className="font-display text-2xl tracking-tight text-white transition-colors duration-300 group-hover:text-[var(--color-brass-bright)] md:text-3xl">
                        {segment.title}
                      </h3>
                      <span className="font-editorial text-xl font-light italic text-brass/65 num-tabular">
                        0{index + 1}
                      </span>
                    </div>

                    <p className="mt-5 min-h-[4rem] text-sm leading-7 text-white/68">
                      {segment.description}
                    </p>

                    <ul className="mt-6 space-y-3 border-t border-white/8 pt-6">
                      {segment.points.map((point, idx) => (
                        <li
                          key={idx}
                          className="flex items-center gap-2.5 text-xs text-white/78 md:text-sm"
                        >
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 flex-shrink-0 rotate-45 bg-[var(--color-brass)]"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 flex items-center justify-between pt-2">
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
                      className="link-ladder-host group/btn inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-brass)] transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
                    >
                      <LinkLadder text={actionText} />
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                    </button>
                  </div>
                </SpotlightCard>
              </SectionReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
