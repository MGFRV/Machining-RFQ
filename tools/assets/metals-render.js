import { monthIndex, monthLabel } from './metals.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fmt = (v, digits) => {
  const [i, d] = Math.abs(v).toFixed(digits).split('.');
  return `${v < 0 ? '-' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${d ? '.' + d : ''}`;
};
export const fmtPct = (p) => {
  if (p === null || p === undefined) return '\u2013';
  const r = Math.round(Math.abs(p) * 10) / 10;
  return `${r === 0 ? '' : p > 0 ? '+' : '\u2212'}${r.toFixed(1)} %`;
};
const cls = (p) => (p === null || p === undefined || Math.round(Math.abs(p) * 10) === 0 ? '' : p > 0 ? ' up' : ' down');
const money = (v, u) => (u.short === 'index' ? fmt(v, u.digits) : `$${fmt(v, u.digits)}`);

function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

/** Line chart as inline SVG. Width is fluid (viewBox), text is sized for a phone. */
export function chartSvg(r) {
  const W = 480, H = 300, L = 56, R = 14, T = 14, B = 30;
  const pts = r.win;
  const vals = pts.map((p) => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi === lo) { hi += 1; lo -= 1; }
  const step = niceStep((hi - lo) / 4);
  const y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
  const i0 = monthIndex(pts[0].m), i1 = monthIndex(pts[pts.length - 1].m);
  const X = (m) => L + ((monthIndex(m) - i0) / Math.max(1, i1 - i0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  let grid = '';
  for (let v = y0; v <= y1 + step / 2; v += step) {
    grid += `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#D5D1CB" stroke-width="1"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="13" fill="#4a453d">${fmt(v, digits)}</text>`;
  }
  const span = i1 - i0 + 1;
  const stepM = [1, 3, 6, 12, 24, 60].find((s) => span / s <= 6) || 120;
  let xl = '';
  for (let k = i0; k <= i1; k++) {
    const m = `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
    if (stepM >= 12 ? (k % 12 === 0 && (Math.floor(k / 12)) % (stepM / 12) === 0) : k % stepM === 0) {
      const x = X(m);
      if (x < L - 1 || x > W - R + 1) continue;
      xl += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${H - B}" y2="${H - B + 5}" stroke="#665F57"/><text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="13" fill="#4a453d">${stepM >= 12 ? m.slice(0, 4) : `${monthLabel(m).slice(0, 3)} ${m.slice(2, 4)}`}</text>`;
    }
  }
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.m).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  const title = `${r.name}, ${r.unit.label}, monthly average, ${monthLabel(pts[0].m)} to ${monthLabel(last.m)}`;
  const desc = `Line chart. From ${money(pts[0].v, r.unit)} in ${monthLabel(pts[0].m)} to ${money(last.v, r.unit)} in ${monthLabel(last.m)}. Highest ${money(r.winHi.v, r.unit)} in ${monthLabel(r.winHi.m)}, lowest ${money(r.winLo.v, r.unit)} in ${monthLabel(r.winLo.m)}. The values are in the table below.`;
  return `<svg class="metal-chart" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="mc-t mc-d" xmlns="http://www.w3.org/2000/svg"><title id="mc-t">${esc(title)}</title><desc id="mc-d">${esc(desc)}</desc>${grid}${xl}<path d="${d}" fill="none" stroke="#0A1930" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(last.m).toFixed(1)}" cy="${Y(last.v).toFixed(1)}" r="4" fill="#0A1930"/></svg>`;
}

