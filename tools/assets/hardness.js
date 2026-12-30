/*
 * Hardness conversion for non-austenitic steels from the conversion EQUATIONS of ASTM E140-12b, Annex A1 (to Rockwell C),
 * Annex A2 (to Rockwell B) and Annex A10 (Leeb D). No table of the standard is stored or published: every number is computed.
 * An equation turns a determined hardness number of one scale into HRC (or HRB); the other direction is found by solving the same
 * equation (each one rises steadily over its range). So every conversion goes through HRC (range 20 to 68) or HRB (range 30 to 100).
 * The standard says the equations must not be used outside the hardness range of the table they were fitted to; `cover` holds the
 * range of every scale (the hub value the scale is defined for), and results outside it are not produced. Carbide-ball Brinell is
 * covered to HRC 59: the standard prints values up to HRC 65, but from HRC 60 they are in parentheses and the equation departs from them by more than one HRC.
 * Powers of the polynomial terms: [1, x, x^2, x^3, x^-1] (A10: [1, x, x^2, x^3, x^4]).
 */
export const SCALES = {
  HRC: { label: 'Rockwell C (HRC)', test: '150 kgf, diamond cone' },
  HRB: { label: 'Rockwell B (HRB)', test: '100 kgf, 1/16 in ball' },
  HV: { label: 'Vickers (HV)', test: '10 kgf and above' },
  HBS: { label: 'Brinell, steel ball (HBS)', test: '10 mm, 3000 kgf' },
  HBW: { label: 'Brinell, carbide ball (HBW)', test: '10 mm, 3000 kgf' },
  HK: { label: 'Knoop (HK)', test: '500 gf and over' },
  HRA: { label: 'Rockwell A (HRA)', test: '60 kgf, diamond cone' },
  HRD: { label: 'Rockwell D (HRD)', test: '100 kgf, diamond cone' },
  HRF: { label: 'Rockwell F (HRF)', test: '60 kgf, 1/16 in ball' },
  HR15N: { label: 'Rockwell superficial 15N', test: '15 kgf, diamond cone' },
  HR30N: { label: 'Rockwell superficial 30N', test: '30 kgf, diamond cone' },
  HR45N: { label: 'Rockwell superficial 45N', test: '45 kgf, diamond cone' },
  HR15T: { label: 'Rockwell superficial 15T', test: '15 kgf, 1/16 in ball' },
  HR30T: { label: 'Rockwell superficial 30T', test: '30 kgf, 1/16 in ball' },
  HR45T: { label: 'Rockwell superficial 45T', test: '45 kgf, 1/16 in ball' },
  HSc: { label: 'Scleroscope (HSc)', test: 'rebound' },
  HLD: { label: 'Leeb D (HLD)', test: 'rebound, impact device D' },
};

// c = coefficients of [1, x, x^2, x^3, 1/x]; each is "from <scale> to the hub scale"
export const EQ_C = { // Annex A1: to HRC
  HV: [31.4900, 7.96683e-2, -3.55432e-5, 0, -6.72816e3],
  HBS: [83.5260, -8.68203e-2, 1.44229e-4, 0, -1.15905e4],
  HBW: [18.1673, 1.20388e-1, -6.94388e-5, 0, -4.88327e3],
  HK: [64.3102, 7.59497e-3, 1.13729e-5, 0, -1.17515e4],
  HRA: [-125.501, 2.76747, -5.94178e-3, 0, 0],
  HRD: [-32.0806, 1.30193, 0, 0, 0],
  HR15N: [-374.666, 12.7582, -1.48317e-1, 6.68816e-4, 0],
  HR30N: [-26.0390, 1.11079, 0, 0, 0],
  HR45N: [3.18978, 8.54135e-1, 0, 0, 0],
  HSc: [11.4708, 9.61667e-1, -3.15195e-3, 0, -6.97208e2],
};
export const EQ_B = { // Annex A2: to HRB
  HV: [114.665, 8.82795e-2, -1.41855e-4, 0, -6.69528e3],
  HBS: [114.665, 8.82795e-2, -1.41855e-4, 0, -6.69528e3],
  HK: [175.357, -2.37706e-1, 4.56743e-4, 0, -1.12480e4],
  HRA: [-48.2350, 3.33354, -1.50107e-2, 0, 0],
  HRF: [-99.9816, 1.75617, 0, 0, 0],
  HR15T: [-186.934, 3.08173, 0, 0, 0],
  HR30T: [-24.2568, 1.49484, 0, 0, 0],
  HR45T: [27.4135, 9.95874e-1, 0, 0, 0],
};
export const EQ_LEEB = { // Annex A10: from HLD (polynomial of degree 4)
  HRC: [-2.2872e2, 1.0137, -1.5593e-3, 1.225e-6, -3.7227e-10],
  HBS: [2.7862e2, -2.3014, 7.8978e-3, -9.5946e-6, 5.0641e-9],
  HV: [2.9085e2, -2.4113, 8.2399e-3, -1.0056e-5, 5.3754e-9],
};
export const LEEB_RANGE = [510, 828]; // the data range of the Leeb relations

