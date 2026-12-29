import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createIso286 } from '../tools/assets/iso286.js';

const data = JSON.parse(fs.readFileSync(new URL('../tools/data/iso286.json', import.meta.url)));
const iso = createIso286(data);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);

// ---- ISO 286-1:2010 Table 1 (as printed in ISO 286-2 Table 1) --------------------------
test('Table 1: spot values for standard tolerance grades', () => {
  const spots = [
    [3, '01', 0.3], [3, '7', 10], [6, '6', 8], [6, '9', 30], [10, '7', 15], [18, '7', 18], [30, '7', 21], [50, '7', 25],
    [120, '6', 22], [401, '8', 97], [400, '8', 89], [500, '18', 9700], [630, '1', 9], [3150, '18', 33000], [3150, '7', 210],
  ];
  for (const [d, g, v] of spots) near(iso.it(d, g), v, `IT${g} at ${d}`);
});

test('Table 1: IT12..IT18 are exactly 10x IT7..IT13 (the table is built that way)', () => {
  for (const d of [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150]) {
    for (let g = 7; g <= 13; g++) {
      const a = iso.it(d, g);
      const b = iso.it(d, g + 5);
      assert.equal(Math.round(b), Math.round(a * 10), `IT${g + 5} = 10 x IT${g} at ${d} mm`);
    }
  }
});

test('size ranges are (lo, hi]: 3 mm belongs to the first row, 3.0001 to the second', () => {
  near(iso.it(3, '7'), 10, 'IT7 at 3');
  near(iso.it(3.0001, '7'), 12, 'IT7 at 3.0001');
});

// ---- worked examples printed in the standard -------------------------------------------------------------------------
const L = (d, c) => {
  const r = iso.limits(d, c);
  assert.ok(!r.error, r.error);
  return r;
};

test('Table 1 values: IT7 for over 80 to 120 mm = 35 um; IT9 for over 18 to 30 mm = 52 um', () => {
  near(iso.it(90, '7'), 35, 'IT7 at 90');
  near(iso.it(28, '9'), 52, 'IT9 at 28');
});

test('worked examples: 90F7, 90f7, 28P9', () => {
  const F7 = L(90, 'F7');
  near(F7.ei, 36, '90F7 EI'); near(F7.es, 71, '90F7 ES');
  const f7 = L(90, 'f7');
  near(f7.es, -36, '90f7 es'); near(f7.ei, -71, '90f7 ei');
  const P9 = L(28, 'P9');
  near(P9.es, -22, '28P9 ES'); near(P9.ei, -74, '28P9 EI');
});

test('worked examples with the delta correction: 20K7, 40U6', () => {
  const K7 = L(20, 'K7');
  near(K7.es, 6, '20K7 ES'); near(K7.ei, -15, '20K7 EI');
  const U6 = L(40, 'U6');
  near(U6.es, -55, '40U6 ES'); near(U6.ei, -71, '40U6 EI');
});

test('worked example: 60M6 -> ES -5, EI -24', () => {
  const M6 = L(60, 'M6');
  near(M6.es, -5, 'ES'); near(M6.ei, -24, 'EI');
});

test('method check 1: 36 H8/f7 clearance fit, min 25, max 89, span 64', () => {
  const f = iso.fit(36, 'H8', 'f7');
  near(f.hole.es, 39, 'H8 ES'); near(f.shaft.es, -25, 'f7 es'); near(f.shaft.ei, -50, 'f7 ei');
  assert.equal(f.type, 'clearance');
  near(f.minClearance, 25, 'min'); near(f.maxClearance, 89, 'max'); near(f.span, 64, 'span');
});

test('method check 2: 36 H7/n6 transition fit, max clearance 8, max interference 33, span 41', () => {
  const f = iso.fit(36, 'H7', 'n6');
  near(f.shaft.es, 33, 'n6 es'); near(f.shaft.ei, 17, 'n6 ei');
  assert.equal(f.type, 'transition');
  near(f.maxClearance, 8, 'max clearance'); near(f.maxInterference, 33, 'max interference'); near(f.span, 41, 'span');
});

test('method check 3: 36 H7/s6 interference fit, max 59, min 18, span 41', () => {
  const f = iso.fit(36, 'H7', 's6');
  near(f.shaft.es, 59, 's6 es'); near(f.shaft.ei, 43, 's6 ei');
  assert.equal(f.type, 'interference');
  near(f.maxInterference, 59, 'max'); near(f.minInterference, 18, 'min'); near(f.span, 41, 'span');
});

