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

test('every size and pitch of ISO 262: external 6g/6h always available; internal 6H/6G only where ISO 965-1:2013 prints a value', () => {
  let n = 0, noInternal = 0;
  for (const s of T.sizes) {
    for (const P of T.pitches(s)) {
      const r = T.limits(s.d, P, '6g', '6H');
      const h = T.limits(s.d, P, '6h', '6G');
      n++;
      for (const x of [r.external, h.external]) {
        assert.ok(!x.error, `M${s.d}x${P} external ${x.error}`);
        assert.ok(x.major.max > x.major.min && x.pitch.max > x.pitch.min && x.major.max <= s.d);
        assert.ok(x.pitch.max < s.d);
      }
      // the standard prints no grade-6 value of T_D1 and T_D2 for pitches 0.2 and 0.25 mm (Tables 2 and 4): internal 6H and 6G do not exist there
      if (P <= 0.25) { assert.ok(r.internal.error && h.internal.error, `M${s.d}x${P}`); noInternal++; continue; }
      for (const x of [r.internal, h.internal]) {
        assert.ok(!x.error, `M${s.d}x${P} internal ${x.error}`);
        assert.ok(x.pitch.max > x.pitch.min && x.minor.max > x.minor.min);
        assert.ok(x.pitch.max <= s.d && x.pitch.min < s.d);
      }
    }
  }
  assert.equal(n, 76);
  assert.equal(noInternal, 2, 'only M1x0.25 and M1.2x0.25 have no internal 6H/6G in ISO 965-1:2013 (clause 8.4 asks for 5H/6h, 4H/6h or finer up to M1.4)');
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


// ---------- other classes of ISO 965-1:2013, values by hand from Tables 1-5 ----------
// M10x1.5: basic d2 9.026, D1 8.376, range 5.6-11.2 mm for T_d2 / T_D2. Table 1 (P 1.5): G +32, e -67, f -45, g -32.
test('M10x1.5 other external classes: 6e, 4h, 5g6g, 9g8g', () => {
  const e = T.limits(10, 1.5, '6e', '6H').external; // es -67, T_d(6) 236, T_d2(6) 132
  eq(e.major.max, 10 - 0.067); eq(e.major.min, 10 - 0.067 - 0.236); eq(e.pitch.max, 9.026 - 0.067); eq(e.pitch.min, 9.026 - 0.067 - 0.132);
  const h4 = T.limits(10, 1.5, '4h', '6H').external; // es 0, T_d(4) 150, T_d2(4) 85
  eq(h4.major.max, 10); eq(h4.major.min, 9.85); eq(h4.pitch.max, 9.026); eq(h4.pitch.min, 9.026 - 0.085);
  const g56 = T.limits(10, 1.5, '5g6g', '6H').external; // pitch grade 5 (106), crest grade 6 (236), es -32
  eq(g56.pitch.max, 9.026 - 0.032); eq(g56.pitch.min, 9.026 - 0.032 - 0.106); eq(g56.major.max, 9.968); eq(g56.major.min, 9.968 - 0.236);
  const g98 = T.limits(10, 1.5, '9g8g', '6H').external; // T_d2(9) 265, T_d(8) 375
  eq(g98.pitch.min, 9.026 - 0.032 - 0.265); eq(g98.major.min, 9.968 - 0.375);
  assert.equal(g98.pitchGrade, 9); assert.equal(g98.crestGrade, 8);
});

test('M10x1.5 other internal classes: 5H, 7H, 6G, 5H6H, 4H', () => {
  const h5 = T.limits(10, 1.5, '6g', '5H').internal; // T_D2(5) 140, T_D1(5) 236
  eq(h5.pitch.min, 9.026); eq(h5.pitch.max, 9.026 + 0.140); eq(h5.minor.min, 8.376); eq(h5.minor.max, 8.376 + 0.236);
  const h7 = T.limits(10, 1.5, '6g', '7H').internal; // 224, 375
  eq(h7.pitch.max, 9.026 + 0.224); eq(h7.minor.max, 8.376 + 0.375);
  const g6 = T.limits(10, 1.5, '6g', '6G').internal; // EI +32, T_D2(6) 180, T_D1(6) 300
  eq(g6.pitch.min, 9.058); eq(g6.pitch.max, 9.058 + 0.180); eq(g6.minor.min, 8.408); eq(g6.minor.max, 8.408 + 0.300);
  const mixed = T.limits(10, 1.5, '6g', '5H6H').internal; // pitch grade 5 (140), minor grade 6 (300)
  eq(mixed.pitch.max, 9.026 + 0.140); eq(mixed.minor.max, 8.376 + 0.300);
  const h4 = T.limits(10, 1.5, '6g', '4H').internal; // T_D2(4) 112 (Table 4, 5.6-11.2 mm, P 1.5), T_D1(4) 190
  eq(h4.pitch.max, 9.026 + 0.112); eq(h4.minor.max, 8.376 + 0.190);
});

test('the old two-letter calls (g/h, H/G) still mean grade 6', () => {
  const a = T.limits(10, 1.5, 'g', 'H'), b = T.limits(10, 1.5, '6g', '6H');
  assert.deepEqual(a.external, b.external); assert.deepEqual(a.internal, b.internal);
});

test('positions e and f exist only for the pitches printed in Table 1', () => {
  assert.ok(T.limits(3, 0.5, '6e', '6H').external.pitch, 'e exists from P 0.5');
  assert.match(T.limits(2, 0.4, '6e', '6H').external.error, /position e is not defined for pitch 0.4/);
  assert.match(T.limits(1.4, 0.3, '6f', '6H').external.error, /position f is not defined for pitch 0.3/);
  assert.ok(T.limits(2, 0.4, '6f', '6H').external.pitch, 'f exists from P 0.35');
  eq(T.limits(2, 0.4, '6g', '6H').external.es / 1000, -0.019, 'g at P 0.4 is -19');
});

test('dashes of the standard are reported, not filled in: M1x0.25', () => {
  const r = T.limits(1, 0.25, '6g', '6H');
  eq(r.external.major.max, 0.982); eq(r.external.major.min, 0.982 - 0.067); eq(r.external.pitch.max, 0.838 - 0.018); eq(r.external.pitch.min, 0.838 - 0.018 - 0.053);
  assert.match(r.internal.error, /gives no minor diameter tolerance T_D1 of grade 6 for pitch 0.25/);
  const h5 = T.limits(1, 0.25, '6g', '5H').internal; // T_D2(5) 56, T_D1(5) 56
  eq(h5.pitch.min, 0.838); eq(h5.pitch.max, 0.838 + 0.056); eq(h5.minor.min, 0.729); eq(h5.minor.max, 0.729 + 0.056);
  assert.ok(!T.limits(10, 1.5, '8g8g', '6H').external.error, '8g8g is defined at P 1.5');
  assert.match(T.limits(1, 0.25, '7g6g', '6H').external.error, /pitch diameter tolerance T_d2 of grade 7 for pitch 0.25/);
});

test('class names are checked: a single grade 5 or 7 external needs its crest grade written out', () => {
  assert.match(T.limits(10, 1.5, '5g', '6H').external.error, /crest \(major\) diameter has grades 4, 6 and 8 only/);
  assert.match(T.limits(10, 1.5, '6x', '6H').external.error, /not an external tolerance class/);
  assert.match(T.limits(10, 1.5, '6g', '3H').internal.error, /not an internal tolerance class/);
  assert.ok(T.limits(10, 1.5, '3h4h', '6H').external.pitch);
});

test('length groups (Table 6): M10x1.5 S to 5, N 5-15, L over 15; M1x0.25 S to 0.6; M64x6 S to 32', () => {
  const g = T.lengthGroups(10, 1.5);
  assert.equal(g.S.max, 5); assert.equal(g.N.min, 5); assert.equal(g.N.max, 15); assert.equal(g.L.min, 15);
  assert.equal(T.groupOf(10, 1.5, 4), 'S'); assert.equal(T.groupOf(10, 1.5, 5), 'S'); assert.equal(T.groupOf(10, 1.5, 10), 'N'); assert.equal(T.groupOf(10, 1.5, 15), 'N'); assert.equal(T.groupOf(10, 1.5, 16), 'L');
  assert.equal(T.lengthGroups(1, 0.25).S.max, 0.6); assert.equal(T.lengthGroups(1, 0.25).N.max, 1.7);
  assert.equal(T.lengthGroups(64, 6).S.max, 32); assert.equal(T.lengthGroups(8, 1.25).N.max, 12);
  assert.equal(T.groupOf(10, 1.5, 0), null);
});

test('recommended classes (Tables 7 and 8)', () => {
  const ext = (q, g) => T.recommended('external', q, g).map((x) => `${x.cls}:${x.rank}`);
  const int = (q, g) => T.recommended('internal', q, g).map((x) => `${x.cls}:${x.rank}`);
  assert.deepEqual(ext('medium', 'N'), ['6e:1', '6f:1', '6g:1', '6h:2']);
  assert.deepEqual(int('medium', 'N'), ['6H:1', '6G:1']);
  assert.deepEqual(int('fine', 'N'), ['5H:2']);
  assert.deepEqual(int('coarse', 'S'), []);
  assert.deepEqual(ext('fine', 'N'), ['4h:1', '4g:3']);
  assert.deepEqual(int('medium', 'L'), ['7H:1', '7G:3']);
  assert.deepEqual(T.listedClasses('internal'), ['4H', '5G', '5H', '6G', '6H', '7G', '7H', '8G', '8H']);
  assert.equal(T.listedClasses('external').length, 18);
  assert.ok(T.listedClasses('external').includes('5g6g') && T.listedClasses('external').includes('9g8g'));
  // every recommended class can be parsed
  for (const k of ['internal', 'external']) for (const c of T.listedClasses(k)) assert.ok(!(k === 'internal' ? T.parseInternal(c) : T.parseExternal(c)).error, c);
});

// ---------- guards on the data file: the rules printed in the standard itself ----------
test('data file: no positions a-d, version 2, ISO 965-1:2013', () => {
  assert.equal(data.meta.version, 2); assert.match(data.meta.standard, /ISO 965-1:2013/);
  for (const r of Object.values(data.fd)) assert.deepEqual(Object.keys(r).sort(), ['G', 'e', 'f', 'g']);
});

const R40 = new Set([100, 106, 112, 118, 125, 132, 140, 150, 160, 170, 180, 190, 200, 212, 224, 236, 250, 265, 280, 300, 315, 335, 355, 375, 400, 425, 450, 475, 500, 530, 560, 600, 630, 670, 710, 750, 800, 850, 900, 950, 1000, 1060, 1120, 1180, 1250, 1320, 1400, 1500, 1600]);
function allRows() {
  const out = [];
  for (const [P, r] of Object.entries(data.TD1)) out.push({ t: 'TD1', P, r });
  for (const [P, r] of Object.entries(data.Td)) out.push({ t: 'Td', P, r });
  for (const k of ['TD2', 'Td2']) for (const b of data[k]) for (const [P, r] of Object.entries(b.by_P)) out.push({ t: k, P, r, from: b.from, to: b.to });
  return out;
}
test('data file: values of 100 um and above are R40 numbers, increase with the grade, dashes only at the top grades', () => {
  for (const { t, P, r, from } of allRows()) {
    const v = Object.keys(r).sort().map((g) => r[g]);
    let dashed = false, prev = 0;
    for (const x of v) {
      if (x === null) { dashed = true; continue; }
      assert.ok(!dashed, `${t} P${P} ${from ?? ''}: value after a dash`);
      assert.ok(x > prev, `${t} P${P} ${from ?? ''}: not increasing ${v}`); prev = x;
      if (x >= 100) assert.ok(R40.has(x), `${t} P${P}: ${x} is not an R40 number`);
    }
  }
});
test('data file: grade factors of Tables 10 to 13 hold within the R40 rounding (7.5 %)', () => {
  const near = (a, b) => Math.abs(a / b - 1) <= 0.075;
  for (const { t, P, r, from, to } of allRows()) {
    if (t === 'TD1') for (const [g, f] of Object.entries({ 4: 0.63, 5: 0.8, 7: 1.25, 8: 1.6 })) if (r[g] !== null && r['6'] !== null) assert.ok(near(r[g], f * r['6']), `TD1 P${P} g${g}`);
    if (t === 'Td') for (const [g, f] of Object.entries({ 4: 0.63, 8: 1.6 })) if (r[g] !== null) assert.ok(near(r[g], f * r['6']), `Td P${P} g${g}`);
    if (t === 'Td2') for (const [g, f] of Object.entries({ 3: 0.5, 4: 0.63, 5: 0.8, 7: 1.25, 8: 1.6, 9: 2 })) if (r[g] !== null) assert.ok(near(r[g], f * r['6']), `Td2 ${from}-${to} P${P} g${g}`);
    if (t === 'TD2') {
      const d2 = data.Td2.find((b) => b.from === from).by_P[P];
      for (const [g, f] of Object.entries({ 4: 0.85, 5: 1.06, 6: 1.32, 7: 1.7, 8: 2.12 })) if (r[g] !== null && d2 && d2['6'] !== null) assert.ok(near(r[g], f * d2['6']), `TD2 ${from}-${to} P${P} g${g}`);
    }
  }
});
test('data file: the standard\'s own formulas for T_d2(6), fundamental deviations g/e/f/G agree within rounding', () => {
  for (const b of data.Td2) {
    const dm = Math.sqrt(b.from * b.to);
    for (const [P, r] of Object.entries(b.by_P)) assert.ok(Math.abs(r['6'] / (90 * Number(P) ** 0.4 * dm ** 0.1) - 1) <= 0.06, `Td2(6) ${b.from}-${b.to} P${P}`);
  }
  for (const [P, r] of Object.entries(data.fd)) {
    const p = Number(P);
    for (const [pos, f] of Object.entries({ G: 15 + 11 * p, g: -(15 + 11 * p), f: -(30 + 11 * p) })) if (r[pos] !== null) assert.ok(Math.abs(r[pos] - f) <= Math.max(2, Math.abs(f) * 0.045), `${pos} P${P}`);
  }
});

// ISO 68-1:1998 Table 1: basic profile elements by pitch, mm. Columns: P, H, 5/8 H, 3/8 H, H/4, H/8.
// Entered from the printed table (33 pitches, 0.075 to 8 mm).
const ISO68_TABLE_1 = [
  [0.075, 0.064952, 0.040595, 0.024357, 0.016238, 0.008119],
  [0.08, 0.069282, 0.043301, 0.025981, 0.017321, 0.008660],
  [0.09, 0.077942, 0.048714, 0.029228, 0.019486, 0.009743],
  [0.1, 0.086603, 0.054127, 0.032476, 0.021651, 0.010825],
  [0.125, 0.108253, 0.067658, 0.040595, 0.027063, 0.013532],
  [0.15, 0.129904, 0.081190, 0.048714, 0.032476, 0.016238],
  [0.175, 0.151554, 0.094722, 0.056833, 0.037889, 0.018944],
  [0.2, 0.173205, 0.108253, 0.064952, 0.043301, 0.021651],
  [0.225, 0.194856, 0.121785, 0.073071, 0.048714, 0.024357],
  [0.25, 0.216506, 0.135316, 0.081190, 0.054127, 0.027063],
  [0.3, 0.259808, 0.162380, 0.097428, 0.064952, 0.032476],
  [0.35, 0.303109, 0.189443, 0.113666, 0.075777, 0.037889],
  [0.4, 0.346410, 0.216506, 0.129904, 0.086603, 0.043301],
  [0.45, 0.389711, 0.243570, 0.146142, 0.097428, 0.048714],
  [0.5, 0.433013, 0.270633, 0.162380, 0.108253, 0.054127],
  [0.6, 0.519615, 0.324760, 0.194856, 0.129904, 0.064952],
  [0.7, 0.606218, 0.378886, 0.227332, 0.151554, 0.075777],
  [0.75, 0.649519, 0.405949, 0.243570, 0.162380, 0.081190],
  [0.8, 0.692820, 0.433013, 0.259808, 0.173205, 0.086603],
  [1, 0.866025, 0.541266, 0.324760, 0.216506, 0.108253],
  [1.25, 1.082532, 0.676582, 0.405949, 0.270633, 0.135316],
  [1.5, 1.299038, 0.811899, 0.487139, 0.324760, 0.162380],
  [1.75, 1.515544, 0.947215, 0.568329, 0.378886, 0.189443],
  [2, 1.732051, 1.082532, 0.649519, 0.433013, 0.216506],
  [2.5, 2.165063, 1.353165, 0.811899, 0.541266, 0.270633],
  [3, 2.598076, 1.623798, 0.974279, 0.649519, 0.324760],
  [3.5, 3.031089, 1.894431, 1.136658, 0.757772, 0.378886],
  [4, 3.464102, 2.165063, 1.299038, 0.866025, 0.433013],
  [4.5, 3.897114, 2.435696, 1.461418, 0.974279, 0.487139],
  [5, 4.330127, 2.706329, 1.623798, 1.082532, 0.541266],
  [5.5, 4.763140, 2.976962, 1.786177, 1.190785, 0.595392],
  [6, 5.196152, 3.247595, 1.948557, 1.299038, 0.649519],
  [8, 6.928203, 4.330127, 2.598076, 1.732051, 0.866025],
];

test('ISO 68-1 Table 1 equals formulas (1) to (5) and the engine uses the same factors', () => {
  assert.equal(ISO68_TABLE_1.length, 33);
  const H = Math.sqrt(3) / 2;
  const f6 = (x) => Math.round(x * 1e6) / 1e6;
  for (const [P, h, h58, h38, h4, h8] of ISO68_TABLE_1) {
    const m = `P ${P}`;
    // the table is the formulas rounded to 6 decimals
    assert.ok(Math.abs(h - f6(H * P)) < 1.01e-6, `${m} H`);
    assert.ok(Math.abs(h58 - f6(5 / 8 * H * P)) < 1.01e-6, `${m} 5/8H`);
    assert.ok(Math.abs(h38 - f6(3 / 8 * H * P)) < 1.01e-6, `${m} 3/8H`);
    assert.ok(Math.abs(h4 - f6(H / 4 * P)) < 1.01e-6, `${m} H/4`);
    assert.ok(Math.abs(h8 - f6(H / 8 * P)) < 1.01e-6, `${m} H/8`);
    // the engine: d - D2 = 2 * 3/8 H (Figure 1), d - D1 = 2 * 5/8 H, H1 = 5/8 H; constants carry 6 digits
    const b = T.basic(10, P);
    assert.ok(Math.abs((10 - b.D2) - 2 * h38) < 0.0006, `${m} D2`);
    assert.ok(Math.abs((10 - b.D1) - 2 * h58) < 0.0006, `${m} D1`);
    assert.ok(Math.abs(b.H - h) < 0.0006, `${m} H engine`);
    assert.ok(Math.abs(b.H1 - h58) < 0.0006, `${m} H1 engine`);
  }
});
