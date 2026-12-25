import { db, EndpointError } from 'sdk';
import { desc, eq } from 'sdk/db';
import { galleryCache, galleryPendingOps } from '../schema.js';
import { canManageGallery, ensureUser } from '../lib/auth.js';
import {
  dispatchWorkflow,
  listGalleryItems,
  syncGalleryFromGitHub,
} from '../lib/github.js';
import { nowSec } from '../lib/html.js';

const ALLOWED_GALLERY_OPS = new Set([
  'add_case',
  'update_case',
  'add_slides',
  'replace_cover',
  'reorder',
  'delete_case',
]);
const SAFE_PROJECT_SRC_RE = /^\/projects\/[a-zA-Z0-9._-]+\.webp$/;

function assertSafeProjectSrc(raw) {
  const src = String(raw || '').trim();
  if (!SAFE_PROJECT_SRC_RE.test(src) || src.includes('..')) {
    throw new EndpointError('Некорректный путь изображения', { code: 'VALIDATION_ERROR' });
  }
  return src;
}

function sanitizeMediaSpec(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return null;
  const out = {};
  if (typeof spec.telegram_file_id === 'string' && spec.telegram_file_id.trim()) {
    out.telegram_file_id = spec.telegram_file_id.trim();
  }
  if (spec.src !== undefined) {
    out.src = assertSafeProjectSrc(spec.src);
  }
  if (spec.alt !== undefined) out.alt = String(spec.alt);
  if (spec.caption !== undefined) out.caption = String(spec.caption);
  return Object.keys(out).length > 0 ? out : null;
}

export function sanitizeGalleryOp(rawOp) {
  if (!rawOp || typeof rawOp !== 'object' || Array.isArray(rawOp)) {
    throw new EndpointError('Missing op payload', { code: 'VALIDATION_ERROR' });
  }
  const op = String(rawOp.op || '').trim();
  if (!ALLOWED_GALLERY_OPS.has(op)) {
    throw new EndpointError('Недопустимая операция галереи', { code: 'VALIDATION_ERROR' });
  }

  const out = { op };
  for (const field of ['id', 'title', 'category', 'span', 'description', 'materials', 'task', 'scope', 'result', 'alt', 'cover_file_id']) {
    if (rawOp[field] !== undefined) out[field] = rawOp[field];
  }
  if (typeof rawOp.position === 'number' && Number.isFinite(rawOp.position)) {
    out.position = rawOp.position;
  }
  if (rawOp.image !== undefined) {
    out.image = assertSafeProjectSrc(rawOp.image);
  }
  if (rawOp.cover !== undefined) {
    const cleanCover = sanitizeMediaSpec(rawOp.cover);
    if (cleanCover) out.cover = cleanCover;
  }
  if (Array.isArray(rawOp.slides)) {
    out.slides = rawOp.slides.map(sanitizeMediaSpec).filter(Boolean);
  }
  if (Array.isArray(rawOp.images)) {
    out.images = rawOp.images.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new EndpointError('Некорректный путь изображения', { code: 'VALIDATION_ERROR' });
      }
      const img = { src: assertSafeProjectSrc(item.src) };
      if (item.alt !== undefined) img.alt = String(item.alt);
      if (item.caption !== undefined) img.caption = String(item.caption);
      return img;
    });
  }
  if (Array.isArray(rawOp.ids)) {
    out.ids = rawOp.ids.map((v) => String(v));
  }
  if (rawOp.move && typeof rawOp.move === 'object' && !Array.isArray(rawOp.move)) {
    out.move = {
      id: String(rawOp.move.id || ''),
      direction: String(rawOp.move.direction || ''),
    };
  }
  return out;
}

