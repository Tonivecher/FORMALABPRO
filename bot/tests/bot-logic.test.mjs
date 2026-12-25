import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  copyBtn,
  escHtml,
  safeCopyText,
  stripSlop,
  uint8ToBase64,
  utf8ToBytes,
} from '../tgcloud/lib/html.js';
import { createEmptyKpDraft, recalculateKp } from '../tgcloud/lib/kpCalc.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

test('html helpers escape HTML, strip slop, and enforce CopyTextButton <= 256 chars', () => {
  assert.equal(escHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  const cleaned = stripSlop('<think>internal</think>Уникальный шедевр — «шкаф» в нише!');
  assert.ok(!cleaned.includes('internal'));
  assert.ok(!cleaned.includes('—'));
  assert.ok(!cleaned.includes('«'));
  assert.ok(cleaned.includes('"шкаф"'));

  const longText = 'Шпон американского ореха из одного кноля. '.repeat(20);
  const safe = safeCopyText(longText);
  assert.ok(safe.length > 0 && safe.length <= 256);
  const button = copyBtn('Копировать', longText);
  assert.ok(button && button.copy_text.text.length <= 256);
});

test('utf8ToBytes + uint8ToBase64 round-trip cleanly', () => {
  const sample = 'FORMALAB PRO — столярная мастерская';
  const b64 = uint8ToBase64(utf8ToBytes(sample));
  assert.equal(Buffer.from(b64, 'base64').toString('utf-8'), sample);
});

test('kpCalc computes VAT 22%, USN alternative, shares, and RAL swatches', () => {
  const draft = createEmptyKpDraft('FL-TEST-01', 'private');
  draft.tax_mode = 'both';
  draft.vat_rate = 22;
  draft.items.push({
    name: 'Шкаф-витрина',
    zone: 'Гостиная',
    dimensions: '4000x2800x450',
    unit: 'шт.',
    qty: 1,
    materials: 'Шпон ореха',
    flags: ['miter45', 'led'],
    ral_code: 'RAL 7021',
    materialUnit: 500000,
    hardwareUnit: 100000,
    workshopUnit: 400000,
    montageUnit: 0,
    complexity: 1,
  });
  draft.engineering_kd = { mode: 'included', percent: 7, fixed_amount: 0 };
  draft.logistics = { delivery_amount: 30000, montage_percent: 10, night_window: false, region_crating: false };
  const computed = recalculateKp(draft, []);
  assert.equal(computed.totals.furniture_base, 1000000);
  assert.equal(computed.totals.montage, 100000);
  assert.equal(computed.totals.delivery, 30000);
  assert.equal(computed.totals.with_vat, 1130000);
  assert.equal(computed.totals.without_vat, Math.round((1130000 / 1.22) * 100) / 100);
  assert.equal(computed.totals.vat_amount, Math.round(((1130000 * 22) / 122) * 100) / 100);
  assert.equal(computed.color_swatches[0].code, 'RAL 7021');
  assert.equal(computed.color_swatches[0].hex, '#2E3234');
  assert.equal(computed.zones_summary[0].share_pct, 100);
});

test('gallery-update.mjs converts PNG to genuine WebP and updates gallery.json + imageDimensions.ts in isolated root', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'flp-gal-test-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'src', 'data'), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'src', 'lib'), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'public', 'projects'), { recursive: true });

    fs.writeFileSync(
      path.join(tmpRoot, 'src', 'data', 'gallery.json'),
      JSON.stringify([], null, 2),
      'utf-8',
    );
    fs.writeFileSync(
      path.join(tmpRoot, 'src', 'lib', 'imageDimensions.ts'),
      'const dimensionMap: Record<string, { width: number; height: number }> = {};\n',
      'utf-8',
    );

    const pngPath = path.join(tmpRoot, 'test-cover.png');
    execFileSync('python3', [
      '-c',
      `from PIL import Image; im = Image.new("RGB", (1200, 800), (197, 164, 109)); im.save("${pngPath}")`,
    ]);

    const payloadPath = path.join(tmpRoot, 'payload.json');
    fs.writeFileSync(
      payloadPath,
      JSON.stringify({
        ops: [
          {
            op: 'add_case',
            title: 'Тестовый шкаф',
            category: 'Private Interior',
            description: 'Проверка WebP пайплайна',
            materials: 'Шпон ореха, латунь',
            cover: { local_path: pngPath },
          },
        ],
      }),
      'utf-8',
    );

    const out = execFileSync(
      'node',
      [path.join(repoRoot, 'scripts', 'gallery-update.mjs'), '--root', tmpRoot, '--payload', payloadPath, '--allow-local-paths'],
      { encoding: 'utf-8' },
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.count, 1);

    const gallery = JSON.parse(fs.readFileSync(path.join(tmpRoot, 'src', 'data', 'gallery.json'), 'utf-8'));
    assert.equal(gallery.length, 1);
    assert.equal(gallery[0].span, 'landscape');
    const webpAbs = path.join(tmpRoot, 'public', gallery[0].image.replace(/^\//, ''));
    const hdr = fs.readFileSync(webpAbs).subarray(0, 12);
    assert.equal(hdr.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(hdr.subarray(8, 12).toString('ascii'), 'WEBP');

    const dimsTs = fs.readFileSync(path.join(tmpRoot, 'src', 'lib', 'imageDimensions.ts'), 'utf-8');
    assert.ok(dimsTs.includes(`"${gallery[0].image}": { width: 1200, height: 800 }`));

    // Delete case check
    const delPayload = path.join(tmpRoot, 'del.json');
    fs.writeFileSync(delPayload, JSON.stringify({ op: 'delete_case', id: gallery[0].id }));
    execFileSync('node', [path.join(repoRoot, 'scripts', 'gallery-update.mjs'), '--root', tmpRoot, '--payload', delPayload]);
    const afterDel = JSON.parse(fs.readFileSync(path.join(tmpRoot, 'src', 'data', 'gallery.json'), 'utf-8'));
    assert.equal(afterDel.length, 0);
    assert.equal(fs.existsSync(webpAbs), false);
    const dimsAfterDel = fs.readFileSync(path.join(tmpRoot, 'src', 'lib', 'imageDimensions.ts'), 'utf-8');
    assert.equal(dimsAfterDel.includes(`"${gallery[0].image}"`), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
