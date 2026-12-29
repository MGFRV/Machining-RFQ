/*
 * True position engine: position deviation of a hole or pin, bonus tolerance at MMC / LMC, virtual condition and
 * clearance-hole size for fasteners. Pure functions, no DOM.
 *
 * Arithmetic used:
 *   position deviation (diameter of the circle through the measured centre) = 2 sqrt(dx^2 + dy^2)
 *   bonus tolerance at MMC = |actual size - MMC size|, at LMC = |actual size - LMC size|
 *   allowed = stated tolerance + bonus; the feature passes when deviation <= allowed
 *   virtual condition: internal feature = MMC size - T; external feature = MMC size + T
 *   square +-a coordinate zone to a diameter zone: 2 sqrt(2) a
 *   floating fastener: hole = F + T; fixed fastener: hole = F + 2T  (F = fastener's maximum size, T = position tolerance at MMC of each part)
 * The definitions of MMC, LMC, bonus and virtual condition are those of GD&T practice (ASME Y14.5, ISO 2692). The text of
 * those standards was not compared line by line when this tool was written; the tests check the arithmetic only.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const round = (v, d = 4) => Number(v.toFixed(d));

/**
 * @param {{kind:'hole'|'pin', tolerance:number, modifier:'rfs'|'mmc'|'lmc', minSize:number, maxSize:number, actualSize?:number, dx?:number, dy?:number}} i
 * hole: MMC = min size, LMC = max size. pin: MMC = max size, LMC = min size.
 */
export function truePosition(i) {
  if (!pos(i.tolerance)) return { error: 'Enter the position tolerance (the diameter of the tolerance zone).' };
  if (!fin(i.minSize) || !fin(i.maxSize) || i.minSize <= 0 || i.maxSize < i.minSize) return { error: 'Enter the minimum and maximum size of the feature (maximum not below minimum).' };
  const hole = i.kind === 'hole';
  const mmc = hole ? i.minSize : i.maxSize;
  const lmc = hole ? i.maxSize : i.minSize;
  const vc = hole ? mmc - i.tolerance : mmc + i.tolerance;
  const out = { kind: i.kind, mmc, lmc, virtualCondition: round(vc), tolerance: i.tolerance, modifier: i.modifier, bonus: 0, warnings: [] };

  if (i.modifier !== 'rfs') {
    if (fin(i.actualSize)) {
      if (i.actualSize < i.minSize - 1e-12 || i.actualSize > i.maxSize + 1e-12) { out.sizeOk = false; out.warnings.push('The measured size is outside the size limits: the feature is rejected on size before position is considered.'); }
      else out.sizeOk = true;
      out.bonus = round(Math.abs(i.actualSize - (i.modifier === 'mmc' ? mmc : lmc)));
    } else {
      out.bonusMax = round(Math.abs(lmc - mmc)); // largest bonus possible when the feature is at the opposite limit
    }
  }
  out.allowed = round(i.tolerance + out.bonus);
  if (out.bonusMax !== undefined) out.allowedMax = round(i.tolerance + out.bonusMax);

  if (fin(i.dx) && fin(i.dy)) {
    out.deviation = round(2 * Math.hypot(i.dx, i.dy));
    if (i.modifier === 'rfs' || fin(i.actualSize)) out.pass = out.deviation <= out.allowed + 1e-12 && out.sizeOk !== false;
  }
  return out;
}

/** Equivalent diameter zone of a +-a square coordinate tolerance, and how much larger the circle is. */
export function squareToDiameter(a) {
  if (!pos(a)) return { error: 'Enter the plus-minus value.' };
  const dia = 2 * Math.SQRT2 * a;
  const areaGain = ((Math.PI * (dia / 2) ** 2) / ((2 * a) ** 2) - 1) * 100;
  return { diameter: round(dia), areaGainPercent: round(areaGain, 1) };
}

/** Clearance hole for a fastener of maximum size F with position tolerance T (at MMC) on each part. */
export function fastenerHole(F, T, kind = 'floating') {
  if (!pos(F) || !pos(T)) return { error: 'Enter the fastener size and the position tolerance.' };
  return { hole: round(kind === 'fixed' ? F + 2 * T : F + T), kind };
}

const f = (v, d = 4) => Number(v.toFixed(d)).toString();
export function renderTP(r, u = 'mm') {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const rows = [
    ['MMC size', `${f(r.mmc)} ${u}`], ['LMC size', `${f(r.lmc)} ${u}`],
    ['Virtual condition', `<strong>${f(r.virtualCondition)} ${u}</strong>`],
  ];
  if (r.modifier !== 'rfs') rows.push(['Bonus tolerance', r.bonusMax !== undefined ? `0 to ${f(r.bonusMax)} ${u} (depends on the measured size)` : `<strong>${f(r.bonus)} ${u}</strong>`]);
  rows.push(['Allowed position tolerance (diameter)', r.allowedMax !== undefined ? `${f(r.allowed)} to ${f(r.allowedMax)} ${u}` : `<strong>${f(r.allowed)} ${u}</strong>`]);
  if (r.deviation !== undefined) rows.push(['Measured position deviation (diameter)', `${f(r.deviation)} ${u}`]);
  const verdict = r.pass === undefined ? '' : `<p class="${r.pass ? 'calc-note' : 'calc-error'}" role="status"><strong>${r.pass ? 'Within tolerance' : 'Out of tolerance'}</strong>${r.pass ? '' : r.sizeOk === false ? ': size out of limits.' : ': position deviation exceeds the allowed value.'}</p>`;
  return `${r.warnings.map((t) => `<p class="calc-warn">${t}</p>`).join('')}<table class="calc-table"><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>${verdict}`;
}
