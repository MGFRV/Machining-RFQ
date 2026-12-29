/*
 * ISO metric screw threads (M): selected sizes, basic dimensions and limits of size for tolerance classes 6g/6h (external) and 6H/6G (internal).
 *   Sizes and pitches: ISO 262:2023, Table 1.
 *   Basic profile: ISO 68-1 (H = 0.866025 P; d2 = d - 0.649519 P; D1 = d - 1.082532 P).
 *   Tolerances (grade 6) and fundamental deviations: ISO 965-1 (T_d, T_D1, T_d2, T_D2, positions g, h, G, H).
 * The numbers were transcribed by the author from licensed copies; the basic-profile formulas were verified against 35 printed
 * limit values (see test/thread.test.mjs). Normal length of engagement, medium tolerance class. Pure functions, no DOM.
 * All results are in micrometres internally and returned in millimetres rounded to 0.001.
 */

export function createThread(data) {
  const byP = (obj, P) => obj[String(P)];
  const rangeOf = (arr, d) => arr.find((r) => (d > r.from && d <= r.to) || (r.from === 1 && d >= 1 && d <= r.to));
  const round3 = (x) => Math.round(x * 1000 + 1e-9) / 1000;
  const um = (x) => Math.round(x * 1000 + 1e-9); // mm -> integer micrometres

  function designation(d, P, coarse) { return coarse ? `M${d}` : `M${d}×${P}`; }

  function basic(d, P) {
    return {
      d, P,
      D2: round3(d - 0.649519 * P), // pitch diameter
      D1: round3(d - 1.082532 * P), // minor diameter of the internal thread
      H: round3(0.866025 * P),
      h3: round3(0.613435 * P), // thread depth of the external thread
      H1: round3(0.541266 * P), // thread depth of the internal thread
    };
  }

  /** limits for one size: external class 6g or 6h, internal class 6H or 6G */
  function limits(d, P, ext = 'g', int = 'H') {
    const s = data.sizes.find((x) => x.d === d && (x.coarse === P || x.fine.includes(P)));
    if (!s) return { error: `M${d}×${P} is not a size selected in ISO 262.` };
    const b = basic(d, P);
    const g = byP(data.g, P);
    const Td = byP(data.Td6, P);
    const TD1 = byP(data.TD1_6, P);
    const r5 = rangeOf(data.Td2_6, d), r6 = rangeOf(data.TD2_6, d);
    const Td2 = r5 && r5.by_P[String(P)];
    const TD2 = r6 && r6.by_P[String(P)];
    if (g === undefined || Td === undefined || TD1 === undefined || !Td2 || !TD2) return { error: 'No tolerance data for this size.' };
    const es = ext === 'g' ? -g : 0; // external fundamental deviation, um
    const EI = int === 'G' ? g : 0; // internal fundamental deviation, um
    const mm = (u) => round3(u / 1000);
    const dMax = um(d) + es, d2Max = um(b.D2) + es;
    const D2Min = um(b.D2) + EI, D1Min = um(b.D1) + EI;
    return {
      size: s, basic: b, ext, int,
      external: {
        major: { max: mm(dMax), min: mm(dMax - Td) },
        pitch: { max: mm(d2Max), min: mm(d2Max - Td2) },
        es, Td, Td2,
      },
      internal: {
        pitch: { min: mm(D2Min), max: mm(D2Min + TD2) },
        minor: { min: mm(D1Min), max: mm(D1Min + TD1) },
        major: { min: mm(um(d) + EI) },
        EI, TD1, TD2,
      },
    };
  }

  const pitches = (s) => (s.coarse ? [s.coarse] : []).concat(s.fine);
  return { basic, limits, pitches, designation, sizes: data.sizes };
}
