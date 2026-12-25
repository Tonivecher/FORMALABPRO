import { api, cache, db, kv, tasks } from 'sdk';
import { desc, eq } from 'sdk/db';
import { albumBuffer, galleryDrafts, guestBriefs, kpSessions } from '../schema.js';
import { STUDIO, WEBAPP_URL } from '../lib/config.js';
import {
  canManageGallery,
  canManageKp,
  ensureUser,
  getRole,
  isOwner,
  notifyOwnersAboutPendingUser,
  redeemClaimCode,
  roleLabel,
  ROLES,
  sendGuestCard,
  setClaimCode,
} from '../lib/auth.js';
import { getIntegrationStatus } from '../lib/github.js';
import { dispatchLocalAi, hasCloudAiKey, transcribeVoice } from '../lib/ai.js';
import {
  generateAndPreviewDraft,
  renderDraftPreview,
  showGalleryMenu,
  showPhotoRoutingMenu,
} from '../lib/galleryFlow.js';
import {
  handleIncomingTzInput,
  handleKpTextStep,
  showKpMenu,
  startQuickKpFromText,
} from '../lib/kpFlow.js';
import { detectKpIntent } from '../lib/quickKp.js';
import { handlePriceText, showPricesMenu } from '../lib/pricesFlow.js';
import { btn, cleanPlain, escHtml, isValidHttpsUrl, nowSec, webAppBtn } from '../lib/html.js';
import { getState, navRow, resetState, setState } from '../lib/nav.js';
import { buildReplyMarkup, react, safeDelete, sendHtml } from '../lib/tg.js';

export async function showOwnerHome(chatId, tgId, role) {
  await resetState(tgId);
  // Remove any legacy persistent reply keyboard (old stuck bottom buttons) cleanly.
  const rmMsg = await api.sendMessage({
    chat_id: chatId,
    text: 'Обновляю меню...',
    reply_markup: { remove_keyboard: true },
    disable_notification: true,
  }).catch(() => null);
  if (rmMsg?.message_id) {
    await safeDelete(chatId, rmMsg.message_id);
  }

  const status = await getIntegrationStatus();
  const statusLine = status.workerConfigured
    ? `● Сервер FORMALAB активен · AI: ${status.aiConfigured ? status.aiProvider : 'Qwen3.5 Vision + Whisper'}`
    : '● Сервер сборки не подключён';

  const html =
    `<b>FORMALAB PRO · Студия управления</b>\n` +
    `<code>${escHtml(statusLine)}</code>\n\n` +
    `<b>Быстрые действия прямо в чате:</b>\n` +
    `• Напиши или надиктуй: <i>«кухня 10 м², 3 000 000, с монтажом»</i> — подгоню смету и соберу КП\n` +
    `• Спроси про цены или вообще что угодно (ГОСТы, фурнитуру, курс, ссылку) — найду в интернете без капчи\n` +
    `• Скинь <b>фото или альбом</b> — соберу и выложу кейс на сайт\n` +
    `• Скинь <b>PDF / Excel / Word / фото ТЗ</b> — разберу в смету КП`;

  const rows = [];
  const mainRow = [];
  if (canManageKp(role)) mainRow.push(btn('Новое КП', 'kp:new', 'primary'));
  if (canManageGallery(role)) mainRow.push(btn('Галерея сайта', 'gal:menu', 'primary'));
  if (mainRow.length) rows.push(mainRow);

  const subRow = [];
  if (canManageKp(role)) {
    subRow.push(btn('ТЗ через AI', 'kp:import_tz'));
    subRow.push(btn('Прайс цеха', 'price:menu'));
  }
  subRow.push(btn('Черновики', 'menu:drafts'));
  rows.push(subRow);

  if (isValidHttpsUrl(WEBAPP_URL)) {
    rows.push([webAppBtn('FORMALAB Studio', WEBAPP_URL, 'primary')]);
  }

  await sendHtml(chatId, html, buildReplyMarkup(rows));
}

