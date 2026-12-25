import { WEBAPP_URL } from './config.js';
import { btn, escHtml, formatRub, isValidHttpsUrl, parsePositiveNumber, webAppBtn } from './html.js';
import { listPricePresets, updatePricePreset } from './kpCalc.js';
import { navRow, pushNav, setState } from './nav.js';
import { buildReplyMarkup, editHtml, sendHtml } from './tg.js';

export async function showPricesMenu(chatId, tgId, messageId = null) {
  await pushNav(tgId, 'prices:menu');
  const presets = await listPricePresets();

  const lines = presets.slice(0, 12).map((p) => {
    const parts = [];
    if (p.materialRate) parts.push(`мат. ${p.unit === '%' ? p.materialRate + '%' : formatRub(p.materialRate)}`);
    if (p.workshopRate) parts.push(`цех ${p.unit === '%' ? p.workshopRate + '%' : formatRub(p.workshopRate)}`);
    if (p.montageRate) parts.push(`монт. ${p.unit === '%' ? p.montageRate + '%' : formatRub(p.montageRate)}`);
    return `• <b>${escHtml(p.label)}</b> (${escHtml(p.unit)}): ${parts.join(' · ')}`;
  });

  const html =
    `<b>База ставок цеха FORMALAB PRO</b>\n\n` +
    lines.join('\n') +
    `\n\nНажмите на позицию ниже, чтобы изменить ставки. Новые КП автоматически подхватывают эти расценки.`;

  const rows = [];
  for (let i = 0; i < Math.min(8, presets.length); i += 1) {
    const p = presets[i];
    rows.push([btn(`${p.label.slice(0, 34)} (${p.unit})`, `price:edit:${p.code}`)]);
  }
  if (isValidHttpsUrl(WEBAPP_URL)) {
    rows.push([webAppBtn('Все ставки в FORMALAB Studio', WEBAPP_URL, 'primary')]);
  }
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function handlePriceCallback(cq, data) {
  const chatId = cq.message?.chat?.id;
  const msgId = cq.message?.message_id;
  const tgId = cq.from.id;

  if (data === 'price:menu') {
    await showPricesMenu(chatId, tgId, msgId);
    return;
  }
  if (data.startsWith('price:edit:')) {
    const code = data.slice('price:edit:'.length);
    const presets = await listPricePresets();
    const p = presets.find((x) => x.code === code);
    if (!p) return;
    await setState(tgId, { flow: 'prices', step: 'edit_value', data: { code } });
    await sendHtml(
      chatId,
      `<b>Правка ставки: ${escHtml(p.label)}</b> (${escHtml(p.unit)})\n\n` +
        `Текущие: материалы <code>${p.materialRate}</code>, цех <code>${p.workshopRate}</code>, монтаж <code>${p.montageRate}</code>.\n\n` +
        `Введите новые значения через <code>;</code>:\n<code>материалы; цех; монтаж</code>`,
      buildReplyMarkup([navRow(true)]),
    );
  }
}

export async function handlePriceText(chatId, tgId, text, stateData) {
  const code = stateData?.code;
  if (!code) {
    await showPricesMenu(chatId, tgId);
    return;
  }
  const parts = text.split(';').map((s) => parsePositiveNumber(s, 0));
  const updated = await updatePricePreset(code, {
    materialRate: parts[0] ?? 0,
    workshopRate: parts[1] ?? 0,
    montageRate: parts[2] ?? 0,
  });
  await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
  if (!updated) {
    await sendHtml(chatId, 'Позиция прайса не найдена.');
    return;
  }
  await sendHtml(
    chatId,
    `Ставка обновлена: <b>${escHtml(updated.label)}</b>\n` +
      `Материалы: <b>${updated.materialRate}</b> · Цех: <b>${updated.workshopRate}</b> · Монтаж: <b>${updated.montageRate}</b>`,
    buildReplyMarkup([[btn('К прайсам', 'price:menu', 'primary')], navRow(false)]),
  );
}
