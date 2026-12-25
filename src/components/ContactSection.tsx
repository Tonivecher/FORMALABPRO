import { useCallback, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { landingPages } from "../data/landingPages";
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

const footerPages = [
  ...landingPages.filter((p) => p.kind === "legal"),
  ...landingPages.filter((p) => p.kind === "service"),
];

export function ContactSection() {
  const [values, setValues] = useState<ContactFormValues>(initialValues);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const contactRef = useRef<HTMLInputElement>(null);
  const scopeRef = useRef<HTMLInputElement>(null);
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
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.contact) contactRef.current?.focus();
      else if (nextErrors.projectType) projectTypeRef.current?.focus();
      else if (nextErrors.scope) scopeRef.current?.focus();
      return;
    }

    setIsSubmitted(true);
    window.location.assign(createEmailBriefHref(values));
  };

  return (
    <section
      id="contact"
      className="section-rule bg-ink pb-[calc(var(--section-space)+3.5rem)] pt-[var(--section-space)]"
    >
      <div className="page-grid grid grid-cols-12 gap-y-12 lg:gap-x-10">
        <div className="col-span-12 lg:col-span-5">
          <EditorialHeading
            as="h2"
            lines={["Давайте обсудим", "ваш проект."]}
            className="section-title max-w-[13ch]"
          />
          <SectionReveal>
            <p className="section-copy mt-6">
              Заполните проектный бриф справа или свяжитесь напрямую с {studioContacts.directorShort}. Для ТЗ, чертежей и смет предпочтительнее email; телефон и мессенджеры остаются для быстрых уточнений.
            </p>
          </SectionReveal>

          <div className="mt-10 space-y-7">
            <div className="border-t border-white/10 pt-5">
              <p className="text-xs font-semibold text-brass">
                Предпочтительная связь (email)
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {studioContacts.emailHref ? (
                  <a
                    href={studioContacts.emailHref}
                    className="font-sans text-xl font-semibold text-paper transition-colors duration-300 hover:text-brass-bright md:text-2xl"
                  >
                    {studioContacts.email}
                  </a>
                ) : (
                  <span className="font-sans text-xl font-semibold text-paper md:text-2xl">
                    {studioContacts.email}
                  </span>
                )}
                <CopyContactButton value={studioContacts.email} label="email" />
              </div>
              <p className="mt-2.5 max-w-sm text-xs leading-5 text-paper/55">
                Удобно для чертежей, ведомостей, смет и проектной переписки.
              </p>
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="text-xs font-semibold text-brass">
                Телефон мастерской
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {studioContacts.phoneHref ? (
                  <a
                    href={studioContacts.phoneHref}
                    className="font-sans text-xl font-semibold text-paper transition-colors duration-300 hover:text-brass-bright num-tabular md:text-2xl"
                  >
                    {studioContacts.phone}
                  </a>
                ) : (
                  <span className="font-sans text-xl font-semibold text-paper num-tabular md:text-2xl">
                    {studioContacts.phone}
                  </span>
                )}
                <CopyContactButton value={studioContacts.phone} label="телефон" />
              </div>
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="text-xs font-semibold text-brass">
                Локация производства
              </p>
              <p className="mt-3 text-sm leading-6 text-paper/78 md:text-base">
                {studioContacts.address}
              </p>
              <p className="mt-1 text-xs text-paper/52 num-tabular">
                {studioContacts.coordinatesDms}, прием по предварительной записи
              </p>
            </div>

            <ContactChannelLinks />
          </div>
        </div>

        <SectionReveal className="col-span-12 lg:col-span-6 lg:col-start-7" delay={0.08}>
          <form
            noValidate
            onSubmit={handleSubmit}
            className="atoll-surface relative space-y-7 rounded-lg border border-white/10 p-6 md:p-8"
          >
            <div className="flex items-baseline justify-between gap-4 border-b border-white/8 pb-4">
              <h3 className="font-display text-2xl text-paper">
                Проектный бриф на расчет
              </h3>
              <span className="whitespace-nowrap text-xs font-semibold text-brass">
                КД и смета
              </span>
            </div>

            <div className="space-y-6">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-2 block text-xs font-semibold text-muted"
                >
                  Ваше имя *
                </label>
                <input
                  id="contact-name"
                  ref={nameRef}
                  type="text"
                  name="name"
                  required
                  autoComplete="name"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "contact-name-error" : undefined}
                  aria-errormessage={errors.name ? "contact-name-error" : undefined}
                  value={values.name}
                  onChange={handleChange("name")}
                  placeholder="Иван Петров"
                  className={`w-full border-b bg-transparent py-2.5 text-paper transition-colors duration-200 ${
                    errors.name ? "border-alert" : "border-muted/65"
                  }`}
                />
                {errors.name ? (
                  <p id="contact-name-error" role="alert" className="field-error">
                    {errors.name}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="contact-contact"
                  className="mb-2 block text-xs font-semibold text-muted"
                >
                  Email или телефон *
                </label>
                <input
                  id="contact-contact"
                  ref={contactRef}
                  type="text"
                  name="contact"
                  required
                  autoComplete="on"
                  aria-invalid={Boolean(errors.contact)}
                  aria-describedby={errors.contact ? "contact-contact-error" : undefined}
                  aria-errormessage={errors.contact ? "contact-contact-error" : undefined}
                  value={values.contact}
                  onChange={handleChange("contact")}
                  placeholder="name@studio.ru или +7 999 000-00-00"
                  className={`w-full border-b bg-transparent py-2.5 text-paper transition-colors duration-200 ${
                    errors.contact ? "border-alert" : "border-muted/65"
                  }`}
                />
                {errors.contact ? (
                  <p id="contact-contact-error" role="alert" className="field-error">
                    {errors.contact}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="projectType"
                  className="mb-2 block text-xs font-semibold text-muted"
                >
                  Направление проекта *
                </label>
                <select
                  id="projectType"
                  ref={projectTypeRef}
                  name="projectType"
                  required
                  aria-invalid={Boolean(errors.projectType)}
                  aria-describedby={errors.projectType ? "contact-project-type-error" : undefined}
                  aria-errormessage={errors.projectType ? "contact-project-type-error" : undefined}
                  value={values.projectType}
                  onChange={handleChange("projectType")}
                  className={`w-full rounded border bg-ink px-3 py-3 text-sm text-paper transition-colors duration-200 ${
                    errors.projectType ? "border-alert" : "border-muted/65"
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
                  <p id="contact-project-type-error" role="alert" className="field-error">
                    {errors.projectType}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-location"
                    className="mb-2 block text-xs font-semibold text-muted"
                  >
                    Город / объект
                  </label>
                  <input
                    id="contact-location"
                    type="text"
                    name="location"
                    autoComplete="address-level2"
                    value={values.location}
                    onChange={handleChange("location")}
                    placeholder={studioContacts.city}
                    className="w-full border-b border-muted/65 bg-transparent py-2.5 text-paper transition-colors duration-200"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-timeframe"
                    className="mb-2 block text-xs font-semibold text-muted"
                  >
                    Желаемые сроки
                  </label>
                  <input
                    id="contact-timeframe"
                    type="text"
                    name="timeframe"
                    value={values.timeframe}
                    onChange={handleChange("timeframe")}
                    placeholder="Например, 2 месяца"
                    className="w-full border-b border-muted/65 bg-transparent py-2.5 text-paper transition-colors duration-200"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-scope"
                  className="mb-2 block text-xs font-semibold text-muted"
                >
                  Что нужно изготовить *
                </label>
                <input
                  id="contact-scope"
                  ref={scopeRef}
                  type="text"
                  name="scope"
                  required
                  aria-invalid={Boolean(errors.scope)}
                  aria-describedby={errors.scope ? "contact-scope-error" : undefined}
                  aria-errormessage={errors.scope ? "contact-scope-error" : undefined}
                  value={values.scope}
                  onChange={handleChange("scope")}
                  placeholder="Встроенный шкаф, барная стойка, стеновые панели"
                  className={`w-full border-b bg-transparent py-2.5 text-paper transition-colors duration-200 ${
                    errors.scope ? "border-alert" : "border-muted/65"
                  }`}
                />
                {errors.scope ? (
                  <p id="contact-scope-error" role="alert" className="field-error">
                    {errors.scope}
                  </p>
                ) : null}
              </div>

              <div className="pt-1">
                <label className="flex cursor-pointer select-none items-center gap-3">
                  <input
                    ref={drawingsRef}
                    type="checkbox"
                    id="hasDrawings"
                    name="hasDrawings"
                    checked={values.hasDrawings}
                    onChange={handleChange("hasDrawings")}
                    className="h-[1.125rem] w-[1.125rem] rounded border-white/15 bg-transparent accent-brass"
                  />
                  <span className="text-sm text-paper/78">
                    У меня есть чертежи, спецификации или визуализации
                  </span>
                </label>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-2 block text-xs font-semibold text-muted"
                >
                  Дополнительный комментарий
                </label>
                <textarea
                  id="contact-message"
                  ref={messageRef}
                  name="message"
                  value={values.message}
                  onChange={handleChange("message")}
                  placeholder="Материалы, габариты, узлы примыкания"
                  className="min-h-[6rem] w-full resize-y rounded border border-muted/65 bg-transparent p-3 text-sm text-paper transition-colors duration-200"
                />
              </div>
            </div>

            <div className="flex flex-col items-start gap-4 pt-2">
              <MagneticButton type="submit" className="w-full justify-center">
                <LinkLadder text="Отправить бриф на оценку" />
              </MagneticButton>

              <p className="max-w-md text-xs leading-5 text-paper/52">
                После проверки полей сайт откроет письмо на {studioContacts.email} с текстом брифа. Отправляя запрос, вы соглашаетесь с{" "}
                <a
                  href="/privacy/"
                  className="underline decoration-white/25 underline-offset-4 transition-colors hover:text-brass-bright"
                >
                  политикой конфиденциальности
                </a>
                .
              </p>

              {isSubmitted ? (
                <div
                  className="w-full rounded-md border border-brass/30 bg-brass/14 p-3.5"
                  role="status"
                  aria-live="polite"
                >
                  <p className="text-xs leading-5 text-brass-bright">
                    Бриф подготовлен в письме. Если почтовый клиент не открылся, напишите на {studioContacts.email} или позвоните по номеру {studioContacts.phone}.
                  </p>
                </div>
              ) : null}
            </div>
          </form>
        </SectionReveal>

        <footer className="col-span-12 mt-6 border-t border-white/12 pt-10">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
            <div className="group/brand flex items-center gap-4">
              <BrandMark className="h-11 w-11 md:h-12 md:w-12" />
              <div className="flex flex-col">
                <FormalabWordmark svgClassName="h-[1.2rem] sm:h-[1.45rem] md:h-[1.65rem] w-auto" />
                <span className="mt-1.5 text-xs text-muted/80 num-tabular">
                  {studioContacts.location} ({studioContacts.coordinatesDms})
                </span>
              </div>
            </div>

            <p className="max-w-sm text-xs leading-6 text-paper/55 md:text-right">
              Инженерная проработка КД, ЧПУ-производство и чистый монтаж архитектурной мебели в одном контуре.
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-white/8 pt-6 text-xs text-paper/58 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {footerPages.map((page) => (
                <a
                  key={page.slug}
                  href={`/${page.slug}/`}
                  className="inline-flex min-h-[36px] items-center transition-colors duration-300 hover:text-brass-bright"
                >
                  {page.navLabel}
                </a>
              ))}
            </div>
            <p className="text-paper/62 md:text-right">
              Дизайн и разработка:{" "}
              <a
                href={developerCredit.telegramHref}
                target="_blank"
                rel="noreferrer"
                className="text-paper/78 transition-colors duration-300 hover:text-brass-bright"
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
