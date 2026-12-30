/*
 * Unified inch screw threads (UN / UNR): basic dimensions of the standard series, calculated from the formulas of
 * ASME B1.1-1989 (Section 10 and Appendix B) for the sizes and pitches listed in Tables 8 to 18 of that standard.
 * Pure functions, no DOM. Data: tools/data/inch-threads.json (series membership only: nominal diameter and threads per inch).
 *
 * Formulas (P = 1/n):
 *   pitch diameter            d2 = D - 0.64952 P
 *   basic minor, internal     D1 = D - 1.08253 P
 *   UNR design minor, external d3 = D1 (rounded to 4 decimals) - 0.10825 P   (the rule the printed tables follow)
 *   lead angle                tan(lambda) = P / (pi d2)
 *   tensile stress area       As = 0.7854 (D - 0.9743 P)^2
 * Rounding: half up at the fourth decimal, as the standard's tables do.
 * The printed Table 8 to 18 values were read from the standard and compared with these formulas; five printed d3 values
 * out of line with their neighbours (misprints) are not reproduced, see test/inch-threads.test.mjs.
 */
export const SERIES = ['UNC', 'UNF', 'UNEF', '4-UN', '6-UN', '8-UN', '12-UN', '16-UN', '20-UN', '28-UN', '32-UN'];
export const SERIES_NAME = {
  UNC: 'UNC coarse', UNF: 'UNF fine', UNEF: 'UNEF extra fine', '4-UN': '4-UN', '6-UN': '6-UN', '8-UN': '8-UN', '12-UN': '12-UN',
  '16-UN': '16-UN', '20-UN': '20-UN', '28-UN': '28-UN', '32-UN': '32-UN',
};
const NUMBER_SIZES = { 0: 0.06, 1: 0.073, 2: 0.086, 3: 0.099, 4: 0.112, 5: 0.125, 6: 0.138, 8: 0.164, 10: 0.19, 12: 0.216 };

/** Half-up rounding to `d` decimals, tolerant of binary noise (the standard's tables hold exact decimal ties). */
export const rnd = (x, d = 4) => { const f = 10 ** d; return Math.round((x + Math.sign(x) * 1e-9) * f) / f; };
export const fmt4 = (v) => v.toFixed(4);

/** Nominal diameter -> name: number sizes "#10", fractions "1/4", "1 1/8". */
export function sizeName(D) {
  for (const [k, v] of Object.entries(NUMBER_SIZES)) if (Math.abs(v - D) < 1e-9) return `#${k}`;
  const sixteenths = Math.round(D * 16);
  if (Math.abs(sixteenths / 16 - D) > 1e-9) return String(D);
  const whole = Math.floor(sixteenths / 16);
  let num = sixteenths % 16, den = 16;
  while (num && num % 2 === 0) { num /= 2; den /= 2; }
  const frac = num ? `${num}/${den}` : '';
  return whole ? (frac ? `${whole} ${frac}` : String(whole)) : frac;
}
export const tpiText = (n) => (Number.isInteger(n) ? String(n) : String(n));

/** Basic dimensions for nominal diameter D (in) and n threads per inch. */
export function basic(D, n) {
  const P = 1 / n;
  const d2 = rnd(D - 0.64952 * P);
  const D1 = rnd(D - 1.08253 * P);
  const d3 = rnd(D1 - 0.10825 * P);
  const lam = (Math.atan(P / (Math.PI * (D - 0.6495190528 * P))) * 180) / Math.PI;
  let deg = Math.floor(lam), min = Math.round((lam - deg) * 60);
  if (min === 60) { deg += 1; min = 0; }
  const As = 0.7854 * (D - 0.9743 * P) ** 2;
  return { D, n, P, d2, D1, d3, lead: { deg, min }, As };
}
export const fmtLead = (l) => `${l.deg}° ${String(l.min).padStart(2, '0')}′`;
/** Tensile stress area with four significant digits (the standard prints three or four). */
export const fmtArea = (a) => (a >= 10 ? a.toFixed(2) : a >= 1 ? a.toFixed(3) : a >= 0.1 ? a.toFixed(4) : a >= 0.01 ? a.toFixed(5) : a.toFixed(6));

