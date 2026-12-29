import test from 'node:test';
import assert from 'node:assert/strict';
import { cutting, chipThinning } from '../tools/assets/cutting.js';
import { boltCircle, gcode, toCSV } from '../tools/assets/bolt-circle.js';
import { truePosition, squareToDiameter, fastenerHole } from '../tools/assets/true-position.js';
import { fraction, table, parseInput, nearest, MM_PER_IN } from '../tools/assets/fractions.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

// ---------- cutting ----------
test('milling: Vc 100 m/min, D 10 mm -> 3183.1 rpm; fz 0.05, 4 teeth -> 636.6 mm/min', () => {
  const r = cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 4, feed: 0.05 });
  near(r.rpm, 1000 * 100 / (Math.PI * 10), 1e-12); near(r.rpm, 3183.0989, 1e-7);
  near(r.vf, 636.61977, 1e-7);
});

test('milling MRR and power: ae 5, ap 10, kc 2000 N/mm2 -> 31.83 cm3/min, 1.061 kW', () => {
  const r = cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 4, feed: 0.05, ae: 5, ap: 10, kc: 2000, efficiency: 0.8 });
  near(r.Q, 5 * 10 * r.vf / 1000, 1e-12); near(r.Q, 31.83099, 1e-6);
  near(r.kW, r.Q * 2000 / 60000, 1e-12); near(r.kW, 1.0610, 1e-3);
  near(r.kWSpindle, r.kW / 0.8, 1e-12);
  near(r.torqueNm, 9549 * r.kW / r.rpm, 1e-12);
});

test('chip thinning: ae = 1 on D = 10 -> engagement 36.87 deg, factor exactly 0.6; ae >= D/2 -> 1', () => {
  const t = chipThinning(10, 1);
  near(t.factor, 0.6, 1e-12); near(t.engagement, 36.8699, 1e-6);
  assert.equal(chipThinning(10, 5).factor, 1);
  assert.equal(chipThinning(10, 10).factor, 1);
  const r = cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 4, feed: 0.05, ae: 1 });
  near(r.fzForSameChip, 0.05 / 0.6, 1e-12);
  assert.ok(r.warnings.length === 1);
});

test('turning: Vc 200, D 50 -> 1273.2 rpm; f 0.2 -> 254.6 mm/min; MRR = Vc f ap = 200*0.2*2 = 80 cm3/min', () => {
  const r = cutting({ unit: 'metric', operation: 'turn', speed: 200, diameter: 50, feed: 0.2, ap: 2, length: 100 });
  near(r.rpm, 1273.2395, 1e-7); near(r.vf, 254.6479, 1e-6); near(r.Q, 80, 1e-12); near(r.minutes, 100 / r.vf, 1e-12);
});

test('drilling: D 10, Vc 30, f 0.15 -> 954.9 rpm, 143.2 mm/min, MRR pi/4*100*143.24/1000 = 11.25 cm3/min', () => {
  const r = cutting({ unit: 'metric', operation: 'drill', speed: 30, diameter: 10, feed: 0.15 });
  near(r.rpm, 954.9297, 1e-7); near(r.vf, 143.2394, 1e-6); near(r.Q, (Math.PI / 4) * 100 * 143.2394 / 1000, 1e-6);
});

test('inch: 300 SFM, 0.5 in cutter -> 2291.8 rpm; hp = kc*Q/396000', () => {
  const r = cutting({ unit: 'inch', operation: 'mill', speed: 300, diameter: 0.5, teeth: 3, feed: 0.002, ae: 0.25, ap: 0.5, kc: 200000 });
  near(r.rpm, 12 * 300 / (Math.PI * 0.5), 1e-12); near(r.rpm, 2291.831, 1e-6);
  near(r.vf, 0.002 * 3 * r.rpm, 1e-12);
  near(r.Q, 0.25 * 0.5 * r.vf, 1e-12);
  near(r.hp, 200000 * r.Q / 396000, 1e-12);
});

