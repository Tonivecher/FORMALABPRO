# FORMALAB PRO pattern for future agents

Документ фиксирует решения, которые довели текущий сайт до принятого состояния, и превращает их в повторяемый алгоритм для похожих премиальных лендингов/портфолио.

Дата фиксации: 2026-07-01.

## 1. Когда использовать этот шаблон

Использовать для сайтов, где нужен не каталог и не блог, а сильная одностраничная презентация студии, производства, экспертной услуги, архитектурного бюро, премиального продукта или локального бизнеса.

Подходит, если проекту нужны:

- первый экран с сильным визуальным сигналом продукта;
- кейсы с подробностями, а не просто сетка картинок;
- форма заявки без серверной части;
- SEO-база для одного домена;
- быстрая статическая сборка;
- аккуратная motion-система без перегруза мобильных устройств.

Не использовать как есть для:

- интернет-магазина;
- многостраничного медиа/блога;
- кабинета пользователя;
- проекта с оплатами, авторизацией, CRM или хранением заявок на сервере.

## 2. Текущий эталон проекта

Фактический стек:

- React 19;
- TypeScript;
- Vite;
- Tailwind CSS;
- Framer Motion;
- Lenis smooth scrolling;
- lucide-react для стандартных иконок;
- clsx + tailwind-merge для объединения классов.

Фактическая структура:

```text
src/
  App.tsx
  main.tsx
  index.css
  components/
    sections/
    v2/
  data/siteContent.ts
  hooks/
  lib/
  types/
public/
  projects/
  gallery/
  images/
  robots.txt
  sitemap.xml
```

Фактический продакшен:

- production URL: `https://formalabpro.tech/`;
- репозиторий: `https://github.com/Tonivecher/FORMALABPRO.git`;
- деплой: `main` branch в существующее приложение Timeweb Cloud;
- сервер на проде отвечает как Caddy;
- `http://formalabpro.tech/` редиректит на HTTPS через `308`;
- `formalabpro.tech` и `www.formalabpro.tech` отдают `200`;
- текущий сертификат: Let's Encrypt, CN `formalabpro.tech`, срок `2026-06-30` - `2026-09-28`;
- `robots.txt` и `sitemap.xml` доступны на проде.

Важно: DNS, SSL и хостинг находятся вне репозитория. Для будущих проектов всегда проверять их заново, а не переносить эти значения слепо.

## 3. Архитектурные решения

### 3.1. Статический React/Vite SPA

Решение: одностраничный React/Vite сайт без backend.

Почему:

- сайт презентует услуги и кейсы, а не хранит пользовательские данные;
- форма может открывать подготовленное письмо через `mailto:`;
- статический хостинг проще, дешевле и устойчивее;
- Vite быстро собирает сайт и хорошо подходит для визуального лендинга.

Компромисс:

- нет серверной отправки заявок;
- нельзя гарантировать доставку формы без почтового клиента пользователя.

Когда менять:

- нужна CRM-интеграция;
- нужно хранить заявки;
- нужно отправлять письма с сервера;
- нужна аналитика воронки на уровне backend.

### 3.2. Контент отдельно от компонентов

Решение: бизнес-контент хранится в `src/data/siteContent.ts`, типы в `src/types/site.ts`.

Что хранить в data-файле:

- название студии;
- hero image;
- навигацию;
- аудитории;
- услуги;
- материалы;
- галерею;
- этапы процесса;
- FAQ;
- контакты;
- developer credit.

Почему:

- проще менять смысл сайта без переписывания JSX;
- легче делать похожие сайты под новую нишу;
- компоненты остаются про отображение, а не про бизнес-копирайтинг.

Правило для будущих агентов: сначала заполнить `siteContent.ts`, потом строить секции.

### 3.3. Один активный визуальный режим

В проекте есть `components/v2`, но текущий `App.tsx` рендерит `V1Page`.

Правило:

