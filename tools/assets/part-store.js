/*
 * "My part": the numbers of one part that the calculators share, kept in this browser only (localStorage, key pm.part.v1). A calculator
 * writes what it found (blank volume, part volume, material, quantity...) and the next calculator starts from it, so the part is typed
 * once. Nothing is sent anywhere unless the visitor sends a request, which then carries the summary text.
 * Pure functions with an injected `storage` (the tests pass a fake), no DOM.
 */
import { MATERIALS } from './stock.js';

export const KEY = 'pm.part.v1';
const MAX_RESULTS = 16;
const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined);
const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : undefined);

// which fields exist, how they are checked, and how they are shown
export const FIELDS = {
  name: { label: 'Part name', clean: (v) => text(v, 80) },
  material: { label: 'Material', clean: (v) => (MATERIALS.some((m) => m.id === v) ? v : undefined) },
  density: { label: 'Density', unit: 'g/cm³', clean: (v) => num(v, 0.1, 30) },
  qty: { label: 'Quantity', unit: 'pcs', clean: (v) => { const n = num(v, 1, 1e7); return n === undefined ? undefined : Math.floor(n); } },
  blankVolume: { label: 'Blank volume, one piece', unit: 'cm³', clean: (v) => num(v, 1e-6, 1e9) },
  blankMass: { label: 'Blank weight, one piece', unit: 'kg', clean: (v) => num(v, 1e-9, 1e7) },
  blankNote: { label: 'Blank', clean: (v) => text(v, 160) },
  partVolume: { label: 'Finished part volume', unit: 'cm³', clean: (v) => num(v, 1e-6, 1e9) },
  size: { label: 'Bounding box', unit: 'mm', clean: (v) => (Array.isArray(v) && v.length === 3 && v.every((x) => num(x, 0, 1e6) !== undefined) ? v.map((x) => Math.round(x * 100) / 100) : undefined) },
  pricePerKg: { label: 'Material price per kg', clean: (v) => num(v, 0, 1e6) },
  rate: { label: 'Shop rate per hour', clean: (v) => num(v, 0, 1e6) },
  currency: { label: 'Currency', clean: (v) => (['$', '€', '£'].includes(v) ? v : undefined) },
};

export const emptyPart = () => ({ v: 1, updated: null, data: {}, results: {} });

export function sanitize(raw) {
  const part = emptyPart();
  if (!raw || typeof raw !== 'object') return part;
  if (raw.data && typeof raw.data === 'object') for (const [k, def] of Object.entries(FIELDS)) { const v = def.clean(raw.data[k]); if (v !== undefined && v !== '') part.data[k] = v; }
  if (raw.results && typeof raw.results === 'object') {
    for (const [slug, r] of Object.entries(raw.results).slice(0, MAX_RESULTS)) {
      if (!/^[a-z0-9-]{3,60}$/.test(slug) || !r || typeof r !== 'object') continue;
      const title = text(r.title, 80), summary = text(r.summary, 300);
      if (title && summary) part.results[slug] = { title, summary, at: typeof r.at === 'string' ? r.at.slice(0, 24) : null };
    }
  }
  part.updated = typeof raw.updated === 'string' ? raw.updated.slice(0, 24) : null;
  return part;
}

export function load(storage) {
  try { return sanitize(JSON.parse(storage.getItem(KEY) || 'null')); } catch { return emptyPart(); }
}

export function save(storage, part) {
  try { storage.setItem(KEY, JSON.stringify(part)); return true; } catch { return false; }
}

export const isEmpty = (part) => !Object.keys(part.data).length && !Object.keys(part.results).length;

/** Merge numbers and one tool result into the stored part. Invalid values are dropped, not stored. Returns the new part. */
export function patch(storage, { data = {}, result = null } = {}, now = new Date()) {
  const part = load(storage);
  for (const [k, def] of Object.entries(FIELDS)) {
    if (!(k in data)) continue;
    const v = def.clean(data[k]);
    if (v === undefined || v === '') delete part.data[k]; else part.data[k] = v;
  }
  if (result && /^[a-z0-9-]{3,60}$/.test(result.slug || '')) {
    const next = sanitize({ results: { [result.slug]: { ...result, at: now.toISOString() } } }).results[result.slug];
    if (next) part.results[result.slug] = next; else delete part.results[result.slug];
  }
  part.updated = now.toISOString();
  save(storage, part);
  return part;
}

