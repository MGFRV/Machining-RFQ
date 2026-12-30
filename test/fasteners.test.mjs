import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFasteners, parseD, washerMassG } from '../tools/assets/fasteners.js';
import { renderLookup, renderChart } from '../tools/assets/fasteners-render.js';
import { createThread } from '../tools/assets/thread.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, 'tools', 'data', f), 'utf8'));
const F = createFasteners({ nuts: rd('iso4032-nuts.json'), washers: rd('iso7089-washers.json'), shcs: rd('iso4762-shcs.json'), bolts: rd('iso4014-bolts.json') });
const TM = createThread(rd('thread-metric.json'));
const near = (a, b, e) => Math.abs(a - b) <= e;

test('parsing a thread and finding a size', () => {
  assert.equal(parseD('M10'), 10); assert.equal(parseD('m 12'), 12); assert.equal(parseD('2,5'), 2.5); assert.equal(parseD('M10x1.5'), 10); assert.ok(Number.isNaN(parseD('abc')));
  assert.equal(F.nuts.find('M10').row.smax, 16);
  assert.match(F.nuts.find('M7').error, /not in the standard/);
  assert.match(F.nuts.find('x').error, /Enter a thread/);
});

test('hex nuts ISO 4032: 29 sizes; e_min = 1.13 s_min; m_w,min = 0.8 m_min to 0.1 mm; seat = thread; pitch = ISO 262', () => {
  const rows = F.nuts.rows;
  assert.equal(rows.length, 29);
  assert.equal(rows.filter((r) => r.pref).length, 19);
  for (const r of rows) {
    assert.ok(near(r.emin, 1.13 * r.smin, 0.0051), `e_min M${r.d}: ${r.emin} vs ${1.13 * r.smin}`);
    assert.ok(near(r.mwmin, 0.8 * r.mmin, 0.051), `m_w M${r.d}`);
    assert.equal(r.damin, r.d);
    assert.ok(r.smin < r.smax && r.mmin < r.mmax && r.cmin < r.cmax && r.damin < r.damax, `limits in order M${r.d}`);
    assert.ok(r.damax > r.d && r.dwmin > r.d);
    const s = TM.sizes.find((z) => z.d === r.d);
    assert.ok(s && s.coarse === r.P, `coarse pitch of M${r.d}`);
  }
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].d > rows[i - 1].d);
});

test('plain washers ISO 7089: 29 sizes; limits in order; d1 min is the size ... and the mass of the ring agrees with the informative weights of the German edition', () => {
  // kg per 1000 pieces printed in the national annex of the German edition (informative): used here as a cross-check only
  const NA = { 1.6: 0.024, 2: 0.037, 2.5: 0.088, 3: 0.119, 3.5: 0.155, 4: 0.308, 5: 0.443, 6: 1.02, 8: 1.83, 10: 3.57, 12: 6.27, 14: 8.62, 16: 11.3, 18: 14.7, 20: 17.2, 22: 18.3, 24: 32.3, 27: 42.3, 30: 53.6, 33: 75.3, 36: 92.1, 39: 133, 42: 209, 45: 251, 48: 284, 52: 319, 56: 472, 60: 509, 64: 547 };
  const rows = F.washers.rows;
  assert.equal(rows.length, 29);
  assert.equal(rows.filter((r) => r.pref).length, 19);
  for (const r of rows) {
    assert.ok(r.d1max > r.d1min && r.d2max > r.d2min && r.hmax > r.hnom && r.hnom > r.hmin, `M${r.d}`);
    assert.ok(r.d1min > r.d, `hole above the thread M${r.d}`);
    const m = washerMassG(r); // g per piece = kg per 1000
    if ([39, 42, 45, 56, 60, 64].includes(r.d)) { assert.ok(m < NA[r.d] && NA[r.d] / m < 1.07, `M${r.d}: the annex value is 3 to 6 % above what the dimensions of the standard give`); continue; }
    assert.ok(Math.abs(m - NA[r.d]) / NA[r.d] < 0.015, `mass M${r.d}: ${m} vs ${NA[r.d]}`);
  }
  assert.ok(near(washerMassG(F.washers.find('8').row), 1.829, 0.001));
});

test('socket head cap screws ISO 4762: 20 sizes; e_min = 1.14 s_min; k_max = d_s,max = d; limits in order; pitch = ISO 262', () => {
  const rows = F.shcs.rows;
  assert.equal(rows.length, 20);
  for (const r of rows) {
    assert.ok(near(r.e_min, 1.14 * r.s_min, 0.0011), `e_min M${r.d}: ${r.e_min} vs ${1.14 * r.s_min}`);
    assert.equal(r.k_max, r.d); assert.equal(r.ds_max, r.d);
    assert.ok(r.k_min < r.k_max && r.ds_min < r.ds_max && r.dk_min < r.dk_smooth && r.dk_smooth < r.dk_knurled && r.s_nom < r.s_min && r.s_min < r.s_max, `order M${r.d}`);
    assert.ok(r.da > r.d && r.dk_min > r.d);
    const s = TM.sizes.find((z) => z.d === r.d);
    assert.ok(s && s.coarse === r.P, `coarse pitch of M${r.d}`);
    assert.ok(r.b > 0 && r.t_min > 0 && r.w_min > 0);
  }
  assert.equal(rows.find((r) => r.d === 14).pref, 0, 'M14 is in brackets');
});

