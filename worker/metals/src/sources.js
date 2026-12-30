/*
 * Reading the two free official sources of the metal prices page. Pure functions, no I/O except `inflate`, which uses the
 * standard DecompressionStream (the same code runs in Node 18+ for the tests and in the Cloudflare Worker).
 *   1. World Bank Commodity Price Data ("Pink Sheet"), monthly xlsx, nominal US$ per metric ton; the metals are monthly averages
 *      of the London Metal Exchange settlement prices. Licence CC BY 4.0.
 *   2. U.S. Bureau of Labor Statistics Producer Price Index, iron and steel (series WPU101), from the BLS public data API
 *      (v1, no key, 10 years per request). Public domain. The latest months are marked preliminary by BLS and are revised.
 */
export const FIRST_YEAR = 2000;
export const WB_PAGE = 'https://www.worldbank.org/en/research/commodity-markets';
export const BLS_API = 'https://api.bls.gov/publicAPI/v1/timeseries/data/';
export const BLS_STEEL_SERIES = 'WPU101';

// Lead is in the source but not shown: it is not a material of machined parts.
export const METALS = [
  { id: 'copper', col: 'Copper', name: 'Copper', desc: 'London Metal Exchange grade A copper, minimum 99.9935 % purity, cathodes and wire bar shapes, settlement price' },
  { id: 'aluminum', col: 'Aluminum', name: 'Aluminium', desc: 'London Metal Exchange unalloyed primary aluminium ingots, high grade, minimum 99.7 % purity, settlement price' },
  { id: 'nickel', col: 'Nickel', name: 'Nickel', desc: 'London Metal Exchange nickel cathodes, minimum 99.8 % purity, settlement price' },
  { id: 'zinc', col: 'Zinc', name: 'Zinc', desc: 'London Metal Exchange high grade zinc, minimum 99.95 % purity, settlement price' },
  { id: 'tin', col: 'Tin', name: 'Tin', desc: 'London Metal Exchange refined tin, 99.85 % purity, settlement price' },
];

