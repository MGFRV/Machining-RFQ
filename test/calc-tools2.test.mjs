import test from 'node:test';
import assert from 'node:assert/strict';
import { estimate, breaks } from '../tools/assets/cost.js';
import { stackUp } from '../tools/assets/stack-up.js';
import { taper, smallDiameter, sineBar, sineBarAngle, turnedRoughness, feedForRa } from '../tools/assets/taper.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

const base = { qty: 10, blankCm3: 100, partCm3: 40, density: 7.85, pricePerKg: 2, scrapPct: 0, mrr: 10, finishAreaCm2: 200, finishRate: 20, handlingMin: 2, inspectionMin: 3, setupH: 2, programH: 1, rate: 60, outsideCost: 5, marginPct: 20 };

test('cost: hand calculation of every line (qty 10)', () => {
  const r = estimate(base);
  near(r.perPart.material, 1.57);                // 100 cm3 x 7.85 / 1000 = 0.785 kg x 2
  near(r.minutes.rough, 6); near(r.minutes.finish, 10); near(r.minutes.total, 18); // 60/10, 200/20, +2
  near(r.perPart.machining, 18);                 // 18 min at 60/h
  near(r.perPart.inspection, 3);
  near(r.perPart.oneOff, 18);                    // 3 h x 60 / 10
  near(r.perPart.subtotal, 45.57);
  near(r.perPart.margin, 9.114);
  near(r.perPart.price, 54.684); near(r.total, 546.84);
  near(r.removedCm3, 60); near(r.removedShare, 0.6);
});

test('cost: quantity breaks only move the one-off share', () => {
  const b = breaks(base, [1, 10]);
  near(b[0].price, 249.084);                     // (1.57 + 18 + 3 + 180 + 5) x 1.2
  near(b[1].price, 54.684);
  const fixed = (b[0].price - b[0].oneOff * 1.2) - (b[1].price - b[1].oneOff * 1.2);
  near(fixed, 0, 1e-9);
});

test('cost: scrap allowance scales material only; customer-supplied material is zero', () => {
  near(estimate({ ...base, scrapPct: 10 }).perPart.material, 1.57 * 1.1);
  assert.equal(estimate({ ...base, pricePerKg: 0 }).perPart.material, 0);
});

test('cost: refuses nonsense', () => {
  assert.ok(estimate({ ...base, partCm3: 101 }).error);
  assert.ok(estimate({ ...base, mrr: 0 }).error);
  assert.ok(estimate({ ...base, qty: 0 }).error);
  assert.ok(estimate({ ...base, finishRate: 0 }).error);
  assert.ok(estimate({ ...base, rate: -1 }).error);
});

test('stack-up: asymmetric tolerance, worst case 0.15..0.65, RSS 0.25..0.55', () => {
  const r = stackUp([
    { name: 'A', nominal: 50, plus: 0.1, minus: 0.1, dir: 1 },
    { name: 'B', nominal: 20, plus: 0.05, minus: 0.05, dir: -1 },
    { name: 'C', nominal: 29.5, plus: 0.2, minus: 0, dir: -1 },
  ]);
  near(r.nominalGap, 0.5); near(r.mean, 0.4);
  near(r.worst.min, 0.15); near(r.worst.max, 0.65);
  near(r.rss.half, 0.15); near(r.rss.min, 0.25); near(r.rss.max, 0.55);
  near(r.contribution[0], 0.4); near(r.contribution[2], 0.4);
  assert.ok(r.rss.half <= r.worst.half);
});

test('stack-up: refuses a single dimension and negative tolerances', () => {
  assert.ok(stackUp([{ nominal: 1, plus: 0, minus: 0 }]).error);
  assert.ok(stackUp([{ nominal: 1, plus: -1, minus: 0 }, { nominal: 1, plus: 0, minus: 0 }]).error);
});

test('taper: D 30, d 20, L 50 -> 1:5, half angle 5.7106 deg, included 11.4212 deg, 2.4 in/ft', () => {
  const t = taper({ D: 30, d: 20, L: 50 });
  near(t.ratio, 0.2); near(t.oneIn, 5); near(t.halfDeg, 5.710593, 1e-6); near(t.includedDeg, 11.421186, 1e-6); near(t.perFoot, 2.4);
  near(smallDiameter({ D: 30, L: 50, includedDeg: t.includedDeg }).d, 20, 1e-9);
  assert.ok(taper({ D: 10, d: 12, L: 5 }).error);
});

test('sine bar: 100 mm bar, 30 deg -> 50 mm stack; and back', () => {
  near(sineBar({ length: 100, angleDeg: 30 }).height, 50, 1e-12);
  near(sineBarAngle({ length: 100, height: 50 }).angleDeg, 30, 1e-12);
  near(sineBar({ length: 200, angleDeg: 5 }).height, 200 * Math.sin(5 * Math.PI / 180), 1e-12);
});

test('turned roughness: f 0.2, r 0.8 -> Rz 6.25 um, Ra 1.5625 um; feed for Ra 1.6 um is 0.2024 mm/rev', () => {
  const r = turnedRoughness({ feed: 0.2, noseRadius: 0.8 });
  near(r.RzUm, 6.25); near(r.RaUm, 1.5625); assert.equal(r.warn, null);
  near(feedForRa({ RaUm: 1.6, noseRadius: 0.8 }).feed, 0.202386, 1e-5);
  assert.ok(turnedRoughness({ feed: 1, noseRadius: 0.4 }).warn);
});

test('cost: a missing part volume asks for it instead of being read as zero', () => {
  const e = estimate({ ...base, partCm3: NaN });
  assert.match(e.error, /Enter the finished part volume/);
  assert.match(estimate({ ...base, partCm3: 101 }).error, /cannot be larger/);
});
