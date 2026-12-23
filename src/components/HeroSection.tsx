import { ArrowDownRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import { heroImage, heroMetrics } from "../data/siteContent";
import { requestContactIntent } from "../hooks/useContactIntent";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import { MagneticButton } from "./MagneticButton";
import { ParallaxHeroMedia } from "./ParallaxHeroMedia";
import { SectionReveal } from "./SectionReveal";

export function HeroSection() {
  const { scrollTo } = useSmoothScroll();
  const shouldReduceMotion = useReducedMotion();

  const proofLines = [
    "Москва и проекты по России",
    "Работаем с архитекторами и дизайнерами напрямую",
    "Шпон, массив, металл, камень, композитные материалы",
    "Проектирование, производство и монтаж в одном контуре"
  ];

  return (
    <section className="relative flex min-h-[100dvh] items-end overflow-hidden pb-24 pt-24 sm:pb-8 md:pt-28">
      <ParallaxHeroMedia image={heroImage} />

      <div className="absolute top-24 left-0 right-0 z-20 pointer-events-none hidden lg:block">
        <div className="page-grid flex justify-between text-[0.62rem] uppercase tracking-[0.34em] text-white/48">
          <motion.span
            initial={shouldReduceMotion ? {} : { opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.8 }}
          >
            55°42'N 37°52'E · Москва, Златоустовская, 15А
          </motion.span>
          <motion.span
            initial={shouldReduceMotion ? {} : { opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.8 }}
          >
            FORMALAB PRO · Столярное производство
          </motion.span>
        </div>
        <motion.div
          className="page-grid mt-3"
          initial={shouldReduceMotion ? {} : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.4, ease: "easeInOut", delay: 0.4 }}
          style={{ originX: 0 }}
        >
          <div className="h-px w-full bg-white/10" />
        </motion.div>
      </div>

      <div className="page-grid relative z-10 grid grid-cols-12 gap-y-6 md:gap-y-8 pt-6 lg:pt-10">
        <div className="col-span-12 min-w-0 self-end lg:col-span-8">
          <SectionReveal delay={0.4}>
            <p className="section-kicker flex items-center gap-3 text-[var(--color-muted)]">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rotate-45 border border-[var(--color-brass)] bg-brass/35"
              />
              производственная инженерия
            </p>
          </SectionReveal>

          <SectionReveal delay={0.5}>
            <h1 className="mt-4 max-w-full font-display text-[2rem] leading-[0.98] tracking-display text-white sm:max-w-[21ch] sm:text-[clamp(2.1rem,4.4vw,4.15rem)] sm:leading-[0.96]">
              Премиальная мебель и интерьерные изделия по проектам архитекторов
            </h1>
          </SectionReveal>

          <SectionReveal delay={0.6}>
            <p className="mt-5 max-w-[34ch] text-base leading-7 text-[var(--color-muted)] sm:max-w-2xl md:text-lg md:leading-8">
              <span className="sm:hidden">
                Производим встроенные системы, кухни и сложные столярные изделия по проектам архитекторов: от чертежей КД до чистового монтажа.
              </span>
              <span className="hidden sm:inline">
                Производим встроенные системы, кухни, гардеробные, стеновые панели, стойки, витрины и сложные столярные изделия: от рабочих чертежей КД до сборки на объекте.
              </span>
            </p>
          </SectionReveal>

          <SectionReveal delay={0.7} className="mt-6 hidden sm:block">
            <ul className="grid gap-2.5 sm:grid-cols-2 max-w-3xl border-l border-brass/35 pl-4 py-0.5">
              {proofLines.map((line, index) => (
                <li key={index} className="flex items-start gap-2 text-xs md:text-sm text-white/68">
                  <span className="text-[var(--color-brass)] mt-0.5">•</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </SectionReveal>

          <SectionReveal delay={0.8} className="mt-7 flex flex-wrap items-center gap-4">
            <MagneticButton
              type="button"
              onClick={() => scrollTo("#contact", { offset: -72 })}
              className="whitespace-nowrap"
            >
              Обсудить проект
              <ArrowUpRight className="h-4 w-4 text-[var(--color-walnut)]" strokeWidth={2} />
            </MagneticButton>

            <button
              type="button"
              onClick={() => {
                scrollTo("#contact", { offset: -72 });
                setTimeout(() => {
                  requestContactIntent({ hasDrawings: true });
                }, 800);
              }}
              className="section-link min-h-[3.25rem] border border-white/15 hover:border-brass/45 px-5 py-3 rounded-full hover:bg-white/[0.03] hidden sm:inline-flex"
            >
              Отправить чертежи на оценку
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={() => scrollTo("#gallery", { offset: -48 })}
              className="section-link group min-h-[2.75rem] w-full justify-start py-2 hover:text-white sm:w-auto"
            >
              Смотреть объекты
              <ArrowDownRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:translate-y-1" strokeWidth={1.6} />
            </button>
          </SectionReveal>
        </div>

        <SectionReveal
          className="col-span-12 self-end lg:col-span-4 lg:col-start-9 lg:pl-6 hidden lg:block"
          delay={0.7}
          y={20}
        >
          <div className="rounded-md border border-white/10 bg-graphite/92 p-5 backdrop-blur-md">
            <p className="text-xs uppercase tracking-[0.22em] text-[var(--color-brass-bright)] font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--color-brass)]" />
              гарантия уровня
            </p>
            <p className="mt-3 text-xs leading-6 text-muted/85">
              Выверяем геометрию плоскостей, подбираем шпон из одной пачки и контролируем каждый узел примыкания от чертежа КД до монтажа.
            </p>
          </div>
        </SectionReveal>

        <div className="col-span-12 section-rule pt-5 md:pt-6 mt-2">
          <div className="grid gap-6 md:grid-cols-3">
            {heroMetrics.map((metric, index) => (
              <SectionReveal key={metric.value} delay={0.8 + 0.1 * index} y={15}>
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--color-brass)] font-semibold">
                  {metric.value}
                </p>
                <p className="mt-3 max-w-sm text-xs md:text-sm leading-6 text-white/60 hidden md:block">
                  {metric.label}
                </p>
              </SectionReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
