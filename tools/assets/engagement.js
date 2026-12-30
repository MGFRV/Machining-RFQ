/*
 * Percent of full thread of a drilled hole, and the drill for a wanted percent. Metric (ISO 262 / ISO 965-1) and unified inch
 * (ASME B1.1) threads. Pure geometry on the basic profile, no table is copied:
 *   100 % is a hole at the basic minor diameter of the internal thread, D - 1.0825 P (= D - 2 x 5/8 H, ISO 68-1 and ASME B1.1);
 *   percent = (D - drill) / (1.0825 P)                      unified basis
 *   percent = (D - drill) / (1.299 P)  (1.299 P = 1.5 H)    older tap-chart convention, lower figures for the same drill
 * The class limits of the hole come from the metric engine (internal class 6H and others) and from the printed Table 3A of ASME B1.1
 * (classes 1B, 2B, 3B); a drill inside them gives a thread within the tolerance of its minor diameter.
 */
import { parseMetric, findMetric, metricTap, H8, H8_OLD } from './metric-tap.js';

export const MM = 25.4;
export const BASES = { unified: H8, older: H8_OLD };
const um = (x) => Math.round(x * 1000 + 1e-9);
export const pctOf = (D, P, drill, k) => ((D - drill) / (k * P)) * 100;
/** diameter of the hole that leaves `pct` percent of the full thread */
export const drillFor = (D, P, pct, k) => D - (pct / 100) * k * P;

export const TARGETS = [50, 60, 65, 70, 75, 80, 85, 90, 100];

/**
 * ctx = {TM: createThread(...), TI: createInchThreads(...), LI: createInchLimits(...), Dr: createDrills(...)}
 * Returns {error} or a result object (see below).
 */
export function createEngagement({ TM, TI, LI, Dr }) {
  const isMetric = (text) => /^\s*m\s*\d/i.test(String(text));

  function resolveThread(text) {
    if (isMetric(text)) {
      const p = parseMetric(text);
      if (p.error) return p;
      let hit = findMetric(TM, p);
      if (!hit.length) {
        const sz = TM.sizes.find((s) => s.d === p.d);
        return { error: sz ? `M${p.d} is not listed with ${p.P !== null ? `a pitch of ${p.P} mm` : 'that thread kind'} in ISO 262. Listed pitches: ${TM.pitches(sz).join(', ')} mm.` : `M${p.d} is not a size selected in ISO 262 (M1 to M100).` };
      }
      let note = '';
      if (hit.length > 1) {
        if (p.P === null && p.kind === null) { const c = hit.find((h) => h.coarse); if (c) { hit = [c]; note = 'Coarse pitch assumed; write M10x1.25 for a fine pitch.'; } }
        if (hit.length > 1) return { error: `Several pitches fit (${hit.map((h) => h.P).join(', ')} mm). Write the pitch, for example M${p.d}x${hit[0].P}.` };
      }
      const h = hit[0];
      return { sys: 'metric', name: h.coarse ? `M${h.d}` : `M${h.d}×${h.P}`, D: h.d, P: h.P, note, d: h.d };
    }
    const p = TI.parse(text);
    if (p.error) return p;
    const hit = TI.find(p);
    if (!hit.length) return { error: `That thread is not in the standard series of ASME B1.1. ${TI.pitchesFor(p.D).length ? `Listed for this size: ${TI.pitchesFor(p.D).join(', ')}.` : ''}`.trim() };
    if (hit.length > 1) return { error: `Several pitches fit (${hit.map((h) => h.n).join(', ')} threads per inch). Write the pitch, for example ${p.D}-${hit[0].n}.` };
    const h = hit[0];
    return { sys: 'inch', name: `${h.name}-${h.n} ${h.series.join('/')}`, D: h.d * MM, P: MM / h.n, d: h.d, n: h.n, note: '' };
  }

  /** limits of the hole, in mm: {cls, min, max} or null */
  function holeLimits(t, cls) {
    if (t.sys === 'metric') {
      const r = metricTap(TM, Dr, t.d, t.P, cls || '6H');
      return r.error ? { error: r.error } : { cls: r.usedCls, requested: r.cls, min: r.minor.min, max: r.minor.max };
    }
    const c = (cls || '2B').toUpperCase();
    if (!['1B', '2B', '3B'].includes(c)) return { error: `"${cls}" is not an internal inch class (1B, 2B or 3B).` };
    const row = LI.get(t.d, t.n);
    const i = row && LI.int(row, c);
    return i ? { cls: c, requested: c, min: i.minmin * MM, max: i.minmax * MM } : null;
  }

  /**
   * threadText, drillText (bare numbers are mm for metric threads, inches for inch threads), target percent, basis 'unified'|'older', class text.
   */
  function analyze(threadText, drillText, target = 75, basis = 'unified', clsText = '') {
    const t = resolveThread(threadText);
    if (t.error) return t;
    const dp = Dr.parse(String(drillText), t.sys === 'metric' ? 'mm' : 'in');
    if (dp.error) return { error: dp.error };
    const k = BASES[basis] || H8;
    // number, letter and fractional drills are defined in inches (four decimals as printed), metric drills in millimetres
    const dmm = dp.designation && dp.designation.t !== 'm' ? dp.inch * MM : dp.mm;
    const tg = Number(target);
    if (!(tg > 0 && tg <= 100)) return { error: 'The wanted percent must be between 0 and 100.' };
    if (!(dmm < t.D)) return { error: `The drill (${dmm.toFixed(3)} mm) is not smaller than the thread (${t.D.toFixed(3)} mm): nothing is left to cut.` };
    const lim = holeLimits(t, clsText.trim());
    if (lim && lim.error) return lim;
    const res = {
      sys: t.sys, name: t.name, note: t.note, D: t.D, P: t.P, basis,
      drill: { mm: dmm, inch: dp.inch, designation: dp.designation || null },
      pct: pctOf(t.D, t.P, dmm, H8), pctOld: pctOf(t.D, t.P, dmm, H8_OLD),
      engaged: (t.D - dmm) / 2, full: 0.5412658774 * t.P, // thread height H1 = 5/8 H = 0.5413 P
      basicMinor: t.D - H8 * t.P,
      limits: lim, status: null, targetRows: [], want: null,
    };
    if (lim) {
      const u = um(dmm), lo = um(lim.min), hi = um(lim.max);
      res.status = u < lo ? 'below' : u > hi ? 'above' : 'inside';
    }
    res.targetRows = TARGETS.map((p) => ({ pct: p, unified: drillFor(t.D, t.P, p, H8), older: drillFor(t.D, t.P, p, H8_OLD) }));
    const ideal = drillFor(t.D, t.P, tg, k);
    const near = Dr.lookup(ideal, 1);
    res.want = { pct: tg, basis, ideal, near: near.error ? null : { below: near.below, above: near.above, exact: near.exact }, error: near.error || null };
    return res;
  }

  return { analyze, resolveThread, holeLimits };
}
