#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const tsSource = fs.readFileSync(
  path.join(rootDir, "src", "data", "landingPages.ts"),
  "utf-8",
);
const transpiled = ts.transpileModule(tsSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { landingPages } = await import(
  `data:text/javascript;base64,${Buffer.from(transpiled).toString("base64")}`
);

const siteContentSource = fs
  .readFileSync(path.join(rootDir, "src", "data", "siteContent.ts"), "utf-8")
  .replace(
    'import { withBase } from "../lib/utils";',
    "const withBase = (p: string) => p;",
  );
const transpiledSiteContent = ts.transpileModule(siteContentSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { galleryItems } = await import(
  `data:text/javascript;base64,${Buffer.from(transpiledSiteContent).toString("base64")}`
);
const SITE_URL = "https://formalabpro.tech";
const LASTMOD = "2026-12-24";

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildJsonLd(page) {
  const canonical = `${SITE_URL}/${page.slug}/`;
  const blocks = [];

  blocks.push({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: page.navLabel, item: canonical },
    ],
  });

  if (page.kind === "service") {
    const pageCases = (page.galleryIds ?? [])
      .map((id) => galleryItems.find((item) => item.id === id))
      .filter(Boolean);
    const serviceImages = Array.from(
      new Set([
        page.heroImage.startsWith("http") ? page.heroImage : `${SITE_URL}${page.heroImage}`,
        ...pageCases.map((item) => `${SITE_URL}${item.image}`),
      ]),
    );

    blocks.push({
      "@context": "https://schema.org",
      "@type": "Service",
      name: page.serviceName ?? page.h1,
      description: page.metaDescription,
      url: canonical,
      image: serviceImages,
      provider: {
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}/#localbusiness`,
        name: "FORMALAB PRO",
        telephone: "+79852190445",
        email: "pavel@formalabpro.tech",
        address: {
          "@type": "PostalAddress",
          streetAddress: "ул. Златоустовская, 15А",
          addressLocality: "Москва",
          addressCountry: "RU",
        },
      },
      areaServed: [
        { "@type": "City", name: "Москва" },
        { "@type": "Country", name: "Россия" },
      ],
    });
  } else {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: page.h1,
      description: page.metaDescription,
      url: canonical,
      inLanguage: "ru-RU",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    });
  }

  if (page.faq && page.faq.length > 0) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faq.map((q) => ({
        "@type": "Question",
        name: q.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: q.answer,
        },
      })),
    });
  }

  return blocks
    .map(
      (b) =>
        `    <script type="application/ld+json">\n${JSON.stringify(b, null, 2)
          .split("\n")
          .map((l) => `      ${l}`)
          .join("\n")}\n    </script>`,
    )
    .join("\n");
}

function buildPageHtml(page) {
  const canonical = `${SITE_URL}/${page.slug}/`;
  const ogImage = page.heroImage.startsWith("http") ? page.heroImage : `${SITE_URL}${page.heroImage}`;
  const specHtml = page.specRows
    ? `<section><h2>Ключевые условия и сроки</h2><table><tbody>${page.specRows
        .map((r) => `<tr><th>${esc(r.label)}</th><td>${esc(r.value)}</td></tr>`)
        .join("")}</tbody></table></section>`
    : "";
  const featuresHtml = page.features
    ? `<section><h2>Что входит в работу</h2>${page.features
        .map((f) => `<article><h3>${esc(f.title)}</h3><p>${esc(f.description)}</p></article>`)
        .join("")}</section>`
    : "";
  const pageCases = (page.galleryIds ?? [])
    .map((id) => galleryItems.find((item) => item.id === id))
    .filter(Boolean);
  const casesHtml =
    pageCases.length > 0
      ? `<section><h2>Кейсы по направлению</h2>${pageCases
          .map(
            (item) =>
              `<article><h3>${esc(item.title)}</h3><img src="${esc(item.image)}" alt="${esc(item.alt)}" loading="lazy" /><p>${esc(item.description)}</p>${
                item.materials ? `<p>Материалы: ${esc(item.materials)}</p>` : ""
              }</article>`,
          )
          .join("")}</section>`
      : "";
  const legalHtml = page.sections
    ? `<section>${page.sections
        .map(
          (s) =>
            `<article><h2>${esc(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}${
              s.bullets ? `<ul>${s.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""
            }</article>`,
        )
        .join("")}</section>`
    : "";
  const faqHtml = page.faq
    ? `<section><h2>Часто задаваемые вопросы</h2>${page.faq
        .map((q) => `<details><summary>${esc(q.question)}</summary><p>${esc(q.answer)}</p></details>`)
        .join("")}</section>`
    : "";
  const relatedHtml = page.relatedSlugs
    .map((s) => landingPages.find((p) => p.slug === s))
    .filter(Boolean)
    .map((r) => `<li><a href="/${r.slug}/">${esc(r.navLabel)}</a></li>`)
    .join("");

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${esc(page.metaDescription)}" />
    <meta name="theme-color" content="#070706" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <link rel="canonical" href="${canonical}" />
    <link rel="preload" href="/src/assets/fonts/atoll/EditorialCyrillic-300-Normal.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/src/assets/fonts/Roundex-Regular.woff2" as="font" type="font/woff2" crossorigin />
    <title>${esc(page.title)}</title>

    <meta property="og:site_name" content="FORMALAB PRO" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ru_RU" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.metaDescription)}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:alt" content="${esc(page.heroImageAlt)}" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${canonical}" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.metaDescription)}" />
    <meta name="twitter:image" content="${ogImage}" />
    <meta name="twitter:image:alt" content="${esc(page.heroImageAlt)}" />

${buildJsonLd(page)}
  </head>
  <body>
    <div id="root" data-page-slug="${page.slug}">
      <header>
        <nav aria-label="Основная навигация">
          <a href="/">FORMALAB PRO</a>
          <a href="/#audience">Для кого</a>
          <a href="/#capabilities">Услуги</a>
          <a href="/#gallery">Объекты</a>
          <a href="/#process">Процесс</a>
          <a href="/#faq">Вопросы</a>
          <a href="#contact">Контакты</a>
        </nav>
      </header>
      <main id="content">
        <nav aria-label="Хлебные крошки">
          <a href="/">Главная</a> / <span>${esc(page.navLabel)}</span>
        </nav>
        <section>
          <p>${esc(page.kicker)}</p>
          <h1>${esc(page.h1)}</h1>
          <p>${esc(page.lead)}</p>
          <blockquote>${esc(page.tldr)}</blockquote>
          <img src="${esc(page.heroImage)}" alt="${esc(page.heroImageAlt)}" />
        </section>
        ${specHtml}
        ${featuresHtml}
        ${casesHtml}
        ${legalHtml}
        ${faqHtml}
        <section>
          <h2>Другие направления</h2>
          <ul>${relatedHtml}</ul>
        </section>
        <section id="contact">
          <h2>Контакты FORMALAB PRO</h2>
          <p>Москва, ул. Златоустовская, 15А</p>
          <p><a href="tel:+79852190445">+7 985 219-04-45</a> · <a href="mailto:pavel@formalabpro.tech">pavel@formalabpro.tech</a></p>
        </section>
      </main>
      <footer>
        <p>© FORMALAB PRO. <a href="/privacy/">Политика конфиденциальности</a></p>
      </footer>
    </div>
    <script type="module" src="/src/landing-main.tsx"></script>
  </body>
</html>
`;
}

