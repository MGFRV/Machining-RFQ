/*
 * Stock weight engine: weight of a bar, plate or tube blank from its dimensions and a nominal density.
 * Pure functions, no DOM, so the same code runs in the browser, in the build script and in the tests.
 *
 * Formulas are plain geometry (cross-section area x length x density). Densities are TYPICAL nominal values
 * (g/cm3) from common alloy datasheets, not values read from a standard: the real density of a heat varies by about
 * 1 to 2 percent with composition. Use the mill certificate and the stock supplier's tolerances for anything contractual.
 */

export const MM_PER_IN = 25.4;
export const LB_PER_KG = 2.20462262185;

export const MATERIALS = [
  { id: 'steel', name: 'Carbon and alloy steel (1018, 1045, 4140)', density: 7.85 },
  { id: 'ss304', name: 'Stainless steel 304 / 304L', density: 7.93 },
  { id: 'ss316', name: 'Stainless steel 316 / 316L', density: 7.98 },
  { id: 'ss174', name: 'Stainless steel 17-4 PH', density: 7.78 },
  { id: 'al6061', name: 'Aluminium 6061', density: 2.70 },
  { id: 'al7075', name: 'Aluminium 7075', density: 2.81 },
  { id: 'ti64', name: 'Titanium Ti-6Al-4V (grade 5)', density: 4.43 },
  { id: 'brass', name: 'Brass C360 (free-cutting)', density: 8.50 },
  { id: 'copper', name: 'Copper C110', density: 8.94 },
  { id: 'inconel718', name: 'Inconel 718', density: 8.19 },
  { id: 'castiron', name: 'Grey cast iron', density: 7.20 },
  { id: 'pom', name: 'POM (acetal, Delrin)', density: 1.41 },
  { id: 'pa6', name: 'Nylon PA6', density: 1.14 },
  { id: 'peek', name: 'PEEK', density: 1.31 },
];

// dims: names of the numeric inputs (all in the chosen length unit)
export const SHAPES = {
  round: { name: 'Round bar', dims: ['Diameter'] },
  square: { name: 'Square bar', dims: ['Side'] },
  hex: { name: 'Hex bar', dims: ['Across flats'] },
  flat: { name: 'Flat bar / plate', dims: ['Thickness', 'Width'] },
  tube: { name: 'Round tube', dims: ['Outside diameter', 'Wall thickness'] },
};

const positive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Cross-section area in mm2 for dimensions already in mm. Returns {error} for impossible input. */
export function area(shape, dimsMm) {
  const [a, b] = dimsMm;
  if (!SHAPES[shape]) return { error: 'Unknown shape.' };
  if (!SHAPES[shape].dims.every((_, i) => positive(dimsMm[i]))) return { error: 'Enter every dimension as a number greater than zero.' };
  switch (shape) {
    case 'round': return { area: Math.PI * a * a / 4 };
    case 'square': return { area: a * a };
    case 'hex': return { area: (Math.sqrt(3) / 2) * a * a };
    case 'flat': return { area: a * b };
    case 'tube':
      if (2 * b >= a) return { error: 'The wall must be less than half of the outside diameter.' };
      return { area: Math.PI / 4 * (a * a - (a - 2 * b) * (a - 2 * b)) };
    default: return { error: 'Unknown shape.' };
  }
}

/**
 * @param {{shape:string, dims:number[], length:number, unit:'mm'|'in', density:number, qty?:number, price?:number}} p
 * dims and length are in `unit`; price is per kg when unit is mm and per lb when unit is in.
 */
export function stockWeight(p) {
  const k = p.unit === 'in' ? MM_PER_IN : 1;
  if (!positive(p.density)) return { error: 'Choose a material.' };
  if (!positive(p.length)) return { error: 'Enter every dimension as a number greater than zero.' };
  const a = area(p.shape, p.dims.map((d) => d * k));
  if (a.error) return a;
  const lengthMm = p.length * k;
  const kg = (a.area * lengthMm * p.density) / 1e6; // mm3 x g/cm3: 1 cm3 = 1000 mm3 and 1 kg = 1000 g
  const qty = positive(p.qty) ? Math.floor(p.qty) : 1;
  const out = {
    areaMm2: a.area,
    volumeCm3: (a.area * lengthMm) / 1000, // mm2 x mm = mm3; 1 cm3 = 1000 mm3
    kg, lb: kg * LB_PER_KG,
    kgPerM: (a.area * 1000 * p.density) / 1e6,
    qty, totalKg: kg * qty, totalLb: kg * qty * LB_PER_KG,
  };
  out.lbPerFt = out.kgPerM * LB_PER_KG * 0.3048;
  if (positive(p.price)) out.cost = (p.unit === 'in' ? out.totalLb : out.totalKg) * p.price;
  return out;
}

const trim = (v, digits) => String(Number(v.toPrecision(digits)));
export const fmtWeight = (v) => (v >= 100 ? trim(v, 4) : v >= 1 ? trim(v, 4) : trim(v, 3));

export function renderStock(r, unit) {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const rows = [
    ['Weight of one piece', `${fmtWeight(r.kg)} kg`, `${fmtWeight(r.lb)} lb`],
    ['Weight per length', `${fmtWeight(r.kgPerM)} kg/m`, `${fmtWeight(r.lbPerFt)} lb/ft`],
  ];
  if (r.qty > 1) rows.push([`Total for ${r.qty} pieces`, `${fmtWeight(r.totalKg)} kg`, `${fmtWeight(r.totalLb)} lb`]);
  let html = `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col"></th><th scope="col">Metric</th><th scope="col">US</th></tr></thead><tbody>${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table></div>`;
  html += `<p class="calc-note">Cross-section ${trim(r.areaMm2, 5)} mm² (${trim(r.areaMm2 / (MM_PER_IN * MM_PER_IN), 5)} in²).</p>`;
  if (r.cost !== undefined) html += `<p><strong>Material cost estimate:</strong> ${r.cost.toFixed(2)} (price per ${unit === 'in' ? 'lb' : 'kg'} × total weight, no cutting or scrap allowance).</p>`;
  return html;
}
