import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInchLimits, fMinor, percentThread, percentThreadOld, tapDrills, EXT, INT } from '../tools/assets/inch-limits.js';
import { createInchThreads, basic, rnd } from '../tools/assets/inch-threads.js';
import { createDrills } from '../tools/assets/drills.js';
import { renderTap, tapRows } from '../tools/assets/tap-drill.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));
const data = rd('tools', 'data', 'inch-thread-limits.json');
const L = createInchLimits(data);
const T = createInchThreads(rd('tools', 'data', 'inch-threads.json'));
const Dr = createDrills(rd('tools', 'data', 'drill-sizes.json'));
const eye = rd('test', 'fixtures', 'asme-b1-1-table3a-eye.json');
const near = (a, b, t = 0.000051) => Math.abs(a - b) <= t;

test('every listed thread has limits of the standard series, no row is repeated', () => {
  const seen = new Set();
  for (const r of L.rows) {
    const key = `${r.d}|${r.n}`;
    assert.ok(!seen.has(key), key);
    seen.add(key);
    assert.ok(T.rows.some((x) => Math.abs(x.d - r.d) < 1e-9 && x.n === r.n), `${key} is not a thread of Tables 8 to 18`);
    assert.ok(r.e['2A'] && r.e['3A'] && r.i['2B'] && r.i['3B'], `${key}: classes 2A, 3A, 2B and 3B are always printed`);
  }
  assert.ok(L.rows.length >= 340);
});

