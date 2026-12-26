# AGENTS.md

Рабочие правила репозитория FORMALAB PRO (`https://formalabpro.tech/`). Публичный сайт статический, контент хранится в типизированных модулях TypeScript; рядом в `bot/` размещены Telegram-бот, Mini App (`bot/webapp/`), Python-воркер (`bot/worker/`) и движок КП (`bot/kp-engine/`).

## Стек

- React 19, TypeScript 5.9, Vite 8
- Tailwind CSS 3.4 + PostCSS
- Framer Motion (анимации появления и модальных окон)
- `lenis` (плавный скролл на десктопе с автоотключением на touch и `prefers-reduced-motion`)
- Локальные шрифты в формате `.woff2` (`PP Editorial Old` + кириллический компаньон, `Manrope`)
- Кастомный геометрический векторный логотип-шрифт `FORMALAB PRO` с углами запила 45° (`FormalabWordmark`)
- Бот и автоматизация (`bot/`): Node.js 22 (`bot/vps-bot/` + `bot/tgcloud/`), SQLite, Python-воркер (`bot/worker/`), генератор КП (`bot/kp-engine/`) и React Mini App (`bot/webapp/`)

## Структура проекта

- `index.html`, `scripts/generate-pages.mjs`: главная страница и генератор профильных посадочных страниц услуг + `/privacy/`, SEO-метатеги, Open Graph, канонические JSON-LD (`WebSite`, `Organization`, `LocalBusiness`, `Service`, `BreadcrumbList`, `FAQPage`) и синхронизация пререндера `#gallery`.
- Каталоги `mebel-po-chertezham/`, `stenovye-paneli-shpon/`, `vstroennye-shkafy-garderobnye/`, `mebel-dlya-restoranov-horeca/`, `torgovoe-oborudovanie-resepshn/`, `privacy/`: сгенерированные multi-page входы для Vite (обновляются командой `npm run generate:pages`).
- `src/App.tsx`, `src/components/V1Page.tsx`, `src/components/LandingPageView.tsx`: корневой каркас главной и внутренних страниц.
- `src/components/`: общие компоненты (`SiteHeader`, `FormalabWordmark`, `HeroSection`, `EditorialHeading`, `LinkLadder`, `AtollScrambleText`, `AtollLiquidMedia`, `GallerySection`, `GalleryCard`, `GalleryModal`, `EngineeringSection`, `ContactSection`, `ContactActions`, `MagneticButton`, `SpotlightCard`, `AnimatedBackground`, `SmoothScrollProvider`).
- `src/components/sections/`: контентные секции (`AudienceSection`, `CapabilitiesSection`, `MaterialsSection`, `ProcessSection`, `TrustSection`, `SeoTextSection`, `FaqSection`).
- `src/data/siteContent.ts`: все тексты, кейсы, FAQ и контакты. Вопросы и ответы FAQ должны совпадать с каноническим JSON-LD `FAQPage` в `index.html`.
- `src/assets/fonts/`: локальные `.woff2`-шрифты.
- `public/`: только используемая статика (`projects/`, `images/materials/`, `gallery/exposition-stand.webp`, `og-image.png`, `favicon.svg`, `apple-touch-icon.png`, `logo-mark.png`, `robots.txt`, `sitemap.xml`).
- `raw-materials/`: локальный архив исходных фото и дополнительных ракурсов (`extra-angles/`, `NEW PHOTO/`). Каталог вне Git (`.gitignore`), удалять его нельзя.

## Правила контента и ассетов

- В видимом UI использовать название бренда `FORMALAB PRO` и реальные координаты цеха (ул. Златоустовская, 15А: `55.701719, 37.867574`, `55°42'N 37°52'E`).
- Точное ФИО руководителя во всех текстах сайта, КП (`PDF/XLSX/DOCX/TXT`) и базе бота: **`Нижегородцев Павел Вячеславович`** (`Павел Нижегородцев`, `Pavel Nizhegorodtsev`; никогда не писать `Нижегородев`).
- Изображения для продакшена хранить в настоящем WebP (проверять через `file`), избегать несжатых PNG под расширением `.webp`.
- Не добавлять блокирующий экран-прелоадер, кастомный курсор с `cursor: none` и дублирующиеся `FAQPage` JSON-LD внутри React-компонентов.
- В `@formalabbot` не использовать постоянную нижнюю `ReplyKeyboardMarkup` (`is_persistent: true`) — вход в `FORMALAB Studio` работает через нативную кнопку меню (`MenuButtonWebApp` → `https://api.formalabpro.tech/studio/`) и инлайн-кнопки.

## Деплой

- Продакшен `https://formalabpro.tech/` и API/Studio `https://api.formalabpro.tech/` работают на VPS `formalab-vps` (`201.51.2.183`, Ubuntu + nginx 1.28, статика в `/var/www/formalabpro.tech` и `/var/www/formalab-studio`, исходники в `/opt/formalab-site`).
- Без зависимости от GitHub Actions и `tgcloud.ai` в проде: `formalab-bot.service` (`127.0.0.1:8788`, Node 22 + SQLite `/var/lib/formalab-worker/bot.sqlite`) работает строго через outbound `getUpdates` long polling (входящие вебхуки Telegram на IP VPS РФ ловят timeout).
- `formalab-worker.service` (`127.0.0.1:8787`, `/opt/formalab-worker/`, держать в синхроне с `/opt/formalab-site/bot/worker/`) сериализует тяжёлые процессы (`Chrome`, `LibreOffice`, `Vite`, `llama.cpp`, `whisper.cpp`) через общий `HEAVY_LOCK` (VPS: 2 GB RAM + 2 GB swap).
- Сборка Mini App (`bot/webapp/`) использует `base: '/studio/'` и пути шрифтов `/studio/fonts/*.woff2`.
- Веб-поиск с `formalab-vps` работает через `Serper.dev` (`secret:search_api_key`), прямые каталоги Москвы, ЦБ РФ, Open-Meteo, Википедию и Headless Chrome; не переключать на `Tavily`/`Exa`/`Jina` (гео-блок `403`/`451` на РФ IP).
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