export async function showDraftsScreen(chatId, tgId) {
  const galDrafts = await db
    .select()
    .from(galleryDrafts)
    .where(eq(galleryDrafts.ownerTgId, Number(tgId)))
    .orderBy(desc(galleryDrafts.updatedAt))
    .limit(5)
    .all();
  const kpList = await db
    .select()
    .from(kpSessions)
    .where(eq(kpSessions.ownerTgId, Number(tgId)))
    .orderBy(desc(kpSessions.updatedAt))
    .limit(5)
    .all();

  const galLines = galDrafts.length
    ? galDrafts.map((d) => `• ${escHtml(d.payload?.title || 'Без названия')} (${escHtml(d.status)})`).join('\n')
    : 'Нет черновиков галереи.';
  const kpLines = kpList.length
    ? kpList.map((k) => `• <code>${escHtml(k.kpNumber)}</code> — ${escHtml(k.title || 'Без названия')} (${escHtml(k.status)})`).join('\n')
    : 'Нет черновиков КП.';

  await sendHtml(
    chatId,
    `<b>Черновики</b>\n\n<b>Галерея:</b>\n${galLines}\n\n<b>КП:</b>\n${kpLines}`,
    buildReplyMarkup([
      [btn('Открыть галерею', 'gal:menu', 'primary'), btn('Открыть КП', 'kp:menu', 'primary')],
      navRow(false),
    ]),
  );
}

async function handleConfigCommand(message, role) {
  const chatId = message.chat.id;
  if (!isOwner(role)) {
    await sendHtml(chatId, 'Команда доступна только владельцу.');
    return;
  }
  const parts = String(message.text || '').trim().split(/\s+/);
  const key = (parts[1] || '').toLowerCase();
  const value = parts.slice(2).join(' ').trim();

  // Immediately delete message carrying a secret.
  if (key && value) {
    await safeDelete(chatId, message.message_id);
  }

  if (!key) {
    const st = await getIntegrationStatus();
    await sendHtml(
      chatId,
      `<b>Интеграции FORMALAB PRO</b>\n\n` +
        `Сервер FORMALAB (VPS): <b>${st.workerConfigured ? 'подключён' : 'не задан'}</b> (<code>${escHtml(st.workerUrl)}</code>)\n` +
        `AI/STT ключ: <b>${st.aiConfigured ? 'задан' : 'не задан'}</b>\n` +
        `AI провайдер / модель: <code>${escHtml(st.aiProvider)} / ${escHtml(st.aiModel)}</code>\n\n` +
        `Задать безопасно (исходное сообщение сразу удалится):\n` +
        `<code>/config worker_url https://api.formalabpro.tech</code>\n` +
        `<code>/config worker_token &lt;token&gt;</code>\n` +
        `<code>/config search_api_key &lt;tavily/serper/brave_key&gt;</code>\n` +
        `<code>/config ai_api_key &lt;key&gt;</code>\n` +
        `<code>/config ai_provider gemini</code>\n` +
        `<code>/config ai_model gemini-2.5-flash</code>\n` +
        `<code>/config new_claim</code> — одноразовый код для второго владельца`,
      buildReplyMarkup([navRow(false)]),
    );
    return;
  }

  if (key === 'new_claim') {
    const code = await setClaimCode();
    await sendHtml(chatId, `Новый одноразовый код владельца (7 дней): <code>${escHtml(code)}</code>\nКоманда активации: <code>/claim ${escHtml(code)}</code>`);
    return;
  }
  if (!value) {
    await sendHtml(chatId, 'Укажите значение после ключа.');
    return;
  }
  const map = {
    worker_url: 'config:worker_url',
    worker_token: 'secret:worker_token',
    github_pat: 'secret:github_pat',
    ai_api_key: 'secret:ai_api_key',
    search_api_key: 'secret:search_api_key',
    github_repo: 'config:github_repo',
    ai_provider: 'config:ai_provider',
    ai_model: 'config:ai_model',
    ai_base: 'config:ai_base',
  };
  const kvKey = map[key];
  if (!kvKey) {
    await sendHtml(chatId, 'Неизвестный параметр. Доступны: worker_url, worker_token, search_api_key, ai_api_key, ai_provider, ai_model, ai_base, new_claim.');
    return;
  }
  await kv.set(kvKey, value);
  await sendHtml(chatId, `Параметр <code>${escHtml(key)}</code> сохранён в облачном защищённом хранилище.`);
}

