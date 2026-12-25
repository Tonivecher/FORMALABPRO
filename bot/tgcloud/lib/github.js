import { db, fetch, kv } from 'sdk';
import { asc, eq } from 'sdk/db';
import { galleryCache } from '../schema.js';
import { DEFAULT_GITHUB_REPO, GALLERY_SEED } from './config.js';
import { isValidHttpsUrl, nowSec, utf8ByteLength } from './html.js';

export async function getRepoSlug() {
  const configured = await kv.get('config:github_repo');
  if (typeof configured === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(configured.trim())) {
    return configured.trim();
  }
  return DEFAULT_GITHUB_REPO;
}

export async function getWorkerConfig() {
  const [url, token] = await kv.getMany(['config:worker_url', 'secret:worker_token']);
  const rawUrl = typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
  const isLocal = /^http:\/\/127\.0\.0\.1(?::\d+)?$/i.test(rawUrl);
  const cleanUrl = isValidHttpsUrl(rawUrl) || isLocal ? rawUrl : '';
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  return { url: cleanUrl, token: cleanToken, configured: Boolean(cleanUrl && cleanToken) };
}

export async function getIntegrationStatus() {
  const [workerUrl, workerToken, ghPat, aiKey, searchKey, aiProvider, aiModel, aiBase, repo] = await kv.getMany([
    'config:worker_url',
    'secret:worker_token',
    'secret:github_pat',
    'secret:ai_api_key',
    'secret:search_api_key',
    'config:ai_provider',
    'config:ai_model',
    'config:ai_base',
    'config:github_repo',
  ]);
  const cleanWorkerUrl = typeof workerUrl === 'string' && workerUrl.trim() ? workerUrl.trim() : 'https://api.formalabpro.tech';
  return {
    workerConfigured: Boolean(workerUrl && workerToken),
    workerUrl: cleanWorkerUrl,
    githubConfigured: Boolean(ghPat),
    githubRepo: typeof repo === 'string' && repo.trim() ? repo.trim() : DEFAULT_GITHUB_REPO,
    aiConfigured: Boolean(aiKey),
    searchApiConfigured: Boolean(searchKey),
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

async function replaceGalleryCache(items) {
  const ts = nowSec();
  const liveIds = new Set();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || !item.id) continue;
    const id = String(item.id);
    liveIds.add(id);
    await db
      .insert(galleryCache)
      .values({
        id,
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
          hidden: false,
          syncedAt: ts,
        },
      })
      .run();
  }
  const existing = await db.select({ id: galleryCache.id }).from(galleryCache).all();
  for (const row of existing) {
    if (!liveIds.has(row.id)) {
      await db.delete(galleryCache).where(eq(galleryCache.id, row.id)).run();
    }
  }
}

export async function syncGalleryFromGitHub() {
  const worker = await getWorkerConfig();
  if (worker.configured) {
    const res = await fetch(`${worker.url}/api/gallery`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${worker.token}`,
        'User-Agent': 'formalabpro-bot/1.0',
      },
    });
    if (!res.ok) {
      return { ok: false, error: `Сервер FORMALAB вернул HTTP ${res.status}` };
    }
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    if (!items.length) {
      return { ok: false, error: 'Сервер вернул пустой список галереи.' };
    }
    await replaceGalleryCache(items);
    return { ok: true, count: items.length, source: 'vps' };
  }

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
  await replaceGalleryCache(items);
  return { ok: true, count: items.length, source: 'github' };
}

export async function dispatchWorkflow(eventType, clientPayload) {
  // Primary path: direct HTTPS call to FORMALAB Timeweb VPS worker (zero GitHub dependency).
  const worker = await getWorkerConfig();
  if (worker.configured) {
    const endpointPath =
      eventType === 'gallery_publish'
        ? '/api/gallery/publish'
        : eventType === 'kp_generate'
          ? '/api/kp/generate'
          : null;
    if (!endpointPath) {
      return { ok: false, code: 'UNKNOWN_EVENT', error: `Неизвестная задача: ${eventType}` };
    }

    const res = await fetch(`${worker.url}${endpointPath}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${worker.token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'formalabpro-bot/1.0',
      },
      body: JSON.stringify(clientPayload),
    });

    if (res.ok) {
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      return { ok: true, status: res.status, backend: 'vps', jobId: data?.job_id || '' };
    }

    let details = '';
    try {
      details = await res.text();
    } catch {
      details = res.statusText;
    }
    return {
      ok: false,
      code: `VPS_HTTP_${res.status}`,
      error: `Сервер FORMALAB (${res.status}): ${details.slice(0, 180)}`,
    };
  }

  // Optional fallback: GitHub repository_dispatch.
  const pat = await kv.get('secret:github_pat', { consistent: true });
  if (!pat) {
    return {
      ok: false,
      code: 'NO_BACKEND',
      error: 'Сервер сборки не настроен. Проверьте ключ сервера в FORMALAB Studio → Ключи.',
    };
  }
  const repo = await getRepoSlug();
  const bodyObj = { event_type: eventType, client_payload: clientPayload };
  const bodyStr = JSON.stringify(bodyObj);
  if (utf8ByteLength(bodyStr) > 62000) {
    return {
      ok: false,
      code: 'PAYLOAD_TOO_LARGE',
      error: 'Пакет данных превышает лимит GitHub repository_dispatch (62 КБ).',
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
    return { ok: true, status: res.status, backend: 'github' };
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
