// Single source of truth for the shop-intake data model.
// Used by the Worker (validation) and by tests that keep for-shops/index.html in sync.

export const PROCESSES = ['milling_3ax', 'milling_4ax', 'milling_5ax', 'turning', 'mill_turn', 'swiss', 'wire_edm', 'sinker_edm', 'grinding', 'other'];
export const MATERIALS = ['aluminum', 'stainless', 'carbon_alloy_steel', 'tool_steel', 'titanium', 'brass_copper', 'nickel_alloys', 'plastics', 'other'];
export const CERTS = ['iso9001', 'as9100', 'itar_registered', 'nadcap', 'iso13485', 'iatf16949', 'none'];
export const SECONDARY = ['anodizing', 'plating', 'heat_treat', 'passivation', 'welding', 'assembly', 'cmm_inspection', 'painting_coating', 'none'];
export const TOLERANCES = ['0.005', '0.001', '0.0005', '0.0002']; // best repeatable tolerance, inches
export const BATCHES = ['prototype', 'low_1_100', 'mid_100_1000', 'high_1000_plus'];
export const STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const CTRL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const clean = (v, max) => (typeof v === 'string' ? v.replace(CTRL_RE, '').trim().slice(0, max) : '');

function pickList(value, allowed, field, errors, { required, max = allowed.length } = {}) {
  const raw = Array.isArray(value) ? value : [];
  const out = [...new Set(raw.filter((x) => typeof x === 'string'))];
  const bad = out.filter((x) => !allowed.includes(x));
  if (bad.length) errors[field] = 'Unknown option selected.';
  else if (out.length > max) errors[field] = 'Too many options selected.';
  else if (required && out.length === 0) errors[field] = 'Select at least one option.';
  return out.filter((x) => allowed.includes(x));
}

function normalizeWebsite(v, errors) {
  const s = clean(v, 200);
  if (!s) return '';
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withProto);
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.')) throw new Error('bad');
    return u.origin + (u.pathname === '/' ? '' : u.pathname);
  } catch {
    errors.website = 'Enter a valid website address or leave it empty.';
    return '';
  }
}

