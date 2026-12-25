import { api, fetch, kv } from 'sdk';
import { CATEGORIES, RAL_CATALOG } from './config.js';
import { getWorkerConfig } from './github.js';
import { cleanPlain, isValidHttpsUrl, stripSlop, uint8ToBase64 } from './html.js';

export async function hasCloudAiKey() {
  const apiKey = await kv.get('secret:ai_api_key');
  return typeof apiKey === 'string' && apiKey.trim().length > 0;
}

export async function dispatchLocalAi(endpointSuffix, payload) {
  const worker = await getWorkerConfig();
  if (!worker.configured) {
    return { ok: false, reason: 'no_worker' };
  }
  try {
    const res = await fetch(`${worker.url}/api/ai/${endpointSuffix}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${worker.token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'formalabpro-bot/1.0',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, reason: `HTTP_${res.status}` };
    }
    const data = await res.json();
    return { ok: true, jobId: data.job_id || '' };
  } catch (err) {
    return { ok: false, reason: 'network_error', error: String(err?.message || err) };
  }
}

export async function fetchLocalAiJob(jobId) {
  const worker = await getWorkerConfig();
  if (!worker.configured) {
    return { ok: false, error: 'Сервер FORMALAB не подключён.' };
  }
  try {
    const res = await fetch(`${worker.url}/api/ai/job/${encodeURIComponent(String(jobId || ''))}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${worker.token}`,
        'User-Agent': 'formalabpro-bot/1.0',
      },
    });
    if (!res.ok) {
      return { ok: false, error: `Результат не найден (HTTP ${res.status}).` };
    }
    return await res.json();
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

async function getAiSettings() {
  const [apiKey, provider, model, base] = await kv.getMany([
    'secret:ai_api_key',
    'config:ai_provider',
    'config:ai_model',
    'config:ai_base',
  ]);
  return {
    apiKey: typeof apiKey === 'string' ? apiKey.trim() : '',
    provider: typeof provider === 'string' && provider.trim() ? provider.trim().toLowerCase() : 'gemini',
    model: typeof model === 'string' && model.trim() ? model.trim() : 'gemini-2.5-flash',
    base: typeof base === 'string' && base.trim() ? base.trim().replace(/\/+$/, '') : '',
  };
}

function extractJsonObject(raw) {
  const text = String(raw || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callLlm(systemPrompt, userPrompt, opts = {}) {
  const cfg = await getAiSettings();
  if (!cfg.apiKey) {
    return { ok: false, reason: 'no_ai_key' };
  }

  try {
    if (cfg.provider === 'openai') {
      if (cfg.base && !isValidHttpsUrl(cfg.base)) {
        return { ok: false, reason: 'invalid_ai_base' };
      }
      const endpoint = `${cfg.base || 'https://api.openai.com/v1'}/chat/completions`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini',
          temperature: opts.temperature ?? 0.3,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        return { ok: false, reason: `HTTP_${res.status}`, error: (await res.text()).slice(0, 200) };
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || '';
      return text ? { ok: true, text } : { ok: false, reason: 'empty_response' };
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model || 'gemini-2.5-flash')}:generateContent`;
    const parts = [{ text: userPrompt }];
    if (opts.inlineData) {
      parts.push({ inlineData: opts.inlineData });
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: opts.temperature ?? 0.3,
          maxOutputTokens: opts.maxTokens ?? 900,
        },
      }),
    });
    if (!res.ok) {
      return { ok: false, reason: `HTTP_${res.status}`, error: (await res.text()).slice(0, 200) };
    }
    const data = await res.json();
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('\n')
      .trim();
    return text ? { ok: true, text } : { ok: false, reason: 'empty_response' };
  } catch (err) {
    return { ok: false, reason: 'network_error', error: String(err?.message || err) };
  }
}

export function trimMaterialTags(materials) {
  const parts = String(materials || '')
    .split(',')
    .map((s) => cleanPlain(s))
    .filter(Boolean);
  if (parts.length === 0) return '';
  const trimmed = parts.map((p, idx) => {
    if (idx < 2 && p.length > 32) {
      const cut = p.slice(0, 31);
      const sp = cut.lastIndexOf(' ');
      return (sp > 14 ? cut.slice(0, sp) : cut).trim();
    }
    return p;
  });
  return trimmed.join(', ') + '.';
}

