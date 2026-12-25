import { api, db, InputFile } from 'sdk';
import { desc, eq } from 'sdk/db';
import { kpSessions } from '../schema.js';
import { CONSTRUCTIVE_FLAGS, RAL_CATALOG, SEGMENTS, WEBAPP_URL } from './config.js';
import { dispatchWorkflow } from './github.js';
import { dispatchLocalAi, extractRalCodes, fetchLocalAiJob, hasCloudAiKey, parseIncomingTz } from './ai.js';
import {
  btn,
  cleanPlain,
  copyBtn,
  escHtml,
  formatRub,
  isValidHttpsUrl,
  nowSec,
  parsePositiveNumber,
  utf8ToBytes,
  webAppBtn,
} from './html.js';
import {
  createEmptyKpDraft,
  estimateItemFromPresets,
  listPricePresets,
  recalculateKp,
} from './kpCalc.js';
import {
  applyQuickRefinement,
  buildQuickKpDraft,
  fitDraftToTargetTotal,
  isConfirmBuildText,
  isNewRequestInsideAnswer,
} from './quickKp.js';
import { navRow, pushNav, setState } from './nav.js';
import { buildReplyMarkup, editHtml, react, sendHtml, streamDraft } from './tg.js';

function nextKpNumber() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rnd = String(Math.floor(10 + Math.random() * 89));
  return `FL-${y}/${m}${day}-${rnd}`;
}