test('arithmetic identities of the printed limits hold for every row', () => {
  const bad = [];
  for (const r of L.rows) {
    const b = basic(r.d, r.n);
    for (const c of EXT) {
      const e = L.ext(r, c);
      if (!e) continue;
      const tag = `${r.d}-${r.n} ${c}`;
      if (c === '3A' && e.allow !== 0) bad.push(`${tag} allowance`);
      if (!near(e.allow + e.majmax, r.d)) bad.push(`${tag} major max`);
      if (!near(e.pmax, rnd(b.d2 - e.allow), 0.00011)) bad.push(`${tag} pitch max ${e.pmax} vs ${rnd(b.d2 - e.allow)}`);
      if (!near(e.pmax - e.pmin, e.tol)) bad.push(`${tag} pitch tolerance`);
      if (!(e.majmin < e.majmax && e.majmax - e.majmin < 0.5 * r.d + 0.1)) bad.push(`${tag} major min`);
    }
    for (const c of INT) {
      const i = L.int(r, c);
      if (!i) continue;
      const tag = `${r.d}-${r.n} ${c}`;
      if (!near(i.pmin, b.d2, 0.00011)) bad.push(`${tag} pitch min ${i.pmin} vs ${b.d2}`);
      if (!near(i.pmin + i.tol, i.pmax)) bad.push(`${tag} pitch max`);
      if (!near(i.majmin, r.d)) bad.push(`${tag} major min`);
      if (!(i.minmax > i.minmin)) bad.push(`${tag} minor max below min`);
      // the printed minimum is the basic minor diameter, rounded to three decimals through four, or to four
      const D1 = r.d - 1.0825317547 / r.n;
      const okMin = near(i.minmin, rnd(rnd(D1, 4), 3), 0.00011) || near(i.minmin, rnd(D1, 4), 0.00011);
      if (!okMin) bad.push(`${tag} minor min ${i.minmin} vs ${D1.toFixed(5)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('rows transcribed by eye from the page images match the data', () => {
  for (const f of eye.rows) {
    const r = L.get(f.d, f.n);
    assert.ok(r, `${f.d}-${f.n}`);
    for (const [c, v] of Object.entries(f.e)) {
      const e = L.ext(r, c);
      const got = [e.allow, e.majmax, e.majmin, e.pmax, e.pmin, e.tol];
      got.forEach((g, k) => assert.ok(near(g, v[k], 1e-9 + 0.00000001), `${f.d}-${f.n} ${c}[${k}] ${g} vs ${v[k]}`));
      if (v[6] === null) assert.equal(e.majmin3, null, `${f.d}-${f.n} ${c} (3)`);
      else assert.ok(near(e.majmin3, v[6], 1e-8), `${f.d}-${f.n} ${c} (3)`);
    }
    for (const [c, v] of Object.entries(f.i)) {
      const i = L.int(r, c);
      [i.minmin, i.minmax, i.pmin, i.pmax, i.tol, i.majmin].forEach((g, k) => assert.ok(near(g, v[k], 1e-8), `${f.d}-${f.n} ${c}[${k}] ${g} vs ${v[k]}`));
    }
  }
});

test('the documented misprint is corrected: 5/8-32 2B minor maximum', () => {
  const i = L.int(L.get(0.625, 32), '2B');
  assert.ok(near(i.minmin, 0.591, 1e-9));
  assert.ok(near(i.minmax, 0.599, 1e-9));
  assert.equal(data.print_typos[0].printed, 0.590);
  assert.ok(L.int(L.get(0.625, 32), '3B').minmax < i.minmax + 0.0001);
});

test('minor-diameter maxima of one class and pitch do not grow with the diameter', () => {
  const by = new Map();
  for (const r of L.rows) for (const c of INT) {
    const i = L.int(r, c);
    if (!i) continue;
    const key = `${c}|${r.n}`;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push([r.d, i.minmax - (r.d - 1.0825317547 / r.n)]);
  }
  const bad = [];
  for (const [key, l] of by) {
    l.sort((a, b) => a[0] - b[0]);
    for (let k = 1; k < l.length; k++) if (l[k][1] > l[k - 1][1] + 0.0011) bad.push(`${key} ${l[k][0]}`);
  }
  assert.deepEqual(bad, []);
});

test('relations the page text states: same minor minimum for 1B/2B/3B, 3B maximum not above 2B, 1A and 2A share the allowance', () => {
  const bad = [];
  for (const r of L.rows) {
    const b = ['1B', '2B', '3B'].map((c) => L.int(r, c)).filter(Boolean);
    for (const i of b) if (!near(i.minmin, b[0].minmin, 1e-8)) bad.push(`${r.d}-${r.n} minor min`);
    const i2 = L.int(r, '2B'), i3 = L.int(r, '3B'), i1 = L.int(r, '1B');
    if (i3.minmax > i2.minmax + 0.00011) bad.push(`${r.d}-${r.n} 3B max above 2B`);
    if (i1 && !near(i1.minmax, i2.minmax, 1e-8)) bad.push(`${r.d}-${r.n} 1B max differs from 2B`);
    const a1 = L.ext(r, '1A'), a2 = L.ext(r, '2A');
    if (a1 && !near(a1.allow, a2.allow, 1e-8)) bad.push(`${r.d}-${r.n} allowance 1A vs 2A`);
    const e3 = L.ext(r, '3A');
    if (!near(e3.majmax, r.d, 1e-8)) bad.push(`${r.d}-${r.n} 3A major max`);
  }
  assert.deepEqual(bad, []);
});

test('formatting of the printed minor limits: three decimals for 1B/2B where the fourth is zero', () => {
  assert.equal(fMinor(0.196, '2B'), '0.196');
  assert.equal(fMinor(0.1960, '3B'), '0.1960');
  assert.equal(fMinor(0.0465, '2B'), '0.0465');
  assert.equal(fMinor(0.2067, '3B'), '0.2067');
});

test('percent of full thread: 100 % at the basic minor diameter, #7 in 1/4-20 about 75 % on the 1.299 P rule', () => {
  assert.ok(near(percentThread(0.25, 20, 0.25 - 1.0825317547 / 20), 100, 1e-6));
  assert.ok(near(percentThreadOld(0.25, 20, 0.2010), 75.4, 0.1));
  assert.ok(near(percentThread(0.25, 20, 0.2010), 90.5, 0.1));
});

test('tap drills of 1/4-20 and #10-32 are the drills of the table inside the printed minor limits', () => {
  const t = tapDrills(L, Dr, 0.25, 20);
  assert.ok(near(t.range.minmin, 0.196, 1e-9));
  assert.ok(near(t.range.minmax, 0.207, 1e-9));
  const names = t.list.map((x) => x.g.names.map((n) => (n.t === 'n' ? `#${n.name}` : n.t === 'l' ? n.name : n.name)).join('='));
  assert.ok(names.some((n) => n.includes('#7')), names.join());
  for (const x of t.list) assert.ok(x.g.in >= 0.196 - 0.0001 && x.g.in <= 0.207 + 0.0001);
  assert.ok(t.list.every((x) => x.pct <= 100.5 && x.pct > 75));
  const f = tapDrills(L, Dr, 0.19, 32);
  assert.ok(f.list.some((x) => x.g.names.some((n) => n.t === 'n' && n.name === '21')), 'a #21 drill (0.1590 in) is inside 0.156 to 0.164');
  // class 3B has the smaller maximum: a drill listed for 3B is always listed for 2B
  for (const r of L.rows) {
    const x = tapDrills(L, Dr, r.d, r.n);
    for (const d of x.list) if (d.classes.includes('3B')) assert.ok(d.classes.includes('2B'));
  }
});

test('finder: designations, unknown sizes, and the static table rows', () => {
  const html = renderTap(T, L, Dr, '1/4-20');
  assert.match(html, /Drills inside the minor-diameter limits/);
  assert.match(html, /1B/);
  assert.match(html, /0\.196/);
  assert.match(renderTap(T, L, Dr, 'abc'), /calc-error/);
  assert.match(renderTap(T, L, Dr, '1/4-21'), /not listed/);
  assert.match(renderTap(T, L, Dr, '#10-32'), /#10-32/);
  const rows = tapRows(T, L, Dr, 'UNC');
  assert.ok(rows.length >= 30);
  assert.equal(rows[0].length, 7);
});

test('no national-standard references in the page, engine or data', () => {
  const files = ['tools/assets/inch-limits.js', 'tools/assets/tap-drill.js', 'tools/assets/tap-drill-page.js', 'scripts/calc-pages/tap-drill-size-chart.js', 'tools/data/inch-thread-limits.json'];
  for (const f of files) assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
});