// the hub range of each scale: the table rows in which the scale has a value
export const HUB_RANGE = { C: [20, 68], B: [30, 100] };
export const COVER_C = { HV: [20, 68], HBS: [20, 52], HBW: [20, 59], HK: [20, 68], HRA: [20, 68], HRD: [20, 68], HR15N: [20, 68], HR30N: [20, 68], HR45N: [20, 68], HSc: [20, 68] };
export const COVER_B = { HV: [55, 100], HBS: [55, 100], HK: [30, 100], HRA: [30, 100], HRF: [30, 75], HR15T: [30, 100], HR30T: [30, 100], HR45T: [30, 100] };
// where the standard puts a Brinell number in parentheses: outside the range recommended for Brinell testing (ASTM E10)
export const BRINELL_PAREN = { HBS: 450, HBW: 650 };

const f1 = (c, x) => c[0] + c[1] * x + c[2] * x * x + c[3] * x * x * x + c[4] / x;
const f4 = (c, x) => c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3 + c[4] * x ** 4;
// search brackets inside the range where each equation rises steadily (checked in test/hardness.test.mjs)
const BRACKET = {
  C: { HV: [30, 1200], HBS: [30, 900], HBW: [30, 850], HK: [30, 2000], HRA: [20, 95], HRD: [10, 95], HR15N: [20, 100], HR30N: [5, 100], HR45N: [2, 100], HSc: [5, 130] },
  B: { HV: [30, 330], HBS: [30, 330], HK: [30, 1000], HRA: [20, 95], HRF: [20, 130], HR15T: [20, 100], HR30T: [2, 100], HR45T: [2, 100] },
};