export default async function (input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  const user = await ensureUser(tgUser);
  if (!canManageGallery(user.role)) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });

  const action = String(input?.action || 'list');

  if (action === 'list') {
    const items = await listGalleryItems({ includeHidden: true });
    const pending = await db
      .select()
      .from(galleryPendingOps)
      .where(eq(galleryPendingOps.ownerTgId, Number(tgUser.id)))
      .orderBy(desc(galleryPendingOps.createdAt))
      .all();
    return { items, pendingCount: pending.length, pendingOps: pending.map((p) => ({ id: p.id, op: p.op, payload: p.payload })) };
  }

  if (action === 'sync') {
    const res = await syncGalleryFromGitHub();
    if (!res.ok) throw new EndpointError(res.error || 'Sync failed', { code: 'SYNC_ERROR' });
    return { ok: true, count: res.count, items: await listGalleryItems({ includeHidden: true }) };
  }

  if (action === 'queue_op') {
    const opObj = sanitizeGalleryOp(input?.op);
    await db
      .insert(galleryPendingOps)
      .values({
        ownerTgId: Number(tgUser.id),
        op: String(opObj.op),
        payload: opObj,
        createdAt: nowSec(),
      })
      .run();

    // Reflect optimistic update in local galleryCache for instant UI feedback.
    if (opObj.op === 'update_case' && opObj.id) {
      const existing = await db.select().from(galleryCache).where(eq(galleryCache.id, String(opObj.id))).get();
      if (existing) {
        const nextPayload = { ...existing.payload };
        for (const f of ['title', 'category', 'span', 'description', 'materials', 'task', 'scope', 'result', 'alt', 'images']) {
          if (opObj[f] !== undefined) nextPayload[f] = opObj[f];
        }
        await db.update(galleryCache).set({ payload: nextPayload, syncedAt: nowSec() }).where(eq(galleryCache.id, String(opObj.id))).run();
      }
    }
    if (opObj.op === 'delete_case' && opObj.id) {
      await db.update(galleryCache).set({ hidden: true, syncedAt: nowSec() }).where(eq(galleryCache.id, String(opObj.id))).run();
    }
    if (opObj.op === 'reorder' && opObj.move?.id) {
      const rows = await listGalleryItems({ includeHidden: true });
      const idx = rows.findIndex((r) => r.id === opObj.move.id);
      if (idx !== -1) {
        const [moved] = rows.splice(idx, 1);
        const dir = opObj.move.direction;
        if (dir === 'top') rows.unshift(moved);
        else if (dir === 'up') rows.splice(Math.max(0, idx - 1), 0, moved);
        else if (dir === 'down') rows.splice(Math.min(rows.length, idx + 1), 0, moved);
        else rows.splice(idx, 0, moved);
        for (let i = 0; i < rows.length; i += 1) {
          await db.update(galleryCache).set({ position: i }).where(eq(galleryCache.id, rows[i].id)).run();
        }
      }
    }

    const pendingCount = await db.$count(galleryPendingOps, eq(galleryPendingOps.ownerTgId, Number(tgUser.id)));
    return { ok: true, pendingCount, items: await listGalleryItems({ includeHidden: true }) };
  }

  if (action === 'clear_queue') {
    await db.delete(galleryPendingOps).where(eq(galleryPendingOps.ownerTgId, Number(tgUser.id))).run();
    return { ok: true, pendingCount: 0 };
  }

  if (action === 'publish') {
    const opsRows = await db
      .select()
      .from(galleryPendingOps)
      .where(eq(galleryPendingOps.ownerTgId, Number(tgUser.id)))
      .orderBy(desc(galleryPendingOps.createdAt))
      .all();
    const ops = [...opsRows].reverse().map((r) => r.payload);
    if (!ops.length) {
      throw new EndpointError('Очередь правок пуста', { code: 'EMPTY_QUEUE' });
    }
    const res = await dispatchWorkflow('gallery_publish', {
      ops,
      notify_chat_id: tgUser.id,
      requested_by: tgUser.id,
      commit_message: `chore(gallery): publish ${ops.length} change(s) from FORMALAB Studio`,
    });
    if (!res.ok) {
      throw new EndpointError(res.error || 'GitHub dispatch failed', { code: res.code || 'DISPATCH_ERROR' });
    }
    await db.delete(galleryPendingOps).where(eq(galleryPendingOps.ownerTgId, Number(tgUser.id))).run();
    return { ok: true, dispatched: ops.length };
  }

  throw new EndpointError('Unknown gallery action', { code: 'INVALID_ACTION' });
}
