/*
 * Machined part cost model. Pure functions, no DOM.
 *
 * This is arithmetic on numbers the USER enters (blank volume, removal rate, shop rate, set-up time ...). It contains no
 * built-in material prices, machine rates or removal rates: those depend on the shop, the machine, the tooling and the
 * market, and a tool that pretended to know them would only produce a confident wrong number. The result is a
 * transparent first estimate to compare options and to prepare an RFQ, not a quotation.
 *
 * Per part:
 *   material  = blank volume [cm3] x density [g/cm3] / 1000 x (1 + scrap) x price per kg
 *   machining = (removed volume / removal rate + finishing area / finishing rate + handling) / 60 x shop rate
 *   inspection= inspection minutes / 60 x shop rate
 *   one-off   = (set-up h + programming h) x shop rate / quantity
 *   outside   = cost of outside processes per part (plating, heat treatment ...)
 *   price     = (material + machining + inspection + one-off + outside) x (1 + margin)
 */

const nn = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

export function estimate(i) {
  const need = (cond, msg) => (cond ? null : { error: msg });
  const e =
    need(Number.isInteger(i.qty) && i.qty >= 1 && i.qty <= 1_000_000, 'Quantity must be a whole number of 1 or more.') ||
    need(pos(i.blankCm3), 'Enter the blank volume in cm³ (the stock weight calculator or the STL tool gives it).') ||
    need(nn(i.partCm3), 'Enter the finished part volume in cm³ (the STL volume tool or your CAD mass properties give it).') ||
    need(i.partCm3 <= i.blankCm3, 'The finished part volume cannot be larger than the blank.') ||
    need(pos(i.density), 'Enter the density.') ||
    need(nn(i.pricePerKg), 'Enter the material price per kg (0 if the customer supplies the material).') ||
    need(pos(i.mrr), 'Enter the average removal rate in cm³/min, greater than zero.') ||
    need(pos(i.rate), 'Enter the shop rate per hour.') ||
    need([i.scrapPct, i.finishAreaCm2, i.handlingMin, i.inspectionMin, i.setupH, i.programH, i.outsideCost, i.marginPct].every((v) => v === undefined || nn(v)), 'Percentages, times and costs must be zero or more.') ||
    need(!(i.finishAreaCm2 > 0) || pos(i.finishRate), 'Enter the finishing rate in cm²/min when a finishing area is given.');
  if (e) return e;

  const d = (v) => v || 0;
  const removed = i.blankCm3 - i.partCm3;
  const material = ((i.blankCm3 * i.density) / 1000) * (1 + d(i.scrapPct) / 100) * i.pricePerKg;
  const minRough = removed / i.mrr;
  const minFinish = d(i.finishAreaCm2) > 0 ? i.finishAreaCm2 / i.finishRate : 0;
  const minHandling = d(i.handlingMin);
  const minutes = minRough + minFinish + minHandling;
  const machining = (minutes / 60) * i.rate;
  const inspection = (d(i.inspectionMin) / 60) * i.rate;
  const oneOffTotal = (d(i.setupH) + d(i.programH)) * i.rate;
  const oneOff = oneOffTotal / i.qty;
  const outside = d(i.outsideCost);
  const subtotal = material + machining + inspection + oneOff + outside;
  const margin = (subtotal * d(i.marginPct)) / 100;
  const price = subtotal + margin;
  return {
    qty: i.qty, removedCm3: removed, removedShare: removed / i.blankCm3,
    minutes: { rough: minRough, finish: minFinish, handling: minHandling, total: minutes },
    perPart: { material, machining, inspection, oneOff, outside, subtotal, margin, price },
    total: price * i.qty, oneOffTotal,
  };
}

/** Price per part at several quantities: the one-off cost is spread differently, everything else stays per part. */
export function breaks(i, quantities = [1, 5, 10, 25, 50, 100, 250]) {
  return quantities.map((q) => { const r = estimate({ ...i, qty: q }); return r.error ? { qty: q, error: r.error } : { qty: q, price: r.perPart.price, total: r.total, oneOff: r.perPart.oneOff }; });
}

const money = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mins = (v) => (v >= 60 ? `${(v / 60).toFixed(2)} h` : `${v.toFixed(1)} min`);
export const fmtMoney = money;

export function renderEstimate(r, cur = '$') {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const p = r.perPart;
  const rows = [
    ['Material', p.material], ['Machining', p.machining], ['Inspection', p.inspection], [`Set-up and programming (${cur}${money(r.oneOffTotal)} ÷ ${r.qty})`, p.oneOff], ['Outside processes', p.outside], ['Margin', p.margin],
  ];
  return `<p class="calc-fit"><strong>${cur}${money(p.price)} per part</strong>, ${cur}${money(r.total)} for ${r.qty}</p>
<table class="calc-table"><tbody>${rows.map(([a, v]) => `<tr><th scope="row">${a}</th><td>${cur}${money(v)}</td></tr>`).join('')}</tbody></table>
<p class="calc-note">Machine time per part: ${mins(r.minutes.total)} (roughing ${mins(r.minutes.rough)}, finishing ${mins(r.minutes.finish)}, handling ${mins(r.minutes.handling)}). Material removed: ${r.removedCm3.toFixed(1)} cm³, ${(r.removedShare * 100).toFixed(0)} % of the blank.</p>`;
}
