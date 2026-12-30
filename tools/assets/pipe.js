/*
 * Welded and seamless wrought steel pipe, ASME B36.10M-2022: nominal sizes (NPS / DN), outside diameters, wall thicknesses,
 * schedule numbers and plain end weights (masses). Shared by the browser, the build and the tests.
 *
 * Data: tools/data/pipe-b3610.json is Table 2-1 of the standard. The weights in the table are calculated values (section 6):
 *   W = 10.69 (D - t) t        lb/ft, D and t in inches
 *   W = 0.0246615 (D - t) t    kg/m,  D and t in millimetres
 * Both are the weight of a steel tube of density 7850 kg/m3: 0.0246615 = pi x 7850 / 1e6. The engine uses the printed table
 * values for a standard size and the equation for everything else (a custom diameter and wall, another material).
 */

export const MM_PER_IN = 25.4;
export const LB_FT_COEF = 10.69;
export const KG_M_COEF = 0.0246615;
export const STEEL_DENSITY = 7850; // kg/m3, the density the two coefficients stand for
export const LB_PER_KG = 1 / 0.45359237;
export const M_PER_FT = 0.3048;
export const L_PER_US_GAL = 3.785411784;

/** half-up rounding to d decimals (the way a table is rounded), robust against binary noise */
export const round = (x, d) => {
  const f = 10 ** d;
  return Math.floor(x * f + 0.5 + 1e-9) / f;
};

/** plain end weight in lb/ft from D and t in inches, unrounded */
export const lbPerFt = (D, t) => LB_FT_COEF * (D - t) * t;
/** plain end mass in kg/m from D and t in millimetres, unrounded */
export const kgPerM = (D, t) => KG_M_COEF * (D - t) * t;

