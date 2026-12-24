import { ShieldCheck, Layers, Eye, Users } from "lucide-react";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function TrustSection() {
  const trustPoints = [
    {
      icon: <Layers className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Один контур ответственности",
      description:
        "Ведем проект от первой оценки чертежей до финишной регулировки петель на объекте. Никаких сторонних подрядчиков или разрывов коммуникации.",
    },
    {
      icon: <ShieldCheck className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Конструкторский надзор",
      description:
        "Каждое изделие проходит детальную инженерную проработку КД. Наш конструктор координирует монтажные чертежи со строителями на вашей площадке.",
    },
    {
      icon: <Eye className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Предварительная сборка в цеху",
      description:
        "Все сложные узлы, радиусные стыки и встроенные модули проходят сухую контрольную сборку на фабрике до финишной отделки.",
    },
    {
      icon: <Users className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Согласование живых образцов",
      description:
        "Не работаем наугад. Перед раскроем подбираем листы шпона, согласовываем живые образцы тонировок, выкрасы эмалей и стыковочные швы.",
    },
  ];

  return (
    <section
      id="trust"
      className="section-rule relative bg-slate/30 py-[var(--section-space)]"
    >
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-6">
          <div className="col-span-12 lg:col-span-6">
            <SectionReveal>
              <p className="section-kicker">
                <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                  07 /
                </span>
                <span>почему нам доверяют</span>
              </p>
            </SectionReveal>
            <EditorialHeading
              as="h2"
              lines={["Культура точного", "исполнения."]}
              className="section-title max-w-[13ch]"
            />
          </div>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy max-w-xl text-[var(--color-muted)]">
              Работаем с архитектурными бюро и частными заказчиками по прозрачному регламенту: фиксируем смету, согласуем живые выкрасы и сдаем объект без переделок на монтаже.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {trustPoints.map((point, index) => (
            <SectionReveal key={point.title} delay={index * 0.07} className="h-full">
              <SpotlightCard className="atoll-surface group h-full rounded-lg border border-white/10 p-6 transition-colors duration-300 hover:border-brass/35">
                <div>
                  <div className="mb-6 flex items-center justify-between">
                    <div className="w-fit rounded border border-white/10 bg-black/45 p-3">
                      {point.icon}
                    </div>
                    <span className="font-editorial text-lg italic text-brass/65 num-tabular">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-medium tracking-tight text-white transition-colors duration-300 group-hover:text-[var(--color-brass-bright)]">
                    {point.title}
                  </h3>
                  <p className="mt-4 text-xs leading-6 text-white/60 md:text-sm">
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
