import { ArrowLeft, ArrowUpRight, CheckCircle2, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { landingPages, type LandingPageData } from "../data/landingPages";
import { galleryItems, studioContacts } from "../data/siteContent";
import { getImageDimensions } from "../lib/imageDimensions";
import { requestContactIntent } from "../hooks/useContactIntent";
import { ContactSection } from "./ContactSection";
import { FloatingContactDock } from "./ContactActions";
import { GalleryModal } from "./GalleryModal";
import { PageShell } from "./PageShell";
import { SiteHeader } from "./SiteHeader";
import { SpotlightCard } from "./SpotlightCard";
import type { GalleryItem } from "../types/site";

export function LandingPageView({ page }: { page: LandingPageData }) {
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const shouldReduceMotion = useReducedMotion();

  const selectedGallery = (page.galleryIds ?? [])
    .map((id) => galleryItems.find((item) => item.id === id))
    .filter((item): item is GalleryItem => Boolean(item));

  const relatedPages = page.relatedSlugs
    .map((slug) => landingPages.find((p) => p.slug === slug))
    .filter((p): p is LandingPageData => Boolean(p));

  const scrollToBrief = () => {
    const el = document.getElementById("contact");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
      window.setTimeout(() => {
        requestContactIntent({
          projectType: page.projectTypePreset,
          hasDrawings: page.slug === "mebel-po-chertezham",
        });
      }, 450);
    }
  };

  return (
    <PageShell>
      <a href="#content" className="skip-link">
        Перейти к содержимому
      </a>

      <SiteHeader homePrefix="/" />

      <main id="content" tabIndex={-1} className="theme-v1 pt-28 md:pt-32">
        <section className="relative overflow-hidden pb-14 md:pb-20">
          <div className="page-grid">
            <nav
              aria-label="Хлебные крошки"
              className="mb-8 flex flex-wrap items-center gap-2 text-xs text-paper/58"
            >
              <a
                href="/"
                className="inline-flex min-h-[36px] items-center gap-1.5 transition-colors hover:text-brass-bright"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Главная</span>
              </a>
              <ChevronRight className="h-3.5 w-3.5 text-paper/35" aria-hidden="true" />
              <span className="text-muted">{page.navLabel}</span>
            </nav>

            <div className="grid grid-cols-12 items-center gap-y-10 lg:gap-x-12">
              <div className="col-span-12 lg:col-span-7">
                <h1 className="font-editorial text-[2.2rem] font-light leading-[0.98] tracking-editorial text-paper sm:text-[clamp(2.4rem,4.4vw,4.15rem)]">
                  {page.h1}
                </h1>

                <p className="mt-6 max-w-[60ch] text-base leading-7 text-muted md:text-lg md:leading-8">
                  {page.lead}
                </p>

                <blockquote className="atoll-surface mt-6 max-w-[62ch] rounded-lg border border-white/12 px-5 py-4 text-sm leading-7 text-paper/82">
                  {page.tldr}
                </blockquote>

                {page.kind === "service" ? (
                  <div className="mt-8 flex flex-wrap items-center gap-3.5">
                    <button
                      type="button"
                      onClick={scrollToBrief}
                      className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-full bg-brass px-6 py-3 text-sm font-semibold text-ink transition-[transform,background-color] duration-200 hover:bg-brass-bright active:scale-[0.98]"
                    >
                      Отправить чертежи
                    </button>
                    <a
                      href={studioContacts.emailHref ?? undefined}
                      className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-full border border-white/15 px-5 py-3 text-sm font-normal text-paper/88 transition-colors hover:border-brass/50 hover:text-brass-bright active:scale-[0.98]"
                    >
                      {studioContacts.email}
                    </a>
                  </div>
                ) : null}
              </div>

              <div className="col-span-12 lg:col-span-5">
                <div className="overflow-hidden rounded-md border border-white/10 bg-graphite">
                  <img
                    src={page.heroImage}
                    alt={page.heroImageAlt}
                    {...getImageDimensions(page.heroImage)}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="h-auto max-h-[26rem] w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {page.specRows && page.specRows.length > 0 ? (
          <section className="section-rule bg-graphite/25 py-16 md:py-22">
            <div className="page-grid">
              <div className="grid grid-cols-12 gap-y-8 lg:gap-x-10">
                <div className="col-span-12 lg:col-span-4">
                  <h2 className="section-title max-w-[14ch]">
                    Ключевые условия и сроки
                  </h2>
                </div>
                <div className="col-span-12 lg:col-span-8">
                  <div className="overflow-x-auto rounded-md border border-white/10 bg-graphite">
                    <table className="w-full border-collapse text-left text-sm">
                      <tbody className="divide-y divide-white/8">
                        {page.specRows.map((row) => (
                          <tr key={row.label}>
                            <th
                              scope="row"
                              className="w-[38%] px-5 py-4 align-top text-xs font-semibold text-brass"
                            >
                              {row.label}
                            </th>
                            <td className="px-5 py-4 leading-6 text-paper/80">
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {page.features && page.features.length > 0 ? (
          <section className="section-rule bg-ink py-16 md:py-24">
            <div className="page-grid">
              <h2 className="section-title max-w-[20ch]">
                Производство и инженерия узлов в одном контуре
              </h2>
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {page.features.map((feat) => (
                  <SpotlightCard
                    key={feat.title}
                    className="atoll-surface h-full rounded-lg border border-white/10 p-6"
                  >
                    <h3 className="font-display text-xl leading-snug text-paper">
                      {feat.title}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-paper/68">
                      {feat.description}
                    </p>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {page.sections && page.sections.length > 0 ? (
          <section className="section-rule bg-graphite/20 py-14 md:py-20">
            <div className="page-grid">
              <div className="max-w-4xl space-y-10">
                {page.sections.map((section) => (
                  <article
                    key={section.heading}
                    className="border-t border-white/10 pt-8 first:border-t-0 first:pt-0"
                  >
                    <h2 className="font-display text-2xl text-paper md:text-3xl">
                      {section.heading}
                    </h2>
                    <div className="mt-4 space-y-3 text-sm leading-7 text-paper/72 md:text-base">
                      {section.paragraphs.map((p) => (
                        <p key={p} className="max-w-[66ch]">
                          {p}
                        </p>
                      ))}
                    </div>
                    {section.bullets && section.bullets.length > 0 ? (
                      <ul className="mt-4 space-y-2.5 text-sm leading-6 text-paper/72">
                        {section.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-brass" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {selectedGallery.length > 0 ? (
          <section className="section-rule bg-graphite/25 py-16 md:py-24">
            <div className="page-grid">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="section-title max-w-[16ch]">
                  Кейсы по направлению
                </h2>
                <a
                  href="/#gallery"
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap text-sm font-semibold text-brass transition-colors hover:text-brass-bright"
                >
                  Все {galleryItems.length} проектов
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>

              <div className="mt-10 grid gap-6 md:grid-cols-2">
                {selectedGallery.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedItem(item);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${item.title}. Открыть спецификацию и фотографии кейса`}
                    className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-md border border-white/10 bg-graphite transition-colors hover:border-brass/40"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-ink/50">
                      <img
                        src={item.image}
                        alt={item.alt}
                        {...getImageDimensions(item.image)}
                        loading="lazy"
                        decoding="async"
                        className="editorial-photo h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className="font-display text-2xl text-paper transition-colors group-hover:text-brass-bright">
                        {item.title}
                      </h3>
                      <p className="mt-3 max-w-[54ch] text-sm leading-6 text-paper/68">
                        {item.description}
                      </p>
                      {item.materials ? (
                        <p className="mt-4 border-t border-white/8 pt-3 text-xs leading-5 text-paper/56">
                          Материалы: {item.materials}
                        </p>
                      ) : null}
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-brass-bright">
                        Открыть спецификацию
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {page.faq && page.faq.length > 0 ? (
          <section className="section-rule bg-ink py-16 md:py-24">
            <div className="page-grid grid grid-cols-12 gap-y-10 lg:gap-x-10">
              <div className="col-span-12 lg:col-span-4">
                <h2 className="section-title max-w-[14ch]">
                  Вопросы по направлению
                </h2>
              </div>
              <div className="col-span-12 space-y-3 lg:col-span-7 lg:col-start-6">
                {page.faq.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.question} className="border-b border-white/8 pb-3">
                      <button
                        type="button"
                        id={`landing-faq-btn-${idx}`}
                        aria-expanded={isOpen}
                        aria-controls={`landing-faq-answer-${idx}`}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="group flex min-h-[44px] w-full items-start justify-between gap-4 py-3 text-left"
                      >
                        <span className="font-display text-lg text-paper transition-colors group-hover:text-brass-bright md:text-xl">
                          {item.question}
                        </span>
                        <span className="mt-1 rounded border border-white/10 bg-graphite p-1.5 text-paper/60">
                          <Plus
                            className={`h-4 w-4 transition-transform duration-300 motion-reduce:transition-none ${
                              isOpen ? "rotate-45 text-brass-bright" : ""
                            }`}
                          />
                        </span>
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen ? (
                          <motion.div
                            id={`landing-faq-answer-${idx}`}
                            role="region"
                            aria-labelledby={`landing-faq-btn-${idx}`}
                            initial={shouldReduceMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
                            className="overflow-hidden"
                          >
                            <p className="max-w-[62ch] pb-3 text-sm leading-7 text-paper/70">
                              {item.answer}
                            </p>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {relatedPages.length > 0 ? (
          <section className="section-rule bg-graphite/20 py-14 md:py-16">
            <div className="page-grid">
              <h2 className="font-display text-2xl text-paper">
                Другие направления
              </h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {relatedPages.map((rel) => (
                  <a
                    key={rel.slug}
                    href={`/${rel.slug}/`}
                    className="group flex min-h-[88px] flex-col justify-between rounded-md border border-white/10 bg-graphite p-5 transition-colors hover:border-brass/40"
                  >
                    <span className="text-xs text-brass">{rel.kicker}</span>
                    <span className="mt-2 inline-flex items-center justify-between gap-2 font-display text-lg text-paper group-hover:text-brass-bright">
                      <span>{rel.navLabel}</span>
                      <ArrowUpRight className="h-4 w-4 flex-shrink-0 text-brass" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <ContactSection />
      </main>

      <FloatingContactDock />
      <GalleryModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </PageShell>
  );
}
