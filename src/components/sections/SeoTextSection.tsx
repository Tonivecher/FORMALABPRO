import { ArrowUpRight } from "lucide-react";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";

const directionRows = [
  {
    name: "Мебель по чертежам и дизайн-проектам",
    href: "/mebel-po-chertezham/",
    materials: "Шпон, массив, сталь, латунь, камень, стекло Optiwhite",
    tz: "PDF / DWG / спецификация или обмерный план",
    term: "45–70 календарных дней",
    geo: "Москва, МО, РФ",
  },
  {
    name: "Шпонированные панели, рейки и скрытые двери",
    href: "/stenovye-paneli-shpon/",
    materials: "Натуральный шпон (из одной пачки), МДФ в эмали, массив",
    tz: "Развертки стен, привязки света и проемов",
    term: "45–65 календарных дней",
    geo: "Москва, МО",
  },
  {
    name: "Встроенные шкафы, гардеробные и кухни",
    href: "/vstroennye-shkafy-garderobnye/",
    materials: "Эмаль soft-touch, шпон, кварц, Blum, Hettich",
    tz: "Дизайн-проект, ниши и выводы инженерии",
    term: "45–70 календарных дней",
    geo: "Москва, МО",
  },
  {
    name: "Мебель для ресторанов, кофеен и HoReCa",
    href: "/mebel-dlya-restoranov-horeca/",
    materials: "Световой акрил, массив ясеня/дуба, фанера ФСФ, кварц, HPL",
    tz: "Брендбук, план посадки, схема барной техники",
    term: "45–70 календарных дней",
    geo: "Москва, СПб, Сочи, РФ",
  },
  {
    name: "Стойки ресепшн, витрины и бренд-корнеры",
    href: "/torgovoe-oborudovanie-resepshn/",
    materials: "Световой акрил, кварц, стекло Optiwhite (УФ-склейка), сталь",
    tz: "Брендбук, план ТЦ/БЦ, ТЗ по свету и холоду",
    term: "40–65 календарных дней",
    geo: "Москва, МО, РФ",
  },
];

export function SeoTextSection() {
  return (
    <section
      id="seo-text"
      className="section-rule relative overflow-hidden bg-[var(--color-black)] py-16 md:py-24"
    >
      <div className="page-grid">
        <div className="mx-auto max-w-5xl border-l border-brass/30 pl-6 md:pl-10">
          <SectionReveal>
            <p className="section-kicker text-[var(--color-brass)]">
              <span className="font-editorial italic num-tabular">08 /</span>
              <span>направления и спецификация</span>
            </p>
          </SectionReveal>

          <EditorialHeading
            as="h2"
            lines={[
              "Изготовление мебели на заказ",
              "и столярная мастерская в Москве",
            ]}
            className="mt-4 font-editorial text-2xl font-light leading-[1.02] tracking-editorial text-white md:text-4xl lg:text-[2.75rem]"
          />

          <SectionReveal
            delay={0.05}
            className="mt-8 max-w-4xl space-y-6 text-sm leading-8 text-white/62 md:text-base"
          >
            <p>
              Столярная мастерская FORMALAB PRO выполняет изготовление мебели на заказ по индивидуальным размерам для частных интерьеров, ресторанов, отелей, бутиков и офисов. Цех расположен в Москве на улице Златоустовской, 15А и оснащен станками с ЧПУ, камерами покраски и стапелями для сухой контрольной сборки с допуском до 0.5 мм.
            </p>

            <p>
              Для архитекторов и дизайнеров мы работаем как производственный партнер: принимаем чертежи в PDF и DWG, выпускаем рабочую конструкторскую документацию (КД) и сводим в одном узле шпон, массив, сварной металл, латунь, камень и стекло. Срок расчета поэлементной сметы составляет 2–3 рабочих дня после получения ведомости и планов.
            </p>
          </SectionReveal>

          <SectionReveal
            delay={0.08}
            className="atoll-surface mt-10 overflow-x-auto rounded-lg border border-white/12"
          >
            <table className="w-full min-w-[680px] border-collapse text-left text-xs md:text-sm">
              <caption className="sr-only">
                Сводная таблица направлений столярной мастерской FORMALAB PRO: материалы, исходные данные, сроки и география
              </caption>
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.18em] text-[var(--color-brass)]">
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
              <tbody className="divide-y divide-white/8 text-white/70">
                {directionRows.map((row) => (
                  <tr
                    key={row.href}
                    className="transition-colors hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-4 font-medium text-white">
                      <a
                        href={row.href}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-brass-bright)]"
                      >
                        <span>{row.name}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0 text-[var(--color-brass)]" />
                      </a>
                    </td>
                    <td className="px-4 py-4 text-white/62">{row.materials}</td>
                    <td className="px-4 py-4 text-white/62">{row.tz}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-white/78 num-tabular">
                      {row.term}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-white/62">
                      {row.geo}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SectionReveal>

          <SectionReveal
            delay={0.12}
            className="mt-6 max-w-4xl text-xs leading-6 text-white/50 md:text-sm"
          >
            <p>
              Бюджет каждого изделия рассчитывается индивидуально по чертежам КД: в смете раздельно указаны материалы, цеховые работы, покраска и монтаж штатной бригадой. Для ориентира по срокам и составу работ откройте профильное направление выше или отправьте ведомость на{" "}
              <a
                href="mailto:pavel@formalabpro.tech"
                className="text-[var(--color-brass-bright)] underline decoration-brass/40 underline-offset-4 hover:decoration-brass-bright"
              >
                pavel@formalabpro.tech
              </a>
              .
            </p>
          </SectionReveal>
        </div>
      </div>
    </section>
  );
}
