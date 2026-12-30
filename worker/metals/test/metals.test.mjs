import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import worker, { refresh } from '../src/index.js';
import { parsePink, parseBlsSeries, validate, findPinkLink, fetchPayload, sameData, METALS } from '../src/sources.js';

// ---------- a tiny xlsx writer (zip with one deflated and one stored entry) so no network and no fixtures are needed
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function zip(entries) {
  const locals = [], centrals = []; let offset = 0;
  for (const [name, content, method] of entries) {
    const data = Buffer.from(content, 'utf8'); const comp = method === 8 ? zlib.deflateRawSync(data) : data; const nm = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(crc32(data), 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(crc32(data), 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, nm, comp); centrals.push(ch, nm); offset += 30 + nm.length + comp.length;
  }
  const cd = Buffer.concat(centrals); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, cd, end]));
}
const COLS = ['Crude oil', ...METALS.map((m) => m.col), 'Lead', 'Gold'];
function lastMonth(now = new Date()) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)); return [d.getUTCFullYear(), d.getUTCMonth() + 1]; }
function months(from = 2000, to = lastMonth()) { const out = []; for (let y = from; y <= to[0]; y++) for (let m = 1; m <= 12; m++) { if (y === to[0] && m > to[1]) break; out.push(`${y}M${String(m).padStart(2, '0')}`); } return out; }
function pinkXlsx({ drop = 0, gapAt = null, unit = '($/mt)' } = {}) {
  const strings = []; const s = (t) => { let i = strings.indexOf(t); if (i < 0) { strings.push(t); i = strings.length - 1; } return i; };
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const row = (n, vals) => `<row r="${n}">${vals.map((v, i) => v === null ? '' : typeof v === 'string' ? `<c r="${L[i]}${n}" t="s"><v>${s(v)}</v></c>` : `<c r="${L[i]}${n}"><v>${v}</v></c>`).join('')}</row>`;
  const ms = months().slice(0, months().length - drop);
  let rows = row(1, ['World Bank Commodity Price Data (The Pink Sheet)']) + row(2, ['monthly prices']) + row(3, ['']) + row(4, ['Updated on December 02, 2026']);
  rows += row(5, [null, ...COLS]) + row(6, [null, ...COLS.map(() => unit)]);
  ms.forEach((m, i) => { rows += row(7 + i, [m, ...COLS.map((c, j) => (gapAt === i && j === 1 ? '…' : 100 + j * 10 + (i % 50) + 0.123))]); });
  const sheet = `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`;
  const sst = `<?xml version="1.0"?><sst>${strings.map((t) => `<si><t>${t.replace(/&/g, '&amp;')}</t></si>`).join('')}</sst>`;
  return zip([
    ['xl/workbook.xml', '<workbook><sheets><sheet name="Mismatch Details" sheetId="1" r:id="rId1"/><sheet name="Monthly Prices" sheetId="2" r:id="rId2"/></sheets></workbook>', 8],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>', 0],
    ['xl/sharedStrings.xml', sst, 8],
    ['xl/worksheets/sheet1.xml', '<worksheet><sheetData/></worksheet>', 8],
    ['xl/worksheets/sheet2.xml', sheet, 8],
  ]);
}
// BLS API v1 answer for one 10-year request: newest first, with an annual-average M13 row that must be ignored
const blsAnswer = (body, n) => {
  const [y0, y1] = [Number(body.startyear), Number(body.endyear)];
  const data = months(y0, [y1, 12]).filter((m) => months().slice(-n).includes(m)).reverse().map((m) => ({ year: m.slice(0, 4), period: 'M' + m.slice(5), periodName: 'x', value: (300 + Number(m.slice(0, 4)) / 100 + Number(m.slice(5)) / 1000).toFixed(3) }));
  if (data.length) data.push({ year: String(y0), period: 'M13', value: '999' });
  return { status: 'REQUEST_SUCCEEDED', message: [], Results: { series: [{ seriesID: 'WPU101', data }] } };
};
const html = 'x <a href="https://thedocs.worldbank.org/en/doc/abc-0050012026/related/CMO-Historical-Data-Monthly.xlsx">Monthly data</a> y';
const mkPost = (o = {}) => async (url, body) => {
  if (o.fail) throw new Error(o.fail);
  assert.equal(url, 'https://api.bls.gov/publicAPI/v1/timeseries/data/');
  assert.deepEqual(body.seriesid, ['WPU101']);
  return blsAnswer(body, o.fredN || 324);
};
const mkGet = (o = {}) => async (url, kind) => {
  if (o.fail) throw new Error(o.fail);
  if (url.includes('worldbank.org/en/research')) return html;
  if (url.endsWith('.xlsx')) return pinkXlsx(o.xlsx);
  throw new Error('unexpected ' + url);
};

