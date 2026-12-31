/*
 * STL engine: volume, surface area, bounding box and centre of mass of a triangle mesh, and the weight in a chosen material.
 * Pure functions, no DOM, so the same code runs in the browser (the file never leaves the visitor's computer), in the
 * build script and in the tests.
 *
 * Method: the volume of a closed mesh is the sum of signed volumes of the tetrahedra (origin, v0, v1, v2) over all
 * triangles, v0 . (v1 x v2) / 6 (divergence theorem). The result does not depend on where the model sits relative to
 * the origin. Triangle normals stored in the file are ignored; only the vertex winding counts.
 * An open mesh (holes, missing faces) has no defined volume: the tool reports the open edges instead of hiding them.
 */

export const TO_MM = { mm: 1, cm: 10, m: 1000, in: 25.4 };

const MAX_TRIANGLES = 20_000_000;

/** @returns {{tris: Float64Array, count: number, format: 'binary'|'ascii'}} tris holds 9 numbers per triangle (x,y,z of 3 vertices) in file units */
export function parseSTL(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 15) throw new Error('The file is too small to be an STL.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // A binary STL is exactly 84 + 50 * n bytes. Some binary files start with the word "solid", so check the size first.
  if (bytes.length >= 84) {
    const n = view.getUint32(80, true);
    if (n > 0 && 84 + 50 * n === bytes.length) {
      if (n > MAX_TRIANGLES) throw new Error('The model has too many triangles for the browser.');
      const tris = new Float64Array(n * 9);
      for (let i = 0; i < n; i++) {
        const o = 84 + i * 50 + 12; // skip the stored normal
        for (let k = 0; k < 9; k++) tris[i * 9 + k] = view.getFloat32(o + k * 4, true);
      }
      return { tris, count: n, format: 'binary' };
    }
  }
  const text = new TextDecoder('utf-8').decode(bytes);
  if (!/^\s*solid/i.test(text) || !/facet/i.test(text)) throw new Error('This is not a binary or ASCII STL file.');
  const nums = [];
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/gi;
  let m;
  while ((m = re.exec(text))) nums.push(Number(m[1]), Number(m[2]), Number(m[3]));
  if (nums.length === 0 || nums.length % 9 !== 0) throw new Error('The ASCII STL is damaged: the vertex count is not a multiple of three.');
  if (nums.some((v) => !Number.isFinite(v))) throw new Error('The STL contains a value that is not a number.');
  return { tris: Float64Array.from(nums), count: nums.length / 9, format: 'ascii' };
}

/**
 * @param {Float64Array} tris 9 numbers per triangle
 * @param {number} scale file units to millimetres
 */
export function measureMesh(tris, scale = 1) {
  const n = tris.length / 9;
  let vol6 = 0, area2 = 0;
  let cx = 0, cy = 0, cz = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const o = i * 9;
    const ax = tris[o] * scale, ay = tris[o + 1] * scale, az = tris[o + 2] * scale;
    const bx = tris[o + 3] * scale, by = tris[o + 4] * scale, bz = tris[o + 5] * scale;
    const qx = tris[o + 6] * scale, qy = tris[o + 7] * scale, qz = tris[o + 8] * scale;
    const t = ax * (by * qz - bz * qy) - ay * (bx * qz - bz * qx) + az * (bx * qy - by * qx); // v0 . (v1 x v2)
    vol6 += t;
    cx += t * (ax + bx + qx); cy += t * (ay + by + qy); cz += t * (az + bz + qz);
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = qx - ax, vy = qy - ay, vz = qz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    area2 += Math.sqrt(nx * nx + ny * ny + nz * nz);
    for (const [x, y, z] of [[ax, ay, az], [bx, by, bz], [qx, qy, qz]]) {
      if (x < min[0]) min[0] = x; if (x > max[0]) max[0] = x;
      if (y < min[1]) min[1] = y; if (y > max[1]) max[1] = y;
      if (z < min[2]) min[2] = z; if (z > max[2]) max[2] = z;
    }
  }
  const signedVolume = vol6 / 6;
  const centroid = vol6 !== 0 ? [cx / (24 * signedVolume), cy / (24 * signedVolume), cz / (24 * signedVolume)] : null;
  return {
    triangles: n,
    volume: Math.abs(signedVolume), // mm3
    inverted: signedVolume < 0,    // negative volume means the winding points inwards
    area: area2 / 2,               // mm2
    min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    centroid, // a ratio of two sums that flip sign together, so inverted winding does not move it
  };
}

/**
 * Edge check. In a closed, consistently wound mesh every directed edge a->b is matched by exactly one b->a.
 * Vertices are matched by their exact stored coordinates (CAD exporters write shared vertices identically).
 * @returns {{open: number, nonManifold: number, skipped: boolean}}
 */