- можно держать экспериментальный визуальный режим рядом;
- перед сдачей должен быть один явно выбранный production entry;
- README не должен обещать активный переключатель, если `App.tsx` его не рендерит.

Когда включать несколько режимов:

- заказчик явно просит сравнение;
- есть понятный UI-переключатель;
- оба режима проверены по SEO, доступности, мобильной верстке и производительности.

### 3.4. Tailwind + CSS tokens

Решение: базовая система живет в `src/index.css`, Tailwind расширяет её в `tailwind.config.js`.

Ключевые токены текущего проекта:

```css
--color-black: #070706;
--color-white: #F3EEE5;
--color-graphite: #11110F;
--color-graphite-soft: #1E1E1C;
--color-muted: #C9BDAA;
--color-walnut: #8A6242;
--color-brass: #C5A46D;
--color-lime: #D7FF3F;
--section-space: clamp(5rem, 8vw, 8.5rem);
--container-padding: clamp(1.25rem, 3vw, 2.75rem);
```

Правило:

- глобальные цвета, шрифты, фокус, сетка и повторяемые классы держать в `index.css`;
- индивидуальные раскладки секций оставлять в компонентах;
- не плодить дизайн-систему сверх нужного.

## 4. Визуальная система

### 4.1. Позиционирование

Тон сайта: премиальное производство, инженерная точность, архитектурная мебель, спокойная уверенность.

Рабочая формула текста:

```text
что производим + для кого + почему нам можно доверять + как начать проект
```

Не писать абстрактные фразы вроде "инновационные решения", "индивидуальный подход", "качество на высшем уровне" без факта рядом.

### 4.2. Шрифты

Текущая пара:

- display: Roundex;
- sans/interface: Manrope.

Применение:

- Roundex: H1, H2, крупные карточные заголовки, бренд;
- Manrope: навигация, текст, формы, кнопки, служебные подписи;
- моно-стиль через utility-классы только для технических меток, координат, `SYS_REF`, `CONTROL POINT`.

Правила:

- `font-display: swap`;
- preload основного display-шрифта;
- не использовать больше двух основных гарнитур;
- проверять кириллицу до финального дизайна.

### 4.3. Палитра

Основная тема:

- почти черный фон;
- теплый белый текст;
- графитовые поверхности;
- латунный акцент;
- кислотно-зеленый микроакцент только для живых индикаторов и результата.

Правило:

- не превращать интерфейс в коричнево-бежевую тему;
- не делать кислотный акцент основным цветом;
- реальные изображения и типографика должны нести премиальность сильнее, чем декоративные эффекты.

### 4.4. Изображения

Текущий подход:

- `webp` для кейсов и материалов;
- hero image грузится eager + `fetchPriority="high"`;
- карточки галереи грузятся lazy + `decoding="async"`;
- изображения в hero и карточках в монохроме;
- цвет раскрывается на hover, чтобы сохранить editorial-стиль.

Правила для будущих проектов:

- первый экран должен показывать реальный продукт/пространство/состояние, не абстрактный градиент;
- для каждого изображения нужен нормальный `alt`, кроме декоративного hero-background;
- тяжелые изображения оптимизировать до WebP/AVIF;
- OG-картинка 1200x630 обязательна;
- перед сдачей проверить самые тяжелые файлы в `public/`.

### 4.5. Layout

Базовая сетка:

- `page-grid`;
- `max-w-[1440px]`;
- 12 колонок на desktop;
- крупные вертикальные отступы через `--section-space`;
- секции разделяются тонкой линией, а не декоративными блоками.

Первый экран:

- full-viewport hero;
- фон - реальное изображение;
- поверх - бренд, навигация, H1, короткое описание, CTA;
- hint следующего контента виден ниже hero-структуры;
- плавающий контактный dock не перекрывает основной CTA.

## 5. Обязательные секции

Минимальный порядок секций для похожего сайта:

1. Hero.
2. Для кого / audience.
3. Услуги / capabilities.
4. Кейсы / gallery.
5. Инженерия / proof section.
6. Материалы.
7. Процесс.
8. Trust / почему доверяют.
9. SEO text.
10. FAQ.
11. Contact / brief.