test('method check 4: 40 H8/f7 gives min clearance 25 and max clearance 89', () => {
  const f = iso.fit(40, 'H8', 'f7');
  near(f.minClearance, 25, 'min'); near(f.maxClearance, 89, 'max');
});

test('ISO 286-2 special case: M6 over 250 to 315 mm has ES = -9 (printed in ISO 286-2, class-M table)', () => {
  near(L(300, 'M6').es, -9, 'M6 ES');
  near(L(300, 'M7').es, 0, 'M7 ES');
});

// ---- structural invariants over every class ISO 286-2 tabulates ------------------------------------------------------
test('every tabulated class: ES - EI = IT, signs of the basic hole H and basic shaft h, symmetry of JS/js', () => {
  let n = 0;
  const bounds = Object.keys(data.it).map((k) => Number(k.split('-')[1]));
  for (const [cls, ranges] of Object.entries(data.avail)) {
    for (const [lo, hi] of ranges) {
      for (const d of bounds.filter((b) => b > lo && b <= hi)) {
      const r = iso.limits(d, cls);
      if (r.error) assert.fail(`${cls} at ${d}: ${r.error}`);
      n += 1;
      near(r.es - r.ei, r.it, `${cls} at ${d}: tolerance width`);
      if (/^H\d/.test(cls)) near(r.ei, 0, `${cls} EI`);
      if (/^h\d/.test(cls)) near(r.es, 0, `${cls} es`);
      if (/^(JS|js)\d/.test(cls)) near(r.es, -r.ei, `${cls} symmetric`);
      }
    }
  }
  assert.ok(n > 2500, `checked ${n} class/range pairs`);
});

// ---- golden sample copied from the printed tables of ISO 286-2:2010 -----------------------------------------------------
const golden = JSON.parse(fs.readFileSync(new URL('./golden-iso286-2.json', import.meta.url)));
test(`golden sample: ${golden.length} printed values of ISO 286-2 Tables 2-32 are reproduced`, () => {
  for (const g of golden) {
    for (const d of [g.hi, g.lo === 0 ? g.hi / 2 : (g.lo + g.hi) / 2]) {
      const r = iso.limits(d, g.c);
      assert.ok(!r.error, `${g.c} at ${d}: ${r.error}`);
      near(r.es, g.es, `Table ${g.t} ${g.c} ${g.lo}-${g.hi} mm es/ES`);
      near(r.ei, g.ei, `Table ${g.t} ${g.c} ${g.lo}-${g.hi} mm ei/EI`);
    }
  }
});

// ---- full comparison against the licensed PDF (local only) --------------------------------------------------------------
const FULL = process.env.ISO286_PARSED;
test('FULL: all printed values of ISO 286-2 except the documented print errors', { skip: !FULL }, () => {
  const parsed = JSON.parse(fs.readFileSync(FULL));
  const typos = new Set(data.print_typos.map((t) => `${t.cls}|${t.from}|${t.to}`));
  let n = 0;
  const bad = [];
  for (const e of parsed) {
    const lo = Number(e.lo.replace('—', '0'));
    const hi = Number(e.hi);
    if (typos.has(`${e.cls}|${lo}|${hi}`)) continue;
    const r = iso.limits(hi, e.cls);
    n += 1;
    if (r.error || Math.abs(r.es - Number(e.es)) > 1e-9 || Math.abs(r.ei - Number(e.ei)) > 1e-9) bad.push(`${e.cls} ${lo}-${hi}: ${r.error || `${r.es}/${r.ei}`} vs printed ${e.es}/${e.ei}`);
  }
  assert.deepEqual(bad.slice(0, 20), [], `${bad.length} mismatches of ${n}`);
});

test('documented print errors: the engine follows the rule (fundamental deviation +/- IT), not the misprint', () => {
  const expect = {
    'A9|180|200': [775, 660], 'S10|10|18': [-28, -98], 'S9|100|120': [-79, -166], 'S9|450|500': [-252, -407],
    'c12|0|3': [-60, -160], 'k13|3|6': [180, 0], 'x9|250|280': [605, 475], 'za11|225|250': [1110, 820],
    'J6|250|315': [25, -7], 'JS1|3|6': [0.5, -0.5], 'JS1|6|10': [0.5, -0.5], 'H1|2500|3150': [26, 0],
  };
  for (const t of data.print_typos) {
    const k = `${t.cls}|${t.from}|${t.to}`;
    const r = iso.limits(t.to, t.cls);
    assert.ok(!r.error, r.error);
    near(r.es, expect[k][0], `${k} es`);
    near(r.ei, expect[k][1], `${k} ei`);
  }
  assert.equal(data.print_typos.length, 12);
});

