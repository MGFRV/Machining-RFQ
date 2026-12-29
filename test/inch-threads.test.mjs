import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as I from '../tools/assets/inch-threads.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'tools/data/inch-threads.json'), 'utf8'));
const printed = JSON.parse(fs.readFileSync(path.join(root, 'test/fixtures/asme-b1-1-basic-printed.json'), 'utf8'));
const T = I.createInchThreads(data);
const SERIES = { 8: 'UNC', 9: 'UNF', 10: 'UNEF', 11: '4-UN', 12: '6-UN', 13: '8-UN', 14: '12-UN', 15: '16-UN', 16: '20-UN', 17: '28-UN', 18: '32-UN' };

test('series: row counts of Tables 8 to 18 and no duplicates', () => {
  const counts = { UNC: 33, UNF: 24, UNEF: 25, '4-UN': 29, '6-UN': 43, '8-UN': 49, '12-UN': 56, '16-UN': 59, '20-UN': 37, '28-UN': 22, '32-UN': 17 };
  for (const [s, c] of Object.entries(counts)) assert.equal(T.bySeries(s).length, c, s);
  assert.equal(T.rows.length, 394);
  const keys = new Set(T.rows.map((r) => `${r.s}|${r.d}|${r.n}`));
  assert.equal(keys.size, T.rows.length);
});

test('every row of the series has the pitch of its table', () => {
  const fixed = { '4-UN': 4, '6-UN': 6, '8-UN': 8, '12-UN': 12, '16-UN': 16, '20-UN': 20, '28-UN': 28, '32-UN': 32 };
  for (const r of T.rows) if (fixed[r.s]) assert.equal(r.n, fixed[r.s], `${r.s} ${r.d}`);
  // UNC sizes are the standard coarse list, 2 in and 2 1/4 in are 4.5 tpi
  const unc = Object.fromEntries(T.bySeries('UNC').map((r) => [r.name, r.n]));
  assert.deepEqual([unc['#1'], unc['1/4'], unc['1/2'], unc['1'], unc['2'], unc['2 1/4'], unc['2 1/2'], unc['4']], [64, 20, 13, 8, 4.5, 4.5, 4, 4]);
  const unf = Object.fromEntries(T.bySeries('UNF').map((r) => [r.name, r.n]));
  assert.deepEqual([unf['#0'], unf['#10'], unf['1/4'], unf['1'], unf['1 1/2']], [80, 32, 28, 12, 12]);
});

test('printed Tables 8 to 18: pitch, minor and UNR minor diameters equal the formulas (cells not garbled by OCR)', () => {
  let cells = 0;
  for (const [tab, D, n, d2, d3, D1] of printed.rows) {
    const b = I.basic(D, n);
    const where = `Table ${tab} ${D}-${n} (${SERIES[tab]})`;
    if (d2 !== null) { assert.equal(b.d2, d2, `${where} d2`); cells++; }
    if (D1 !== null) { assert.equal(b.D1, D1, `${where} D1`); cells++; }
    if (d3 !== null && !printed.misprints_printed_vs_formula.some((m) => m[1] === D && m[2] === n && m[3] === 'd3')) { assert.equal(b.d3, d3, `${where} d3`); cells++; }
  }
  assert.ok(printed.rows.length >= 390);
  assert.ok(cells >= 1150, `compared ${cells} cells`);
  // every series row of the data file is in the printed list
  const have = new Set(printed.rows.map((r) => `${SERIES[r[0]]}|${r[1]}|${r[2]}`));
  for (const r of T.rows) assert.ok(have.has(`${r.s}|${r.d}|${r.n}`), `${r.s} ${r.d}-${r.n}`);
});

test('five printed d3 values are misprints: out of line with their neighbours, not reproduced', () => {
  const mis = printed.misprints_printed_vs_formula;
  assert.equal(mis.length, 5);
  const byKey = (s, D) => T.rows.find((r) => r.s === s && Math.abs(r.d - D) < 1e-9);
  for (const [tab, D, n, , printedValue, formulaValue] of mis) {
    const r = byKey(SERIES[tab], D);
    assert.equal(r.d3, formulaValue);
    assert.notEqual(r.d3, printedValue);
    // the formula value continues the steps of the neighbouring rows in the same column; the printed value does not
    const i = T.bySeries(SERIES[tab]).indexOf(r);
    const prev = T.bySeries(SERIES[tab])[i - 1], next = T.bySeries(SERIES[tab])[i + 1];
    const step = (next.d3 - prev.d3) / 2;
    assert.ok(Math.abs(r.d3 - (prev.d3 + step)) < Math.abs(printedValue - (prev.d3 + step)), `${SERIES[tab]} ${D}-${n}`);
  }
});

