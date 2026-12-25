import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const botRoot = path.resolve(__dirname, '..');
const loaderPath = path.join(botRoot, 'vps-bot', 'register-loader.mjs');

function runWithVpsSdk(script, extraEnv = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flp-sec-test-'));
  const dbPath = path.join(tmpDir, 'bot.sqlite');
  try {
    const out = execFileSync(
      process.execPath,
      ['--import', loaderPath, '--input-type=module', '-e', script],
      {
        cwd: botRoot,
        env: { ...process.env, BOT_SQLITE_PATH: dbPath, ...extraEnv },
        encoding: 'utf-8',
      },
    );
    return out.trim();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('vps-bot kv.set honors opts.ttl and removes expired entries', () => {
  runWithVpsSdk(`
    import assert from 'node:assert/strict';
    import { kv, sqlite } from 'sdk';

    await kv.set('alive', { ok: true }, { ttl: 300 });
    assert.deepEqual(await kv.get('alive'), { ok: true });

    await kv.set('expired', 'FL-OLD999', { ttl: 10 });
    sqlite.prepare('UPDATE "__kv" SET "expires_at" = ? WHERE "key" = ?').run(Math.floor(Date.now() / 1000) - 5, 'expired');
    assert.equal(await kv.get('expired'), undefined);
    const row = sqlite.prepare('SELECT "key" FROM "__kv" WHERE "key" = ?').get('expired');
    assert.equal(row, undefined);

    await kv.set('forever', 42);
    assert.equal(await kv.get('forever'), 42);
  `);
});

test('sanitizeGalleryOp strips local_path and rejects unsafe image paths', () => {
  runWithVpsSdk(`
    import assert from 'node:assert/strict';
    import { sanitizeGalleryOp } from './tgcloud/endpoints/gallery.js';

    const clean = sanitizeGalleryOp({
      op: 'add_case',
      title: 'Test case',
      cover: { telegram_file_id: 'AgAC123', local_path: '/etc/passwd', alt: 'Cover' },
      slides: [
        { src: '/projects/case-angle-2.webp', local_path: '/secret.png', caption: 'Angle 2' },
        { telegram_file_id: 'AgAC456', local_file_path: '/etc/shadow' },
        { local_path: '/only-local.png' },
      ],
    });
    assert.equal('local_path' in clean.cover, false);
    assert.equal(clean.cover.telegram_file_id, 'AgAC123');
    assert.equal(clean.slides.length, 2);
    assert.equal('local_path' in clean.slides[0], false);
    assert.equal(clean.slides[0].src, '/projects/case-angle-2.webp');
    assert.equal('local_file_path' in clean.slides[1], false);
    assert.equal(clean.slides[1].telegram_file_id, 'AgAC456');

    for (const badSrc of ['../../etc/passwd.webp', 'https://evil.test/x.webp', 'javascript:alert(1)', '/projects/a/b.webp', '/projects/a..b.webp']) {
      assert.throws(() => sanitizeGalleryOp({ op: 'update_case', id: 'c1', images: [{ src: badSrc }] }));
      assert.throws(() => sanitizeGalleryOp({ op: 'add_case', image: badSrc }));
    }
    assert.throws(() => sanitizeGalleryOp({ op: 'exec_shell' }));
  `);
});

test('endpoints/kp.js enforces session ownership (prevents IDOR)', () => {
  runWithVpsSdk(`
    import assert from 'node:assert/strict';
    import { sqlite, db, EndpointError } from 'sdk';
    import { ensureTables } from './vps-bot/sdk-db.mjs';
    import * as schema from './tgcloud/schema.js';
    import kpEndpoint from './tgcloud/endpoints/kp.js';

    ensureTables(sqlite, schema);
    const ts = Math.floor(Date.now() / 1000);
    await db.insert(schema.users).values({ tgId: 100, role: 'owner', createdAt: ts, updatedAt: ts }).run();
    await db.insert(schema.users).values({ tgId: 200, role: 'approved_full', createdAt: ts, updatedAt: ts }).run();
    await db.insert(schema.users).values({ tgId: 300, role: 'approved_full', createdAt: ts, updatedAt: ts }).run();

    const ownerCtx = { initData: { user: { id: 100, first_name: 'Owner' } } };
    const mgrACtx = { initData: { user: { id: 200, first_name: 'MgrA' } } };
    const mgrBCtx = { initData: { user: { id: 300, first_name: 'MgrB' } } };

    const created = await kpEndpoint({ action: 'create', segment: 'private' }, mgrACtx);
    assert.ok(created.id > 0);

    // Manager A can read own KP.
    const own = await kpEndpoint({ action: 'get', id: created.id }, mgrACtx);
    assert.equal(own.id, created.id);

    // Manager B cannot access, mutate, delete, or build Manager A's KP.
    for (const payload of [
      { action: 'get', id: created.id },
      { action: 'save', id: created.id, draft: created.draft },
      { action: 'duplicate', id: created.id },
      { action: 'delete', id: created.id },
      { action: 'fit_target', id: created.id, targetTotal: 500000 },
      { action: 'build', id: created.id },
      { action: 'send_json', id: created.id },
    ]) {
      await assert.rejects(
        () => kpEndpoint(payload, mgrBCtx),
        (err) => err instanceof EndpointError && err.code === 'FORBIDDEN',
        \`Expected FORBIDDEN for \${payload.action}\`,
      );
    }

    // Owner can access Manager A's KP.
    const asOwner = await kpEndpoint({ action: 'get', id: created.id }, ownerCtx);
    assert.equal(asOwner.id, created.id);
  `);
});

test('endpoints/ai.js enforces role and job ownership checks', () => {
  runWithVpsSdk(`
    import assert from 'node:assert/strict';
    import { sqlite, db, kv, EndpointError } from 'sdk';
    import { ensureTables } from './vps-bot/sdk-db.mjs';
    import * as schema from './tgcloud/schema.js';
    import aiEndpoint from './tgcloud/endpoints/ai.js';

    ensureTables(sqlite, schema);
    const ts = Math.floor(Date.now() / 1000);
    await db.insert(schema.users).values({ tgId: 100, role: 'owner', createdAt: ts, updatedAt: ts }).run();
    await db.insert(schema.users).values({ tgId: 400, role: 'approved_gallery', createdAt: ts, updatedAt: ts }).run();
    await kv.set('config:worker_url', 'http://127.0.0.1:9999');
    await kv.set('secret:worker_token', 'test-token');

    const galCtx = { initData: { user: { id: 400, first_name: 'Gal' } } };
    const ownerCtx = { initData: { user: { id: 100, first_name: 'Owner' } } };

    // approved_gallery cannot call parse_tz.
    await assert.rejects(
      () => aiEndpoint({ action: 'parse_tz', text: 'Шкаф 2000x2800' }, galCtx),
      (err) => err instanceof EndpointError && err.code === 'FORBIDDEN',
    );

    import http from 'node:http';

    // Start ephemeral stub worker HTTP server (sdk.fetch binds globalThis.fetch at load time).
    const stub = http.createServer((req, res) => {
      if (req.url === '/api/ai/job/ai_par_1') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, job_id: 'ai_par_1', kind: 'parse_tz', status: 'done', meta: { owner_tg_id: 100 }, result: { items: [] } }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise((r) => stub.listen(0, '127.0.0.1', r));
    const { port } = stub.address();
    await kv.set('config:worker_url', \`http://127.0.0.1:\${port}\`);

    try {
      await assert.rejects(
        () => aiEndpoint({ action: 'poll_job', jobId: 'ai_par_1' }, galCtx),
        (err) => err instanceof EndpointError && err.code === 'FORBIDDEN',
      );
      const ownerRes = await aiEndpoint({ action: 'poll_job', jobId: 'ai_par_1' }, ownerCtx);
      assert.equal(ownerRes.job_id, 'ai_par_1');
    } finally {
      await new Promise((r) => stub.close(r));
    }

    // guest_brief rate limiting.
    await db.insert(schema.users).values({ tgId: 500, role: 'pending', createdAt: ts, updatedAt: ts }).run();
    const guestCtx = { initData: { user: { id: 500, first_name: 'Guest' } } };
    const first = await aiEndpoint({ action: 'guest_brief', summary: 'First brief' }, guestCtx);
    assert.equal(first.ok, true);
    await assert.rejects(
      () => aiEndpoint({ action: 'guest_brief', summary: 'Spam brief' }, guestCtx),
      (err) => err instanceof EndpointError && err.code === 'RATE_LIMITED' && err.status === 429,
    );
  `);
});
