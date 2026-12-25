#!/usr/bin/env node
/**
 * FORMALAB PRO gallery updater (CLI + GitHub Actions).
 *
 * Operations (via { op, ... } or { ops: [...] }):
 *  - add_case: create new GalleryItem (optional cover + slides[] from telegram_file_id or local_path)
 *  - update_case: edit metadata fields / slide captions / remove or reorder slides
 *  - add_slides: append 1..N additional photos to item.images[]
 *  - replace_cover: replace cover image (and optionally alt / span)
 *  - reorder: reorder by ids[] or move: { id, direction: "top" | "up" | "down" }
 *  - delete_case: remove case by id from src/data/gallery.json
 *
 * All images are converted to genuine WebP via cwebp (resized <= 1920px, <= 260KB target)
 * and exact width/height are recorded in src/lib/imageDimensions.ts.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, "..");

const ALLOWED_CATEGORIES = new Set([
  "Private Interior",
  "HoReCa",
  "Hospitality",
  "Retail",
  "Details / Materials",
]);
const ALLOWED_SPANS = new Set(["feature", "portrait", "landscape", "square"]);

const TRANSLIT_MAP = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

function slugify(raw, fallback = "project") {
  const lowered = String(raw || "").trim().toLowerCase();
  let out = "";
  for (const ch of lowered) {
    if (TRANSLIT_MAP[ch] !== undefined) out += TRANSLIT_MAP[ch];
    else if (/[a-z0-9]/.test(ch)) out += ch;
    else out += "-";
  }
  const clean = out.replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 56);
  return clean || fallback;
}

function uniqueId(base, items) {
  const existing = new Set(items.map((x) => x.id));
  if (!existing.has(base)) return base;
  let i = 2;
  while (existing.has(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

const SAFE_PROJECT_SRC_RE = /^\/projects\/[a-zA-Z0-9._-]+\.webp$/;

function assertSafeProjectSrc(raw) {
  const src = String(raw || "").trim();
  if (!SAFE_PROJECT_SRC_RE.test(src) || src.includes("..")) {
    throw new Error(`Invalid project image path: ${src}`);
  }
  return src;
}

function parseArgs(argv) {
  const args = { root: DEFAULT_ROOT, payload: null, stdin: false, dryRun: false, allowLocalPaths: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--root") args.root = path.resolve(argv[++i]);
    else if (a === "--payload") args.payload = path.resolve(argv[++i]);
    else if (a === "--stdin") args.stdin = true;
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--allow-local-paths") args.allowLocalPaths = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

function inferSpan(width, height) {
  if (!width || !height) return "landscape";
  const ratio = width / height;
  if (height / width > 1.15) return "portrait";
  if (ratio > 1.25) return "landscape";
  return "square";
}

function readWebpDimensions(filePath) {
  const py = [
    "import sys, json",
    "from PIL import Image",
    "with Image.open(sys.argv[1]) as im:",
    "    w, h = im.size",
    "    fmt = im.format",
    "print(json.dumps({'width': w, 'height': h, 'format': fmt}))",
  ].join("\n");
  const out = execFileSync("python3", ["-c", py, filePath], { encoding: "utf-8" }).trim();
  return JSON.parse(out);
}

function isGenuineWebp(filePath) {
  const fd = fs.openSync(filePath, "r");
  try {
    const header = Buffer.alloc(12);
    const bytes = fs.readSync(fd, header, 0, 12, 0);
    if (bytes < 12) return false;
    return header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP";
  } finally {
    fs.closeSync(fd);
  }
}

function ensureMaxDimensionPng(inputPath, outPngPath, maxSide = 1920) {
  const py = [
    "import sys",
    "from PIL import Image, ImageOps",
    "src, dst, max_side = sys.argv[1], sys.argv[2], int(sys.argv[3])",
    "with Image.open(src) as im:",
    "    im = ImageOps.exif_transpose(im)",
    "    if im.mode not in ('RGB', 'RGBA'):",
    "        im = im.convert('RGB')",
    "    w, h = im.size",
    "    longest = max(w, h)",
    "    if longest > max_side:",
    "        scale = max_side / float(longest)",
    "        im = im.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.LANCZOS)",
    "    im.save(dst, format='PNG')",
  ].join("\n");
  execFileSync("python3", ["-c", py, inputPath, outPngPath, String(maxSide)]);
}

function convertToOptimizedWebp(sourcePath, destWebpPath, maxBytes = 260 * 1024) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "flp-webp-"));
  try {
    const resizedPng = path.join(tmpDir, "source.png");
    ensureMaxDimensionPng(sourcePath, resizedPng, 1920);
    const qualities = [85, 82, 78, 72];
    let bestPath = null;
    for (const q of qualities) {
      const candidate = path.join(tmpDir, `out-${q}.webp`);
      execFileSync("cwebp", ["-quiet", "-q", String(q), "-m", "6", resizedPng, "-o", candidate]);
      bestPath = candidate;
      const size = fs.statSync(candidate).size;
      if (size <= maxBytes) break;
    }
    if (!bestPath || !isGenuineWebp(bestPath)) {
      throw new Error(`Failed to generate valid WebP for ${sourcePath}`);
    }
    fs.mkdirSync(path.dirname(destWebpPath), { recursive: true });
    fs.copyFileSync(bestPath, destWebpPath);
    const dims = readWebpDimensions(destWebpPath);
    const bytes = fs.statSync(destWebpPath).size;
    if (dims.format !== "WEBP") {
      throw new Error(`Output image format mismatch: ${dims.format}`);
    }
    return { width: dims.width, height: dims.height, bytes };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function downloadTelegramFile(fileId, token, destPath) {
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is required to download telegram_file_id");
  const metaRes = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`);
  const meta = await metaRes.json();
  if (!meta?.ok || !meta?.result?.file_path) {
    throw new Error(`Telegram getFile failed: ${meta?.description || metaRes.status}`);
  }
  const fileUrl = `https://api.telegram.org/file/bot${token}/${meta.result.file_path}`;
  const fileRes = await fetch(fileUrl);
  if (!fileRes.ok) {
    throw new Error(`Telegram file download failed with HTTP ${fileRes.status}`);
  }
  const buf = Buffer.from(await fileRes.arrayBuffer());
  fs.writeFileSync(destPath, buf);
}

async function materializeImage(mediaSpec, targetRelName, rootDir, token, dryRun, allowLocalPaths) {
  const relPath = `/projects/${targetRelName}`;
  const absPath = path.join(rootDir, "public", "projects", targetRelName);
  if (dryRun) {
    return { relPath, width: 1200, height: 900, bytes: 0 };
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "flp-dl-"));
  try {
    let sourcePath;
    if (mediaSpec.local_path) {
      if (!allowLocalPaths) {
        throw new Error("local_path is disabled without --allow-local-paths");
      }
      sourcePath = path.resolve(mediaSpec.local_path);
      if (!fs.existsSync(sourcePath)) {
        throw new Error(`Local image not found: ${sourcePath}`);
      }
    } else if (mediaSpec.telegram_file_id) {
      sourcePath = path.join(tmpDir, "tg-input");
      await downloadTelegramFile(mediaSpec.telegram_file_id, token, sourcePath);
    } else {
      throw new Error("Media spec must contain telegram_file_id or local_path");
    }
    const info = convertToOptimizedWebp(sourcePath, absPath);
    return { relPath, ...info };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function loadDimensionsMap(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const src = fs.readFileSync(filePath, "utf-8");
  const map = {};
  const rx = /"([^"]+)":\s*\{\s*width:\s*(\d+),\s*height:\s*(\d+)\s*\}/g;
  let m;
  while ((m = rx.exec(src)) !== null) {
    map[m[1]] = { width: Number(m[2]), height: Number(m[3]) };
  }
  return map;
}

function writeDimensionsMap(filePath, map) {
  const keys = Object.keys(map).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const lines = [
    "const dimensionMap: Record<string, { width: number; height: number }> = {",
    ...keys.map((k) => `  "${k}": { width: ${map[k].width}, height: ${map[k].height} },`),
    "};",
    "",
    "export function getImageDimensions(src: string): { width?: number; height?: number } {",
    '  const cleanPath = src.startsWith("/") ? src : `/${src}`;',
    "  return dimensionMap[cleanPath] ?? {};",
    "}",
    "",
  ];
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, lines.join("\n"), "utf-8");
}

function pickFileName(baseSlug, suffix, projectsDir) {
  const candidate = `${baseSlug}${suffix}.webp`;
  if (!fs.existsSync(path.join(projectsDir, candidate))) return candidate;
  const stamp = Date.now().toString(36).slice(-4);
  return `${baseSlug}${suffix}-${stamp}.webp`;
}

function sanitizeText(val) {
  return String(val ?? "")
    .replace(/\u2014/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function validateCategory(cat) {
  if (!ALLOWED_CATEGORIES.has(cat)) {
    throw new Error(`Invalid category: ${cat}`);
  }
  return cat;
}

function validateSpan(span, fallback = "landscape") {
  if (!span) return fallback;
  if (!ALLOWED_SPANS.has(span)) return fallback;
  return span;
}

async function applyOp(opObj, ctx) {
  const { items, dimMap, rootDir, token, dryRun, allowLocalPaths, removedPaths, summary } = ctx;
  const projectsDir = path.join(rootDir, "public", "projects");
  const op = opObj.op;

  if (op === "add_case") {
    const baseSlug = slugify(opObj.id || opObj.title, "new-project");
    const id = uniqueId(baseSlug, items);
    const category = validateCategory(opObj.category || "Private Interior");
    const coverSpec = opObj.cover || (opObj.cover_file_id ? { telegram_file_id: opObj.cover_file_id } : null);
    let imagePath = opObj.image ? assertSafeProjectSrc(opObj.image) : "";
    let autoSpan = "landscape";
    if (coverSpec) {
      const fileName = pickFileName(id, "", projectsDir);
      const res = await materializeImage(coverSpec, fileName, rootDir, token, dryRun, allowLocalPaths);
      imagePath = res.relPath;
      dimMap[res.relPath] = { width: res.width, height: res.height };
      autoSpan = inferSpan(res.width, res.height);
    }
    if (!imagePath) {
      throw new Error("add_case requires cover media or image path");
    }

    const slides = [];
    const rawSlides = Array.isArray(opObj.slides) ? opObj.slides : [];
    for (let i = 0; i < rawSlides.length; i += 1) {
      const s = rawSlides[i];
      const spec = s.telegram_file_id || s.local_path ? s : null;
      if (spec) {
        const slideFile = pickFileName(id, `-angle-${i + 2}`, projectsDir);
        const res = await materializeImage(spec, slideFile, rootDir, token, dryRun, allowLocalPaths);
        dimMap[res.relPath] = { width: res.width, height: res.height };
        slides.push({
          src: res.relPath,
          alt: sanitizeText(s.alt || `${opObj.title || id}, ракурс ${i + 2}`),
          ...(s.caption ? { caption: sanitizeText(s.caption) } : {}),
        });
      } else if (s.src) {
        slides.push({
          src: assertSafeProjectSrc(s.src),
          alt: sanitizeText(s.alt || opObj.title || id),
          ...(s.caption ? { caption: sanitizeText(s.caption) } : {}),
        });
      }
    }

    const newItem = {
      id,
      category,
      title: sanitizeText(opObj.title || "Новый проект"),
      description: sanitizeText(opObj.description || ""),
      image: imagePath,
      alt: sanitizeText(opObj.alt || `${opObj.title || id} | FORMALAB PRO`),
      span: validateSpan(opObj.span, autoSpan),
      ...(slides.length > 0 ? { images: slides } : {}),
      ...(opObj.task ? { task: sanitizeText(opObj.task) } : {}),
      ...(opObj.materials ? { materials: sanitizeText(opObj.materials) } : {}),
      ...(opObj.scope ? { scope: sanitizeText(opObj.scope) } : {}),
      ...(opObj.result ? { result: sanitizeText(opObj.result) } : {}),
    };

    const pos = typeof opObj.position === "number" ? Math.max(0, Math.min(items.length, opObj.position)) : 0;
    items.splice(pos, 0, newItem);
    summary.push(`Added case ${id} (${1 + slides.length} photo(s))`);
    return;
  }

  if (op === "update_case") {
    const idx = items.findIndex((x) => x.id === opObj.id);
    if (idx === -1) throw new Error(`Case not found: ${opObj.id}`);
    const target = { ...items[idx] };
    for (const field of ["title", "description", "alt", "task", "materials", "scope", "result"]) {
      if (opObj[field] !== undefined) target[field] = sanitizeText(opObj[field]);
    }
    if (opObj.category !== undefined) target.category = validateCategory(opObj.category);
    if (opObj.span !== undefined) target.span = validateSpan(opObj.span, target.span);
    if (Array.isArray(opObj.images)) {
      if (opObj.images.length === 0) delete target.images;
      else {
        target.images = opObj.images.map((s) => ({
          src: assertSafeProjectSrc(s.src),
          alt: sanitizeText(s.alt || target.title),
          ...(s.caption ? { caption: sanitizeText(s.caption) } : {}),
        }));
      }
    }
    items[idx] = target;
    summary.push(`Updated case ${target.id}`);
    return;
  }

  if (op === "add_slides") {
    const idx = items.findIndex((x) => x.id === opObj.id);
    if (idx === -1) throw new Error(`Case not found: ${opObj.id}`);
    const target = { ...items[idx] };
    const current = Array.isArray(target.images) ? [...target.images] : [];
    const incoming = Array.isArray(opObj.slides) ? opObj.slides : [];
    if (!incoming.length) throw new Error("add_slides requires non-empty slides[]");
    for (let i = 0; i < incoming.length; i += 1) {
      const s = incoming[i];
      const slideFile = pickFileName(target.id, `-angle-${current.length + 2}`, projectsDir);
      const res = await materializeImage(s, slideFile, rootDir, token, dryRun, allowLocalPaths);
      dimMap[res.relPath] = { width: res.width, height: res.height };
      current.push({
        src: res.relPath,
        alt: sanitizeText(s.alt || `${target.title}, ракурс ${current.length + 2}`),
        ...(s.caption ? { caption: sanitizeText(s.caption) } : {}),
      });
    }
    target.images = current;
    items[idx] = target;
    summary.push(`Added ${incoming.length} slide(s) to ${target.id}`);
    return;
  }

  if (op === "replace_cover") {
    const idx = items.findIndex((x) => x.id === opObj.id);
    if (idx === -1) throw new Error(`Case not found: ${opObj.id}`);
    const target = { ...items[idx] };
    const coverSpec = opObj.cover || (opObj.cover_file_id ? { telegram_file_id: opObj.cover_file_id } : null);
    if (!coverSpec) throw new Error("replace_cover requires cover media");
    const fileName = pickFileName(target.id, `-cover-${Date.now().toString(36).slice(-4)}`, projectsDir);
    const res = await materializeImage(coverSpec, fileName, rootDir, token, dryRun, allowLocalPaths);
    dimMap[res.relPath] = { width: res.width, height: res.height };
    if (target.image && target.image !== res.relPath) removedPaths.add(target.image);
    target.image = res.relPath;
    if (opObj.alt !== undefined) target.alt = sanitizeText(opObj.alt);
    if (opObj.span !== undefined) target.span = validateSpan(opObj.span, inferSpan(res.width, res.height));
    else target.span = inferSpan(res.width, res.height);
    items[idx] = target;
    summary.push(`Replaced cover for ${target.id}`);
    return;
  }

  if (op === "reorder") {
    if (Array.isArray(opObj.ids)) {
      const map = new Map(items.map((x) => [x.id, x]));
      const next = [];
      for (const id of opObj.ids) {
        if (map.has(id)) {
          next.push(map.get(id));
          map.delete(id);
        }
      }
      for (const rest of map.values()) next.push(rest);
      items.length = 0;
      items.push(...next);
      summary.push("Reordered gallery by ids[]");
      return;
    }
    if (opObj.move && opObj.move.id) {
      const idx = items.findIndex((x) => x.id === opObj.move.id);
      if (idx === -1) throw new Error(`Case not found: ${opObj.move.id}`);
      const dir = opObj.move.direction;
      const [item] = items.splice(idx, 1);
      if (dir === "top") items.unshift(item);
      else if (dir === "up") items.splice(Math.max(0, idx - 1), 0, item);
      else if (dir === "down") items.splice(Math.min(items.length, idx + 1), 0, item);
      else items.splice(idx, 0, item);
      summary.push(`Moved ${item.id} (${dir})`);
      return;
    }
    throw new Error("reorder requires ids[] or move");
  }

  if (op === "delete_case") {
    const idx = items.findIndex((x) => x.id === opObj.id);
    if (idx === -1) throw new Error(`Case not found: ${opObj.id}`);
    const [removed] = items.splice(idx, 1);
    if (removed.image) removedPaths.add(removed.image);
    if (Array.isArray(removed.images)) {
      for (const s of removed.images) {
        if (s?.src) removedPaths.add(s.src);
      }
    }
    summary.push(`Deleted case ${removed.id}`);
    return;
  }

  throw new Error(`Unsupported gallery operation: ${op}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let rawJson;
  if (args.payload) rawJson = fs.readFileSync(args.payload, "utf-8");
  else if (args.stdin) rawJson = fs.readFileSync(0, "utf-8");
  else throw new Error("Provide --payload <file> or --stdin");

  const payload = JSON.parse(rawJson);
  const ops = Array.isArray(payload.ops) ? payload.ops : [payload];
  const galleryPath = path.join(args.root, "src", "data", "gallery.json");
  const dimsPath = path.join(args.root, "src", "lib", "imageDimensions.ts");

  const items = JSON.parse(fs.readFileSync(galleryPath, "utf-8"));
  const dimMap = loadDimensionsMap(dimsPath);
  const removedPaths = new Set();
  const summary = [];
  const token = process.env.TELEGRAM_BOT_TOKEN || "";

  for (const opObj of ops) {
    await applyOp(opObj, {
      items,
      dimMap,
      rootDir: args.root,
      token,
      dryRun: args.dryRun,
      allowLocalPaths: args.allowLocalPaths,
      removedPaths,
      summary,
    });
  }

  if (!args.dryRun) {
    const stillUsed = new Set();
    for (const item of items) {
      if (item?.image) stillUsed.add(item.image);
      if (Array.isArray(item?.images)) {
        for (const s of item.images) {
          if (s?.src) stillUsed.add(s.src);
        }
      }
    }
    const projectsRoot = path.resolve(args.root, "public", "projects");
    for (const rel of removedPaths) {
      if (stillUsed.has(rel) || !SAFE_PROJECT_SRC_RE.test(rel)) continue;
      delete dimMap[rel];
      const absFile = path.resolve(args.root, "public", rel.replace(/^\//, ""));
      if (absFile.startsWith(projectsRoot + path.sep) && fs.existsSync(absFile)) {
        fs.rmSync(absFile, { force: true });
      }
    }
    fs.writeFileSync(galleryPath, JSON.stringify(items, null, 2) + "\n", "utf-8");
    writeDimensionsMap(dimsPath, dimMap);
  }

  console.log(JSON.stringify({ ok: true, count: items.length, summary }, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
