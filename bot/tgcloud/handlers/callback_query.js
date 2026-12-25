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
import { fetchLocalAiJob } from '../lib/ai.js';
import { applyLocalGalleryCopy, generateAndPreviewDraft, handleGalleryCallback, showGalleryMenu } from '../lib/galleryFlow.js';
import { applyLocalTzResult, handleIncomingTzInput, handleKpCallback, handleKpTextStep, showKpMenu, startQuickKpFromText } from '../lib/kpFlow.js';
import { detectKpIntent } from '../lib/quickKp.js';
import { handlePriceCallback, showPricesMenu } from '../lib/pricesFlow.js';
import { btn, escHtml } from '../lib/html.js';
import { getState, popNav, setState } from '../lib/nav.js';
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
    if (!targetId || targetId === Number(tgId) || ![ROLES.FULL, ROLES.GALLERY, ROLES.BLOCKED].includes(nextRole)) return;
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

  if (data.startsWith('ai:apply:')) {
    const jobId = data.slice('ai:apply:'.length);
    const job = await fetchLocalAiJob(jobId);
    if (!job.ok || job.status !== 'done' || !job.result) {
      await sendHtml(chatId, `Результат AI ещё не готов или не найден (${escHtml(job.error || job.status || 'ошибка')}).`);
      return;
    }
    if (job.meta?.owner_tg_id != null && Number(job.meta.owner_tg_id) !== Number(tgId) && !isOwner(role)) {
      await sendHtml(chatId, 'Нет доступа к этому результату AI.');
      return;
    }
    if (job.kind === 'gallery_copy') {
      if (!canManageGallery(role)) return;
      await applyLocalGalleryCopy(chatId, tgId, jobId, msgId);
      return;
    }
    if (job.kind === 'parse_tz') {
      if (!canManageKp(role)) return;
      await applyLocalTzResult(chatId, tgId, jobId, msgId);
      return;
    }
    if (job.kind === 'transcribe') {
      const text = String(job.result.text || '').trim();
      if (!text) return;
      const st = await getState(tgId);
      if (st.flow === 'gallery_new' && (st.step === 'ask_notes' || st.step === 'ai_waiting')) {
        await generateAndPreviewDraft(chatId, tgId, text, st.data || {});
        return;
      }
      if (st.flow === 'kp_wizard' && canManageKp(role)) {
        await handleKpTextStep(chatId, tgId, st.step, text, st.data);
        return;
      }
      if (canManageKp(role) && detectKpIntent(text)) {
        await startQuickKpFromText(chatId, tgId, text);
        return;
      }
      await sendHtml(
        chatId,
        `<b>Текст расшифровки готов:</b>\n${escHtml(text)}\n\nОтправьте фото кейса или нажмите кнопку ниже, чтобы разобрать текст как ТЗ.`,
        buildReplyMarkup([[btn('Разобрать как ТЗ для КП', `ai:voice_tz:${jobId}`, 'primary')]]),
      );
      return;
    }
    return;
  }

  if (data.startsWith('ai:voice_tz:') || data.startsWith('ai:chat_tz:')) {
    if (!canManageKp(role)) return;
    const jobId = data.split(':').slice(2).join(':');
    const job = await fetchLocalAiJob(jobId);
    if (job?.meta?.owner_tg_id != null && Number(job.meta.owner_tg_id) !== Number(tgId) && !isOwner(role)) {
      await sendHtml(chatId, 'Нет доступа к этому результату AI.');
      return;
    }
    const text = String(job?.result?.original || job?.result?.text || '').trim();
    if (!text) {
      await sendHtml(chatId, 'Не удалось получить исходный текст.');
      return;
    }
    await handleIncomingTzInput(chatId, tgId, { text });
    return;
  }

  if (data.startsWith('gal:') || data.startsWith('photo:')) {
    if (!canManageGallery(role)) return;
    if (data === 'photo:attach_kp') {
      if (!canManageKp(role)) {
        await sendHtml(chatId, 'Для работы с КП нужен полный доступ.');
        return;
      }
      const st = await getState(tgId);
      const firstPhoto = (st.data?.photos || [])[0];
      if (firstPhoto?.fileId) {
        await handleIncomingTzInput(chatId, tgId, {
          fileId: firstPhoto.fileId,
          mimeType: 'image/jpeg',
          filename: 'photo-tz.jpg',
          text: st.data?.caption || '',
        });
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
