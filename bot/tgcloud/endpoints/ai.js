import { cache, db, EndpointError, fetch } from 'sdk';
import { guestBriefs } from '../schema.js';
import { canManageGallery, canManageKp, ensureUser, isOwner, ROLES } from '../lib/auth.js';
import {
  dispatchLocalAi,
  fetchLocalAiJob,
  generateGalleryCopy,
  hasCloudAiKey,
  parseIncomingTz,
} from '../lib/ai.js';
import { getWorkerConfig } from '../lib/github.js';
import { cleanPlain, nowSec } from '../lib/html.js';

export default async function (input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  const user = await ensureUser(tgUser);

  const action = String(input?.action || '');
  if (action === 'guest_brief') {
    if (user.role === ROLES.BLOCKED) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });
    const allowed = await cache.add(`brief_rl:${tgUser.id}`, 1, { ttl: 60 });
    if (!allowed) {
      throw new EndpointError('Слишком частая отправка. Повторите через минуту.', { code: 'RATE_LIMITED', status: 429 });
    }
    await db
      .insert(guestBriefs)
      .values({
        tgId: tgUser.id,
        name: cleanPlain(input?.name || tgUser.first_name || 'Гость', 80),
        contact: cleanPlain(input?.contact || (tgUser.username ? `@${tgUser.username}` : ''), 80),
        segment: cleanPlain(input?.segment || 'private', 40),
        summary: cleanPlain(input?.summary || '', 1200),
        status: 'new',
        createdAt: nowSec(),
      })
      .run();
    return { ok: true };
  }

  if (!canManageGallery(user.role)) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });

  if (action === 'worker_health') {
    const w = await getWorkerConfig();
    if (!w.configured) return { ok: false };
    try {
      const res = await fetch(`${w.url}/health`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${w.token}`,
          'User-Agent': 'formalabpro-bot/1.0',
        },
      });
      if (!res.ok) return { ok: false };
      return await res.json();
    } catch {
      return { ok: false };
    }
  }

  if (action === 'poll_job') {
    const jobId = String(input?.jobId || '').trim();
    if (!jobId) throw new EndpointError('Missing jobId', { code: 'VALIDATION_ERROR' });
    const job = await fetchLocalAiJob(jobId);
    if (
      job?.ok !== false &&
      job?.meta?.owner_tg_id != null &&
      Number(job.meta.owner_tg_id) !== Number(tgUser.id) &&
      !isOwner(user.role)
    ) {
      throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });
    }
    if (job?.kind === 'parse_tz' && !canManageKp(user.role)) {
      throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });
    }
    return job;
  }

  if (action === 'gallery_copy') {
    if (!(await hasCloudAiKey())) {
      const d = await dispatchLocalAi('gallery-copy', {
        notes: input?.notes || '',
        title: input?.title || '',
        category: input?.category || '',
        materials: input?.materials || '',
        meta: { owner_tg_id: Number(tgUser.id) },
      });
      if (d.ok) return { async: true, jobId: d.jobId };
    }
    return await generateGalleryCopy({
      notes: input?.notes || '',
      title: input?.title || '',
      category: input?.category || '',
      materials: input?.materials || '',
    });
  }

  if (action === 'parse_tz') {
    if (!canManageKp(user.role)) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });
    if (!(await hasCloudAiKey())) {
      const d = await dispatchLocalAi('parse-tz', {
        text: String(input?.text || ''),
        filename: String(input?.filename || 'studio-tz.txt'),
        meta: { owner_tg_id: Number(tgUser.id) },
      });
      if (d.ok) return { async: true, jobId: d.jobId };
    }
    return await parseIncomingTz({ text: String(input?.text || '') });
  }

  throw new EndpointError('Unknown ai action', { code: 'INVALID_ACTION' });
}
