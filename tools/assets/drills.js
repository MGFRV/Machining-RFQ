/*
 * Twist drill sizes: number (#1 to #97), letter (A to Z), fractional (1/64 to 1 in) and metric, with decimal inch and millimetre
 * values, and a search for the nearest standard drills. Pure functions, no DOM.
 * Data: tools/data/drill-sizes.json, the diameters of ASME B94.11M-1993 (Table 7, straight shank twist drills). Decimal inch to
 * four decimals as printed. Millimetres are calculated: number and letter drills inch x 25.4, fractional drills exactly n/64 x 25.4
 * (3 decimals); metric drills are named by their millimetres. The printed table rounds the mm of fractional drills from the
 * four-decimal inch, which differs by up to 0.002 mm in a few places.
 */
export const MM_PER_IN = 25.4;
export const TYPE_NAME = { n: 'Number', l: 'Letter', f: 'Fraction', m: 'Metric' };

export const label = (s) => (s.t === 'n' ? `#${s.name}` : s.t === 'l' ? `Letter ${s.name}` : s.t === 'f' ? `${s.name} in` : `${s.name} mm`);

const trim = (v, d) => Number(v.toFixed(d)).toString();
export const fmtIn = (v) => v.toFixed(4);
export const fmtMm = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? v.toFixed(2) : trim(v, 3));

export function createDrills(data) {
  const sizes = data.sizes;
  // sizes with the same diameter (for example #13 and 4.70 mm, or letter E and 1/4 in) are one drill with several names
  const groups = [];
  for (const s of sizes) {
    const g = groups.find((x) => Math.abs(x.mm - s.mm) < 0.0015 && Math.abs(x.in - s.in) < 0.00006);
    if (g) g.names.push(s); else groups.push({ in: s.in, mm: s.mm, names: [s] });
  }
  // where a metric name shares the drill (#13 = 4.70 mm), the millimetres are the metric size as printed
  for (const g of groups) { const m = g.names.find((x) => x.t === 'm'); if (m) g.mm = m.mm; }
  groups.sort((a, b) => a.mm - b.mm);

  const find = (t, name) => sizes.find((s) => s.t === t && s.name === name);

  /** Text -> {mm, inch, designation?} or {error}. "#7", "N", "7/16", "6.5", "6.5 mm", ".257", "0.257 in". */
  function parse(text, defaultUnit = 'mm') {
    let s = String(text).trim().replace(',', '.').replace(/[″"]/g, 'in');
    if (!s) return { error: 'Enter a drill size or a hole diameter.' };
    let m;
    if ((m = s.match(/^(?:#|no\.?\s*|number\s*)\s*(\d{1,3})$/i))) {
      const z = find('n', String(Number(m[1])));
      return z ? { mm: z.mm, inch: z.in, designation: z } : { error: 'Number drills run from #1 to #97.' };
    }
    if ((m = s.match(/^(?:letter\s*)?([a-z])$/i))) {
      const z = find('l', m[1].toUpperCase());
      return { mm: z.mm, inch: z.in, designation: z };
    }
    s = s.toLowerCase();
    let unit = defaultUnit;
    if ((m = s.match(/(mm|in|inch|inches)$/))) { unit = m[1] === 'mm' ? 'mm' : 'in'; s = s.slice(0, -m[1].length).trim(); }
    let v;
    if ((m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) { v = Number(m[1]) + Number(m[2]) / Number(m[3]); unit = 'in'; }
    else if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) { if (!Number(m[2])) return { error: 'The denominator cannot be zero.' }; v = Number(m[1]) / Number(m[2]); unit = 'in'; }
    else if (/^\d*\.?\d+$/.test(s)) v = Number(s);
    else return { error: 'Not understood. Try #7, N, 7/16, 6.5 mm or 0.257 in.' };
    if (!(v > 0)) return { error: 'Enter a size greater than zero.' };
    return unit === 'mm' ? { mm: v, inch: v / MM_PER_IN } : { mm: v * MM_PER_IN, inch: v };
  }

  /**
   * Nearest standard drills to a diameter. Returns the exact match (if any), the closest drill, the largest drill not over the
   * diameter and the smallest drill not under it, and a short list around the value, in increasing diameter.
   */
  function lookup(mm, count = 4) {
    if (!(mm > 0)) return { error: 'Enter a size greater than zero.' };
    const lo = groups[0].mm, hi = groups[groups.length - 1].mm;
    if (mm < lo - 0.0006 || mm > hi + 0.0006) return { error: `The table covers ${fmtMm(lo)} mm to ${fmtMm(hi)} mm (${fmtIn(groups[0].in)} in to ${fmtIn(groups[groups.length - 1].in)} in).` };
    const diff = (g) => g.mm - mm;
    const exact = groups.find((g) => Math.abs(diff(g)) <= 0.0006 || Math.abs(g.in - mm / MM_PER_IN) <= 0.00006) || null;
    const below = [...groups].reverse().find((g) => diff(g) <= 0.0006) || null;
    const above = groups.find((g) => diff(g) >= -0.0006) || null;
    const closest = groups.reduce((b, g) => (Math.abs(diff(g)) < Math.abs(diff(b)) ? g : b));
    const i = groups.indexOf(closest);
    const list = groups.slice(Math.max(0, i - count), i + count + 1);
    return { mm, inch: mm / MM_PER_IN, exact, below, above, closest, list };
  }

  const rows = (t) => sizes.filter((s) => s.t === t);
  return { sizes, groups, find, parse, lookup, rows };
}

const names = (g) => g.names.map(label).join(' = ');
const sgn = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(3)}`;

/** HTML of the result, used by the static page and by the browser script. */
export function renderDrills(D, text, defaultUnit = 'mm') {
  const p = D.parse(text, defaultUnit);
  if (p.error) return `<p class="calc-error" role="alert">${p.error}</p>`;
  const r = D.lookup(p.mm);
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const asked = p.designation ? `${label(p.designation)}` : `${fmtMm(p.mm)} mm`;
  const head = r.exact
    ? `<p class="calc-note"><strong>${asked}</strong> is a standard drill: <strong>${names(r.exact)}</strong>, ${fmtIn(r.exact.in)} in = ${fmtMm(r.exact.mm)} mm.</p>`
    : `<p class="calc-note"><strong>${asked}</strong> = ${fmtIn(p.inch)} in is not a standard drill. The closest is <strong>${names(r.closest)}</strong> (${fmtIn(r.closest.in)} in, ${fmtMm(r.closest.mm)} mm, ${sgn(r.closest.mm - p.mm)} mm).</p>`;
  const mark = (g) => {
    const m = [];
    if (r.exact === g) m.push('this size');
    else {
      if (g === r.closest) m.push('closest');
      if (g === r.below) m.push('largest not over');
      if (g === r.above) m.push('smallest not under');
    }
    return m.join(', ');
  };
  const body = r.list.map((g) => `<tr><th scope="row">${names(g)}</th><td>${fmtIn(g.in)}</td><td>${fmtMm(g.mm)}</td><td>${sgn(g.mm - p.mm)}</td><td>${mark(g)}</td></tr>`).join('');
  return `${head}<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Drill</th><th scope="col">Inch</th><th scope="col">mm</th><th scope="col">Drill − size, mm</th><th scope="col"></th></tr></thead><tbody>${body}</tbody></table></div>`;
}
