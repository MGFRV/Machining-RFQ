import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPipe, round, lbPerFt, kgPerM, KG_M_COEF, LB_FT_COEF, STEEL_DENSITY, MM_PER_IN, M_PER_FT } from '../tools/assets/pipe.js';
import { renderPipe, renderSizeTable, wallLabel } from '../tools/assets/pipe-render.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'data', 'pipe-b3610.json'), 'utf8'));
const P = createPipe(data);
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

test('the table: 44 sizes, 779 walls, one outside diameter per size, walls ascending and unique', () => {
  assert.equal(P.sizes.length, 44);
  assert.equal(P.rows.length, 779);
  const seen = new Set();
  for (const z of P.sizes) {
    assert.ok(z.rows.every((r) => r.odIn === z.odIn && r.odMm === z.odMm), `one OD in DN ${z.dn}`);
    for (let i = 1; i < z.rows.length; i++) assert.ok(z.rows[i].tIn > z.rows[i - 1].tIn, `ascending walls DN ${z.dn}`);
    assert.ok(!seen.has(z.nps), 'NPS labels are unique');
    seen.add(z.nps);
  }
});

test('section 2 of the standard: from NPS 14 the OD equals the NPS, up to NPS 12 it is larger; DN = 25 x NPS from NPS 14', () => {
  for (const z of P.sizes) {
    if (z.npsValue >= 14) { assert.equal(z.odIn, z.npsValue); assert.equal(z.dn, 25 * z.npsValue); } else assert.ok(z.odIn > z.npsValue, `NPS ${z.nps}`);
  }
});

test('rounding rules of section 6 hold for the printed diameters and walls', () => {
  for (const z of P.sizes) {
    const dIn = z.npsValue <= 8 ? 3 : z.npsValue <= 30 ? 2 : 1; // inches: 0.001 up to NPS 8, 0.01 to NPS 30, 0.1 from NPS 32
    assert.ok(near(round(z.odIn, dIn), z.odIn), `OD in, DN ${z.dn}`);
    const dMm = z.dn <= 200 ? 2 : z.dn <= 750 ? 1 : 0; // mm: 0.01 up to DN 200, 0.1 to DN 750, 1 from DN 800
    const half = 0.5 * 10 ** -dMm; // a value exactly on a rounding edge may be printed either way
    assert.ok(near(z.odMm, round(z.odMm, dMm)), `OD mm printed to the rule, DN ${z.dn}`);
    assert.ok(Math.abs(z.odMm - z.odIn * MM_PER_IN) <= half + 1e-9, `OD mm vs in, DN ${z.dn}`);
  }
  for (const r of P.rows) {
    assert.ok(near(round(r.tIn, 3), r.tIn));
    assert.ok(Math.abs(r.tMm - r.tIn * MM_PER_IN) <= 0.005 + 1e-9, `wall mm vs in, DN ${r.dn} ${r.tIn}`);
  }
});

test('every printed weight is the equation of section 6: 779 lb/ft exact, 778 kg/m exact and one at a rounding edge', () => {
  let edge = 0;
  for (const r of P.rows) {
    assert.equal(r.lbFt, round(lbPerFt(r.odIn, r.tIn), 2), `lb/ft DN ${r.dn} ${r.tIn}`);
    const kg = round(kgPerM(r.odMm, r.tMm), 2);
    if (kg !== r.kgM) {
      edge++;
      assert.equal(r.dn, 500);
      assert.equal(r.tIn, 1.25);
      assert.ok(near(kgPerM(r.odMm, r.tMm), 372.905, 1e-3), 'the equation lands on 372.905, between the two roundings');
      assert.equal(r.kgM, 372.9);
    }
  }
  assert.equal(edge, 1);
});

test('the coefficients are the weight of a steel tube of 7850 kg/m3, derived independently', () => {
  assert.ok(near(Math.PI * STEEL_DENSITY / 1e6, KG_M_COEF, 5e-9), 'kg/m per mm2');
  const lbFtPerIn2 = Math.PI * STEEL_DENSITY * (0.0254 ** 2) / 0.45359237 * M_PER_FT; // kg/m3 -> lb/ft per in2
  assert.ok(Math.abs(lbFtPerIn2 - LB_FT_COEF) / LB_FT_COEF < 3e-4, `lb/ft coefficient ${lbFtPerIn2}`);
  // a tube is a ring: mass = rho x pi/4 (D^2 - d^2) per metre
  for (const [D, t] of [[60.3, 3.91], [168.28, 7.11], [1067, 22.22], [21.34, 2.77]]) {
    const ring = STEEL_DENSITY * (Math.PI / 4) * (D * D - (D - 2 * t) ** 2) / 1e6;
    assert.ok(near(ring, kgPerM(D, t), 1e-6 * ring));
  }
});