function deterministicGalleryCopy({ notes, title, category, materials }) {
  const cleanNotes = cleanPlain(notes || '');
  const inferredTitle = cleanPlain(title || cleanNotes.split(/[.,;]/)[0] || 'Архитектурный проект', 48);
  const inferredCat = CATEGORIES.some((c) => c.id === category) ? category : 'Private Interior';
  const matLine = trimMaterialTags(materials || 'Натуральный шпон, МДФ в матовой эмали, скрытая фурнитура');
  return {
    title: inferredTitle,
    category: inferredCat,
    materials: matLine,
    description: `${inferredTitle}: ${cleanNotes ? cleanNotes.charAt(0).toLowerCase() + cleanNotes.slice(1) : 'индивидуальная столярная застройка по рабочим чертежам КД'}. ЧПУ-допуск 0.5 мм, сухая контрольная сборка и чистый монтаж в одном контуре.`,
    task: `Спроектировать и изготовить "${inferredTitle}" по чертежам с точным соблюдением зазоров 1-1.5 мм и непрерывного рисунка отделки.`,
    scope: 'Разработка рабочих чертежей КД, подбор материалов и живых выкрасов, раскрой на ЧПУ, фанеровка, малярная отделка, контрольная сборка в цеху и монтаж на объекте.',
    result: 'Изделие смонтировано в проектную плоскость без видимого крепежа и передано заказчику с паспортом ухода.',
    alt: `${inferredTitle}, ${matLine.replace(/\.$/, '')}`,
    source: 'deterministic',
  };
}

export async function generateGalleryCopy(input, onStream) {
  const systemPrompt = `Ты главный инженер-редактор столярной мастерской FORMALAB PRO (Москва, ул. Златоустовская, 15А).
Твоя задача по короткой заметке владельца составить карточку кейса для портфолио на сайте formalabpro.tech.
Пиши строго по делу, как конструктор и столяр с опытом.
Запрещены: длинные тире, вода, рекламные штампы ("уникальный", "шедевр", "безупречный", "не просто X, а Y", триколоны).
Первые два элемента в поле materials (через запятую) должны быть короткими, каждый не длиннее 30 символов.
Допустимые категории: "Private Interior", "HoReCa", "Hospitality", "Retail", "Details / Materials".
Верни СТРОГО JSON-объект без лишнего текста:
{"title":"","category":"","description":"","materials":"","task":"","scope":"","result":"","alt":""}`;

  const userPrompt = [
    input.title ? `Черновое название: ${input.title}` : '',
    input.category ? `Категория: ${input.category}` : '',
    input.materials ? `Материалы: ${input.materials}` : '',
    `Заметка владельца: ${input.notes || ''}`,
  ]
    .filter(Boolean)
    .join('\n');

  if (onStream) {
    await onStream('Формирую инженерную карточку кейса FORMALAB PRO...');
  }

  const res = await callLlm(systemPrompt, userPrompt, { temperature: 0.25, maxTokens: 900 });
  if (!res.ok) {
    return deterministicGalleryCopy(input);
  }

  const parsed = extractJsonObject(res.text);
  if (!parsed) {
    return deterministicGalleryCopy({ ...input, notes: `${input.notes || ''} ${stripSlop(res.text)}` });
  }

  const validCat = CATEGORIES.some((c) => c.id === parsed.category)
    ? parsed.category
    : CATEGORIES.some((c) => c.id === input.category)
      ? input.category
      : 'Private Interior';

  const out = {
    title: cleanPlain(parsed.title || input.title || 'Новый объект', 60),
    category: validCat,
    description: stripSlop(parsed.description || '', { maxSentences: 3 }),
    materials: trimMaterialTags(parsed.materials || input.materials || ''),
    task: stripSlop(parsed.task || '', { maxSentences: 2 }),
    scope: stripSlop(parsed.scope || '', { maxSentences: 2 }),
    result: stripSlop(parsed.result || '', { maxSentences: 2 }),
    alt: cleanPlain(parsed.alt || parsed.title || 'Проект FORMALAB PRO', 160),
    source: 'ai',
  };

  if (onStream) {
    await onStream(`<b>${out.title}</b>\n${out.description}`);
  }
  return out;
}

export async function transcribeVoice(fileId) {
  const cfg = await getAiSettings();
  if (!cfg.apiKey) {
    return { ok: false, reason: 'no_ai_key' };
  }
  if (cfg.provider !== 'gemini') {
    return { ok: false, reason: 'voice_requires_gemini' };
  }
  try {
    const bytes = await api.getFileContent(fileId);
    const base64 = uint8ToBase64(bytes);
    const res = await callLlm(
      'Расшифруй голосовую заметку владельца столярной мастерской на русском языке. Сохрани все числа, размеры, породы дерева, коды RAL/NCS и названия. Верни только чистый текст.',
      'Расшифруй аудио.',
      {
        temperature: 0.1,
        maxTokens: 500,
        inlineData: { mimeType: 'audio/ogg', data: base64 },
      },
    );
    if (!res.ok) return res;
    return { ok: true, text: stripSlop(res.text) };
  } catch (err) {
    return { ok: false, reason: 'download_failed', error: String(err?.message || err) };
  }
}

export function extractRalCodes(text) {
  const raw = String(text || '');
  const found = [];
  const seen = new Set();
  const ralMatches = raw.match(/RAL\s?\d{4}/gi) || [];
  for (const m of ralMatches) {
    const code = m.toUpperCase().replace(/\s+/, ' ').replace(/^RAL(\d)/, 'RAL $1');
    if (!seen.has(code)) {
      seen.add(code);
      const entry = RAL_CATALOG.find((c) => c.code === code);
      found.push({ code, name: entry?.name || 'По вееру RAL', hex: entry?.hex || '#8E8477' });
    }
  }
  const ncsMatches = raw.match(/NCS\s?S?\s?\d{4}-[A-Z0-9]{1,5}/gi) || [];
  for (const m of ncsMatches) {
    const code = m.toUpperCase().replace(/\s+/g, ' ');
    if (!seen.has(code)) {
      seen.add(code);
      const entry = RAL_CATALOG.find((c) => c.code === code);
      found.push({ code, name: entry?.name || 'По вееру NCS', hex: entry?.hex || '#A89E8E' });
    }
  }
  return found;
}