test('parsePink reads the metals, skips missing months and records the update date', async () => {
  const r = await parsePink(pinkXlsx({ gapAt: 5 }));
  assert.equal(r.updated, '2026-12-02');
  assert.deepEqual(Object.keys(r.series), METALS.map((m) => m.id));
  const total = months().length;
  assert.equal(r.series.copper.length, total - 1, 'one gap in the first metal column');
  assert.equal(r.series.aluminum.length, total);
  assert.deepEqual(r.series.aluminum[0], ['2000-01', 120.12]);
  assert.ok(!r.series.copper.some((p) => p[0] === '2000-06'), 'the gap month is skipped, not zero');
});

test('parsePink refuses a wrong unit', async () => {
  await assert.rejects(() => parsePink(pinkXlsx({ unit: '($/kg)' })), /expected \(\$\/mt\)/);
});

test('parseBlsSeries keeps monthly periods only and refuses a failed answer; findPinkLink', () => {
  const ok = { status: 'REQUEST_SUCCEEDED', Results: { series: [{ data: [{ year: '2000', period: 'M02', value: '101.25' }, { year: '2000', period: 'M13', value: '5' }, { year: '2000', period: 'M01', value: '-' }] }] } };
  assert.deepEqual(parseBlsSeries(ok), [['2000-02', 101.25]]);
  assert.throws(() => parseBlsSeries({ status: 'REQUEST_NOT_PROCESSED', message: ['threshold'] }), /REQUEST_NOT_PROCESSED/);
  assert.match(findPinkLink(html), /CMO-Historical-Data-Monthly\.xlsx$/);
  assert.equal(findPinkLink('nothing'), null);
});

test('fetchPayload builds six series from both sources', async () => {
  const p = await fetchPayload(mkGet(), mkPost(), null);
  assert.deepEqual(p.series.map((s) => s.id), ['copper', 'aluminum', 'nickel', 'zinc', 'tin', 'steel']);
  assert.equal(p.sources.worldBank.license, 'CC BY 4.0');
  assert.equal(p.series.at(-1).kind, 'index');
});

test('steel: with stored points only the current block is asked and merged; a BLS failure keeps the stored index and warns', async () => {
  const first = await fetchPayload(mkGet(), mkPost(), null);
  const asked = [];
  const post = async (url, body) => { asked.push(body.startyear); return blsAnswer(body, 324); };
  const second = await fetchPayload(mkGet(), post, first);
  assert.deepEqual(asked, [String(2020)], 'one request for the current decade');
  assert.deepEqual(second.series.at(-1).points, first.series.at(-1).points);
  const warns = [];
  const kept = await fetchPayload(mkGet(), async () => { throw new Error('quota reached'); }, first, new Date(), (w) => warns.push(w));
  assert.deepEqual(kept.series.at(-1).points, first.series.at(-1).points);
  assert.match(warns[0], /steel index not refreshed: quota reached/);
  await assert.rejects(() => fetchPayload(mkGet(), async () => { throw new Error('quota reached'); }, null), /quota reached/);
});

test('validate refuses short, shorter-than-before and backwards data', async () => {
  const good = await fetchPayload(mkGet(), mkPost(), null);
  await assert.rejects(() => fetchPayload(mkGet(), mkPost({ fredN: 50 }), null), /steel: only 50 points/);
  await assert.rejects(() => fetchPayload(mkGet({ xlsx: { drop: 1 } }), mkPost(), good), /latest month went backwards|got shorter/);
  const old = structuredClone(good); old.series[0].points.push(['2099-01', 1]);
  assert.throws(() => validate(good, old), /got shorter|backwards/);
});

// ---------- the Worker, with a fake D1
function fakeDb() {
  const rows = new Map();
  return { rows, prepare(sql) { let args = []; const st = { bind(...a) { args = a; return st; },
    async first() { const r = rows.get(args[0]); return r ? { value: r.value } : null; },
    async run() { rows.set(args[0], { value: args[1], updated_at: args[2] }); return {}; } }; return st; } };
}
const env = (db) => ({ DB: db, ALLOWED_ORIGINS: 'https://precisionmachining.co' });
const call = (e, path, init = {}) => worker.fetch(new Request('https://pm-metals.example' + path, init), e);

