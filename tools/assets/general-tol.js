/*
 * General tolerances (tolerances for features without individual tolerance indications).
 *   Part 1 (linear and angular dimensions): classes f (fine), m (medium), c (coarse), v (very coarse).
 *   Part 2 (form and position): classes H, K, L.
 * Part 1 was transcribed by the author from a licensed copy of the standard text; Part 2 (Tables 1 to 4) was read from
 * the page images of ISO 2768-2:1989. Both were compared cell by cell with the printed pages. The standards remain (c) ISO. Pure functions, no DOM.
 *
 * Interval convention: "over a up to and including b"; the first interval of Part 1 starts at 0.5 mm inclusive.
 */

export const CLASSES_1 = { f: 'fine', m: 'medium', c: 'coarse', v: 'very coarse' };
export const CLASSES_2 = ['H', 'K', 'L'];

// Table 1: limit deviations for linear dimensions, +/- mm. null: no general tolerance in that cell.
export const LINEAR_RANGES = [[0.5, 3], [3, 6], [6, 30], [30, 120], [120, 400], [400, 1000], [1000, 2000], [2000, 4000]];
export const LINEAR = {
  f: [0.05, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, null],
  m: [0.1, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2],
  c: [0.2, 0.3, 0.5, 0.8, 1.2, 2, 3, 4],
  v: [null, 0.5, 1, 1.5, 2.5, 4, 6, 8],
};

// Table 2: broken edges (external radii and chamfer heights), +/- mm
export const EDGE_RANGES = [[0.5, 3], [3, 6], [6, Infinity]];
export const EDGE = {
  f: [0.2, 0.5, 1], m: [0.2, 0.5, 1], c: [0.4, 1, 2], v: [0.4, 1, 2],
};

// Table 3: angular dimensions, length of the shorter side of the angle in mm; values in degrees (+/-)
export const ANGLE_RANGES = [[0, 10], [10, 50], [50, 120], [120, 400], [400, Infinity]];
export const ANGLE = { // [degrees, minutes]
  f: [[1, 0], [0, 30], [0, 20], [0, 10], [0, 5]],
  m: [[1, 0], [0, 30], [0, 20], [0, 10], [0, 5]],
  c: [[1, 30], [1, 0], [0, 30], [0, 15], [0, 10]],
  v: [[3, 0], [2, 0], [1, 0], [0, 30], [0, 20]],
};

// Part 2 Table 1: straightness and flatness, mm; Table 2: perpendicularity; Table 3: symmetry
export const FORM_RANGES = [[0, 10], [10, 30], [30, 100], [100, 300], [300, 1000], [1000, 3000]];
export const STRAIGHTNESS = { H: [0.02, 0.05, 0.1, 0.2, 0.3, 0.4], K: [0.05, 0.1, 0.2, 0.4, 0.6, 0.8], L: [0.1, 0.2, 0.4, 0.8, 1.2, 1.6] };
export const POS_RANGES = [[0, 100], [100, 300], [300, 1000], [1000, 3000]];
export const PERPENDICULARITY = { H: [0.2, 0.3, 0.4, 0.5], K: [0.4, 0.6, 0.8, 1], L: [0.6, 1, 1.5, 2] };
export const SYMMETRY = { H: [0.5, 0.5, 0.5, 0.5], K: [0.6, 0.6, 0.8, 1], L: [0.6, 1, 1.5, 2] };
export const RUNOUT = { H: 0.1, K: 0.2, L: 0.5 };

const find = (ranges, x, firstInclusive) => ranges.findIndex(([a, b], i) => (x > a || (i === 0 && firstInclusive && x >= a)) && x <= b);
const num = (x) => typeof x === 'number' && Number.isFinite(x);

export function linear(cls, size) {
  if (!LINEAR[cls]) return { error: 'Choose a class: f, m, c or v.' };
  if (!num(size) || size < 0.5) return { error: 'Below 0.5 mm the limit deviations must be written next to the dimension: there is no general tolerance.' };
  if (size > 4000) return { error: 'The table ends at 4000 mm.' };
  const i = find(LINEAR_RANGES, size, true);
  const v = LINEAR[cls][i];
  if (v === null) return { error: `Class ${cls} has no general tolerance for ${LINEAR_RANGES[i][0] === 0.5 ? '0.5 to 3' : `${LINEAR_RANGES[i][0]} to ${LINEAR_RANGES[i][1]}`} mm.` };
  return { tol: v, range: LINEAR_RANGES[i] };
}

export function edge(cls, size) {
  if (!EDGE[cls]) return { error: 'Choose a class: f, m, c or v.' };
  if (!num(size) || size < 0.5) return { error: 'Below 0.5 mm the limit deviations must be written next to the dimension.' };
  const i = find(EDGE_RANGES, size, true);
  return { tol: EDGE[cls][i], range: EDGE_RANGES[i] };
}

export function angle(cls, shortSide) {
  if (!ANGLE[cls]) return { error: 'Choose a class: f, m, c or v.' };
  if (!num(shortSide) || shortSide <= 0) return { error: 'Enter the length of the shorter side of the angle in millimetres.' };
  const i = find(ANGLE_RANGES, shortSide, false);
  const [d, m] = ANGLE[cls][i];
  return { degrees: d, minutes: m, range: ANGLE_RANGES[i] };
}

function pick(table, ranges, cls, size, what) {
  if (!table[cls]) return { error: 'Choose a class: H, K or L.' };
  if (!num(size) || size <= 0) return { error: 'Enter a length greater than zero.' };
  if (size > ranges[ranges.length - 1][1]) return { error: `${what}: the table ends at ${ranges[ranges.length - 1][1]} mm.` };
  const i = find(ranges, size, false);
  return { tol: table[cls][i], range: ranges[i] };
}
export const straightnessFlatness = (cls, len) => pick(STRAIGHTNESS, FORM_RANGES, cls, len, 'Straightness and flatness');
export const perpendicularity = (cls, len) => pick(PERPENDICULARITY, POS_RANGES, cls, len, 'Perpendicularity');
export const symmetry = (cls, len) => pick(SYMMETRY, POS_RANGES, cls, len, 'Symmetry');
export const runout = (cls) => (RUNOUT[cls] === undefined ? { error: 'Choose a class: H, K or L.' } : { tol: RUNOUT[cls] });

export const fmtAngle = ({ degrees, minutes }) => `${degrees ? `${degrees}°` : ''}${minutes ? `${minutes}′` : ''}`;
export const fmtRange = ([a, b]) => (b === Infinity ? `over ${a}` : a === 0 ? `up to ${b}` : a === 0.5 ? `${a} to ${b}` : `over ${a} to ${b}`);
export const fmtTol = (v) => (v === null ? '—' : `±${v}`);
