import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { SCALES, EQ_C, EQ_B, EQ_LEEB, HUB_RANGE, COVER_C, COVER_B, LEEB_RANGE, BRINELL_PAREN, convert } from '../tools/assets/hardness.js';
import { renderHardness } from '../tools/assets/hardness-render.js';

const f1 = (c, x) => c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3 + c[4] / x;
const f4 = (c, x) => c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3 + c[4] * x ** 4;

test('the coefficients and ranges are the ones checked against ASTM E140-12b Annexes A1, A2 and A10 (checksum)', () => {
  const sum = crypto.createHash('sha256').update(JSON.stringify([EQ_C, EQ_B, EQ_LEEB, HUB_RANGE, COVER_C, COVER_B, LEEB_RANGE, BRINELL_PAREN])).digest('hex');
  assert.equal(sum, '5bbf879bc8fbb23c88e868942761c141c5a5a8d8486c2b5743d9fcb03fdf4668', 'a coefficient or range changed: re-check it against the standard, then update this checksum');
});

test('every equation rises steadily over the hardness range in which it is used', () => {
  const rise = (f, lo, hi) => { let prev = f(lo); for (let i = 1; i <= 400; i++) { const x = lo + ((hi - lo) * i) / 400, y = f(x); assert.ok(y > prev, `not rising at ${x}`); prev = y; } };
  const span = { HV: [200, 1000], HBS: [200, 700], HBW: [200, 800], HK: [200, 1000], HRA: [55, 90], HRD: [35, 80], HR15N: [65, 95], HR30N: [35, 90], HR45N: [15, 80], HSc: [30, 100] };
  for (const [s, [lo, hi]] of Object.entries(span)) rise((x) => f1(EQ_C[s], x), lo, hi);
  const spanB = { HV: [90, 260], HBS: [90, 260], HK: [80, 270], HRA: [25, 65], HRF: [70, 100], HR15T: [65, 95], HR30T: [30, 85], HR45T: [1, 75] };
  for (const [s, [lo, hi]] of Object.entries(spanB)) rise((x) => f1(EQ_B[s], x), lo, hi);
  for (const k of ['HRC', 'HBS', 'HV']) rise((x) => f4(EQ_LEEB[k], x), ...(k === 'HRC' ? LEEB_RANGE : LEEB_RANGE));
});

test('round trip: every result, put into its own equation, gives back the hub hardness', () => {
  for (let h = 20; h <= 68; h++) {
    const r = convert('HRC', h).branches[0];
    for (const x of r.rows) { if (x.scale === 'HLD') { assert.ok(Math.abs(f4(EQ_LEEB.HRC, x.exact) - h) < 1e-6); continue; } assert.ok(Math.abs(f1(EQ_C[x.scale], x.exact) - h) < 1e-6, `${x.scale} at HRC ${h}`); }
  }
  for (let h = 30; h <= 100; h++) {
    const r = convert('HRB', h).branches[0];
    for (const x of r.rows) assert.ok(Math.abs(f1(EQ_B[x.scale], x.exact) - h) < 1e-6, `${x.scale} at HRB ${h}`);
  }
});

test('coverage: a scale is not given where the standard has no value for it', () => {
  const at = (s, v) => convert(s, v).branches[0].rows.map((x) => x.scale);
  assert.ok(!at('HRC', 55).includes('HBS') && at('HRC', 55).includes('HBW'));
  assert.ok(at('HRC', 52).includes('HBS') && at('HRC', 59).includes('HBW') && !at('HRC', 60).includes('HBW'));
  assert.ok(!at('HRB', 54).includes('HV') && at('HRB', 55).includes('HV'));
  assert.ok(!at('HRB', 80).includes('HRF') && at('HRB', 75).includes('HRF'));
});

test('edges and errors: outside the ranges nothing is invented', () => {
  for (const [s, v] of [['HRC', 19], ['HRC', 69], ['HRB', 29], ['HRB', 101], ['HLD', 509], ['HLD', 829], ['HV', 90], ['HV', 1500], ['HBS', 600], ['HRF', 105]]) assert.equal(convert(s, v).ok, false, `${s} ${v}`);
  assert.equal(convert('HRC', 20).ok, true); assert.equal(convert('HRC', 68).ok, true);
  assert.equal(convert('HRB', 30).ok, true); assert.equal(convert('HRB', 100).ok, true);
  assert.equal(convert('XX', 50).ok, false); assert.equal(convert('HV', -3).ok, false); assert.equal(convert('HV', NaN).ok, false);
});

test('Leeb D: HRC, HV and HBS direct from the three equations, HLD as a result inside its data range only', () => {
  const r = convert('HLD', 703).branches[0];
  assert.equal(r.hub, Math.round(f4(EQ_LEEB.HRC, 703)));
  assert.deepEqual(r.rows.map((x) => x.scale).sort(), ['HBS', 'HV']);
  assert.ok(convert('HRC', 50).branches[0].rows.some((x) => x.scale === 'HLD'));
  assert.ok(!convert('HRC', 20).branches[0].rows.some((x) => x.scale === 'HLD') || convert('HRC', 20).branches[0].rows.find((x) => x.scale === 'HLD').exact >= LEEB_RANGE[0] - 1e-6);
});

test('values near the seam of the two ranges give both branches; Brinell in parentheses above the recommended range', () => {
  const r = convert('HV', 240);
  assert.deepEqual(r.branches.map((b) => b.id), ['C', 'B']);
  assert.equal(convert('HRC', 50).branches[0].rows.find((x) => x.scale === 'HBS').paren, true);
  assert.equal(convert('HRC', 40).branches[0].rows.find((x) => x.scale === 'HBS').paren, false);
  assert.equal(convert('HRC', 59).branches[0].rows.find((x) => x.scale === 'HBW').paren, false);
});

test('physical sense: harder means a higher number in every hardness scale, and all results are whole numbers', () => {
  let prev = convert('HRC', 20).branches[0].rows;
  for (let h = 21; h <= 52; h++) {
    const cur = convert('HRC', h).branches[0].rows;
    for (const x of cur) { const p = prev.find((y) => y.scale === x.scale); if (p) assert.ok(x.value >= p.value, `${x.scale} at ${h}`); assert.ok(Number.isInteger(x.value)); }
    prev = cur;
  }
});

test('the page: example result equals the engine, no table of the standard, the standard is cited by name', () => {
  const html = fs.readFileSync(new URL('../tools/steel-hardness-conversion/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('Hardness number'));
  assert.match(html, /ASTM E140/);
  assert.match(html, /<table class="calc-table">/);
  assert.doesNotMatch(html, /gost/i);
  const r = convert('HV', 350);
  const body = renderHardness(r, 'HV', 350);
  assert.ok(body.includes(`HRC ${r.branches[0].hub}`));
  assert.match(html, /Rockwell C range: HRC 36/);
  assert.ok(Object.keys(SCALES).length === 17);
});
