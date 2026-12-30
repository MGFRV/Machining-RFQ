import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, parseProfile } from '../tools/assets/roughness.js';
import { renderRoughness } from '../tools/assets/roughness-render.js';

const rel = (a, b) => Math.abs(a - b) / Math.abs(b);
const sine = (A, lam, periods, N, offset = 0) => { const L = []; for (let i = 0; i < N; i++) { const x = (periods * lam * i) / (N - 1); L.push(`${x} ${A * Math.sin((2 * Math.PI * x) / lam) + offset}`); } return L.join('\n'); };
const wave = (vals, h = 1) => vals.map((q, i) => `${i * h} ${q}`).join('\n');

test('sine wave: closed forms of ISO 4287 (Ra = 2A/pi, Rq = A/sqrt2, Rz = 2A, Rsk = 0, Rku = 1.5, RSm = wavelength, Rdq = 2 pi A / (lambda sqrt2))', () => {
  const A = 1.5, lam = 0.08, r = analyze({ data: sine(A, lam, 8, 801, 0.3) });
  assert.ok(rel(r.Ra, 2 * A / Math.PI) < 1e-3, `Ra ${r.Ra}`);
  assert.ok(rel(r.Rq, A / Math.SQRT2) < 1e-3);
  assert.ok(rel(r.Rz, 2 * A) < 1e-9);
  assert.ok(Math.abs(r.Rsk) < 1e-6);
  assert.ok(rel(r.Rku, 1.5) < 1e-4);
  assert.ok(rel(r.RSm, lam) < 1e-3, `RSm ${r.RSm}`);
  assert.ok(rel(r.Rdq, 2 * Math.PI * A / (lam * Math.SQRT2)) < 0.01, `Rdq ${r.Rdq}`);
  assert.ok(rel(r.Rt, 2 * A) < 1e-9);
});

test('triangle wave: Ra = A/2, Rq = A/sqrt3, Rku = 1.8, Rsk = 0 (exact on straight lines)', () => {
  const r = analyze({ data: wave(Array.from({ length: 17 }, (_, k) => (k % 2 ? 1 : -1) * 2)) });
  assert.ok(rel(r.Ra, 1) < 1e-12 && rel(r.Rq, 2 / Math.sqrt(3)) < 1e-12 && rel(r.Rku, 1.8) < 1e-12 && Math.abs(r.Rsk) < 1e-12);
  assert.equal(r.Rz, 4);
});

test('square-like wave (steep ramps): Ra and Rq close to A, Rku close to 1', () => {
  const pts = []; for (let k = 0; k < 20; k++) { const x0 = k * 10; pts.push(`${x0} ${k % 2 ? 1 : -1}`, `${x0 + 9.99} ${k % 2 ? 1 : -1}`); }
  const r = analyze({ data: pts.join('\n') });
  assert.ok(rel(r.Ra, 1) < 0.01 && rel(r.Rq, 1) < 0.01 && rel(r.Rku, 1) < 0.02);
});

test('skewness: a profile of isolated peaks is positive, the mirror image negative with Rp and Rv swapped', () => {
  const v = [0, 0, 0, 0.1, 3, 0.1, 0, 0, 0, 0, 0, 0.2, 2.5, 0.2, 0, 0, 0, 0, 0, 0];
  const a = analyze({ data: wave(v), mean: 'subtract' }), b = analyze({ data: wave(v.map((q) => -q)), mean: 'subtract' });
  assert.ok(a.Rsk > 1 && b.Rsk < -1);
  assert.ok(rel(a.Rsk, -b.Rsk) < 1e-12);
  assert.ok(rel(a.Rp, b.Rv) < 1e-12 && rel(a.Rv, b.Rp) < 1e-12);
  assert.ok(rel(a.Rku, b.Rku) < 1e-12);
});