test('three cells of the scan disagree with the equation, and all three are recorded and consistent', () => {
  assert.equal(P.notes.length, 3);
  const mis = P.notes.filter((n) => n.kind === 'misprint');
  assert.equal(mis.length, 2);
  for (const n of mis) {
    const z = P.sizes.find((s) => s.dn === n.dn);
    const r = z.rows.find((x) => near(x.tIn, n.t_in));
    assert.ok(r, 'row exists');
    if (n.cell === 't_mm') { assert.equal(r.tMm, n.value); assert.ok(Math.abs(r.tMm - r.tIn * MM_PER_IN) <= 0.005 + 1e-9); assert.notEqual(String(r.tMm), n.printed); }
    else { assert.equal(r.kgM, n.value); assert.equal(round(kgPerM(r.odMm, r.tMm), 2), n.value); assert.ok(Math.abs(r.kgM * 2.20462262185 / 3.280839895 - r.lbFt) < 0.2, 'kg/m agrees with lb/ft'); }
  }
  assert.equal(P.notes.find((n) => n.kind === 'rounding').dn, 500);
});

test('designations: schedule numbers rise with the wall; at most one row per designation; STD and XS up to NPS 48', () => {
  const ORDER = [5, 10, 20, 30, 40, 60, 80, 100, 120, 140, 160];
  for (const z of P.sizes) {
    const sched = z.rows.filter((r) => r.sched).map((r) => ORDER.indexOf(r.sched));
    assert.ok(sched.every((i) => i >= 0), 'known schedule numbers');
    assert.ok(sched.every((v, i) => i === 0 || v > sched[i - 1]), `schedules rise with the wall, DN ${z.dn}`);
    const t = z.rows.flatMap((r) => P.tags(r));
    assert.equal(new Set(t).size, t.length, `each tag once, DN ${z.dn}`);
    if (z.dn <= 1200) assert.ok(t.includes('STD') && t.includes('XS'), `STD and XS, DN ${z.dn}`);
  }
});

test('finding a size: NPS in fractions and decimals, DN, and rejected text', () => {
  assert.equal(P.findSize('2').dn, 50);
  assert.equal(P.findSize('NPS 2').dn, 50);
  assert.equal(P.findSize('DN 50').dn, 50);
  assert.equal(P.findSize('dn50').dn, 50);
  assert.equal(P.findSize('1 1/2').dn, 40);
  assert.equal(P.findSize('1-1/2').dn, 40);
  assert.equal(P.findSize('1.5').dn, 40);
  assert.equal(P.findSize('3/4"').dn, 20);
  assert.equal(P.findSize('1/8').dn, 6);
  assert.equal(P.findSize('2 1/2 in').dn, 65);
  assert.equal(P.findSize('80').dn, 2000);
  assert.equal(P.findSize('DN 2000').nps, '80');
  for (const bad of ['', 'abc', '7', 'DN 7', '0']) assert.equal(P.findSize(bad), null, bad);
});

test('choosing a wall by schedule number, STD, XS, XXS, in any case and with SCH', () => {
  const z = P.findSize('2');
  assert.equal(P.pickWall(z, '40').tIn, 0.154);
  assert.equal(P.pickWall(z, 'STD').tIn, 0.154);
  assert.equal(P.pickWall(z, 'std').tIn, 0.154);
  assert.equal(P.pickWall(z, 'Sch 80').tIn, 0.218);
  assert.equal(P.pickWall(z, 'xs').tIn, 0.218);
  assert.equal(P.pickWall(z, 'XXS').tIn, 0.436);
  assert.equal(P.pickWall(z, '60'), null);
  assert.equal(P.pickWall(z, '0.154 in').tIn, 0.154);
  assert.equal(P.pickWall(z, '3.91mm').tIn, 0.154);
  assert.equal(P.pickWall(z, '0.155 in'), null);
  assert.equal(P.pickWall(z, '40S'), null, 'the S schedules are not in ASME B36.10M');
  const z300 = P.findSize('12');
  assert.equal(P.pickWall(z300, 'XXS'), P.pickWall(z300, '120'), 'one row carries both designations');
});

test('standard size: the printed table values, the inside diameter and the totals', () => {
  const a = P.analyze({ mode: 'std', val: '2', sched: '40', length: '6', lunit: 'm' });
  assert.equal(a.kind, 'pipe');
  assert.equal(a.kgM, a.row.kgM);
  assert.equal(a.lbFt, a.row.lbFt);
  assert.equal(a.row.kgM, 5.44);
  assert.ok(near(a.idMm, 60.32 - 2 * 3.91, 1e-9));
  assert.ok(near(a.totalKg, 5.44 * 6, 1e-9));
  assert.ok(near(a.totalLb, 3.66 * 6 / M_PER_FT, 1e-9));
  const ft = P.analyze({ mode: 'std', val: '2', sched: '40', length: '20', lunit: 'ft' });
  assert.ok(near(ft.lengthM, 6.096, 1e-12));
  assert.ok(near(ft.totalLb, 3.66 * 20, 1e-9));
});

