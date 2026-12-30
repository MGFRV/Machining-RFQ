/*
 * Roughness profile parameters from the definitions of ISO 4287:1997 (clause 4): Rp, Rv, Rz, Rt, Ra, Rq, Rsk, Rku, RSm, R\u0394q and Rmr(c),
 * computed from a measured profile you paste in. The profile is taken as piecewise linear between its points, so the integrals of the
 * definitions (mean of |Z|, Z\u00b2, Z\u00b3, Z\u2074, the material length at a level) are evaluated exactly, not by a sum of ordinates.
 *
 * What the page does not do: it does not filter. ISO 4287 defines the parameters on the roughness profile, which is the primary
 * profile after the profile filter (\u03bbs and \u03bbc of ISO 11562 / ISO 16610). Give it a profile that is already a roughness profile.
 */

/**
 * numbers from pasted text. Separators: space, tab, semicolon, newline; a comma separates numbers when the text also has a decimal
 * point or the line has three or more commas, else it is a decimal comma. Every line with one number is a height; every line with two
 * is x and z; lines with three or more are rows of heights.
 */
export function parseProfile(text) {
  const raw = String(text ?? '');
  const hasDot = /\d\.\d|\.\d/.test(raw);
  const lines = [];
  for (const l0 of raw.split(/\r?\n/)) {
    const l = l0.trim();
    if (!l) continue;
    const toks = l.split(/[\s;]+/).filter(Boolean).flatMap((t) => {
      if (!t.includes(',')) return [t];
      const parts = t.split(',');
      return hasDot || parts.length >= 3 ? parts.filter(Boolean) : [t.replace(',', '.')];
    });
    const vals = toks.map(Number);
    if (vals.some((q) => !Number.isFinite(q))) return { error: `Not a number in "${l.slice(0, 40)}". Paste one height per line, or x and z in two columns.` };
    lines.push(vals);
  }
  const counts = new Set(lines.map((q) => (q.length > 2 ? 3 : q.length)));
  if (counts.size > 1) return { error: 'Every line must have the same shape: one height, or x and z, or a row of heights.' };
  const kind = [...counts][0];
  let points;
  if (kind === 2) points = lines.map((q) => [q[0], q[1]]);
  else points = lines.flat().map((q) => [null, q]);
  if (!points || points.length < 8) return { error: 'The profile needs at least 8 points.' };
  return { points, hasX: kind === 2 };
}

const lerp = (a, b, t) => a + (b - a) * t;

/** [x, z] points on a regular or irregular grid -> arrays, with x increasing */
function toArrays(points, dx) {
  const x = [], z = [];
  points.forEach(([px, pz], i) => { x.push(px === null ? i * dx : px); z.push(pz); });
  for (let i = 1; i < x.length; i++) if (!(x[i] > x[i - 1])) return { error: 'The x values must increase.' };
  return { x, z };
}

/** cut the profile to [a, b], inserting interpolated end points */
function slice(x, z, a, b) {
  const X = [], Z = [];
  const at = (v) => { let i = 1; while (i < x.length - 1 && x[i] < v) i++; return lerp(z[i - 1], z[i], (v - x[i - 1]) / (x[i] - x[i - 1])); };
  X.push(a); Z.push(at(a));
  for (let i = 0; i < x.length; i++) if (x[i] > a + 1e-12 && x[i] < b - 1e-12) { X.push(x[i]); Z.push(z[i]); }
  X.push(b); Z.push(at(b));
  return { x: X, z: Z };
}

