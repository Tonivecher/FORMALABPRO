import { ArrowUpRight } from "lucide-react";
import { capabilityItems } from "../../data/siteContent";
import { requestContactIntent } from "../../hooks/useContactIntent";
import { useSmoothScroll } from "../../hooks/useSmoothScroll";
import { EditorialHeading } from "../EditorialHeading";
import { LinkLadder } from "../LinkLadder";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

const capabilityLinks: Record<string, string> = {
  "built-in": "/vstroennye-shkafy-garderobnye/",
  kitchens: "/vstroennye-shkafy-garderobnye/",
  "wall-panels": "/stenovye-paneli-shpon/",
  reception: "/torgovoe-oborudovanie-resepshn/",
  "horeca-furniture": "/mebel-dlya-restoranov-horeca/",
  boutiques: "/torgovoe-oborudovanie-resepshn/",
  "tables-soft": "/mebel-dlya-restoranov-horeca/",
  custom: "/mebel-po-chertezham/",
};

export function CapabilitiesSection() {
  const { scrollTo } = useSmoothScroll();

  return (
    <section
      id="capabilities"
      className="section-rule relative overflow-hidden bg-slate/35 py-[var(--section-space)]"
    >
      <div className="pointer-events-none absolute inset-0 z-0 opacity-[0.035]">
        <div className="absolute inset-y-0 left-[25%] w-px bg-white" />
        <div className="absolute inset-y-0 left-[50%] w-px bg-white" />
        <div className="absolute inset-y-0 left-[75%] w-px bg-white" />
        <div className="absolute inset-x-0 top-[50%] h-px bg-white" />
      </div>

      <div className="page-grid relative z-10">
        <div className="grid grid-cols-12 gap-y-6">
          <div className="col-span-12 lg:col-span-6">
            <SectionReveal>
              <p className="section-kicker">
                <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                  02 /
                </span>
                <span>производственные возможности</span>
              </p>
            </SectionReveal>
            <EditorialHeading
              as="h2"
              lines={["Архитектурная", "столярка и узлы."]}
              className="section-title max-w-[13ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy max-w-xl text-[var(--color-muted)]">
              Интегрируем дерево с металлом, стеклом, камнем и композитными материалами. Выполняем полный комплекс работ от чертежей КД до шеф-монтажа на объекте в Москве и по всей России.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {capabilityItems.map((item, index) => (
            <SectionReveal key={item.id} delay={index * 0.05} className="h-full">
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-5 transition-[transform,border-color] duration-500 ease-power4-out hover:-translate-y-1 hover:border-brass/35 md:p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block text-[10px] font-medium uppercase tracking-[0.2em] text-brass/85">
                      {item.tasks[0]}
                    </span>
                    <span className="font-editorial text-sm italic text-white/35 num-tabular">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-3 min-h-[2.8rem] font-display text-lg leading-tight tracking-tight text-white transition-colors duration-300 group-hover:text-[var(--color-brass-bright)] md:text-xl">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-xs leading-6 text-white/60 md:text-sm">
                    {item.description}
                  </p>

                  <div className="mt-4 border-t border-white/8 pt-4">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[var(--color-brass)]">
                      базовые материалы
                    </p>
                    <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                      {item.materials}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 pt-2">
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
                    className="link-ladder-host group/btn inline-flex min-h-[44px] items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[var(--color-muted)] transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
                  >
                    <LinkLadder text="оценить проект" />
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                  </button>
                  {capabilityLinks[item.id] ? (
                    <a
                      href={capabilityLinks[item.id]}
                      className="link-ladder-host inline-flex min-h-[44px] items-center text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[var(--color-brass)] transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
                    >
                      <LinkLadder text="подробнее" />
                    </a>
                  ) : null}
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
