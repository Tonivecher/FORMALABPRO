// Standalone VPS runtime implementation of the 'sdk' module used by bot/tgcloud/.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createDb } from './sdk-db.mjs';

const DB_PATH = process.env.BOT_SQLITE_PATH || '/var/lib/formalab-worker/bot.sqlite';
mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const sqlite = new DatabaseSync(DB_PATH);
sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
sqlite.exec('CREATE TABLE IF NOT EXISTS "__kv" ("key" TEXT PRIMARY KEY, "val" TEXT NOT NULL, "expires_at" INTEGER)');
const kvCols = sqlite.prepare('PRAGMA table_info("__kv")').all();
if (!kvCols.some((c) => c.name === 'expires_at')) {
  sqlite.exec('ALTER TABLE "__kv" ADD COLUMN "expires_at" INTEGER');
}

export const db = createDb(sqlite);

export class EndpointError extends Error {
  constructor(message, opts = {}) {
    super(String(message || 'Endpoint error'));
    this.name = 'EndpointError';
    this.code = opts.code || 'ENDPOINT_ERROR';
    this.status = opts.status || (this.code === 'UNAUTHORIZED' ? 401 : this.code === 'FORBIDDEN' ? 403 : 400);
  }
}

export class InputFile {
  constructor(bytes, filename = 'file.bin', opts = {}) {
    this.bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    this.filename = filename;
    this.type = opts.type || 'application/octet-stream';
  }
}

export const kv = {
  async get(key) {
    const k = String(key);
    const row = sqlite.prepare('SELECT "val", "expires_at" FROM "__kv" WHERE "key" = ?').get(k);
    if (!row) return undefined;
    if (row.expires_at != null && Number(row.expires_at) <= Math.floor(Date.now() / 1000)) {
      sqlite.prepare('DELETE FROM "__kv" WHERE "key" = ?').run(k);
      return undefined;
    }
    try { return JSON.parse(row.val); } catch { return row.val; }
  },
  async getMany(keys) {
    const out = [];
    for (const k of keys || []) {
      out.push(await kv.get(k));
    }
    return out;
  },
  async set(key, value, opts = {}) {
    const ttl = Number(opts?.ttl || 0);
    const expiresAt = Number.isFinite(ttl) && ttl > 0
      ? Math.floor(Date.now() / 1000) + Math.floor(ttl)
      : null;
    sqlite
      .prepare('INSERT INTO "__kv" ("key", "val", "expires_at") VALUES (?, ?, ?) ON CONFLICT("key") DO UPDATE SET "val" = excluded."val", "expires_at" = excluded."expires_at"')
      .run(String(key), JSON.stringify(value), expiresAt);
  },
  async delete(key) {
    sqlite.prepare('DELETE FROM "__kv" WHERE "key" = ?').run(String(key));
  },
};

const memCache = new Map();
export const cache = {
  async add(key, value, opts = {}) {
    const now = Date.now();
    const existing = memCache.get(key);
    if (existing && existing.exp > now) return false;
    const ttlMs = Math.max(1, Number(opts.ttl || 60)) * 1000;
    memCache.set(key, { value, exp: now + ttlMs });
    return true;
  },
  async get(key) {
    const item = memCache.get(key);
    if (!item) return undefined;
    if (item.exp <= Date.now()) {
      memCache.delete(key);
      return undefined;
    }
    return item.value;
  },
  async set(key, value, opts = {}) {
    const ttlMs = Math.max(1, Number(opts.ttl || 60)) * 1000;
    memCache.set(key, { value, exp: Date.now() + ttlMs });
  },
  async delete(key) {
    memCache.delete(key);
  },
};

const taskRegistry = new Map();
export function registerTask(name, fn) {
  taskRegistry.set(name, fn);
}

export const tasks = {
  async enqueue(name, payload, opts = {}) {
    const delayMs = Math.max(0, Number(opts.delay || 0)) * 1000;
    setTimeout(async () => {
      const fn = taskRegistry.get(name);
      if (!fn) {
        console.error(`[tasks] Task not registered: ${name}`);
        return;
      }
      try {
        await fn(payload);
      } catch (err) {
        console.error(`[tasks] Task ${name} failed:`, err);
      }
    }, delayMs);
    return { queued: true, name };
  },
};

export const fetch = globalThis.fetch.bind(globalThis);

function getBotToken() {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not set');
  return token;
}

async function callTelegramApi(method, params = {}) {
  const token = getBotToken();
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const hasFile = Object.values(params).some((v) => v instanceof InputFile);

  const timeoutMs = method === 'getUpdates'
    ? Math.max(35_000, (Number(params?.timeout || 25) + 15) * 1000)
    : 30_000;
  let res;
  if (hasFile) {
    const form = new FormData();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      if (v instanceof InputFile) {
        form.append(k, new Blob([v.bytes], { type: v.type }), v.filename);
      } else if (typeof v === 'object') {
        form.append(k, JSON.stringify(v));
      } else {
        form.append(k, String(v));
      }
    }
    res = await globalThis.fetch(url, { method: 'POST', body: form, signal: AbortSignal.timeout(timeoutMs) });
  } else {
    res = await globalThis.fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeoutMs),
    });
  }

  const data = await res.json().catch(() => ({ ok: false, error_code: res.status, description: res.statusText }));
  if (!data.ok) {
    const err = new Error(data.description || `Telegram API error (${data.error_code || res.status})`);
    err.code = data.error_code || res.status;
    err.description = data.description || '';
    throw err;
  }
  return data.result;
}

export const api = new Proxy(
  {
    async getFileContent(fileId) {
      const meta = await callTelegramApi('getFile', { file_id: String(fileId) });
      if (!meta?.file_path) throw new Error('Telegram getFile returned no file_path');
      const token = getBotToken();
      const resp = await globalThis.fetch(`https://api.telegram.org/file/bot${token}/${meta.file_path}`, {
        signal: AbortSignal.timeout(45_000),
      });
      if (!resp.ok) throw new Error(`Telegram file download HTTP ${resp.status}`);
      return new Uint8Array(await resp.arrayBuffer());
    },
  },
  {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'symbol' || prop === 'then') return undefined;
      return (params) => callTelegramApi(String(prop), params || {});
    },
  },
);
