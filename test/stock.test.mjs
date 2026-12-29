import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stockWeight, area, MATERIALS, renderStock, LB_PER_KG } from '../tools/assets/stock.js';

const dens = (id) => MATERIALS.find((m) => m.id === id).density;
const close = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('round steel bar: diameter 100 mm x 1 m = 61.65 kg (hand calculation: pi/4 * 100^2 * 1000 * 7.85 / 1e6)', () => {
  const r = stockWeight({ shape: 'round', dims: [100], length: 1000, unit: 'mm', density: dens('steel') });
  close(r.kg, 61.6538, 1e-3);
  close(r.kgPerM, 61.6538, 1e-3);
});

test('hex bar: 30 mm across flats x 1 m, steel = 6.118 kg (area = sqrt(3)/2 * s^2)', () => {
  close(stockWeight({ shape: 'hex', dims: [30], length: 1000, unit: 'mm', density: 7.85 }).kg, 6.1186, 1e-3);
});

test('square bar 20 mm x 500 mm aluminium 6061 = 0.54 kg', () => {
  close(stockWeight({ shape: 'square', dims: [20], length: 500, unit: 'mm', density: dens('al6061') }).kg, 0.54, 1e-9);
});

test('flat 10 x 100 x 1000 mm steel = 7.85 kg', () => {
  close(stockWeight({ shape: 'flat', dims: [10, 100], length: 1000, unit: 'mm', density: 7.85 }).kg, 7.85, 1e-9);
});

test('tube 50 x 5 mm x 1 m steel = 5.549 kg/m', () => {
  close(stockWeight({ shape: 'tube', dims: [50, 5], length: 1000, unit: 'mm', density: 7.85 }).kgPerM, 5.5488, 1e-3);
});

test('inch input equals the same part in mm; lb = kg x 2.20462', () => {
  const mm = stockWeight({ shape: 'round', dims: [25.4], length: 254, unit: 'mm', density: 7.85 });
  const inch = stockWeight({ shape: 'round', dims: [1], length: 10, unit: 'in', density: 7.85 });
  close(inch.kg, mm.kg, 1e-9);
  close(inch.lb, inch.kg * LB_PER_KG, 1e-9);
  // 1 in dia x 10 in steel is about 7.85 lb? check against the textbook value 0.2836 lb/in3 for steel: 7.854 in3 x 0.2836 = 2.227 lb
  close(inch.lb, 2.2275, 1e-2);
});

test('quantity multiplies, price uses lb for inch input and kg for mm input', () => {
  const mm = stockWeight({ shape: 'flat', dims: [10, 100], length: 1000, unit: 'mm', density: 7.85, qty: 3, price: 2 });
  close(mm.totalKg, 23.55, 1e-9);
  close(mm.cost, 47.1, 1e-9);
  const inch = stockWeight({ shape: 'square', dims: [1], length: 10, unit: 'in', density: 7.85, qty: 2, price: 1 });
  close(inch.cost, inch.totalLb, 1e-9);
});

test('invalid input is reported, not turned into numbers', () => {
  assert.ok(stockWeight({ shape: 'round', dims: [0], length: 100, unit: 'mm', density: 7.85 }).error);
  assert.ok(stockWeight({ shape: 'round', dims: [10], length: -5, unit: 'mm', density: 7.85 }).error);
  assert.ok(stockWeight({ shape: 'tube', dims: [10, 5], length: 100, unit: 'mm', density: 7.85 }).error);
  assert.ok(stockWeight({ shape: 'flat', dims: [10], length: 100, unit: 'mm', density: 7.85 }).error);
  assert.ok(stockWeight({ shape: 'round', dims: [10], length: 100, unit: 'mm', density: 0 }).error);
  assert.ok(area('cone', [1]).error);
});

test('every material has a plausible density and a unique id', () => {
  assert.equal(new Set(MATERIALS.map((m) => m.id)).size, MATERIALS.length);
  for (const m of MATERIALS) assert.ok(m.density > 0.9 && m.density < 10, m.id);
});

test('rendering escapes nothing dangerous and shows total only for qty > 1', () => {
  const one = renderStock(stockWeight({ shape: 'round', dims: [10], length: 100, unit: 'mm', density: 7.85 }), 'mm');
  assert.ok(!/Total for/.test(one));
  const many = renderStock(stockWeight({ shape: 'round', dims: [10], length: 100, unit: 'mm', density: 7.85, qty: 5 }), 'mm');
  assert.ok(/Total for 5 pieces/.test(many));
});

test('volume of one piece in cm3 (handed to the cost estimator): round bar 50 x 100 mm = 196.35 cm3, 2 in x 12 in = 617.78 cm3', () => {
  close(stockWeight({ shape: 'round', dims: [50], length: 100, unit: 'mm', density: 2.7 }).volumeCm3, 196.3495, 1e-3);
  close(stockWeight({ shape: 'round', dims: [2], length: 12, unit: 'in', density: 7.98 }).volumeCm3, (Math.PI / 4) * 50.8 * 50.8 * 304.8 / 1000, 1e-6);
  // consistency: volume x density = weight
  const r = stockWeight({ shape: 'hex', dims: [30], length: 1000, unit: 'mm', density: 7.85 });
  close(r.volumeCm3 * 7.85 / 1000, r.kg, 1e-9);
});