export function renderMetal(r) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const u = r.unit;
  const per = r.isIndex ? '' : ` <span>${esc(u.label.replace('US$ ', ''))}</span>`;
  const note = r.isIndex ? 'This is a price index (1982 = 100), not a price per ton.' : 'Monthly average of the London Metal Exchange settlement price, nominal US dollars.';
  const prelim = r.isIndex ? ' <span class="metal-flag">latest months are preliminary</span>' : '';
  const estim = !r.isIndex ? `<p class="metal-estim">Use the raw-metal price per kg in the <a href="/tools/machining-cost-estimator/?price=${(r.last.raw / 1000).toFixed(2)}">machining cost estimator</a> (field "Material price per kg"). Stock from a supplier costs more than the metal: add their premium.</p>` : '';
  const rows = r.table.map((p) => `<tr><th scope="row">${esc(monthLabel(p.m))}</th><td>${money(p.v, u)}</td><td class="${cls(p.mom).trim()}">${fmtPct(p.mom)}</td></tr>`).join('');
  return `<div class="metal-summary">
  <div class="metal-now"><div class="metal-label">${esc(r.name)}, ${esc(monthLabel(r.last.m))} (monthly average)</div><div class="metal-value">${money(r.last.v, u)}${per}${prelim}</div><p class="metal-note">${esc(note)}</p></div>
  <dl class="metal-facts">
    <div><dt>vs ${esc(r.prev ? monthLabel(r.prev.m) : 'previous month')}</dt><dd class="${cls(r.mom).trim()}">${fmtPct(r.mom)}</dd></div>
    <div><dt>vs ${esc(r.yearAgo ? monthLabel(r.yearAgo.m) : 'a year ago')}</dt><dd class="${cls(r.yoy).trim()}">${fmtPct(r.yoy)}</dd></div>
    <div><dt>12-month high</dt><dd>${money(r.hi12.v, u)} <small>${esc(monthLabel(r.hi12.m))}</small></dd></div>
    <div><dt>12-month low</dt><dd>${money(r.lo12.v, u)} <small>${esc(monthLabel(r.lo12.m))}</small></dd></div>
  </dl>
</div>
${estim}
<figure class="metal-fig">${chartSvg(r)}<figcaption>${esc(r.name)}, ${esc(u.label)}: ${esc(monthLabel(r.win[0].m))} to ${esc(monthLabel(r.last.m))}, ${fmtPct(r.winChange)} over the period; high ${money(r.winHi.v, u)} (${esc(monthLabel(r.winHi.m))}), low ${money(r.winLo.v, u)} (${esc(monthLabel(r.winLo.m))}).</figcaption></figure>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Month</th><th scope="col">${esc(u.label)}</th><th scope="col">Change on previous month</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="metal-src">Source: ${esc(r.source.name)}${r.source.updated ? `, published ${esc(r.source.updated)}` : ''}. ${r.source.license ? `Licence ${esc(r.source.license)}. ` : ''}Checked by our server ${esc(r.retrieved || '')}.</p>`;
}

export function renderOverview(rows) {
  const price = rows.filter((x) => x.kind === 'price');
  const idx = rows.filter((x) => x.kind === 'index');
  const body = price.map((x) => `<tr><th scope="row">${esc(x.name)}</th><td>${esc(monthLabel(x.month))}</td><td>$${fmt(x.tonne, 0)}</td><td>$${fmt(x.kg, 2)}</td><td>$${fmt(x.lb, 3)}</td><td class="${cls(x.mom).trim()}">${fmtPct(x.mom)}</td><td class="${cls(x.yoy).trim()}">${fmtPct(x.yoy)}</td></tr>`).join('');
  const steel = idx.map((x) => `<tr><th scope="row">${esc(x.name)}</th><td>${esc(monthLabel(x.month))}</td><td colspan="3">index ${fmt(x.tonne, 1)} (1982 = 100)</td><td class="${cls(x.mom).trim()}">${fmtPct(x.mom)}</td><td class="${cls(x.yoy).trim()}">${fmtPct(x.yoy)}</td></tr>`).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Metal</th><th scope="col">Month</th><th scope="col">US$ per tonne</th><th scope="col">US$ per kg</th><th scope="col">US$ per lb</th><th scope="col">vs previous month</th><th scope="col">vs a year ago</th></tr></thead><tbody>${body}${steel}</tbody></table></div>`;
}
