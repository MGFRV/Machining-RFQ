/*
 * ISO metric screw threads (M): basic dimensions and limits of size for any tolerance class of ISO 965-1:2013.
 *   Sizes and pitches: ISO 262:2023, Table 1.
 *   Basic profile: ISO 68-1 (H = 0.866025 P; d2 = d - 0.649519 P; D1 = d - 1.082532 P).
 *   Tolerances: ISO 965-1:2013 (fourth edition), Table 1 (fundamental deviations G, e, f, g; H and h are zero), Table 2 (T_D1, grades 4-8),
 *   Table 3 (T_d, grades 4, 6, 8), Table 4 (T_D2, grades 4-8), Table 5 (T_d2, grades 3-9), Table 6 (length groups S, N, L),
 *   Tables 7 and 8 (recommended classes).
 * The numbers were read from the page images of a licensed copy and cross-checked against the rules printed in the standard
 * (R40 series, grade ratios of Tables 10 to 13, formulas (1) to (18)) and against a second, independent reading (see test/thread.test.mjs).
 * Where the standard prints a dash (no tolerance, for instance 6H at pitches of 0.25 mm and finer) the result is an error that says so;
 * nothing is extrapolated. Pure functions, no DOM. Results are in millimetres rounded to 0.001.
 *
 * Class designation: external "6g", "6e", "4h", "5g6g" (pitch diameter grade + position, then crest diameter grade + position;
 * with one grade only, both use it); internal "6H", "5G", "5H6H" (pitch diameter first, minor diameter second).
 */

const GROUPS = { S: 'short', N: 'normal', L: 'long' };