export const CLOSED_CHECK_LIMIT = 400_000; // triangles; the check keeps a table of every edge (about 3 s and 200 MB at this size, and a crash near 1.5 million on a small device)
export function checkClosed(tris, limit = CLOSED_CHECK_LIMIT) {
  const n = tris.length / 9;
  if (n > limit) return { open: 0, nonManifold: 0, skipped: true };
  const ids = new Map();
  const id = (x, y, z) => {
    const k = `${x},${y},${z}`;
    let v = ids.get(k);
    if (v === undefined) { v = ids.size; ids.set(k, v); }
    return v;
  };
  const count = new Map();
  const bump = (a, b) => { const k = a * 4294967296 + b; count.set(k, (count.get(k) || 0) + 1); };
  for (let i = 0; i < n; i++) {
    const o = i * 9;
    const a = id(tris[o], tris[o + 1], tris[o + 2]), b = id(tris[o + 3], tris[o + 4], tris[o + 5]), c = id(tris[o + 6], tris[o + 7], tris[o + 8]);
    if (a === b || b === c || a === c) continue; // degenerate triangle: no area, no edges
    bump(a, b); bump(b, c); bump(c, a);
  }
  let open = 0, nonManifold = 0;
  for (const [k, c] of count) {
    const a = Math.floor(k / 4294967296), b = k % 4294967296;
    const rev = count.get(b * 4294967296 + a) || 0;
    if (c !== 1 || rev !== 1) {
      if (c > 1 || rev > 1) nonManifold++;
      else open++;
    }
  }
  return { open, nonManifold, skipped: false };
}

/** density in g/cm3, volume in mm3 -> grams, kilograms, pounds */
export function weightOf(volumeMm3, density) {
  const g = (volumeMm3 / 1000) * density;
  return { g, kg: g / 1000, lb: (g / 1000) * 2.20462262185 };
}

/** Axis-aligned box as 12 triangles, outward winding. Used for the downloadable sample and for tests. */
export function boxMesh(x, y, z, ox = 0, oy = 0, oz = 0) {
  const P = (i, j, k) => [ox + (i ? x : 0), oy + (j ? y : 0), oz + (k ? z : 0)];
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
  const faces = [
    quad(P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)), // bottom, normal -z
    quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)), // top, +z
    quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)), // front, -y
    quad(P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0)), // back, +y
    quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)), // left, -x
    quad(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)), // right, +x
  ].flat();
  return Float64Array.from(faces.flat(2));
}

/** Writes triangles (9 numbers each) as a binary STL. */
export function toBinarySTL(tris, header = 'precisionmachining.co sample') {
  const n = tris.length / 9;
  const out = new Uint8Array(84 + 50 * n);
  const view = new DataView(out.buffer);
  out.set(new TextEncoder().encode(header.slice(0, 80)), 0);
  view.setUint32(80, n, true);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50;
    for (let k = 0; k < 9; k++) view.setFloat32(o + 12 + k * 4, tris[i * 9 + k], true);
  }
  return out;
}

const f = (v, d) => (Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '-');
export const fmtNum = f;

export function renderStl(r, density, matName) {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const w = weightOf(r.volume, density);
  const warn = [];
  if (r.closed && !r.closed.skipped && (r.closed.open || r.closed.nonManifold)) {
    warn.push(`The mesh is not watertight (${r.closed.open} open edges${r.closed.nonManifold ? `, ${r.closed.nonManifold} shared by more than two faces` : ''}). The volume below is only an estimate; repair the model or export it again from CAD.`);
  }
  if (r.closed && r.closed.skipped) warn.push('The model has too many triangles for the watertight check, so it was skipped. The volume, weight and size are calculated as usual; a model with holes in its surface would give a wrong volume.');
  if (r.inverted) warn.push('The triangle winding points inwards. The volume is shown as a positive number; the model is probably fine for machining but check the export.');
  return `${warn.map((t) => `<p class="calc-warn">${t}</p>`).join('')}
<table class="calc-table"><tbody>
<tr><th scope="row">Volume</th><td><strong>${f(r.volume / 1000, 3)} cm³</strong> (${f(r.volume, 1)} mm³)</td></tr>
<tr><th scope="row">Weight, ${matName}</th><td><strong>${f(w.kg, 4)} kg</strong> (${f(w.lb, 4)} lb)</td></tr>
<tr><th scope="row">Surface area</th><td>${f(r.area / 100, 2)} cm²</td></tr>
<tr><th scope="row">Bounding box</th><td>${f(r.size[0], 2)} × ${f(r.size[1], 2)} × ${f(r.size[2], 2)} mm</td></tr>
<tr><th scope="row">Centre of mass</th><td>${r.centroid ? r.centroid.map((v) => f(v, 2)).join(', ') + ' mm (model coordinates)' : '-'}</td></tr>
<tr><th scope="row">Triangles</th><td>${f(r.triangles, 0)}</td></tr>
</tbody></table>`;
}
