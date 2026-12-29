/*
 * Sheet metal bend engine: bend allowance, bend deduction, setbacks, flat length and K-factor. Pure functions, no DOM.
 *
 * Geometry (T thickness, R inside bend radius, theta bend angle = how far the sheet is turned, 90 for an L-bend, K K-factor):
 *   neutral axis radius      = R + K T
 *   bend allowance BA        = theta (rad) x (R + K T)           length of the neutral axis inside the bend
 *   outside setback OSSB     = (R + T) tan(theta / 2)
 *   inside setback ISSB      = R tan(theta / 2)
 *   bend deduction BD        = 2 OSSB - BA
 *   flat length (outside dimensions a, b to the virtual sharp) = a + b - BD
 *   flat length (inside dimensions)                            = a + b - 2 ISSB + BA
 *   K from a measured bend allowance: K = (BA / theta - R) / T
 * K-factor is the position of the neutral axis as a share of the thickness (0 < K < 0.5 for normal bending). It depends on
 * the material, thickness, radius, tooling and process, so the user enters it or derives it from a test bend; no table of
 * "typical" values is built in.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const nn = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const rad = (d) => (d * Math.PI) / 180;

function check({ T, R, angle }) {
  if (!pos(T)) return 'Enter the material thickness.';
  if (!nn(R)) return 'Enter the inside bend radius (zero or more).';
  if (!(typeof angle === 'number' && angle > 0 && angle < 180)) return 'The bend angle must be between 0 and 180 degrees.';
  return null;
}

export function bend({ T, R, angle, K, a, b, dims = 'outside' }) {
  const e = check({ T, R, angle });
  if (e) return { error: e };
  if (!(typeof K === 'number' && K >= 0 && K <= 1)) return { error: 'Enter a K-factor between 0 and 1 (normally 0.3 to 0.5; derive it from a test bend if unsure).' };
  const th = rad(angle);
  const t2 = Math.tan(th / 2);
  const BA = th * (R + K * T);
  const OSSB = (R + T) * t2, ISSB = R * t2;
  const BD = 2 * OSSB - BA;
  const out = { BA, BD, OSSB, ISSB, neutralRadius: R + K * T, warnings: [] };
  if (K > 0.5) out.warnings.push('A K-factor above 0.5 puts the neutral axis outside the middle of the sheet: check the value.');
  if (R < T * 0.5 && R > 0) out.warnings.push('The inside radius is less than half the thickness: many materials crack on such a bend.');
  if (pos(a) && pos(b)) {
    out.flat = dims === 'inside' ? a + b - 2 * ISSB + BA : a + b - BD;
    out.dims = dims;
    if (dims === 'outside' && (a < OSSB || b < OSSB)) out.warnings.push('A leg is shorter than the setback: the bend would consume the whole flange.');
    if (dims === 'inside' && (a < ISSB || b < ISSB)) out.warnings.push('A leg is shorter than the inside setback: the bend would consume the whole flange.');
  }
  return out;
}

/** K-factor from the bend allowance (for example from a test strip). */
export function kFromBA({ T, R, angle, BA }) {
  const e = check({ T, R, angle });
  if (e) return { error: e };
  if (!pos(BA)) return { error: 'Enter the bend allowance.' };
  const K = (BA / rad(angle) - R) / T;
  return { K, warn: K < 0 || K > 0.5 ? 'The result is outside 0 to 0.5: check the measurements.' : null };
}

/** K-factor from a test strip: outside leg lengths a and b to the virtual sharp, and the measured flat length. */
export function kFromFlat({ T, R, angle, a, b, flat }) {
  const e = check({ T, R, angle });
  if (e) return { error: e };
  if (!pos(a) || !pos(b) || !pos(flat)) return { error: 'Enter both outside leg lengths and the flat length of the strip.' };
  const BD = a + b - flat;
  const BA = 2 * (R + T) * Math.tan(rad(angle) / 2) - BD;
  const r = kFromBA({ T, R, angle, BA });
  return r.error ? r : { ...r, BA, BD };
}

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
export function renderBend(r, u = 'mm') {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const rows = [
    ['Bend allowance BA', `<strong>${t(r.BA)} ${u}</strong>`],
    ['Bend deduction BD', `<strong>${t(r.BD)} ${u}</strong>`],
    ['Outside setback', `${t(r.OSSB)} ${u}`], ['Inside setback', `${t(r.ISSB)} ${u}`], ['Neutral axis radius', `${t(r.neutralRadius)} ${u}`],
  ];
  if (r.flat !== undefined) rows.unshift([`Flat length (${r.dims} dimensions)`, `<strong>${t(r.flat)} ${u}</strong>`]);
  return `${r.warnings.map((x) => `<p class="calc-warn">${x}</p>`).join('')}<table class="calc-table"><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>`;
}