Можно убирать секции, если нет фактов. Нельзя оставлять пустые или выдуманные блоки.

## 6. Интерактивные паттерны

### 6.1. Smooth scroll

Паттерн:

- один `SmoothScrollProvider`;
- `useSmoothScroll()` вместо прямых `window.scrollTo` в компонентах;
- fallback на native smooth scroll;
- Lenis включать только на desktop fine pointer;
- отключать при `prefers-reduced-motion` и touch-like устройствах.

### 6.2. Section reveal

Паттерн:

- один общий `SectionReveal`;
- Framer Motion;
- `whileInView`;
- `viewport={{ once: true }}`;
- отключение на touch-like и reduced-motion.

Не делать отдельную reveal-логику в каждой секции.

### 6.3. Hero media

Паттерн:

- декоративный background image с `alt=""` и `aria-hidden`;
- eager loading;
- parallax только на desktop;
- static fallback на mobile/reduced-motion.

### 6.4. Gallery

Паттерн:

- горизонтальная snap-галерея;
- фильтры по категориям;
- карточка открывается кликом, Enter и Space;
- desktop hover показывает спецификацию;
- mobile раскрывает спецификацию кнопкой;
- подробная модалка показывает задачу, материалы, объем работ, результат;
- CTA из кейса передает intent в контактную форму.

Обязательные поля кейса:

```ts
{
  id: string;
  category: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  span: "feature" | "portrait" | "landscape" | "square";
  task?: string;
  materials?: string;
  scope?: string;
  result?: string;
}
```

### 6.5. Contact intent

Паттерн:

- CTA не дублируют форму;
- CTA шлют событие `contact-intent`;
- форма подхватывает intent, заполняет нужные поля и переводит фокус.

Так сайт ощущается связанным: пользователь кликает "обсудить аналогичное изделие", а форма уже понимает контекст.

### 6.6. Contact form

Текущий подход:

- без backend;
- обязательные поля валидируются на клиенте;
- после проверки открывается `mailto:` с заполненным subject/body;
- рядом есть прямые каналы: email, phone, WhatsApp, Telegram, SMS, карты.

Минимальная валидация:

- имя: минимум 2 символа;
- контакт: email или телефон;
- тип объекта: выбран;
- scope: минимум 5 символов.

Когда нужен backend:

- заказчик требует гарантированную доставку заявок;
- нужна CRM;
- нужна загрузка файлов;
- нужна антиспам-защита;
- нужно хранить заявки.

### 6.7. Floating contact dock

Паттерн:

- фиксированная панель снизу;
- не перекрывает основной контент;
- использует `env(safe-area-inset-bottom)`;
- содержит email/phone/WhatsApp/Telegram;
- у всех ссылок есть `aria-label` и `title`.

## 7. Доступность

Обязательные элементы:

- `<html lang="ru">`;
- skip link на `#content`;
- `<main id="content" tabIndex={-1}>`;
- видимый `focus-visible`;
- все интерактивные элементы - настоящие `button` или `a`;
- `aria-label` для иконок без текста;
- `aria-expanded`, `aria-controls` для mobile menu;
- `role="dialog"`, `aria-modal`, `aria-labelledby` для модалок;
- Escape закрывает меню и модалки;
- Tab не уходит из открытой модалки;
- фокус возвращается на предыдущий элемент после закрытия;
- body scroll lock общий и ref-counted;
- поля формы связаны с label через `htmlFor`;
- ошибки формы связаны через `aria-invalid` и `aria-errormessage`;
- успешный статус формы объявляется через `role="status"` и `aria-live="polite"`;
- все motion-эффекты учитывают `prefers-reduced-motion`.

Перед сдачей обязательно пройти:

- Tab по header;
- открытие/закрытие mobile menu;
- Tab внутри mobile menu;
- открытие кейса Enter/Space;
- Tab внутри модалки;
- Escape из модалки;
- заполнение формы с ошибками;
- успешное открытие email brief.

