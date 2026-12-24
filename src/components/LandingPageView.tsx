import { ArrowLeft, ArrowUpRight, CheckCircle2, ChevronRight } from "lucide-react";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";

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
        {/* Hero */}
        <section className="relative overflow-hidden pb-14 md:pb-20">
          <div className="page-grid">
            <nav aria-label="Хлебные крошки" className="mb-8 flex flex-wrap items-center gap-2 text-xs text-white/50">
              <a href="/" className="inline-flex min-h-[36px] items-center gap-1.5 transition-colors hover:text-[var(--color-brass-bright)]">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Главная</span>
              </a>
              <ChevronRight className="h-3.5 w-3.5 text-white/30" aria-hidden="true" />
              <span className="text-[var(--color-muted)]">{page.navLabel}</span>
            </nav>

            <div className="grid grid-cols-12 gap-y-10 lg:gap-x-12 items-start">
              <div className="col-span-12 lg:col-span-7">
                <p className="section-kicker flex items-center gap-3 text-[var(--color-muted)]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-1.5 w-1.5 rotate-45 border border-[var(--color-brass)] bg-brass/35"
                  />
                  {page.kicker}
                </p>

                <h1 className="mt-4 font-editorial text-[2.2rem] font-light leading-[0.98] tracking-editorial text-white sm:text-[clamp(2.4rem,4.4vw,4.15rem)]">
                  {page.h1}
                </h1>

                <p className="mt-6 max-w-2xl text-base leading-7 text-[var(--color-muted)] md:text-lg md:leading-8">
                  {page.lead}
                </p>

                <blockquote className="atoll-surface mt-6 max-w-2xl border-l-2 border-[var(--color-brass)] px-5 py-4 text-sm leading-7 text-white/80 rounded-r-lg">
                  {page.tldr}
                </blockquote>

                {page.kind === "service" ? (
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={scrollToBrief}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--color-brass)] px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#070706] transition-colors hover:bg-[var(--color-brass-bright)]"
                    >
                      Отправить чертежи на расчет
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                    </button>
                    <a
                      href={studioContacts.emailHref ?? undefined}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-xs font-semibold tracking-[0.06em] text-white/85 transition-colors hover:border-brass/50 hover:text-[var(--color-brass-bright)]"
                    >
                      {studioContacts.email}
                    </a>
                  </div>
                ) : null}
              </div>

              <div className="col-span-12 lg:col-span-5">
                <div className="overflow-hidden rounded-md border border-white/10 bg-[var(--color-graphite)]">
                  <img
                    src={page.heroImage}
                    alt={page.heroImageAlt}
                    {...getImageDimensions(page.heroImage)}
                    loading="eager"
                    decoding="async"
                    className="h-auto w-full max-h-[26rem] object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Specs table */}
        {page.specRows && page.specRows.length > 0 ? (
          <section className="section-rule py-14 md:py-20 bg-graphite/25">
            <div className="page-grid">
              <div className="grid grid-cols-12 gap-y-8 lg:gap-x-10">
                <div className="col-span-12 lg:col-span-4">
                  <p className="section-kicker">технические параметры</p>
                  <h2 className="mt-3 font-editorial text-2xl md:text-4xl font-light tracking-editorial text-white">
                    Ключевые условия и сроки
                  </h2>
                </div>
                <div className="col-span-12 lg:col-span-8">
                  <div className="overflow-x-auto rounded-md border border-white/10 bg-[var(--color-graphite)]">
                    <table className="w-full border-collapse text-left text-sm">
                      <tbody className="divide-y divide-white/8">
                        {page.specRows.map((row) => (
                          <tr key={row.label}>
                            <th scope="row" className="w-[38%] px-5 py-4 align-top text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-brass)]">
                              {row.label}
                            </th>
                            <td className="px-5 py-4 text-white/78 leading-6">{row.value}</td>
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

        {/* Service features */}
        {page.features && page.features.length > 0 ? (
          <section className="section-rule py-16 md:py-24 bg-[var(--color-black)]">
            <div className="page-grid">
              <p className="section-kicker">что входит в работу</p>
              <h2 className="mt-3 font-editorial text-2xl md:text-4xl font-light tracking-editorial text-white max-w-2xl">
                Производство и инженерия узлов в одном контуре
              </h2>
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {page.features.map((feat, idx) => (
                  <SpotlightCard
                    key={feat.title}
                    className="atoll-surface h-full rounded-lg border border-white/10 p-6"
                  >
                    <span className="text-xs font-semibold tracking-[0.2em] text-brass/70">
                      0{idx + 1}
                    </span>
                    <h3 className="mt-4 font-display text-xl text-white leading-tight">
                      {feat.title}
                    </h3>
                    <p className="mt-3 text-xs md:text-sm leading-6 text-white/62">
                      {feat.description}
                    </p>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* Legal sections */}
        {page.sections && page.sections.length > 0 ? (
          <section className="section-rule py-14 md:py-20 bg-graphite/20">
            <div className="page-grid">
              <div className="max-w-4xl space-y-10">
                {page.sections.map((section) => (
                  <article key={section.heading} className="border-t border-white/10 pt-8 first:border-t-0 first:pt-0">
                    <h2 className="font-display text-xl md:text-2xl text-white">
                      {section.heading}
                    </h2>
                    <div className="mt-4 space-y-3 text-sm md:text-base leading-7 text-white/70">
                      {section.paragraphs.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                    {section.bullets && section.bullets.length > 0 ? (
                      <ul className="mt-4 space-y-2.5 text-sm leading-6 text-white/70">
                        {section.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-[var(--color-brass)]" />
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

        {/* Related gallery cases */}
        {selectedGallery.length > 0 ? (
          <section className="section-rule py-16 md:py-24 bg-graphite/25">
            <div className="page-grid">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="section-kicker">выполненные проекты</p>
                  <h2 className="mt-3 font-display text-2xl md:text-4xl tracking-tight text-white">
                    Кейсы по направлению
                  </h2>
                </div>
                <a
                  href="/#gallery"
                  className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-brass)] hover:text-[var(--color-brass-bright)]"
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
                    className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-md border border-white/10 bg-[var(--color-graphite)] transition-colors hover:border-brass/40"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-black/50">
                      <img
                        src={item.image}
                        alt={item.alt}
                        {...getImageDimensions(item.image)}
                        loading="lazy"
                        decoding="async"
                        className="editorial-photo h-full w-full object-cover group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className="font-display text-xl md:text-2xl text-white group-hover:text-[var(--color-brass-bright)] transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-3 text-xs md:text-sm leading-6 text-white/62">
                        {item.description}
                      </p>
                      {item.materials ? (
                        <p className="mt-4 border-t border-white/8 pt-3 text-xs text-white/50">
                          Материалы: {item.materials}
                        </p>
                      ) : null}
                      <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--color-brass-bright)]">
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

        {/* FAQ */}
        {page.faq && page.faq.length > 0 ? (
          <section className="section-rule py-16 md:py-24 bg-[var(--color-black)]">
            <div className="page-grid grid grid-cols-12 gap-y-10 lg:gap-x-10">
              <div className="col-span-12 lg:col-span-4">
                <p className="section-kicker">частые вопросы</p>
                <h2 className="mt-3 font-display text-2xl md:text-3xl tracking-tight text-white">
                  Вопросы по направлению
                </h2>
              </div>
              <div className="col-span-12 lg:col-span-7 lg:col-start-6 space-y-3">
                {page.faq.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.question} className="border-b border-white/8 pb-3">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex min-h-[44px] w-full items-start justify-between gap-4 py-3 text-left group"
                      >
                        <span className="font-display text-lg text-white group-hover:text-[var(--color-brass)] transition-colors">
                          {item.question}
                        </span>
                        <span className="mt-1 rounded border border-white/10 bg-[var(--color-graphite)] p-1.5 text-white/60">
                          <Plus className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-45 text-[var(--color-brass-bright)]" : ""}`} />
                        </span>
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen ? (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden"
                          >
                            <p className="pb-3 text-sm leading-7 text-white/62">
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

        {/* Related directions */}
        {relatedPages.length > 0 ? (
          <section className="section-rule py-14 md:py-16 bg-graphite/20">
            <div className="page-grid">
              <p className="section-kicker">другие направления</p>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {relatedPages.map((rel) => (
                  <a
                    key={rel.slug}
                    href={`/${rel.slug}/`}
                    className="group flex min-h-[88px] flex-col justify-between rounded-md border border-white/10 bg-[var(--color-graphite)] p-5 transition-colors hover:border-brass/40"
                  >
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--color-brass)]">
                      {rel.kicker}
                    </span>
                    <span className="mt-2 inline-flex items-center justify-between gap-2 font-display text-lg text-white group-hover:text-[var(--color-brass-bright)]">
                      <span>{rel.navLabel}</span>
                      <ArrowUpRight className="h-4 w-4 flex-shrink-0 text-[var(--color-brass)]" />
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
