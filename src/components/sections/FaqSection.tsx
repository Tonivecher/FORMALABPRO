import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { faqItems } from "../../data/siteContent";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";

export function FaqSection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const toggleIndex = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <section
      id="faq"
      className="section-rule relative bg-[var(--color-black)] py-[var(--section-space)]"
    >
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        <div className="col-span-12 self-start lg:col-span-4 lg:sticky lg:top-32 lg:h-fit">
          <SectionReveal>
            <p className="section-kicker">
              <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                09 /
              </span>
              <span>частые вопросы</span>
            </p>
          </SectionReveal>
          <EditorialHeading
            as="h2"
            lines={["Ответы на", "ключевые вопросы."]}
            className="section-title max-w-[12ch]"
          />
          <SectionReveal>
            <p className="mt-6 max-w-sm text-sm leading-8 text-[var(--color-muted)] md:text-base">
              Отвечаем на частые вопросы о рабочих чертежах КД, выборе материалов, сроках производства и монтаже на объекте.
            </p>
          </SectionReveal>
        </div>

        <div className="col-span-12 space-y-2 lg:col-span-7 lg:col-start-6">
          {faqItems.map((item, index) => {
            const isOpen = activeIndex === index;

            return (
              <SectionReveal
                key={index}
                delay={index * 0.025}
                y={14}
                className="relative border-b border-white/8 pb-3 last:border-b-0 last:pb-0"
              >
                {/* Atoll Accordion Self-Drawing Accent Hairline */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-[-1px] h-px origin-left bg-[var(--color-brass)] transition-transform duration-700 ease-power4-out ${
                    isOpen ? "scale-x-100" : "scale-x-0"
                  }`}
                />

                <button
                  type="button"
                  id={`faq-btn-${index}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${index}`}
                  onClick={() => toggleIndex(index)}
                  className="group flex min-h-[48px] w-full items-start justify-between gap-4 py-4 text-left transition-colors duration-300"
                >
                  <div className="flex items-baseline gap-3.5 pr-3">
                    <span className="font-editorial text-sm italic text-brass/70 num-tabular">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="font-display text-lg text-white transition-colors duration-300 group-hover:text-[var(--color-brass-bright)] md:text-xl">
                      {item.question}
                    </span>
                  </div>

                  <span
                    className={`mt-1 flex-shrink-0 rounded border bg-[var(--color-graphite)] p-1.5 transition-colors duration-300 ${
                      isOpen
                        ? "border-brass/60 text-[var(--color-brass-bright)]"
                        : "border-white/10 text-white/55 group-hover:border-white/25 group-hover:text-white"
                    }`}
                  >
                    <Plus
                      className={`h-4 w-4 transform transition-transform duration-500 ease-power4-out ${
                        isOpen ? "rotate-45 text-[var(--color-brass-bright)]" : ""
                      }`}
                    />
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-answer-${index}`}
                      role="region"
                      aria-labelledby={`faq-btn-${index}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-2xl pb-4 pl-8 pt-1 text-xs leading-7 text-white/64 md:text-sm">
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </SectionReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
