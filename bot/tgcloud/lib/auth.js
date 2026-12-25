import { db, kv } from 'sdk';
import { eq } from 'sdk/db';
import { users } from '../schema.js';
import { STUDIO, SITE_URL } from './config.js';
import { btn, escHtml, nowSec, urlBtn } from './html.js';
import { buildReplyMarkup, sendHtml } from './tg.js';

export const ROLES = {
  OWNER: 'owner',
  FULL: 'approved_full',
  GALLERY: 'approved_gallery',
  PENDING: 'pending',
  BLOCKED: 'blocked',
};

export function isOwner(role) {
  return role === ROLES.OWNER;
}

export function canManageKp(role) {
  return role === ROLES.OWNER || role === ROLES.FULL;
}

export function canManageGallery(role) {
  return role === ROLES.OWNER || role === ROLES.FULL || role === ROLES.GALLERY;
}

export function roleLabel(role) {
  if (role === ROLES.OWNER) return 'Владелец';
  if (role === ROLES.FULL) return 'Полный доступ';
  if (role === ROLES.GALLERY) return 'Только галерея';
  if (role === ROLES.BLOCKED) return 'Заблокирован';
  return 'Ожидает одобрения';
}

export async function ensureUser(tgUser) {
  const tgId = Number(tgUser?.id);
  if (!Number.isFinite(tgId) || tgId <= 0) return null;

  const existing = await db.select().from(users).where(eq(users.tgId, tgId)).get();
  const ts = nowSec();
  if (existing) {
    const nextUsername = tgUser.username || existing.username || null;
    const nextFirst = tgUser.first_name || existing.firstName || null;
    const nextLast = tgUser.last_name || existing.lastName || null;
    if (
      nextUsername !== existing.username ||
      nextFirst !== existing.firstName ||
      nextLast !== existing.lastName
    ) {
      await db
        .update(users)
        .set({
          username: nextUsername,
          firstName: nextFirst,
          lastName: nextLast,
          updatedAt: ts,
        })
        .where(eq(users.tgId, tgId))
        .run();
    }
    return {
      ...existing,
      username: nextUsername,
      firstName: nextFirst,
      lastName: nextLast,
    };
  }

  const row = {
    tgId,
    username: tgUser.username || null,
    firstName: tgUser.first_name || null,
    lastName: tgUser.last_name || null,
    role: ROLES.PENDING,
    approvalMsgId: null,
    createdAt: ts,
    updatedAt: ts,
  };
  await db.insert(users).values(row).run();
  return row;
}

export async function getUserByTgId(tgId) {
  return await db.select().from(users).where(eq(users.tgId, Number(tgId))).get();
}

export async function getRole(tgId) {
  const row = await getUserByTgId(tgId);
  return row?.role || ROLES.PENDING;
}

export async function setUserRole(tgId, role) {
  const ts = nowSec();
  await db
    .update(users)
    .set({ role, updatedAt: ts })
    .where(eq(users.tgId, Number(tgId)))
    .run();
  return await getUserByTgId(tgId);
}

export async function listOwners() {
  return await db.select().from(users).where(eq(users.role, ROLES.OWNER)).all();
}

export async function listUsers() {
  return await db.select().from(users).all();
}

export function generateClaimCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'FL-';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(Math.random() * chars.length);
    out += chars[idx];
  }
  return out;
}

export async function setClaimCode(customCode) {
  const code = String(customCode || generateClaimCode()).trim().toUpperCase();
  await kv.set('auth:claim_code', code, { ttl: 7 * 86400 });
  return code;
}

export async function redeemClaimCode(tgUser, inputCode) {
  const stored = await kv.get('auth:claim_code', { consistent: true });
  const normalized = String(inputCode || '').trim().toUpperCase();
  if (!stored || !normalized || normalized !== String(stored).trim().toUpperCase()) {
    return { ok: false, error: 'Код доступа недействителен или уже использован.' };
  }
  await ensureUser(tgUser);
  const updated = await setUserRole(tgUser.id, ROLES.OWNER);
  await kv.delete('auth:claim_code');
  return { ok: true, user: updated };
}

export async function sendGuestCard(chatId) {
  const text =
    `<b>${escHtml(STUDIO.name)}</b>\n` +
    `Архитектурная столярная мастерская в Москве.\n\n` +
    `Производим встроенную мебель, кухни с островом, стеновые панели из шпона, барные стойки и оборудование для HoReCa и Retail по чертежам и дизайн-проектам.\n\n` +
    `Адрес цеха: ${escHtml(STUDIO.address)}\n` +
    `Телефон: ${escHtml(STUDIO.phone)}\n` +
    `Почта: ${escHtml(STUDIO.email)}`;

  const kb = buildReplyMarkup([
    [btn('Оставить бриф на расчёт', 'guest:brief', 'success')],
    [urlBtn('Открыть сайт formalabpro.tech', SITE_URL)],
  ]);

  await sendHtml(chatId, text, kb);
}

export async function notifyOwnersAboutPendingUser(userRow) {
  if (!userRow || userRow.approvalMsgId) return;
  const owners = await listOwners();
  if (owners.length === 0) return;

  const fullName = [userRow.firstName, userRow.lastName].filter(Boolean).join(' ') || 'Без имени';
  const usernameLine = userRow.username ? `@${escHtml(userRow.username)}` : 'без username';
  const cardHtml =
    `<b>Запрос доступа к @formalabbot</b>\n\n` +
    `Пользователь: <b>${escHtml(fullName)}</b> (${usernameLine})\n` +
    `Telegram ID: <code>${escHtml(userRow.tgId)}</code>\n\n` +
    `Выберите уровень доступа. Гость не видит цены, прайсы и кнопки управления сайтом.`;

  const kb = buildReplyMarkup([
    [btn('Полный доступ', `auth:set:${userRow.tgId}:approved_full`, 'success')],
    [btn('Только галерея', `auth:set:${userRow.tgId}:approved_gallery`, 'primary')],
    [btn('Заблокировать', `auth:set:${userRow.tgId}:blocked`, 'danger')],
  ]);

  let sentMsgId = null;
  for (const owner of owners) {
    try {
      const msg = await sendHtml(owner.tgId, cardHtml, kb);
      if (msg && msg.message_id && !sentMsgId) sentMsgId = msg.message_id;
    } catch {
      // Owner may not have opened a chat yet.
    }
  }

  if (sentMsgId) {
    await db
      .update(users)
      .set({ approvalMsgId: sentMsgId, updatedAt: nowSec() })
      .where(eq(users.tgId, Number(userRow.tgId)))
      .run();
  }
}
