// Conversational quick-KP parser and exact target-budget fitter for FORMALAB PRO.
// Pure JS (tgcloud V8 & Node 22 safe: no URL, no Buffer, no node:*).
import { RAL_CATALOG } from './config.js';
import { cleanPlain } from './html.js';
import { createEmptyKpDraft, estimateItemFromPresets, recalculateKp } from './kpCalc.js';

const ITEM_CATALOG = [
  {
    key: 'kitchen',
    rx: /кухн|кухон|остров/i,
    segment: 'private',
    title: 'Кухонный гарнитур',
    zone: 'Кухня-гостиная',
    defaultMaterials: 'МДФ в матовой эмали 2K, натуральный шпон, кварцевый агломерат',
    parts: [
      {
        name: 'Корпуса и фасады кухни',
        weight: 0.48,
        matShare: 0.50,
        hwShare: 0.08,
        workShare: 0.42,
        materials: 'МДФ в матовой эмали 2K, ЛДСП Egger, шпон',
        flags: ['miter45', 'dry_assembly'],
      },
      {
        name: 'Пенальная группа / остров',
        weight: 0.24,
        matShare: 0.52,
        hwShare: 0.08,
        workShare: 0.40,
        materials: 'Натуральный шпон в единой раскладке, скрытые профили Gola',
        flags: ['miter45', 'ventilation'],
      },
      {
        name: 'Столешница и фартук (камень)',
        weight: 0.16,
        matShare: 0.70,
        hwShare: 0.02,
        workShare: 0.28,
        materials: 'Кварцевый агломерат 20 мм, еврозапил, вырезы под технику',
        flags: ['moisture_proof'],
      },
      {
        name: 'Фурнитура Blum и встроенная подсветка LED',
        weight: 0.12,
        matShare: 0.18,
        hwShare: 0.68,
        workShare: 0.14,
        materials: 'Blum Legrabox / Tip-On, алюминиевый LED-профиль 3000K',
        flags: ['led'],
      },
    ],
  },
  {
    key: 'wardrobe',
    rx: /шкаф|гардероб|витрин|стеллаж|прихож/i,
    segment: 'private',
    title: 'Встроенный шкаф',
    zone: 'Спальня / Гардеробная',
    defaultMaterials: 'Натуральный шпон, МДФ в матовой эмали 2K, фурнитура Blum',
    parts: [
      {
        name: 'Корпус и внутреннее наполнение шкафа',
        weight: 0.44,
        matShare: 0.52,
        hwShare: 0.10,
        workShare: 0.38,
        materials: 'ЛДСП Egger / фанера шпонированная, выдвижные ящики и штанги',
        flags: ['dry_assembly'],
      },
      {
        name: 'Фасадная группа и доборы в потолок',
        weight: 0.40,
        matShare: 0.48,
        hwShare: 0.08,
        workShare: 0.44,
        materials: 'МДФ в матовой эмали 2K / шпон в 1 кноль, зазор 1.5 мм',
        flags: ['miter45'],
      },
      {
        name: 'Фурнитура скрытого монтажа и подсветка LED',
        weight: 0.16,
        matShare: 0.20,
        hwShare: 0.64,
        workShare: 0.16,
        materials: 'Петли и направляющие Blum, вертикальный LED-профиль с датчиком',
        flags: ['led'],
      },
    ],
  },
  {
    key: 'bar',
    rx: /барн|стойк|кофе|кофейн|ресторан|кафе|прилавок|кондитер/i,
    segment: 'horeca',
    title: 'Барная стойка',
    zone: 'Зал / Барная зона',
    defaultMaterials: 'Натуральный шпон, кварцевый агломерат, порошковая сталь',
    parts: [
      {
        name: 'Несущий металлокаркас и облицовка фасада',
        weight: 0.46,
        matShare: 0.48,
        hwShare: 0.08,
        workShare: 0.44,
        materials: 'Профильная сталь, МДФ в шпоне / эмали, запил под 45°',
        flags: ['steel_frame', 'miter45', 'dry_assembly'],
      },
      {
        name: 'Гостевая и рабочая столешницы',
        weight: 0.30,
        matShare: 0.66,
        hwShare: 0.04,
        workShare: 0.30,
        materials: 'Кварцевый агломерат / нержавеющая сталь AISI 304',
        flags: ['moisture_proof', 'ventilation'],
      },
      {
        name: 'Технические модули, фурнитура и подсветка',
        weight: 0.24,
        matShare: 0.34,
        hwShare: 0.38,
        workShare: 0.28,
        materials: 'Влагостойкая фанера ФСФ, петли Hettich, LED-подсветка цоколя',
        flags: ['led', 'ventilation'],
      },
    ],
  },
  {
    key: 'panels',
    rx: /панел|буазери|рейк|обшивк|стен/i,
    segment: 'private',
    title: 'Стеновые панели',
    zone: 'Основной зал / Гостиная',
    defaultMaterials: 'Натуральный шпон из одного кноля, теневой профиль',
    parts: [
      {
        name: 'Стеновые панели в раскладке из одного кноля',
        weight: 0.68,
        matShare: 0.52,
        hwShare: 0.06,
        workShare: 0.42,
        materials: 'МДФ шпонированный, матовый полиуретановый лак, стык 2 мм',
        flags: ['miter45', 'dry_assembly'],
      },
      {
        name: 'Скрытая подсистема, теневые зазоры и подсветка',
        weight: 0.32,
        matShare: 0.40,
        hwShare: 0.26,
        workShare: 0.34,
        materials: 'Монтажный каркас, алюминиевый теневой профиль, LED-лента 3000K',
        flags: ['led'],
      },
    ],
  },
  {
    key: 'reception',
    rx: /ресепшн|рецепц|офис|клиник|бутик|шоурум|торгов/i,
    segment: 'office',
    title: 'Стойка ресепшн',
    zone: 'Входная группа',
    defaultMaterials: 'МДФ в матовой эмали, латунь / шпон, искусственный камень',
    parts: [
      {
        name: 'Силовой каркас и фасадная часть стойки',
        weight: 0.56,
        matShare: 0.50,
        hwShare: 0.08,
        workShare: 0.42,
        materials: 'Скрытый металлокаркас, МДФ в эмали / шпоне, запил 45°',
        flags: ['steel_frame', 'miter45', 'dry_assembly'],
      },
      {
        name: 'Гостевая столешница, рабочие места и LED',
        weight: 0.44,
        matShare: 0.54,
        hwShare: 0.16,
        workShare: 0.30,
        materials: 'Акриловый камень / кварц, кабель-менеджмент, LED-подсветка',
        flags: ['led'],
      },
    ],
  },
  {
    key: 'vanity',
    rx: /тумб|ванн|сануз|раковин|консол|стол|тумбоч/i,
    segment: 'private',
    title: 'Изделие на заказ',
    zone: 'Основная зона',
    defaultMaterials: 'Влагостойкий МДФ в эмали 2K, шпон, скрытый крепёж',
    parts: [
      {
        name: 'Корпус и фасадная группа',
        weight: 0.65,
        matShare: 0.50,
        hwShare: 0.10,
        workShare: 0.40,
        materials: 'МДФ влагостойкий в матовой эмали 2K / натуральный шпон',
        flags: ['miter45', 'moisture_proof'],
      },
      {
        name: 'Столешница, скрытая рама и фурнитура Blum',
        weight: 0.35,
        matShare: 0.50,
        hwShare: 0.28,
        workShare: 0.22,
        materials: 'Кварцевый агломерат / скрытый стальной кронштейн, Blum',
        flags: ['steel_frame'],
      },
    ],
  },
];

