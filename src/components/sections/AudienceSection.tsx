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
      className="section-rule bg-ink py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid gap-y-6 md:grid-cols-2 md:gap-x-8 lg:items-end">
          <div className="min-w-0">
            <EditorialHeading
              as="h2"
              lines={["Инженерия под", "ваши сценарии."]}
              className="section-title max-w-full"
            />
          </div>

          <SectionReveal className="min-w-0">
            <p className="section-copy">
              Проектируем и собираем встроенные мебельные системы, сложные узлы примыкания и коммерческое оборудование для залов с высокой нагрузкой. Работаем по чертежам архитектурных бюро, выпускаем рабочую документацию КД и ведем объект до чистового монтажа.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {audienceSegments.map((segment, index) => (
            <SectionReveal key={segment.id} delay={index * 0.07} className="h-full">
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-6 transition-colors duration-300 hover:border-brass/35 md:p-8">
                <div>
                  <div className="border-b border-white/8 pb-4">
                    <h3 className="font-display text-2xl tracking-display text-paper transition-colors duration-300 group-hover:text-brass-bright md:text-3xl">
                      {segment.title}
                    </h3>
                  </div>

                  <p className="mt-5 max-w-[54ch] text-sm leading-7 text-paper/72">
                    {segment.description}
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-white/8 pt-5">
                    {segment.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-sm leading-6 text-paper/82"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2.5 h-1.5 w-1.5 flex-shrink-0 rotate-45 bg-brass"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      scrollTo("#contact", { offset: -72 });
                      window.setTimeout(() => {
                        requestContactIntent({
                          projectType: segment.projectType,
                        });
                      }, 650);
                    }}
                    className="link-ladder-host inline-flex min-h-[44px] items-center whitespace-nowrap text-sm font-semibold text-brass transition-colors duration-300 hover:text-brass-bright"
                  >
                    <LinkLadder text={segment.actionLabel} />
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