export function createThread(data) {
  const round3 = (x) => Math.round(x * 1000 + 1e-9) / 1000;
  const um = (x) => Math.round(x * 1000 + 1e-9); // mm -> integer micrometres
  const mm = (u) => round3(u / 1000);
  const rangeOf = (arr, d) => arr.find((r) => d > r.from && d <= r.to);
  const pk = (P) => String(P);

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

  const dash = (what, grade, P, d) => ({ error: `ISO 965-1:2013 gives no ${what} of grade ${grade} for pitch ${P} mm${d !== undefined ? ` at diameter ${d} mm` : ''} (insufficient thread overlap or no such grade), so this class has no limits here.` });

  /** "6g", "5g6g", "4h" ... -> {pitchGrade, crestGrade, pos} or {error} */
  function parseExternal(cls) {
    const c = cls === 'g' || cls === 'h' ? `6${cls}` : cls;
    const m = /^([3-9])([efgh])(?:([4-8])\2)?$/.exec(String(c));
    if (!m) return { error: `"${cls}" is not an external tolerance class (for example 6g, 4h, 5g6g).` };
    const crestGrade = Number(m[3] || m[1]);
    if (![4, 6, 8].includes(crestGrade)) return { error: `The crest (major) diameter has grades 4, 6 and 8 only; "${cls}" needs grade ${crestGrade}. Write the crest grade explicitly, for example 5g6g.` };
    return { cls: c, pitchGrade: Number(m[1]), crestGrade, pos: m[2] };
  }
  /** "6H", "5H6H", "7G" ... -> {pitchGrade, minorGrade, pos} or {error} */
  function parseInternal(cls) {
    const c = cls === 'H' || cls === 'G' ? `6${cls}` : cls;
    const m = /^([4-8])([GH])(?:([4-8])\2)?$/.exec(String(c));
    if (!m) return { error: `"${cls}" is not an internal tolerance class (for example 6H, 5G, 5H6H).` };
    return { cls: c, pitchGrade: Number(m[1]), minorGrade: Number(m[3] || m[1]), pos: m[2] };
  }

  function external(d, P, b, cls) {
    const c = parseExternal(cls);
    if (c.error) return c;
    const fd = data.fd[pk(P)];
    if (!fd) return { error: `No data for pitch ${P}.` };
    const es = c.pos === 'h' ? 0 : fd[c.pos];
    if (es === undefined || es === null) return { error: `Tolerance position ${c.pos} is not defined for pitch ${P} mm in ISO 965-1:2013 (Table 1).` };
    const Td = data.Td[pk(P)] && data.Td[pk(P)][c.crestGrade];
    if (Td === undefined || Td === null) return dash('major diameter tolerance T_d', c.crestGrade, P);
    const r = rangeOf(data.Td2, d);
    const Td2 = r && r.by_P[pk(P)] && r.by_P[pk(P)][c.pitchGrade];
    if (Td2 === undefined || Td2 === null) return dash('pitch diameter tolerance T_d2', c.pitchGrade, P, d);
    const dMax = um(d) + es, d2Max = um(b.D2) + es;
    return { cls: c.cls, pitchGrade: c.pitchGrade, crestGrade: c.crestGrade, pos: c.pos, es, Td, Td2, major: { max: mm(dMax), min: mm(dMax - Td) }, pitch: { max: mm(d2Max), min: mm(d2Max - Td2) } };
  }

  function internal(d, P, b, cls) {
    const c = parseInternal(cls);
    if (c.error) return c;
    const fd = data.fd[pk(P)];
    if (!fd) return { error: `No data for pitch ${P}.` };
    const EI = c.pos === 'H' ? 0 : fd.G;
    const TD1 = data.TD1[pk(P)] && data.TD1[pk(P)][c.minorGrade];
    if (TD1 === undefined || TD1 === null) return dash('minor diameter tolerance T_D1', c.minorGrade, P);
    const r = rangeOf(data.TD2, d);
    const TD2 = r && r.by_P[pk(P)] && r.by_P[pk(P)][c.pitchGrade];
    if (TD2 === undefined || TD2 === null) return dash('pitch diameter tolerance T_D2', c.pitchGrade, P, d);
    const D2Min = um(b.D2) + EI, D1Min = um(b.D1) + EI;
    return { cls: c.cls, pitchGrade: c.pitchGrade, minorGrade: c.minorGrade, pos: c.pos, EI, TD1, TD2, pitch: { min: mm(D2Min), max: mm(D2Min + TD2) }, minor: { min: mm(D1Min), max: mm(D1Min + TD1) }, major: { min: mm(um(d) + EI) } };
  }

  /** limits for one size and a pair of classes (default 6g / 6H). Each side is an object or {error}. */
  function limits(d, P, ext = '6g', int = '6H') {
    const s = data.sizes.find((x) => x.d === d && (x.coarse === P || x.fine.includes(P)));
    if (!s) return { error: `M${d}×${P} is not a size selected in ISO 262.` };
    const b = basic(d, P);
    return { size: s, basic: b, external: external(d, P, b, ext), internal: internal(d, P, b, int) };
  }

  /** length groups of thread engagement (ISO 965-1:2013, Table 6): S up to s, N from s to n, L over n (mm) */
  function lengthGroups(d, P) {
    const r = rangeOf(data.len, d);
    const v = r && r.by_P[pk(P)];
    return v ? { S: { max: v[0] }, N: { min: v[0], max: v[1] }, L: { min: v[1] } } : null;
  }
  function groupOf(d, P, length) {
    const g = lengthGroups(d, P);
    if (!g || !(length > 0)) return null;
    return length <= g.S.max ? 'S' : length <= g.N.max ? 'N' : 'L';
  }

  /** Tables 7 and 8: [{cls, rank}] for kind 'internal'|'external', quality 'fine'|'medium'|'coarse', group S|N|L. rank 1 = first choice, 2 second, 3 third (in parentheses). */
  function recommended(kind, quality, group) {
    const t = data.classes[kind] && data.classes[kind][quality];
    return t && t[group] ? t[group].map(([cls, rank]) => ({ cls, rank })) : [];
  }
  /** every class named in Tables 7 and 8 */
  function listedClasses(kind) {
    const seen = new Set();
    for (const q of Object.values(data.classes[kind])) for (const g of Object.values(q)) for (const [cls] of g) seen.add(cls);
    return [...seen].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  }

  const pitches = (s) => (s.coarse ? [s.coarse] : []).concat(s.fine);
  const designation = (d, P, coarse) => (coarse ? `M${d}` : `M${d}×${P}`);
  return { basic, limits, pitches, designation, lengthGroups, groupOf, recommended, listedClasses, parseExternal, parseInternal, sizes: data.sizes, GROUPS };
}