const FALLBACK_TEMPLATE = {
  key: 'custom',
  segment: 'private',
  title: 'Заказная мебель по чертежам',
  zone: 'Основная зона',
  defaultMaterials: 'Натуральный шпон, МДФ в матовой эмали 2K, фурнитура Blum',
  parts: [
    {
      name: 'Корпусная часть и конструктив',
      weight: 0.48,
      matShare: 0.52,
      hwShare: 0.08,
      workShare: 0.40,
      materials: 'Фанера / ЛДСП Egger, скрытый конструктив, ЧПУ-раскрой',
      flags: ['dry_assembly'],
    },
    {
      name: 'Фасады и декоративная отделка',
      weight: 0.36,
      matShare: 0.50,
      hwShare: 0.08,
      workShare: 0.42,
      materials: 'Натуральный шпон / МДФ в эмали 2K, запил под 45°',
      flags: ['miter45'],
    },
    {
      name: 'Фурнитура и встроенная подсветка',
      weight: 0.16,
      matShare: 0.20,
      hwShare: 0.62,
      workShare: 0.18,
      materials: 'Фурнитура Blum / Hettich, LED-подсветка',
      flags: ['led'],
    },
  ],
};

/**
 * Parse target budget from Russian free text:
 * "3 000 000", "3млн", "3.5 млн", "1,8 млн", "850 тыс", "850к", "850000 р".
 */
