import test from 'node:test';
import assert from 'node:assert/strict';
import { convert, factor, fmt, CATEGORIES } from '../tools/assets/units.js';
import { spur, pair, moduleFromDP, dpFromModule } from '../tools/assets/gear.js';

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

// Expected values come from an independent exact-fraction calculation (inch 0.0254 m, lb 0.45359237 kg, g 9.80665 m/s2).
test('torque: 1 lbf*ft = 1.3558179483314 N*m, 1 N*m = 0.7375621492772654 lbf*ft, 1 lbf*in = 0.1129848290276167 N*m', () => {
  near(factor('torque', 'lbfft', 'Nm'), 1.3558179483314, 1e-13);
  near(factor('torque', 'Nm', 'lbfft'), 0.7375621492772654, 1e-13);
  near(factor('torque', 'lbfin', 'Nm'), 0.1129848290276167, 1e-13);
  near(convert('torque', 'lbfft', 'lbfin', 1).value, 12, 1e-13);
});

test('force and pressure: 1 lbf = 4.4482216152605 N; 1 psi = 6894.757293168 Pa; 1 bar = 14.50377377302 psi', () => {
  near(factor('force', 'lbf', 'N'), 4.4482216152605, 1e-13);
  near(factor('pressure', 'psi', 'bar'), 0.06894757293168362, 1e-12);
  near(factor('pressure', 'bar', 'psi'), 14.50377377302092, 1e-12);
  near(factor('pressure', 'MPa', 'psi'), 145.03773773020922, 1e-12);
  near(factor('pressure', 'ksi', 'psi'), 1000, 1e-12);
});

test('power: 1 hp = 745.6998715823 W; 1 kW = 1.341022089595 hp = 1.359621617304 PS; 1 hp = 1.013869665424 PS', () => {
  near(factor('power', 'hp', 'W'), 745.6998715822702, 1e-13);
  near(factor('power', 'kW', 'hp'), 1.341022089595028, 1e-12);
  near(factor('power', 'kW', 'PS'), 1.3596216173039044, 1e-12);
  near(factor('power', 'hp', 'PS'), 1.013869665424, 1e-11);
});

test('speed, feed, length, mass: 1 SFM = 0.3048 m/min; 100 m/min = 328.084 SFM; 1 ipm = 25.4 mm/min; 1 in = 25400 um; 1 kg = 2.20462262 lb', () => {
  near(factor('speed', 'sfm', 'mmin'), 0.3048, 1e-14); near(convert('speed', 'mmin', 'sfm', 100).value, 328.0839895013123, 1e-12);
  near(factor('feed', 'ipm', 'mmmin'), 25.4, 1e-14);
  near(factor('length', 'in', 'um'), 25400, 1e-12); near(factor('length', 'in', 'mm'), 25.4, 1e-14); near(factor('length', 'thou', 'mm'), 0.0254, 1e-13);
  near(factor('mass', 'kg', 'lb'), 2.2046226218487757, 1e-13); near(factor('mass', 'oz', 'g'), 28.349523125, 1e-13);
  near(factor('force', 'kgf', 'N'), 9.80665, 1e-14);
});

test('round trip through every pair of units in every category returns the start value', () => {
  for (const [cat, c] of Object.entries(CATEGORIES)) for (const a of Object.keys(c.units)) for (const b of Object.keys(c.units)) {
    const x = convert(cat, a, b, 123.456).value;
    near(convert(cat, b, a, x).value, 123.456, 1e-11);
  }
});

test('convert refuses unknown units and non-numbers; fmt keeps 7 significant digits', () => {
  assert.ok(convert('torque', 'Nm', 'bar', 1).error); assert.ok(convert('nope', 'a', 'b', 1).error); assert.ok(convert('length', 'mm', 'in', NaN).error);
  assert.equal(fmt(1.3558179483314), '1.355818'); assert.equal(fmt(14.50377377302092), '14.50377'); assert.equal(fmt(25400), '25,400'); assert.equal(fmt(0), '0');
});

// ---------- gears ----------
test('spur gear m 2, z 20: d 40, da 44, df 35, h 4.5, p 6.2832, s 3.1416, db 37.5877', () => {
  const g = spur({ m: 2, z: 20 });
  near(g.d, 40); near(g.da, 44); near(g.df, 35); near(g.h, 4.5); near(g.p, 6.283185307179586); near(g.s, 3.141592653589793);
  near(g.db, 40 * Math.cos(20 * Math.PI / 180)); near(g.db, 37.58770483143634, 1e-12);
  assert.equal(g.warnings.length, 0);
});

test('diametral pitch: module 2 = 12.7 teeth per inch; DP 8 = module 3.175; DP 10 -> m 2.54', () => {
  near(dpFromModule(2), 12.7); near(moduleFromDP(8), 3.175); near(moduleFromDP(10), 2.54);
  near(spur({ m: 2, z: 20 }).dp, 12.7);
});

test('undercut limit: 2 / sin^2(20 deg) = 17.097; 16 teeth warn, 17 teeth do not', () => {
  near(spur({ m: 1, z: 20 }).zmin, 17.097, 1e-4);
  assert.equal(spur({ m: 1, z: 16 }).warnings.length, 1);
  assert.equal(spur({ m: 1, z: 17 }).warnings.length, 0);
  assert.ok(Math.abs(spur({ m: 1, z: 20, alpha: 14.5 }).zmin - 2 / Math.sin(14.5 * Math.PI / 180) ** 2) < 1e-9);
});

test('gear pair: m 2, 20 and 40 teeth -> centre distance 60 mm, ratio 2', () => {
  const p = pair({ m: 2, z1: 20, z2: 40 });
  near(p.centre, 60); near(p.ratio, 2);
  near(p.centre, (p.a.d + p.b.d) / 2); // the pitch circles touch
});

test('gear input is checked', () => {
  assert.ok(spur({ m: 0, z: 20 }).error); assert.ok(spur({ m: 2, z: 20.5 }).error); assert.ok(spur({ m: 2, z: 4 }).error); assert.ok(spur({ m: 2, z: 20, alpha: 45 }).error);
});