test('cutting: bad input is refused', () => {
  assert.ok(cutting({ unit: 'metric', operation: 'mill', speed: 0, diameter: 10, teeth: 4, feed: 0.05 }).error);
  assert.ok(cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 2.5, feed: 0.05 }).error);
  assert.ok(cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 4, feed: 0.05, ae: 11 }).error);
});

// ---------- bolt circle ----------
test('bolt circle: 6 holes, PCD 100 -> 50/0, 25/43.3013, -25/43.3013, -50/0 ...; chord = R', () => {
  const r = boltCircle({ holes: 6, pcd: 100 });
  const xy = r.points.map((p) => [p.x, p.y]);
  assert.deepEqual(xy, [[50, 0], [25, 43.3013], [-25, 43.3013], [-50, 0], [-25, -43.3013], [25, -43.3013]]);
  near(r.chord, 50, 1e-12);
});

test('bolt circle: 5 holes chord = 2 R sin 36 deg = 58.7785; start angle 90 puts hole 1 on +Y; offset centre', () => {
  const r = boltCircle({ holes: 5, pcd: 100, startAngle: 90, cx: 10, cy: -5 });
  near(r.chord, 58.77853, 1e-6);
  assert.deepEqual([r.points[0].x, r.points[0].y], [10, 45]);
  near(r.points[1].angle, 162, 1e-9);
});

test('bolt circle: clockwise order, exact quadrants have no negative zero', () => {
  const r = boltCircle({ holes: 4, pcd: 20, clockwise: true });
  assert.deepEqual(r.points.map((p) => [p.x, p.y]), [[10, 0], [0, -10], [-10, 0], [0, 10]]);
  assert.ok(r.points.every((p) => !Object.is(p.x, -0) && !Object.is(p.y, -0)));
});

test('bolt circle: G-code has one cycle line, one XY per further hole, and ends the cycle', () => {
  const r = boltCircle({ holes: 4, pcd: 20 });
  const g = gcode(r, { unit: 'mm', depth: 12, retract: 2, feed: 120 });
  const lines = g.split('\n');
  assert.ok(lines.includes('G81 X10.0000 Y0.0000 Z-12 R2 F120'));
  assert.equal(lines.filter((l) => /^X/.test(l)).length, 3);
  assert.ok(lines.includes('G80') && lines.includes('G21 G90 G17 G40 G80'));
  assert.ok(gcode(r, { unit: 'in', depth: 0.5 }).includes('G20'));
  assert.ok(toCSV(r).startsWith('hole,angle_deg,x,y\n1,0.0000,10.0000,0.0000'));
});

test('bolt circle: invalid input', () => {
  assert.ok(boltCircle({ holes: 1, pcd: 10 }).error);
  assert.ok(boltCircle({ holes: 4.5, pcd: 10 }).error);
  assert.ok(boltCircle({ holes: 4, pcd: 0 }).error);
});

// ---------- true position ----------
test('true position at MMC: hole 10.0-10.2, T 0.2, actual 10.15 -> bonus 0.15, allowed 0.35, VC 9.8', () => {
  const r = truePosition({ kind: 'hole', tolerance: 0.2, modifier: 'mmc', minSize: 10, maxSize: 10.2, actualSize: 10.15, dx: 0.1, dy: 0.1 });
  assert.equal(r.virtualCondition, 9.8); assert.equal(r.bonus, 0.15); assert.equal(r.allowed, 0.35);
  near(r.deviation, 0.2828, 1e-4); assert.equal(r.pass, true);
  const bad = truePosition({ kind: 'hole', tolerance: 0.2, modifier: 'mmc', minSize: 10, maxSize: 10.2, actualSize: 10.15, dx: 0.2, dy: 0.1 });
  near(bad.deviation, 0.4472, 1e-4); assert.equal(bad.pass, false);
});

test('true position: pin 9.9-10.0, T 0.1 -> MMC 10.0, VC 10.1; bonus counts from the MMC size', () => {
  const r = truePosition({ kind: 'pin', tolerance: 0.1, modifier: 'mmc', minSize: 9.9, maxSize: 10, actualSize: 9.95, dx: 0, dy: 0.04 });
  assert.equal(r.mmc, 10); assert.equal(r.virtualCondition, 10.1); assert.equal(r.bonus, 0.05); assert.equal(r.allowed, 0.15);
  assert.equal(r.deviation, 0.08); assert.equal(r.pass, true);
});

