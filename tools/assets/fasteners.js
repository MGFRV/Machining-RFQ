/*
 * Metric fastener dimensions from the ISO standards: hexagon regular nuts (ISO 4032), plain washers (ISO 7089), hexagon socket
 * head cap screws (ISO 4762) and hexagon head bolts (ISO 4014). One engine for the four families: find a size by its thread, return the dimensions with their
 * limits. Shared by the browser, the build and the tests. The data files carry the numbers of the standards; the checks that tie
 * them together (width across corners from the width across flats, the mass of a washer from its ring) are in test/fasteners.test.mjs.
 */

export const STEEL_G_CM3 = 7.85; // the density the washer table of the national annex uses (g/cm3)

/** "M10", "m10", "10", "M10x1.5" (the pitch is ignored: these standards are coarse thread) -> diameter or NaN */
export function parseD(text) {
  const m = /^\s*m?\s*(\d+(?:[.,]\d+)?)\s*(?:[x\u00d7*]\s*[\d.,]+)?\s*$/i.exec(String(text ?? ''));
  return m ? Number(m[1].replace(',', '.')) : NaN;
}

export function createFamily(data, kind) {
  const rows = data.rows;
  const sizes = rows.map((r) => r.d);
  const find = (text) => {
    const d = parseD(text);
    if (!Number.isFinite(d)) return { error: 'Enter a thread such as M10 or 10.' };
    const r = rows.find((x) => Math.abs(x.d - d) < 1e-9);
    if (!r) return { error: `M${d} is not in the standard. Sizes: ${sizes.map((s) => `M${s}`).join(', ')}.` };
    return { row: r, kind };
  };
  return { kind, rows, sizes, find, source: data.source };
}

/** approximate mass of one plain washer, g, from the nominal dimensions (d1 minimum, d2 maximum, nominal thickness) */
export const washerMassG = (w, rho = STEEL_G_CM3) => (Math.PI / 4) * (w.d2max ** 2 - w.d1min ** 2) * w.hnom * rho / 1000;

export function createFasteners({ nuts, washers, shcs, bolts }) {
  return { nuts: createFamily(nuts, 'nut'), washers: createFamily(washers, 'washer'), shcs: createFamily(shcs, 'shcs'), ...(bolts ? { bolts: createFamily(bolts, 'bolt') } : {}) };
}
