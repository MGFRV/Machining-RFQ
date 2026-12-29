import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThread } from '../tools/assets/thread.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'tools/data/thread-metric.json'), 'utf8'));
const T = createThread(data);
const eq = (a, b, m) => assert.ok(Math.abs(a - b) < 0.00051, `${m || ''} ${a} vs ${b}`);

test('basic pitch and minor diameters for common sizes (ISO 68-1 formulas)', () => {
  const m10 = T.basic(10, 1.5); eq(m10.D2, 9.026); eq(m10.D1, 8.376);
  const m8 = T.basic(8, 1.25); eq(m8.D2, 7.188); eq(m8.D1, 6.647);
  const m12 = T.basic(12, 1.75); eq(m12.D2, 10.863); eq(m12.D1, 10.106);
  const m6 = T.basic(6, 1); eq(m6.D2, 5.350); eq(m6.D1, 4.917);
});

test('M10 6g / 6H, normal length: values printed in tolerance tables', () => {
  const r = T.limits(10, 1.5, 'g', 'H');
  eq(r.external.major.max, 9.968); eq(r.external.major.min, 9.732);
  eq(r.external.pitch.max, 8.994); eq(r.external.pitch.min, 8.862);
  eq(r.internal.pitch.min, 9.026); eq(r.internal.pitch.max, 9.206);
  eq(r.internal.minor.min, 8.376); eq(r.internal.minor.max, 8.676);
});

test('M8 6g and M6 6H', () => {
  const r = T.limits(8, 1.25, 'g', 'H');
  eq(r.external.major.max, 7.972); eq(r.external.major.min, 7.760);
  eq(r.external.pitch.max, 7.160); eq(r.external.pitch.min, 7.042);
  const s = T.limits(6, 1, 'g', 'H');
  eq(s.internal.pitch.min, 5.350); eq(s.internal.pitch.max, 5.350 + 0.150);
  eq(s.internal.minor.max, 4.917 + 0.236);
});

test('6h has zero fundamental deviation, 6G equals the g magnitude', () => {
  const h = T.limits(12, 1.75, 'h', 'G');
  assert.equal(h.external.es, 0);
  assert.equal(h.internal.EI, 34);
  eq(h.external.major.max, 12);
});

// Cross-check with the limits of internal threads for hot-dip galvanized external threads: the lower pitch-diameter limit is basic + EI where
// EI(6AZ) = 300 + 20 P and EI(6AX) = 220 P - 20 (um). The printed minimum pitch and minor diameters for the 20 coarse sizes M10..M64 equal the
// values below, which verifies the basic-profile formulas.
const PRINTED = {
  10: [1.5, 9.356, 8.706], 12: [1.75, 11.198, 10.441], 14: [2, 13.041, 12.175], 16: [2, 15.041, 14.175], 18: [2.5, 16.726, 15.644], 20: [2.5, 18.726, 17.644],
  22: [2.5, 20.726, 19.644], 24: [3, 22.411, 21.112], 27: [3, 25.411, 24.112], 30: [3.5, 28.097, 26.581], 33: [3.5, 31.097, 29.581], 36: [4, 33.782, 32.050],
  39: [4, 36.782, 35.050], 42: [4.5, 39.467, 37.519], 45: [4.5, 42.467, 40.519],
};
test('basic profile formulas reproduce 30 printed minimum limits of internal threads (6AZ)', () => {
  for (const [d, [P, pitchMin, minorMin]] of Object.entries(PRINTED)) {
    const b = T.basic(Number(d), P);
    const ei = (300 + 20 * P) / 1000;
    eq(b.D2 + ei, pitchMin, `M${d} pitch`);
    eq(b.D1 + ei, minorMin, `M${d} minor`);
  }
});

test('every size and pitch of ISO 262 has complete data and sane relations', () => {
  let n = 0;
  for (const s of T.sizes) {
    for (const P of T.pitches(s)) {
      const r = T.limits(s.d, P, 'g', 'H');
      assert.ok(!r.error, `M${s.d}x${P} ${r.error}`);
      n++;
      assert.ok(r.external.major.max > r.external.major.min);
      assert.ok(r.external.pitch.max > r.external.pitch.min);
      assert.ok(r.external.major.max <= s.d);
      assert.ok(r.internal.pitch.max > r.internal.pitch.min && r.internal.minor.max > r.internal.minor.min);
      assert.ok(r.internal.pitch.max <= s.d);
      assert.ok(r.internal.pitch.min < s.d && r.external.pitch.max < s.d);
    }
  }
  assert.equal(n, 76);
});

test('unknown size and pitch are rejected', () => {
  assert.ok(T.limits(9, 1.25).error);
  assert.ok(T.limits(10, 1.4).error);
});

test('ISO 262 Table 1: sizes, coarse pitches, first/second choice', () => {
  const s = (d) => T.sizes.find((x) => x.d === d);
  assert.equal(s(8).coarse, 1.25); assert.deepEqual(s(8).fine, [1]);
  assert.equal(s(10).coarse, 1.5); assert.deepEqual(s(10).fine, [1.25, 1]);
  assert.equal(s(12).coarse, 1.75); assert.deepEqual(s(12).fine, [1.5, 1.25]);
  assert.equal(s(20).coarse, 2.5); assert.deepEqual(s(20).fine, [2, 1.5]);
  assert.equal(s(64).coarse, 6); assert.deepEqual(s(64).fine, [4]);
  assert.equal(s(72).coarse, null); assert.deepEqual(s(72).fine, [6, 4]);
  assert.equal(s(3).coarse, 0.5); assert.equal(s(5).coarse, 0.8); assert.equal(s(1).coarse, 0.25);
  assert.equal(s(7).choice, 2); assert.equal(s(6).choice, 1);
  assert.equal(T.sizes.length, 42);
});