test('true position at LMC: hole 10.0-10.2, bonus counts from the LMC (largest) size', () => {
  const r = truePosition({ kind: 'hole', tolerance: 0.2, modifier: 'lmc', minSize: 10, maxSize: 10.2, actualSize: 10.1 });
  assert.equal(r.bonus, 0.1); assert.equal(r.allowed, 0.3);
});

test('true position RFS: no bonus; size out of limits fails regardless of position', () => {
  const r = truePosition({ kind: 'hole', tolerance: 0.2, modifier: 'rfs', minSize: 10, maxSize: 10.2, dx: 0.05, dy: 0 });
  assert.equal(r.bonus, 0); assert.equal(r.allowed, 0.2); assert.equal(r.pass, true);
  const o = truePosition({ kind: 'hole', tolerance: 0.2, modifier: 'mmc', minSize: 10, maxSize: 10.2, actualSize: 10.3, dx: 0, dy: 0 });
  assert.equal(o.sizeOk, false); assert.equal(o.pass, false);
});

test('true position without a measured size at MMC gives the possible range of the allowance', () => {
  const r = truePosition({ kind: 'hole', tolerance: 0.2, modifier: 'mmc', minSize: 10, maxSize: 10.2 });
  assert.equal(r.bonusMax, 0.2); assert.equal(r.allowed, 0.2); assert.equal(r.allowedMax, 0.4);
});

test('square +-0.1 zone equals a 0.2828 diameter zone, 57 % more area; fastener holes', () => {
  const s = squareToDiameter(0.1);
  assert.equal(s.diameter, 0.2828); assert.equal(s.areaGainPercent, 57.1);
  assert.equal(fastenerHole(8, 0.25, 'floating').hole, 8.25);
  assert.equal(fastenerHole(8, 0.25, 'fixed').hole, 8.5);
});

// ---------- fractions ----------
test('inch is 25.4 mm exactly; 7/16 = 0.4375 in = 11.1125 mm; 1/64 = 0.396875 mm', () => {
  assert.equal(MM_PER_IN, 25.4);
  const t = table(64);
  assert.equal(t.length, 64);
  const r28 = t.find((r) => r.k === 28);
  assert.equal(r28.text, '7/16'); assert.equal(r28.inch, 0.4375); near(r28.mm, 11.1125, 1e-12);
  near(t[0].mm, 0.396875, 1e-12);
  assert.equal(t[63].text, '1'); near(t[63].mm, 25.4, 1e-12);
  assert.equal(t.find((r) => r.k === 24).text, '3/8'); near(t.find((r) => r.k === 24).mm, 9.525, 1e-12);
});

test('fraction reduces and writes mixed numbers', () => {
  assert.equal(fraction(38, 32).text, '1 3/16');
  assert.equal(fraction(64, 64).text, '1');
  assert.equal(fraction(2, 64).text, '1/32');
});

test('parse: mixed number, fraction, decimal, mm; nearest 1/64 with error', () => {
  near(parseInput('1 3/16').inch, 1.1875, 1e-12);
  near(parseInput('7/16').inch, 0.4375, 1e-12);
  near(parseInput('0,4375').inch, 0.4375, 1e-12);
  near(parseInput('11.1125 mm').inch, 0.4375, 1e-12);
  near(parseInput('12.7', 'mm').inch, 0.5, 1e-12);
  assert.ok(parseInput('abc').error); assert.ok(parseInput('').error); assert.ok(parseInput('3/0').error);
  const n = nearest(0.5, 64); assert.equal(n.fraction.text, '1/2'); assert.equal(n.errInch, 0);
  const m = nearest(0.25 + 0.004, 64); assert.equal(m.fraction.text, '1/4'); near(m.errMm, -0.1016, 1e-9);
});
