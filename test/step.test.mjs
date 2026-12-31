import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { stepSolid, exactVolume } from './helpers/step-writer.mjs';
import { readStep, trisFromResult, STEP_OPTIONS } from '../tools/assets/step.js';
import { measureMesh, checkClosed } from '../tools/assets/stl.js';

const require = createRequire(import.meta.url);
const occt = await require('../tools/vendor/occt-import-js/occt-import-js.js')();
const enc = (s) => new TextEncoder().encode(s);
const measure = (kind, dims, opts) => { const { tris, bodies } = readStep(occt, enc(stepSolid(kind, dims, opts))); return { m: measureMesh(tris, 1), c: checkClosed(tris), bodies }; };

test('box: volume, area and bounding box are exact', () => {
  const { m, c, bodies } = measure('box', [20, 30, 40]);
  assert.ok(Math.abs(m.volume - exactVolume.box([20, 30, 40])) < 1e-6);
  assert.ok(Math.abs(m.area - 2 * (20 * 30 + 20 * 40 + 30 * 40)) < 1e-6);
  assert.deepEqual(m.size.map((v) => Math.round(v * 1e6) / 1e6), [20, 30, 40]);
  assert.equal(bodies, 1); assert.equal(c.open, 0); assert.equal(c.nonManifold, 0);
});

test('cylinder and tube: within 0.05 % of the exact volume (the triangles are inscribed, so slightly low), watertight', () => {
  for (const [k, d] of [['cylinder', [10, 50]], ['cylinder', [100, 5]], ['tube', [12, 8, 40]]]) {
    const { m, c } = measure(k, d);
    const err = m.volume / exactVolume[k](d) - 1;
    assert.ok(err <= 1e-9 && err > -0.0005, `${k} ${d}: ${(err * 100).toFixed(4)} %`);
    assert.equal(c.open + c.nonManifold, 0, `${k} not watertight`);
  }
});

test('cylinder: surface area is within 0.05 % of 2 pi r (r + h)', () => {
  const { m } = measure('cylinder', [10, 50]);
  assert.ok(Math.abs(m.area / (2 * Math.PI * 10 * 60) - 1) < 0.0005);
});

test('units come from the file: a box written in inches is read in millimetres', () => {
  const { m } = measure('box', [1, 2, 3], { unit: 'in' });
  assert.ok(Math.abs(m.volume - 6 * 25.4 ** 3) < 1e-3);
  assert.deepEqual(m.size.map((v) => Math.round(v * 1e3) / 1e3), [25.4, 50.8, 76.2]);
});

test('a file that is not STEP, an empty STEP and a truncated STEP give a message, not a crash or a number', () => {
  assert.throws(() => readStep(occt, enc('solid cube\nendsolid')), /not a STEP file/);
  assert.throws(() => readStep(occt, enc('ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;')), /could not be read|no solid/);
  const cut = stepSolid('box', [1, 1, 1]).slice(0, 700);
  assert.throws(() => readStep(occt, enc(cut)), /could not be read|no solid/);
  assert.throws(() => trisFromResult({ success: true, meshes: [] }), /no solid geometry/);
});

test('the triangulation settings are the ones the accuracy above was measured with', () => {
  assert.deepEqual(STEP_OPTIONS, { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.0001, angularDeflection: 0.2 });
});

test('the vendored kernel is unmodified (SHA-256 of the npm package files), carries its licences and the page loads it only on demand', () => {
  const dir = new URL('../tools/vendor/occt-import-js/', import.meta.url);
  for (const line of fs.readFileSync(new URL('SHA256SUMS', dir), 'utf8').trim().split('\n')) {
    const [sum, name] = line.split(/\s+/);
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL(name, dir))).digest('hex'), sum, name);
  }
  for (const f of ['LICENSE-occt-import-js.txt', 'LICENSE-opencascade.txt', 'README.md']) assert.ok(fs.existsSync(new URL(f, dir)), f);
  assert.match(fs.readFileSync(new URL('LICENSE-occt-import-js.txt', dir), 'utf8'), /GNU LESSER GENERAL PUBLIC LICENSE/);
  const html = fs.readFileSync(new URL('../tools/stl-volume-calculator/index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('occt-import-js.js') && !html.includes('.wasm'), 'the kernel must not be referenced from the page itself');
  assert.match(html, /accept="\.stl,\.stp,\.step/);
  assert.match(html, /<h2>STEP files<\/h2>/);
  const page = fs.readFileSync(new URL('../tools/assets/stl-page.js', import.meta.url), 'utf8');
  assert.match(page, /await loadOcct\(\)/);
});