export function parseTargetAmount(rawText) {
  const text = String(rawText || '');
  if (!text.trim()) return null;

  // 1. Millions: "3 млн", "3.2 млн", "1,8млн", "2.5м"
  const mln = text.match(/(\d+(?:[.,]\d+)?)\s*(?:млн\.?|миллион\w*|m\b)/i);
  if (mln) {
    const n = Number(mln[1].replace(',', '.'));
    if (Number.isFinite(n) && n >= 0.05 && n <= 500) {
      return Math.round(n * 1_000_000);
    }
  }

  // 2. Thousands: "850 тыс", "850к", "850k", "1200 т.р."
  const tys = text.match(/(\d+(?:[.,]\d+)?)\s*(?:тыс\.?|т\.?\s*р\.?|к(?![а-яёa-z])|k(?![a-z]))/i);
  if (tys) {
    const n = Number(tys[1].replace(',', '.'));
    if (Number.isFinite(n) && n >= 10 && n <= 999_999) {
      return Math.round(n * 1_000);
    }
  }

  // 3. Explicit grouped or raw ruble numbers >= 20,000 (avoid matching dimensions like 2400x2600 or RAL 7021)
  const cleaned = text
    .replace(/RAL\s*\d{4}/gi, ' ')
    .replace(/NCS\s*S?\s*\d{4}-[A-Z0-9]+/gi, ' ')
    .replace(/\d{2,4}\s*[xх×*]\s*\d{2,4}(?:\s*[xх×*]\s*\d{2,4})?/gi, ' ');

  const grouped = cleaned.match(/(?:^|[^\d])(\d{1,3}(?:[\s\u00a0.]\d{3}){1,3})(?!\d)/g);
  if (grouped) {
    for (const g of grouped) {
      const digits = g.replace(/[^\d]/g, '');
      const n = Number(digits);
      if (Number.isFinite(n) && n >= 20_000 && n <= 500_000_000) {
        return Math.round(n);
      }
    }
  }

  const rawNum = cleaned.match(/(?:^|[^\d])(\d{5,9})(?!\d)/g);
  if (rawNum) {
    for (const g of rawNum) {
      const n = Number(g.replace(/[^\d]/g, ''));
      if (Number.isFinite(n) && n >= 20_000 && n <= 500_000_000) {
        return Math.round(n);
      }
    }
  }

  return null;
}

export function parseDimensionsHint(rawText) {
  const text = String(rawText || '');
  const dims3d = text.match(/\d{3,4}\s*[xх×]\s*\d{3,4}(?:\s*[xх×]\s*\d{2,4})?\s*(?:мм)?/i);
  if (dims3d) return dims3d[0].replace(/\s+/g, ' ').trim();

  const area = text.match(/(\d+(?:[.,]\d+)?)\s*(?:кв\.?\s*м(?:етр\w*)?|м2|м²)/i);
  if (area) return `${area[1].replace(',', '.')} м²`;

  const len = text.match(/(\d+(?:[.,]\d+)?)\s*(?:п\.?\s*м\.?|пог\.?\s*м\w*|метр\w*|м(?![а-яёa-z0-9]))/i);
  if (len) return `${len[1].replace(',', '.')} м`;

  return '';
}

