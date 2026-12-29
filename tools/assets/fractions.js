/*
 * Inch fraction, decimal inch and millimetre conversion. Pure functions, no DOM.
 * The inch is defined as exactly 25.4 mm (international yard and pound agreement, 1959), so every conversion here is exact
 * arithmetic, not an approximation. Nearest-fraction search rounds to the chosen denominator.
 */
export const MM_PER_IN = 25.4;

export function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }

/** Reduced fraction n/d of a whole number of 1/denominator inches, split into whole inches and a proper fraction. */
export function fraction(n, d) {
  const g = gcd(n, d);
  const rn = n / g, rd = d / g;
  const whole = Math.floor(rn / rd);
  const rem = rn - whole * rd;
  return { n: rn, d: rd, whole, rem, text: rem === 0 ? String(whole) : whole ? `${whole} ${rem}/${rd}` : `${rem}/${rd}` };
}

/** Table of k/denominator inch for k = 1..max, with decimal inches and millimetres. */
export function table(denominator, maxInches = 1) {
  const rows = [];
  for (let k = 1; k <= denominator * maxInches; k++) {
    const fr = fraction(k, denominator);
    const inch = k / denominator;
    rows.push({ k, text: fr.text, reduced: fr.d, inch, mm: inch * MM_PER_IN });
  }
  return rows;
}

/** Parses "1 3/16", "3/8", "0.4375", "11.1125 mm", "1.5in". Returns {inch} or {error}. */
export function parseInput(text, defaultUnit = 'in') {
  let s = String(text).trim().toLowerCase().replace(',', '.').replace(/[″"]/g, 'in');
  if (!s) return { error: 'Enter a value.' };
  let unit = defaultUnit;
  const m = s.match(/(mm|in|inch|inches)$/);
  if (m) { unit = m[1] === 'mm' ? 'mm' : 'in'; s = s.slice(0, -m[1].length).trim(); }
  let v;
  let mm;
  if ((mm = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) v = Number(mm[1]) + Number(mm[2]) / Number(mm[3]);
  else if ((mm = s.match(/^(\d+)\s*\/\s*(\d+)$/))) v = Number(mm[1]) / Number(mm[2]);
  else if (/^\d*\.?\d+$/.test(s)) v = Number(s);
  else return { error: 'Use a decimal (0.4375), a fraction (7/16) or a mixed number (1 3/16), with mm or in.' };
  if (!Number.isFinite(v) || v < 0 || (mm && mm[3] && Number(mm[3]) === 0)) return { error: 'The value is not valid.' };
  return { inch: unit === 'mm' ? v / MM_PER_IN : v };
}

/** Nearest fraction of the given denominator (power of two up to 128) with the signed error in inches and mm. */
export function nearest(inch, denominator) {
  const k = Math.round(inch * denominator);
  const near = k / denominator;
  return { k, fraction: fraction(k, denominator), inch: near, mm: near * MM_PER_IN, errInch: near - inch, errMm: (near - inch) * MM_PER_IN };
}

const trim = (v, d) => Number(v.toFixed(d)).toString();
export function renderConvert(inch, denominator = 64) {
  const n = nearest(inch, denominator);
  const pad = (v, d) => v.toFixed(d);
  return `<table class="calc-table"><tbody>
<tr><th scope="row">Decimal inches</th><td><strong>${trim(inch, 6)} in</strong></td></tr>
<tr><th scope="row">Millimetres</th><td><strong>${trim(inch * MM_PER_IN, 4)} mm</strong></td></tr>
<tr><th scope="row">Nearest 1/${denominator} in</th><td>${n.k === 0 ? '0' : n.fraction.text} in = ${trim(n.inch, 6)} in = ${trim(n.mm, 4)} mm</td></tr>
<tr><th scope="row">Difference to nearest 1/${denominator}</th><td>${n.errInch >= 0 ? '+' : '−'}${pad(Math.abs(n.errInch), 6)} in (${n.errMm >= 0 ? '+' : '−'}${pad(Math.abs(n.errMm), 4)} mm)</td></tr>
</tbody></table>`;
}
