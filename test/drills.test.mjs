import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDrills, renderDrills, label, MM_PER_IN } from '../tools/assets/drills.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'tools/data/drill-sizes.json'), 'utf8'));
const D = createDrills(data);

test('data: every number drill #1-#97, letter A-Z and 64th of an inch from 1/64 to 1; metric sizes present', () => {
  assert.deepEqual(D.rows('n').map((s) => Number(s.name)).sort((a, b) => a - b), Array.from({ length: 97 }, (_, i) => i + 1));
  assert.equal(D.rows('l').map((s) => s.name).sort().join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  assert.equal(D.rows('f').length, 64);
  assert.equal(D.rows('f')[0].name, '1/64');
  assert.equal(D.rows('f')[63].name, '1');
  assert.equal(D.rows('m').length, 178);
  assert.equal(data.sizes.length, 97 + 26 + 64 + 178);
});

test('data: millimetres follow from the definition (inch x 25.4; fractions exactly n/64 x 25.4; metric as printed)', () => {
  for (const s of D.rows('f')) assert.ok(Math.abs(s.mm - s.x * MM_PER_IN) <= 0.0005 + 1e-9, `${s.name}: ${s.mm}`);
  for (const s of [...D.rows('n'), ...D.rows('l')]) assert.ok(Math.abs(s.mm - s.in * MM_PER_IN) <= 0.0005 + 1e-9, `${s.t} ${s.name}: ${s.in} in vs ${s.mm} mm`);
  // metric drills: the inch value is the mm value / 25.4 rounded to four decimals
  for (const s of D.rows('m')) assert.ok(Math.abs(s.in - s.mm / MM_PER_IN) <= 0.00006, `${s.name}: ${s.in}`);
});

test('data: fractional sizes are n/64 inch to the 4 decimals printed (the standard rounds half to even)', () => {
  for (const s of D.rows('f')) {
    const k = s.x * 64;
    assert.equal(k, Math.round(k));
    assert.ok(Math.abs(s.in - s.x) <= 0.00006, s.name);
  }
  assert.equal(D.find('f', '1/64').in, 0.0156);
  assert.equal(D.find('f', '3/32').in, 0.0938);
  assert.equal(D.find('f', '5/32').in, 0.1562);
});

test('data: spot values of ASME B94.11M-1993 Table 7 (decimal inch as printed; mm calculated)', () => {
  const v = (t, n) => { const s = D.find(t, n); return [s.in, s.mm]; };
  assert.deepEqual(v('n', '97'), [0.0059, 0.15]);
  assert.deepEqual(v('n', '80'), [0.0135, 0.343]);
  assert.deepEqual(v('n', '60'), [0.04, 1.016]);
  assert.deepEqual(v('n', '30'), [0.1285, 3.264]);
  assert.deepEqual(v('n', '7'), [0.201, 5.105]);
  assert.deepEqual(v('n', '1'), [0.228, 5.791]);
  assert.deepEqual(v('l', 'A'), [0.234, 5.944]);
  assert.deepEqual(v('l', 'F'), [0.257, 6.528]);
  assert.deepEqual(v('l', 'N'), [0.302, 7.671]);
  assert.deepEqual(v('l', 'Z'), [0.413, 10.49]);
  assert.deepEqual(v('f', '1/4'), [0.25, 6.35]);
  assert.deepEqual(v('f', '3/32'), [0.0938, 2.381]); // printed 2.383: the table rounds from the four-decimal inch
  assert.deepEqual(v('f', '1'), [1, 25.4]);
  assert.deepEqual(v('m', '6.5'), [0.2559, 6.5]);
  assert.deepEqual(v('m', '2.45'), [0.0965, 2.45]); // misprinted 2.46 in the first source
  assert.deepEqual(v('m', '20'), [0.7874, 20]); // misprinted 0.7879 in the first source
  assert.deepEqual(v('m', '25'), [0.9843, 25]);
});

test('data: number and letter drills increase in diameter by designation', () => {
  const n = D.rows('n').sort((a, b) => Number(b.name) - Number(a.name));
  for (let i = 1; i < n.length; i++) assert.ok(n[i].in >= n[i - 1].in, `#${n[i].name}`);
  const l = D.rows('l').sort((a, b) => a.name.localeCompare(b.name));
  for (let i = 1; i < l.length; i++) assert.ok(l[i].in > l[i - 1].in, l[i].name);
  assert.ok(D.find('n', '1').in < D.find('l', 'A').in, 'letter A is above #1');
});

test('same-diameter names are one drill: letter E and 1/4 in, #13 and 4.70 mm', () => {
  const e = D.groups.find((g) => g.names.some((s) => s.t === 'l' && s.name === 'E'));
  assert.ok(e.names.some((s) => s.t === 'f' && s.name === '1/4'));
  const g13 = D.groups.find((g) => g.names.some((s) => s.t === 'n' && s.name === '13'));
  assert.ok(g13.names.some((s) => s.t === 'm' && s.name === '4.7'));
  for (let i = 1; i < D.groups.length; i++) assert.ok(D.groups[i].mm >= D.groups[i - 1].mm);
});

test('parse: designations, decimals, fractions and units', () => {
  assert.equal(D.parse('#7').designation.name, '7');
  assert.equal(D.parse('no. 7').designation.name, '7');
  assert.equal(D.parse('N').designation.name, 'N');
  assert.equal(D.parse('n').designation.name, 'N');
  assert.ok(D.parse('#98').error && D.parse('#0').error);
  const f = D.parse('7/16'); assert.ok(Math.abs(f.inch - 0.4375) < 1e-12 && Math.abs(f.mm - 11.1125) < 1e-9);
  const m = D.parse('6,5'); assert.equal(m.mm, 6.5);
  const i1 = D.parse('0.257 in'); assert.ok(Math.abs(i1.mm - 6.5278) < 1e-9);
  const i2 = D.parse('.257', 'in'); assert.ok(Math.abs(i2.mm - 6.5278) < 1e-9);
  assert.equal(D.parse('6.5 mm', 'in').mm, 6.5); // a typed unit wins over the selector
  const mixed = D.parse('1 1/4'); assert.ok(Math.abs(mixed.inch - 1.25) < 1e-12);
  for (const bad of ['', 'abc', '-3', '0', '1/0', '5 .5.5']) assert.ok(D.parse(bad).error, bad);
});

test('lookup: exact size, between two drills, below and above, the limits of the table', () => {
  const ex = D.lookup(6.5); assert.ok(ex.exact); assert.equal(ex.exact.names[0].name, '6.5');
  const e2 = D.lookup(D.parse('F').mm); assert.equal(e2.exact.names[0].name, 'F');
  const e3 = D.lookup(D.parse('0.257', 'in').mm); assert.equal(e3.exact.names[0].name, 'F'); // 0.2570 in is letter F
  const between = D.lookup(6.51);
  assert.equal(between.exact, null);
  assert.equal(between.below.mm, 6.5); assert.equal(between.above.mm, 6.528);
  assert.equal(between.closest.mm, 6.5);
  assert.ok(between.below.mm <= 6.51 && between.above.mm >= 6.51);
  const mid = D.lookup(6.515); assert.equal(mid.closest.mm, 6.528);
  const asc = between.list.map((g) => g.mm); assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  assert.ok(D.lookup(0.1).error && D.lookup(26).error);
  assert.ok(D.lookup(25.4).exact); assert.ok(D.lookup(0.15).exact);
});

test('render: static example, error messages, designation text', () => {
  const h = renderDrills(D, '6.5', 'mm');
  assert.ok(h.includes('is a standard drill') && h.includes('6.5 mm') && h.includes('Letter F'));
  assert.ok(renderDrills(D, '#7', 'mm').includes('#7'));
  assert.ok(renderDrills(D, '6.51', 'mm').includes('is not a standard drill'));
  assert.ok(renderDrills(D, '', 'mm').includes('calc-error'));
  assert.ok(renderDrills(D, '100', 'mm').includes('covers'));
  assert.ok(!/NaN|undefined/.test(h));
  assert.equal(label({ t: 'l', name: 'N' }), 'Letter N');
});

test('the built page has the four tables and the finder inputs', () => {
  const html = fs.readFileSync(path.join(root, 'tools/drill-size-chart/index.html'), 'utf8');
  for (const t of ['Fractional drills, 1/64 to 1 inch', 'Number drills, #97 to #1', 'Letter drills, A to Z', 'Metric drills']) assert.ok(html.includes(t), t);
  assert.ok(html.includes('id="val"') && html.includes('id="unit"'));
  assert.equal((html.match(/<tr>/g) || []).length >= 365, true);
});
