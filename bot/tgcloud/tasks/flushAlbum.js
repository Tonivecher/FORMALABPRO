import { db } from 'sdk';
import { and, asc, eq } from 'sdk/db';
import { albumBuffer } from '../schema.js';
import { showPhotoRoutingMenu } from '../lib/galleryFlow.js';

export default async function (input) {
  const mediaGroupId = String(input?.mediaGroupId || '');
  const chatId = Number(input?.chatId || 0);
  const tgId = Number(input?.tgId || 0);
  if (!mediaGroupId || !chatId || !tgId) return;

  const rows = await db
    .select()
    .from(albumBuffer)
    .where(and(eq(albumBuffer.mediaGroupId, mediaGroupId), eq(albumBuffer.flushed, false)))
    .orderBy(asc(albumBuffer.messageId))
    .all();

  if (!rows.length) return;

  await db
    .update(albumBuffer)
    .set({ flushed: true })
    .where(and(eq(albumBuffer.mediaGroupId, mediaGroupId), eq(albumBuffer.flushed, false)))
    .run();

  const photos = rows.map((r) => ({
    fileId: r.fileId,
    width: r.width || 0,
    height: r.height || 0,
  }));
  const caption = rows.find((r) => r.caption)?.caption || '';

  await showPhotoRoutingMenu(chatId, tgId, photos, caption);
}
