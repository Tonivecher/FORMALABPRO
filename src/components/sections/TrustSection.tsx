import { trustPoints } from "../../data/siteContent";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function TrustSection() {
  return (
    <section
      id="trust"
      className="section-rule relative bg-slate/30 py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-6">
          <div className="col-span-12 lg:col-span-6">
            <EditorialHeading
              as="h2"
              lines={["Культура точного", "исполнения."]}
              className="section-title max-w-[14ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy">
              Работаем с архитектурными бюро и частными заказчиками по прозрачному регламенту: фиксируем смету, согласуем живые выкрасы и сдаем объект без переделок на монтаже.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {trustPoints.map((point, index) => (
            <SectionReveal key={point.title} delay={index * 0.06} className="h-full">
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-6 transition-colors duration-300 hover:border-brass/35 md:p-8">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/8 pb-4">
                    <h3 className="font-display text-2xl tracking-display text-paper transition-colors duration-300 group-hover:text-brass-bright">
                      {point.title}
                    </h3>
                    <span className="text-xs font-semibold text-brass">
                      {point.tag}
                    </span>
                  </div>
                  <p className="mt-1 max-w-[54ch] text-sm leading-7 text-paper/70">
                    {point.description}
                  </p>
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
