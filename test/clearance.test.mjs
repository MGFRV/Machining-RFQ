import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClearance, renderClearance, renderClearanceChart, SERIES } from '../tools/assets/clearance.js';
import { createIso286 } from '../tools/assets/iso286.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, 'tools', 'data', f), 'utf8'));
const data = rd('iso273-clearance-holes.json');
const C = createClearance(data, createIso286(rd('iso286.json')));

// An oracle that does not come from the data file: values of the table of DIN EN 20273 (the European edition of ISO 273) as printed in a public reference,
// fine / medium / coarse, for a spread of sizes including the M12 to M16 rows where national tables differ.
const ORACLE = { 1: [1.1, 1.2, 1.3], 2.5: [2.7, 2.9, 3.1], 3: [3.2, 3.4, 3.6], 4: [4.3, 4.5, 4.8], 5: [5.3, 5.5, 5.8], 6: [6.4, 6.6, 7], 8: [8.4, 9, 10], 10: [10.5, 11, 12], 12: [13, 13.5, 14.5], 14: [15, 15.5, 16.5], 16: [17, 17.5, 18.5], 18: [19, 20, 21], 20: [21, 22, 24], 24: [25, 26, 28], 30: [31, 33, 35], 36: [37, 39, 42], 42: [43, 45, 48], 48: [50, 52, 56], 56: [58, 62, 66], 64: [66, 70, 74] };

test('the table: 28 sizes M1 to M64, in order, three series that grow, every hole larger than the thread', () => {
  assert.equal(data.rows.length, 28);
  assert.equal(data.rows[0].d, 1); assert.equal(data.rows.at(-1).d, 64);
  for (let i = 0; i < data.rows.length; i++) {
    const r = data.rows[i];
    if (i) assert.ok(r.d > data.rows[i - 1].d, `order M${r.d}`);
    assert.ok(r.d < r.fine && r.fine < r.medium && r.medium < r.coarse, `series grow M${r.d}`);
    assert.ok(r.fine - r.d >= 0.1 - 1e-9, `at least 0.1 mm of clearance M${r.d}`);
  }
});

test('the values agree with the printed table of DIN EN 20273 for the sizes of the oracle', () => {
  for (const [d, [f, m, c]] of Object.entries(ORACLE)) {
    const r = C.rows.find((x) => x.d === Number(d));
    assert.ok(r, `M${d} present`);
    assert.deepEqual([r.fine, r.medium, r.coarse], [f, m, c], `M${d}`);
  }
});

test('parsing and errors', () => {
  assert.equal(C.find('m8').row.d, 8); assert.equal(C.find('2,5').row.d, 2.5); assert.equal(C.find('M10x1.5').row.d, 10);
  assert.match(C.find('M7').error, /not in the table/);
  assert.match(C.find('abc').error, /Enter a thread/);
  assert.match(renderClearance(C.find('M99')), /calc-error/);
});

test('limits of the hole: H12, H13, H14 of the hole size (IT of ISO 286)', () => {
  const [f, m, c] = C.find('M8').series; // 8.4 (6-10 mm: IT12 150), 9 (IT13 220), 10 (IT14 360)
  assert.deepEqual([f.cls, m.cls, c.cls], ['H12', 'H13', 'H14']);
  assert.deepEqual([f.hmin, f.hmax], [8.4, 8.55]);
  assert.deepEqual([m.hmin, m.hmax], [9, 9.22]);
  assert.deepEqual([c.hmin, c.hmax], [10, 10.36]);
  const t10 = C.find('M10').series; // 10.5 (10-18 mm: IT12 180), 11 (IT13 270), 12 (IT14 430)
  assert.deepEqual(t10.map((s) => s.hmax), [10.68, 11.27, 12.43]);
  assert.deepEqual(SERIES.map((s) => s.grade), [12, 13, 14]);
});

test('position tolerance: floating = H - d, fixed = (H - d) / 2, and the worst case really just fits', () => {
  for (const r of C.rows) {
    for (const s of C.series(r, SERIES[0]) && SERIES.map((x) => C.series(r, x))) {
      assert.ok(Math.abs(s.floating - (s.H - r.d)) < 1e-9 && Math.abs(s.fixed - s.floating / 2) < 1e-9 && Math.abs(s.radial - s.fixed) < 1e-9);
      // floating: the two holes at their smallest and shifted apart by T/2 each: the distance of their centres is T
      // and the bolt still fits when its diameter plus that distance does not exceed the hole: d + T <= H
      assert.ok(r.d + s.floating <= s.H + 1e-9, `floating fits M${r.d} ${s.name}`);
      // fixed: the screw is on the axis of the thread; the clearance hole is shifted by T/2 and the thread axis by T/2: d + 2 * (T/2 + T/2)... = d + 2T <= H
      assert.ok(r.d + 2 * s.fixed <= s.H + 1e-9, `fixed fits M${r.d} ${s.name}`);
    }
  }
  const m8 = C.find('M8').series;
  assert.deepEqual(m8.map((s) => s.floating), [0.4, 1, 2]);
  assert.deepEqual(m8.map((s) => s.fixed), [0.2, 0.5, 1]);
});

test('without the ISO 286 engine the limits are left out', () => {
  const C0 = createClearance(data, null);
  assert.equal(C0.find('M8').series[0].hmax, null);
  assert.match(renderClearance(C0.find('M8')), /\u2013<\/td>/);
});

test('result table: three series, headline row, caption; chart: one row per size', () => {
  const h = renderClearance(C.find('M12'));
  assert.match(h, /<caption>Clearance holes for M12 \(ISO 273\)<\/caption>/);
  assert.ok(h.includes('<tr data-headline>'));
  assert.ok(h.includes('<strong>13 mm</strong>') && h.includes('<strong>13.5 mm</strong>') && h.includes('<strong>14.5 mm</strong>'));
  const ch = renderClearanceChart(data.rows);
  assert.equal((ch.match(/<th scope="row">M/g) || []).length, 28);
});

test('built page: the numbers, no national standard names, linked from related tools', () => {
  const html = fs.readFileSync(path.join(root, 'tools/clearance-hole-size-chart/index.html'), 'utf8');
  assert.ok(html.includes('<link rel="canonical" href="https://precisionmachining.co/tools/clearance-hole-size-chart/"'));
  assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(html));
  assert.ok(html.includes('13.5') && html.includes('14.5') && html.includes('9.220'));
  assert.ok(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('/tools/clearance-hole-size-chart/'));
});
