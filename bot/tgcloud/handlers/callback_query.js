import {
  canManageGallery,
  canManageKp,
  ensureUser,
  isOwner,
  ROLES,
  sendGuestCard,
  setUserRole,
  roleLabel,
} from '../lib/auth.js';
import { handleGalleryCallback, showGalleryMenu } from '../lib/galleryFlow.js';
import { handleKpCallback, showKpMenu } from '../lib/kpFlow.js';
import { handlePriceCallback, showPricesMenu } from '../lib/pricesFlow.js';
import { btn, escHtml } from '../lib/html.js';
import { popNav, setState } from '../lib/nav.js';
import { buildReplyMarkup, editHtml, safeAnswer, safeDelete, sendHtml } from '../lib/tg.js';
import { showDraftsScreen, showOwnerHome } from './message.js';

export default async function (cq) {
  if (!cq || !cq.from) return;
  const data = String(cq.data || '');
  const chatId = cq.message?.chat?.id;
  const msgId = cq.message?.message_id;
  const tgId = cq.from.id;

  await safeAnswer(cq.id);
  const userRow = await ensureUser(cq.from);
  const role = userRow?.role || ROLES.PENDING;

  if (data === 'msg:hide' && chatId && msgId) {
    await safeDelete(chatId, msgId);
    return;
  }

  // Guest-accessible callbacks.
  if (data === 'guest:card') {
    await sendGuestCard(chatId);
    return;
  }
  if (data === 'guest:brief') {
    await setState(tgId, { flow: 'guest_brief', step: 'message', data: {} });
    await sendHtml(
      chatId,
      '<b>Оставьте краткий бриф</b>\n\nНапишите в одном сообщении: что нужно изготовить, город, примерные сроки и удобный контакт (телефон или @username).',
      buildReplyMarkup([[btn('Отмена', 'guest:card')]]),
    );
    return;
  }

  if (role === ROLES.PENDING || role === ROLES.BLOCKED) {
    return;
  }

  // Owner approval actions.
  if (data.startsWith('auth:set:')) {
    if (!isOwner(role)) return;
    const [, , targetIdStr, nextRole] = data.split(':');
    const targetId = Number(targetIdStr);
    if (!targetId || ![ROLES.FULL, ROLES.GALLERY, ROLES.BLOCKED].includes(nextRole)) return;
    await setUserRole(targetId, nextRole);
    await editHtml(
      chatId,
      msgId,
      `Пользователю <code>${targetId}</code> назначена роль: <b>${escHtml(roleLabel(nextRole))}</b>.`,
    );
    if (nextRole !== ROLES.BLOCKED) {
      await sendHtml(
        targetId,
        `Доступ к @formalabbot открыт. Ваша роль: <b>${escHtml(roleLabel(nextRole))}</b>. Нажмите /start для запуска.`,
      ).catch(() => {});
    }
    return;
  }

  // Navigation stack.
  if (data === 'menu:home') {
    await showOwnerHome(chatId, tgId, role);
    return;
  }
  if (data === 'menu:drafts') {
    await showDraftsScreen(chatId, tgId);
    return;
  }
  if (data === 'nav:back') {
    const prev = await popNav(tgId);
    if (prev.screen === 'gallery:menu' && canManageGallery(role)) await showGalleryMenu(chatId, tgId, msgId);
    else if (prev.screen === 'kp:menu' && canManageKp(role)) await showKpMenu(chatId, tgId, msgId);
    else if (prev.screen === 'prices:menu' && canManageKp(role)) await showPricesMenu(chatId, tgId, msgId);
    else await showOwnerHome(chatId, tgId, role);
    return;
  }

  if (data.startsWith('gal:') || data.startsWith('photo:')) {
    if (!canManageGallery(role)) return;
    if (data === 'photo:attach_kp') {
      if (!canManageKp(role)) {
        await sendHtml(chatId, 'Для работы с КП нужен полный доступ.');
        return;
      }
      await showKpMenu(chatId, tgId, msgId);
      return;
    }
    await handleGalleryCallback(cq, data, role);
    return;
  }

  if (data.startsWith('kp:')) {
    if (!canManageKp(role)) return;
    await handleKpCallback(cq, data);
    return;
  }

  if (data.startsWith('price:')) {
    if (!canManageKp(role)) return;
    await handlePriceCallback(cq, data);
  }
}
