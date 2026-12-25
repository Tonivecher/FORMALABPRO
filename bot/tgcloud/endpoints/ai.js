import { db, EndpointError } from 'sdk';
import { guestBriefs } from '../schema.js';
import { canManageGallery, ensureUser, ROLES } from '../lib/auth.js';
import { generateGalleryCopy, parseIncomingTz } from '../lib/ai.js';
import { cleanPlain, nowSec } from '../lib/html.js';

export default async function (input, ctx) {
  const tgUser = ctx?.initData?.user;
  if (!tgUser?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  const user = await ensureUser(tgUser);

  const action = String(input?.action || '');
  if (action === 'guest_brief') {
    if (user.role === ROLES.BLOCKED) throw new EndpointError('Forbidden', { code: 'FORBIDDEN' });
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

  if (action === 'gallery_copy') {
    return await generateGalleryCopy({
      notes: input?.notes || '',
      title: input?.title || '',
      category: input?.category || '',
      materials: input?.materials || '',
    });
  }
  if (action === 'parse_tz') {
    return await parseIncomingTz({ text: String(input?.text || '') });
  }
  throw new EndpointError('Unknown ai action', { code: 'INVALID_ACTION' });
}