/** Solve f(x) = y by bisection on [lo, hi], f rising. */
function solve(f, y, lo, hi) {
  if (!(f(lo) <= y && y <= f(hi))) return null;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (f(m) < y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const within = (v, [a, b]) => v >= a - 1e-9 && v <= b + 1e-9;
const round = (v) => Math.round(v);

/** A value of a scale is accepted only between that scale's numbers at the two ends of its covered hardness range (the equations curve away outside). */
function inSpan(id, scale, v) {
  const eq = id === 'C' ? EQ_C[scale] : EQ_B[scale], cover = id === 'C' ? COVER_C[scale] : COVER_B[scale];
  const lo = solve((x) => f1(eq, x), cover[0], ...BRACKET[id][scale]), hi = solve((x) => f1(eq, x), cover[1], ...BRACKET[id][scale]);
  return lo !== null && hi !== null && v >= lo - 1e-9 && v <= hi + 1e-9;
}

function branch(id, hubScale, hub, sourceScale, cover, eq) {
  const rows = [];
  for (const s of Object.keys(cover)) {
    if (s === sourceScale || !within(hub, cover[s])) continue;
    const x = solve((v) => f1(eq[s], v), hub, ...BRACKET[id][s]);
    if (x === null) continue;
    const paren = BRINELL_PAREN[s] && round(x) > BRINELL_PAREN[s];
    rows.push({ scale: s, value: round(x), exact: x, paren: !!paren });
  }
  // Leeb D as a result: only for hub values inside the Leeb data range (branch C)
  if (id === 'C' && sourceScale !== 'HLD') {
    const lo = f4(EQ_LEEB.HRC, LEEB_RANGE[0]), hi = f4(EQ_LEEB.HRC, LEEB_RANGE[1]);
    if (hub >= lo && hub <= hi) { const x = solve((v) => f4(EQ_LEEB.HRC, v), hub, ...LEEB_RANGE); if (x !== null) rows.push({ scale: 'HLD', value: round(x), exact: x, paren: false }); }
  }
  return { id, hubScale, hub: round(hub), hubExact: hub, rows, range: HUB_RANGE[id] };
}

/**
 * convert('HV', 350) -> { ok, branches: [{id: 'C', hubScale: 'HRC', hub, rows: [{scale, value, paren}]}], errors: [] }
 * Values are rounded to whole numbers, as the standard instructs.
 */
export function convert(from, value) {
  const v = Number(value);
  if (!SCALES[from]) return { ok: false, branches: [], errors: ['Choose a hardness scale.'] };
  if (!Number.isFinite(v) || v <= 0) return { ok: false, branches: [], errors: ['Enter a positive hardness number.'] };
  const branches = [], errors = [];
  if (from === 'HLD') {
    if (!within(v, LEEB_RANGE)) return { ok: false, branches: [], errors: [`The Leeb D relations cover HLD ${LEEB_RANGE[0]} to ${LEEB_RANGE[1]}; ${v} is outside.`] };
    const hrc = f4(EQ_LEEB.HRC, v);
    branches.push({ id: 'L', hubScale: 'HRC', hub: round(hrc), hubExact: hrc, range: LEEB_RANGE, rows: [{ scale: 'HV', value: round(f4(EQ_LEEB.HV, v)), paren: false }, { scale: 'HBS', value: round(f4(EQ_LEEB.HBS, v)), paren: round(f4(EQ_LEEB.HBS, v)) > BRINELL_PAREN.HBS }] });
    return { ok: true, branches, errors };
  }
  if (from === 'HRC') { if (within(v, HUB_RANGE.C)) branches.push(branch('C', 'HRC', v, 'HRC', COVER_C, EQ_C)); else errors.push(`HRC is covered from ${HUB_RANGE.C[0]} to ${HUB_RANGE.C[1]}.`); }
  else if (from === 'HRB') { if (within(v, HUB_RANGE.B)) branches.push(branch('B', 'HRB', v, 'HRB', COVER_B, EQ_B)); else errors.push(`HRB is covered from ${HUB_RANGE.B[0]} to ${HUB_RANGE.B[1]}.`); }
  else {
    if (EQ_C[from]) {
      const hrc = f1(EQ_C[from], v);
      if (inSpan('C', from, v) && within(hrc, HUB_RANGE.C) && within(hrc, COVER_C[from])) branches.push(branch('C', 'HRC', hrc, from, COVER_C, EQ_C));
      else errors.push(`${SCALES[from].label} ${v} is outside the range in which this scale is covered for steels harder than HRC ${HUB_RANGE.C[0]}.`);
    }
    if (EQ_B[from]) {
      const hrb = f1(EQ_B[from], v);
      if (inSpan('B', from, v) && within(hrb, HUB_RANGE.B) && within(hrb, COVER_B[from])) branches.push(branch('B', 'HRB', hrb, from, COVER_B, EQ_B));
      else if (!EQ_C[from]) errors.push(`${SCALES[from].label} ${v} is outside the range in which this scale is covered for HRB ${HUB_RANGE.B[0]} to ${HUB_RANGE.B[1]}.`);
    }
  }
  if (!branches.length && !errors.length) errors.push('This value is outside the ranges of the standard.');
  if (branches.length) errors.length = 0;
  return { ok: branches.length > 0, branches, errors };
}

/** Order in which scales are listed in the result. */
export const ORDER = ['HRC', 'HRB', 'HV', 'HBS', 'HBW', 'HK', 'HRA', 'HRD', 'HRF', 'HR15N', 'HR30N', 'HR45N', 'HR15T', 'HR30T', 'HR45T', 'HSc', 'HLD'];