export function validateShop(input) {
  const errors = {};
  const d = input && typeof input === 'object' && !Array.isArray(input) ? input : {};

  const company_name = clean(d.company_name, 120);
  if (company_name.length < 2) errors.company_name = 'Company name is required.';
  const contact_name = clean(d.contact_name, 100);
  if (contact_name.length < 2) errors.contact_name = 'Contact name is required.';
  const email = clean(d.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  const state = clean(d.state, 2).toUpperCase();
  if (!STATES.includes(state)) errors.state = 'Select a US state.';

  const value = {
    company_name, contact_name, email, state,
    city: clean(d.city, 80),
    phone: clean(d.phone, 40),
    website: normalizeWebsite(d.website, errors),
    processes: pickList(d.processes, PROCESSES, 'processes', errors, { required: true }),
    materials: pickList(d.materials, MATERIALS, 'materials', errors, { required: true }),
    secondary: pickList(d.secondary, SECONDARY, 'secondary', errors, {}),
    certs: pickList(d.certs, CERTS, 'certs', errors, {}),
    batches: pickList(d.batches, BATCHES, 'batches', errors, { required: true }),
    tolerance_best: clean(String(d.tolerance_best ?? ''), 8),
    machines_count: null,
    max_envelope_in: null,
    note: clean(d.note, 600),
    consent: d.consent === true
  };

  if (!TOLERANCES.includes(value.tolerance_best)) errors.tolerance_best = 'Select your best repeatable tolerance.';
  if (value.certs.length === 0) value.certs = ['none'];
  if (value.certs.includes('none') && value.certs.length > 1) errors.certs = '"None" cannot be combined with other certifications.';
  if (value.secondary.includes('none') && value.secondary.length > 1) errors.secondary = '"None" cannot be combined with other options.';

  if (d.machines_count !== undefined && d.machines_count !== null && d.machines_count !== '') {
    const n = Number(d.machines_count);
    if (!Number.isInteger(n) || n < 0 || n > 1000) errors.machines_count = 'Enter a whole number between 0 and 1000.';
    else value.machines_count = n;
  }
  if (d.max_envelope_in !== undefined && d.max_envelope_in !== null && d.max_envelope_in !== '') {
    const n = Number(d.max_envelope_in);
    if (!Number.isFinite(n) || n <= 0 || n > 400) errors.max_envelope_in = 'Enter the largest part dimension in inches (0 to 400).';
    else value.max_envelope_in = Math.round(n * 100) / 100;
  }
  if (!value.consent) errors.consent = 'Consent is required to be listed.';

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

// ---- Directory: buyer RFQ to a listed shop, and shop claim / removal requests ----
export const RFQ_MATERIALS = ['aluminum', 'stainless', 'carbon_alloy_steel', 'tool_steel', 'titanium', 'brass_copper', 'nickel_alloys', 'plastics', 'other', 'unsure'];
export const RFQ_QTY = ['1_10', '11_100', '101_1000', '1000_plus'];
export const EXPORT_CONTROL = ['no', 'itar_ear', 'unsure'];
export const CLAIM_KINDS = ['claim', 'remove', 'correct'];
// A request sent to Precision Machining Co. itself (home page form), not to a listed shop.
export const SITE_RFQ_ID = 'site';
const SHOP_ID_RE = /^[a-z]{2}-[a-z0-9]{6,12}$/;

function pickOne(v, allowed, field, errors, label) {
  const x = typeof v === 'string' ? v.trim() : '';
  if (!allowed.includes(x)) errors[field] = `Select ${label}.`;
  return x;
}

export function validateRfq(input) {
  const errors = {};
  const d = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const shop_id = clean(d.shop_id, 20).toLowerCase();
  if (shop_id !== SITE_RFQ_ID && !SHOP_ID_RE.test(shop_id)) errors.shop_id = 'Unknown shop.';
  const name = clean(d.name, 100);
  if (name.length < 2) errors.name = 'Your name is required.';
  const email = clean(d.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  const description = clean(d.description, 2000);
  if (description.length < 20) errors.description = 'Describe the part in at least 20 characters.';
  const value = {
    shop_id, shop_name: clean(d.shop_name, 120), name, email,
    company: clean(d.company, 120), country: clean(d.country, 60),
    description,
    material: pickOne(d.material, RFQ_MATERIALS, 'material', errors, 'a material'),
    quantity: pickOne(d.quantity, RFQ_QTY, 'quantity', errors, 'a quantity'),
    export_control: pickOne(d.export_control, EXPORT_CONTROL, 'export_control', errors, 'an export-control answer'),
    drawing_url: '', consent: d.consent === true
  };
  const du = clean(d.drawing_url, 300);
  if (du) {
    try { const u = new URL(du); if (!['http:', 'https:'].includes(u.protocol)) throw new Error('p'); value.drawing_url = u.href; }
    catch { errors.drawing_url = 'Enter a valid link or leave it empty.'; }
  }
  if (!value.consent) errors.consent = 'Consent is required to forward your request.';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export function validateClaim(input) {
  const errors = {};
  const d = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const shop_id = clean(d.shop_id, 20).toLowerCase();
  if (!SHOP_ID_RE.test(shop_id)) errors.shop_id = 'Unknown shop.';
  const kind = pickOne(d.kind, CLAIM_KINDS, 'kind', errors, 'a request type');
  const name = clean(d.name, 100);
  if (name.length < 2) errors.name = 'Your name is required.';
  const email = clean(d.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  const role = clean(d.role, 100);
  const message = clean(d.message, 1000);
  if (kind === 'correct' && message.length < 5) errors.message = 'Tell us what to correct.';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { shop_id, shop_name: clean(d.shop_name, 120), kind, name, email, role, message } };
}
