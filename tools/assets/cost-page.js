import { mount, guard, num } from './calc-ui.js';
import { partNow } from './part-browser.js';
import { estimate, breaks, renderEstimate, fmtMoney } from './cost.js';

const o = (v) => (String(v).trim() === '' ? 0 : num(v));
export const COST_IDS = ['qty', 'cur', 'blank', 'part', 'density', 'price', 'scrap', 'mrr', 'farea', 'frate', 'handling', 'inspect', 'setup', 'prog', 'rate', 'outside', 'margin'];

export function costInput(v) {
  return { qty: num(v.qty), blankCm3: num(v.blank), partCm3: num(v.part), density: num(v.density), pricePerKg: o(v.price), scrapPct: o(v.scrap), mrr: num(v.mrr), finishAreaCm2: o(v.farea), finishRate: o(v.frate), handlingMin: o(v.handling), inspectionMin: o(v.inspect), setupH: o(v.setup), programH: o(v.prog), rate: num(v.rate), outsideCost: o(v.outside), marginPct: o(v.margin) };
}

export function breaksHtml(i, cur) {
  const rows = breaks(i).filter((b) => !b.error);
  if (!rows.length) return '';
  return `<h3>Price per part by quantity</h3><div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Quantity</th>${rows.map((b) => `<th scope="col">${b.qty}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">Per part</th>${rows.map((b) => `<td>${cur}${fmtMoney(b.price)}</td>`).join('')}</tr><tr><th scope="row">Batch total</th>${rows.map((b) => `<td>${cur}${fmtMoney(b.total)}</td>`).join('')}</tr></tbody></table></div>`;
}

/** Start from "My part": quantity, volumes, density, material price, rate. Numbers already in the address win (they came from a link). */
function fillFromPart() {
  const params = new URLSearchParams(location.search), d = partNow().data, filled = [];
  const set = (id, v, label) => { const el = document.getElementById(id); if (el && v !== undefined && !params.has(id)) { el.value = String(Number.isFinite(v) ? Number(v.toPrecision(6)) : v); filled.push(label); } };
  set('qty', d.qty, 'quantity'); set('blank', d.blankVolume, 'blank volume'); set('part', d.partVolume, 'finished part volume'); set('density', d.density, 'density');
  set('price', d.pricePerKg, 'material price'); set('rate', d.rate, 'shop rate'); set('cur', d.currency, 'currency');
  const form = document.getElementById('calc');
  if (filled.length && form) form.insertAdjacentHTML('beforebegin', `<p class="part-note">Filled from <a href="/part/">your part</a>: ${filled.join(', ')}. Change anything you like.</p>`);
}

if (typeof document !== 'undefined') guard(() => {
  fillFromPart();
  mount({
    ids: COST_IDS,
    part: ({ i, r }, v) => ({ data: { qty: i.qty, blankVolume: i.blankCm3, partVolume: i.partCm3, density: i.density, pricePerKg: i.pricePerKg || null, rate: num(v.rate), currency: v.cur }, result: { slug: 'machining-cost-estimator', title: 'Machining cost estimate', summary: `${v.cur}${fmtMoney(r.perPart.price)} per part at ${r.qty} pcs, from my own rates` } }),
    compute: (v) => { const i = costInput(v); const r = estimate(i); return { i, r, error: r.error }; }, // error at the top level lets calc-ui hide the RFQ link
    render: ({ i, r }, v) => `${renderEstimate(r, v.cur)}${r.error ? '' : breaksHtml(i, v.cur)}`,
    rfq: ({ i, r }, v) => ({ subject: 'RFQ — I have my own estimate and want a real price', lines: ['Part description:', `My estimate: ${v.cur}${fmtMoney(r.perPart.price)} per part at quantity ${r.qty} (precisionmachining.co cost estimator, my own inputs)`, `Blank ${i.blankCm3} cm³, finished part ${i.partCm3} cm³`, 'Material:', `Quantity: ${r.qty}`] }),
  });
});
