import { api } from 'sdk';
import { truncateHtml } from './html.js';

export function buildReplyMarkup(rows) {
  const cleanRows = (rows || []).filter((r) => Array.isArray(r) && r.filter(Boolean).length > 0).map((r) => r.filter(Boolean));
  if (cleanRows.length === 0) return undefined;
  return { inline_keyboard: cleanRows };
}

export async function sendHtml(chatId, html, replyMarkup, extra = {}) {
  const text = truncateHtml(html);
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...extra,
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;

  try {
    return await api.sendMessage(payload);
  } catch (err) {
    if (err && err.code === 400 && String(err.description || '').includes('parse')) {
      const plain = text.replace(/<[^>]+>/g, '');
      const fallback = { ...payload, text: plain };
      delete fallback.parse_mode;
      return await api.sendMessage(fallback);
    }
    throw err;
  }
}

export async function editHtml(chatId, messageId, html, replyMarkup, extra = {}) {
  const text = truncateHtml(html);
  const payload = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...extra,
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;

  try {
    return await api.editMessageText(payload);
  } catch (err) {
    const desc = String(err?.description || '');
    if (err?.code === 400 && desc.includes('message is not modified')) {
      return null;
    }
    if (err?.code === 400 && desc.includes('parse')) {
      const plain = text.replace(/<[^>]+>/g, '');
      const fallback = { ...payload, text: plain };
      delete fallback.parse_mode;
      return await api.editMessageText(fallback);
    }
    if (err?.code === 400 && (desc.includes('message to edit not found') || desc.includes("can't be edited"))) {
      return await sendHtml(chatId, html, replyMarkup, extra);
    }
    throw err;
  }
}

export async function react(chatId, messageId, emoji = '👀') {
  try {
    await api.setMessageReaction({
      chat_id: chatId,
      message_id: messageId,
      reaction: [{ type: 'emoji', emoji }],
    });
  } catch {
    // Reaction failures are non-fatal across old clients or restricted chats.
  }
}

export async function streamDraft(chatId, draftId, text, fallbackMsgId) {
  const safeText = truncateHtml(String(text || '...'), 3900);
  try {
    await api.sendMessageDraft({
      chat_id: chatId,
      draft_id: draftId,
      text: safeText,
      parse_mode: 'HTML',
    });
    return true;
  } catch {
    if (fallbackMsgId) {
      try {
        await editHtml(chatId, fallbackMsgId, safeText);
      } catch {
        // Ignore transient fallback errors during streaming.
      }
    }
    return false;
  }
}

export async function safeAnswer(callbackQueryId, text, showAlert = false) {
  try {
    const params = { callback_query_id: callbackQueryId };
    if (text) params.text = String(text).slice(0, 195);
    if (showAlert) params.show_alert = true;
    await api.answerCallbackQuery(params);
  } catch {
    // Expired callback queries are benign.
  }
}

export async function safeDelete(chatId, messageId) {
  try {
    await api.deleteMessage({ chat_id: chatId, message_id: messageId });
    return true;
  } catch {
    return false;
  }
}
