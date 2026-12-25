#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function transpileAndLoad(relPath, transform = (src) => src) {
  const source = transform(fs.readFileSync(path.join(rootDir, relPath), "utf-8"));
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(transpiled).toString("base64")}`);
}

const rawGalleryJson = fs.readFileSync(path.join(rootDir, "src/data/gallery.json"), "utf-8");
const rawDimsPath = path.join(rootDir, "src/lib/imageDimensions.ts");
const imageDimensionsMap = {};
if (fs.existsSync(rawDimsPath)) {
  const dimsSrc = fs.readFileSync(rawDimsPath, "utf-8");
  const rx = /"([^"]+)":\s*\{\s*width:\s*(\d+),\s*height:\s*(\d+)\s*\}/g;
  let m;
  while ((m = rx.exec(dimsSrc)) !== null) {
    imageDimensionsMap[m[1]] = { width: Number(m[2]), height: Number(m[3]) };
  }
}
const { landingPages } = await transpileAndLoad("src/data/landingPages.ts");
const { galleryItems, studioContacts, studioName } = await transpileAndLoad(
  "src/data/siteContent.ts",
  (src) =>
    src
      .replace(
        'import { withBase } from "../lib/utils";',
        "const withBase = (p: string) => p;",
      )
      .replace(
        'import rawGalleryItems from "./gallery.json";',
        `const rawGalleryItems = ${rawGalleryJson};`,
      ),
);

const SITE_URL = studioContacts.siteUrl;

function resolveLastmod() {
  if (process.env.SITE_LASTMOD) {
    return process.env.SITE_LASTMOD;
  }
  try {
    const gitDate = execSync("git log -1 --format=%cs", {
      cwd: rootDir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(gitDate)) {
      return gitDate;
    }
  } catch {
    // Fallback to current UTC date in container builds without .git
  }
  return new Date().toISOString().slice(0, 10);
}

const LASTMOD = resolveLastmod();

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
        name: studioName,
        telephone: studioContacts.phoneRaw,
        email: studioContacts.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: studioContacts.streetShort,
          addressLocality: studioContacts.city,
          addressCountry: "RU",
        },
      },
      areaServed: [
        { "@type": "City", name: studioContacts.city },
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
  const ogImageType = ogImage.endsWith(".png")
    ? "image/png"
    : ogImage.endsWith(".jpg") || ogImage.endsWith(".jpeg")
      ? "image/jpeg"
      : "image/webp";
  const heroDims = imageDimensionsMap[page.heroImage] ?? null;
  const ogDimsMeta = heroDims
    ? `\n    <meta property="og:image:width" content="${heroDims.width}" />\n    <meta property="og:image:height" content="${heroDims.height}" />`
    : "";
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
    <title>${esc(page.title)}</title>

    <meta property="og:site_name" content="${esc(studioName)}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ru_RU" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.metaDescription)}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:secure_url" content="${ogImage}" />
    <meta property="og:image:type" content="${ogImageType}" />${ogDimsMeta}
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
          <a href="/">${esc(studioName)}</a>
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
          <h2>Контакты ${esc(studioName)}</h2>
          <p>${esc(studioContacts.location)}</p>
          <p><a href="${esc(studioContacts.phoneHref)}">${esc(studioContacts.phone)}</a>, <a href="${esc(studioContacts.emailHref)}">${esc(studioContacts.email)}</a></p>
        </section>
      </main>
      <footer>
        <p>© ${esc(studioName)}. <a href="/privacy/">Политика конфиденциальности</a></p>
      </footer>
    </div>
    <script type="module" src="/src/landing-main.tsx"></script>
  </body>
</html>
`;
}

