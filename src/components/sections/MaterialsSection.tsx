import { ShieldAlert, Compass, Settings, CheckCircle2 } from "lucide-react";
import { materialFeatures, philosophyCopy, atmosphereImage } from "../../data/siteContent";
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
      description: "Ведем раскрой на ЧПУ с допуском 0.5 мм. Стыкуем дерево, камень и металл с технологическим зазором 1–1.5 мм без видимого крепежа."
    },
    {
      icon: <Settings className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Радиусные детали и кромки",
      description: "Выполняем гнутоклееные фасады и 3D-фрезеровку. Кромки шпонированных деталей доводим и шлифуем вручную перед грунтованием."
    },
    {
      icon: <ShieldAlert className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Нагрузочная выносливость",
      description: "Рассчитываем жесткость каркаса и узлов под коммерческий трафик. Направляющие и петли рассчитаны на 100 000 циклов открываний."
    },
    {
      icon: <CheckCircle2 className="h-5 w-5 text-[var(--color-brass)]" />,
      title: "Контроль оттенка и рисунка",
      description: "Делаем сквозной подбор листов шпона из одной пачки (кноля) на весь объект. Сводим тон и направление волокна между стеновыми панелями и фасадами."
    }
  ];

  return (
    <section id="materials" className="section-rule py-[var(--section-space)] bg-[var(--color-black)] relative">
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        
        <SectionReveal className="col-span-12 lg:col-span-5">
          <p className="section-kicker">материалы и инженерия узлов</p>
          <h2 className="section-title max-w-[12ch] text-white">
            Форма держится на дисциплине деталей.
          </h2>
          <div className="mt-8 space-y-6">
            {philosophyCopy.map((paragraph, index) => (
              <p key={index} className="section-copy text-[var(--color-muted)] max-w-xl">
                {paragraph}
              </p>
            ))}
          </div>
        </SectionReveal>

        <SectionReveal className="col-span-12 lg:col-span-7" delay={0.08}>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
            <div className="media-surface group relative overflow-hidden rounded-md border border-white/10 aspect-[4/3] md:aspect-auto">
              <img
                src={materialFeatures[0].image}
                alt={materialFeatures[0].alt}
                width={1024}
                height={1024}
                loading="lazy"
                decoding="async"
                className="editorial-photo h-full min-h-[26rem] w-full object-cover group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent_0%,rgba(7,7,6,0.86)_100%)] p-4 pt-10">
                <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--color-brass-bright)]">
                  Подбор шпона и массива
                </span>
              </div>
            </div>
            
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1">
              <div className="media-surface group relative overflow-hidden rounded-md border border-white/10 aspect-video md:aspect-auto">
                <img
                  src={materialFeatures[1].image}
                  alt={materialFeatures[1].alt}
                  width={896}
                  height={1280}
                  loading="lazy"
                  decoding="async"
                  className="editorial-photo h-full min-h-[12.5rem] w-full object-cover group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent_0%,rgba(7,7,6,0.86)_100%)] p-3.5 pt-8">
                  <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--color-brass-bright)]">
                    Несущая сталь и латунь
                  </span>
                </div>
              </div>
              <div className="media-surface group relative overflow-hidden rounded-md border border-white/10 aspect-video md:aspect-auto">
                <img
                  src={atmosphereImage.src}
                  alt={atmosphereImage.alt}
                  loading="lazy"
                  decoding="async"
                  className="editorial-photo h-full min-h-[12.5rem] w-full object-cover group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent_0%,rgba(7,7,6,0.86)_100%)] p-3.5 pt-8">
                  <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--color-brass-bright)]">
                    Световые линии и камень
                  </span>
                </div>
              </div>
            </div>
          </div>
        </SectionReveal>

        <div className="col-span-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 border-t border-white/10 pt-12 mt-6">
          {customNodes.map((node, index) => (
            <SectionReveal key={node.title} delay={0.08 * index} className="h-full">
              <SpotlightCard className="group h-full rounded-md border border-white/8 bg-graphite/70 p-5 md:p-6 transition-colors duration-300 hover:border-brass/25">
                <div className="space-y-4">
                  <div className="p-2.5 w-fit rounded bg-black/45 border border-white/8">
                    {node.icon}
                  </div>
                  <h3 className="font-display text-lg text-white font-medium tracking-tight group-hover:text-[var(--color-brass-bright)] transition-colors duration-300">
                    {node.title}
                  </h3>
                  <p className="text-xs md:text-sm leading-6 text-white/58">
                    {node.description}
                  </p>
                </div>
              </SpotlightCard>
            </SectionReveal>
          ))}
        </div>

        <div className="col-span-12 grid gap-10 lg:grid-cols-3 border-t border-white/5 pt-10 mt-6">
          {materialFeatures.map((feature, index) => (
            <SectionReveal
              key={feature.title}
              delay={0.08 * index}
              className="pt-2"
            >
              <p className="section-kicker text-[var(--color-brass)]">
                {eyebrowLabels[feature.eyebrow] ?? feature.eyebrow}
              </p>
              <h3 className="mt-4 max-w-[14ch] font-display text-[clamp(1.5rem,2.5vw,2.2rem)] leading-[1.05] tracking-display text-white">
                {feature.title}
              </h3>
              <p className="mt-4 text-xs md:text-sm leading-6 text-white/60">
                {feature.description}
              </p>
            </SectionReveal>
          ))}
        </div>

      </div>
    </section>
  );
}