export function extractMaterialsHint(rawText) {
  const text = String(rawText || '');
  const found = [];
  const checks = [
    [/американск\w*\s+орех\w*/i, 'шпон американского ореха'],
    [/(?:шпон\s+)?орех\w*/i, 'шпон ореха'],
    [/(?:массив\s+)?дуб\w*/i, 'шпон / массив дуба'],
    [/ясен\w*/i, 'шпон ясеня'],
    [/карагач\w*/i, 'массив карагача'],
    [/шпон\w*/i, 'натуральный шпон'],
    [/soft[\s-]?touch|софт[\s-]?тач/i, 'МДФ в эмали soft-touch'],
    [/глян\w*/i, 'МДФ в глянцевой эмали'],
    [/эмал\w*/i, 'МДФ в матовой эмали 2K'],
    [/кварц\w*/i, 'кварцевый агломерат'],
    [/акрил\w*\s+кам\w*|искусств\w*\s+кам\w*/i, 'акриловый камень'],
    [/мрамор\w*|керамогранит\w*/i, 'натуральный камень / керамогранит'],
    [/латун\w*/i, 'латунь'],
    [/мед[иь]\w*/i, 'листовая медь'],
    [/нержав\w*/i, 'шлифованная нержавейка'],
    [/метал\w*|стал\w*/i, 'порошковая сталь'],
    [/optiwhite|стекл\w*/i, 'стекло Optiwhite'],
    [/blum|блюм/i, 'фурнитура Blum'],
    [/hettich|хеттих/i, 'фурнитура Hettich'],
    [/hpl|хпл/i, 'пластик HPL'],
  ];
  for (const [rx, label] of checks) {
    if (rx.test(text) && !found.some((x) => x.includes(label.split(' ')[0]))) {
      found.push(label);
    }
  }
  return found.join(', ');
}

export function extractRalSwatches(rawText) {
  const text = String(rawText || '');
  const out = [];
  const seen = new Set();
  for (const m of text.match(/RAL\s?\d{4}/gi) || []) {
    const code = m.toUpperCase().replace(/\s+/g, ' ').replace(/^RAL(\d)/, 'RAL $1');
    if (seen.has(code)) continue;
    seen.add(code);
    const hit = RAL_CATALOG.find((r) => r.code === code);
    out.push({ code, name: hit?.name || 'По вееру RAL', hex: hit?.hex || '#8E8477', finish: 'Матовая эмаль 2K', zone: 'Фасады' });
  }
  for (const m of text.match(/NCS\s?S?\s?\d{4}-[A-Z0-9]{1,5}/gi) || []) {
    const code = m.toUpperCase().replace(/\s+/g, ' ');
    if (seen.has(code)) continue;
    seen.add(code);
    const hit = RAL_CATALOG.find((r) => r.code === code);
    out.push({ code, name: hit?.name || 'По вееру NCS', hex: hit?.hex || '#A89E8E', finish: 'Матовая эмаль 2K', zone: 'Фасады' });
  }
  return out;
}

export function detectKpIntent(rawText) {
  const text = String(rawText || '').trim();
  if (text.length < 3) return false;
  const hasExplicitKp = /\bкп\b|коммерческ\w*\s+предлож|смет[ауы]|расч[её]т|посчита|рассчита|подгон[ия]|оцен[и]/i.test(text);
  const hasFurniture = ITEM_CATALOG.some((t) => t.rx.test(text));
  const hasAmount = parseTargetAmount(text) !== null;
  const hasDims = Boolean(parseDimensionsHint(text));
  return hasExplicitKp || (hasFurniture && (hasAmount || hasDims));
}

export function isConfirmBuildText(rawText) {
  const t = String(rawText || '').trim().toLowerCase();
  if (!t) return false;
  // Pure confirmation like "нет", "нет ничего", "собирай", "делай", "ок", "поехали" — ONLY when no new product/sum is specified!
  const hasConfirm = /^(?:нет(?:\s+ничего)?|ничего(?:\s+нет)?|неа|без\s+уточнен\w*|вс[её]|готово|собирай\w*|делай\w*|давай|ок|окей|поехали|пускай|запускай|генери\w*|норм|хватит)[.!?\s]*$/i.test(t);
  return hasConfirm;
}

