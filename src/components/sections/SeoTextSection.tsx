import { SectionReveal } from "../SectionReveal";

export function SeoTextSection() {
  return (
    <section id="seo-text" className="section-rule py-16 md:py-24 bg-[var(--color-black)] relative overflow-hidden">
      <div className="page-grid">
        <div className="max-w-4xl mx-auto border-l border-white/10 pl-6 md:pl-10">
          <SectionReveal>
            <p className="text-[0.62rem] uppercase tracking-[0.34em] text-[var(--color-brass)] font-semibold">
              промышленный контекст
            </p>
            <h2 className="mt-4 font-display text-2xl md:text-3xl lg:text-4xl tracking-tight text-white leading-snug">
              Мебель на заказ для архитектурных интерьеров в Москве
            </h2>
          </SectionReveal>

          <SectionReveal delay={0.08} className="mt-8 space-y-6 text-sm md:text-base leading-8 text-white/50">
            <p>
              Производственная лаборатория FORMALAB PRO берет на себя полное{" "}
              <strong className="text-white/80 font-medium">изготовление мебели на заказ</strong>{" "}
              для частных квартир, загородных резиденций и коммерческих интерьеров. Мы проектируем изделия как часть архитектуры помещения: рассчитываем привязку к проемам, световые линии, весовые нагрузки и порядок сборки. Собственное{" "}
              <strong className="text-white/80 font-medium">столярное производство в Москве</strong>{" "}
              на улице Златоустовской оснащено обрабатывающими центрами с ЧПУ и покрасочными камерами, поэтому мы держим допуск до 0.5 мм на сложных узлах.
            </p>
            
            <p>
              В работе с архитектурными бюро и дизайнерами интерьера наш конструкторский отдел выпускает рабочие чертежи КД, сводит стыки разнородных материалов и реализует{" "}
              <strong className="text-white/80 font-medium">мебель по чертежам дизайнера</strong>{" "}
              в точном соответствии с авторским замыслом. Мы выпускаем{" "}
              <strong className="text-white/80 font-medium">встроенную мебель на заказ</strong> (скрытые системы хранения, радиусные перегородки, порталы), кухни с каменными и стальными островами, а также{" "}
              <strong className="text-white/80 font-medium">стеновые панели на заказ</strong> с подбором шпона из одной пачки (кноля) или финишем в матовой эмали.
            </p>
            
            <p>
              Отдельное направление цеха покрывает комплектацию коммерческих объектов. Мы проектируем и собираем{" "}
              <strong className="text-white/80 font-medium">мебель для HoReCa</strong> (посадочные booth-кабины, столы из массива, барные станции с металлическим каркасом и камнем) и поставляем износостойкую{" "}
              <strong className="text-white/80 font-medium">мебель для ресторанов на заказ</strong> под плотный ежедневный поток гостей. Для ритейла, клиник и офисов изготавливаем стойки ресепшн, витринные острова из стекла Optiwhite и торговое оборудование с доставкой и монтажом в Москве и регионах России.
            </p>
          </SectionReveal>

          <SectionReveal delay={0.16} className="mt-10 pt-8 border-t border-white/5">
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-[10px] font-mono uppercase tracking-[0.2em] text-white/30">
              <span>#архитектурная_мебель</span>
              <span>#премиальная_мебель_на_заказ</span>
              <span>#мебель_по_индивидуальным_размерам</span>
              <span>#корпусная_мебель_на_заказ</span>
              <span>#ресепшн_на_заказ</span>
              <span>#витрины_на_заказ</span>
            </div>
          </SectionReveal>
        </div>
      </div>
    </section>
  );
}