function buildSitemap() {
  const baseHomeImages = [
    {
      loc: `${SITE_URL}/projects/enhanced_IMG-20210304-WA0004.webp`,
      title: `${studioName}: столярная мастерская и мебель на заказ в Москве`,
    },
    {
      loc: `${SITE_URL}/projects/specialty-coffee-light-bar.webp`,
      title: `Световой кофейный бар-капсула и витрина Optiwhite на заказ | ${studioName}`,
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
      title: "Винная комната и латунный бар",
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
      title: `${studioName}: мебель по чертежам архитекторов`,
    },
  ];
  const seenHomeLocs = new Set(baseHomeImages.map((img) => img.loc));
  for (const item of galleryItems) {
    const loc = `${SITE_URL}${item.image}`;
    if (!seenHomeLocs.has(loc)) {
      seenHomeLocs.add(loc);
      baseHomeImages.push({ loc, title: `${item.title} | ${studioName}` });
    }
  }

  const urls = [
    {
      loc: `${SITE_URL}/`,
      priority: "1.0",
      changefreq: "weekly",
      images: baseHomeImages,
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
              title: `${item.title} | ${studioName}`,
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

function buildNotFoundHtml() {
  const navLinks = landingPages
    .map((p) => `          <a href="/${p.slug}/">${esc(p.navLabel)}</a>`)
    .join("\n");

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, follow" />
    <meta name="theme-color" content="#070706" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <title>404: страница не найдена | ${esc(studioName)}</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #070706;
        --surface: #11110f;
        --ink: #f3eee5;
        --muted: #c9bdaa;
        --brass: #c5a46d;
        --brass-bright: #dfc28f;
        --line: rgba(243, 238, 229, 0.12);
        --ambient: radial-gradient(circle at 86% 14%, rgba(22, 29, 42, 0.55), transparent 45%);
        --card-bg: linear-gradient(165deg, rgba(22, 25, 31, 0.85), rgba(14, 14, 13, 0.96));
        --card-shadow: inset 0 1px 0 rgba(243, 238, 229, 0.08), 0 24px 60px rgba(0, 0, 0, 0.72);
        --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        --font-serif: Georgia, serif;
      }
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background: var(--ambient), var(--bg);
        color: var(--ink);
        font-family: var(--font-sans);
        overflow-x: clip;
      }
      *:focus-visible { outline: 2px solid var(--brass); outline-offset: 4px; }
      main { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 2rem 1.25rem; }
      .card {
        width: 100%;
        max-width: 44rem;
        background: var(--card-bg);
        border: 1px solid var(--line);
        box-shadow: var(--card-shadow);
        border-radius: 14px;
        padding: 2.5rem 2.25rem;
      }
      .brand { display: flex; align-items: center; gap: 0.85rem; margin-bottom: 1.75rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); }
      .brand img { width: 38px; height: 38px; border-radius: 9px; border: 1px solid var(--line); }
      .brand-name { font-size: 0.95rem; font-weight: 600; color: var(--ink); }
      .status { font-size: 0.82rem; color: var(--brass-bright); margin: 0 0 0.75rem; }
      h1 { margin: 0 0 1rem; font-family: var(--font-serif); font-weight: 400; font-size: clamp(2.1rem, 5vw, 3.25rem); line-height: 1.02; letter-spacing: -0.025em; }
      p { margin: 0 0 1.75rem; color: var(--muted); line-height: 1.68; font-size: 0.98rem; max-width: 56ch; }
      .actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 2rem; }
      .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 1.4rem; border-radius: 999px; text-decoration: none; font-size: 0.85rem; font-weight: 600; white-space: nowrap; transition: opacity 0.2s; }
      .btn-primary { background: var(--brass); color: var(--bg); }
      .btn-ghost { border: 1px solid var(--line); color: var(--ink); }
      .btn:hover { opacity: 0.88; }
      nav { border-top: 1px solid var(--line); padding-top: 1.25rem; display: flex; flex-wrap: wrap; gap: 0.65rem 1.25rem; font-size: 0.85rem; }
      nav a { color: var(--muted); text-decoration: none; }
      nav a:hover { color: var(--brass-bright); }
    </style>
  </head>
  <body>
    <main>
      <div class="card">
        <div class="brand">
          <img src="/favicon.svg" alt="${esc(studioName)}" width="38" height="38" />
          <span class="brand-name">${esc(studioName)}</span>
        </div>
        <p class="status">Ошибка 404</p>
        <h1>Страница не найдена</h1>
        <p>
          Возможно, ссылка устарела или адрес набран с опечаткой. Вернитесь на главную или перейдите к нужному направлению столярной мастерской.
        </p>
        <div class="actions">
          <a class="btn btn-primary" href="/">На главную</a>
          <a class="btn btn-ghost" href="${esc(studioContacts.emailHref)}">Написать на почту</a>
        </div>
        <nav aria-label="Разделы сайта">
${navLinks}
        </nav>
      </div>
    </main>
  </body>
</html>
`;
}

function syncIndexGalleryPrerender() {
  const indexPath = path.join(rootDir, "index.html");
  if (!fs.existsSync(indexPath)) return;
  const src = fs.readFileSync(indexPath, "utf-8");
  const cards = galleryItems
    .map((item) => {
      const dims = imageDimensionsMap[item.image];
      const dimAttrs = dims ? ` width="${dims.width}" height="${dims.height}"` : "";
      return [
        "          <article>",
        `            <h3>${esc(item.title)}</h3>`,
        `            <img src="${esc(item.image)}" alt="${esc(item.alt)}"${dimAttrs} loading="lazy" />`,
        `            <p>${esc(item.description)}</p>`,
        "          </article>",
      ].join("\n");
    })
    .join("\n");
  const replacement = `<section id="gallery">\n          <h2>Реализованные объекты и портфолио</h2>\n${cards}\n        </section>`;
  const next = src.replace(/<section id="gallery">[\s\S]*?<\/section>/, replacement);
  if (next !== src) {
    fs.writeFileSync(indexPath, next, "utf-8");
    console.log("Updated:", path.relative(rootDir, indexPath), "(#gallery prerender)");
  }
}

for (const page of landingPages) {
  const dir = path.join(rootDir, page.slug);
  fs.mkdirSync(dir, { recursive: true });
  const outPath = path.join(dir, "index.html");
  fs.writeFileSync(outPath, buildPageHtml(page), "utf-8");
  console.log("Generated:", path.relative(rootDir, outPath));
}

syncIndexGalleryPrerender();

const sitemapPath = path.join(rootDir, "public", "sitemap.xml");
fs.writeFileSync(sitemapPath, buildSitemap(), "utf-8");
console.log("Updated:", path.relative(rootDir, sitemapPath));

const notFoundPath = path.join(rootDir, "public", "404.html");
fs.writeFileSync(notFoundPath, buildNotFoundHtml(), "utf-8");
console.log("Updated:", path.relative(rootDir, notFoundPath));
