/*
 * STEP reading for the STL / STEP volume tool. The geometry kernel (OpenCascade compiled to WebAssembly, `occt-import-js`, LGPL 2.1,
 * unmodified, in /tools/vendor/occt-import-js/) turns the exact solid of a STEP file into triangles; the volume, area and bounding box
 * are then measured with the same functions as for an STL file. The kernel is large (about 7.6 MB), so the page loads it only when a
 * STEP file is chosen, from our own host, and the file never leaves the browser.
 */
export const VENDOR_BASE = '/tools/vendor/occt-import-js/';

// Triangulation: 0.0001 of the model size as the largest distance between the true surface and a triangle. On cylinders and tubes of
// known volume this gives a volume 0.01 to 0.02 % low (the triangles are inscribed); see test/step.test.mjs.
export const STEP_OPTIONS = { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.0001, angularDeflection: 0.2 };

/** Result of ReadStepFile -> {tris: Float64Array (9 numbers per triangle, mm), bodies: number} */
export function trisFromResult(result) {
  if (!result || !result.success) throw new Error('This STEP file could not be read. It may be damaged, or it contains only surfaces and no solid.');
  const meshes = result.meshes || [];
  let count = 0;
  for (const m of meshes) count += m.index.array.length / 3;
  if (count === 0) throw new Error('The STEP file has no solid geometry to measure.');
  const tris = new Float64Array(count * 9);
  let o = 0;
  for (const m of meshes) {
    const p = m.attributes.position.array, idx = m.index.array;
    for (let i = 0; i < idx.length; i++) { const v = idx[i] * 3; tris[o++] = p[v]; tris[o++] = p[v + 1]; tris[o++] = p[v + 2]; }
  }
  return { tris, bodies: meshes.length };
}

export function readStep(occt, bytes, options = STEP_OPTIONS) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!/ISO-10303-21/.test(new TextDecoder('latin1').decode(data.subarray(0, 200)))) throw new Error('This is not a STEP file (it does not start with ISO-10303-21).');
  return trisFromResult(occt.ReadStepFile(data, options));
}

let occtPromise = null;
/** Browser only: load the kernel once, on demand. */
export function loadOcct(base = VENDOR_BASE) {
  if (occtPromise) return occtPromise;
  occtPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${base}occt-import-js.js`;
    s.onload = () => { try { window.occtimportjs({ locateFile: (f) => base + f }).then(resolve, reject); } catch (e) { reject(e); } };
    s.onerror = () => { occtPromise = null; reject(new Error('The STEP reader could not be loaded. Check your connection and try again, or export an STL file.')); };
    document.head.appendChild(s);
  });
  return occtPromise;
}