// ---- classic fits at 25 mm, cross-checked earlier against two online calculators ------------------------------------------------
test('25 mm: H7/g6 clearance 7..41, H7/p6 interference 1..35, H7/k6 transition', () => {
  const a = iso.fit(25, 'H7', 'g6');
  assert.equal(a.type, 'clearance'); near(a.minClearance, 7, 'min'); near(a.maxClearance, 41, 'max');
  const b = iso.fit(25, 'H7', 'p6');
  assert.equal(b.type, 'interference'); near(b.minInterference, 1, 'min'); near(b.maxInterference, 35, 'max');
  const c = iso.fit(25, 'H7', 'k6');
  assert.equal(c.type, 'transition');
  near(c.shaft.ei, 2, 'k6 ei'); near(c.shaft.es, 15, 'k6 es');
});

// ---- input handling ------------------------------------------------------------------------------------------------------------
test('invalid input returns an error instead of a number', () => {
  assert.ok(iso.limits(0, 'H7').error);
  assert.ok(iso.limits(3151, 'H7').error);
  assert.ok(iso.limits(-5, 'H7').error);
  assert.ok(iso.limits(25, 'Q7').error);
  assert.ok(iso.limits(25, 'H').error);
  assert.ok(iso.limits(25, 'Zc7').error);
  assert.ok(iso.limits(600, 'C13').error, 'C is not tabulated above 500 mm');
  assert.ok(iso.fit(25, 'h7', 'g6').error, 'lower-case first argument is not a hole');
  assert.ok(iso.fit(25, 'H7', 'G6').error, 'upper-case second argument is not a shaft');
});

test('restrictions up to 1 mm are reported', () => {
  const r = iso.limits(1, 'A9');
  assert.ok(r.warning && /A and B/.test(r.warning));
  const h = iso.limits(1, 'H14');
  assert.ok(h.warning && /IT14/.test(h.warning));
});

// ---- IT grades lookup page ---------------------------------------------------------------------------------------------
import { renderItTable } from '../tools/assets/iso286-ui.js';

test('IT lookup: each grade grows (or stays) with the size range; IT01/IT0 exist only up to 500 mm', () => {
  const sizes = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150];
  for (let g = 1; g <= 18; g++) {
    let prev = 0;
    for (const d of sizes) {
      const v = iso.it(d, String(g));
      assert.ok(v !== null && v >= prev, `IT${g} at ${d}: ${v} < ${prev}`);
      prev = v;
    }
  }
  assert.equal(iso.it(501, '01'), null);
  assert.equal(iso.it(500, '01') > 0, true);
});

test('IT lookup rendering: full row, single grade, errors', () => {
  const all = renderItTable(25, iso.it);
  assert.match(all, /IT01/); assert.match(all, /IT18/); assert.match(all, />21 µm</);
  const big = renderItTable(600, iso.it);
  assert.doesNotMatch(big, /IT01/); assert.match(big, /IT1</);
  assert.match(renderItTable(25, iso.it, '7'), /IT7/);
  assert.match(renderItTable(600, iso.it, '01'), /does not exist/);
  assert.match(renderItTable(0, iso.it), /calc-error/);
  assert.match(renderItTable(1, iso.it), /not for sizes up to 1 mm/);
});

test('IT01 and IT0 classes are refused, not silently turned into IT1', () => {
  for (const c of ['H01', 'h01', 'H0', 'js00']) {
    const r = iso.limits(25, c);
    assert.ok(r.error, c);
    assert.match(r.error, /IT01 and IT0/);
  }
  assert.equal(iso.limits(25, 'H1').it, 1.5);
});

test('size restrictions up to 1 mm follow the footnotes of ISO 286-2', () => {
  assert.match(iso.limits(0.8, 'H15').warning, /IT14 to IT18.*Table 6/);
  assert.match(iso.limits(0.8, 'JS15').warning, /IT14 to IT16.*Table 7/);
  assert.match(iso.limits(0.8, 'h15').warning, /IT14 to IT16.*Table 22/);
  assert.match(iso.limits(0.8, 'js15').warning, /IT14 to IT16.*Table 23/);
  assert.match(iso.limits(0.8, 'a11').warning, /Table 17/);
  assert.equal(iso.limits(0.8, 'h17').warning ?? null, null);
});
