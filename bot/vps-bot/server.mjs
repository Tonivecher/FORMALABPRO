#!/usr/bin/env node
// FORMALAB PRO Standalone Telegram Bot & Mini App API server for Timeweb VPS.
// Zero tgcloud dependency — runs bot/tgcloud handlers & endpoints directly on Node 22 + SQLite.
import './register-loader.mjs';

import crypto from 'node:crypto';
import http from 'node:http';

const HOST = process.env.BOT_HOST || '127.0.0.1';
const PORT = Number(process.env.BOT_PORT || 8788);
const BOT_MODE = (process.env.BOT_MODE || 'polling').trim().toLowerCase();
const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
const WORKER_URL = (process.env.WORKER_INTERNAL_URL || 'http://127.0.0.1:8787').trim();
const WORKER_SECRET = (process.env.WORKER_SECRET || '').trim();
const OWNER_IDS = (process.env.BOT_OWNER_IDS || '')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n) && n > 0);

// Dynamic imports so register-loader hooks intercept 'sdk' and 'sdk/db'
const { sqlite, db, kv, api, registerTask, EndpointError } = await import('sdk');
const { ensureTables } = await import('./sdk-db.mjs');
const schema = await import('../tgcloud/schema.js');

ensureTables(sqlite, schema);

// Auto-link internal worker & seed owner IDs into SQLite on boot
if (WORKER_URL && WORKER_SECRET) {
  await kv.set('config:worker_url', WORKER_URL);
  await kv.set('secret:worker_token', WORKER_SECRET);
}
const nowSec = Math.floor(Date.now() / 1000);
for (const tgId of OWNER_IDS) {
  await db
    .insert(schema.users)
    .values({
      tgId,
      username: null,
      firstName: 'Owner',
      lastName: null,
      role: 'owner',
      approvalMsgId: null,
      createdAt: nowSec,
      updatedAt: nowSec,
    })
    .onConflictDoNothing({ target: schema.users.tgId })
    .run();
}

const { default: handleMessage } = await import('../tgcloud/handlers/message.js');
const { default: handleCallbackQuery } = await import('../tgcloud/handlers/callback_query.js');
const { default: flushAlbum } = await import('../tgcloud/tasks/flushAlbum.js');
registerTask('flushAlbum', flushAlbum);

const endpoints = {
  bootstrap: (await import('../tgcloud/endpoints/bootstrap.js')).default,
  gallery: (await import('../tgcloud/endpoints/gallery.js')).default,
  kp: (await import('../tgcloud/endpoints/kp.js')).default,
  prices: (await import('../tgcloud/endpoints/prices.js')).default,
  settings: (await import('../tgcloud/endpoints/settings.js')).default,
  ai: (await import('../tgcloud/endpoints/ai.js')).default,
};

function verifyTelegramInitData(initDataRaw) {
  if (!initDataRaw || !BOT_TOKEN) return null;
  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash');
  if (!hash) return null;

  const entries = [];
  for (const [k, v] of params.entries()) {
    if (k !== 'hash') entries.push([k, v]);
  }
  entries.sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const computed = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const authDate = Number(params.get('auth_date') || 0);
  const maxAgeSec = Math.max(60, Number(process.env.INIT_DATA_MAX_AGE_SEC || 86400));
  if (!Number.isFinite(authDate) || authDate <= 0 || Math.abs(Math.floor(Date.now() / 1000) - authDate) > maxAgeSec) {
    return null;
  }

  let user = null;
  const userStr = params.get('user');
  if (userStr) {
    try { user = JSON.parse(userStr); } catch { return null; }
  }
  if (!user?.id) return null;
  return { user, authDate, queryId: params.get('query_id') || null };
}

