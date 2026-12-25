import { db } from 'sdk';
import { eq } from 'sdk/db';
import { pricePresets } from '../schema.js';
import {
  CONSTRUCTIVE_FLAGS,
  DEFAULT_PRICE_PRESETS,
  GALLERY_SEED,
  RAL_CATALOG,
  SEGMENT_PORTFOLIO_MAP,
  STUDIO,
} from './config.js';
import { nowSec } from './html.js';

function roundRub(val) {
  return Math.round((Number(val) || 0));
}

function round2(val) {
  return Math.round((Number(val) || 0) * 100) / 100;
}

export async function ensurePricePresets() {
  const count = await db.$count(pricePresets);
  if (count > 0) return count;
  const ts = nowSec();
  for (const p of DEFAULT_PRICE_PRESETS) {
    await db
      .insert(pricePresets)
      .values({ ...p, updatedAt: ts })
      .onConflictDoNothing({ target: pricePresets.code })
      .run();
  }
  return DEFAULT_PRICE_PRESETS.length;
}

export async function listPricePresets() {
  await ensurePricePresets();
  return await db.select().from(pricePresets).all();
}

export async function updatePricePreset(code, patch) {
  await ensurePricePresets();
  const existing = await db.select().from(pricePresets).where(eq(pricePresets.code, String(code))).get();
  if (!existing) return null;
  const next = {
    materialRate: patch.materialRate !== undefined ? Number(patch.materialRate) || 0 : existing.materialRate,
    workshopRate: patch.workshopRate !== undefined ? Number(patch.workshopRate) || 0 : existing.workshopRate,
    montageRate: patch.montageRate !== undefined ? Number(patch.montageRate) || 0 : existing.montageRate,
    label: patch.label !== undefined ? String(patch.label).trim() : existing.label,
    note: patch.note !== undefined ? String(patch.note).trim() : existing.note,
    updatedAt: nowSec(),
  };
  await db.update(pricePresets).set(next).where(eq(pricePresets.code, String(code))).run();
  return { ...existing, ...next };
}

export function presetMap(presets) {
  const map = {};
  for (const p of presets && presets.length ? presets : DEFAULT_PRICE_PRESETS) {
    map[p.code] = p;
  }
  return map;
}

export function estimateItemFromPresets(item, presets) {
  const map = presetMap(presets);
  const text = `${item.name || ''} ${item.materials || ''}`.toLowerCase();
  const flags = Array.isArray(item.flags) ? item.flags : [];

  let base = map.enamel_matte_sqm || DEFAULT_PRICE_PRESETS[1];
  if (/глянец|полиров/i.test(text)) base = map.enamel_gloss_sqm;
  else if (/шпон|орех|дуб|ясен|кнол/i.test(text) && !/массив/i.test(text)) base = map.veneer_sqm;
  else if (/массив|слэб|карагач/i.test(text)) base = map.solid_wood_sqm;
  else if (/кварц/i.test(text)) base = map.quartz_pm;
  else if (/акрил/i.test(text)) base = map.acrylic_pm;
  else if (/optiwhite|витрин/i.test(text)) base = map.optiwhite_sqm;

  let matMult = 1;
  let workMult = 1;
  for (const flagId of flags) {
    const f = CONSTRUCTIVE_FLAGS.find((x) => x.id === flagId);
    if (f) {
      matMult += f.matMult;
      workMult += f.workMult;
    }
  }

  let areaFactor = 1;
  const dimsMatch = String(item.dimensions || '').match(/(\d{2,4})\s*[xх×]\s*(\d{2,4})/i);
  if (dimsMatch && (item.unit === 'шт.' || !item.unit)) {
    const w = Number(dimsMatch[1]) / 1000;
    const h = Number(dimsMatch[2]) / 1000;
    if (w > 0 && h > 0) {
      areaFactor = Math.max(0.8, Math.min(25, w * h * 1.35));
    }
  }

  const hardware = (map.hardware_set?.materialRate || 11500) * Math.max(1, Math.round(areaFactor / 1.5));
  const ledCost = flags.includes('led') ? (map.led_pm?.materialRate || 2900) * 2.5 : 0;
  const frameCost = flags.includes('steel_frame') ? (map.steel_frame_pm?.materialRate || 9200) * 2 : 0;

  return {
    materialUnit: roundRub(base.materialRate * areaFactor * matMult + hardware + ledCost + frameCost),
    workshopUnit: roundRub(base.workshopRate * areaFactor * workMult + (flags.includes('steel_frame') ? 8000 : 0)),
    montageUnit: roundRub(base.montageRate * areaFactor),
    hardwareUnit: 0,
  };
}

