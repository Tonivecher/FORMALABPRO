# AGENTS.md

Рабочие правила репозитория FORMALAB PRO (`https://formalabpro.tech/`). Приложение статическое, без бэкенда, контент хранится в типизированных модулях TypeScript.

## Стек

- React 19, TypeScript 5.9, Vite 8
- Tailwind CSS 3.4 + PostCSS
- Framer Motion (анимации появления и модальных окон)
- `lenis` (плавный скролл на десктопе с автоотключением на touch и `prefers-reduced-motion`)
- Локальные шрифты в формате `.woff2` (`PP Editorial Old` + кириллический компаньон, `Roundex`, `Lay Grotesk` + `Manrope Variable`)
- Кастомный геометрический векторный логотип-шрифт `FORMALAB PRO` с углами запила 45° (`FormalabWordmark`)

## Структура проекта

- `index.html`, `scripts/generate-pages.mjs`: главная страница и генератор профильных посадочных страниц услуг + `/privacy/`, SEO-метатеги, Open Graph, канонические JSON-LD (`WebSite`, `Organization`, `LocalBusiness`, `Service`, `BreadcrumbList`, `FAQPage`) и пререндеренная семантическая разметка.
- `src/App.tsx`, `src/components/V1Page.tsx`, `src/components/LandingPageView.tsx`: корневой каркас главной и внутренних страниц.
- `src/components/`: общие компоненты (`SiteHeader`, `FormalabWordmark`, `HeroSection`, `EditorialHeading`, `LinkLadder`, `AtollScrambleText`, `AtollLiquidMedia`, `GallerySection`, `GalleryCard`, `GalleryModal`, `EngineeringSection`, `ContactSection`, `ContactActions`, `MagneticButton`, `SpotlightCard`, `AnimatedBackground`, `SmoothScrollProvider`).
- `src/components/sections/`: контентные секции (`AudienceSection`, `CapabilitiesSection`, `MaterialsSection`, `ProcessSection`, `TrustSection`, `SeoTextSection`, `FaqSection`).
- `src/data/siteContent.ts`: все тексты, кейсы, FAQ и контакты. Вопросы и ответы FAQ должны совпадать с каноническим JSON-LD `FAQPage` в `index.html`.
- `src/assets/fonts/`: локальные `.woff2`-шрифты.
- `public/`: только используемая статика (`projects/`, `images/materials/`, `gallery/exposition-stand.webp`, `og-image.png`, `favicon.svg`, `apple-touch-icon.png`, `logo-mark.png`, `robots.txt`, `sitemap.xml`).
- `raw-materials/`: локальный архив исходных фото и дополнительных ракурсов (`extra-angles/`, `NEW PHOTO/`). Каталог вне Git (`.gitignore`), удалять его нельзя.

## Правила контента и ассетов

- В видимом UI использовать название бренда `FORMALAB PRO` и реальные координаты цеха (ул. Златоустовская, 15А: `55.701719, 37.867574`, `55°42'N 37°52'E`).
- Изображения для продакшена хранить в настоящем WebP (проверять через `file`), избегать несжатых PNG под расширением `.webp`.
- Не добавлять блокирующий экран-прелоадер, кастомный курсор с `cursor: none` и дублирующиеся `FAQPage` JSON-LD внутри React-компонентов.

## Деплой

- Продакшен `https://formalabpro.tech/` деплоится автоматически через Timeweb Cloud Apps (Caddy, статическая сборка `dist/`) из ветки `main`.
- Перед пушем в `main` обязательно проверять `git status` и `git diff`: `raw-materials/`, локальные артефакты и секреты не должны попадать в коммит.

## Команды проверки

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run preview
```

После деплоя проверять:
- HTTP 200 на `https://formalabpro.tech/`, `https://www.formalabpro.tech/`, `/robots.txt`, `/sitemap.xml`, `/favicon.svg`, `/apple-touch-icon.png`, `/logo-mark.png`;
- обновление `Last-Modified` / `ETag` и хешей ассетов;
- отсутствие 404 в Network и ошибок в Console на десктопе и мобильном.