function sendJson(res, status, obj) {
  const raw = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(raw.length),
  });
  res.end(raw);
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.setTimeout(15_000, () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/studio-api/health') {
    return sendJson(res, 200, {
      ok: true,
      service: 'formalab-bot',
      mode: 'vps-standalone',
      owners: OWNER_IDS.length,
    });
  }

  if (req.method === 'POST' && urlPath === '/telegram/webhook') {
    if (BOT_MODE !== 'webhook') {
      return sendJson(res, 404, { ok: false, error: 'Webhook disabled' });
    }
    if (!WEBHOOK_SECRET) {
      return sendJson(res, 503, { ok: false, error: 'Webhook secret not configured' });
    }
    const hdr = String(req.headers['x-telegram-bot-api-secret-token'] || '');
    const a = Buffer.from(hdr);
    const b = Buffer.from(WEBHOOK_SECRET);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return sendJson(res, 403, { ok: false, error: 'Invalid secret token' });
    }
    let update;
    try {
      update = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: 'Bad JSON' });
    }

    // Respond 200 immediately so Telegram never retries long handlers
    sendJson(res, 200, { ok: true });

    setImmediate(async () => {
      try {
        if (update?.message) {
          await handleMessage(update.message);
        } else if (update?.callback_query) {
          await handleCallbackQuery(update.callback_query);
        }
      } catch (err) {
        console.error('[webhook handler error]', err?.stack || err);
      }
    });
    return;
  }

  if (req.method === 'POST' && urlPath.startsWith('/studio-api/')) {
    const name = urlPath.slice('/studio-api/'.length).replace(/\/+$/, '');
    const fn = endpoints[name];
    if (!fn) {
      return sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${name}` });
    }
    const initDataRaw = String(req.headers['x-telegram-init-data'] || '');
    const initData = verifyTelegramInitData(initDataRaw);
    if (!initData) {
      return sendJson(res, 401, { ok: false, error: 'Invalid Telegram initData signature' });
    }
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Bad JSON body' });
    }
    try {
      const result = await fn(body, { initData });
      return sendJson(res, 200, { ok: true, result });
    } catch (err) {
      if (err instanceof EndpointError) {
        return sendJson(res, err.status || 400, { ok: false, code: err.code, error: err.message });
      }
      console.error(`[studio-api/${name} error]`, err?.stack || err);
      return sendJson(res, 500, { ok: false, error: 'Internal server error' });
    }
  }

  return sendJson(res, 404, { ok: false, error: 'Not found' });
});

function describeMessageForLog(msg) {
  if (typeof msg?.text === 'string') {
    const trimmed = msg.text.trim();
    const parts = trimmed.split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase().split('@')[0];
    if (cmd === '/config') {
      const key = (parts[1] || 'status').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32) || 'status';
      return `[cmd:/config key=${key} <redacted>]`;
    }
    if (cmd === '/claim') {
      return '[cmd:/claim <redacted>]';
    }
    if (cmd.startsWith('/')) {
      return `[cmd:${cmd.slice(0, 32)}]`;
    }
    return `[text len=${trimmed.length}]`;
  }
  if (msg?.photo) return '[photo]';
  if (msg?.voice) return '[voice]';
  if (msg?.document) return '[doc]';
  return '[other]';
}

let shuttingDown = false;

async function processUpdate(update) {
  try {
    if (update?.message) {
      console.log(`[update] message from ${update.message.from?.id}: ${describeMessageForLog(update.message)}`);
      await handleMessage(update.message);
    } else if (update?.callback_query) {
      console.log(`[update] callback_query from ${update.callback_query.from?.id}: ${update.callback_query.data}`);
      await handleCallbackQuery(update.callback_query);
    }
  } catch (err) {
    console.error('[update handler error]', err?.stack || err);
  }
}

async function startPollingLoop() {
  try {
    await api.deleteWebhook({ drop_pending_updates: false });
    console.log('[polling] Webhook deleted, starting outbound getUpdates loop');
  } catch (err) {
    console.error('[polling] deleteWebhook warning:', err?.message || err);
  }

  let offset = Number((await kv.get('sys:poll_offset')) || 0);
  while (!shuttingDown) {
    try {
      const updates = await api.getUpdates({
        offset,
        timeout: 25,
        allowed_updates: ['message', 'callback_query'],
      });
      if (Array.isArray(updates) && updates.length > 0) {
        for (const upd of updates) {
          if (typeof upd.update_id === 'number' && upd.update_id >= offset) {
            offset = upd.update_id + 1;
          }
          // Dispatch non-blocking so long handlers never stall subsequent updates
          setImmediate(() => {
            void processUpdate(upd);
          });
        }
        await kv.set('sys:poll_offset', offset);
      }
    } catch (err) {
      if (shuttingDown) break;
      console.error('[polling] getUpdates error:', err?.message || err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[shutdown] Received ${signal}, closing server and SQLite...`);
  server.close(() => {
    try {
      sqlite.close();
    } catch {
      // Ignore close error on exit.
    }
    process.exit(0);
  });
  setTimeout(() => {
    try {
      sqlite.close();
    } catch {
      // Ignore close error on forced exit.
    }
    process.exit(0);
  }, 5000).unref();
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

server.listen(PORT, HOST, () => {
  console.log(`FORMALAB standalone bot listening on http://${HOST}:${PORT} (mode=${BOT_MODE})`);
  if (BOT_MODE !== 'webhook') {
    void startPollingLoop();
  }
});