export async function showKpMenu(chatId, tgId, messageId = null) {
  await pushNav(tgId, 'kp:menu');
  const sessions = await db
    .select()
    .from(kpSessions)
    .where(eq(kpSessions.ownerTgId, Number(tgId)))
    .orderBy(desc(kpSessions.updatedAt))
    .limit(5)
    .all();

  const recentLines = sessions.length
    ? sessions
        .map(
          (s) =>
            `• <code>${escHtml(s.kpNumber)}</code> — ${escHtml(s.title || 'Без названия')} (${escHtml(s.status)})`,
        )
        .join('\n')
    : 'Черновиков КП пока нет.';

  const html =
    `<b>Генератор КП FORMALAB PRO</b>\n\n` +
    `Перед сборкой PDF/XLSX/DOCX/TXT проведу короткий предсметный опрос: объект, позиции с конструктивом, материалы/RAL-свотчи, цены из /prices и границы ответственности.\n\n` +
    `Можно сразу прислать входящее ТЗ (PDF, XLSX, DOCX, фото или текст) — разберу и предзаполню черновик.\n\n` +
    `<b>Последние сессии:</b>\n${recentLines}`;

  const rows = [
    [btn('Новое КП (пошаговый опрос)', 'kp:new', 'success')],
    [btn('Вставить текст / ТЗ на разбор', 'kp:import_tz', 'primary')],
  ];
  for (const s of sessions.slice(0, 3)) {
    rows.push([btn(`Открыть ${s.kpNumber}`, `kp:open:${s.id}`)]);
  }
  if (isValidHttpsUrl(WEBAPP_URL)) {
    rows.push([webAppBtn('Конструктор КП в Studio', WEBAPP_URL, 'primary')]);
  }
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

async function createOrSaveSession(tgId, draft, status = 'draft', currentStep = 1, sessionId = null) {
  const presets = await listPricePresets();
  const computed = recalculateKp(draft, presets);
  const title = draft.client?.object_name || draft.client?.name || draft.kp_number;
  const ts = nowSec();
  if (sessionId) {
    await db
      .update(kpSessions)
      .set({
        status,
        currentStep,
        title,
        segment: draft.segment || 'private',
        data: { draft, computed },
        updatedAt: ts,
      })
      .where(eq(kpSessions.id, Number(sessionId)))
      .run();
    return { id: Number(sessionId), draft, computed };
  }
  const inserted = await db
    .insert(kpSessions)
    .values({
      kpNumber: draft.kp_number,
      ownerTgId: Number(tgId),
      status,
      currentStep,
      title,
      segment: draft.segment || 'private',
      data: { draft, computed },
      createdAt: ts,
      updatedAt: ts,
    })
    .returning({ id: kpSessions.id });
  return { id: inserted?.[0]?.id || 0, draft, computed };
}

export async function startNewKp(chatId, tgId, seedDraft = null) {
  const draft = seedDraft || createEmptyKpDraft(nextKpNumber(), 'private');
  const saved = await createOrSaveSession(tgId, draft, 'draft', 1);
  await setState(tgId, {
    flow: 'kp_wizard',
    step: 'client_info',
    data: { sessionId: saved.id },
  });
  await pushNav(tgId, 'kp:step1', { sessionId: saved.id });

  const html =
    `<b>КП ${escHtml(draft.kp_number)} · Шаг 1/6: Клиент и объект</b>\n\n` +
    `Введите одной строкой (через <code>;</code>):\n` +
    `<i>Заказчик; Объект; Адрес; Город</i>\n\n` +
    `Пример:\n<code>Бюро LINE; Квартира Хамовники; ул. Ефремова, 10; Москва</code>`;

  await sendHtml(chatId, html, buildReplyMarkup([navRow(true)]));
}

async function loadSession(sessionId) {
  const row = await db.select().from(kpSessions).where(eq(kpSessions.id, Number(sessionId))).get();
  if (!row) return null;
  const presets = await listPricePresets();
  const draft = row.data?.draft || createEmptyKpDraft(row.kpNumber, row.segment || 'private');
  const computed = recalculateKp(draft, presets);
  return { row, draft, computed, presets };
}

export async function showSegmentStep(chatId, tgId, sessionId, messageId = null) {
  await setState(tgId, { flow: 'kp_wizard', step: 'segment', data: { sessionId } });
  const rows = SEGMENTS.map((s) => [btn(s.label, `kp:seg:${sessionId}:${s.id}`, 'primary')]);
  rows.push(navRow(true));
  const html = '<b>Шаг 1/6: Выберите сегмент объекта</b>\nПод сегмент автоматически подбираются фото портфолио для обложки и последней страницы PDF.';
  if (messageId) await editHtml(chatId, messageId, html, buildReplyMarkup(rows));
  else await sendHtml(chatId, html, buildReplyMarkup(rows));
}

export async function showTaxStep(chatId, tgId, sessionId, messageId = null) {
  await setState(tgId, { flow: 'kp_wizard', step: 'tax', data: { sessionId } });
  const html =
    '<b>Шаг 1/6: Налоговый режим</b>\n' +
    'В режиме "Оба варианта" PDF и Excel показывают основной расчёт с НДС и альтернативу УСН без НДС отдельным листом.';
  const kb = buildReplyMarkup([
    [btn('Оба варианта (НДС 22% + УСН)', `kp:tax:${sessionId}:both`, 'success')],
    [btn('С НДС 22%', `kp:tax:${sessionId}:vat22`, 'primary'), btn('С НДС 20%', `kp:tax:${sessionId}:vat20`)],
    [btn('Без НДС (УСН ИП)', `kp:tax:${sessionId}:usn`)],
    navRow(true),
  ]);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showAddItemStep(chatId, tgId, sessionId, messageId = null) {
  const s = await loadSession(sessionId);
  if (!s) return;
  await setState(tgId, { flow: 'kp_wizard', step: 'add_item', data: { sessionId } });
  const existing = s.draft.items.length
    ? s.draft.items.map((it, i) => `${i + 1}. ${escHtml(it.name)} (${escHtml(it.dimensions || it.unit)}, ${it.qty} ${escHtml(it.unit)})`).join('\n')
    : 'Позиций пока нет.';

  const html =
    `<b>Шаг 2/6: Позиции и конструктив</b>\n\n` +
    `Добавлено:\n${existing}\n\n` +
    `Отправьте позицию строкой через <code>;</code>:\n` +
    `<i>Название; Зона; ШхВхГ мм; Кол-во; Ед.; Материалы и RAL</i>\n` +
    `Пример:\n<code>Шкаф-витрина; Гостиная; 4000x2700x450; 1; шт.; Шпон ореха, латунь, RAL 7021</code>`;

  const rows = [];
  if (s.draft.items.length > 0) {
    rows.push([btn('Перейти к условиям и экономике →', `kp:econ:${sessionId}`, 'success')]);
    rows.push([btn('Подобрать конструктив / RAL последней', `kp:flags:${sessionId}:${s.draft.items.length - 1}`, 'primary')]);
  }
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showFlagsStep(chatId, tgId, sessionId, itemIdx, messageId = null) {
  const s = await loadSession(sessionId);
  if (!s || !s.draft.items[itemIdx]) return;
  const item = s.draft.items[itemIdx];
  const flags = new Set(item.flags || []);

  const rows = CONSTRUCTIVE_FLAGS.map((f) => [
    btn(`${flags.has(f.id) ? '☑' : '☐'} ${f.label}`, `kp:tflag:${sessionId}:${itemIdx}:${f.id}`, flags.has(f.id) ? 'primary' : undefined),
  ]);
  rows.push([btn('Пересчитать по прайсам /prices', `kp:reest:${sessionId}:${itemIdx}`, 'primary')]);
  rows.push([btn('Готово — к позициям', `kp:items:${sessionId}`, 'success')]);
  rows.push(navRow(true));

  const html =
    `<b>Конструктив позиции: ${escHtml(item.name)}</b>\n` +
    `Переключите нужные узлы. Коэффициенты сложности и скрытого каркаса автоматически учтутся в оценке.`;

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showEconomicsStep(chatId, tgId, sessionId, messageId = null) {
  const s = await loadSession(sessionId);
  if (!s) return;
  const { draft, computed } = s;
  const t = computed.totals;

  const html =
    `<b>Шаг 4/6: Экономика и логистика</b>\n\n` +
    `Изделия (материалы + цех + фурнитура): <b>${formatRub(t.furniture_base)}</b>\n` +
    `Инженерная КД: <b>${draft.engineering_kd?.mode === 'included' ? 'включена в изделия' : formatRub(t.kd)}</b>\n` +
    `Монтаж (${computed.logistics.montage_percent}%${draft.logistics?.night_window ? ', ночной' : ''}): <b>${formatRub(t.montage)}</b>\n` +
    `Доставка: <b>${formatRub(t.delivery)}</b>\n` +
    `Скидка: <b>${draft.discount_percent || 0}%</b>\n\n` +
    `Выберите настройку или переходите к коммерческим условиям:`;

  const kb = buildReplyMarkup([
    [btn(`КД: ${draft.engineering_kd?.mode === 'included' ? 'Включена' : 'Отдельной строкой'}`, `kp:toggle_kd:${sessionId}`)],
    [btn(`Ночной монтаж ТЦ: ${draft.logistics?.night_window ? 'Да' : 'Нет'}`, `kp:toggle_night:${sessionId}`)],
    [btn(`Регион (обрешётка): ${draft.logistics?.region_crating ? 'Да' : 'Нет'}`, `kp:toggle_region:${sessionId}`)],
    [btn('Указать скидку %', `kp:ask_disc:${sessionId}`), btn('Срок и оплата →', `kp:terms:${sessionId}`, 'primary')],
    [btn('Сразу к сводке КП →', `kp:summary:${sessionId}`, 'success')],
    navRow(true),
  ]);

  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showTermsStep(chatId, tgId, sessionId, messageId = null) {
  const s = await loadSession(sessionId);
  if (!s) return;
  const html =
    `<b>Шаг 5/6: Коммерческие условия</b>\n\n` +
    `Срок производства: <b>${escHtml(s.draft.terms?.production_term || '45-70 календарных дней')}</b>\n` +
    `График оплаты: <b>${escHtml(s.draft.terms?.payment_schedule || '50% / 30% / 20%')}</b>\n` +
    `Гарантия: <b>${escHtml(s.draft.terms?.warranty || '24 месяца')}</b>\n` +
    `Действие КП: <b>${s.draft.valid_days || 30} кал. дней</b>\n\n` +
    `Выберите пресет или добавьте замечание аудита ТЗ:`;

  const kb = buildReplyMarkup([
    [btn('Оплата 50 / 30 / 20', `kp:pay:${sessionId}:50-30-20`), btn('Оплата 70 / 30', `kp:pay:${sessionId}:70-30`)],
    [btn('Срок КП: 14 дн.', `kp:valid:${sessionId}:14`), btn('Срок КП: 30 дн.', `kp:valid:${sessionId}:30`)],
    [btn('Добавить замечание аудита ТЗ', `kp:ask_audit:${sessionId}`)],
    [btn('Открыть сводку КП →', `kp:summary:${sessionId}`, 'success')],
    navRow(true),
  ]);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showKpSummary(chatId, tgId, sessionId, messageId = null) {
  const s = await loadSession(sessionId);
  if (!s) return;
  const { draft, computed } = s;
  const t = computed.totals;

  const lines = computed.items
    .map(
      (it) =>
        `${it.index}. <b>${escHtml(it.name)}</b> (${escHtml(it.zone)}): ${formatRub(it.subtotal)}`,
    )
    .join('\n');

  const swatches = computed.color_swatches.length
    ? computed.color_swatches.map((c) => `${c.code} (${c.name})`).join(', ')
    : 'не указаны';

  const summaryShort = `КП ${computed.kp_number}: ${draft.client?.object_name || 'объект'}, ${formatRub(t.primary_total)}${draft.tax_mode === 'usn' ? ' (УСН)' : ` с НДС ${computed.vat_rate}%`}. Альтернатива: ${formatRub(t.alt_total)}. Срок: ${draft.terms?.production_term || '45-70 дн.'}`;

  const html =
    `<b>Сводка КП ${escHtml(computed.kp_number)}</b>\n` +
    `Заказчик: ${escHtml(draft.client?.name || 'Не указан')}\n` +
    `Объект: ${escHtml(draft.client?.object_name || 'Не указан')} (${escHtml(draft.client?.city || 'Москва')})\n` +
    `Свотчи RAL/NCS: ${escHtml(swatches)}\n\n` +
    `${lines || 'Позиции не добавлены.'}\n\n` +
    `<b>Итого с НДС ${computed.vat_rate}%:</b> ${formatRub(t.with_vat)}\n` +
    `<b>В т.ч. НДС ${computed.vat_rate}%:</b> ${formatRub(t.vat_amount)}\n` +
    `<b>Без НДС (УСН ИП):</b> ${formatRub(t.without_vat)}\n` +
    `Срок: ${escHtml(draft.terms?.production_term || '45-70 календарных дней')} · Оплата: ${escHtml(draft.terms?.payment_schedule || '50% / 30% / 20%')}`;

  const rows = [
    [btn('Собрать пакет КП (PDF+XLSX+DOCX+TXT)', `kp:build:${sessionId}`, 'success')],
    [btn('Добавить позицию', `kp:items:${sessionId}`, 'primary'), btn('Экономика', `kp:econ:${sessionId}`)],
    [btn('Условия', `kp:terms:${sessionId}`), btn('Скачать kp_data.json', `kp:json:${sessionId}`)],
  ];
  const copy = copyBtn('Скопировать резюме', summaryShort);
  if (copy) rows.push([copy]);
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function handleKpBuild(chatId, tgId, sessionId, triggerMsgId = null) {
  const s = await loadSession(sessionId);
  if (!s) return;
  if (s.computed.items.length === 0) {
    await sendHtml(chatId, 'Сначала добавьте хотя бы одну позицию в КП.', buildReplyMarkup([[btn('Добавить позицию', `kp:items:${sessionId}`, 'primary')]]));
    return;
  }

  if (triggerMsgId) await react(chatId, triggerMsgId, '⚡');

  const dispatchRes = await dispatchWorkflow('kp_generate', {
    kp_data: s.computed,
    notify_chat_id: chatId,
    requested_by: tgId,
  });

  if (dispatchRes.ok) {
    await createOrSaveSession(tgId, s.draft, 'building', 6, sessionId);
    const runnerLabel = dispatchRes.backend === 'vps' ? 'на сервере FORMALAB (5–10 сек)' : 'на GitHub Actions';
    await sendHtml(
      chatId,
      `<b>Сборка пакета КП ${escHtml(s.computed.kp_number)} запущена ${runnerLabel}</b>\n\n` +
        `Собираю 4 файла из единого <code>kp_data.json</code>:\n` +
        `• PDF (A4, фирменная палитра, диаграммы, RAL-свотчи)\n` +
        `• XLSX (4 листа, живые формулы, пересчёт LibreOffice)\n` +
        `• DOCX (сопроводительное письмо)\n` +
        `• TXT (чистый текст после anti-ai-slop)\n\n` +
        `Готовые файлы придут прямо в этот чат.`,
      buildReplyMarkup([navRow(false)]),
    );
    return;
  }

  // Fallback: send kp_data.json right into chat so owner can run build_kp.py locally.
  const jsonBytes = utf8ToBytes(JSON.stringify(s.computed, null, 2));
  await api.sendDocument({
    chat_id: chatId,
    document: new InputFile(jsonBytes, `kp_data_${s.computed.kp_number.replace(/[^\w-]+/g, '_')}.json`, {
      type: 'application/json',
    }),
    caption: `JSON готов. Автосборка на GitHub не запущена: ${dispatchRes.error.slice(0, 180)}`,
  });
}

async function createKpFromParsedTz(chatId, tgId, parsed, fallbackName = 'Объект по ТЗ', messageId = null) {
  const presets = await listPricePresets();
  const draft = createEmptyKpDraft(nextKpNumber(), parsed.segment || 'private');
  draft.client.name = parsed.clientName || '';
  draft.client.object_name = parsed.objectName || fallbackName || 'Объект по ТЗ';
  draft.client.address = parsed.address || '';
  draft.audit_notes = parsed.auditNotes || [];
  draft.color_swatches = (parsed.ralCodes || []).map((code) => {
    const hit = RAL_CATALOG.find((r) => r.code === code);
    return { code, name: hit?.name || 'По вееру', hex: hit?.hex || '#8E8477', finish: 'Эмаль матовая 2K', zone: 'По ТЗ' };
  });
  draft.items = (parsed.items || []).map((it) => {
    const est = estimateItemFromPresets(it, presets);
    return { ...it, ...est, complexity: 1 };
  });

  const saved = await createOrSaveSession(tgId, draft, 'draft', 2);
  await showKpSummary(chatId, tgId, saved.id, messageId);
}

export async function handleIncomingTzInput(chatId, tgId, input) {
  if (!(await hasCloudAiKey())) {
    const dispatched = await dispatchLocalAi('parse-tz', {
      text: input.text || '',
      file_id: input.fileId || '',
      filename: input.filename || '',
      mime_type: input.mimeType || '',
      notify_chat_id: chatId,
      meta: { owner_tg_id: Number(tgId) },
    });
    if (dispatched.ok) {
      await sendHtml(
        chatId,
        '<b>Разбираю ТЗ локальной моделью Qwen3.5-2B на сервере</b>\n' +
          'Читаю текст/таблицы/фото, извлекаю позиции, габариты и RAL-коды (обычно 25–60 сек). Результат придёт в чат с кнопкой создания черновика КП.',
        buildReplyMarkup([navRow(true)]),
      );
      return;
    }
  }

  const draftId = Math.floor(Date.now() % 100000000);
  const msg = await sendHtml(chatId, 'Разбираю входящее ТЗ и извлекаю позиции...');
  const parsed = await parseIncomingTz(input);
  await streamDraft(chatId, draftId, `Найдено позиций: ${parsed.items.length}. Формирую черновик КП...`, msg?.message_id);
  await createKpFromParsedTz(chatId, tgId, parsed, input.filename || 'Объект по ТЗ', msg?.message_id);
}

export async function applyLocalTzResult(chatId, tgId, jobId, messageId = null) {
  const job = await fetchLocalAiJob(jobId);
  if (!job.ok || job.status !== 'done' || !job.result) {
    await sendHtml(chatId, `Не удалось загрузить разбор ТЗ: ${escHtml(job.error || job.status || 'неизвестно')}`);
    return;
  }
  await createKpFromParsedTz(chatId, tgId, job.result, 'Объект по ТЗ', messageId);
}

export async function renderQuickKpCard(chatId, tgId, sessionId, { isUpdate = false, messageId = null } = {}) {
  const s = await loadSession(sessionId);
  if (!s) return;
  const { draft, computed } = s;
  const t = computed.totals;
  const target = Number(draft.target_total || 0);
  const taxLabel = draft.tax_mode === 'usn' ? 'Без НДС (УСН ИП)' : `С НДС ${computed.vat_rate}%`;
  const montLabel = Number(draft.logistics?.montage_percent || 0) > 0
    ? `включён (${draft.logistics.montage_percent}%)`
    : 'без монтажа';

  const itemsLines = computed.items
    .map((it) => `• ${escHtml(it.name)}${it.dimensions ? ` (${escHtml(it.dimensions)})` : ''} — ${formatRub(it.subtotal)}`)
    .join('\n');

  const swatches = computed.color_swatches.length
    ? computed.color_swatches.map((c) => c.code).join(', ')
    : 'не указаны';

  const header = isUpdate
    ? `<b>Уточнения учтены · КП ${escHtml(computed.kp_number)}</b>`
    : `<b>Быстрый расчёт КП ${escHtml(computed.kp_number)}</b>`;

  const targetNote = target > 0 ? ` <i>(подогнано под ${formatRub(target)})</i>` : ' <i>(расчёт по /prices)</i>';

  const html =
    `${header}\n` +
    `<b>Объект:</b> ${escHtml(draft.client?.object_name || 'Без названия')}` +
    (draft.client?.name ? ` · Заказчик: ${escHtml(draft.client.name)}` : '') +
    `\n` +
    `<b>Режим:</b> ${taxLabel} · Монтаж: ${montLabel}\n` +
    `<b>Свотчи RAL/NCS:</b> ${escHtml(swatches)}\n\n` +
    `<b>Разбивка сметы:</b>\n${itemsLines}\n\n` +
    `<b>Итого: ${formatRub(t.primary_total)}</b>${targetNote}\n` +
    `Альтернатива (${draft.tax_mode === 'usn' ? `с НДС ${computed.vat_rate}%` : 'УСН'}): ${formatRub(t.alt_total)}\n\n` +
    `Есть ещё вводные (заказчик, ЖК/адрес, материалы, RAL, сроки или другая сумма)?\n` +
    `Напишите или надиктуйте голосом. Если вводных нет — напишите <b>«нет»</b> или жмите кнопку ниже.`;

  const kb = buildReplyMarkup([
    [btn(`Нет, собирай пакет КП (${formatRub(t.primary_total)})`, `kp:quick_build:${sessionId}`, 'success')],
    [btn(`Переключить на ${draft.tax_mode === 'usn' ? 'НДС 22%' : 'УСН без НДС'}`, `kp:quick_tax:${sessionId}`, 'primary')],
    [btn('Подробная сводка / правки', `kp:open:${sessionId}`)],
    navRow(false),
  ]);

  await setState(tgId, { flow: 'kp_wizard', step: 'quick_clarify', data: { sessionId } });
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function startQuickKpFromText(chatId, tgId, rawText) {
  const presets = await listPricePresets();
  const built = buildQuickKpDraft(rawText, nextKpNumber(), presets);
  const saved = await createOrSaveSession(tgId, built.draft, 'draft', 2);
  await renderQuickKpCard(chatId, tgId, saved.id, { isUpdate: false });
}

export async function handleKpTextStep(chatId, tgId, step, text, stateData) {
  const sessionId = stateData?.sessionId;
  if (step === 'quick_clarify' && sessionId) {
    if (isNewRequestInsideAnswer(text)) {
      await startQuickKpFromText(chatId, tgId, text);
      return;
    }
    if (isConfirmBuildText(text)) {
      await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
      await handleKpBuild(chatId, tgId, sessionId);
      return;
    }
    const s = await loadSession(sessionId);
    if (!s) {
      await startQuickKpFromText(chatId, tgId, text);
      return;
    }
    const refined = applyQuickRefinement(s.draft, text, s.presets);
    await createOrSaveSession(tgId, refined.draft, 'draft', 2, sessionId);
    await renderQuickKpCard(chatId, tgId, sessionId, { isUpdate: true });
    return;
  }
  if (step === 'import_tz') {
    await handleIncomingTzInput(chatId, tgId, { text });
    return;
  }
  if (!sessionId) {
    await showKpMenu(chatId, tgId);
    return;
  }
  const s = await loadSession(sessionId);
  if (!s) {
    await showKpMenu(chatId, tgId);
    return;
  }

  if (step === 'client_info') {
    const parts = text.split(';').map((p) => cleanPlain(p));
    s.draft.client = {
      ...s.draft.client,
      name: parts[0] || s.draft.client.name,
      object_name: parts[1] || parts[0] || 'Объект',
      address: parts[2] || '',
      city: parts[3] || 'Москва',
    };
    await createOrSaveSession(tgId, s.draft, 'draft', 1, sessionId);
    await showSegmentStep(chatId, tgId, sessionId);
    return;
  }

  if (step === 'add_item') {
    const parts = text.split(';').map((p) => cleanPlain(p));
    const name = parts[0] || 'Позиция';
    const zone = parts[1] || 'Основная зона';
    const dimensions = parts[2] || '';
    const qty = parsePositiveNumber(parts[3], 1) || 1;
    const unit = parts[4] || 'шт.';
    const materials = parts[5] || '';
    const ralHits = extractRalCodes(text);
    const flags = [
      ...(/45/.test(text) ? ['miter45'] : []),
      ...(/метал|стал|каркас/i.test(text) ? ['steel_frame'] : []),
      ...(/led|свет|подсвет/i.test(text) ? ['led'] : []),
      ...(/радиус|гнут/i.test(text) ? ['radius'] : []),
      ...(/влаго|ванн|санузел/i.test(text) ? ['moisture_proof'] : []),
    ];
    const draftItem = {
      name,
      zone,
      dimensions,
      qty,
      unit,
      materials,
      flags,
      ral_code: ralHits[0]?.code || '',
      complexity: 1,
    };
    const est = estimateItemFromPresets(draftItem, s.presets);
    s.draft.items.push({ ...draftItem, ...est });
    if (ralHits.length) {
      s.draft.color_swatches = [...(s.draft.color_swatches || []), ...ralHits];
    }
    await createOrSaveSession(tgId, s.draft, 'draft', 2, sessionId);
    await showFlagsStep(chatId, tgId, sessionId, s.draft.items.length - 1);
    return;
  }

  if (step === 'discount') {
    const pct = Math.max(0, Math.min(40, parsePositiveNumber(text, 0)));
    s.draft.discount_percent = pct;
    await createOrSaveSession(tgId, s.draft, 'draft', 4, sessionId);
    await showEconomicsStep(chatId, tgId, sessionId);
    return;
  }

  if (step === 'audit_note') {
    s.draft.audit_notes = [...(s.draft.audit_notes || []), cleanPlain(text)];
    await createOrSaveSession(tgId, s.draft, 'draft', 5, sessionId);
    await showKpSummary(chatId, tgId, sessionId);
    return;
  }
}

export async function handleKpCallback(cq, data) {
  const chatId = cq.message?.chat?.id;
  const msgId = cq.message?.message_id;
  const tgId = cq.from.id;

  if (data === 'kp:menu') {
    await showKpMenu(chatId, tgId, msgId);
    return;
  }
  if (data === 'kp:new') {
    await startNewKp(chatId, tgId);
    return;
  }
  if (data === 'kp:import_tz') {
    await setState(tgId, { flow: 'kp_wizard', step: 'import_tz', data: {} });
    await sendHtml(
      chatId,
      '<b>Импорт ТЗ</b>\n\nПерешлите файл (PDF, XLSX, DOCX, TXT), фото ведомости или просто вставьте текст с позициями, габаритами и RAL-кодами.',
      buildReplyMarkup([navRow(true)]),
    );
    return;
  }
  if (data.startsWith('kp:open:')) {
    const id = Number(data.split(':')[2]);
    await showKpSummary(chatId, tgId, id, msgId);
    return;
  }
  if (data.startsWith('kp:seg:')) {
    const [, , sid, seg] = data.split(':');
    const s = await loadSession(sid);
    if (!s) return;
    s.draft.segment = seg;
    await createOrSaveSession(tgId, s.draft, 'draft', 1, sid);
    await showTaxStep(chatId, tgId, sid, msgId);
    return;
  }
  if (data.startsWith('kp:tax:')) {
    const [, , sid, mode] = data.split(':');
    const s = await loadSession(sid);
    if (!s) return;
    s.draft.tax_mode = mode;
    s.draft.vat_rate = mode === 'vat20' ? 20 : 22;
    await createOrSaveSession(tgId, s.draft, 'draft', 2, sid);
    await showAddItemStep(chatId, tgId, sid, msgId);
    return;
  }
  if (data.startsWith('kp:items:')) {
    await showAddItemStep(chatId, tgId, Number(data.split(':')[2]), msgId);
    return;
  }
  if (data.startsWith('kp:flags:')) {
    const [, , sid, idx] = data.split(':');
    await showFlagsStep(chatId, tgId, Number(sid), Number(idx), msgId);
    return;
  }
  if (data.startsWith('kp:tflag:')) {
    const [, , sid, idxStr, flagId] = data.split(':');
    const s = await loadSession(sid);
    const idx = Number(idxStr);
    if (!s || !s.draft.items[idx]) return;
    const item = s.draft.items[idx];
    const set = new Set(item.flags || []);
    if (set.has(flagId)) set.delete(flagId);
    else set.add(flagId);
    item.flags = Array.from(set);
    await createOrSaveSession(tgId, s.draft, 'draft', 2, sid);
    await showFlagsStep(chatId, tgId, Number(sid), idx, msgId);
    return;
  }
  if (data.startsWith('kp:reest:')) {
    const [, , sid, idxStr] = data.split(':');
    const s = await loadSession(sid);
    const idx = Number(idxStr);
    if (!s || !s.draft.items[idx]) return;
    const est = estimateItemFromPresets(s.draft.items[idx], s.presets);
    s.draft.items[idx] = { ...s.draft.items[idx], ...est };
    await createOrSaveSession(tgId, s.draft, 'draft', 2, sid);
    await showFlagsStep(chatId, tgId, Number(sid), idx, msgId);
    return;
  }
  if (data.startsWith('kp:econ:')) {
    await showEconomicsStep(chatId, tgId, Number(data.split(':')[2]), msgId);
    return;
  }
  if (data.startsWith('kp:toggle_kd:')) {
    const sid = Number(data.split(':')[2]);
    const s = await loadSession(sid);
    if (!s) return;
    const nextMode = s.draft.engineering_kd?.mode === 'included' ? 'separate_percent' : 'included';
    s.draft.engineering_kd = { ...(s.draft.engineering_kd || {}), mode: nextMode, percent: s.draft.engineering_kd?.percent || 7 };
    await createOrSaveSession(tgId, s.draft, 'draft', 4, sid);
    await showEconomicsStep(chatId, tgId, sid, msgId);
    return;
  }
  if (data.startsWith('kp:toggle_night:')) {
    const sid = Number(data.split(':')[2]);
    const s = await loadSession(sid);
    if (!s) return;
    const night = !s.draft.logistics?.night_window;
    s.draft.logistics = { ...(s.draft.logistics || {}), night_window: night, montage_percent: night ? 18 : 12 };
    await createOrSaveSession(tgId, s.draft, 'draft', 4, sid);
    await showEconomicsStep(chatId, tgId, sid, msgId);
    return;
  }
  if (data.startsWith('kp:toggle_region:')) {
    const sid = Number(data.split(':')[2]);
    const s = await loadSession(sid);
    if (!s) return;
    s.draft.logistics = { ...(s.draft.logistics || {}), region_crating: !s.draft.logistics?.region_crating };
    await createOrSaveSession(tgId, s.draft, 'draft', 4, sid);
    await showEconomicsStep(chatId, tgId, sid, msgId);
    return;
  }
  if (data.startsWith('kp:ask_disc:')) {
    const sid = Number(data.split(':')[2]);
    await setState(tgId, { flow: 'kp_wizard', step: 'discount', data: { sessionId: sid } });
    await sendHtml(chatId, 'Введите скидку в процентах (0–40):', buildReplyMarkup([navRow(true)]));
    return;
  }
  if (data.startsWith('kp:terms:')) {
    await showTermsStep(chatId, tgId, Number(data.split(':')[2]), msgId);
    return;
  }
  if (data.startsWith('kp:pay:')) {
    const [, , sid, preset] = data.split(':');
    const s = await loadSession(sid);
    if (!s) return;
    s.draft.terms = { ...(s.draft.terms || {}), payment_schedule: preset === '70-30' ? '70% / 30%' : '50% / 30% / 20%' };
    await createOrSaveSession(tgId, s.draft, 'draft', 5, sid);
    await showTermsStep(chatId, tgId, Number(sid), msgId);
    return;
  }
  if (data.startsWith('kp:valid:')) {
    const [, , sid, days] = data.split(':');
    const s = await loadSession(sid);
    if (!s) return;
    s.draft.valid_days = Number(days) || 30;
    await createOrSaveSession(tgId, s.draft, 'draft', 5, sid);
    await showTermsStep(chatId, tgId, Number(sid), msgId);
    return;
  }
  if (data.startsWith('kp:ask_audit:')) {
    const sid = Number(data.split(':')[2]);
    await setState(tgId, { flow: 'kp_wizard', step: 'audit_note', data: { sessionId: sid } });
    await sendHtml(chatId, 'Введите замечание инженерного аудита входящего ТЗ:', buildReplyMarkup([navRow(true)]));
    return;
  }
  if (data.startsWith('kp:summary:')) {
    await showKpSummary(chatId, tgId, Number(data.split(':')[2]), msgId);
    return;
  }
  if (data.startsWith('kp:quick_build:')) {
    const sid = Number(data.split(':')[2]);
    await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
    await handleKpBuild(chatId, tgId, sid, msgId);
    return;
  }
  if (data.startsWith('kp:quick_tax:')) {
    const sid = Number(data.split(':')[2]);
    const s = await loadSession(sid);
    if (!s) return;
    s.draft.tax_mode = s.draft.tax_mode === 'usn' ? 'vat22' : 'usn';
    s.draft.vat_rate = 22;
    let nextDraft = s.draft;
    if (Number(nextDraft.target_total || 0) > 0) {
      nextDraft = fitDraftToTargetTotal(nextDraft, nextDraft.target_total, s.presets).draft;
    }
    await createOrSaveSession(tgId, nextDraft, 'draft', 2, sid);
    await renderQuickKpCard(chatId, tgId, sid, { isUpdate: true, messageId: msgId });
    return;
  }
  if (data.startsWith('kp:build:')) {
    await handleKpBuild(chatId, tgId, Number(data.split(':')[2]), msgId);
    return;
  }
  if (data.startsWith('kp:json:')) {
    const s = await loadSession(Number(data.split(':')[2]));
    if (!s) return;
    const bytes = utf8ToBytes(JSON.stringify(s.computed, null, 2));
    await api.sendDocument({
      chat_id: chatId,
      document: new InputFile(bytes, `kp_data_${s.computed.kp_number.replace(/[^\w-]+/g, '_')}.json`, {
        type: 'application/json',
      }),
      caption: `Единый источник данных для КП ${s.computed.kp_number}`,
    });
  }
}
