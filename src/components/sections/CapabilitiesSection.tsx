import { capabilityItems } from "../../data/siteContent";
import { requestContactIntent } from "../../hooks/useContactIntent";
import { useSmoothScroll } from "../../hooks/useSmoothScroll";
import { EditorialHeading } from "../EditorialHeading";
import { LinkLadder } from "../LinkLadder";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function CapabilitiesSection() {
  const { scrollTo } = useSmoothScroll();

  return (
    <section
      id="capabilities"
      className="section-rule relative overflow-hidden bg-slate/35 py-[var(--section-space)]"
    >
      <div className="pointer-events-none absolute inset-0 z-base opacity-[0.035]">
        <div className="absolute inset-y-0 left-[25%] w-px bg-paper" />
        <div className="absolute inset-y-0 left-[50%] w-px bg-paper" />
        <div className="absolute inset-y-0 left-[75%] w-px bg-paper" />
        <div className="absolute inset-x-0 top-[50%] h-px bg-paper" />
      </div>

      <div className="page-grid relative z-content">
        <div className="grid grid-cols-12 gap-y-6">
          <div className="col-span-12 lg:col-span-6">
            <EditorialHeading
              as="h2"
              lines={["Архитектурная", "столярка и узлы."]}
              className="section-title max-w-[14ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy">
              Интегрируем дерево с металлом, стеклом, камнем и композитными материалами. Выполняем полный комплекс работ от чертежей КД до шеф-монтажа на объекте в Москве и по всей России.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {capabilityItems.map((item, index) => (
            <SectionReveal key={item.id} delay={index * 0.05} className="h-full">
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-5 transition-[transform,border-color] duration-500 ease-power4-out hover:-translate-y-1 hover:border-brass/35 md:p-6">
                <div>
                  <h3 className="font-display text-xl leading-snug tracking-display text-paper transition-colors duration-300 group-hover:text-brass-bright md:text-2xl">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-paper/68">
                    {item.description}
                  </p>

                  <div className="mt-5 border-t border-white/8 pt-4">
                    <p className="text-xs font-semibold text-brass">
                      Базовые материалы
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-muted">
                      {item.materials}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      scrollTo("#contact", { offset: -72 });
                      window.setTimeout(() => {
                        requestContactIntent(
                          `Здравствуйте! Интересует производство: ${item.title}.\n`,
                        );
                      }, 450);
                    }}
                    className="link-ladder-host inline-flex min-h-[44px] items-center whitespace-nowrap text-xs font-semibold text-muted transition-colors duration-300 hover:text-brass-bright"
                  >
                    <LinkLadder text="Оценить проект" />
                  </button>
                  <a
                    href={`/${item.landingSlug}/`}
                    className="link-ladder-host inline-flex min-h-[44px] items-center whitespace-nowrap text-xs font-semibold text-brass transition-colors duration-300 hover:text-brass-bright"
                  >
                    <LinkLadder text="Условия и сроки" />
                  </a>
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
