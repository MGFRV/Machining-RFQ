import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSTL, measureMesh, checkClosed, CLOSED_CHECK_LIMIT, renderStl, weightOf, boxMesh, toBinarySTL, TO_MM } from '../tools/assets/stl.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

test('box 40 x 25 x 10: volume, area, bounding box, centroid by hand', () => {
  const m = measureMesh(boxMesh(40, 25, 10));
  near(m.volume, 10000);                       // 40*25*10 mm3 = 10 cm3
  near(m.area, 2 * (40 * 25 + 40 * 10 + 25 * 10)); // 3300 mm2
  assert.deepEqual(m.size, [40, 25, 10]);
  assert.deepEqual(m.centroid.map((v) => +v.toFixed(9)), [20, 12.5, 5]);
  assert.equal(m.triangles, 12);
  assert.equal(m.inverted, false);
});

test('volume does not depend on where the model sits', () => {
  const a = measureMesh(boxMesh(7, 3, 2)).volume;
  const b = measureMesh(boxMesh(7, 3, 2, 1000, -250, 37.5)).volume;
  near(a, 42); near(b, 42, 1e-6);
  const c = measureMesh(boxMesh(7, 3, 2, 1000, -250, 37.5)).centroid;
  near(c[0], 1003.5, 1e-9); near(c[1], -248.5, 1e-9); near(c[2], 38.5, 1e-9);
});

test('regular octahedron with vertices at +-a: volume 4/3 a^3', () => {
  const a = 3;
  const V = { px: [a, 0, 0], nx: [-a, 0, 0], py: [0, a, 0], ny: [0, -a, 0], pz: [0, 0, a], nz: [0, 0, -a] };
  const f = [['px', 'py', 'pz'], ['py', 'nx', 'pz'], ['nx', 'ny', 'pz'], ['ny', 'px', 'pz'], ['py', 'px', 'nz'], ['nx', 'py', 'nz'], ['ny', 'nx', 'nz'], ['px', 'ny', 'nz']];
  const tris = Float64Array.from(f.flatMap((t) => t.flatMap((k) => V[k])));
  near(measureMesh(tris).volume, (4 / 3) * a ** 3);
  assert.equal(checkClosed(tris).open, 0);
});

test('binary STL round trip and format detection', () => {
  const bin = toBinarySTL(boxMesh(10, 10, 10));
  assert.equal(bin.length, 84 + 50 * 12);
  const p = parseSTL(bin);
  assert.equal(p.format, 'binary'); assert.equal(p.count, 12);
  near(measureMesh(p.tris).volume, 1000);
});

test('a binary file whose header starts with "solid" is still read as binary', () => {
  const bin = toBinarySTL(boxMesh(2, 2, 2), 'solid exported by something');
  const p = parseSTL(bin);
  assert.equal(p.format, 'binary');
  near(measureMesh(p.tris).volume, 8);
});

test('ASCII STL', () => {
  const txt = `solid tet
facet normal 0 0 0
 outer loop
  vertex 0 0 0
  vertex 0 1 0
  vertex 1 0 0
 endloop
endfacet
facet normal 0 0 0
 outer loop
  vertex 0 0 0
  vertex 1 0 0
  vertex 0 0 1
 endloop
endfacet
facet normal 0 0 0
 outer loop
  vertex 0 0 0
  vertex 0 0 1
  vertex 0 1 0
 endloop
endfacet
facet normal 0 0 0
 outer loop
  vertex 1 0 0
  vertex 0 1 0
  vertex 0 0 1
 endloop
endfacet
endsolid tet`;
  const p = parseSTL(new TextEncoder().encode(txt));
  assert.equal(p.format, 'ascii'); assert.equal(p.count, 4);
  const m = measureMesh(p.tris);
  near(m.volume, 1 / 6);                       // corner tetrahedron with unit legs
  assert.equal(checkClosed(p.tris).open, 0);
});

test('units: inches and centimetres scale the volume by the cube of the factor', () => {
  const t = boxMesh(1, 1, 1);
  near(measureMesh(t, TO_MM.in).volume, 25.4 ** 3, 1e-9);
  near(measureMesh(t, TO_MM.cm).volume, 1000, 1e-9);
});

test('inverted winding gives the same positive volume and is flagged', () => {
  const t = boxMesh(5, 5, 5);
  const flipped = Float64Array.from(t);
  for (let i = 0; i < flipped.length / 9; i++) for (let k = 0; k < 3; k++) { const o = i * 9; [flipped[o + 3 + k], flipped[o + 6 + k]] = [flipped[o + 6 + k], flipped[o + 3 + k]]; }
  const m = measureMesh(flipped);
  near(m.volume, 125); assert.equal(m.inverted, true);
  assert.equal(checkClosed(flipped).open, 0); // still consistently wound
});

test('open mesh: removing one triangle leaves its 3 edges unmatched', () => {
  const t = boxMesh(5, 5, 5).slice(0, 11 * 9);
  const c = checkClosed(t);
  assert.equal(c.open, 3); // each of the 3 neighbouring edges has lost its reverse partner
  assert.equal(c.nonManifold, 0);
});

test('weight: 10 cm3 of steel 7.85 g/cm3 is 78.5 g', () => {
  const w = weightOf(10000, 7.85);
  near(w.g, 78.5); near(w.kg, 0.0785); near(w.lb, 0.0785 * 2.20462262185);
});

test('garbage input is refused', () => {
  assert.throws(() => parseSTL(new TextEncoder().encode('hello world, this is not an stl file')), /not a binary or ASCII STL/);
  assert.throws(() => parseSTL(new Uint8Array(4)), /too small/);
});

test('watertight check is skipped above the triangle limit and the page says so', () => {
  const big = new Float64Array((CLOSED_CHECK_LIMIT + 1) * 9);
  const c = checkClosed(big);
  assert.equal(c.skipped, true);
  assert.equal(checkClosed(boxMesh(5, 5, 5)).skipped, false);
  const m = measureMesh(boxMesh(10, 10, 10));
  const html = renderStl({ ...m, triangles: 12, closed: { open: 0, nonManifold: 0, skipped: true } }, 7.85, 'Steel');
  assert.match(html, /too many triangles for the watertight check/);
  assert.doesNotMatch(renderStl({ ...m, triangles: 12, closed: { open: 0, nonManifold: 0, skipped: false } }, 7.85, 'Steel'), /watertight check/);
});
