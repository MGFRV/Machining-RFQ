import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bend, kFromBA, kFromFlat } from '../tools/assets/sheet-metal.js';
import { overWires, pitchFromM, bestWire, constants } from '../tools/assets/thread-wire.js';
import { drillPoint, countersink } from '../tools/assets/drill-depth.js';
import { createThread } from '../tools/assets/thread.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

// ---------- sheet metal ----------
test('bend: T 2, R 2, 90 deg, K 0.33 -> BA 4.1783, OSSB 4, BD 3.8217, flat 96.1783 for 50 + 50 outside', () => {
  const r = bend({ T: 2, R: 2, angle: 90, K: 0.33, a: 50, b: 50 });
  near(r.BA, (Math.PI / 2) * 2.66); near(r.BA, 4.17832, 1e-5);
  near(r.OSSB, 4); near(r.ISSB, 2);
  near(r.BD, 8 - r.BA); near(r.flat, 100 - r.BD); near(r.flat, 96.17832, 1e-6);
});

test('bend: inside dimensions give the same flat length (leg 48 inside = 50 outside at 90 deg, T = 2)', () => {
  const o = bend({ T: 2, R: 2, angle: 90, K: 0.33, a: 50, b: 50, dims: 'outside' });
  const i = bend({ T: 2, R: 2, angle: 90, K: 0.33, a: 48, b: 48, dims: 'inside' });
  near(i.flat, o.flat);
});

test('bend: 45 deg, T 1, R 1, K 0.5 -> BA = pi/4 * 1.5, OSSB = 2 tan 22.5', () => {
  const r = bend({ T: 1, R: 1, angle: 45, K: 0.5 });
  near(r.BA, (Math.PI / 4) * 1.5); near(r.OSSB, 2 * Math.tan(Math.PI / 8)); near(r.OSSB, 0.828427, 1e-6);
  assert.equal(r.flat, undefined);
});

test('K-factor comes back from the bend allowance and from a measured test strip', () => {
  const r = bend({ T: 2, R: 2, angle: 90, K: 0.33, a: 50, b: 50 });
  near(kFromBA({ T: 2, R: 2, angle: 90, BA: r.BA }).K, 0.33);
  const k = kFromFlat({ T: 2, R: 2, angle: 90, a: 50, b: 50, flat: r.flat });
  near(k.K, 0.33); near(k.BA, r.BA); near(k.BD, r.BD);
});

test('bend: refuses nonsense and warns on K above 0.5 or a leg shorter than the setback', () => {
  assert.ok(bend({ T: 0, R: 1, angle: 90, K: 0.3 }).error);
  assert.ok(bend({ T: 1, R: 1, angle: 180, K: 0.3 }).error);
  assert.ok(bend({ T: 1, R: 1, angle: 90, K: 1.5 }).error);
  assert.equal(bend({ T: 1, R: 1, angle: 90, K: 0.6 }).warnings.length, 1);
  assert.ok(bend({ T: 2, R: 2, angle: 90, K: 0.4, a: 3, b: 50 }).warnings.some((w) => /shorter than the setback/.test(w)));
});

// ---------- three wires ----------
test('three wires, 60 deg: M = E + 3W - 0.866025P; best wire 0.57735P; with the best wire M = E + (sqrt 3 / 2) P', () => {
  assert.equal(bestWire({ P: 1.5 }).W.toFixed(6), '0.866025');
  const r = overWires({ E: 9.026, P: 1.5 });
  near(r.M, 9.026 + 3 * 0.8660254 - 0.8660254 * 1.5, 1e-7); near(r.M, 10.325038, 1e-6); near(r.M, 9.026 + (Math.sqrt(3) / 2) * 1.5, 1e-9);
  assert.equal(r.best, true);
  const w = overWires({ E: 9.026, P: 1.5, W: 0.9 });
  near(w.M, 9.026 + 3 * 0.9 - 1.5 * 0.8660254, 1e-7); assert.equal(w.best, false);
});

test('three wires: the well-known constants for 55 deg (3.1657, 0.9605) and 29 deg (4.9939, 1.9333)', () => {
  const w = constants(55); near(w.wireFactor, 3.1657, 1e-4); near(w.pitchFactor, 0.9605, 1e-4);
  const a = constants(29); near(a.wireFactor, 4.9939, 1e-4); near(a.pitchFactor, 1.9333, 5e-4);
  const m = constants(60); near(m.wireFactor, 3, 1e-12); near(m.pitchFactor, 0.866025, 1e-6);
});

test('three wires: pitch diameter comes back from M', () => {
  const m = overWires({ E: 9.026, P: 1.5, W: 0.9 }).M;
  near(pitchFromM({ M: m, P: 1.5, W: 0.9 }).E, 9.026, 1e-9);
  near(pitchFromM({ M: m, P: 1.5, W: 0.9, angle: 60 }).E, 9.026, 1e-9);
  assert.ok(overWires({ E: 9, P: 0 }).error); assert.ok(overWires({ E: -1, P: 1 }).error);
});

test('three wires with the thread engine: M10x1.5 6g limits of the pitch diameter give the M limits to the micrometre', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../tools/data/thread-metric.json', import.meta.url)));
  const T = createThread(data);
  const l = T.limits(10, 1.5, 'g', 'H');
  const lo = overWires({ E: l.external.pitch.min, P: 1.5 }).M, hi = overWires({ E: l.external.pitch.max, P: 1.5 }).M;
  near(hi - lo, l.external.pitch.max - l.external.pitch.min, 1e-9); // M moves one for one with E
  near(lo, l.external.pitch.min + 0.8660254 * 1.5, 1e-9);
});

// ---------- drill point and countersink ----------
test('drill point: 10 mm at 118 deg -> 3.0043 mm (0.3004 D); at 135 deg -> 2.0711 mm', () => {
  const r = drillPoint({ D: 10, point: 118 });
  near(r.pointLength, 5 / Math.tan((59 * Math.PI) / 180)); near(r.pointLength, 3.004303, 1e-6); near(r.ratio, 0.3004303, 1e-6);
  near(drillPoint({ D: 10, point: 135 }).pointLength, 2.071068, 1e-6);
});

test('drill: programmed depth and the volume of the hole (cylinder + a third of the cone)', () => {
  const r = drillPoint({ D: 10, point: 118, depth: 20 });
  near(r.programmedDepth, 23.004303, 1e-6);
  near(r.volume, (Math.PI / 4) * 100 * 20 + (1 / 3) * (Math.PI / 4) * 100 * r.pointLength, 1e-9);
});

test('countersink: Ø8 hole, Ø16 at the surface, 90 deg -> 4 mm; 82 deg -> 4.6015 mm', () => {
  near(countersink({ D: 8, Dc: 16 }).depth, 4);
  near(countersink({ D: 8, Dc: 16, angle: 82 }).depth, 4 / Math.tan((41 * Math.PI) / 180), 1e-12); near(countersink({ D: 8, Dc: 16, angle: 82 }).depth, 4.6015, 1e-4);
  assert.ok(countersink({ D: 8, Dc: 8 }).error); assert.ok(drillPoint({ D: 0 }).error); assert.ok(drillPoint({ D: 5, point: 200 }).error);
});