/** exact integrals over a piecewise linear z: \u222bz^k dx for k = 1..4 and \u222b|z| dx */
function integrals(x, z) {
  let i1 = 0, i2 = 0, i3 = 0, i4 = 0, ia = 0;
  for (let i = 1; i < x.length; i++) {
    const h = x[i] - x[i - 1], a = z[i - 1], b = z[i];
    i1 += h * (a + b) / 2;
    i2 += h * (a * a + a * b + b * b) / 3;
    i3 += h * (a ** 3 + a * a * b + a * b * b + b ** 3) / 4;
    i4 += h * (a ** 4 + a ** 3 * b + a * a * b * b + a * b ** 3 + b ** 4) / 5;
    if (a * b >= 0) ia += h * (Math.abs(a) + Math.abs(b)) / 2;
    else { const t = Math.abs(a) / (Math.abs(a) + Math.abs(b)); ia += (h * t * Math.abs(a)) / 2 + (h * (1 - t) * Math.abs(b)) / 2; }
  }
  return { i1, i2, i3, i4, ia };
}

/** segments of the profile above (+1) and below (-1) the mean line (z = 0): [{sign, x0, x1, h}] */
function segments(x, z) {
  const segs = [];
  let cur = null;
  const push = (sign, xa, xb, h) => {
    if (cur && cur.sign === sign) { cur.x1 = xb; cur.h = Math.max(cur.h, h); } else { cur = { sign, x0: xa, x1: xb, h }; segs.push(cur); }
  };
  for (let i = 1; i < x.length; i++) {
    const a = z[i - 1], b = z[i];
    if (a === 0 && b === 0) continue;
    if (a * b < 0) {
      const xc = lerp(x[i - 1], x[i], Math.abs(a) / (Math.abs(a) + Math.abs(b)));
      push(Math.sign(a), x[i - 1], xc, Math.abs(a)); push(Math.sign(b), xc, x[i], Math.abs(b));
    } else push(a !== 0 ? Math.sign(a) : Math.sign(b), x[i - 1], x[i], Math.max(Math.abs(a), Math.abs(b)));
  }
  return segs;
}

/** RSm: mean width of the profile elements, with the default discrimination of ISO 4287 (10 % of Rz in height, 1 % of the sampling length in width) */
function rsm(x, z, Rz, L) {
  let segs = segments(x, z);
  const minH = 0.1 * Rz, minW = 0.01 * L;
  let changed = true;
  while (changed && segs.length > 2) {
    changed = false;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.h < minH || s.x1 - s.x0 < minW) {
        // drop it and join its two neighbours (same sign)
        if (i > 0 && i < segs.length - 1) { segs[i - 1] = { sign: segs[i - 1].sign, x0: segs[i - 1].x0, x1: segs[i + 1].x1, h: Math.max(segs[i - 1].h, segs[i + 1].h) }; segs.splice(i, 2); }
        else segs.splice(i, 1);
        changed = true; break;
      }
    }
  }
  // elements: a peak and the valley next to it; width = length of the x axis they cover
  const widths = [];
  for (let i = 0; i + 1 < segs.length; i += 2) widths.push(segs[i + 1].x1 - segs[i].x0);
  return widths.length ? widths.reduce((a, b) => a + b, 0) / widths.length : null;
}

/** R\u0394q from the 7-point slope of ISO 4287 (3.2.9), for equally spaced ordinates only */
function rdq(z, dx) {
  const n = z.length;
  if (n < 8) return null;
  let s = 0, k = 0;
  for (let i = 3; i < n - 3; i++) {
    const d = (z[i + 3] - 9 * z[i + 2] + 45 * z[i + 1] - 45 * z[i - 1] + 9 * z[i - 2] - z[i - 3]) / (60 * dx);
    s += d * d; k++;
  }
  return Math.sqrt(s / k);
}

/** material ratio Rmr(c): share of the length where the profile is above the level c below the highest peak */
function materialRatio(x, z, c) {
  const level = Math.max(...z) - c;
  let len = 0;
  for (let i = 1; i < x.length; i++) {
    const h = x[i] - x[i - 1], a = z[i - 1] - level, b = z[i] - level;
    if (a >= 0 && b >= 0) len += h;
    else if (a > 0 || b > 0) len += h * (Math.max(a, b) / (Math.abs(a) + Math.abs(b)));
  }
  return len / (x[x.length - 1] - x[0]);
}

