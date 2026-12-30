/*
 * Tap drill for ISO metric threads (M): the drills of the drill size chart whose diameter lies inside the minor-diameter limits D1
 * of the internal thread. Nothing is copied from a tap chart: the limits come from the ISO 965-1:2013 engine (thread.js, any internal
 * class: 6H, 7H, 5H, 6G...) and the drill diameters from the drill engine (drills.js, ASME B94.11M).
 * Percent of full thread = (d - drill) / (1.0825 P): 100 % is a hole at the basic minor diameter D1 = d - 1.0825 P (ISO 68-1 profile).
 * The older tap-chart convention (100 % at d - 1.299 P) gives lower percentages for the same drill; both are returned.
 * Pure functions, no DOM.
 */
export const H8 = 1.0825317547; // d - D1 = 2 x 5/8 H = 1.25 H = 1.0825 P
export const H8_OLD = 1.299038106; // 1.5 H = 1.299 P, the basis of many older tap charts

export const percentMetric = (d, P, drill) => ((d - drill) / (H8 * P)) * 100;
export const percentMetricOld = (d, P, drill) => ((d - drill) / (H8_OLD * P)) * 100;

const um = (x) => Math.round(x * 1000 + 1e-9);

/** "M10", "M10x1.25", "10 x 1,5", "M10 fine" -> {d, P|null, kind|null} or {error} */
export function parseMetric(text) {
  const s = String(text).trim().replace(/,/g, '.').replace(/\s+/g, ' ');
  if (!s) return { error: 'Enter a metric thread, for example M10, M10x1.25 or M8x1.' };
  const m = /^(?:m\s*)?(\d+(?:\.\d+)?)\s*(?:[x×*\-]\s*(\d+(?:\.\d+)?))?\s*(coarse|fine)?$/i.exec(s);
  if (!m) return { error: 'Not understood. Try M10, M10x1.25, M8x1 or just 12.' };
  const d = Number(m[1]);
  if (!(d > 0)) return { error: 'The diameter must be greater than zero.' };
  return { d, P: m[2] === undefined ? null : Number(m[2]), kind: m[3] ? m[3].toLowerCase() : null };
}

/**
 * Drills for one size. T = createThread(...), Dr = createDrills(...), cls = internal class (default 6H).
 * Where ISO 965-1 prints no such class for the pitch (dash), the finer class 5H, then 4H is used and `usedCls` says so.
 * Returns {size, d, P, coarse, cls, usedCls, basic, internal, minor:{min,max}, list:[{g, pct, pctOld}], near} or {error}.
 */
export function metricTap(T, Dr, d, P, cls = '6H') {
  const pc = T.parseInternal(cls);
  if (pc.error) return pc;
  const tryOrder = [pc.cls, ...['5H', '4H'].filter((c) => c !== pc.cls && pc.cls === '6H')];
  let internal = null, used = null, firstErr = null, res = null;
  for (const c of tryOrder) {
    const r = T.limits(d, P, '6g', c);
    if (r.error) return r;
    if (!r.internal.error) { internal = r.internal; used = c; res = r; break; }
    if (!firstErr) firstErr = r.internal;
  }
  if (!internal) return firstErr;
  const lo = um(internal.minor.min), hi = um(internal.minor.max);
  const list = Dr.groups
    .filter((g) => { const u = um(g.mm); return u >= lo && u <= hi; })
    .map((g) => ({ g, pct: percentMetric(d, P, g.mm), pctOld: percentMetricOld(d, P, g.mm) }));
  const mid = (internal.minor.min + internal.minor.max) / 2;
  const near = list.length ? null : Dr.lookup(mid, 1);
  return { size: res.size, d, P, coarse: res.size.coarse === P, cls: pc.cls, usedCls: used, basic: res.basic, internal, minor: internal.minor, list, near };
}

/** All listed (d, P) combinations of ISO 262 that match a parsed text. */
export function findMetric(T, p) {
  const out = [];
  for (const s of T.sizes) {
    if (s.d !== p.d) continue;
    for (const P of T.pitches(s)) {
      if (p.P !== null && P !== p.P) continue;
      if (p.kind === 'coarse' && P !== s.coarse) continue;
      if (p.kind === 'fine' && P === s.coarse) continue;
      out.push({ d: s.d, P, coarse: P === s.coarse });
    }
  }
  return out;
}
