/*
 * Cutting-parameter engine: spindle speed, feed rate, material removal rate, power and torque for milling, turning and drilling.
 * Pure functions, no DOM.
 *
 * Only kinematic and energy formulas live here. The tool does NOT suggest cutting speeds, feeds or specific cutting
 * forces for any material: those are the tool maker's recommendations and depend on the insert, coating, machine and
 * set-up, so the user enters them (from the tool catalogue). That keeps every number on the page traceable.
 *
 * Formulas (metric, Vc in m/min, D in mm, fz and f in mm, ap and ae in mm, kc in N/mm2):
 *   n  = 1000 Vc / (pi D)                      spindle speed, rpm
 *   vf = fz z n   (milling)   vf = f n         feed rate, mm/min
 *   Q  = ae ap vf / 1000   (milling)           material removal rate, cm3/min
 *   Q  = Vc f ap           (turning)           cm3/min
 *   Pc = kc Q / 60000                          cutting power, kW
 *   M  = 9549 Pc / n                           torque, N*m
 * Inch: n = 12 SFM / (pi D) with D in inches, vf in in/min, Q in in3/min.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const err = (m) => ({ error: m });

/** Radial chip thinning: with radial engagement ae below half the cutter diameter the real chip is thinner than fz. */
export function chipThinning(D, ae) {
  if (!pos(D) || !pos(ae)) return null;
  if (ae >= D / 2) return { factor: 1, engagement: ae >= D ? 180 : (Math.acos(1 - (2 * ae) / D) * 180) / Math.PI };
  const phi = Math.acos(1 - (2 * ae) / D);
  return { factor: Math.sin(phi), engagement: (phi * 180) / Math.PI };
}

/**
 * @param {{unit:'metric'|'inch', operation:'mill'|'turn'|'drill', speed:number, diameter:number, teeth?:number, feed:number,
 *          ap?:number, ae?:number, kc?:number, efficiency?:number, length?:number}} i
 *  speed: Vc m/min (metric) or SFM (inch). feed: fz mm/tooth (mill), f mm/rev (turn, drill); in inch: in/tooth or in/rev.
 */
export function cutting(i) {
  const inch = i.unit === 'inch';
  const { operation: op } = i;
  if (!['mill', 'turn', 'drill'].includes(op)) return err('Choose an operation.');
  if (!pos(i.speed)) return err('Enter a cutting speed greater than zero.');
  if (!pos(i.diameter)) return err('Enter the diameter.');
  if (!pos(i.feed)) return err('Enter the feed.');
  const z = op === 'mill' ? i.teeth : 1;
  if (op === 'mill' && !(Number.isInteger(z) && z >= 1 && z <= 200)) return err('Number of teeth must be a whole number from 1 to 200.');
  const D = i.diameter;
  const rpm = inch ? (12 * i.speed) / (Math.PI * D) : (1000 * i.speed) / (Math.PI * D);
  const vf = i.feed * z * rpm; // mm/min or in/min
  const out = { rpm, vf, unit: inch ? 'inch' : 'metric', operation: op, warnings: [] };

  // feed correction for radial chip thinning (milling only)
  if (op === 'mill' && pos(i.ae)) {
    if (i.ae > D) return err('Radial engagement ae cannot exceed the cutter diameter.');
    const ct = chipThinning(D, i.ae);
    out.chipFactor = ct.factor;
    out.engagementDeg = ct.engagement;
    out.fzForSameChip = i.feed / ct.factor; // feed per tooth that keeps the chip as thick as the entered fz at full width
    if (ct.factor < 0.999) out.warnings.push(`Radial engagement is below half the cutter diameter: the real chip is ${(ct.factor * 100).toFixed(0)} % of the programmed feed per tooth. To keep the chip as thick as ${i.feed}, use ${out.fzForSameChip.toPrecision(3)} per tooth (check the tool maker's limit).`);
  }

  // removal rate
  let Q = null; // cm3/min (metric) or in3/min (inch)
  if (op === 'mill' && pos(i.ap) && pos(i.ae)) Q = (i.ae * i.ap * vf) / (inch ? 1 : 1000);
  if (op === 'turn' && pos(i.ap)) Q = inch ? 12 * i.speed * i.feed * i.ap : i.speed * i.feed * i.ap;
  if (op === 'drill') Q = ((Math.PI / 4) * D * D * vf) / (inch ? 1 : 1000);
  out.Q = Q;

  // power and torque (kc entered by the user)
  if (Q !== null && pos(i.kc)) {
    const eta = pos(i.efficiency) && i.efficiency <= 1 ? i.efficiency : 0.8;
    // metric: kW = kc[N/mm2] * Q[cm3/min] / 60000. inch: kc in psi -> hp = kc * Q[in3/min] / 396000 (1 hp = 396,000 in-lbf/min)
    if (inch) { out.hp = (i.kc * Q) / 396000; out.hpSpindle = out.hp / eta; out.torqueLbfFt = (out.hp * 5252) / rpm; }
    else { out.kW = (i.kc * Q) / 60000; out.kWSpindle = out.kW / eta; out.torqueNm = (9549 * out.kW) / rpm; }
    out.efficiency = eta;
  }

  // cutting time for a pass of the entered length
  if (pos(i.length)) out.minutes = i.length / vf;
  return out;
}

const f = (v, d = 2) => (Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: d }) : '-');
export const fmtCut = f;

export function renderCutting(r) {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const inch = r.unit === 'inch';
  const rows = [
    ['Spindle speed', `<strong>${f(r.rpm, 0)} rpm</strong>`],
    ['Feed rate', `<strong>${f(r.vf, inch ? 2 : 1)} ${inch ? 'in/min' : 'mm/min'}</strong>`],
  ];
  if (r.Q !== null && r.Q !== undefined) rows.push(['Material removal rate', `${f(r.Q, inch ? 3 : 2)} ${inch ? 'in³/min' : 'cm³/min'}`]);
  if (r.chipFactor !== undefined) rows.push(['Radial engagement angle', `${f(r.engagementDeg, 1)}°, chip thickness factor ${f(r.chipFactor, 3)}`]);
  if (r.kW !== undefined) rows.push(['Cutting power', `${f(r.kW, 2)} kW; at the spindle ${f(r.kWSpindle, 2)} kW (efficiency ${f(r.efficiency * 100, 0)} %)`], ['Torque', `${f(r.torqueNm, 1)} N·m`]);
  if (r.hp !== undefined) rows.push(['Cutting power', `${f(r.hp, 2)} hp; at the spindle ${f(r.hpSpindle, 2)} hp (efficiency ${f(r.efficiency * 100, 0)} %)`], ['Torque', `${f(r.torqueLbfFt, 1)} lbf·ft`]);
  if (r.minutes !== undefined) rows.push(['Time for the pass', `${f(r.minutes, 2)} min`]);
  return `${r.warnings.map((t) => `<p class="calc-warn">${t}</p>`).join('')}<table class="calc-table"><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>`;
}
