/*
 * Unit conversion for machining, from exact definitions only. Pure functions, no DOM.
 *
 * Every factor is derived from these defined quantities, so nothing is typed in from a table:
 *   inch = 25.4 mm (exact, 1959)            pound (avoirdupois) = 0.45359237 kg (exact)
 *   standard gravity g = 9.80665 m/s2 (exact)   foot = 12 in,  minute = 60 s
 *   pound-force = 0.45359237 kg x 9.80665 m/s2 = 4.4482216152605 N
 *   psi = lbf / in2,  mechanical horsepower = 550 ft lbf/s,  metric horsepower (PS) = 75 kgf m/s
 * Each category stores the size of every unit in a base unit (value in base = value x factor).
 */

const IN = 0.0254;            // m
const LB = 0.45359237;        // kg
const G = 9.80665;            // m/s2
const LBF = LB * G;           // N
const FT = 12 * IN;           // m

export const CATEGORIES = {
  length: { name: 'Length', base: 'm', units: { mm: ['millimetre', 0.001, 'mm'], in: ['inch', IN, 'in'], thou: ['thou (mil), 0.001 in', IN / 1000, 'thou'], um: ['micrometre', 1e-6, 'µm'], cm: ['centimetre', 0.01, 'cm'], m: ['metre', 1, 'm'], ft: ['foot', FT, 'ft'] } },
  mass: { name: 'Mass', base: 'kg', units: { kg: ['kilogram', 1, 'kg'], g: ['gram', 0.001, 'g'], lb: ['pound', LB, 'lb'], oz: ['ounce', LB / 16, 'oz'] } },
  force: { name: 'Force', base: 'N', units: { N: ['newton', 1, 'N'], kN: ['kilonewton', 1000, 'kN'], lbf: ['pound-force', LBF, 'lbf'], kgf: ['kilogram-force', G, 'kgf'] } },
  torque: { name: 'Torque', base: 'N·m', units: { Nm: ['newton metre', 1, 'N·m'], lbfft: ['pound-force foot', LBF * FT, 'lbf·ft'], lbfin: ['pound-force inch', LBF * IN, 'lbf·in'], kgfm: ['kilogram-force metre', G, 'kgf·m'], Nmm: ['newton millimetre', 0.001, 'N·mm'] } },
  pressure: { name: 'Pressure', base: 'Pa', units: { bar: ['bar', 1e5, 'bar'], MPa: ['megapascal', 1e6, 'MPa'], kPa: ['kilopascal', 1e3, 'kPa'], psi: ['pound-force per square inch', LBF / (IN * IN), 'psi'], ksi: ['kilopound per square inch', (1000 * LBF) / (IN * IN), 'ksi'], kgfcm2: ['kilogram-force per cm²', G / 1e-4, 'kgf/cm²'] } },
  power: { name: 'Power', base: 'W', units: { kW: ['kilowatt', 1000, 'kW'], W: ['watt', 1, 'W'], hp: ['horsepower (mechanical)', 550 * LBF * FT, 'hp'], PS: ['metric horsepower', 75 * G, 'PS'] } },
  speed: { name: 'Cutting speed', base: 'm/min', units: { mmin: ['metres per minute', 1, 'm/min'], sfm: ['surface feet per minute', FT, 'SFM'] } },
  feed: { name: 'Feed rate', base: 'mm/min', units: { mmmin: ['millimetres per minute', 1, 'mm/min'], ipm: ['inches per minute', 25.4, 'in/min'] } },
};

export function convert(category, from, to, value) {
  const c = CATEGORIES[category];
  if (!c || !c.units[from] || !c.units[to]) return { error: 'Unknown unit.' };
  if (typeof value !== 'number' || !Number.isFinite(value)) return { error: 'Enter a number.' };
  return { value: (value * c.units[from][1]) / c.units[to][1], base: value * c.units[from][1] };
}

/** value of 1 `from` expressed in `to` */
export const factor = (category, from, to) => convert(category, from, to, 1).value;

/** Number with up to `sig` significant digits, no exponent for ordinary sizes. */
export function fmt(v, sig = 7) {
  if (!Number.isFinite(v)) return '-';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e9 || a < 1e-6) return v.toExponential(sig - 1);
  const s = Number(v.toPrecision(sig));
  return s.toLocaleString('en-US', { maximumFractionDigits: 12, useGrouping: a >= 10000 });
}

export function renderAll(category, from, value) {
  const c = CATEGORIES[category];
  const r = convert(category, from, from, value);
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const rows = Object.entries(c.units).map(([k, [name, , sym]]) => `<tr><th scope="row">${name} (${sym})</th><td>${k === from ? `<strong>${fmt(value)}</strong>` : fmt(convert(category, from, k, value).value)}</td></tr>`);
  return `<table class="calc-table"><tbody>${rows.join('')}</tbody></table>`;
}
