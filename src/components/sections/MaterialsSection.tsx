import {
  atmosphereImage,
  materialEyebrowLabels,
  materialFeatures,
  materialNodes,
  philosophyCopy,
} from "../../data/siteContent";
import { getImageDimensions } from "../../lib/imageDimensions";
import { AtollLiquidMedia } from "../AtollLiquidMedia";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function MaterialsSection() {
  const leadDims = getImageDimensions(materialFeatures[0].image);
  const metalDims = getImageDimensions(materialFeatures[1].image);
  const atmoDims = getImageDimensions(atmosphereImage.src);

  return (
    <section
      id="materials"
      className="section-rule relative bg-ink py-[var(--section-space)]"
    >
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        <div className="col-span-12 lg:col-span-6">
          <EditorialHeading
            as="h2"
            lines={["Форма держится на", "дисциплине деталей."]}
            className="section-title max-w-[18ch]"
          />
          <SectionReveal className="mt-8 space-y-5">
            {philosophyCopy.map((paragraph) => (
              <p key={paragraph} className="section-copy">
                {paragraph}
              </p>
            ))}
          </SectionReveal>
        </div>

        <SectionReveal className="col-span-12 lg:col-span-6" delay={0.08}>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
            <AtollLiquidMedia
              src={materialFeatures[0].image}
              alt={materialFeatures[0].alt}
              width={leadDims.width ?? 1024}
              height={leadDims.height ?? 1024}
              caption="Подбор шпона и массива"
              className="aspect-[4/3] md:aspect-auto"
              imgClassName="min-h-[24rem]"
            />

            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1">
              <AtollLiquidMedia
                src={materialFeatures[1].image}
                alt={materialFeatures[1].alt}
                width={metalDims.width ?? 896}
                height={metalDims.height ?? 1280}
                caption="Несущая сталь и латунь"
                className="aspect-video md:aspect-auto"
                imgClassName="min-h-[11.5rem]"
              />
              <AtollLiquidMedia
                src={atmosphereImage.src}
                alt={atmosphereImage.alt}
                width={atmoDims.width ?? 1200}
                height={atmoDims.height ?? 900}
                caption="Световые линии и камень"
                className="aspect-video md:aspect-auto"
                imgClassName="min-h-[11.5rem]"
              />
            </div>
          </div>
        </SectionReveal>

        <div className="col-span-12 mt-4 grid gap-6 border-t border-white/10 pt-12 sm:grid-cols-2 lg:grid-cols-4">
          {materialNodes.map((node, index) => (
            <SectionReveal
              key={node.title}
              delay={0.06 * index}
              className="h-full"
            >
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-6 transition-colors duration-300 hover:border-brass/35">
                <div className="space-y-3.5">
                  <p className="border-b border-white/8 pb-3 text-xs font-semibold text-brass">
                    {node.spec}
                  </p>
                  <h3 className="font-display text-xl tracking-display text-paper transition-colors duration-300 group-hover:text-brass-bright">
                    {node.title}
                  </h3>
                  <p className="text-sm leading-6 text-paper/68">
                    {node.description}
                  </p>
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>

        <div className="col-span-12 mt-4 grid gap-10 border-t border-white/8 pt-10 lg:grid-cols-3">
          {materialFeatures.map((feature, index) => (
            <SectionReveal
              key={feature.title}
              delay={0.08 * index}
              className="pt-1"
            >
              <p className="text-xs font-semibold text-brass">
                {materialEyebrowLabels[feature.eyebrow] ?? feature.eyebrow}
              </p>
              <h3 className="mt-3 max-w-[16ch] font-editorial text-[clamp(1.65rem,2.4vw,2.25rem)] font-light leading-[1.06] tracking-editorial text-paper">
                {feature.title}
              </h3>
              <p className="mt-3.5 max-w-[44ch] text-sm leading-6 text-paper/68">
                {feature.description}
              </p>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