/**
 * v: { data: text, dx: spacing of the heights when there is one column, n: number of sampling lengths (default 1), mean: 'subtract' | 'asis', cut: level c for Rmr }
 */
export function analyze(v) {
  const p = parseProfile(v.data);
  if (p.error) return p;
  let dx = 1;
  if (!p.hasX) {
    dx = Number(String(v.dx ?? '').trim().replace(',', '.'));
    if (!(dx > 0)) return { error: 'The heights are one column: enter the spacing between them (for example 0.5 for 0.5 \u00b5m) to give the profile its length.' };
  }
  const a = toArrays(p.points, dx);
  if (a.error) return a;
  const n = Math.max(1, Math.min(10, Math.round(Number(v.n) || 1)));
  const L = a.x[a.x.length - 1] - a.x[0];
  const equal = a.x.every((xv, i) => i === 0 || Math.abs((xv - a.x[i - 1]) - (a.x[1] - a.x[0])) <= 1e-9 * Math.abs(a.x[1] - a.x[0]) + 1e-12);
  const secs = [];
  for (let k = 0; k < n; k++) {
    const lo = a.x[0] + (k * L) / n, hi = a.x[0] + ((k + 1) * L) / n;
    let { x, z } = slice(a.x, a.z, lo, hi);
    const l = hi - lo;
    let I = integrals(x, z);
    const mean = v.mean === 'asis' ? 0 : I.i1 / l;
    if (mean !== 0) { z = z.map((q) => q - mean); I = integrals(x, z); }
    const Rp = Math.max(...z), Rv = -Math.min(...z);
    const Rq = Math.sqrt(I.i2 / l);
    secs.push({
      lo, hi, mean, Rp, Rv, Rz: Rp + Rv, Ra: I.ia / l, Rq,
      Rsk: Rq > 0 ? (I.i3 / l) / Rq ** 3 : NaN, Rku: Rq > 0 ? (I.i4 / l) / Rq ** 4 : NaN,
      RSm: null, Rdq: null, x, z,
    });
    secs[k].RSm = rsm(x, z, secs[k].Rz, l);
    if (equal && n === 1) secs[k].Rdq = rdq(z, a.x[1] - a.x[0]);
    else if (equal) { const i0 = a.x.findIndex((xv) => xv >= lo - 1e-9), i1 = a.x.findIndex((xv) => xv > hi + 1e-9); const part = a.z.slice(i0, i1 < 0 ? undefined : i1); secs[k].Rdq = rdq(part.map((q) => q - mean), a.x[1] - a.x[0]); }
  }
  const avg = (key) => { const vals = secs.map((s) => s[key]).filter((q) => q !== null && Number.isFinite(q)); return vals.length ? vals.reduce((s, q) => s + q, 0) / vals.length : null; };
  const allZ = secs.flatMap((s) => s.z);
  const out = {
    points: a.z.length, length: L, n, equal, mean: v.mean === 'asis' ? 'asis' : 'subtract',
    Rp: avg('Rp'), Rv: avg('Rv'), Rz: avg('Rz'), Rt: Math.max(...secs.map((s) => s.Rp)) + Math.max(...secs.map((s) => s.Rv)),
    Ra: avg('Ra'), Rq: avg('Rq'), Rsk: avg('Rsk'), Rku: avg('Rku'), RSm: avg('RSm'), Rdq: avg('Rdq'),
    sections: secs.map(({ x, z, ...rest }) => rest),
  };
  const cut = String(v.cut ?? '').trim();
  if (cut !== '') {
    const c = Number(cut.replace(',', '.'));
    if (!(c >= 0)) return { error: 'The level c for Rmr must be a number from 0 up, measured down from the highest peak.' };
    out.cut = c;
    out.Rmr = secs.map((s) => materialRatio(s.x, s.z, c)).reduce((s, q) => s + q, 0) / secs.length;
  }
  return out;
}