export function isNewRequestInsideAnswer(rawText) {
  const text = String(rawText || '').trim();
  // Example: "нет ничего сделай кп для шкафа 3 метра"
  if (/(?:сделай|собери|посчитай|рассчитай|нужно|давай)\s+(?:кп|смет)/i.test(text)) return true;
  if (/^нет(?:\s+ничего)?[,.\s]+(?:сделай|собери|нуж|для|на\s)/i.test(text)) return true;
  return false;
}

function matchTemplate(text) {
  for (const tpl of ITEM_CATALOG) {
    if (tpl.rx.test(text)) return tpl;
  }
  return FALLBACK_TEMPLATE;
}

function extractClientAndObject(rawText, defaultTitle, dimsHint) {
  const text = String(rawText || '');
  const clientMatch = text.match(/(?:заказчик|клиент|для\s+клиента)\s*[:—-]?\s*([А-ЯЁA-Za-z0-9 «»"'-]{2,48}?)(?=[,;.\n]|$)/i);
  const objMatch = text.match(/(?:объект|жк|адрес)\s*[:—-]?\s*([А-ЯЁA-Za-z0-9 «»"'.,/-]{2,60}?)(?=[;,\n]|$)/i);
  const clientName = clientMatch ? cleanPlain(clientMatch[1], 60) : '';
  const objectFromMatch = objMatch ? cleanPlain(objMatch[1], 70) : '';
  const objectName = objectFromMatch || (dimsHint ? `${defaultTitle} (${dimsHint})` : defaultTitle);
  return { clientName, objectName };
}

/**
 * Exact target-budget fitter.
 * Adjusts item unit prices (and if needed delivery rounding residual) so that
 * recalculateKp(draft, presets).totals.primary_total === targetTotal (within ±1 RUB for VAT rounding).
 */
export function fitDraftToTargetTotal(draft, targetTotalRaw, presets = []) {
  const targetTotal = Math.round(Number(targetTotalRaw) || 0);
  if (!Number.isFinite(targetTotal) || targetTotal < 10_000) {
    return { draft, computed: recalculateKp(draft, presets), fitted: false };
  }

  const next = JSON.parse(JSON.stringify(draft));
  if (!Array.isArray(next.items) || next.items.length === 0) {
    next.items = [
      {
        name: next.client?.object_name || 'Изделие на заказ',
        zone: 'Основная зона',
        dimensions: '',
        unit: 'шт.',
        qty: 1,
        materials: 'Натуральный шпон, МДФ в матовой эмали 2K',
        flags: ['miter45'],
        materialUnit: 120000,
        hardwareUnit: 25000,
        workshopUnit: 95000,
        montageUnit: 0,
        complexity: 1,
      },
    ];
  }

  const discountPct = Math.max(0, Math.min(40, Number(next.discount_percent || 0)));

  // In kpCalc / schema.py, netTotal equals primary_total in EVERY tax mode
  // (for usn it is without_vat; for vat22/vat20/both it is with_vat, with VAT extracted inside).
  const targetNetTotal = targetTotal;

  // Target pre_discount before percentage discount
  const targetPreDiscount = discountPct > 0
    ? Math.round(targetNetTotal / (1 - discountPct / 100))
    : targetNetTotal;

  // Realistic delivery scaled to budget (unless delivery is explicitly 0)
  const logistics = { ...(next.logistics || {}) };
  let delivery = Number(logistics.delivery_amount ?? 28000);
  if (delivery > targetPreDiscount * 0.15) {
    delivery = Math.max(10000, Math.round((targetPreDiscount * 0.03) / 1000) * 1000);
  } else if (delivery > 0) {
    if (targetPreDiscount >= 2_000_000 && delivery === 28000) delivery = 45000;
    else if (targetPreDiscount >= 1_000_000 && delivery === 28000) delivery = 35000;
    else if (targetPreDiscount < 250_000 && delivery === 28000) delivery = 18000;
  }
  logistics.delivery_amount = delivery;
  if (logistics.region_crating) {
    logistics.delivery_mode = 'region';
    delivery = Number(logistics.region_amount || 79000);
  }
  next.logistics = logistics;

  const kdMode = next.engineering_kd?.mode || 'included';
  const kdPct = kdMode === 'separate_percent' ? Number(next.engineering_kd?.percent || 7) : 0;
  const kdFixed = kdMode === 'separate_fixed' ? Number(next.engineering_kd?.fixed_amount || 0) : 0;
  const montPct = next.logistics?.include_montage === false ? 0 : Number(next.logistics?.montage_percent ?? 12);

  // furniture_base * (1 + kdPct/100 + montPct/100) + kdFixed + delivery = targetPreDiscount
  const overheadFactor = 1 + kdPct / 100 + montPct / 100;
  const targetFurnitureBase = Math.max(
    1000,
    Math.round((targetPreDiscount - delivery - kdFixed) / overheadFactor),
  );

  // Measure current item totals to scale proportionally
  const currentSubs = next.items.map((it) => {
    const qty = Math.max(1, Number(it.qty || 1));
    const cx = Math.max(0.1, Number(it.complexity || 1));
    const m = Number(it.materialUnit ?? it.material_unit ?? 0);
    const h = Number(it.hardwareUnit ?? it.hardware_unit ?? 0);
    const w = Number(it.workshopUnit ?? it.workshop_unit ?? 0);
    const mo = Number(it.montageUnit ?? it.montage_unit ?? 0);
    return Math.max(1, Math.round((m + h + w + mo) * qty * cx));
  });
  const currentSum = currentSubs.reduce((a, b) => a + b, 0) || 1;
  const scale = targetFurnitureBase / currentSum;

  for (let i = 0; i < next.items.length; i += 1) {
    const it = next.items[i];
    const m = Math.round(Number(it.materialUnit ?? it.material_unit ?? 0) * scale);
    const h = Math.round(Number(it.hardwareUnit ?? it.hardware_unit ?? 0) * scale);
    const w = Math.round(Number(it.workshopUnit ?? it.workshop_unit ?? 0) * scale);
    const mo = Math.round(Number(it.montageUnit ?? it.montage_unit ?? 0) * scale);
    it.materialUnit = m;
    it.hardwareUnit = h;
    it.workshopUnit = w;
    it.montageUnit = mo;
    delete it.material_unit;
    delete it.hardware_unit;
    delete it.workshop_unit;
    delete it.montage_unit;
  }

  // Fine-tune residual to hit exact primary_total === targetTotal
  let computed = recalculateKp(next, presets);
  let residual = targetNetTotal - computed.totals.primary_total;

  // Step A: absorb bulk residual into the largest qty=1 item's workshopUnit (respecting overheadFactor)
  if (Math.abs(residual) >= 2) {
    const idxQty1 = next.items.findIndex((it) => Number(it.qty || 1) === 1 && Number(it.complexity || 1) === 1);
    if (idxQty1 !== -1) {
      const deltaFurniture = Math.round(residual / (overheadFactor * (1 - discountPct / 100)));
      if (next.items[idxQty1].workshopUnit + deltaFurniture > 0) {
        next.items[idxQty1].workshopUnit += deltaFurniture;
        computed = recalculateKp(next, presets);
        residual = targetNetTotal - computed.totals.primary_total;
      }
    }
  }

  // Step B: absorb remaining 1..N ruble rounding residual into delivery_amount (only when discount=0)
  if (residual !== 0 && discountPct === 0) {
    if (next.logistics.region_crating) {
      const nextReg = Number(next.logistics.region_amount || 79000) + residual;
      if (nextReg >= 0) {
        next.logistics.region_amount = nextReg;
        computed = recalculateKp(next, presets);
      }
    } else {
      const nextDel = Number(next.logistics.delivery_amount || 0) + residual;
      if (nextDel >= 0) {
        next.logistics.delivery_amount = nextDel;
        computed = recalculateKp(next, presets);
      }
    }
  }

  next.target_total = targetTotal;
  return {
    draft: next,
    computed,
    fitted: Math.abs(computed.totals.primary_total - targetTotal) <= 2,
  };
}

/**
 * Build a complete realistic KP draft from a free-text message like:
 * "кухня 10 кв метров, 3 000 000, с монтажем" or "сделай кп для шкафа 3 метра".
 */
export function buildQuickKpDraft(rawText, kpNumber, presets = []) {
  const text = String(rawText || '').trim();
  const tpl = matchTemplate(text);
  const targetAmount = parseTargetAmount(text);
  const dimsHint = parseDimensionsHint(text);
  const materialsHint = extractMaterialsHint(text);
  const swatches = extractRalSwatches(text);
  const { clientName, objectName } = extractClientAndObject(text, tpl.title, dimsHint);

  const wantsNoMontage = /без\s+монтаж/i.test(text);
  const wantsNight = /ночн\w*\s+монтаж|тц\b|бц\b/i.test(text);
  const wantsRegion = /регион|обреш[её]т|шеф[\s-]?монтаж/i.test(text);
  const wantsUsn = /без\s+ндс|усн|ип\b/i.test(text);
  const wantsVat20 = /ндс\s*20/i.test(text);
  const wantsVat22 = /с\s+ндс|ндс\s*22/i.test(text);

  const segment = /кофе|ресторан|бар|отел|кафе|horeca/i.test(text)
    ? 'horeca'
    : /бутик|тц|магазин|витрин|retail/i.test(text)
      ? 'retail'
      : /офис|клиник|ресепшн/i.test(text)
        ? 'office'
        : tpl.segment;

  const draft = createEmptyKpDraft(kpNumber, segment);
  draft.client.name = clientName;
  draft.client.object_name = objectName;
  draft.tax_mode = wantsUsn ? 'usn' : wantsVat20 ? 'vat20' : wantsVat22 ? 'vat22' : 'usn';
  draft.vat_rate = wantsVat20 ? 20 : 22;

  draft.logistics = {
    ...draft.logistics,
    include_montage: !wantsNoMontage,
    montage_percent: wantsNoMontage ? 0 : wantsNight ? 18 : 12,
    night_window: wantsNight,
    region_crating: wantsRegion,
    delivery_amount: wantsNoMontage ? 18000 : 28000,
  };

  if (swatches.length) {
    draft.color_swatches = swatches;
  }

  // Create realistic multi-line breakdown of the requested furniture
  const baseEstimate = estimateItemFromPresets(
    {
      name: tpl.title,
      dimensions: dimsHint,
      materials: materialsHint || tpl.defaultMaterials,
      flags: ['miter45'],
      qty: 1,
    },
    presets,
  );
  // Scale base estimate mildly if user explicitly mentioned m² or length in meters
  let sizeMult = 1;
  const areaNum = dimsHint.match(/^(\d+(?:\.\d+)?)\s*м²/);
  const lenNum = dimsHint.match(/^(\d+(?:\.\d+)?)\s*м$/);
  if (areaNum) sizeMult = Math.max(0.6, Math.min(6, Number(areaNum[1]) / 6));
  else if (lenNum) sizeMult = Math.max(0.6, Math.min(5, Number(lenNum[1]) / 2.4));

  const nominalTotal = Math.round((baseEstimate.materialUnit + baseEstimate.workshopUnit) * sizeMult * 1.4);

  draft.items = tpl.parts.map((p, idx) => {
    const partBudget = Math.round(nominalTotal * p.weight);
    const mats = materialsHint && idx === 0 ? `${materialsHint}; ${p.materials}` : p.materials;
    return {
      name: p.name,
      zone: tpl.zone,
      dimensions: idx === 0 && dimsHint ? dimsHint : '',
      unit: 'компл.',
      qty: 1,
      materials: mats,
      flags: p.flags,
      materialUnit: Math.round(partBudget * p.matShare),
      hardwareUnit: Math.round(partBudget * p.hwShare),
      workshopUnit: Math.round(partBudget * p.workShare),
      montageUnit: 0,
      complexity: 1,
    };
  });

  if (targetAmount) {
    const fitted = fitDraftToTargetTotal(draft, targetAmount, presets);
    return {
      draft: fitted.draft,
      computed: fitted.computed,
      targetAmount,
      dimsHint,
      materialsHint,
      wantsNoMontage,
      templateTitle: tpl.title,
    };
  }

  const computed = recalculateKp(draft, presets);
  return {
    draft,
    computed,
    targetAmount: null,
    dimsHint,
    materialsHint,
    wantsNoMontage,
    templateTitle: tpl.title,
  };
}

/**
 * Apply follow-up owner refinements (client, object, address, materials, RAL, tax, term, or new target sum)
 * to an existing quick-KP draft, preserving (or re-fitting) the target total!
 */
export function applyQuickRefinement(existingDraft, textRaw, presets = []) {
  const text = String(textRaw || '').trim();
  const next = JSON.parse(JSON.stringify(existingDraft));

  const newTarget = parseTargetAmount(text);
  const newDims = parseDimensionsHint(text);
  const newMats = extractMaterialsHint(text);
  const newSwatches = extractRalSwatches(text);

  const clientMatch = text.match(/(?:заказчик|клиент)\s*[:—-]?\s*([А-ЯЁA-Za-z0-9 «»"'-]{2,48}?)(?=[,;.\n]|$)/i);
  if (clientMatch) next.client.name = cleanPlain(clientMatch[1], 60);

  const objMatch = text.match(/(?:объект|жк)\s*[:—-]?\s*([А-ЯЁA-Za-z0-9 «»"'.,/-]{2,60}?)(?=[;,\n]|$)/i);
  if (objMatch) next.client.object_name = cleanPlain(objMatch[1], 70);

  const addrMatch = text.match(/(?:адрес|ул\.|улица)\s*[:—-]?\s*([А-ЯЁA-Za-z0-9 «»"'.,/-]{2,70}?)(?=[;,\n]|$)/i);
  if (addrMatch) next.client.address = cleanPlain(addrMatch[1], 80);

  const termMatch = text.match(/(\d{1,3}(?:\s*[-–]\s*\d{1,3})?\s*(?:рабочих|календарных)?\s*дн\w*)/i);
  if (termMatch) next.terms.production_term = cleanPlain(termMatch[1], 40);

  if (/без\s+ндс|усн/i.test(text)) {
    next.tax_mode = 'usn';
  } else if (/ндс\s*20/i.test(text)) {
    next.tax_mode = 'vat20';
    next.vat_rate = 20;
  } else if (/с\s+ндс|ндс\s*22/i.test(text)) {
    next.tax_mode = 'vat22';
    next.vat_rate = 22;
  } else if (/оба\s+варианта|и\s+ндс\s+и\s+усн/i.test(text)) {
    next.tax_mode = 'both';
    next.vat_rate = 22;
  }

  if (/без\s+монтаж/i.test(text)) {
    next.logistics.include_montage = false;
    next.logistics.montage_percent = 0;
  } else if (/ночн\w*\s+монтаж/i.test(text)) {
    next.logistics.include_montage = true;
    next.logistics.night_window = true;
    next.logistics.montage_percent = 18;
  } else if (/с\s+монтаж/i.test(text)) {
    next.logistics.include_montage = true;
    if (Number(next.logistics.montage_percent || 0) === 0) {
      next.logistics.montage_percent = 12;
    }
  }

  if (newMats && Array.isArray(next.items) && next.items.length > 0) {
    next.items[0].materials = `${newMats}; ${next.items[0].materials || ''}`.replace(/;\s*$/, '');
  }
  if (newDims && Array.isArray(next.items) && next.items.length > 0) {
    next.items[0].dimensions = newDims;
  }
  if (newSwatches.length) {
    const existingCodes = new Set((next.color_swatches || []).map((s) => s.code));
    for (const sw of newSwatches) {
      if (!existingCodes.has(sw.code)) {
        next.color_swatches = [...(next.color_swatches || []), sw];
      }
    }
  }

  // If the user gave free-form notes that didn't match structured patterns, attach as audit note
  if (!clientMatch && !objMatch && !addrMatch && !newMats && !newSwatches.length && !newTarget && text.length > 4) {
    next.audit_notes = [...(next.audit_notes || []), cleanPlain(text, 180)];
  }

  const activeTarget = newTarget || next.target_total || null;
  if (activeTarget) {
    const fitted = fitDraftToTargetTotal(next, activeTarget, presets);
    return { draft: fitted.draft, computed: fitted.computed, targetAmount: activeTarget };
  }
  return { draft: next, computed: recalculateKp(next, presets), targetAmount: null };
}