## 8. Производительность

Что уже работает в текущем проекте:

- Vite production build;
- ручное разбиение чанков: `react`, `motion`, `vendor`, `index`;
- `content-visibility: auto` для дальних секций на desktop;
- lazy images в галерее;
- eager + preload для hero image и display font;
- отключение дорогих motion-эффектов на mobile/touch;
- pointer tracking только на fine pointer;
- requestAnimationFrame для cursor/magnetic tracking.

Команда сборки:

```bash
npm run build
```

Для root-домена:

```bash
VITE_BASE_PATH=/ npm run build
```

Перед оптимизацией всегда запускать production preview, а не судить по dev-серверу:

```bash
npm run preview -- --host 127.0.0.1 --port 4173
```

Проверки:

- размер главных чанков;
- размер hero image;
- самые тяжелые файлы в `public`;
- отсутствие layout shift из-за картинок;
- Lighthouse только на production preview или на проде.

## 9. SEO и социальные метаданные

Обязательный минимум в `index.html`:

- `title`;
- `description`;
- `keywords`, если проект локальный и нишевой;
- `author`;
- `theme-color`;
- canonical URL;
- Open Graph title/description/image;
- Twitter card;
- `og:image:width`, `og:image:height`, `og:image:alt`;
- JSON-LD `Organization`;
- JSON-LD `LocalBusiness`, если есть адрес/гео/телефон;
- `robots.txt`;
- `sitemap.xml`;
- favicon.

Для FAQ можно добавлять JSON-LD в FAQ-секции, но только если вопросы и ответы реально видны пользователю.

Правило: SEO-текст должен быть конкретным и отраслевым. Не добавлять ключи, которые бизнес реально не покрывает.

## 10. Деплой, домен и SSL

### 10.1. Build baseline

Перед деплоем:

```bash
npm install
npm run lint
VITE_BASE_PATH=/ npm run build
```

Проверить `dist/`:

```bash
find dist -maxdepth 2 -type f | sort
```

### 10.2. Hosting baseline

Для похожего статического сайта достаточно:

- Timeweb Cloud / любой static hosting / VPS с Caddy или Nginx;
- root path `/`;
- HTTPS;
- gzip/brotli, если хостинг поддерживает;
- fallback на `index.html`, если будут внутренние SPA-роуты.

Текущий проект деплоится из `main` в существующее приложение Timeweb Cloud. В репозитории нет отдельного `vercel.json`, `netlify.toml`, `Dockerfile` или workflow-файла, значит будущий агент должен сначала определить реальный hosting target.

### 10.3. DNS checklist

Для нового домена:

1. Зарегистрировать домен.
2. Указать DNS у регистратора или подключить DNS-провайдера.
3. Настроить apex-домен.
4. Настроить `www`.
5. Решить canonical: apex или `www`.
6. Настроить редирект второго варианта на canonical.
7. Дождаться распространения DNS.
8. Проверить `A`/`AAAA`/`CNAME`.
9. Проверить `http://` -> `https://`.
10. Проверить, что canonical в HTML совпадает с выбранным доменом.

### 10.4. SSL checklist

Для нового домена:

1. Выпустить сертификат через хостинг, Caddy, Let's Encrypt или панель провайдера.
2. Включить автоматическое продление.
3. Проверить сертификат:

```bash
printf '' | openssl s_client -servername example.com -connect example.com:443 2>/dev/null | openssl x509 -noout -issuer -subject -dates
```

4. Проверить HTTPS:

```bash
curl -I https://example.com/
```

5. Проверить HTTP redirect:

```bash
curl -I http://example.com/
```

6. Проверить `www`, если он настроен:

```bash
curl -I https://www.example.com/
```

Не считать сайт сданным, пока HTTPS, canonical, `robots.txt`, `sitemap.xml` и social image не открываются с production-домена.