export async function parseIncomingTz({ text = '', fileId = null, mimeType = '', filename = '' }) {
  const fallbackRal = extractRalCodes(text);
  const systemPrompt = `Ты конструктор-сметчик столярной мастерской FORMALAB PRO.
Проанализируй входящее ТЗ (текст, PDF, изображение ведомости или спецификацию).
Извлеки позиции заказной мебели, размеры, материалы, коды RAL/NCS и замечания инженерного аудита.
Верни СТРОГО JSON без пояснений:
{
  "clientName": "",
  "objectName": "",
  "address": "",
  "segment": "private|horeca|retail|office",
  "ralCodes": ["RAL 7021"],
  "auditNotes": ["краткое замечание к ТЗ"],
  "items": [
    {"name":"","zone":"","dimensions":"","unit":"шт.","qty":1,"materials":"","flags":["miter45"]}
  ]
}
Допустимые flags: miter45, steel_frame, led, ventilation, radius, dry_assembly, moisture_proof.`;

  const opts = { temperature: 0.1, maxTokens: 1500 };
  const cfg = await getAiSettings();
  if (fileId && cfg.apiKey && cfg.provider === 'gemini') {
    try {
      const bytes = await api.getFileContent(fileId);
      if (bytes.length <= 4 * 1024 * 1024) {
        opts.inlineData = {
          mimeType: mimeType || 'application/pdf',
          data: uint8ToBase64(bytes),
        };
      }
    } catch {
      // Proceed with text only if file download fails.
    }
  }

  const prompt = `Файл: ${filename || 'текстовое сообщение'}\n${text ? `Текст ТЗ:\n${text.slice(0, 6000)}` : 'Разбери вложенный документ.'}`;
  const res = await callLlm(systemPrompt, prompt, opts);
  if (res.ok) {
    const parsed = extractJsonObject(res.text);
    if (parsed && typeof parsed === 'object') {
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      const ralCodes = Array.from(
        new Set([...(Array.isArray(parsed.ralCodes) ? parsed.ralCodes : []), ...fallbackRal.map((r) => r.code)]),
      );
      return {
        ok: true,
        source: 'ai',
        clientName: cleanPlain(parsed.clientName || ''),
        objectName: cleanPlain(parsed.objectName || ''),
        address: cleanPlain(parsed.address || ''),
        segment: ['private', 'horeca', 'retail', 'office'].includes(parsed.segment) ? parsed.segment : 'private',
        ralCodes,
        auditNotes: Array.isArray(parsed.auditNotes) ? parsed.auditNotes.map((n) => cleanPlain(n)).filter(Boolean) : [],
        items: items.map((it) => ({
          name: cleanPlain(it.name || 'Позиция'),
          zone: cleanPlain(it.zone || 'Основная зона'),
          dimensions: cleanPlain(it.dimensions || ''),
          unit: cleanPlain(it.unit || 'шт.'),
          qty: Number(it.qty) > 0 ? Number(it.qty) : 1,
          materials: cleanPlain(it.materials || ''),
          flags: Array.isArray(it.flags) ? it.flags : [],
        })),
      };
    }
  }

  // Deterministic fallback parser for quick text drafts.
  const lines = String(text || '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 4)
    .slice(0, 8);

  return {
    ok: true,
    source: 'deterministic',
    clientName: '',
    objectName: '',
    address: '',
    segment: /кофе|ресторан|бар|отел|horeca|кафе/i.test(text)
      ? 'horeca'
      : /бутик|тц|магазин|остров|витрин|retail/i.test(text)
        ? 'retail'
        : /офис|клиник|ресепшн/i.test(text)
          ? 'office'
          : 'private',
    ralCodes: fallbackRal.map((r) => r.code),
    auditNotes: ['Черновик разобран локально по строкам. Проверьте габариты и ставки перед сборкой КП.'],
    items: lines.map((line) => ({
      name: cleanPlain(line, 64),
      zone: 'Основная зона',
      dimensions: (line.match(/\d{2,4}\s*[xх×]\s*\d{2,4}(?:\s*[xх×]\s*\d{2,4})?/i) || [''])[0],
      unit: 'шт.',
      qty: 1,
      materials: '',
      flags: [
        ...(/45/.test(line) ? ['miter45'] : []),
        ...(/метал|стал|каркас/i.test(line) ? ['steel_frame'] : []),
        ...(/led|свет|подсвет/i.test(line) ? ['led'] : []),
        ...(/радиус|гнут/i.test(line) ? ['radius'] : []),
      ],
    })),
  };
}