test('grip and shank length formulas of ISO 4762 reproduce printed values of the table', () => {
  // [thread, l, printed l_s,min, printed l_g,max] read from Table 1 of the standard
  for (const [n, l, ls, lg] of [['M8', 40, 5.75, 12], ['M5', 40, 14, 18], ['M6', 60, 31, 36], ['M10', 60, 20.5, 28], ['M8', 60, 25.75, 32], ['M12', 60, 15.25, 24], ['M4', 40, 16.5, 20]]) {
    const r = F.shcs.find(n).row;
    assert.ok(near(l - r.b, lg, 1e-9), `${n}x${l} lg`);
    assert.ok(near(l - r.b - 5 * r.P, ls, 1e-9), `${n}x${l} ls`);
  }
});

test('rendering the lookups and the charts', () => {
  assert.match(renderLookup(F.nuts.find('M10'), 'Hexagon nut ISO 4032'), /M10 \u00d7 1\.5 mm/);
  assert.match(renderLookup(F.nuts.find('M10'), 'Hexagon nut'), /15\.73 \u2013 16\.00 mm/);
  assert.match(renderLookup(F.washers.find('8'), 'Washer'), /1\.83 g/);
  assert.match(renderLookup(F.shcs.find('14'), 'Screw'), /not recommended/);
  assert.match(renderLookup({ error: 'x <b>' }, 'T'), /x &lt;b&gt;/);
  for (const k of ['nut', 'washer', 'shcs']) {
    const fam = { nut: F.nuts, washer: F.washers, shcs: F.shcs }[k];
    const html = renderChart(k, fam.rows);
    assert.equal((html.match(/<tr>/g) || []).length, fam.rows.length + 1);
  }
});

test('hex bolts ISO 4014: 19 sizes; e_min = 1.13 s_min (A and B); k_w,min = 0.7 k_min; symmetric head height limits; b = 2d+6, 2d+12, 2d+25; pitch = ISO 262', () => {
  const rows = F.bolts.rows;
  assert.equal(rows.length, 19);
  for (const x of rows) {
    assert.ok(near(x.eminB, 1.13 * x.sminB, 0.0051), `e B M${x.d}`);
    assert.ok(near(x.kwB, 0.7 * x.kBmin, 0.0051), `kw B M${x.d}`);
    assert.ok(near(x.kBmax - x.knom, x.knom - x.kBmin, 1e-9), `k symmetric B M${x.d}`);
    assert.ok(x.kBmax - x.knom > 0 && x.sminB < x.smax && x.dsminB < x.dsmax && x.cmin < x.cmax);
    if (x.d <= 24) {
      assert.ok(near(x.eminA, 1.13 * x.sminA, 0.0051), `e A M${x.d}`);
      assert.ok(near(x.kwA, 0.7 * x.kAmin, 0.0051), `kw A M${x.d}`);
      assert.ok(near(x.kAmax - x.knom, x.knom - x.kAmin, 1e-9), `k symmetric A M${x.d}`);
      assert.ok(x.kAmax - x.knom < x.kBmax - x.knom, 'grade A is tighter');
      assert.ok(x.sminA > x.sminB, 'grade A has the larger minimum width across flats');
    } else assert.equal(x.sminA, null, `no grade A above M24 (M${x.d})`);
    if (x.b1 !== null) assert.ok(near(x.b1, 2 * x.d + 6, 0.21), `b1 M${x.d}`);
    if (x.b2 !== null) assert.ok(near(x.b2, 2 * x.d + 12, 0.21), `b2 M${x.d}`);
    assert.ok(near(x.b3, 2 * x.d + 25, 0.21), `b3 M${x.d}`);
    const s = TM.sizes.find((z) => z.d === x.d);
    assert.ok(s && s.coarse === x.P, `coarse pitch of M${x.d}`);
  }
  assert.equal(F.bolts.find('M10').row.eminB, 17.59);
  assert.match(renderLookup(F.bolts.find('M10'), 'Bolt'), /grade A 17\.77 mm, grade B 17\.59 mm/);
  assert.match(renderLookup(F.bolts.find('M30'), 'Bolt'), /grade A does not apply above M24/);
  assert.equal((renderChart('bolt', rows).match(/<tr>/g) || []).length, 20);
});