async function inflate(raw) {
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function zipIndex(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = new Map();
  const td = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('bad central directory');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = td.decode(bytes.subarray(p + 46, p + 46 + nlen));
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    files.set(name, { method, raw: bytes.subarray(start, start + csize) });
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const colIndex = (ref) => { let n = 0; for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

/** Rows of one worksheet as arrays of strings ('' = no cell). */
export async function readSheet(bytes, sheetName) {
  const files = zipIndex(bytes);
  const td = new TextDecoder();
  const text = async (n) => {
    const f = files.get(n);
    if (!f) throw new Error(`${n} missing in the xlsx`);
    return td.decode(f.method === 0 ? f.raw : await inflate(f.raw));
  };
  const shared = [];
  if (files.has('xl/sharedStrings.xml')) {
    for (const si of (await text('xl/sharedStrings.xml')).match(/<si>[\s\S]*?<\/si>/g) || []) shared.push(unxml([...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join('')));
  }
  const wb = await text('xl/workbook.xml');
  const sh = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => m[0]).find((t) => unxml((t.match(/name="([^"]*)"/) || [])[1] || '') === sheetName);
  if (!sh) throw new Error(`sheet "${sheetName}" not found`);
  const rid = sh.match(/r:id="([^"]+)"/)[1];
  const rel = [...(await text('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`Id="${rid}"`));
  let target = rel.match(/Target="([^"]+)"/)[1].replace(/^\//, '');
  if (!target.startsWith('xl/')) target = `xl/${target}`;
  const xml = await text(target);
  const rows = [];
  for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], inner = cm[2] || '';
      const ref = (attrs.match(/\br="([A-Z]+\d+)"/) || [])[1];
      if (!ref) continue;
      const t = (attrs.match(/\bt="([^"]+)"/) || [])[1];
      let val = '';
      if (t === 'inlineStr') val = unxml([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
      else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/);
        if (!v) continue;
        val = t === 's' ? shared[Number(v[1])] : v[1];
      }
      cells[colIndex(ref)] = val;
    }
    if (cells.length) rows.push(Array.from(cells, (c) => c ?? ''));
  }
  return rows;
}

/** The Pink Sheet "Monthly Prices" sheet -> {series: {id: [[YYYY-MM, value]]}, updated: 'YYYY-MM-DD'|null}. */
export async function parsePink(bytes) {
  const rows = await readSheet(bytes, 'Monthly Prices');
  const hi = rows.findIndex((r) => r.some((c) => String(c).trim() === 'Copper'));
  if (hi < 0) throw new Error('header row with Copper not found');
  const head = rows[hi].map((c) => String(c).trim());
  const units = rows[hi + 1] || [];
  const u = rows.slice(0, hi).map((r) => r.join(' ')).join(' ').match(/Updated on ([A-Za-z]+) (\d{1,2}), (\d{4})/);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const updated = u && MONTHS.includes(u[1]) ? `${u[3]}-${String(MONTHS.indexOf(u[1]) + 1).padStart(2, '0')}-${u[2].padStart(2, '0')}` : null;
  const series = {};
  for (const m of METALS) {
    const ci = head.indexOf(m.col);
    if (ci < 0) throw new Error(`column ${m.col} not found`);
    if (!/\(\$\/mt\)/.test(units[ci] || '')) throw new Error(`unit of ${m.col} is "${units[ci]}", expected ($/mt)`);
    const pts = [];
    for (const r of rows.slice(hi + 2)) {
      const mm = /^(\d{4})M(\d{2})$/.exec(String(r[0] || '').trim());
      if (!mm || Number(mm[1]) < FIRST_YEAR) continue;
      const raw = r[ci];
      const v = Number(raw);
      if (raw === '' || raw === undefined || !Number.isFinite(v)) continue; // "…" marks a missing month
      pts.push([`${mm[1]}-${mm[2]}`, Math.round(v * 100) / 100]);
    }
    series[m.id] = pts;
  }
  return { series, updated };
}

/** One BLS API v1 answer for one series -> [[YYYY-MM, value]] (monthly periods M01..M12 only; M13 is the annual average). */
export function parseBlsSeries(answer) {
  if (!answer || answer.status !== 'REQUEST_SUCCEEDED') throw new Error(`BLS API: ${answer && answer.status} ${JSON.stringify(answer && answer.message || '').slice(0, 150)}`);
  const rows = answer.Results?.series?.[0]?.data || [];
  return rows.filter((d) => /^M(0[1-9]|1[0-2])$/.test(d.period) && Number.isFinite(Number(d.value)))
    .map((d) => [`${d.year}-${d.period.slice(1)}`, Math.round(Number(d.value) * 1000) / 1000]);
}

/**
 * BLS v1 gives at most 10 years per request and a small daily quota per IP address (shared by the Worker's neighbours), so:
 * with a stored series only the current 10-year block is asked (one request; it also picks up the revisions BLS makes to the
 * latest months) and merged into the stored points; without one, all blocks from FIRST_YEAR. `post(url, body)` returns parsed JSON.
 */
export async function fetchSteel(post, prevPoints = null, now = new Date()) {
  const out = new Map((prevPoints || []).map((p) => [p[0], p[1]]));
  const thisYear = now.getUTCFullYear();
  const startFrom = prevPoints && prevPoints.length >= 200 ? Math.max(FIRST_YEAR, thisYear - ((thisYear - FIRST_YEAR) % 10)) : FIRST_YEAR;
  for (let y = startFrom; y <= thisYear; y += 10) {
    const answer = await post(BLS_API, { seriesid: [BLS_STEEL_SERIES], startyear: String(y), endyear: String(y + 9) });
    for (const [m, v] of parseBlsSeries(answer)) out.set(m, v);
  }
  return [...out].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export function findPinkLink(html) {
  const m = String(html).match(/https:\/\/thedocs\.worldbank\.org\/[^"'\s<>]*CMO-Historical-Data-Monthly\.xlsx/);
  return m ? m[0] : null;
}

export function buildPayload({ pink, steel, link, retrieved }) {
  return {
    about: 'Monthly metal prices and a steel price index for the metal prices page, refreshed on a schedule by the pm-metals Worker. Do not edit by hand.',
    retrieved,
    sources: {
      worldBank: { name: 'World Bank Commodity Price Data (The Pink Sheet)', url: WB_PAGE, license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', updated: pink.updated, file: link, note: 'Monthly averages in nominal US dollars per metric ton; the underlying prices are London Metal Exchange settlement prices' },
      bls: { name: 'U.S. Bureau of Labor Statistics, Producer Price Index by Commodity: Iron and Steel (series WPU101)', url: 'https://www.bls.gov/ppi/', note: 'Index 1982 = 100, not seasonally adjusted; the latest months are preliminary and revised by BLS' },
    },
    series: [
      ...METALS.map((m) => ({ id: m.id, name: m.name, kind: 'price', unit: 'usd_per_tonne', source: 'worldBank', desc: m.desc, points: pink.series[m.id] })),
      { id: 'steel', name: 'Steel (US producer price index)', kind: 'index', unit: 'index_1982', source: 'bls', desc: 'Iron and steel, all products, US producer prices', points: steel },
    ],
  };
}

/** Throws if the new payload is not safe to replace the old one. */
export function validate(next, prev) {
  for (const s of next.series) {
    if (!Array.isArray(s.points) || s.points.length < 200) throw new Error(`${s.id}: only ${s.points ? s.points.length : 0} points`);
    const months = s.points.map((p) => p[0]);
    if (new Set(months).size !== months.length || [...months].sort().join() !== months.join()) throw new Error(`${s.id}: months not unique and ascending`);
    if (s.points.some((p) => !(p[1] > 0))) throw new Error(`${s.id}: a value is not positive`);
    const last = months[months.length - 1];
    const [y, m] = last.split('-').map(Number);
    const ageMonths = (new Date().getUTCFullYear() - y) * 12 + (new Date().getUTCMonth() + 1 - m);
    if (ageMonths > 6) throw new Error(`${s.id}: latest month ${last} is more than 6 months old`);
  }
  if (prev) {
    for (const s of prev.series) {
      const n = next.series.find((x) => x.id === s.id);
      if (!n) throw new Error(`series ${s.id} disappeared`);
      if (n.points.length < s.points.length) throw new Error(`${s.id}: got shorter (${s.points.length} -> ${n.points.length})`);
      if (n.points[n.points.length - 1][0] < s.points[s.points.length - 1][0]) throw new Error(`${s.id}: latest month went backwards`);
    }
  }
  return true;
}

export const sameData = (a, b) => !!a && !!b && JSON.stringify({ ...a, retrieved: 0 }) === JSON.stringify({ ...b, retrieved: 0 });

/** Fetch both sources and return a validated payload. `get(url, 'text'|'bytes')` and `post(url, body)` are injected so tests need no network. */
export async function fetchPayload(get, post, prev, now = new Date(), warn = () => {}) {
  const html = await get(WB_PAGE, 'text');
  const link = findPinkLink(html);
  if (!link) throw new Error('link to CMO-Historical-Data-Monthly.xlsx not found on the World Bank page');
  const pink = await parsePink(await get(link, 'bytes'));
  const prevSteel = prev && prev.series.find((x) => x.id === 'steel');
  let steel;
  try { steel = await fetchSteel(post, prevSteel ? prevSteel.points : null, now); } catch (e) {
    if (!prevSteel) throw e;
    steel = prevSteel.points; // keep the stored steel index and say so; the metals still update
    warn(`steel index not refreshed: ${String(e.message || e).slice(0, 160)}`);
  }
  const payload = buildPayload({ pink, steel, link, retrieved: now.toISOString().slice(0, 10) });
  validate(payload, prev);
  return payload;
}