export default async function (message) {
  if (!message || message.chat?.type !== 'private' || !message.from) return;

  const chatId = message.chat.id;
  const tgId = message.from.id;
  const userRow = await ensureUser(message.from);
  const rawText = String(message.text || '').trim();
  const cmd = rawText.split(/\s+/)[0].toLowerCase().split('@')[0];

  // /id works for everyone (safe, shows only Telegram ID and role).
  if (cmd === '/id') {
    const role = await getRole(tgId);
    await sendHtml(chatId, `Ваш Telegram ID: <code>${tgId}</code>\nСтатус: <b>${escHtml(roleLabel(role))}</b>`);
    return;
  }

  // /claim <code> bootstraps owner access with a one-time code stored in kv.
  if (cmd === '/claim') {
    const code = rawText.split(/\s+/)[1] || '';
    await safeDelete(chatId, message.message_id);
    const allowed = await cache.add(`claim_rl:${tgId}`, 1, { ttl: 10 });
    if (!allowed) {
      await sendHtml(chatId, 'Слишком частые попытки. Подождите 10 секунд.');
      return;
    }
    const res = await redeemClaimCode(message.from, code);
    if (!res.ok) {
      await sendHtml(chatId, escHtml(res.error));
      return;
    }
    await showOwnerHome(chatId, tgId, ROLES.OWNER);
    return;
  }

  const role = userRow?.role || ROLES.PENDING;
  if (role === ROLES.BLOCKED) return;

  // Guest handling for pending users (no CMS, no prices, single owner notification).
  if (role === ROLES.PENDING) {
    const state = await getState(tgId);
    if (state.flow === 'guest_brief' && rawText) {
      const name = [message.from.first_name, message.from.last_name].filter(Boolean).join(' ') || 'Гость';
      await db
        .insert(guestBriefs)
        .values({
          tgId,
          name,
          contact: message.from.username ? `@${message.from.username}` : `tg:${tgId}`,
          segment: state.data?.segment || 'private',
          summary: cleanPlain(rawText, 1200),
          status: 'new',
          createdAt: nowSec(),
        })
        .run();
      await resetState(tgId);
      await sendHtml(
        chatId,
        `Благодарю! Бриф передан руководителю мастерской ${escHtml(STUDIO.directorShort)}. Ответим в ближайшее время.`,
        buildReplyMarkup([[btn('Визитка FORMALAB PRO', 'guest:card')]]),
      );
      return;
    }
    await notifyOwnersAboutPendingUser(userRow);
    await sendGuestCard(chatId);
    return;
  }

  // Authorized user commands.
  if (cmd === '/config') {
    await handleConfigCommand(message, role);
    return;
  }
  if (cmd === '/start' || cmd === '/cancel' || cmd === '/menu') {
    await showOwnerHome(chatId, tgId, role);
    return;
  }
  if (cmd === '/gallery' || rawText === 'Галерея сайта') {
    if (!canManageGallery(role)) return;
    await showGalleryMenu(chatId, tgId);
    return;
  }
  if (cmd === '/kp' || rawText === 'Создать КП') {
    if (!canManageKp(role)) {
      await sendHtml(chatId, 'У вашей роли доступ только к галерее.');
      return;
    }
    await showKpMenu(chatId, tgId);
    return;
  }
  if (cmd === '/prices' || rawText === 'Прайс цеха') {
    if (!canManageKp(role)) {
      await sendHtml(chatId, 'У вашей роли доступ только к галерее.');
      return;
    }
    await showPricesMenu(chatId, tgId);
    return;
  }
  if (cmd === '/drafts' || rawText === 'Черновики') {
    await showDraftsScreen(chatId, tgId);
    return;
  }
  if (cmd === '/search' || cmd === '/web' || cmd === '/google') {
    if (!canManageKp(role)) {
      await sendHtml(chatId, 'Поиск и AI-чат доступны ролям с полным доступом.');
      return;
    }
    const q = rawText.replace(/^\/(?:search|web|google)(?:@\S+)?\s*/i, '').trim();
    if (!q) {
      await sendHtml(chatId, 'Напишите запрос после команды, например:\n<code>/search ГОСТ на кухонную мебель</code>\nИли просто задайте вопрос в чат — поиск включится сам.');
      return;
    }
    await react(chatId, message.message_id, '👀');
    const searchKey = await kv.get('secret:search_api_key');
    const dispatched = await dispatchLocalAi('chat', {
      text: q,
      force_web: true,
      search_api_key: typeof searchKey === 'string' ? searchKey.trim() : '',
      notify_chat_id: chatId,
      meta: { owner_tg_id: Number(tgId) },
    });
    if (dispatched.ok) {
      await sendHtml(
        chatId,
        'Ищу в интернете без капчи и собираю ответ (~5–15 сек)...',
        buildReplyMarkup([[btn('Главное меню', 'menu:home')]]),
      );
      return;
    }
  }

  // Photos & albums.
  if (Array.isArray(message.photo) && message.photo.length > 0) {
    if (!canManageGallery(role) && !canManageKp(role)) return;
    await react(chatId, message.message_id, '👀');
    const largest = message.photo[message.photo.length - 1];
    const photoObj = {
      fileId: largest.file_id,
      width: largest.width || 0,
      height: largest.height || 0,
    };

    if (message.media_group_id) {
      await db
        .insert(albumBuffer)
        .values({
          mediaGroupId: String(message.media_group_id),
          chatId,
          tgId,
          messageId: message.message_id,
          fileId: photoObj.fileId,
          width: photoObj.width,
          height: photoObj.height,
          caption: message.caption || null,
          flushed: false,
          createdAt: nowSec(),
        })
        .run();

      const lockKey = `album:${message.media_group_id}`;
      const isFirst = await cache.add(lockKey, 1, { ttl: 60 });
      if (isFirst) {
        await tasks.enqueue(
          'flushAlbum',
          { mediaGroupId: String(message.media_group_id), chatId, tgId },
          { delay: 2 },
        );
      }
      return;
    }

    const st = await getState(tgId);
    if (st.flow === 'gallery_new' && st.step === 'await_cover') {
      const next = { ...st.data, coverFileId: photoObj.fileId, coverWidth: photoObj.width, coverHeight: photoObj.height };
      await setState(tgId, { step: 'ask_notes', data: next });
      await sendHtml(
        chatId,
        'Обложка получена. Теперь напишите или надиктуйте 1–2 фразы о проекте.',
        buildReplyMarkup([navRow(true)]),
      );
      return;
    }

    await showPhotoRoutingMenu(chatId, tgId, [photoObj], message.caption || '');
    return;
  }

  // Incoming TZ documents (PDF, XLSX, DOCX, TXT, CSV).
  if (message.document && canManageKp(role)) {
    await react(chatId, message.message_id, '👀');
    await handleIncomingTzInput(chatId, tgId, {
      fileId: message.document.file_id,
      mimeType: message.document.mime_type || 'application/octet-stream',
      filename: message.document.file_name || 'tz-file',
      text: message.caption || '',
    });
    return;
  }

  // Voice notes (local Whisper on VPS by default, or Gemini when configured).
  if (message.voice) {
    await react(chatId, message.message_id, '👀');
    if (!(await hasCloudAiKey())) {
      const dispatched = await dispatchLocalAi('transcribe', {
        file_id: message.voice.file_id,
        notify_chat_id: chatId,
        meta: { owner_tg_id: Number(tgId) },
      });
      if (dispatched.ok) {
        await sendHtml(
          chatId,
          '<b>Расшифровываю голосовое локальным Whisper на сервере</b> (обычно 15–25 сек). Текст придёт сюда с кнопками действия.',
          buildReplyMarkup([navRow(true)]),
        );
        return;
      }
    }
    const tr = await transcribeVoice(message.voice.file_id);
    if (!tr.ok) {
      await sendHtml(
        chatId,
        'Голосовая расшифровка не подключена. Пока напишите заметку текстом.',
        buildReplyMarkup([navRow(true)]),
      );
      return;
    }
    const st = await getState(tgId);
    if (st.flow === 'gallery_new' && st.step === 'ask_notes') {
      await generateAndPreviewDraft(chatId, tgId, tr.text, st.data || {});
      return;
    }
    if (st.flow === 'kp_wizard') {
      await handleKpTextStep(chatId, tgId, st.step, tr.text, st.data);
      return;
    }
    await sendHtml(chatId, `<b>Расшифровка:</b>\n${escHtml(tr.text)}\n\nОтправьте фото кейса или откройте /kp.`);
    return;
  }

  // Plain text routing by wizard state.
  if (!rawText) return;
  const st = await getState(tgId);

  if (st.flow === 'gallery_new') {
    if (st.step === 'ask_notes') {
      await generateAndPreviewDraft(chatId, tgId, rawText, st.data || {});
      return;
    }
    if (st.step === 'edit_title') {
      const next = { ...(st.data || {}), title: cleanPlain(rawText, 64) };
      await setState(tgId, { step: 'preview', data: next });
      await renderDraftPreview(chatId, tgId, next);
      return;
    }
    if (st.step === 'edit_materials') {
      const next = { ...(st.data || {}), materials: cleanPlain(rawText, 240) };
      await setState(tgId, { step: 'preview', data: next });
      await renderDraftPreview(chatId, tgId, next);
      return;
    }
  }

  if (st.flow === 'kp_wizard' && canManageKp(role)) {
    await handleKpTextStep(chatId, tgId, st.step, rawText, st.data);
    return;
  }

  if (st.flow === 'prices' && st.step === 'edit_value' && canManageKp(role)) {
    await handlePriceText(chatId, tgId, rawText, st.data);
    return;
  }

  // Smart KP intent detection (e.g. "кухня 10 кв метров, 3 000 000, с монтажом" or "сделай кп для шкафа 3 метра")
  if (canManageKp(role) && detectKpIntent(rawText)) {
    await react(chatId, message.message_id, '⚡');
    await startQuickKpFromText(chatId, tgId, rawText);
    return;
  }

  // Free-text message outside active wizard -> answer via local VPS Qwen3.5-2B + live zero-captcha web search.
  if (rawText.length >= 2 && canManageKp(role)) {
    await react(chatId, message.message_id, '👀');
    const searchKey = await kv.get('secret:search_api_key');
    const hasSearchKey = typeof searchKey === 'string' && searchKey.trim().length > 8;
    const dispatched = await dispatchLocalAi('chat', {
      text: rawText,
      search_api_key: hasSearchKey ? searchKey.trim() : '',
      notify_chat_id: chatId,
      meta: { owner_tg_id: Number(tgId) },
    });
    if (dispatched.ok) {
      const isPriceQuery = /цен|поч[её]м|сколько\s+стоит|где\s+купить|дсп|лдсп|мдф|фанер|шпон|поставщ/i.test(rawText);
      const isUrl = /https?:\/\/[^\s]+/i.test(rawText);
      const waitMsg = isUrl
        ? 'Открываю ссылку встроенным браузером и делаю выжимку (~8–20 сек)...'
        : isPriceQuery
          ? 'Проверяю актуальные цены и телефоны поставщиков в интернете (~8–20 сек)...'
          : hasSearchKey
            ? 'Ищу в интернете (без капчи) и собираю ответ (~5–15 сек)...'
            : 'Думаю над запросом локальной моделью Qwen3.5-2B (15–35 сек)...';
      await sendHtml(
        chatId,
        waitMsg,
        buildReplyMarkup([[btn('Главное меню', 'menu:home')]]),
      );
      return;
    }
  }

  await showOwnerHome(chatId, tgId, role);
}
