import { mount, guard, num } from './calc-ui.js';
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

if (typeof document !== 'undefined') guard(() => {
  mount({
    ids: COST_IDS,
    compute: (v) => { const i = costInput(v); const r = estimate(i); return { i, r, error: r.error }; }, // error at the top level lets calc-ui hide the RFQ link
    render: ({ i, r }, v) => `${renderEstimate(r, v.cur)}${r.error ? '' : breaksHtml(i, v.cur)}`,
    rfq: ({ i, r }, v) => ({ subject: 'RFQ — I have my own estimate and want a real price', lines: ['Part description:', `My estimate: ${v.cur}${fmtMoney(r.perPart.price)} per part at quantity ${r.qty} (precisionmachining.co cost estimator, my own inputs)`, `Blank ${i.blankCm3} cm³, finished part ${i.partCm3} cm³`, 'Material:', `Quantity: ${r.qty}`] }),
  });
});
