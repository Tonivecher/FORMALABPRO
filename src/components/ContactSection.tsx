import { ArrowUpRight } from "lucide-react";
import { useCallback, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { developerCredit, studioContacts } from "../data/siteContent";
import { useContactIntent, type ContactIntentDetail } from "../hooks/useContactIntent";
import { createEmailBriefHref } from "../lib/contactLinks";
import type { ContactFormValues } from "../types/site";
import { ContactChannelLinks, CopyContactButton } from "./ContactActions";
import { EditorialHeading } from "./EditorialHeading";
import { BrandMark, FormalabWordmark } from "./FormalabWordmark";
import { LinkLadder } from "./LinkLadder";
import { MagneticButton } from "./MagneticButton";
import { SectionReveal } from "./SectionReveal";

type ContactErrors = Partial<Record<keyof ContactFormValues, string>>;

const initialValues: ContactFormValues = {
  name: "",
  contact: "",
  projectType: "",
  scope: "",
  location: "",
  timeframe: "",
  hasDrawings: false,
  message: "",
};

export function ContactSection() {
  const [values, setValues] = useState<ContactFormValues>(initialValues);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const projectTypeRef = useRef<HTMLSelectElement>(null);
  const drawingsRef = useRef<HTMLInputElement>(null);

  const applyContactIntent = useCallback((intent: ContactIntentDetail) => {
    setValues((current) => ({
      ...current,
      ...intent,
    }));
    setIsSubmitted(false);

    window.setTimeout(() => {
      if (intent.hasDrawings) {
        drawingsRef.current?.focus();
        return;
      }

      if (intent.projectType) {
        projectTypeRef.current?.focus();
        return;
      }

      messageRef.current?.focus();
    }, 0);
  }, []);

  useContactIntent(applyContactIntent);

  const handleChange =
    (field: keyof ContactFormValues) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const nextValue =
        event.target.type === "checkbox"
          ? (event.target as HTMLInputElement).checked
          : event.target.value;

      setValues((current) => ({
        ...current,
        [field]: nextValue,
      }));

      setErrors((current) => ({
        ...current,
        [field]: undefined,
      }));
      setIsSubmitted(false);
    };

  const validate = () => {
    const nextErrors: ContactErrors = {};

    if (values.name.trim().length < 2) {
      nextErrors.name = "Укажите ваше имя.";
    }

    const contactValue = values.contact.trim();
    if (contactValue.length < 5 || !(/@/.test(contactValue) || /\d{5,}/.test(contactValue))) {
      nextErrors.contact = "Нужен email или телефон для обратной связи.";
    }

    if (values.projectType === "") {
      nextErrors.projectType = "Выберите тип объекта.";
    }

    if (values.scope.trim().length < 5) {
      nextErrors.scope = "Опишите кратко, что необходимо изготовить.";
    }

    return nextErrors;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors = validate();

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitted(true);
    window.location.assign(createEmailBriefHref(values));
  };

  return (
    <section id="contact" className="section-rule pt-[var(--section-space)] pb-[calc(var(--section-space)+3.5rem)] bg-[var(--color-black)]">
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        <div className="col-span-12 lg:col-span-5">
          <SectionReveal>
            <p className="section-kicker">
              <span className="font-editorial italic text-[var(--color-brass)] num-tabular">
                10 /
              </span>
              <span>оценка проекта</span>
            </p>
          </SectionReveal>
          <EditorialHeading
            as="h2"
            lines={["Давайте обсудим", "ваш проект."]}
            className="section-title max-w-[12ch]"
          />
          <SectionReveal>
            <p className="section-copy mt-8 max-w-xl text-[var(--color-muted)]">
              Заполните проектный бриф справа или свяжитесь напрямую с Павлом Нижегородевым. Для ТЗ, чертежей и смет предпочтительнее email; телефон и мессенджеры остаются для быстрых уточнений.
            </p>
          </SectionReveal>

          <div className="mt-12 space-y-8">
            <div className="border-t border-white/10 pt-5">
              <p className="section-kicker">Предпочтительная связь (Email)</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {studioContacts.emailHref ? (
                  <a
                    href={studioContacts.emailHref}
                    className="font-sans text-xl font-semibold tracking-normal text-white/92 hover:text-[var(--color-brass-bright)] transition-colors duration-300 md:text-2xl"
                  >
                    {studioContacts.email}
                  </a>
                ) : (
                  <span className="font-sans text-xl font-semibold tracking-normal text-white/92 md:text-2xl">
                    {studioContacts.email}
                  </span>
                )}
                <CopyContactButton
                  value={studioContacts.email}
                  label="email"
                />
              </div>
              <p className="mt-3 max-w-sm text-xs leading-5 text-white/46">
                Удобно для чертежей, ведомостей, смет и проектной переписки.
              </p>
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="section-kicker">Руководитель проекта</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {studioContacts.phoneHref ? (
                  <a
                    href={studioContacts.phoneHref}
                    className="font-display text-xl md:text-2xl tracking-[-0.04em] text-white/92 hover:text-[var(--color-brass-bright)] transition-colors duration-300"
                  >
                    {studioContacts.phone}
                  </a>
                ) : (
                  <span className="font-display text-xl md:text-2xl tracking-[-0.04em] text-white/92">
                    {studioContacts.phone}
                  </span>
                )}
                <CopyContactButton
                  value={studioContacts.phone}
                  label="телефон"
                />
              </div>
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="section-kicker">Локация производства</p>
              <p className="mt-4 text-sm md:text-base text-white/68 leading-6">
                {studioContacts.address}
              </p>
              <p className="mt-1 text-xs text-white/42">
                55°42&apos;N 37°52&apos;E · прием по предварительной записи
              </p>
            </div>

            <ContactChannelLinks />
          </div>
        </div>

        <SectionReveal className="col-span-12 lg:col-span-6 lg:col-start-7" delay={0.08}>
          <form
            noValidate
            onSubmit={handleSubmit}
            className="atoll-surface space-y-8 rounded-lg border border-white/10 p-6 md:p-8 relative"
          >
            <div className="flex items-center justify-between border-b border-white/8 pb-4 mb-6">
              <h3 className="font-display text-xl text-white">
                Проектный бриф на расчет
              </h3>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--color-brass)]">
                КД и смета
              </span>
            </div>

            <div className="space-y-6">
              <div>
                <label htmlFor="contact-name" className="section-kicker block mb-2">
                  Ваше имя *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  required
                  autoComplete="name"
                  aria-invalid={Boolean(errors.name)}
                  aria-errormessage={errors.name ? "contact-name-error" : undefined}
                  value={values.name}
                  onChange={handleChange("name")}
                  placeholder="Представьтесь, пожалуйста"
                  className={`w-full bg-transparent border-b py-2.5 text-white outline-none transition-colors duration-200 ${
                    errors.name
                      ? "border-[var(--color-alert)] focus:border-[var(--color-alert)]"
                      : "border-muted/55 focus:border-[var(--color-brass)]"
                  }`}
                />
                {errors.name ? (
                  <p id="contact-name-error" className="field-error">
                    {errors.name}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="contact-contact" className="section-kicker block mb-2">
                  Email или телефон *
                </label>
                <input
                  id="contact-contact"
                  type="text"
                  name="contact"
                  required
                  autoComplete="email"
                  aria-invalid={Boolean(errors.contact)}
                  aria-errormessage={errors.contact ? "contact-contact-error" : undefined}
                  value={values.contact}
                  onChange={handleChange("contact")}
                  placeholder="Для отправки расчетов и вопросов"
                  className={`w-full bg-transparent border-b py-2.5 text-white outline-none transition-colors duration-200 ${
                    errors.contact
                      ? "border-[var(--color-alert)] focus:border-[var(--color-alert)]"
                      : "border-muted/55 focus:border-[var(--color-brass)]"
                  }`}
                />
                {errors.contact ? (
                  <p id="contact-contact-error" className="field-error">
                    {errors.contact}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="projectType" className="section-kicker block mb-2">
                  Направление проекта *
                </label>
                <select
                  id="projectType"
                  ref={projectTypeRef}
                  name="projectType"
                  required
                  aria-invalid={Boolean(errors.projectType)}
                  aria-errormessage={errors.projectType ? "contact-project-type-error" : undefined}
                  value={values.projectType}
                  onChange={handleChange("projectType")}
                  className={`w-full bg-[var(--color-black)] border rounded px-3 py-3 text-sm text-white outline-none transition-colors duration-200 ${
                    errors.projectType
                      ? "border-[var(--color-alert)] focus:border-[var(--color-alert)]"
                      : "border-muted/55 focus:border-[var(--color-brass)]"
                  }`}
                >
                  <option value="">Выберите категорию объекта</option>
                  <option value="private">Частный интерьер (кухни, гардеробные, панели)</option>
                  <option value="horeca">Рестораны и HoReCa (модули посадки, барные стойки)</option>
                  <option value="retail">Retail и торговые зоны (острова, витрины)</option>
                  <option value="office">Офис / Коммерческий объект</option>
                  <option value="other">Другое / Сложные столярные изделия</option>
                </select>
                {errors.projectType ? (
                  <p id="contact-project-type-error" className="field-error">
                    {errors.projectType}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-location" className="section-kicker block mb-2">
                    Город / Объект
                  </label>
                  <input
                    id="contact-location"
                    type="text"
                    name="location"
                    autoComplete="address-level2"
                    value={values.location}
                    onChange={handleChange("location")}
                    placeholder="Например: Москва"
                    className="w-full bg-transparent border-b border-muted/55 py-2.5 text-white outline-none focus:border-[var(--color-brass)] transition-colors duration-200"
                  />
                </div>

                <div>
                  <label htmlFor="contact-timeframe" className="section-kicker block mb-2">
                    Желаемые сроки
                  </label>
                  <input
                    id="contact-timeframe"
                    type="text"
                    name="timeframe"
                    value={values.timeframe}
                    onChange={handleChange("timeframe")}
                    placeholder="Например: в течение 2 месяцев"
                    className="w-full bg-transparent border-b border-muted/55 py-2.5 text-white outline-none focus:border-[var(--color-brass)] transition-colors duration-200"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-scope" className="section-kicker block mb-2">
                  Что нужно изготовить? *
                </label>
                <input
                  id="contact-scope"
                  type="text"
                  name="scope"
                  required
                  aria-invalid={Boolean(errors.scope)}
                  aria-errormessage={errors.scope ? "contact-scope-error" : undefined}
                  value={values.scope}
                  onChange={handleChange("scope")}
                  placeholder="Например: встроенный шкаф, барная стойка"
                  className={`w-full bg-transparent border-b py-2.5 text-white outline-none transition-colors duration-200 ${
                    errors.scope
                      ? "border-[var(--color-alert)] focus:border-[var(--color-alert)]"
                      : "border-muted/55 focus:border-[var(--color-brass)]"
                  }`}
                />
                {errors.scope ? (
                  <p id="contact-scope-error" className="field-error">
                    {errors.scope}
                  </p>
                ) : null}
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-3 select-none cursor-pointer">
                  <input
                    ref={drawingsRef}
                    type="checkbox"
                    id="hasDrawings"
                    name="hasDrawings"
                    checked={values.hasDrawings}
                    onChange={handleChange("hasDrawings")}
                    className="h-[1.125rem] w-[1.125rem] rounded border-white/15 bg-transparent accent-[var(--color-brass)] focus:ring-[var(--color-brass)]"
                  />
                  <span className="text-xs md:text-sm text-white/75">
                    У меня есть чертежи, спецификации или визуализации
                  </span>
                </label>
              </div>

              <div>
                <label htmlFor="contact-message" className="section-kicker block mb-2">
                  Дополнительный комментарий
                </label>
                <textarea
                  id="contact-message"
                  ref={messageRef}
                  name="message"
                  value={values.message}
                  onChange={handleChange("message")}
                  placeholder="Опишите особенности проекта, требования к материалам или стыкам..."
                  className="w-full bg-transparent border border-muted/55 rounded p-3 text-sm text-white outline-none focus:border-[var(--color-brass)] transition-colors duration-200 min-h-[6rem] resize-y"
                />
              </div>
            </div>

            <div className="flex flex-col items-start gap-4 pt-4">
              <MagneticButton type="submit" className="w-full justify-center">
                <LinkLadder text="Отправить бриф на оценку" />
                <ArrowUpRight className="h-4 w-4 text-[var(--color-walnut)]" strokeWidth={2} />
              </MagneticButton>

              <p className="max-w-md text-xs leading-5 text-white/44">
                После проверки обязательных полей сайт откроет письмо на {studioContacts.email} с заполненным текстом брифа. Отправляя запрос, вы соглашаетесь с{" "}
                <a
                  href="/privacy/"
                  className="underline decoration-white/25 underline-offset-4 transition-colors hover:text-[var(--color-brass-bright)]"
                >
                  политикой конфиденциальности
                </a>
                .
              </p>

              {isSubmitted ? (
                <div
                  className="p-3.5 bg-brass/14 border border-brass/30 rounded-md w-full"
                  role="status"
                  aria-live="polite"
                >
                  <p className="text-xs leading-5 text-[var(--color-brass-bright)]">
                    Бриф подготовлен в письме. Если почтовый клиент не открылся, напишите на {studioContacts.email} или позвоните по номеру {studioContacts.phone}.
                  </p>
                </div>
              ) : null}
            </div>
          </form>
        </SectionReveal>

        {/* Atoll Digital Architectural Masthead Footer */}
        <footer className="col-span-12 mt-6 border-t border-white/12 pt-10">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
            <div className="group/brand flex items-center gap-4">
              <BrandMark className="h-11 w-11 md:h-12 md:w-12" />
              <div className="flex flex-col">
                <FormalabWordmark svgClassName="h-[1.2rem] sm:h-[1.45rem] md:h-[1.65rem] w-auto" />
                <span className="mt-1.5 text-[11px] uppercase tracking-[0.24em] text-muted/75 num-tabular">
                  55°42&apos;N 37°52&apos;E · Москва, ул. Златоустовская, 15А
                </span>
              </div>
            </div>

            <p className="max-w-sm text-xs leading-6 text-white/46 md:text-right">
              Инженерная проработка КД, ЧПУ-производство и чистый монтаж архитектурной мебели в одном контуре.
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-white/8 pt-6 text-[10px] font-bold tracking-[0.2em] text-white/45 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 uppercase">
              <a
                href="/privacy/"
                className="inline-flex min-h-[32px] items-center transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                Политика конфиденциальности
              </a>
              <a
                href="/mebel-po-chertezham/"
                className="inline-flex min-h-[32px] items-center transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                По чертежам КД
              </a>
              <a
                href="/stenovye-paneli-shpon/"
                className="inline-flex min-h-[32px] items-center transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                Панели из шпона
              </a>
              <a
                href="/mebel-dlya-restoranov-horeca/"
                className="inline-flex min-h-[32px] items-center transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                HoReCa
              </a>
              <a
                href="/torgovoe-oborudovanie-resepshn/"
                className="inline-flex min-h-[32px] items-center transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                Ресепшн и витрины
              </a>
              <a
                href="/vstroennye-shkafy-garderobnye/"
                className="inline-flex min-h-[32px] items-center transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                Шкафы и кухни
              </a>
            </div>
            <p className="text-white/30 md:text-right">
              <span className="uppercase">Дизайн, разработка и AI-интеграция:</span>{" "}
              <a
                href={developerCredit.telegramHref}
                target="_blank"
                rel="noreferrer"
                className="tracking-[0.16em] text-white/50 transition-colors duration-300 hover:text-[var(--color-brass-bright)]"
              >
                {developerCredit.name}
              </a>
            </p>
          </div>
        </footer>
      </div>
    </section>
  );
}
