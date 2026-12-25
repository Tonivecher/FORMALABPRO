import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { faqItems } from "../../data/siteContent";
import { EditorialHeading } from "../EditorialHeading";
import { SectionReveal } from "../SectionReveal";

export function FaqSection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const toggleIndex = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <section
      id="faq"
      className="section-rule relative bg-ink py-[var(--section-space)]"
    >
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        <div className="col-span-12 self-start lg:sticky lg:top-32 lg:col-span-4 lg:h-fit">
          <EditorialHeading
            as="h2"
            lines={["Ответы на", "ключевые вопросы."]}
            className="section-title max-w-[13ch]"
          />
          <SectionReveal>
            <p className="mt-6 max-w-[38ch] text-sm leading-7 text-muted md:text-base md:leading-8">
              Отвечаем на частые вопросы о рабочих чертежах КД, выборе материалов, сроках производства и монтаже на объекте.
            </p>
          </SectionReveal>
        </div>

        <div className="col-span-12 space-y-2 lg:col-span-7 lg:col-start-6">
          {faqItems.map((item, index) => {
            const isOpen = activeIndex === index;

            return (
              <SectionReveal
                key={item.question}
                delay={index * 0.025}
                y={14}
                className="relative border-b border-white/8 pb-3 last:border-b-0 last:pb-0"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-[-1px] h-px origin-left bg-brass transition-transform duration-700 ease-power4-out motion-reduce:transition-none ${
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
                  <span className="pr-3 font-display text-lg text-paper transition-colors duration-300 group-hover:text-brass-bright md:text-xl">
                    {item.question}
                  </span>

                  <span
                    className={`mt-1 flex-shrink-0 rounded border bg-graphite p-1.5 transition-colors duration-300 ${
                      isOpen
                        ? "border-brass/60 text-brass-bright"
                        : "border-white/10 text-paper/60 group-hover:border-white/25 group-hover:text-paper"
                    }`}
                  >
                    <Plus
                      className={`h-4 w-4 transform transition-transform duration-500 ease-power4-out motion-reduce:transition-none ${
                        isOpen ? "rotate-45 text-brass-bright" : ""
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
                      initial={shouldReduceMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-[62ch] pb-4 pt-1 text-sm leading-7 text-paper/70">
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
