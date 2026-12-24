import { ShieldAlert, Compass, Settings, CheckCircle2 } from "lucide-react";
import {
  materialFeatures,
  philosophyCopy,
  atmosphereImage,
} from "../../data/siteContent";
import { AtollLiquidMedia } from "../AtollLiquidMedia";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

const eyebrowLabels: Record<string, string> = {
  wood: "шпон и массив",
  metal: "сталь и латунь",
  composite: "камень и композиты",
};

export function MaterialsSection() {
  const customNodes = [
    {
      icon: <Compass className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Чистые стыки и зазоры",
      description:
        "Ведем раскрой на ЧПУ с допуском 0.5 мм. Стыкуем дерево, камень и металл с технологическим зазором 1–1.5 мм без видимого крепежа.",
    },
    {
      icon: <Settings className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Радиусные детали и кромки",
      description:
        "Выполняем гнутоклееные фасады и 3D-фрезеровку. Кромки шпонированных деталей доводим и шлифуем вручную перед грунтованием.",
    },
    {
      icon: <ShieldAlert className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Нагрузочная выносливость",
      description:
        "Рассчитываем жесткость каркаса и узлов под коммерческий трафик. Направляющие и петли рассчитаны на 100 000 циклов открываний.",
    },
    {
      icon: <CheckCircle2 className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Контроль оттенка и рисунка",
      description:
        "Делаем сквозной подбор листов шпона из одной пачки (кноля) на весь объект. Сводим тон и направление волокна между стеновыми панелями и фасадами.",
    },
  ];

  return (
    <section
      id="materials"
      className="section-rule relative bg-[var(--color-black)] py-[var(--section-space)]"
    >
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        <div className="col-span-12 lg:col-span-5">
          <SectionReveal>
            <p className="section-kicker">
              <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                05 /
              </span>
              <span>материалы и инженерия узлов</span>
            </p>
          </SectionReveal>
          <EditorialHeading
            as="h2"
            lines={["Форма держится на", "дисциплине деталей."]}
            className="section-title max-w-[13ch]"
          />
          <SectionReveal className="mt-8 space-y-6">
            {philosophyCopy.map((paragraph, index) => (
              <p
                key={index}
                className="section-copy max-w-xl text-[var(--color-muted)]"
              >
                {paragraph}
              </p>
            ))}
          </SectionReveal>
        </div>

        <SectionReveal className="col-span-12 lg:col-span-7" delay={0.08}>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
            <AtollLiquidMedia
              src={materialFeatures[0].image}
              alt={materialFeatures[0].alt}
              width={1024}
              height={1024}
              caption="Подбор шпона и массива"
              className="aspect-[4/3] md:aspect-auto"
              imgClassName="min-h-[26rem]"
            />

            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1">
              <AtollLiquidMedia
                src={materialFeatures[1].image}
                alt={materialFeatures[1].alt}
                width={896}
                height={1280}
                caption="Несущая сталь и латунь"
                className="aspect-video md:aspect-auto"
                imgClassName="min-h-[12.5rem]"
              />
              <AtollLiquidMedia
                src={atmosphereImage.src}
                alt={atmosphereImage.alt}
                width={1200}
                height={900}
                caption="Световые линии и камень"
                className="aspect-video md:aspect-auto"
                imgClassName="min-h-[12.5rem]"
              />
            </div>
          </div>
        </SectionReveal>

        <div className="col-span-12 mt-6 grid gap-6 border-t border-white/10 pt-12 sm:grid-cols-2 lg:grid-cols-4">
          {customNodes.map((node, index) => (
            <SectionReveal
              key={node.title}
              delay={0.06 * index}
              className="h-full"
            >
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-5 transition-colors duration-300 hover:border-brass/35 md:p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-fit rounded border border-white/10 bg-black/45 p-2.5">
                      {node.icon}
                    </div>
                    <span className="font-editorial text-sm italic text-brass/65 num-tabular">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-medium tracking-tight text-white transition-colors duration-300 group-hover:text-[var(--color-brass-bright)]">
                    {node.title}
                  </h3>
                  <p className="text-xs leading-6 text-white/60 md:text-sm">
                    {node.description}
                  </p>
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>

        <div className="col-span-12 mt-6 grid gap-10 border-t border-white/8 pt-10 lg:grid-cols-3">
          {materialFeatures.map((feature, index) => (
            <SectionReveal
              key={feature.title}
              delay={0.08 * index}
              className="pt-2"
            >
              <p className="section-kicker text-[var(--color-brass)]">
                {eyebrowLabels[feature.eyebrow] ?? feature.eyebrow}
              </p>
              <h3 className="mt-4 max-w-[15ch] font-editorial text-[clamp(1.65rem,2.6vw,2.35rem)] font-light leading-[1.02] tracking-editorial text-white">
                {feature.title}
              </h3>
              <p className="mt-4 text-xs leading-6 text-white/62 md:text-sm">
                {feature.description}
              </p>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
