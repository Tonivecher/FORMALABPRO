# FORMALAB PRO

Production frontend for a custom furniture and architectural millwork studio.

[Live product](https://formalabpro.tech/) ·
[Source repository](https://github.com/Tonivecher/FORMALABPRO)

![FORMALAB PRO production interface](assets/formalab.png)

## Why it exists

Architects and interior designers ordering custom millwork need more than a photo grid before sending drawings for estimation. We built this frontend so project teams can inspect completed installations, material tolerances, shop-drawing workflows, and site-assembly constraints, then submit a structured project brief directly to the engineering department.

## Product proof

- Production interface for desktop and mobile with architectural brass/walnut palette and full-color photography.
- Multi-photo project gallery with category counters, spring filter indicator, 3D card tilt and lightbox case modal.
- Interactive CAD joinery breakdown with accessible node hotspots and tolerance details.
- Client-side project brief validation, one-click contact copy and prefilled email handoff.
- Vector brand mark, web/iOS icons, SEO metadata, Open Graph data, sitemap, robots rules and JSON-LD.
- Reduced-motion and keyboard-accessible interaction paths.

## How it works

```mermaid
flowchart LR
  A["Structured content"] --> B["React component system"]
  B --> C["Gallery and case views"]
  B --> D["Validated project brief"]
  C --> E["Production build"]
  D --> F["Prefilled email handoff"]
```

The public website itself runs as a static React 19 + TypeScript build (`dist/`), hosted behind nginx on the FORMALAB VPS alongside the standalone Telegram bot (`bot/vps-bot/`), Mini App (`bot/webapp/`), Python worker (`bot/worker/`), and KP document engine (`bot/kp-engine/`).

## Stack

The interface runs as a static React 19 and TypeScript application bundled with Vite and styled with Tailwind CSS. Framer Motion and Lenis handle viewport reveals and desktop smooth scrolling with automatic fallbacks for touch devices and reduced-motion preferences:

- React 19 and TypeScript
- Vite and Tailwind CSS
- Framer Motion
- Lenis smooth scrolling
- ESLint and TypeScript build checks

## Run locally

Install dependencies with npm and launch the local Vite development server to preview the interface with hot module replacement:

```bash
npm install
npm run dev
```

Before deploying to static hosting, run the linter and production build to verify TypeScript types and bundle output:

```bash
npm run lint
npm run build
```

## Verification snapshot

Verified from an isolated source checkout on 31 July 2026:

- `npm run lint`: passed
- `npm run build`: passed
- live production endpoint: HTTP 200

This repository does not claim a backend, CRM integration or automated product
test suite.

## Role

We led product framing, frontend architecture, and interaction design, structured the Russian engineering copy and SEO schema markup, and delivered the responsive production build with static deployment handoff.

## Usage

Source code and original project materials are presented for portfolio review.
No open-source license is granted by this README. Third-party and client media
remain subject to their respective rights.

[Rights and permitted use](RIGHTS.md)