test('values read by eye from the page images of Tables 8 and 9 (page 84 and 85 of the standard)', () => {
  const row = (name, n) => T.rows.find((r) => r.name === name && r.n === n);
  const want = [
    // name, n, d2, d3, D1, lead deg, lead min, stress area as printed
    ['#1', 64, 0.0629, 0.0544, 0.0561, 4, 31, 0.00263],
    ['#10', 24, 0.1629, 0.1404, 0.1449, 4, 39, 0.0175],
    ['1/4', 20, 0.2175, 0.1905, 0.1959, 4, 11, 0.0318],
    ['1/2', 13, 0.45, 0.4084, 0.4167, 3, 7, 0.1419],
    ['1', 8, 0.9188, 0.8512, 0.8647, 2, 29, 0.606],
    ['1 3/4', 5, 1.6201, 1.5119, 1.5335, 2, 15, 1.9],
    ['4', 4, 3.8376, 3.7023, 3.7294, 1, 11, 11.08],
    ['1/4', 28, 0.2268, 0.2074, 0.2113, 2, 52, 0.0364],
    ['#0', 80, 0.0519, 0.0451, 0.0465, 4, 23, 0.0018],
  ];
  for (const [name, n, d2, d3, D1, deg, min, As] of want) {
    const r = row(name, n);
    assert.ok(r, `${name}-${n}`);
    assert.deepEqual([r.d2, r.d3, r.D1], [d2, d3, D1], `${name}-${n}`);
    assert.deepEqual([r.lead.deg, r.lead.min], [deg, min], `${name}-${n} lead angle`);
    const digits = String(As).split('.')[1].length;
    assert.ok(Math.abs(r.As - As) <= 1.001 * 10 ** -digits, `${name}-${n} stress area ${r.As} vs printed ${As}`); // formula vs printed: within one unit of the last printed digit
  }
});

test('rounding is half up on exact decimal ties (1 3/4-5: 1.5335 - 0.02165 = 1.51185 prints as 1.5119)', () => {
  assert.equal(I.basic(1.75, 5).d3, 1.5119);
  assert.equal(I.rnd(0.00005), 0.0001);
  assert.equal(I.rnd(0.12344999), 0.1234);
});

test('designations: fractions, number sizes, decimals, series words', () => {
  const one = (q) => { const p = T.parse(q); assert.ok(!p.error, q); const h = T.find(p); assert.equal(h.length, 1, `${q} -> ${h.map((x) => x.name + '-' + x.n)}`); return h[0]; };
  assert.equal(one('1/4-20').d2, 0.2175);
  assert.deepEqual(one('1/4-20').series, ['UNC', '20-UN']);
  assert.equal(one('#10-32').d2, 0.1697);
  assert.equal(one('10-24').name, '#10');
  assert.equal(one('1-8').name, '1');
  assert.equal(one('1-64').name, '#1');
  assert.equal(one('1 1/8-7').d2, 1.0322);
  assert.equal(one('1-1/8-7').d2, 1.0322);
  assert.equal(one('1/4 UNC').n, 20);
  assert.equal(one('1/4 UNF').n, 28);
  assert.equal(one('3/8-24 UNF-2A').n, 24);
  assert.equal(one('0.138-32').name, '#6');
  assert.equal(one('2-4.5').d, 2);
  assert.ok(T.parse('').error);
  assert.ok(T.parse('abc').error);
  assert.ok(T.parse('#11-24').error);
  assert.ok(T.parse('1/0').error);
  assert.equal(T.find(T.parse('1/4-21')).length, 0);
  assert.ok(T.find(T.parse('9/16')).length >= 5);
});

test('finder HTML: found, not listed, error', () => {
  assert.match(I.renderInch(T, '1/4-20'), /0\.2175/);
  assert.match(I.renderInch(T, '1/4-20'), /UNC, 20-UN/);
  assert.match(I.renderInch(T, '1/4-21'), /not listed with 21 threads per inch/);
  assert.match(I.renderInch(T, '7'), /not a size of the standard series/);
  assert.match(I.renderInch(T, 'zzz'), /role="alert"/);
});

test('page: committed HTML has the tables and no national-standard name', () => {
  const html = fs.readFileSync(path.join(root, 'tools/unified-inch-thread-chart/index.html'), 'utf8');
  assert.match(html, /ASME B1\.1-1989/);
  assert.match(html, /<th scope="row">1\/4<\/th>/);
  assert.ok(!/gost|гост/i.test(html));
});
