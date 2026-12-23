import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import { navItems, studioName } from "../data/siteContent";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import { MagneticButton } from "./MagneticButton";

function BrandMark({ className = "h-9 w-9 md:h-10 md:w-10" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex flex-shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#0c0c0a] transition-colors duration-300 group-hover/brand:border-brass/55 ${className}`}
    >
      <svg
        viewBox="0 0 256 256"
        fill="none"
        className="h-[76%] w-[76%]"
      >
        <path
          fill="var(--color-white)"
          d="M60 48H208L180 76H88L60 48Z"
          className="transition-transform duration-300 ease-editorial group-hover/brand:translate-x-[2px] group-hover/brand:translate-y-[2px]"
        />
        <path
          fill="var(--color-white)"
          d="M48 60L76 88V114H156L128 142H76V208H48V60Z"
        />
        <path
          d="M180 124L208 96V192L192 208H96L124 180H180V124Z"
          className="fill-[var(--color-brass)] transition-[transform,fill] duration-300 ease-editorial group-hover/brand:-translate-x-[4px] group-hover/brand:-translate-y-[4px] group-hover/brand:fill-[var(--color-brass-bright)]"
        />
      </svg>
    </span>
  );
}

export function SiteHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstMenuItemRef = useRef<HTMLButtonElement>(null);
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
      ).filter((element) => !element.hasAttribute("disabled") && element.offsetParent !== null);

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
        className={`fixed inset-x-0 top-0 z-[95] transition-colors duration-500 ${
          isScrolled || isMobileMenuOpen ? "bg-ink/85 backdrop-blur-xl border-b border-white/10" : "bg-transparent"
        }`}
      >
        <div className="page-grid grid grid-cols-12 items-center gap-4 py-4 md:py-5">
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              scrollTo(0, { immediate: true });
            }}
            className="group/brand col-span-8 z-50 flex min-w-0 items-center gap-3.5 text-left lg:col-span-3"
            aria-label={`${studioName} — столярное производство. Вернуться к началу страницы`}
          >
            <BrandMark />
            <span className="flex min-w-0 flex-col items-start">
              <span className="whitespace-nowrap text-[0.6rem] uppercase tracking-[0.3em] text-muted/75 transition-colors duration-300 group-hover/brand:text-[var(--color-brass-bright)]">
                столярное производство
              </span>
              <span className="mt-1 truncate font-display text-lg tracking-[-0.05em] text-[var(--color-white)] xl:text-2xl">
                {studioName}
              </span>
            </span>
          </button>

          <nav className="hidden items-center justify-center gap-6 lg:col-span-6 lg:flex xl:gap-8">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(`#${item.id}`, { offset: -80 })}
                className="relative whitespace-nowrap py-2 text-[0.72rem] uppercase tracking-[0.24em] text-white/62 transition-colors duration-300 ease-editorial hover:text-[var(--color-brass-bright)]"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="col-span-4 flex justify-end lg:col-span-3 z-50">
            <div className="hidden lg:flex">
              <MagneticButton
                type="button"
                onClick={() => scrollTo("#contact", { offset: -72 })}
                className="whitespace-nowrap px-5 xl:px-6"
              >
                Обсудить
                <ArrowUpRight className="h-4 w-4 text-[var(--color-walnut)]" strokeWidth={1.8} />
              </MagneticButton>
            </div>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.03] text-white lg:hidden hover:border-brass/45 transition-[transform,border-color,color] duration-300 active:scale-95"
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
            className="fixed inset-0 z-[90] bg-ink/98 backdrop-blur-2xl flex flex-col justify-between p-6 pt-28 pb-8 lg:hidden"
          >
            <div className="flex items-center justify-between text-[10px] tracking-[0.22em] text-white/40 uppercase border-b border-white/8 pb-4">
              <span>55°42&apos;N 37°52&apos;E · Москва</span>
              <span className="text-[var(--color-brass)]">ул. Златоустовская, 15А</span>
            </div>

            <nav className="flex flex-col gap-4 my-auto">
              {navItems.map((item, index) => (
                <motion.button
                  ref={index === 0 ? firstMenuItemRef : undefined}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.035, ease: "easeOut" }}
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    scrollTo(`#${item.id}`, { offset: -80 });
                  }}
                  className="text-left font-display text-3xl tracking-wide text-white/78 hover:text-[var(--color-brass-bright)] transition-colors duration-300 flex items-center justify-between border-b border-white/6 pb-3 active:text-[var(--color-brass)]"
                >
                  <span>{item.label}</span>
                  <span className="text-xs font-sans font-semibold tracking-[0.22em] text-brass/75">
                    0{index + 1}
                  </span>
                </motion.button>
              ))}
            </nav>

            <div className="space-y-6 pt-6 border-t border-white/8">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] tracking-[0.22em] text-[var(--color-brass)] uppercase font-bold">
                  АРХИТЕКТУРНОЕ СТОЛЯРНОЕ ПРОИЗВОДСТВО
                </span>
                <span className="text-xs text-[var(--color-muted)] leading-relaxed">
                  Проектирование КД, производство и чистый монтаж в одном контуре.
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  scrollTo("#contact", { offset: -72 });
                }}
                className="w-full flex items-center justify-center gap-2 bg-[var(--color-brass)] hover:bg-[var(--color-brass-bright)] text-[var(--color-black)] px-6 py-4 rounded-full font-bold text-xs uppercase tracking-[0.22em] active:scale-[0.97] transition-[transform,background-color] duration-200"
              >
                Обсудить проект
                <ArrowUpRight className="h-4 w-4 text-[var(--color-black)]" strokeWidth={2} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
