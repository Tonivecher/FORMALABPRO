import { ArrowDownRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import { heroImage, heroMetrics } from "../data/siteContent";
import { requestContactIntent } from "../hooks/useContactIntent";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import { AtollScrambleText } from "./AtollScrambleText";
import { LinkLadder } from "./LinkLadder";
import { MagneticButton } from "./MagneticButton";
import { ParallaxHeroMedia } from "./ParallaxHeroMedia";
import { SectionReveal } from "./SectionReveal";

const WORKSHOP_TELEMETRY = [
  "ЧПУ-допуск ±0.5 мм · Сухая сборка",
  "Запил узлов под 45° · Без крепежа",
  "Шпон из одного кноля · КД в DWG",
  "Сталь, латунь, камень и Optiwhite",
] as const;

export function HeroSection() {
  const { scrollTo } = useSmoothScroll();
  const shouldReduceMotion = useReducedMotion();

  const proofLines = [
    "Москва и проекты по России",
    "Работаем с архитекторами и дизайнерами напрямую",
    "Шпон, массив, металл, камень, композитные материалы",
    "Проектирование, производство и монтаж в одном контуре",
  ];

  return (
    <section className="relative flex min-h-[100dvh] items-end overflow-hidden pb-20 pt-24 sm:pb-10 md:pt-28">
      <ParallaxHeroMedia image={heroImage} />

      {/* Atoll Digital Architectural Horizon & Scramble Telemetry Bar */}
      <div className="pointer-events-none absolute left-0 right-0 top-[5.75rem] z-20 hidden lg:block">
        <div className="page-grid flex items-center justify-between text-[0.64rem] font-medium uppercase tracking-[0.28em] text-white/54 num-tabular">
          <span className="inline-flex items-center gap-2.5">
            <span className="text-[var(--color-brass)]">+</span>
            <span>55°42&apos;N 37°52&apos;E · Москва, ул. Златоустовская, 15А</span>
          </span>
          <AtollScrambleText
            phrases={WORKSHOP_TELEMETRY}
            className="text-[var(--color-brass-bright)]/88"
          />
        </div>
        <div className="page-grid mt-3">
          <motion.div
            initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
            style={{ originX: 0 }}
            className="h-px w-full bg-[linear-gradient(90deg,rgba(197,164,109,0.55)_0%,rgba(243,238,229,0.14)_35%,rgba(243,238,229,0.08)_100%)]"
          />
        </div>
      </div>

      <div className="page-grid relative z-10 grid grid-cols-12 gap-y-6 pt-6 md:gap-y-8 lg:pt-12">
        <div className="col-span-12 min-w-0 self-end lg:col-span-8">
          <SectionReveal immediate>
            <p className="section-kicker text-[var(--color-muted)]">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rotate-45 border border-[var(--color-brass)] bg-brass/40"
              />
              <span>столярная мастерская · Москва</span>
            </p>
          </SectionReveal>

          <SectionReveal immediate>
            <h1 className="mt-4 max-w-full font-editorial text-[2.25rem] font-light leading-[0.95] tracking-editorial text-[var(--color-white)] sm:max-w-[21ch] sm:text-[clamp(2.45rem,4.75vw,4.65rem)]">
              Столярная мастерская: архитектурная мебель на заказ в Москве
            </h1>
          </SectionReveal>

          <SectionReveal immediate>
            <p className="mt-5 max-w-[36ch] text-base leading-7 text-[var(--color-muted)] sm:max-w-2xl md:text-[1.08rem] md:leading-8">
              <span className="sm:hidden">
                Изготовление встроенной мебели, кухонь, панелей из шпона и HoReCa по чертежам и дизайн-проектам: от КД до чистового монтажа.
              </span>
              <span className="hidden sm:inline">
                Изготовление мебели на заказ по чертежам и дизайн-проектам: встроенные шкафы, гардеробные, кухни с островом, шпонированные стеновые панели, мебель для ресторанов и стойки ресепшн. ЧПУ-допуск 0.5 мм, сухая контрольная сборка и монтаж в одном контуре.
              </span>
            </p>
          </SectionReveal>

          <SectionReveal immediate className="mt-6 hidden sm:block">
            <ul className="grid max-w-3xl gap-2.5 border-l border-brass/40 py-0.5 pl-4 sm:grid-cols-2">
              {proofLines.map((line, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 text-xs text-white/72 md:text-sm"
                >
                  <span className="mt-1.5 h-1 w-1 rotate-45 bg-[var(--color-brass)] flex-shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </SectionReveal>

          <SectionReveal immediate className="mt-7 flex flex-wrap items-center gap-4">
            <MagneticButton
              type="button"
              onClick={() => scrollTo("#contact", { offset: -72 })}
              className="whitespace-nowrap"
            >
              <LinkLadder text="Обсудить проект" />
              <ArrowUpRight
                className="h-4 w-4 text-[var(--color-walnut)]"
                strokeWidth={2}
              />
            </MagneticButton>

            <button
              type="button"
              onClick={() => {
                scrollTo("#contact", { offset: -72 });
                setTimeout(() => {
                  requestContactIntent({ hasDrawings: true });
                }, 800);
              }}
              className="link-ladder-host section-link hidden min-h-[3.25rem] rounded-full border border-white/16 bg-ink/45 px-5 py-3 backdrop-blur-md hover:border-brass/50 hover:bg-white/[0.04] sm:inline-flex"
            >
              <LinkLadder text="Отправить чертежи на оценку" />
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={() => scrollTo("#gallery", { offset: -48 })}
              className="link-ladder-host section-link group min-h-[2.75rem] w-full justify-start py-2 hover:text-white sm:w-auto"
            >
              <LinkLadder text="Смотреть объекты" />
              <ArrowDownRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:translate-y-1"
                strokeWidth={1.6}
              />
            </button>
          </SectionReveal>
        </div>

        <SectionReveal
          immediate
          className="col-span-12 hidden self-end lg:col-span-4 lg:col-start-9 lg:block lg:pl-6"
        >
          <div className="atoll-surface rounded-lg border border-white/12 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/8 pb-3">
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.22em] text-[var(--color-brass-bright)]">
                <ShieldCheck className="h-4 w-4 text-[var(--color-brass)]" />
                <span>гарантия уровня</span>
              </p>
              <span className="text-[11px] font-editorial italic text-brass/80 num-tabular">
                ±0.5 мм
              </span>
            </div>
            <p className="mt-3.5 text-xs leading-6 text-muted/88">
              Выверяем геометрию плоскостей, подбираем шпон из одной пачки и контролируем каждый узел примыкания от чертежа КД до монтажа.
            </p>
          </div>
        </SectionReveal>

        <div className="col-span-12 section-rule mt-2 pt-5 md:pt-6">
          <div className="grid gap-6 md:grid-cols-3 md:divide-x md:divide-white/10">
            {heroMetrics.map((metric, idx) => (
              <SectionReveal
                key={metric.value}
                immediate
                className={idx > 0 ? "md:pl-7" : ""}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-editorial text-sm italic text-brass/75 num-tabular">
                    0{idx + 1}
                  </span>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--color-brass-bright)]">
                    {metric.value}
                  </p>
                </div>
                <p className="mt-2.5 hidden max-w-sm text-xs leading-6 text-white/62 md:block md:text-sm">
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