test('no schedule: the size is returned; unknown schedule: an error that lists the walls of that size', () => {
  const s = P.analyze({ mode: 'std', val: '2', sched: '' });
  assert.equal(s.kind, 'size');
  assert.equal(s.size.dn, 50);
  const e = P.analyze({ mode: 'std', val: '2', sched: '60' });
  assert.match(e.error, /NPS 2 \(DN 50\) has no "60"/);
  assert.match(e.error, /Sch 160/);
  assert.match(P.analyze({ mode: 'std', val: 'pipe', sched: '40' }).error, /nominal pipe size/);
});

test('custom pipe: inches and millimetres give the same pipe; the weight is the equation rounded to 0.01', () => {
  const mm = P.analyze({ mode: 'custom', od: '60.3', wall: '3.91', unit: 'mm' });
  const inch = P.analyze({ mode: 'custom', od: String(60.3 / 25.4), wall: String(3.91 / 25.4), unit: 'in' });
  assert.ok(near(mm.kgM, inch.kgM, 1e-6));
  assert.equal(mm.kgM, round(kgPerM(60.3, 3.91), 2));
  assert.equal(mm.row, null);
  assert.ok(near(mm.metalMm2 + mm.flowMm2, Math.PI / 4 * 60.3 ** 2, 1e-9));
  assert.ok(near(mm.volLm, mm.flowMm2 / 1000, 1e-12));
  assert.ok(near(mm.galFt, mm.volLm * 0.3048 / 3.785411784, 1e-12));
  for (const bad of [{ od: '', wall: '3' }, { od: '60', wall: '' }, { od: '60', wall: '30' }, { od: '-1', wall: '1' }, { od: '60', wall: '0' }]) {
    assert.ok(P.analyze({ mode: 'custom', unit: 'mm', ...bad }).error, JSON.stringify(bad));
  }
});

test('density: the steel value of the standard is scaled; empty density means steel', () => {
  const steel = P.analyze({ mode: 'std', val: '4', sched: '40', length: '1', lunit: 'm' });
  const al = P.analyze({ mode: 'std', val: '4', sched: '40', length: '1', lunit: 'm', rho: '2700' });
  assert.ok(near(al.kgM, steel.kgM * 2700 / 7850, 1e-9));
  assert.ok(near(al.totalKg, steel.totalKg * 2700 / 7850, 1e-9));
  assert.equal(steel.factor, 1);
  assert.ok(P.analyze({ mode: 'std', val: '4', sched: '40', rho: '-5' }).error);
  assert.ok(P.analyze({ mode: 'std', val: '4', sched: '40', length: '0' }).error);
});

test('rendering: the table of a size, a result, the three notes of the standard and errors', () => {
  const t = renderSizeTable(P.findSize('2'));
  assert.match(t, /NPS 2 \(DN 50\)/);
  assert.match(t, /STD \/ Sch 40/);
  assert.match(t, /0\.154/);
  assert.equal(wallLabel({ ident: '', sched: 0 }), '\u2013');
  const r = renderPipe(P.analyze({ mode: 'std', val: '2', sched: '40', length: '6', lunit: 'm' }));
  assert.match(r, /5\.44 kg\/m/);
  assert.match(r, /32\.64 kg/);
  assert.match(renderPipe(P.analyze({ mode: 'std', val: '8', sched: '1.125' })), /calc-error/);
  const walls8 = P.findSize('8').rows.find((x) => x.tIn === 1.125);
  assert.equal(walls8.tMm, 28.58);
  const n1 = renderPipe(P.analyze({ mode: 'std', val: 'DN 200', sched: '1.125 in' }));
  assert.match(n1, /prints 25\.58 for this wall in mm/);
  assert.match(n1, /28\.58 mm/);
  const n2 = renderPipe(P.analyze({ mode: 'std', val: 'NPS 42', sched: '0.875 in' }));
  assert.match(n2, /prints 527\.52 for this mass/);
  assert.match(n2, /572\.52 kg\/m/);
  const n3 = renderPipe(P.analyze({ mode: 'std', val: '20', sched: '1.25 in' }));
  assert.match(n3, /372\.905/);
  assert.match(n3, /372\.90 kg\/m/);
  assert.match(renderPipe({ error: 'x <b>' }), /x &lt;b&gt;/);
  assert.match(renderPipe(P.analyze({ mode: 'std', val: '2', sched: '' })), /Enter a schedule/);
});
