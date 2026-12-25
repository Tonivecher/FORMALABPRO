import { heroImage, heroMetrics, studioContacts } from "../data/siteContent";
import { requestContactIntent } from "../hooks/useContactIntent";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import { LinkLadder } from "./LinkLadder";
import { MagneticButton } from "./MagneticButton";
import { ParallaxHeroMedia } from "./ParallaxHeroMedia";
import { SectionReveal } from "./SectionReveal";

export function HeroSection() {
  const { scrollTo } = useSmoothScroll();

  return (
    <section className="relative flex min-h-[min(100dvh,54rem)] items-end overflow-hidden pb-12 pt-28 sm:pb-10 md:pt-32">
      <ParallaxHeroMedia image={heroImage} />

      <div className="page-grid relative z-content grid grid-cols-12 gap-y-6 lg:gap-y-8">
        <div className="col-span-12 min-w-0 self-end lg:col-span-9">
          <SectionReveal immediate>
            <h1 className="max-w-[20ch] font-editorial text-[2.25rem] font-light leading-[0.96] tracking-editorial text-paper sm:text-[clamp(2.5rem,4.6vw,4.5rem)]">
              Столярная мастерская: архитектурная мебель на заказ в Москве
            </h1>
          </SectionReveal>

          <SectionReveal immediate>
            <p className="mt-5 max-w-[58ch] text-base leading-7 text-muted md:text-[1.08rem] md:leading-8">
              Проектируем рабочую документацию КД, собираем насухо в ЧПУ-цеху с допуском 0.5 мм и монтируем под ключ встроенные шкафы, кухни, панели из шпона, мебель HoReCa и витрины.
            </p>
          </SectionReveal>

          <SectionReveal immediate className="mt-7 flex flex-wrap items-center gap-3.5">
            <MagneticButton
              type="button"
              onClick={() => scrollTo("#contact", { offset: -72 })}
            >
              <LinkLadder text="Обсудить проект" />
            </MagneticButton>

            <button
              type="button"
              onClick={() => {
                scrollTo("#contact", { offset: -72 });
                window.setTimeout(() => {
                  requestContactIntent({ hasDrawings: true });
                }, 650);
              }}
              className="link-ladder-host inline-flex min-h-[3rem] items-center justify-center whitespace-nowrap rounded-md border border-white/25 bg-ink/75 px-5 py-3 text-[0.875rem] font-normal text-paper transition-colors duration-300 hover:border-brass/60 hover:text-brass-bright"
            >
              <LinkLadder text="Отправить чертежи на расчет" />
            </button>
          </SectionReveal>
        </div>

        <SectionReveal
          immediate
          className="col-span-12 self-end lg:col-span-3 lg:text-right"
        >
          <p className="text-xs leading-6 text-paper/72 num-tabular">
            {studioContacts.location}
          </p>
          <p className="text-xs text-brass-bright/90 num-tabular">
            {studioContacts.coordinatesDms}
          </p>
        </SectionReveal>

        <div className="col-span-12 section-rule mt-1 pt-5">
          <div className="grid gap-5 sm:grid-cols-3 sm:divide-x sm:divide-white/10">
            {heroMetrics.map((metric, idx) => (
              <SectionReveal
                key={metric.value}
                immediate
                className={idx > 0 ? "sm:pl-6" : ""}
              >
                <p className="text-sm font-semibold text-brass-bright">
                  {metric.value}
                </p>
                <p className="mt-1.5 max-w-[40ch] text-xs leading-5 text-paper/70 md:text-sm md:leading-6">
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