export function createInchThreads(data) {
  const rows = data.rows.map((r) => ({ ...r, name: sizeName(r.d), ...basic(r.d, r.n) }));
  const bySeries = (s) => rows.filter((r) => r.s === s);
  const key = (D, n) => `${rnd(D, 4)}|${n}`;
  const where = new Map();
  for (const r of rows) { const k = key(r.d, r.n); if (!where.has(k)) where.set(k, []); where.get(k).push(r); }

  /** "1/4-20", "1/4 20 UNC", "#10-32", "10-32 UNF", "0.25-20", "1 1/8-7", "1/4 UNC" -> {D, n?, series?} or {error}. */
  function parse(text) {
    let s = String(text).trim().replace(',', '.').replace(/[″"]/g, '').replace(/\s+/g, ' ');
    if (!s) return { error: 'Enter a thread, for example 1/4-20, #10-32 or 1/4 UNC.' };
    let series;
    const sm = s.match(/\b(unc|unf|unef|unrc|unrf|unref|un|unr|unrs|uns)\b\s*(?:-?\s*[123][ab])?$/i);
    if (sm) {
      const t = sm[1].toUpperCase().replace(/^UNR/, 'UN');
      if (t === 'UNC' || t === 'UNF' || t === 'UNEF') series = t;
      s = s.slice(0, sm.index).replace(/[-\s]+$/, '');
    }
    s = s.replace(/^(?:no\.?\s*)/i, '#');
    let m, D, n, alt;
    const num = '(\\d+(?:\\.\\d+)?|\\.\\d+)';
    // "10-24" is #10-24 unless a "#" says so or the whole-inch reading exists: "1-8" is 1 in, 8 tpi, "1-64" is #1-64
    if ((m = s.match(new RegExp(`^(#\\s*)?(\\d{1,2})\\s*[-x ]\\s*${num}$`)))) {
      const v = NUMBER_SIZES[Number(m[2])];
      if (m[1]) { if (!v) return { error: 'Number sizes are #0 to #12 (0, 1, 2, 3, 4, 5, 6, 8, 10, 12).' }; D = v; n = Number(m[3]); }
      else { D = Number(m[2]); n = Number(m[3]); if (v) alt = v; }
    }
    if (D === undefined && (m = s.match(/^#\s*(\d{1,2})$/))) { D = NUMBER_SIZES[Number(m[1])]; if (!D) return { error: 'Number sizes are #0 to #12 (0, 1, 2, 3, 4, 5, 6, 8, 10, 12).' }; }
    if (D === undefined && (m = s.match(new RegExp(`^(\\d+)\\s*[-\\s]\\s*(\\d+)\\s*/\\s*(\\d+)\\s*(?:[-x ]\\s*${num})?$`)))) { D = Number(m[1]) + Number(m[2]) / Number(m[3]); if (m[4]) n = Number(m[4]); }
    if (D === undefined && (m = s.match(new RegExp(`^(\\d+)\\s*/\\s*(\\d+)\\s*(?:[-x ]\\s*${num})?$`)))) { if (!Number(m[2])) return { error: 'The denominator cannot be zero.' }; D = Number(m[1]) / Number(m[2]); if (m[3]) n = Number(m[3]); }
    if (D === undefined && (m = s.match(new RegExp(`^${num}\\s*(?:[-x ]\\s*${num})?$`)))) { D = Number(m[1]); if (m[2]) n = Number(m[2]); }
    if (D === undefined || !(D > 0)) return { error: 'Not understood. Try 1/4-20, #10-32, 1 1/8-7 or 0.25-20.' };
    return { D, n, series, alt };
  }

  /** Standard-series rows for a parsed designation, one entry per diameter and pitch with every series that lists it. */
  function find({ D, n, series, alt }) {
    const pick = (d) => {
      let hit = rows.filter((r) => Math.abs(r.d - d) < 1e-6);
      if (!hit.length) hit = rows.filter((r) => Math.abs(r.d - d) < 0.00051);
      if (n !== undefined) hit = hit.filter((r) => Math.abs(r.n - n) < 1e-9);
      if (series) hit = hit.filter((r) => r.s === series || false);
      return hit;
    };
    let hit = pick(D);
    if (!hit.length && alt) hit = pick(alt);
    const out = [];
    for (const r of hit) {
      const g = out.find((x) => x.n === r.n && x.d === r.d);
      if (g) g.series.push(r.s); else out.push({ ...r, series: [r.s] });
    }
    // list the series of the same diameter and pitch that the filter removed (1/4-20 is UNC and 20-UN)
    for (const g of out) for (const r of rows) if (r.d === g.d && r.n === g.n && !g.series.includes(r.s)) g.series.push(r.s);
    return out;
  }
  /** Other pitches listed for the same nominal diameter. */
  const pitchesFor = (D) => rows.filter((r) => Math.abs(r.d - D) < 1e-6).map((r) => `${tpiText(r.n)} (${r.s})`);
  const sizes = () => [...new Set(rows.map((r) => r.d))].sort((a, b) => a - b);

  return { rows, bySeries, parse, find, pitchesFor, sizes, where };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const unrName = (s) => (s === 'UNC' ? 'UNC / UNRC' : s === 'UNF' ? 'UNF / UNRF' : s === 'UNEF' ? 'UNEF / UNREF' : `${s} / ${s.replace('UN', 'UNR')}`);

/** HTML for the finder result. */
export function renderInch(T, text) {
  const p = T.parse(text);
  if (p.error) return `<p class="calc-error" role="alert">${esc(p.error)}</p>`;
  const hit = T.find(p);
  if (!hit.length) {
    const near = T.pitchesFor(p.D);
    if (near.length) return `<p class="calc-warn" role="status">${esc(sizeName(p.D))} in is not listed with ${p.n ? `${p.n} threads per inch` : 'that pitch or series'} in the standard series. Listed for this size: ${esc(near.join(', '))}.</p>`;
    return `<p class="calc-warn" role="status">${esc(String(p.D))} in is not a size of the standard series (Tables 8 to 18 of ASME B1.1). Sizes run from #0 (0.060 in) to 6 in.</p>`;
  }
  const rows = hit.map((r) => `<tr><th scope="row">${esc(sizeName(r.d))}-${esc(tpiText(r.n))} ${esc(r.series.join(', '))}</th><td>${fmt4(r.d)}</td><td>${fmt4(r.d2)}</td><td>${fmt4(r.d3)}</td><td>${fmt4(r.D1)}</td><td>${fmtLead(r.lead)}</td><td>${fmtArea(r.As)}</td></tr>`).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Thread</th><th scope="col">Major D, in</th><th scope="col">Pitch d<sub>2</sub>, in</th><th scope="col">UNR minor d<sub>3</sub>, in</th><th scope="col">Internal minor D<sub>1</sub>, in</th><th scope="col">Lead angle</th><th scope="col">Stress area, sq in</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="calc-hint">Pitch ${hit.length === 1 ? `${(1 / hit[0].n).toFixed(4)} in (${tpiText(hit[0].n)} threads per inch)` : 'depends on the series'}. Basic (nominal) dimensions. For the limits of size of classes 1A to 3B and the tap drills, see the <a href="/tools/tap-drill-size-chart/">tap drill chart</a>.</p>`;
}
export { unrName };
