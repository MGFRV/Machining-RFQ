/*
 * Limits of size of the unified inch threads (UN / UNR standard series), classes 1A, 2A, 3A (external) and 1B, 2B, 3B (internal).
 * The numbers are the PRINTED values of ASME B1.1-1989, Table 3A, not recalculated: the printed pitch-diameter tolerances differ
 * from the Section 5.8 formulas by 0.0001 in about one row in four, so the table is the reference.
 * Data: tools/data/inch-thread-limits.json, values in ten-thousandths of an inch (integers).
 *   e[class] = [allowance, major max, major min, pitch max, pitch min, pitch tolerance, major min of the 2A "(3)" column or null]
 *   i[class] = [minor min, minor max, pitch min, pitch max, pitch tolerance, major min]
 * Pure functions, no DOM. Tap drill: a drill whose diameter lies inside the minor-diameter limits of the internal thread; percent
 * of full thread = (D - drill) / (1.0825 P), so 100 % is a hole at the basic minor diameter D - 1.0825 P of the unified thread
 * form; many tap charts use the older 1.299 P convention, which gives lower percentages for the same drill (both are shown).
 */
export const EXT = ['1A', '2A', '3A'];
export const INT = ['1B', '2B', '3B'];
const U = 1e-4;
const k = (d, n) => `${Math.round(d * 1e4)}|${n}`;

export function createInchLimits(data) {
  const rows = data.rows.map((r) => ({ d: r.d, n: r.n, e: r.e || {}, i: r.i || {} }));
  const map = new Map(rows.map((r) => [k(r.d, r.n), r]));
  const get = (d, n) => map.get(k(d, n)) || null;
  const ext = (r, c) => {
    const v = r.e[c];
    if (!v) return null;
    return { allow: v[0] * U, majmax: v[1] * U, majmin: v[2] * U, pmax: v[3] * U, pmin: v[4] * U, tol: v[5] * U, majmin3: v[6] == null ? null : v[6] * U };
  };
  const int = (r, c) => {
    const v = r.i[c];
    if (!v) return null;
    return { minmin: v[0] * U, minmax: v[1] * U, pmin: v[2] * U, pmax: v[3] * U, tol: v[4] * U, majmin: v[5] * U };
  };
  return { rows, get, ext, int };
}

export const f4 = (v) => v.toFixed(4);
/** The printed minor-diameter limits of classes 1B and 2B have three decimals where the last digit of four would be zero. */
export const fMinor = (v, cls) => (cls !== '3B' && Math.round(v * 1e4) % 10 === 0 ? v.toFixed(3) : v.toFixed(4));

/** Percent of full thread of a hole of diameter `drill` (in) in thread D (in), n threads per inch: 100 % is the basic minor diameter D - 1.0825 P. */
export const percentThread = (D, n, drill) => ((D - drill) / (1.0825317547 / n)) * 100;
/** The same on the older convention of many tap charts (100 % at D - 1.299 P): the percentages are lower, the drill is the same. */
export const percentThreadOld = (D, n, drill) => ((D - drill) / (1.299038106 / n)) * 100;

/**
 * Drills (groups of createDrills) whose diameter lies inside the minor-diameter limits of the internal thread, with the classes
 * for which they do (3B has the smaller maximum; the minimum is the same for 1B, 2B and 3B).
 */
export function tapDrills(L, drills, D, n) {
  const r = L.get(D, n);
  if (!r) return null;
  const b2 = L.int(r, '2B') || L.int(r, '1B') || L.int(r, '3B');
  if (!b2) return null;
  const b3 = L.int(r, '3B');
  const eps = 0.00006;
  const inside = (g, lo, hi) => g.in >= lo - eps && g.in <= hi + eps;
  const list = drills.groups
    .filter((g) => inside(g, b2.minmin, b2.minmax))
    .map((g) => ({ g, pct: percentThread(D, n, g.in), pctOld: percentThreadOld(D, n, g.in), classes: b3 && inside(g, b3.minmin, b3.minmax) ? ['2B', '3B'] : ['2B'] }));
  const mid = ((b2.minmin + b2.minmax) / 2) * 25.4;
  const near = list.length ? null : drills.lookup(mid, 1);
  return { range: b2, range3: b3, list, near };
}