const parseNps = (s) => {
  s = s.trim();
  let m = /^(\d+)[\s-]+(\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = /^(\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[1]) / Number(m[2]);
  return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};

const dec = (v) => {
  const s = String(v ?? '').trim().replace(',', '.');
  return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};

export function createPipe(data) {
  const rows = data.rows.map(([dn, odIn, odMm, tIn, tMm, lbFt, kgM, ident, sched]) => ({ dn, odIn, odMm, tIn, tMm, lbFt, kgM, ident, sched }));
  const byDn = new Map();
  for (const r of rows) {
    if (!byDn.has(r.dn)) byDn.set(r.dn, []);
    byDn.get(r.dn).push(r);
  }
  const sizes = [...byDn.entries()].sort((a, b) => a[0] - b[0]).map(([dn, rs]) => {
    rs.sort((a, b) => a.tIn - b.tIn);
    const label = data.nps[String(dn)];
    return { dn, nps: label, npsValue: parseNps(label), odIn: rs[0].odIn, odMm: rs[0].odMm, rows: rs };
  });
  const noteOf = (r) => (data.notes || []).filter((n) => n.dn === r.dn && Math.abs(n.t_in - r.tIn) < 1e-9);

  /** a size from text: "2", "NPS 2", "1 1/2", "1-1/2", "3/4", "2.5" are NPS; "DN 50" is DN */
  function findSize(text) {
    let s = String(text ?? '').trim().toLowerCase().replace(/["\u201d]/g, '').replace(/\s*(inch(es)?|in)$/, '').trim();
    if (!s) return null;
    let m = /^dn\s*(\d+)$/.exec(s);
    if (m) return sizes.find((z) => z.dn === Number(m[1])) || null;
    s = s.replace(/^nps\s*/, '');
    const v = parseNps(s);
    if (!Number.isFinite(v)) return null;
    return sizes.find((z) => Math.abs(z.npsValue - v) < 1e-9) || null;
  }

  /** tags a row carries: "STD", "XS", "XXS" and the schedule number, as text */
  const tags = (r) => [r.ident, r.sched ? String(r.sched) : ''].filter(Boolean);
  /** a wall of a size by schedule number, STD / XS / XXS, or by its thickness ("0.154 in", "3.91 mm"); null when the size has none */
  function pickWall(size, token) {
    let t = String(token ?? '').trim().toUpperCase().replace(/^SCH(EDULE)?\.?\s*/, '').replace(/\s+/g, '');
    if (t === 'STANDARD') t = 'STD';
    if (t === 'EXTRASTRONG') t = 'XS';
    if (t === 'DOUBLEEXTRASTRONG') t = 'XXS';
    if (!t) return null;
    const w = /^(\d*\.?\d+)(IN|MM)$/.exec(t); // a wall thickness: 0.154 in, 3.91 mm
    if (w) return size.rows.find((r) => (w[2] === 'IN' ? Math.abs(r.tIn - Number(w[1])) < 0.0005 + 1e-9 : Math.abs(r.tMm - Number(w[1])) < 0.005 + 1e-9)) || null;
    return size.rows.find((r) => tags(r).includes(t)) || null;
  }
  const labelOf = (r) => [r.ident, r.sched ? `Sch ${r.sched}` : ''].filter(Boolean).join(' / ') || 'no designation';
  const available = (size) => size.rows.filter((r) => r.ident || r.sched).map((r) => labelOf(r)).join(', ');

  /** geometry and weights of one pipe; D and t in mm */
  function geometry(Dmm, tmm, factor) {
    const dI = Dmm - 2 * tmm;
    const metal = (Math.PI / 4) * (Dmm * Dmm - dI * dI);
    const flow = (Math.PI / 4) * dI * dI;
    const volLm = flow / 1000; // mm2 x 1 m = mm2 x 1000 mm = mm3 -> / 1e6 = L: mm2 / 1000 gives L per m
    return { idMm: dI, idIn: dI / MM_PER_IN, metalMm2: metal, flowMm2: flow, volLm, galFt: (volLm * M_PER_FT) / L_PER_US_GAL, surfaceM2m: (Math.PI * Dmm) / 1000, factor };
  }

  /**
   * v: { mode: 'std' | 'custom', val, sched, od, wall, unit: 'mm' | 'in', length, lunit: 'm' | 'ft', rho }
   * Returns { error } or { kind: 'size', size } (a size without a schedule) or { kind: 'pipe', ... }.
   */
  function analyze(v) {
    const mode = v.mode === 'custom' ? 'custom' : 'std';
    let rho = STEEL_DENSITY;
    if (String(v.rho ?? '').trim() !== '') {
      rho = dec(v.rho);
      if (!(rho > 0)) return { error: 'Enter the density in kg/m\u00b3 (steel is 7850), or leave the field empty.' };
    }
    let length = null;
    if (String(v.length ?? '').trim() !== '') {
      length = dec(v.length);
      if (!(length > 0)) return { error: 'Enter the length as a positive number, or leave it empty.' };
    }
    const lengthM = length === null ? null : v.lunit === 'ft' ? length * M_PER_FT : length;
    let Dmm, tmm, row = null, size = null, notes = [];
    if (mode === 'std') {
      size = findSize(v.val);
      if (!size) return { error: 'Enter a nominal pipe size: 2, 1 1/2, 3/4, NPS 6 or DN 50.' };
      if (String(v.sched ?? '').trim() === '') return { kind: 'size', size };
      row = pickWall(size, v.sched);
      if (!row) return { error: `NPS ${size.nps} (DN ${size.dn}) has no "${String(v.sched).trim()}" in ASME B36.10M. Its walls are: ${available(size) || 'listed without a designation'}.` };
      Dmm = row.odMm; tmm = row.tMm;
      notes = noteOf(row);
    } else {
      const unit = v.unit === 'in' ? 'in' : 'mm';
      const D = dec(v.od), t = dec(v.wall);
      if (!(D > 0)) return { error: 'Enter the outside diameter as a positive number.' };
      if (!(t > 0)) return { error: 'Enter the wall thickness as a positive number.' };
      Dmm = unit === 'in' ? D * MM_PER_IN : D;
      tmm = unit === 'in' ? t * MM_PER_IN : t;
      if (!(2 * tmm < Dmm)) return { error: 'The wall must be less than half the outside diameter.' };
    }
    const g = geometry(Dmm, tmm, rho / STEEL_DENSITY);
    const factor = rho / STEEL_DENSITY;
    // standard size: the printed table values; anything else: the equations, rounded to 0.01 like the table
    const kgSteel = row ? row.kgM : round(kgPerM(Dmm, tmm), 2);
    const lbSteel = row ? row.lbFt : round(lbPerFt(Dmm / MM_PER_IN, tmm / MM_PER_IN), 2);
    const kgM = kgSteel * factor, lbFt = lbSteel * factor;
    const exactKg = kgPerM(Dmm, tmm) * factor;
    return {
      kind: 'pipe', mode, size, row, notes, odMm: Dmm, odIn: Dmm / MM_PER_IN, tMm: tmm, tIn: tmm / MM_PER_IN, ...g,
      rho, factor, kgM, lbFt, exactKgM: exactKg, lengthM,
      totalKg: lengthM === null ? null : kgM * lengthM,
      totalLb: lengthM === null ? null : lbFt * (lengthM / M_PER_FT),
    };
  }

  return { rows, sizes, findSize, pickWall, labelOf, tags, available, geometry, analyze, notes: data.notes || [] };
}