test('refresh stores the data, reports no change on the second run, and keeps old data when a run fails', async () => {
  const db = fakeDb(); const e = env(db);
  assert.deepEqual(await refresh(e, mkGet(), new Date(), mkPost()), { ok: true, changed: true, warnings: [] });
  const stored = db.rows.get('payload').value;
  assert.deepEqual(await refresh(e, mkGet(), new Date(), mkPost()), { ok: true, changed: false, warnings: [] });
  const bad = await refresh(e, mkGet({ fail: 'HTTP 500' }), new Date(), mkPost());
  assert.equal(bad.ok, false);
  assert.equal(db.rows.get('payload').value, stored, 'good data survives a failed run');
  const st = JSON.parse(db.rows.get('status').value);
  assert.equal(st.ok, false); assert.match(st.error, /HTTP 500/); assert.ok(st.failingSince, 'first failure time recorded'); assert.ok(st.latest.copper, 'last good latest months kept in the status');
  const since = JSON.parse(db.rows.get('status').value).failingSince;
  const worse = await refresh(e, mkGet({ xlsx: { drop: 2 } }), new Date(), mkPost());
  assert.equal(JSON.parse(db.rows.get('status').value).failingSince, since, 'failingSince keeps the first failure');
  assert.equal(worse.ok, false, 'older data does not replace newer');
  assert.equal(db.rows.get('payload').value, stored);
});

test('a steel warning is kept in the status with the time it started; a clean run clears it', async () => {
  const db = fakeDb(); const e = env(db);
  await refresh(e, mkGet(), new Date(), mkPost());
  await refresh(e, mkGet(), new Date(), async () => { throw new Error('quota'); });
  const a = JSON.parse(db.rows.get('status').value); assert.equal(a.ok, true); assert.match(a.warnings[0], /steel/); assert.ok(a.warnSince);
  await refresh(e, mkGet(), new Date(), async () => { throw new Error('quota'); });
  assert.equal(JSON.parse(db.rows.get('status').value).warnSince, a.warnSince);
  await refresh(e, mkGet(), new Date(), mkPost());
  const c = JSON.parse(db.rows.get('status').value); assert.equal(c.warnSince, null); assert.deepEqual(c.warnings, []); assert.equal(c.failingSince, null);
});

test('GET /api/metals: data with CORS for the site only; 503 before the first refresh; status; other methods refused', async () => {
  const db = fakeDb(); const e = env(db);
  assert.equal((await call(e, '/api/metals')).status, 503);
  await refresh(e, mkGet(), new Date(), mkPost());
  const ok = await call(e, '/api/metals', { headers: { origin: 'https://precisionmachining.co' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://precisionmachining.co');
  assert.match(ok.headers.get('cache-control'), /max-age=3600/);
  const body = await ok.json(); assert.equal(body.series.length, 6);
  const other = await call(e, '/api/metals', { headers: { origin: 'https://evil.example' } });
  assert.equal(other.headers.get('access-control-allow-origin'), null);
  const st = await (await call(e, '/api/metals/status')).json(); assert.equal(st.ok, true);
  assert.equal((await call(e, '/api/metals', { method: 'POST' })).status, 405);
  assert.equal((await call(e, '/nope')).status, 404);
  assert.equal((await call(e, '/api/metals', { method: 'OPTIONS', headers: { origin: 'https://precisionmachining.co' } })).status, 204);
});

test('POST /api/metals/refresh needs the admin token', async () => {
  const db = fakeDb(); const e = { ...env(db), ADMIN_TOKEN: 'secret-token' };
  assert.equal((await call(e, '/api/metals/refresh', { method: 'POST' })).status, 401);
  assert.equal((await call(e, '/api/metals/refresh', { method: 'POST', headers: { authorization: 'Bearer wrong' } })).status, 401);
  assert.equal((await call({ ...e, ADMIN_TOKEN: undefined }, '/api/metals/refresh', { method: 'POST', headers: { authorization: 'Bearer secret-token' } })).status, 401);
});

test('sameData ignores only the retrieval date', async () => {
  const a = await fetchPayload(mkGet(), mkPost(), null); const b = structuredClone(a); b.retrieved = '1999-01-01';
  assert.equal(sameData(a, b), true); b.series[0].points[0][1] += 1; assert.equal(sameData(a, b), false);
});