function buildSitemap() {
  const urls = [
    {
      loc: `${SITE_URL}/`,
      priority: "1.0",
      changefreq: "weekly",
      images: [
        {
          loc: `${SITE_URL}/projects/enhanced_IMG-20210304-WA0004.webp`,
          title: "FORMALAB PRO: столярная мастерская и мебель на заказ в Москве",
        },
        {
          loc: `${SITE_URL}/projects/specialty-coffee-light-bar.webp`,
          title: "Световой кофейный бар-капсула и витрина Optiwhite на заказ — FORMALAB PRO",
        },
        {
          loc: `${SITE_URL}/projects/minimalist-glass-kitchen.webp`,
          title: "Минималистичная кухня на заказ с витринами",
        },
        {
          loc: `${SITE_URL}/projects/restaurant-soft-booths.webp`,
          title: "Диваны и мебель для ресторанов HoReCa на заказ",
        },
        {
          loc: `${SITE_URL}/projects/cheese-retail-corner.webp`,
          title: "Торговый остров и витрины на заказ",
        },
        {
          loc: `${SITE_URL}/projects/wine-cellar-brass-bar.webp`,
          title: "Винная комната и латунная барная стойка",
        },
        {
          loc: `${SITE_URL}/projects/sartorial-restaurant-showcase.webp`,
          title: "Десятиметровая встроенная витрина ресторана",
        },
        {
          loc: `${SITE_URL}/images/materials/premium-wood-masterpiece.webp`,
          title: "Шпон и массив для стеновых панелей на заказ",
        },
        {
          loc: `${SITE_URL}/og-image.png`,
          title: "FORMALAB PRO: мебель по чертежам архитекторов",
        },
      ],
    },
    ...landingPages.map((p) => {
      const seenLocs = new Set();
      const pageImages = [];
      if (p.kind === "service") {
        const candidates = [
          { loc: `${SITE_URL}${p.heroImage}`, title: p.heroImageAlt },
          ...(p.galleryIds ?? [])
            .map((id) => galleryItems.find((item) => item.id === id))
            .filter(Boolean)
            .map((item) => ({
              loc: `${SITE_URL}${item.image}`,
              title: `${item.title} — FORMALAB PRO`,
            })),
        ];
        for (const img of candidates) {
          if (!seenLocs.has(img.loc)) {
            seenLocs.add(img.loc);
            pageImages.push(img);
          }
        }
      }
      return {
        loc: `${SITE_URL}/${p.slug}/`,
        priority: p.kind === "service" ? "0.9" : "0.3",
        changefreq: p.kind === "service" ? "monthly" : "yearly",
        images: pageImages,
      };
    }),
  ];

  const body = urls
    .map((u) => {
      const imgs = u.images
        .map(
          (i) =>
            `    <image:image>\n      <image:loc>${esc(i.loc)}</image:loc>\n      <image:title>${esc(i.title)}</image:title>\n    </image:image>`,
        )
        .join("\n");
      return `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${LASTMOD}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>${
        imgs ? `\n${imgs}` : ""
      }\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`;
}

for (const page of landingPages) {
  const dir = path.join(rootDir, page.slug);
  fs.mkdirSync(dir, { recursive: true });
  const outPath = path.join(dir, "index.html");
  fs.writeFileSync(outPath, buildPageHtml(page), "utf-8");
  console.log("Generated:", path.relative(rootDir, outPath));
}

const sitemapPath = path.join(rootDir, "public", "sitemap.xml");
fs.writeFileSync(sitemapPath, buildSitemap(), "utf-8");
console.log("Updated:", path.relative(rootDir, sitemapPath));
