import { api, db } from 'sdk';
import { desc, eq } from 'sdk/db';
import { galleryDrafts, galleryPendingOps, jobs } from '../schema.js';
import { CATEGORIES, SITE_URL, SPANS, WEBAPP_URL } from './config.js';
import { dispatchLocalAi, fetchLocalAiJob, generateGalleryCopy, hasCloudAiKey } from './ai.js';
import {
  dispatchWorkflow,
  ensureGallerySeeded,
  getGalleryItem,
  listGalleryItems,
  syncGalleryFromGitHub,
} from './github.js';
import {
  btn,
  cleanPlain,
  copyBtn,
  escHtml,
  isValidHttpsUrl,
  nowSec,
  webAppBtn,
} from './html.js';
import { navRow, pushNav, setState } from './nav.js';
import { buildReplyMarkup, editHtml, react, sendHtml, streamDraft } from './tg.js';

const PAGE_SIZE = 6;

function categoryLabel(catId) {
  return CATEGORIES.find((c) => c.id === catId)?.label || catId;
}

export async function showGalleryMenu(chatId, tgId, messageId = null) {
  await ensureGallerySeeded();
  await pushNav(tgId, 'gallery:menu');
  const items = await listGalleryItems({ includeHidden: true });
  const draftsCount = await db.$count(galleryDrafts, eq(galleryDrafts.ownerTgId, Number(tgId)));
  const pendingOps = await db.$count(galleryPendingOps, eq(galleryPendingOps.ownerTgId, Number(tgId)));

  const html =
    `<b>Галерея formalabpro.tech</b>\n\n` +
    `Кейсов в базе: <b>${items.length}</b>\n` +
    `Черновиков: <b>${draftsCount}</b>\n` +
    `В очереди на публикацию: <b>${pendingOps}</b>\n\n` +
    `Скиньте 1 фото или целый альбом прямо в чат: бот сам предложит создать кейс, добавить ракурс или заменить обложку.`;

  const rows = [
    [btn('Новый кейс в портфолио', 'gal:new', 'success')],
    [btn('Список кейсов и правки', 'gal:list:0', 'primary')],
    [btn('Синхронизировать с сайтом', 'gal:sync')],
  ];
  if (pendingOps > 0) {
    rows.push([btn(`Опубликовать пакет (${pendingOps})`, 'gal:flush_ops', 'success')]);
  }
  if (isValidHttpsUrl(WEBAPP_URL)) {
    rows.push([webAppBtn('Открыть в FORMALAB Studio', WEBAPP_URL, 'primary')]);
  }
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showPhotoRoutingMenu(chatId, tgId, photos, caption = '') {
  const first = photos[0];
  const countLabel = photos.length > 1 ? `альбом (${photos.length} фото)` : 'фото';
  await setState(tgId, {
    flow: 'photo_pick',
    step: 'choose_action',
    data: { photos, caption: cleanPlain(caption || '') },
  });
  await pushNav(tgId, 'photo:pick');

  const html =
    `<b>Получено: ${countLabel}</b>\n` +
    (caption ? `Подпись: <i>${escHtml(cleanPlain(caption, 140))}</i>\n\n` : '\n') +
    `Куда применить ${photos.length > 1 ? 'эту серию' : 'это фото'}?\n` +
    (photos.length > 1 ? 'Первое фото станет обложкой, остальные уйдут в дополнительные ракурсы.\n' : '');

  const kb = buildReplyMarkup([
    [btn('Новый кейс — описать по фото (AI)', 'photo:new_case_ai', 'success')],
    [btn('Новый кейс (своя заметка)', 'photo:new_case', 'primary')],
    [btn('Добавить ракурс', 'photo:add_slide:0'), btn('Заменить обложку', 'photo:replace_cover:0')],
    [btn('Разобрать фото как ТЗ для КП', 'photo:attach_kp')],
    navRow(false),
  ]);

  await sendHtml(chatId, html, kb);
}

export async function showGalleryList(chatId, tgId, page = 0, mode = 'manage', messageId = null) {
  await ensureGallerySeeded();
  const items = await listGalleryItems({ includeHidden: true });
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const slice = items.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const prefix =
    mode === 'add_slide'
      ? 'photo:do_slide:'
      : mode === 'replace_cover'
        ? 'photo:do_cover:'
        : 'gal:view:';

  const heading =
    mode === 'add_slide'
      ? 'Выберите кейс для нового ракурса'
      : mode === 'replace_cover'
        ? 'Выберите кейс для замены обложки'
        : 'Портфолио сайта';

  const html =
    `<b>${heading}</b> (стр. ${safePage + 1}/${totalPages})\n` +
    `Всего кейсов: <b>${items.length}</b>`;

  const rows = slice.map((item, idx) => {
    const slidesCount = 1 + (Array.isArray(item.images) ? item.images.length : 0);
    const num = safePage * PAGE_SIZE + idx + 1;
    const label = `${num}. ${item.title.slice(0, 28)} (${slidesCount} ф.)`;
    return [btn(label, `${prefix}${item.id}`)];
  });

  const pager = [];
  if (safePage > 0) {
    const cb =
      mode === 'add_slide'
        ? `photo:add_slide:${safePage - 1}`
        : mode === 'replace_cover'
          ? `photo:replace_cover:${safePage - 1}`
          : `gal:list:${safePage - 1}`;
    pager.push(btn('←', cb));
  }
  if (safePage < totalPages - 1) {
    const cb =
      mode === 'add_slide'
        ? `photo:add_slide:${safePage + 1}`
        : mode === 'replace_cover'
          ? `photo:replace_cover:${safePage + 1}`
          : `gal:list:${safePage + 1}`;
    pager.push(btn('→', cb));
  }
  if (pager.length) rows.push(pager);
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function showCaseCard(chatId, tgId, caseId, messageId = null) {
  const item = await getGalleryItem(caseId);
  if (!item) {
    await sendHtml(chatId, 'Кейс не найден. Обновите список.', buildReplyMarkup([navRow(true)]));
    return;
  }
  await pushNav(tgId, 'gal:view', { caseId });

  const slidesCount = 1 + (Array.isArray(item.images) ? item.images.length : 0);
  const html =
    `<b>${escHtml(item.title)}</b>\n` +
    `Категория: <b>${escHtml(categoryLabel(item.category))}</b> · Формат: <code>${escHtml(item.span)}</code> · Фото: <b>${slidesCount}</b>\n\n` +
    `${escHtml(item.description)}\n\n` +
    (item.materials ? `<b>Материалы:</b> ${escHtml(item.materials)}\n` : '') +
    (item.result ? `<b>Итог:</b> ${escHtml(item.result)}` : '');

  const copy = copyBtn('Скопировать описание', `${item.title}. ${item.description}`);
  const rows = [
    [btn('Поднять на 1-е место', `gal:move:${item.id}:top`, 'primary')],
    [btn('Выше', `gal:move:${item.id}:up`), btn('Ниже', `gal:move:${item.id}:down`)],
    [btn('Переписать через AI', `gal:ai_edit:${item.id}`, 'primary')],
    [btn('Удалить с сайта', `gal:del_ask:${item.id}`, 'danger')],
  ];
  if (copy) rows.push([copy]);
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

function inferSpanFromPhoto(photo) {
  if (!photo || !photo.width || !photo.height) return 'landscape';
  if (photo.height / photo.width > 1.15) return 'portrait';
  if (photo.width / photo.height > 1.25) return 'landscape';
  return 'square';
}

export async function startNewCaseWizard(chatId, tgId, photos = [], caption = '') {
  const cover = photos[0] || null;
  const slides = photos.slice(1).map((p, idx) => ({
    telegram_file_id: p.fileId,
    alt: `Дополнительный ракурс ${idx + 2}`,
    caption: '',
  }));

  const draftPayload = {
    title: caption ? cleanPlain(caption, 60) : '',
    category: 'Private Interior',
    span: inferSpanFromPhoto(cover),
    coverFileId: cover?.fileId || '',
    coverWidth: cover?.width || 0,
    coverHeight: cover?.height || 0,
    slides,
    materials: '',
    description: '',
    task: '',
    scope: '',
    result: '',
    alt: '',
    notes: caption || '',
  };

  await setState(tgId, {
    flow: 'gallery_new',
    step: cover ? 'ask_notes' : 'await_cover',
    data: draftPayload,
  });

  if (!cover) {
    await sendHtml(
      chatId,
      '<b>Новый кейс в портфолио</b>\n\nПришлите обложку кейса (1 фото или сразу альбом со всеми ракурсами).',
      buildReplyMarkup([navRow(true)]),
    );
    return;
  }

  const html =
    `<b>Новый кейс (${1 + slides.length} фото)</b>\n\n` +
    `Автоформат карточки: <code>${draftPayload.span}</code>\n\n` +
    `Напишите или надиктуйте 1–2 фразы о проекте: что делали, какие материалы, район/объект.\n` +
    `Пример: <i>"Шкаф-витрина 4 м, шпон американского ореха из одного кноля, латунь, запил 45, ЖК в Хамовниках"</i>.`;

  await sendHtml(
    chatId,
    html,
    buildReplyMarkup([
      [btn('Описать автоматически по фото (AI)', 'gal:vision_auto', 'primary')],
      [btn('Изменить формат карточки', 'gal:pick_span')],
      navRow(true),
    ]),
  );
}

export async function generateAndPreviewDraft(chatId, tgId, notesText, existingData, { forceTemplate = false } = {}) {
  if (!forceTemplate && !(await hasCloudAiKey())) {
    const dispatched = await dispatchLocalAi('gallery-copy', {
      cover_file_id: existingData.coverFileId || '',
      notes: notesText || '',
      title: existingData.title || '',
      category: existingData.category || '',
      materials: existingData.materials || '',
      notify_chat_id: chatId,
      meta: { owner_tg_id: Number(tgId) },
    });
    if (dispatched.ok) {
      await setState(tgId, {
        flow: 'gallery_new',
        step: 'ai_waiting',
        data: { ...existingData, notes: notesText || '' },
      });
      await sendHtml(
        chatId,
        existingData.coverFileId
          ? '<b>Анализирую фото и заметку локальной моделью Qwen3.5-2B на сервере</b>\nОбычно это занимает 30–60 сек. Готовая карточка придёт сюда с кнопкой применения.'
          : '<b>Готовлю инженерное описание локальной моделью Qwen3.5-2B на сервере</b>\nОбычно это занимает 20–40 сек. Результат придёт прямо в чат.',
        buildReplyMarkup([
          [btn('Собрать сразу по шаблону', 'gal:template_now')],
          navRow(true),
        ]),
      );
      return;
    }
  }

  const draftId = Math.floor(Date.now() % 100000000);
  const progressMsg = await sendHtml(chatId, 'Собираю инженерное описание кейса без воды...');
  const generated = await generateGalleryCopy(
    {
      notes: notesText,
      title: existingData.title,
      category: existingData.category,
      materials: existingData.materials,
    },
    async (chunk) => {
      await streamDraft(chatId, draftId, chunk, progressMsg?.message_id);
    },
  );

  const merged = {
    ...existingData,
    ...generated,
    notes: notesText,
  };

  await saveAndRenderGalleryDraft(chatId, tgId, merged, progressMsg?.message_id);
}

async function saveAndRenderGalleryDraft(chatId, tgId, merged, messageId = null) {
  const ts = nowSec();
  const inserted = await db
    .insert(galleryDrafts)
    .values({
      ownerTgId: Number(tgId),
      mode: merged.mode || 'new_case',
      targetCaseId: merged.targetCaseId || null,
      status: 'draft',
      payload: merged,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning({ id: galleryDrafts.id });

  const dbDraftId = inserted?.[0]?.id || 0;
  merged.dbDraftId = dbDraftId;

  await setState(tgId, {
    flow: 'gallery_new',
    step: 'preview',
    data: merged,
  });

  await renderDraftPreview(chatId, tgId, merged, messageId);
}

export async function applyLocalGalleryCopy(chatId, tgId, jobId, messageId = null) {
  const { getState } = await import('./nav.js');
  const job = await fetchLocalAiJob(jobId);
  if (!job.ok || job.status !== 'done' || !job.result) {
    await sendHtml(chatId, `Не удалось загрузить результат AI: ${escHtml(job.error || job.status || 'неизвестно')}`);
    return;
  }
  const st = await getState(tgId);
  const base = st.data || {};
  const r = job.result;
  const merged = {
    ...base,
    title: r.title || base.title || 'Новый проект',
    category: r.category || base.category || 'Private Interior',
    materials: r.materials || base.materials || '',
    description: r.description || '',
    task: r.task || '',
    scope: r.scope || '',
    result: r.result || '',
    alt: r.alt || r.title || '',
    source: r.vision_used ? 'local_vision' : 'local_ai',
  };
  await saveAndRenderGalleryDraft(chatId, tgId, merged, messageId);
}

export async function renderDraftPreview(chatId, tgId, data, messageId = null) {
  const sourceNote =
    data.source === 'local_vision'
      ? 'Подготовлено локальным AI FORMALAB по фото (Qwen3.5-2B Vision)'
      : data.source === 'local_ai'
        ? 'Подготовлено локальным AI FORMALAB (Qwen3.5-2B)'
        : data.source === 'ai'
          ? 'Подготовлено AI-копирайтером (anti-ai-slop)'
          : 'Собрано по шаблону цеха';
  const slidesCount = 1 + (Array.isArray(data.slides) ? data.slides.length : 0);

  const html =
    `<b>Предпросмотр кейса для сайта</b>\n` +
    `<i>${sourceNote}</i>\n\n` +
    `<b>Название:</b> ${escHtml(data.title)}\n` +
    `<b>Категория:</b> ${escHtml(categoryLabel(data.category))} · <code>${escHtml(data.span)}</code> · Фото: ${slidesCount}\n` +
    `<b>Материалы:</b> ${escHtml(data.materials)}\n\n` +
    `<b>Описание:</b> ${escHtml(data.description)}\n\n` +
    `<b>Задача:</b> ${escHtml(data.task)}\n` +
    `<b>Объём работ:</b> ${escHtml(data.scope)}\n` +
    `<b>Итог:</b> ${escHtml(data.result)}`;

  const copy = copyBtn('Скопировать описание', `${data.title}. ${data.description}`);
  const rows = [
    [btn('Опубликовать на сайт', 'gal:publish_draft', 'success')],
    [btn('Переписать', 'gal:regen_draft', 'primary'), btn('Сменить категорию', 'gal:pick_cat')],
    [btn('Править название', 'gal:edit_field:title'), btn('Править материалы', 'gal:edit_field:materials')],
    [btn('Сохранить в черновики', 'gal:save_draft')],
  ];
  if (copy) rows.push([copy]);
  rows.push(navRow(true));

  const kb = buildReplyMarkup(rows);
  if (messageId) await editHtml(chatId, messageId, html, kb);
  else await sendHtml(chatId, html, kb);
}

export async function publishCurrentDraft(chatId, tgId, triggerMsgId = null) {
  const { getState } = await import('./nav.js');
  const st = await getState(tgId);
  const d = st.data || {};
  if (!d.coverFileId && !d.targetCaseId) {
    await sendHtml(chatId, 'В черновике не хватает обложки. Начните заново через /gallery.');
    return;
  }

  if (triggerMsgId) await react(chatId, triggerMsgId, '⚡');

  const op =
    d.mode === 'replace_cover'
      ? {
          op: 'replace_cover',
          id: d.targetCaseId,
          cover: { telegram_file_id: d.coverFileId },
          alt: d.alt,
          span: d.span,
        }
      : {
          op: 'add_case',
          title: d.title,
          category: d.category,
          span: d.span,
          description: d.description,
          materials: d.materials,
          task: d.task,
          scope: d.scope,
          result: d.result,
          alt: d.alt,
          cover: { telegram_file_id: d.coverFileId },
          slides: d.slides || [],
        };

  const dispatchRes = await dispatchWorkflow('gallery_publish', {
    ops: [op],
    notify_chat_id: chatId,
    requested_by: tgId,
    commit_message: `chore(gallery): publish ${d.title || d.targetCaseId || 'case'} via @formalabbot`,
  });

  if (dispatchRes.ok) {
    const jobId = `gal_${Date.now()}`;
    await db
      .insert(jobs)
      .values({
        id: jobId,
        kind: 'gallery_publish',
        chatId,
        ownerTgId: Number(tgId),
        refId: d.title || d.targetCaseId || '',
        status: 'dispatched',
        summary: `Публикация "${d.title || ''}"`,
        createdAt: nowSec(),
      })
      .run();

    if (d.dbDraftId) {
      await db
        .update(galleryDrafts)
        .set({ status: 'published', updatedAt: nowSec() })
        .where(eq(galleryDrafts.id, Number(d.dbDraftId)))
        .run();
    }

    await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
    const targetLabel = dispatchRes.backend === 'vps' ? 'на сервере FORMALAB (3–5 сек)' : 'на GitHub Actions';
    await sendHtml(
      chatId,
      `<b>Публикация запущена ${targetLabel}</b>\n\n` +
        `Кейс: <b>${escHtml(d.title || d.targetCaseId)}</b>\n` +
        `Сервер сожмёт фото в настоящий WebP, обновит <code>gallery.json</code> и <code>imageDimensions.ts</code>, пересоберёт сайт и сразу выложит обновление.\n\n` +
        `Как только сборка закончится, пришлю уведомление со ссылкой на ${SITE_URL}/#gallery.`,
      buildReplyMarkup([navRow(false)]),
    );
    return;
  }

  // Save into pending ops queue if GitHub PAT is not configured yet.
  await db
    .insert(galleryPendingOps)
    .values({
      ownerTgId: Number(tgId),
      op: op.op,
      payload: op,
      createdAt: nowSec(),
    })
    .run();

  await sendHtml(
    chatId,
    `<b>Правка сохранена в очередь публикации</b>\n\n` +
      `Причина отложенного запуска: ${escHtml(dispatchRes.error)}\n\n` +
      `Как только подключите GitHub PAT в FORMALAB Studio (или через <code>/config github_pat</code>), нажмите "Опубликовать пакет" в /gallery.`,
    buildReplyMarkup([[btn('К галерее', 'gal:menu', 'primary')], navRow(false)]),
  );
}

export async function handleGalleryCallback(cq, data, role) {
  const chatId = cq.message?.chat?.id;
  const msgId = cq.message?.message_id;
  const tgId = cq.from.id;
  const { getState } = await import('./nav.js');

  if (data === 'gal:menu') {
    await showGalleryMenu(chatId, tgId, msgId);
    return;
  }
  if (data === 'gal:new') {
    await startNewCaseWizard(chatId, tgId);
    return;
  }
  if (data.startsWith('gal:list:')) {
    const page = Number(data.split(':')[2]) || 0;
    await showGalleryList(chatId, tgId, page, 'manage', msgId);
    return;
  }
  if (data.startsWith('gal:view:')) {
    const caseId = data.slice('gal:view:'.length);
    await showCaseCard(chatId, tgId, caseId, msgId);
    return;
  }
  if (data === 'gal:sync') {
    const res = await syncGalleryFromGitHub();
    if (res.ok) {
      await sendHtml(chatId, `Синхронизировано с сайтом: <b>${res.count}</b> кейсов.`, buildReplyMarkup([[btn('К галерее', 'gal:menu', 'primary')]]));
    } else {
      await sendHtml(chatId, `Не удалось синхронизировать: ${escHtml(res.error)}`, buildReplyMarkup([navRow(true)]));
    }
    return;
  }
  if (data === 'gal:flush_ops') {
    const opsRows = await db.select().from(galleryPendingOps).where(eq(galleryPendingOps.ownerTgId, Number(tgId))).orderBy(desc(galleryPendingOps.createdAt)).all();
    if (!opsRows.length) {
      await sendHtml(chatId, 'Очередь публикаций пуста.', buildReplyMarkup([navRow(true)]));
      return;
    }
    const ops = [...opsRows].reverse().map((r) => r.payload);
    const res = await dispatchWorkflow('gallery_publish', {
      ops,
      notify_chat_id: chatId,
      requested_by: tgId,
      commit_message: `chore(gallery): batch publish ${ops.length} change(s) via @formalabbot`,
    });
    if (!res.ok) {
      await sendHtml(chatId, `Запуск не удался: ${escHtml(res.error)}`, buildReplyMarkup([navRow(true)]));
      return;
    }
    await db.delete(galleryPendingOps).where(eq(galleryPendingOps.ownerTgId, Number(tgId))).run();
    await react(chatId, msgId, '⚡');
    await sendHtml(chatId, `Запущена пакетная публикация: <b>${ops.length}</b> изменений отправлены на сервер.`, buildReplyMarkup([navRow(false)]));
    return;
  }
  if (data === 'photo:new_case_ai') {
    const st = await getState(tgId);
    const photos = st.data?.photos || [];
    const caption = st.data?.caption || '';
    const cover = photos[0] || null;
    const slides = photos.slice(1).map((p, idx) => ({
      telegram_file_id: p.fileId,
      alt: `Дополнительный ракурс ${idx + 2}`,
      caption: '',
    }));
    const draftPayload = {
      title: caption ? cleanPlain(caption, 60) : '',
      category: 'Private Interior',
      span: inferSpanFromPhoto(cover),
      coverFileId: cover?.fileId || '',
      coverWidth: cover?.width || 0,
      coverHeight: cover?.height || 0,
      slides,
      materials: '',
      description: '',
      task: '',
      scope: '',
      result: '',
      alt: '',
      notes: caption,
    };
    await generateAndPreviewDraft(chatId, tgId, caption, draftPayload);
    return;
  }
  if (data === 'photo:new_case') {
    const st = await getState(tgId);
    const photos = st.data?.photos || [];
    await startNewCaseWizard(chatId, tgId, photos, st.data?.caption || '');
    return;
  }
  if (data.startsWith('photo:add_slide:')) {
    const page = Number(data.split(':')[2]) || 0;
    await showGalleryList(chatId, tgId, page, 'add_slide', msgId);
    return;
  }
  if (data.startsWith('photo:replace_cover:')) {
    const page = Number(data.split(':')[2]) || 0;
    await showGalleryList(chatId, tgId, page, 'replace_cover', msgId);
    return;
  }
  if (data.startsWith('photo:do_slide:')) {
    const caseId = data.slice('photo:do_slide:'.length);
    const st = await getState(tgId);
    const photos = st.data?.photos || [];
    if (!photos.length) {
      await sendHtml(chatId, 'Фото не найдено в сессии. Пришлите фото ещё раз.');
      return;
    }
    const op = {
      op: 'add_slides',
      id: caseId,
      slides: photos.map((p, idx) => ({
        telegram_file_id: p.fileId,
        caption: st.data?.caption || '',
        alt: `Ракурс ${idx + 2}`,
      })),
    };
    const res = await dispatchWorkflow('gallery_publish', {
      ops: [op],
      notify_chat_id: chatId,
      requested_by: tgId,
      commit_message: `chore(gallery): add ${photos.length} slide(s) to ${caseId}`,
    });
    if (!res.ok) {
      await db.insert(galleryPendingOps).values({ ownerTgId: Number(tgId), op: op.op, payload: op, createdAt: nowSec() }).run();
      await sendHtml(chatId, `Добавлено в очередь (${escHtml(res.error)}).`, buildReplyMarkup([[btn('К галерее', 'gal:menu', 'primary')]]));
      return;
    }
    await react(chatId, msgId, '⚡');
    await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
    await sendHtml(chatId, `Новые ракурсы (${photos.length} шт.) отправлены на публикацию в кейс <code>${escHtml(caseId)}</code>.`, buildReplyMarkup([navRow(false)]));
    return;
  }
  if (data.startsWith('photo:do_cover:')) {
    const caseId = data.slice('photo:do_cover:'.length);
    const st = await getState(tgId);
    const first = (st.data?.photos || [])[0];
    if (!first) {
      await sendHtml(chatId, 'Фото не найдено в сессии. Пришлите фото ещё раз.');
      return;
    }
    const op = {
      op: 'replace_cover',
      id: caseId,
      cover: { telegram_file_id: first.fileId },
      span: inferSpanFromPhoto(first),
    };
    const res = await dispatchWorkflow('gallery_publish', {
      ops: [op],
      notify_chat_id: chatId,
      requested_by: tgId,
      commit_message: `chore(gallery): replace cover for ${caseId}`,
    });
    if (!res.ok) {
      await db.insert(galleryPendingOps).values({ ownerTgId: Number(tgId), op: op.op, payload: op, createdAt: nowSec() }).run();
      await sendHtml(chatId, `Замена обложки добавлена в очередь (${escHtml(res.error)}).`, buildReplyMarkup([[btn('К галерее', 'gal:menu', 'primary')]]));
      return;
    }
    await react(chatId, msgId, '⚡');
    await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
    await sendHtml(chatId, `Замена обложки для <code>${escHtml(caseId)}</code> запущена на сервере.`, buildReplyMarkup([navRow(false)]));
    return;
  }
  if (data === 'gal:pick_span') {
    const rows = SPANS.map((s) => [btn(s.label, `gal:set_span:${s.id}`)]);
    rows.push(navRow(true));
    await editHtml(chatId, msgId, 'Выберите формат карточки в карусели:', buildReplyMarkup(rows));
    return;
  }
  if (data.startsWith('gal:set_span:')) {
    const span = data.slice('gal:set_span:'.length);
    const st = await getState(tgId);
    const next = { ...(st.data || {}), span };
    await setState(tgId, { data: next });
    if (st.step === 'preview') await renderDraftPreview(chatId, tgId, next, msgId);
    else await sendHtml(chatId, `Формат установлен: <code>${escHtml(span)}</code>. Теперь пришлите заметку о проекте.`, buildReplyMarkup([navRow(true)]));
    return;
  }
  if (data === 'gal:pick_cat') {
    const rows = CATEGORIES.map((c) => [btn(c.label, `gal:set_cat:${c.id}`)]);
    rows.push(navRow(true));
    await editHtml(chatId, msgId, 'Выберите категорию кейса:', buildReplyMarkup(rows));
    return;
  }
  if (data.startsWith('gal:set_cat:')) {
    const cat = data.slice('gal:set_cat:'.length);
    const st = await getState(tgId);
    const next = { ...(st.data || {}), category: cat };
    await setState(tgId, { data: next });
    await renderDraftPreview(chatId, tgId, next, msgId);
    return;
  }
  if (data.startsWith('gal:edit_field:')) {
    const field = data.slice('gal:edit_field:'.length);
    await setState(tgId, { flow: 'gallery_new', step: `edit_${field}` });
    const label = field === 'title' ? 'новое название кейса' : 'список материалов через запятую';
    await sendHtml(chatId, `Введите ${label}:`, buildReplyMarkup([navRow(true)]));
    return;
  }
  if (data === 'gal:vision_auto') {
    const st = await getState(tgId);
    await generateAndPreviewDraft(chatId, tgId, st.data?.notes || '', st.data || {});
    return;
  }
  if (data === 'gal:template_now') {
    const st = await getState(tgId);
    await generateAndPreviewDraft(chatId, tgId, st.data?.notes || st.data?.title || '', st.data || {}, {
      forceTemplate: true,
    });
    return;
  }
  if (data === 'gal:regen_draft') {
    const st = await getState(tgId);
    await generateAndPreviewDraft(chatId, tgId, st.data?.notes || st.data?.title || '', st.data || {});
    return;
  }
  if (data === 'gal:save_draft') {
    await setState(tgId, { flow: 'idle', step: 'idle', data: {} });
    await sendHtml(chatId, 'Черновик сохранён. Вернуться к нему можно через /drafts.', buildReplyMarkup([[btn('К галерее', 'gal:menu', 'primary')]]));
    return;
  }
  if (data === 'gal:publish_draft') {
    await publishCurrentDraft(chatId, tgId, msgId);
    return;
  }
  if (data.startsWith('gal:move:')) {
    const [, , caseId, dir] = data.split(':');
    const op = { op: 'reorder', move: { id: caseId, direction: dir } };
    await db.insert(galleryPendingOps).values({ ownerTgId: Number(tgId), op: op.op, payload: op, createdAt: nowSec() }).run();
    await sendHtml(
      chatId,
      `Перестановка <code>${escHtml(caseId)}</code> (${escHtml(dir)}) добавлена в пакет публикации.`,
      buildReplyMarkup([[btn('Опубликовать пакет', 'gal:flush_ops', 'success')], [btn('К галерее', 'gal:menu', 'primary')]]),
    );
    return;
  }
  if (data.startsWith('gal:del_ask:')) {
    const caseId = data.slice('gal:del_ask:'.length);
    await editHtml(
      chatId,
      msgId,
      `Точно удалить кейс <code>${escHtml(caseId)}</code> из галереи сайта?`,
      buildReplyMarkup([
        [btn('Да, удалить', `gal:del_ok:${caseId}`, 'danger')],
        [btn('Отмена', `gal:view:${caseId}`)],
      ]),
    );
    return;
  }
  if (data.startsWith('gal:del_ok:')) {
    const caseId = data.slice('gal:del_ok:'.length);
    const op = { op: 'delete_case', id: caseId };
    await db.insert(galleryPendingOps).values({ ownerTgId: Number(tgId), op: op.op, payload: op, createdAt: nowSec() }).run();
    await editHtml(
      chatId,
      msgId,
      `Удаление <code>${escHtml(caseId)}</code> добавлено в очередь. Нажмите "Опубликовать пакет", чтобы обновить сайт.`,
      buildReplyMarkup([[btn('Опубликовать пакет', 'gal:flush_ops', 'success')], [btn('К галерее', 'gal:menu', 'primary')]]),
    );
    return;
  }
  if (data.startsWith('gal:ai_edit:')) {
    const caseId = data.slice('gal:ai_edit:'.length);
    const item = await getGalleryItem(caseId);
    if (!item) return;
    await generateAndPreviewDraft(chatId, tgId, `${item.title}. ${item.description}`, {
      mode: 'edit_case',
      targetCaseId: caseId,
      title: item.title,
      category: item.category,
      materials: item.materials,
      span: item.span,
      coverFileId: '',
    });
    return;
  }
  // Keep role referenced so linter stays quiet if role rules expand later.
  if (!role) return;
}
