/*
 * Engine of the metal prices page. Input: the data object of tools/data/metals-monthly.json (or what the pm-metals Worker serves):
 * monthly series since 2000. Output: latest value, changes, highs and lows, the chart window and a table. Pure functions.
 * Prices are monthly averages in nominal US dollars per metric ton; the steel series is a price INDEX (1982 = 100), not a price.
 */
export const LB_PER_TONNE = 1000 / 0.45359237; // 1 lb = 0.45359237 kg exactly
export const UNITS = {
  tonne: { label: 'US$ per tonne', short: '$/t', per: 1, digits: 0 },
  kg: { label: 'US$ per kg', short: '$/kg', per: 1 / 1000, digits: 2 },
  lb: { label: 'US$ per lb', short: '$/lb', per: 1 / LB_PER_TONNE, digits: 3 },
};
export const INDEX_UNIT = { label: 'index, 1982 = 100', short: 'index', per: 1, digits: 1 };
export const PERIODS = [['1', '1 year'], ['3', '3 years'], ['5', '5 years'], ['10', '10 years'], ['20', '20 years'], ['all', 'Since 2000']];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthIndex = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
export const monthLabel = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const pct = (a, b) => (b ? (a / b - 1) * 100 : null);

export function createMetals(data) {
  const byId = new Map(data.series.map((s) => [s.id, s]));
  const ids = data.series.map((s) => s.id);

  function analyze({ metal = 'copper', unit = 'tonne', years = '10' } = {}) {
    const s = byId.get(metal);
    if (!s) return { error: 'Choose a metal from the list.' };
    const isIndex = s.kind === 'index';
    const u = isIndex ? INDEX_UNIT : (UNITS[unit] || UNITS.tonne);
    const pts = s.points.map(([m, v]) => ({ m, raw: v, v: v * u.per }));
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2] || null;
    const yearAgo = pts.find((p) => monthIndex(p.m) === monthIndex(last.m) - 12) || null;
    const last12 = pts.filter((p) => monthIndex(p.m) > monthIndex(last.m) - 12);
    const y = years === 'all' ? Infinity : Math.max(1, Number(years) || 10);
    const win = pts.filter((p) => monthIndex(p.m) > monthIndex(last.m) - y * 12);
    const ext = (arr, cmp) => arr.reduce((a, p) => (cmp(p.v, a.v) ? p : a), arr[0]);
    return {
      id: s.id, name: s.name, kind: s.kind, desc: s.desc, unit: u, isIndex,
      source: data.sources[s.source], retrieved: data.retrieved,
      last, prev, yearAgo,
      mom: prev ? pct(last.v, prev.v) : null,
      yoy: yearAgo ? pct(last.v, yearAgo.v) : null,
      hi12: ext(last12, (a, b) => a > b), lo12: ext(last12, (a, b) => a < b),
      win, winFirst: win[0], winChange: pct(last.v, win[0].v), winHi: ext(win, (a, b) => a > b), winLo: ext(win, (a, b) => a < b),
      table: last12.slice().reverse().map((p, i, arr) => ({ ...p, mom: arr[i + 1] ? pct(p.v, arr[i + 1].v) : null })),
      years: years === 'all' ? 'all' : String(y),
    };
  }

  function overview() {
    return ids.map((id) => {
      const s = byId.get(id);
      const a = analyze({ metal: id, unit: 'tonne', years: '1' });
      return { id, name: s.name, kind: s.kind, month: a.last.m, tonne: a.last.raw, kg: a.last.raw * UNITS.kg.per, lb: a.last.raw * UNITS.lb.per, mom: a.mom, yoy: a.yoy };
    });
  }

  return { ids, analyze, overview, series: (id) => byId.get(id), latestMonth: () => ids.map((id) => byId.get(id).points.at(-1)[0]).sort().at(-1) };
}

/** The newer of two data objects (by latest month, then by retrieval date). */
export function newer(a, b) {
  const ok = (d) => !!(d && Array.isArray(d.series) && d.series.length);
  if (!ok(b)) return ok(a) ? a : null;
  if (!ok(a)) return b;
  const last = (d) => d.series.map((s) => s.points.at(-1)[0]).sort().at(-1);
  const ka = `${last(a)}|${(a && a.retrieved) || ''}`, kb = `${last(b)}|${(b && b.retrieved) || ''}`;
  return kb > ka ? b : a;
}