## 11. Алгоритм работы агента

### Шаг 0. Зафиксировать границы

Перед изменениями:

- определить, это новый сайт, перенос шаблона или правка текущего проекта;
- спросить недостающие факты, если без них придется выдумывать;
- не менять системные настройки компьютера;
- не ставить новые библиотеки без причины;
- не трогать чужие незатреканные файлы.

### Шаг 1. Собрать входные данные

Минимальный бриф:

- название бренда;
- город/регион;
- владелец/контактное лицо;
- email;
- телефон;
- WhatsApp/Telegram;
- адрес и координаты, если есть локальный бизнес;
- 3-5 аудиторий;
- 6-8 услуг;
- 6-12 кейсов с фото;
- этапы работы;
- FAQ;
- домен;
- hosting target;
- нужно ли показывать developer credit.

Если фактов нет, писать `требует подтверждения`, а не придумывать.

### Шаг 2. Создать основу проекта

Для нового проекта:

```bash
npm create vite@latest project-name -- --template react-ts
cd project-name
npm install
npm install framer-motion lucide-react clsx tailwind-merge
```

Lenis ставить только после проверки актуального пакета. Текущий проект использует `@studio-freight/lenis`, но для новых проектов надо проверить актуальное имя пакета.

Tailwind:

```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

### Шаг 3. Разложить файлы

Создать:

```text
src/data/siteContent.ts
src/types/site.ts
src/lib/utils.ts
src/lib/contactLinks.ts
src/hooks/useMediaQuery.ts
src/hooks/useMousePosition.ts
src/hooks/smooth-scroll-context.ts
src/hooks/useSmoothScroll.ts
src/hooks/useBodyScrollLock.ts
src/hooks/useContactIntent.ts
src/components/SmoothScrollProvider.tsx
src/components/SectionReveal.tsx
src/components/PageShell.tsx
src/components/SiteHeader.tsx
src/components/HeroSection.tsx
src/components/GallerySection.tsx
src/components/GalleryCard.tsx
src/components/GalleryModal.tsx
src/components/ContactSection.tsx
src/components/ContactActions.tsx
src/components/sections/
```

Не создавать backend, router, state manager или CMS без требования.

### Шаг 4. Заполнить контент

Заполнять в таком порядке:

1. `studioName`.
2. `studioContacts`.
3. `navItems`.
4. `heroImage`.
5. `heroMetrics`.
6. `audienceSegments`.
7. `capabilityItems`.
8. `galleryItems`.
9. `materialFeatures`.
10. `processSteps`.
11. `faqItems`.
12. `developerCredit`.

Проверить, что каждый `navItems.id` совпадает с `section id`.

### Шаг 5. Собрать UI

Порядок сборки:

1. Глобальные CSS tokens и шрифты.
2. `PageShell`.
3. `SmoothScrollProvider`.
4. Header.
5. Hero.
6. Повторяемые section classes.
7. Контентные секции.
8. Gallery + modal.
9. Contact form.
10. Floating contact dock.
11. SEO text + FAQ.
12. Metadata, robots, sitemap, OG.

После каждого крупного блока проверять mobile layout, а не ждать финала.

### Шаг 6. Добавить motion

Добавлять только после того, как статичная версия работает.

Порядок:

1. `SectionReveal`.
2. Hero image reveal/parallax.
3. Gallery transitions.
4. Mobile menu transition.
5. Modal transition.
6. Custom cursor.
7. Magnetic button.

Каждый motion-блок должен иметь reduced-motion/touch fallback.

### Шаг 7. Проверить доступность

Минимум:

```bash
npm run lint
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Ручная проверка:

- keyboard navigation;
- mobile menu;
- gallery cards;
- modal focus;
- form labels/errors;
- contact links;
- skip link;
- reduced-motion mode.

### Шаг 8. Проверить production

После деплоя:

```bash
curl -I https://example.com/
curl -I http://example.com/
curl -sS https://example.com/robots.txt
curl -sS https://example.com/sitemap.xml
printf '' | openssl s_client -servername example.com -connect example.com:443 2>/dev/null | openssl x509 -noout -issuer -subject -dates
```

Проверить в браузере:

- desktop first screen;
- mobile first screen;
- галерею;
- форму;
- mailto;
- social preview image;
- отсутствие 404 по основным ассетам.

### Шаг 9. Финальная приемка

Сайт можно считать готовым, если:

- `npm run lint` проходит;
- `npm run build` проходит;
- production URL отвечает `200`;
- HTTP редиректит на HTTPS;
- SSL валиден и auto-renew включен;
- canonical ведет на production URL;
- `robots.txt` и `sitemap.xml` открываются;
- OG image открывается;
- форма не падает и открывает письмо;
- все CTA ведут в нужные места;
- mobile menu и modal доступны с клавиатуры;
- нет критичных layout overlaps на mobile;
- владелец подтвердил контакты, адрес, тексты и изображения.

## 12. Что не делать

- Не добавлять backend "на всякий случай".
- Не ставить slider-библиотеку для простой горизонтальной галереи.
- Не делать форму, которая визуально "отправлена", если заявки реально никуда не уходят.
- Не скрывать ошибки формы только цветом.
- Не использовать motion на touch/mobile без необходимости.
- Не оставлять fake metrics.
- Не копировать контакты, адрес, гео и JSON-LD из FORMALAB PRO в новый проект.
- Не обещать активный visual mode switcher, если он не подключен в `App.tsx`.
- Не менять брендовые шрифты/цвета после приемки без отдельного согласования.

## 13. Готовый стартовый prompt для будущего агента

```text
Ты работаешь над статическим премиальным React/Vite лендингом по паттерну FORMALAB PRO.

Цель: собрать production-ready одностраничный сайт с сильным hero, секциями audience/capabilities/gallery/process/trust/FAQ/contact, SEO-метаданными, robots/sitemap, доступной галереей и contact form через mailto.

Ограничения:
- не добавляй backend без явного требования;
- держи бизнес-контент в src/data/siteContent.ts;
- держи типы в src/types/site.ts;
- используй Tailwind + CSS variables;
- используй motion только с reduced-motion и touch fallback;
- не выдумывай контакты, адреса, кейсы, сроки, сертификаты и метрики;
- перед сдачей проверь lint, build, preview, mobile, keyboard, HTTPS, SSL, robots и sitemap.

Сначала изучи текущую структуру проекта, затем меняй минимально нужные файлы.
```

## 14. Быстрый checklist для копирования

```text
[ ] Бриф заполнен фактами
[ ] Контент вынесен в siteContent.ts
[ ] Типы описаны в site.ts
[ ] Hero использует реальное изображение
[ ] Шрифты подключены через @font-face + font-display: swap
[ ] Display font preload есть
[ ] Tailwind tokens настроены
[ ] Header desktop/mobile работает
[ ] SmoothScrollProvider есть
[ ] Motion отключается на reduced-motion/touch
[ ] Gallery фильтруется
[ ] Gallery cards открываются Enter/Space
[ ] Modal trap focus работает
[ ] Body scroll lock не ломает страницу
[ ] Contact intent заполняет форму
[ ] Form labels/errors доступны
[ ] Mailto body кодируется через encodeURIComponent
[ ] Floating contacts имеют aria-label
[ ] JSON-LD соответствует реальному бизнесу
[ ] robots.txt содержит правильный sitemap URL
[ ] sitemap.xml содержит production URL
[ ] canonical совпадает с production URL
[ ] OG image 1200x630 открывается
[ ] npm run lint passed
[ ] npm run build passed
[ ] preview проверен
[ ] mobile screenshot проверен
[ ] production HTTPS 200
[ ] HTTP -> HTTPS redirect работает
[ ] SSL issuer/subject/dates проверены
[ ] www/apex стратегия проверена
[ ] Git status понятен, чужие файлы не тронуты
```
