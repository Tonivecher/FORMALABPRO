import { db, fetch, kv } from 'sdk';
import { asc, eq } from 'sdk/db';
import { galleryCache } from '../schema.js';
import { DEFAULT_GITHUB_REPO, GALLERY_SEED } from './config.js';
import { nowSec, utf8ByteLength } from './html.js';

export async function getRepoSlug() {
  const configured = await kv.get('config:github_repo');
  if (typeof configured === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(configured.trim())) {
    return configured.trim();
  }
  return DEFAULT_GITHUB_REPO;
}

export async function getIntegrationStatus() {
  const [ghPat, aiKey, aiProvider, aiModel, aiBase, repo] = await kv.getMany([
    'secret:github_pat',
    'secret:ai_api_key',
    'config:ai_provider',
    'config:ai_model',
    'config:ai_base',
    'config:github_repo',
  ]);
  return {
    githubConfigured: Boolean(ghPat),
    githubRepo: typeof repo === 'string' && repo.trim() ? repo.trim() : DEFAULT_GITHUB_REPO,
    aiConfigured: Boolean(aiKey),
    aiProvider: typeof aiProvider === 'string' && aiProvider.trim() ? aiProvider.trim() : 'gemini',
    aiModel: typeof aiModel === 'string' && aiModel.trim() ? aiModel.trim() : 'gemini-2.5-flash',
    aiBase: typeof aiBase === 'string' ? aiBase.trim() : '',
  };
}

export async function ensureGallerySeeded() {
  const existing = await db.$count(galleryCache);
  if (existing > 0) return existing;

  const ts = nowSec();
  for (let i = 0; i < GALLERY_SEED.length; i += 1) {
    const item = GALLERY_SEED[i];
    await db
      .insert(galleryCache)
      .values({
        id: item.id,
        position: i,
        payload: item,
        hidden: false,
        syncedAt: ts,
      })
      .onConflictDoNothing({ target: galleryCache.id })
      .run();
  }
  return GALLERY_SEED.length;
}

export async function listGalleryItems({ includeHidden = true } = {}) {
  await ensureGallerySeeded();
  const rows = await db.select().from(galleryCache).orderBy(asc(galleryCache.position)).all();
  return rows
    .filter((r) => includeHidden || !r.hidden)
    .map((r) => ({
      ...r.payload,
      _hidden: Boolean(r.hidden),
      _position: r.position,
    }));
}

export async function getGalleryItem(caseId) {
  await ensureGallerySeeded();
  const row = await db.select().from(galleryCache).where(eq(galleryCache.id, String(caseId))).get();
  if (!row) return null;
  return { ...row.payload, _hidden: Boolean(row.hidden), _position: row.position };
}

export async function syncGalleryFromGitHub() {
  const repo = await getRepoSlug();
  const url = `https://raw.githubusercontent.com/${repo}/main/src/data/gallery.json`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': 'formalabpro-bot/1.0' },
  });
  if (!res.ok) {
    return { ok: false, error: `GitHub вернул HTTP ${res.status}` };
  }
  const items = await res.json();
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'Файл gallery.json пуст или повреждён.' };
  }

  const ts = nowSec();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || !item.id) continue;
    await db
      .insert(galleryCache)
      .values({
        id: String(item.id),
        position: i,
        payload: item,
        hidden: false,
        syncedAt: ts,
      })
      .onConflictDoUpdate({
        target: galleryCache.id,
        set: {
          position: i,
          payload: item,
          syncedAt: ts,
        },
      })
      .run();
  }
  return { ok: true, count: items.length };
}

export async function dispatchWorkflow(eventType, clientPayload) {
  const pat = await kv.get('secret:github_pat', { consistent: true });
  if (!pat) {
    return {
      ok: false,
      code: 'NO_GITHUB_PAT',
      error: 'Токен GitHub PAT ещё не задан. Добавьте его в настройках FORMALAB Studio или командой /config github_pat <token>.',
    };
  }
  const repo = await getRepoSlug();
  const bodyObj = { event_type: eventType, client_payload: clientPayload };
  const bodyStr = JSON.stringify(bodyObj);
  if (utf8ByteLength(bodyStr) > 62000) {
    return {
      ok: false,
      code: 'PAYLOAD_TOO_LARGE',
      error: 'Пакет данных превышает лимит GitHub repository_dispatch (62 КБ). Экспортируйте JSON или разбейте правки на два запуска.',
    };
  }

  const res = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${String(pat).trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'formalabpro-bot/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: bodyStr,
  });

  if (res.status === 204 || res.ok) {
    return { ok: true, status: res.status };
  }

  let details = '';
  try {
    details = await res.text();
  } catch {
    details = res.statusText;
  }
  return {
    ok: false,
    code: `HTTP_${res.status}`,
    error: `GitHub API (${res.status}): ${details.slice(0, 180)}`,
  };
}