test('scaling by k scales Ra, Rq, Rz, Rp, Rv by k and keeps Rsk and Rku; an offset changes nothing when the mean is subtracted', () => {
  const v = [0.2, 0.9, -0.4, 1.1, -0.7, 0.3, -1.2, 0.8, 0.1, -0.5, 0.6, -0.9, 1.4, -0.2, 0.0, 0.7];
  const base = analyze({ data: wave(v) });
  const scaled = analyze({ data: wave(v.map((q) => 3.5 * q)) });
  for (const k of ['Ra', 'Rq', 'Rz', 'Rp', 'Rv', 'Rt']) assert.ok(rel(scaled[k], 3.5 * base[k]) < 1e-12, k);
  for (const k of ['Rsk', 'Rku']) assert.ok(rel(scaled[k], base[k]) < 1e-12, k);
  const shifted = analyze({ data: wave(v.map((q) => q + 42)) });
  for (const k of ['Ra', 'Rq', 'Rz', 'Rsk', 'Rku']) assert.ok(rel(shifted[k], base[k]) < 1e-9, k);
  assert.ok(base.Rz >= base.Ra);
  const asis = analyze({ data: wave(v.map((q) => q + 5)), mean: 'asis' });
  assert.ok(asis.Ra > 4.9, 'with the mean kept, the offset counts');
});

test('sampling lengths: the mean of the sections; Rt over the whole length', () => {
  const A = 1, r5 = analyze({ data: sine(A, 10, 10, 1001), n: '5' });
  assert.equal(r5.sections.length, 5);
  assert.ok(rel(r5.Ra, 2 * A / Math.PI) < 1e-3);
  assert.ok(rel(r5.Rz, 2 * A) < 1e-3);
  // two very different halves: the mean of the two Ra
  const flat = Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.1 : -0.1)), rough = Array.from({ length: 20 }, (_, i) => (i % 2 ? 1 : -1));
  const mix = analyze({ data: wave(flat.concat(rough)), n: '2' });
  assert.equal(mix.sections.length, 2);
  assert.ok(rel(mix.Ra, (mix.sections[0].Ra + mix.sections[1].Ra) / 2) < 1e-12);
  assert.ok(mix.Rt >= mix.Rz);
});

test('Rmr(c): material ratio of a sine at the level of its mean is one half', () => {
  const r = analyze({ data: sine(1, 10, 8, 801), cut: '1' });
  assert.ok(Math.abs(r.Rmr - 0.5) < 2e-3, `Rmr ${r.Rmr}`);
  assert.ok(Math.abs(analyze({ data: sine(1, 10, 8, 801), cut: '0' }).Rmr) < 1e-3);
  assert.ok(analyze({ data: sine(1, 10, 8, 801), cut: '2' }).Rmr > 0.99);
});

test('input forms: one column with a spacing, x and z, rows of numbers, decimal comma; and the errors', () => {
  const col = '0 1 0 -1 0 1 0 -1 0 1 0 -1'.split(' ').join('\n');
  assert.ok(analyze({ data: col, dx: '0.5' }).Ra > 0);
  assert.match(analyze({ data: col }).error, /spacing/);
  const comma = analyze({ data: '0,0 1,0\n1,0 -1,0\n2,0 1,0\n3,0 -1,0\n4,0 1,0\n5,0 -1,0\n6,0 1,0\n7,0 -1,0' });
  assert.ok(Math.abs(comma.Ra - 0.5) < 1e-12, 'alternating +-1 with a decimal comma is a triangle wave: Ra = 0.5');
  assert.equal(parseProfile('1 2 3 4 5 6 7 8 9').points.length, 9);
  assert.equal(parseProfile('1,5;2,5;3,5;4,5;5,5;6,5;7,5;8,5').points.length, 8);
  assert.match(parseProfile('1 2 3').error, /at least 8/);
  assert.match(parseProfile('1\n2 3\n4\n5\n6\n7\n8\n9').error, /same shape/);
  assert.match(parseProfile('a b c d e f g h').error, /Not a number/);
  assert.match(analyze({ data: '0 1\n0 2\n1 1\n2 2\n3 1\n4 2\n5 1\n6 2' }).error, /increase/);
  assert.match(analyze({ data: sine(1, 10, 8, 100), cut: '-2' }).error, /level c/);
});

test('rendering', () => {
  const html = renderRoughness(analyze({ data: sine(1, 10, 8, 801), n: '2', cut: '1' }));
  assert.match(html, /Ra/); assert.match(html, /Rmr\(1\)/); assert.match(html, /2 sampling lengths/);
  assert.match(renderRoughness({ error: 'x <b>' }), /x &lt;b&gt;/);
});