export function clear(storage) { try { storage.removeItem(KEY); } catch { /* ignore */ } return emptyPart(); }

export const materialName = (id) => (MATERIALS.find((m) => m.id === id) || {}).name || '';
const g = (v, d = 3) => String(Number(Number(v).toPrecision(d)));

/** The part as lines of text (for a request or a copy). */
export function summaryLines(part) {
  const d = part.data, out = [];
  if (d.name) out.push(`Part: ${d.name}`);
  if (d.material) out.push(`Material: ${materialName(d.material)}${d.density ? ` (${d.density} g/cm³)` : ''}`);
  if (d.qty) out.push(`Quantity: ${d.qty}`);
  if (d.blankVolume || d.blankNote) out.push(`Blank: ${[d.blankNote, d.blankMass ? `${g(d.blankMass, 4)} kg each` : '', d.blankVolume ? `${g(d.blankVolume, 4)} cm³` : ''].filter(Boolean).join(', ')}`);
  if (d.partVolume) {
    const mass = d.density ? `, ${g((d.partVolume * d.density) / 1000, 3)} kg` : '';
    out.push(`Finished part: ${g(d.partVolume, 4)} cm³${mass}${d.size ? `, bounding box ${d.size.join(' × ')} mm` : ''}`);
  }
  // the stock and model results are already in the lines above as numbers
  for (const [slug, r] of Object.entries(part.results)) if (!/^(stock-weight-calculator|stl-volume-calculator)$/.test(slug)) out.push(`${r.title}: ${r.summary}`);
  return out;
}

const RFQ_MATERIAL = { steel: 'carbon_alloy_steel', ss304: 'stainless', ss316: 'stainless', ss174: 'stainless', al6061: 'aluminum', al7075: 'aluminum', ti64: 'titanium', brass: 'brass_copper', copper: 'brass_copper', inconel718: 'nickel_alloys', castiron: 'other', pom: 'plastics', pa6: 'plastics', peek: 'plastics' };
export const rfqMaterial = (id) => RFQ_MATERIAL[id] || '';
export function rfqQuantity(q) { const n = Number(q); if (!(n >= 1)) return ''; return n <= 10 ? '1_10' : n <= 100 ? '11_100' : n <= 1000 ? '101_1000' : '1000_plus'; }

/** Address of the request form with the part filled in (the form takes the description and the two lists from the address). */
export function rfqUrl(part, extraLines = [], max = 1800) {
  const q = new URLSearchParams();
  const m = rfqMaterial(part.data.material), n = rfqQuantity(part.data.qty);
  if (m) q.set('material', m);
  if (n) q.set('quantity', n);
  const lines = [...extraLines.filter((l) => l && !/:\s*$/.test(l)), ...summaryLines(part)].filter((l, i, a) => a.indexOf(l) === i);
  const desc = lines.join('\n').slice(0, max);
  if (desc) q.set('description', desc);
  return `/rfq/${q.toString() ? '?' + q : ''}`;
}

/** The route through the calculators, with what is done so far. */
export function steps(part) {
  const d = part.data, r = part.results;
  return [
    { id: 'stock', title: 'Blank: stock size and weight', href: '/tools/stock-weight-calculator/', done: !!d.blankVolume, why: 'what you start from' },
    { id: 'model', title: 'Finished part: volume from a 3D model', href: '/tools/stl-volume-calculator/', done: !!d.partVolume, why: 'how much is cut away' },
    { id: 'tol', title: 'Tolerances and fits', href: '/tools/iso-286-fits-calculator/', done: !!r['iso-286-fits-calculator'], optional: true, why: 'what the drawing allows' },
    { id: 'thread', title: 'Threads and holes', href: '/tools/metric-thread-calculator/', done: false, optional: true, why: 'tap drills and thread limits' },
    { id: 'cost', title: 'Cost estimate', href: '/tools/machining-cost-estimator/', done: !!r['machining-cost-estimator'], why: 'material, machine time, set-up and margin' },
    { id: 'rfq', title: 'Send as a request', href: rfqUrl(part), done: false, why: 'real prices from shops' },
  ];
}