export function resolveSwatches(rawSwatches = []) {
  const out = [];
  const seen = new Set();
  for (const s of rawSwatches) {
    const code = typeof s === 'string' ? s.trim().toUpperCase() : String(s?.code || '').trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const hit = RAL_CATALOG.find((c) => c.code.toUpperCase() === code);
    out.push({
      code,
      name: (typeof s === 'object' && s.name) || hit?.name || 'По вееру RAL/NCS',
      hex: (typeof s === 'object' && s.hex) || hit?.hex || '#918E85',
      finish: (typeof s === 'object' && s.finish) || 'Матовая эмаль 2K',
      zone: (typeof s === 'object' && s.zone) || 'Фасады / панели',
    });
  }
  return out;
}

export function pickPortfolioBySegment(segment) {
  const ids = SEGMENT_PORTFOLIO_MAP[segment] || SEGMENT_PORTFOLIO_MAP.private;
  const picked = [];
  for (const id of ids) {
    const item = GALLERY_SEED.find((g) => g.id === id);
    if (item) {
      picked.push({
        id: item.id,
        category: item.category,
        title: item.title,
        image: item.image.replace(/^\//, ''),
        caption: item.result || item.description.slice(0, 140),
      });
    }
  }
  return picked.slice(0, 3);
}

export function createEmptyKpDraft(kpNumber, segment = 'private') {
  return {
    schema_version: '1.0',
    kp_number: kpNumber,
    date: new Date().toISOString().slice(0, 10),
    valid_days: STUDIO.defaultValidDays,
    segment,
    tax_mode: 'both',
    vat_rate: STUDIO.defaultVatRate,
    client: {
      name: '',
      contact_person: '',
      object_name: '',
      address: '',
      city: 'Москва',
    },
    items: [],
    engineering_kd: {
      mode: 'included',
      percent: 7,
      fixed_amount: 0,
    },
    logistics: {
      delivery_mode: 'msk',
      delivery_amount: 28000,
      montage_percent: 12,
      night_window: false,
      region_crating: false,
      region_amount: 79000,
    },
    discount_percent: 0,
    color_swatches: [],
    audit_notes: [],
    included: [
      'Выезд замерщика и лазерное сканирование проёмов',
      'Выпуск рабочей конструкторской документации (КД в DWG/PDF)',
      'Подбор пачек шпона (кноля) и изготовление живых выкрасов эмали',
      'ЧПУ-раскрой (±0.5 мм), фанеровка, малярная отделка и сухая контрольная сборка',
      'Доставка в защитной упаковке, чистый монтаж и регулировка фурнитуры',
      'Паспорт изделия с регламентом ухода и гарантия 24 месяца',
    ],
    excluded: [
      'Общестроительные, малярные и электромонтажные работы за пределами мебели',
      'Вывод точек электрики, воды, канализации и вентиляции до начала монтажа',
      'Бытовая техника, холодильные агрегаты, сантехника и смесители',
      'Подъём без грузового лифта при габаритах выше 2 600 мм (согласуется отдельно)',
    ],
    terms: {
      production_term: STUDIO.defaultTerm,
      payment_schedule: STUDIO.defaultPayment,
      warranty: STUDIO.defaultWarranty,
      workshop_note: 'Приглашаем в цех на ул. Златоустовской, 15А для отбора шпона, утверждения живых выкрасов и осмотра контрольной сборки.',
    },
    hero_subtitle: '',
    lead: '',
  };
}

export function recalculateKp(draft, presets) {
  const map = presetMap(presets);
  const vatRatePct = Number(draft.vat_rate) === 20 ? 20 : 22;
  const vatFactor = 1 + vatRatePct / 100;
  const taxMode = ['usn', 'vat22', 'vat20', 'both'].includes(draft.tax_mode) ? draft.tax_mode : 'both';

  const rawItems = Array.isArray(draft.items) ? draft.items : [];
  let totalMat = 0;
  let totalHardware = 0;
  let totalWorkshop = 0;
  let totalItemMontage = 0;

  const computedItems = rawItems.map((it, idx) => {
    const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
    const complexity = Number(it.complexity) > 0 ? Number(it.complexity) : 1;
    const matUnit = Number(it.materialUnit) >= 0 ? Number(it.materialUnit) : 0;
    const hwUnit = Number(it.hardwareUnit) >= 0 ? Number(it.hardwareUnit) : 0;
    const workUnit = Number(it.workshopUnit) >= 0 ? Number(it.workshopUnit) : 0;
    const montUnit = Number(it.montageUnit) >= 0 ? Number(it.montageUnit) : 0;

    const matTotal = roundRub(qty * matUnit * complexity);
    const hwTotal = roundRub(qty * hwUnit * complexity);
    const workTotal = roundRub(qty * workUnit * complexity);
    const montTotal = roundRub(qty * montUnit * complexity);
    const subtotal = matTotal + hwTotal + workTotal + montTotal;

    totalMat += matTotal;
    totalHardware += hwTotal;
    totalWorkshop += workTotal;
    totalItemMontage += montTotal;

    const flags = Array.isArray(it.flags) ? it.flags : [];
    const flagLabels = flags
      .map((fid) => CONSTRUCTIVE_FLAGS.find((f) => f.id === fid)?.label)
      .filter(Boolean);

    return {
      index: idx + 1,
      zone: it.zone || 'Основная зона',
      name: it.name || `Позиция ${idx + 1}`,
      dimensions: it.dimensions || '',
      unit: it.unit || 'шт.',
      qty,
      complexity,
      materials: it.materials || '',
      hardware: it.hardware || '',
      flags,
      flag_labels: flagLabels,
      ral_code: it.ral_code || '',
      material_unit: matUnit,
      hardware_unit: hwUnit,
      workshop_unit: workUnit,
      montage_unit: montUnit,
      material_total: matTotal,
      hardware_total: hwTotal,
      workshop_total: workTotal,
      montage_total: montTotal,
      subtotal,
      note: it.note || '',
    };
  });

  const furnitureBase = totalMat + totalHardware + totalWorkshop + totalItemMontage;

  const kd = draft.engineering_kd || { mode: 'included', percent: map.kd_percent?.workshopRate || 7, fixed_amount: 0 };
  let kdTotal = 0;
  if (kd.mode === 'separate_percent') {
    kdTotal = roundRub(furnitureBase * ((Number(kd.percent) || 7) / 100));
  } else if (kd.mode === 'separate_fixed') {
    kdTotal = roundRub(Number(kd.fixed_amount) || 0);
  }

  const log = draft.logistics || {};
  const montagePct = log.night_window
    ? Number(log.montage_percent) || map.night_montage_percent?.montageRate || 18
    : Number(log.montage_percent) || map.montage_percent?.montageRate || 12;
  const montageTotal = log.include_montage === false
    ? 0
    : roundRub(furnitureBase * (montagePct / 100));

  const deliveryTotal = log.include_delivery === false
    ? 0
    : log.region_crating
      ? roundRub(Number(log.region_amount) || (map.crate_region?.materialRate || 24000) + (map.crate_region?.montageRate || 55000))
      : roundRub(Number(log.delivery_amount) || map.delivery_msk?.montageRate || 28000);

  const preDiscountTotal = furnitureBase + kdTotal + montageTotal + deliveryTotal;
  const discountPct = Math.max(0, Math.min(40, Number(draft.discount_percent) || 0));
  const discountAmount = roundRub(preDiscountTotal * (discountPct / 100));
  const netTotal = Math.max(0, preDiscountTotal - discountAmount);

  // Base pricing entered by owner is treated as net/final total in primary tax mode.
  let totalWithVat = 0;
  let vatAmount = 0;
  let totalWithoutVat = 0;
  if (taxMode === 'usn') {
    totalWithoutVat = netTotal;
    totalWithVat = roundRub(netTotal * vatFactor);
    vatAmount = round2(totalWithVat - totalWithoutVat);
  } else {
    totalWithVat = netTotal;
    vatAmount = round2((totalWithVat * vatRatePct) / (100 + vatRatePct));
    totalWithoutVat = round2(totalWithVat / vatFactor);
  }

  const zoneTotalsMap = {};
  for (const it of computedItems) {
    zoneTotalsMap[it.zone] = (zoneTotalsMap[it.zone] || 0) + it.subtotal;
  }
  const zoneSum = Object.values(zoneTotalsMap).reduce((a, b) => a + b, 0) || 1;
  const zonesSummary = Object.entries(zoneTotalsMap).map(([zone, amount]) => ({
    zone,
    amount,
    share_pct: round2((amount / zoneSum) * 100),
  }));

  const structureDenominator = (totalMat + totalHardware + totalWorkshop + kdTotal + montageTotal + deliveryTotal + totalItemMontage) || 1;
  const costStructure = [
    { label: 'Материалы', amount: totalMat, share_pct: round2((totalMat / structureDenominator) * 100) },
    { label: 'Фурнитура и свет', amount: totalHardware, share_pct: round2((totalHardware / structureDenominator) * 100) },
    { label: 'Цех и КД', amount: totalWorkshop + kdTotal, share_pct: round2(((totalWorkshop + kdTotal) / structureDenominator) * 100) },
    { label: 'Доставка и монтаж', amount: montageTotal + deliveryTotal + totalItemMontage, share_pct: round2(((montageTotal + deliveryTotal + totalItemMontage) / structureDenominator) * 100) },
  ];

  const swatchInputs = [...(Array.isArray(draft.color_swatches) ? draft.color_swatches : [])];
  for (const it of computedItems) {
    if (it.ral_code) {
      swatchInputs.push({ code: it.ral_code, zone: it.zone || it.name });
    }
  }
  const colorSwatches = resolveSwatches(swatchInputs);
  const portfolioPhotos = pickPortfolioBySegment(draft.segment || 'private');

  return {
    schema_version: '1.0',
    kp_number: draft.kp_number || `FL-${new Date().getFullYear()}-001`,
    date: draft.date || new Date().toISOString().slice(0, 10),
    valid_days: Number(draft.valid_days) || STUDIO.defaultValidDays,
    segment: draft.segment || 'private',
    tax_mode: taxMode,
    vat_rate: vatRatePct,
    studio: STUDIO,
    client: draft.client || {},
    hero_subtitle: draft.hero_subtitle || 'Инженерно-производственное коммерческое предложение',
    lead: draft.lead || '',
    items: computedItems,
    zones_summary: zonesSummary,
    cost_structure: costStructure,
    engineering_kd: { ...kd, total: kdTotal },
    logistics: {
      ...log,
      montage_percent: montagePct,
      montage_total: montageTotal,
      delivery_total: deliveryTotal,
    },
    totals: {
      materials: totalMat,
      hardware: totalHardware,
      workshop: totalWorkshop,
      item_montage: totalItemMontage,
      furniture_base: furnitureBase,
      kd: kdTotal,
      montage: montageTotal,
      delivery: deliveryTotal,
      pre_discount: preDiscountTotal,
      discount_percent: discountPct,
      discount_amount: discountAmount,
      primary_total: taxMode === 'usn' ? totalWithoutVat : totalWithVat,
      alt_total: taxMode === 'usn' ? totalWithVat : totalWithoutVat,
      with_vat: totalWithVat,
      without_vat: totalWithoutVat,
      vat_amount: vatAmount,
      items_count: computedItems.length,
    },
    color_swatches: colorSwatches,
    audit_notes: Array.isArray(draft.audit_notes) ? draft.audit_notes : [],
    included: Array.isArray(draft.included) ? draft.included : [],
    excluded: Array.isArray(draft.excluded) ? draft.excluded : [],
    terms: draft.terms || {},
    portfolio_photos: portfolioPhotos,
  };
}
