import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import { navItems, studioName } from "../data/siteContent";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import { BrandMark, FormalabWordmark } from "./FormalabWordmark";
import { LinkLadder } from "./LinkLadder";
import { MagneticButton } from "./MagneticButton";

export function SiteHeader({ homePrefix = "" }: { homePrefix?: string }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstMenuItemRef = useRef<HTMLAnchorElement>(null);
  const { scrollTo } = useSmoothScroll();
  const mobileMenuId = "site-header-mobile-menu";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (homePrefix || typeof IntersectionObserver === "undefined") {
      return;
    }

    const targets = navItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (targets.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-28% 0px -55% 0px", threshold: 0 },
    );

    for (const target of targets) {
      observer.observe(target);
    }

    return () => observer.disconnect();
  }, [homePrefix]);

  useBodyScrollLock(isMobileMenuOpen);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    firstMenuItemRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
        window.setTimeout(() => menuButtonRef.current?.focus(), 0);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const menu = mobileMenuRef.current;
      if (!menu) {
        return;
      }

      const focusableElements = Array.from(
        menu.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (element) =>
          !element.hasAttribute("disabled") && element.offsetParent !== null,
      );

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[95] transition-[padding,background-color] duration-500 ease-power4-out ${
          isScrolled && !isMobileMenuOpen ? "py-2 md:py-2.5" : "py-3.5 md:py-4"
        }`}
      >
        <div className="page-grid">
          <div
            className={`grid grid-cols-12 items-center gap-4 rounded-xl px-3.5 py-2.5 transition-[background-color,border-color,box-shadow] duration-500 ease-power4-out md:px-5 ${
              isScrolled || isMobileMenuOpen
                ? "border border-white/11 bg-ink/84 shadow-[inset_0_1px_0_rgba(243,238,229,0.09),0_18px_44px_rgba(0,0,0,0.6)] backdrop-blur-xl"
                : "border border-transparent bg-transparent"
            }`}
          >
            <a
              href={homePrefix || "#content"}
              onClick={(event) => {
                setIsMobileMenuOpen(false);
                if (!homePrefix) {
                  event.preventDefault();
                  scrollTo(0, { immediate: true });
                }
              }}
              className="group/brand col-span-8 z-50 flex min-h-[44px] min-w-0 items-center gap-3.5 text-left lg:col-span-4 xl:col-span-3"
              aria-label={`${studioName}: столярная мастерская. Вернуться к началу`}
            >
              <BrandMark />
              <span className="flex min-w-0 flex-col items-start">
                <span className="whitespace-nowrap text-[0.58rem] font-medium uppercase tracking-[0.28em] text-muted/80 transition-colors duration-300 group-hover/brand:text-[var(--color-brass-bright)]">
                  столярная мастерская
                </span>
                <FormalabWordmark className="mt-1.5" />
              </span>
            </a>

            <nav
              aria-label="Основная навигация"
              className="hidden items-center justify-center gap-4 lg:col-span-5 lg:flex xl:col-span-6 xl:gap-7"
            >
              {navItems.map((item) => {
                const href = `${homePrefix}#${item.id}`;
                const isCurrent = !homePrefix && activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={href}
                    onClick={(event) => {
                      if (!homePrefix) {
                        event.preventDefault();
                        scrollTo(`#${item.id}`, { offset: -84 });
                      }
                    }}
                    className={`group/nav relative inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 text-[0.71rem] font-medium uppercase tracking-[0.21em] transition-colors duration-300 ${
                      isCurrent
                        ? "text-[var(--color-brass-bright)]"
                        : "text-white/66 hover:text-white"
                    }`}
                  >
                    <LinkLadder text={item.label} />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-1.5 bottom-2 h-px origin-left bg-[var(--color-brass)] transition-transform duration-500 ease-power4-out ${
                        isCurrent
                          ? "scale-x-100"
                          : "scale-x-0 group-hover/nav:scale-x-100"
                      }`}
                    />
                  </a>
                );
              })}
            </nav>

            <div className="col-span-4 z-50 flex justify-end lg:col-span-3">
              <div className="hidden lg:flex">
                <MagneticButton
                  type="button"
                  onClick={() => {
                    if (homePrefix) {
                      window.location.assign(`${homePrefix}#contact`);
                      return;
                    }
                    scrollTo("#contact", { offset: -72 });
                  }}
                  className="min-h-[2.85rem] whitespace-nowrap px-5 xl:px-6"
                >
                  <LinkLadder text="Обсудить" />
                  <ArrowUpRight
                    className="h-4 w-4 text-[var(--color-walnut)]"
                    strokeWidth={1.8}
                  />
                </MagneticButton>
              </div>

              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-[transform,border-color,color] duration-300 hover:border-brass/50 active:scale-95 lg:hidden"
                aria-label={isMobileMenuOpen ? "Закрыть меню" : "Открыть меню"}
                aria-controls={mobileMenuId}
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? (
                  <X className="h-5 w-5" strokeWidth={1.6} />
                ) : (
                  <Menu className="h-5 w-5" strokeWidth={1.6} />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            ref={mobileMenuRef}
            id={mobileMenuId}
            role="dialog"
            aria-modal="true"
            aria-label="Навигация по разделам"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="fixed inset-0 z-[90] flex flex-col justify-between bg-ink/98 p-6 pb-8 pt-28 backdrop-blur-2xl lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4 text-[10px] uppercase tracking-[0.22em] text-white/45 num-tabular">
              <span>55°42&apos;N 37°52&apos;E · Москва</span>
              <span className="text-[var(--color-brass)]">
                ул. Златоустовская, 15А
              </span>
            </div>

            <nav
              aria-label="Мобильная навигация"
              className="my-auto flex flex-col gap-3.5"
            >
              {navItems.map((item, index) => (
                <a
                  ref={index === 0 ? firstMenuItemRef : undefined}
                  key={item.id}
                  href={`${homePrefix}#${item.id}`}
                  onClick={(event) => {
                    setIsMobileMenuOpen(false);
                    if (!homePrefix) {
                      event.preventDefault();
                      scrollTo(`#${item.id}`, { offset: -80 });
                    }
                  }}
                  className="flex items-baseline justify-between border-b border-white/8 pb-3.5 text-left font-editorial text-[2.15rem] font-light leading-none tracking-editorial text-white/86 transition-colors duration-300 hover:text-[var(--color-brass-bright)] active:text-[var(--color-brass)]"
                >
                  <span>{item.label}</span>
                  <span className="font-sans text-[11px] font-medium tracking-[0.24em] text-brass/80 num-tabular">
                    0{index + 1}
                  </span>
                </a>
              ))}
            </nav>

            <div className="space-y-5 border-t border-white/10 pt-5">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--color-brass)]">
                  АРХИТЕКТУРНОЕ СТОЛЯРНОЕ ПРОИЗВОДСТВО
                </span>
                <span className="text-xs leading-relaxed text-[var(--color-muted)]">
                  Проектирование КД, ЧПУ-цех и чистый монтаж в одном контуре.
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  if (homePrefix) {
                    window.location.assign(`${homePrefix}#contact`);
                    return;
                  }
                  scrollTo("#contact", { offset: -72 });
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-brass)] px-6 py-4 text-xs font-bold uppercase tracking-[0.22em] text-[var(--color-black)] transition-[transform,background-color] duration-200 hover:bg-[var(--color-brass-bright)] active:scale-[0.97]"
              >
                Обсудить проект
                <ArrowUpRight
                  className="h-4 w-4 text-[var(--color-black)]"
                  strokeWidth={2}
                />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
