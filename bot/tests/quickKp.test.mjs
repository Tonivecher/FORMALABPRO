import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyQuickRefinement,
  buildQuickKpDraft,
  detectKpIntent,
  fitDraftToTargetTotal,
  isConfirmBuildText,
  isNewRequestInsideAnswer,
  parseTargetAmount,
} from '../tgcloud/lib/quickKp.js';

test('parseTargetAmount parses grouped numbers, mln, and tys accurately', () => {
  assert.equal(parseTargetAmount('кухня 10 кв метров, 3 000 000, с монтажем'), 3_000_000);
  assert.equal(parseTargetAmount('подгони под 1,8 млн без ндс'), 1_800_000);
  assert.equal(parseTargetAmount('шкаф 3 метра, 850 тыс'), 850_000);
  assert.equal(parseTargetAmount('витрина 2400x2600x600 RAL 7021'), null);
});

test('buildQuickKpDraft fits kitchen 10m2 to exact 3 000 000 RUB with montage and preserves sum after refinements', () => {
  const built = buildQuickKpDraft('кухня 10 кв метров, 3 000 000, с монтажем', 'FL-2026/901', []);
  assert.equal(built.targetAmount, 3_000_000);
  assert.equal(built.computed.totals.primary_total, 3_000_000);
  assert.equal(built.draft.logistics.montage_percent, 12);
  assert.ok(built.computed.items.length >= 3);

  const refined = applyQuickRefinement(
    built.draft,
    'заказчик Иван, ЖК Хамовники, шпон американского ореха, кварц, RAL 7021',
    [],
  );
  assert.equal(refined.computed.totals.primary_total, 3_000_000);
  assert.equal(refined.draft.client.name, 'Иван');
  assert.ok(refined.draft.color_swatches.some((s) => s.code === 'RAL 7021'));

  // Toggle to VAT 22% and re-fit to 3 000 000
  refined.draft.tax_mode = 'vat22';
  refined.draft.vat_rate = 22;
  const vatFitted = fitDraftToTargetTotal(refined.draft, 3_000_000, []);
  assert.ok(Math.abs(vatFitted.computed.totals.primary_total - 3_000_000) <= 1);
  assert.equal(vatFitted.computed.totals.with_vat, vatFitted.computed.totals.primary_total);
});

test('detectKpIntent, confirmation, and mid-dialog task switching work naturally', () => {
  assert.equal(detectKpIntent('кухня 10 кв метров, 3 000 000, с монтажем'), true);
  assert.equal(detectKpIntent('сделай кп для шкафа 3 метра'), true);
  assert.equal(isConfirmBuildText('нет'), true);
  assert.equal(isConfirmBuildText('нет ничего'), true);
  assert.equal(isConfirmBuildText('собирай'), true);
  assert.equal(isConfirmBuildText('нет ничего сделай кп для шкафа 3 метра'), false);
  assert.equal(isNewRequestInsideAnswer('нет ничего сделай кп для шкафа 3 метра'), true);

  const wardrobe = buildQuickKpDraft('нет ничего сделай кп для шкафа 3 метра', 'FL-2026/902', []);
  assert.equal(wardrobe.targetAmount, null);
  assert.ok(wardrobe.computed.totals.primary_total > 100_000);
  assert.equal(wardrobe.draft.items.length, 3);
});
