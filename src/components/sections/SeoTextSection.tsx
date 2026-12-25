import { ArrowUpRight } from "lucide-react";
import { landingPages } from "../../data/landingPages";
import { studioContacts } from "../../data/siteContent";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";

const serviceDirections = landingPages.filter(
  (page) => page.kind === "service" && page.tableMeta,
);

export function SeoTextSection() {
  return (
    <section
      id="seo-text"
      className="section-rule relative overflow-hidden bg-ink py-16 md:py-24"
    >
      <div className="page-grid">
        <div className="mx-auto max-w-5xl">
          <EditorialHeading
            as="h2"
            lines={[
              "Изготовление мебели на заказ",
              "и столярная мастерская в Москве",
            ]}
            className="section-title max-w-[26ch]"
          />

          <SectionReveal
            delay={0.05}
            className="mt-8 space-y-5 text-sm leading-7 text-paper/70 md:text-base md:leading-8"
          >
            <p className="max-w-[66ch]">
              Столярная мастерская FORMALAB PRO выполняет изготовление мебели на заказ по индивидуальным размерам для частных интерьеров, ресторанов, отелей, бутиков и офисов. Цех расположен по адресу {studioContacts.location} и оснащен станками с ЧПУ, камерами покраски и стапелями для сухой контрольной сборки с допуском до 0.5 мм.
            </p>

            <p className="max-w-[66ch]">
              Для архитекторов и дизайнеров мы работаем как производственный партнер: принимаем чертежи в PDF и DWG, выпускаем рабочую конструкторскую документацию (КД) и сводим в одном узле шпон, массив, сварной металл, латунь, камень и стекло. Срок расчета поэлементной сметы составляет 2–3 рабочих дня после получения ведомости и планов.
            </p>
          </SectionReveal>

          {/* Mobile responsive stacked cards (< md) */}
          <SectionReveal delay={0.08} className="mt-10 grid gap-4 md:hidden">
            {serviceDirections.map((page) => {
              const row = page.tableMeta!;
              return (
                <article
                  key={page.slug}
                  className="atoll-surface rounded-lg border border-white/12 p-5"
                >
                  <a
                    href={`/${page.slug}/`}
                    className="inline-flex items-center gap-2 font-display text-xl text-paper transition-colors hover:text-brass-bright"
                  >
                    <span>{row.name}</span>
                    <ArrowUpRight className="h-4 w-4 flex-shrink-0 text-brass" />
                  </a>
                  <dl className="mt-4 space-y-2.5 border-t border-white/8 pt-4 text-xs leading-5">
                    <div>
                      <dt className="font-semibold text-brass">Материалы</dt>
                      <dd className="mt-0.5 text-paper/72">{row.materials}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-brass">Что нужно на старт</dt>
                      <dd className="mt-0.5 text-paper/72">{row.tz}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-3 pt-1">
                      <div>
                        <dt className="font-semibold text-brass">Срок</dt>
                        <dd className="mt-0.5 text-paper/82 num-tabular">{row.term}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-brass">География</dt>
                        <dd className="mt-0.5 text-paper/72">{row.geo}</dd>
                      </div>
                    </div>
                  </dl>
                </article>
              );
            })}
          </SectionReveal>

          {/* Desktop structured specification table (md+) */}
          <SectionReveal
            delay={0.08}
            className="atoll-surface mt-10 hidden overflow-x-auto rounded-lg border border-white/12 md:block"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Сводная таблица направлений столярной мастерской FORMALAB PRO: материалы, исходные данные, сроки и география
              </caption>
              <thead>
                <tr className="border-b border-white/10 text-xs text-brass">
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Направление
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Материалы
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Что нужно на старт
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Срок
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    География
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-paper/72">
                {serviceDirections.map((page) => {
                  const row = page.tableMeta!;
                  return (
                    <tr
                      key={page.slug}
                      className="transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-4 font-semibold text-paper">
                        <a
                          href={`/${page.slug}/`}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-brass-bright"
                        >
                          <span>{row.name}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0 text-brass" />
                        </a>
                      </td>
                      <td className="px-4 py-4 text-paper/68">{row.materials}</td>
                      <td className="px-4 py-4 text-paper/68">{row.tz}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-paper/82 num-tabular">
                        {row.term}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-paper/68">
                        {row.geo}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </SectionReveal>

          <SectionReveal
            delay={0.12}
            className="mt-6 max-w-[66ch] text-xs leading-6 text-paper/58 md:text-sm"
          >
            <p>
              Бюджет каждого изделия рассчитывается индивидуально по чертежам КД: в смете раздельно указаны материалы, цеховые работы, покраска и монтаж штатной бригадой. Для ориентира по срокам и составу работ откройте профильное направление выше или отправьте ведомость на{" "}
              <a
                href={studioContacts.emailHref ?? `mailto:${studioContacts.email}`}
                className="text-brass-bright underline decoration-brass/40 underline-offset-4 hover:decoration-brass-bright"
              >
                {studioContacts.email}
              </a>
              .
            </p>
          </SectionReveal>
        </div>
      </div>
    </section>
  );
}
