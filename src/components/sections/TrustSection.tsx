import { ShieldCheck, Layers, Eye, Users } from "lucide-react";
import { SectionReveal } from "../SectionReveal";
import { SpotlightCard } from "../SpotlightCard";

export function TrustSection() {
  const trustPoints = [
    {
      icon: <Layers className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Один контур ответственности",
      description: "Ведем проект от первой оценки чертежей до финишной регулировки петель на объекте. Никаких сторонних подрядчиков или разрывов коммуникации."
    },
    {
      icon: <ShieldCheck className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Конструкторский надзор",
      description: "Каждое изделие проходит детальную инженерную проработку КД. Наш конструктор координирует монтажные чертежи со строителями на вашей площадке."
    },
    {
      icon: <Eye className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Предварительная сборка в цеху",
      description: "Все сложные узлы, радиусные стыки и встроенные модули проходят сухую контрольную сборку на фабрике до финишной отделки."
    },
    {
      icon: <Users className="h-6 w-6 text-[var(--color-brass)]" />,
      title: "Согласование живых образцов",
      description: "Не работаем наугад. Перед раскроем подбираем листы шпона, согласовываем живые образцы тонировок, выкрасы эмалей и стыковочные швы."
    }
  ];

  return (
    <section id="trust" className="section-rule py-[var(--section-space)] bg-graphite/20 relative">
      <div className="page-grid">
        <div className="grid grid-cols-12 gap-y-6">
          <SectionReveal className="col-span-12 lg:col-span-6">
            <p className="section-kicker">почему нам доверяют</p>
            <h2 className="section-title max-w-[12ch] text-white">
              Культура точного исполнения.
            </h2>
          </SectionReveal>

          <SectionReveal className="col-span-12 lg:col-span-6 lg:self-end">
            <p className="section-copy max-w-xl text-[var(--color-muted)]">
              Работаем с архитектурными бюро и частными заказчиками по прозрачному регламенту: фиксируем смету, согласуем живые выкрасы и сдаем объект без переделок на монтаже.
            </p>
          </SectionReveal>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {trustPoints.map((point, index) => (
            <SectionReveal key={point.title} delay={index * 0.08} className="h-full">
              <SpotlightCard className="group h-full rounded-md border border-white/8 bg-[var(--color-graphite)] p-6 transition-colors duration-300 hover:border-brass/25">
                <div>
                  <div className="mb-6 flex items-center justify-between">
                    <div className="p-3 w-fit rounded bg-black/45 border border-white/8">
                      {point.icon}
                    </div>
                    <span className="text-xs font-medium tracking-[0.2em] text-brass/55">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-lg text-white font-medium tracking-tight group-hover:text-[var(--color-brass-bright)] transition-colors duration-300">
                    {point.title}
                  </h3>
                  <p className="mt-4 text-xs md:text-sm leading-6 text-white/58">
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
