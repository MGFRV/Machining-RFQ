import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import worker from '../src/index.js';
import * as S from '../schema.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SQL = readFileSync(path.join(here, '..', 'schema.sql'), 'utf8');
const FORM = readFileSync(path.join(here, '..', '..', '..', 'for-shops', 'index.html'), 'utf8');

// Real SQLite behind a D1-shaped adapter, so the Worker's SQL runs for real.
function makeDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(SQL);
  return {
    raw: db,
    prepare(sql) {
      const st = db.prepare(sql);
      let args = [];
      const o = {
        bind(...a) { args = a; return o; },
        async run() { const r = st.run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
        async first() { return st.get(...args) ?? null; },
        async all() { return { results: st.all(...args) }; }
      };
      return o;
    }
  };
}

const ORIGIN = 'https://precisionmachining.co';
const goodShop = () => ({
  company_name: 'Acme Machine Works', contact_name: 'Pat Doe', email: 'Pat@Acme.example',
  state: 'oh', city: 'Dayton', phone: '555-0100', website: 'acme.example',
  processes: ['milling_5ax', 'turning'], materials: ['titanium', 'aluminum'], secondary: ['anodizing'],
  certs: ['as9100'], batches: ['prototype', 'low_1_100'], tolerance_best: '0.0005',
  machines_count: '12', max_envelope_in: '24', note: 'Aerospace brackets', consent: true, hp: ''
});
const env = (db, extra = {}) => ({ DB: db, ALLOWED_ORIGINS: `${ORIGIN},https://www.precisionmachining.co`, ADMIN_TOKEN: 'admin-secret', IP_SALT: 't', ...extra });
const post = (body, { origin = ORIGIN, ip = '1.1.1.1', ct = 'application/json', raw } = {}) => new Request('https://w.example/api/shop', {
  method: 'POST', headers: { 'content-type': ct, ...(origin ? { origin } : {}), 'cf-connecting-ip': ip }, body: raw ?? JSON.stringify(body)
});
const admin = (p, { method = 'GET', token = 'admin-secret', body } = {}) => new Request(`https://w.example${p}`, {
  method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined
});

test('validate: normalises a good submission', () => {
  const r = S.validateShop(goodShop());
  assert.equal(r.ok, true);
  assert.equal(r.value.email, 'pat@acme.example');
  assert.equal(r.value.state, 'OH');
  assert.equal(r.value.website, 'https://acme.example');
  assert.equal(r.value.machines_count, 12);
  assert.equal(r.value.max_envelope_in, 24);
});

test('validate: rejects bad input with per-field errors', () => {
  const bad = { ...goodShop(), email: 'nope', state: 'ZZ', processes: [], materials: ['unobtainium'], tolerance_best: '0.1', consent: false, machines_count: '-3', website: 'not a url' };
  const r = S.validateShop(bad);
  assert.equal(r.ok, false);
  for (const k of ['email', 'state', 'processes', 'materials', 'tolerance_best', 'consent', 'machines_count', 'website']) assert.ok(r.errors[k], `missing error for ${k}`);
});

test('validate: "none" cannot be combined, empty certs default to none, non-objects rejected', () => {
  assert.ok(S.validateShop({ ...goodShop(), certs: ['none', 'as9100'] }).errors.certs);
  assert.deepEqual(S.validateShop({ ...goodShop(), certs: [] }).value.certs, ['none']);
  assert.equal(S.validateShop(null).ok, false);
  assert.equal(S.validateShop([]).ok, false);
});

test('validate: strips control characters and truncates', () => {
  const r = S.validateShop({ ...goodShop(), note: 'a\u0000b'.repeat(500) });
  assert.equal(r.ok, true);
  assert.ok(!r.value.note.includes('\u0000'));
  assert.ok(r.value.note.length <= 600);
});

test('form page stays in sync with schema enums', () => {
  const groups = { processes: S.PROCESSES, materials: S.MATERIALS, certs: S.CERTS, secondary: S.SECONDARY, batches: S.BATCHES };
  for (const [name, allowed] of Object.entries(groups)) {
    const found = [...FORM.matchAll(new RegExp(`name="${name}" value="([^"]+)"`, 'g'))].map((m) => m[1]);
    assert.deepEqual([...found].sort(), [...allowed].sort(), `checkbox values for ${name}`);
  }
  const tol = [...FORM.matchAll(/<option value="(0\.\d+)">/g)].map((m) => m[1]);
  assert.deepEqual(tol.sort(), [...S.TOLERANCES].sort());
  const st = [...FORM.matchAll(/<option>([A-Z]{2})<\/option>/g)].map((m) => m[1]);
  assert.deepEqual(st.sort(), [...S.STATES].sort());
});

test('worker: stores a valid submission, email only in its own column', async () => {
  const db = makeDb();
  const res = await worker.fetch(post(goodShop()), env(db));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
  const rows = db.raw.prepare('SELECT * FROM shops').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'pat@acme.example');
  assert.equal(rows[0].status, 'pending');
  assert.ok(!rows[0].data.includes('pat@acme.example'));
  assert.equal(JSON.parse(rows[0].data).company_name, 'Acme Machine Works');
});

test('worker: re-submission updates the same row; rejected stays rejected', async () => {
  const db = makeDb();
  await worker.fetch(post(goodShop()), env(db));
  await worker.fetch(post({ ...goodShop(), city: 'Columbus' }), env(db));
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM shops').get().n, 1);
  assert.equal(JSON.parse(db.raw.prepare('SELECT data FROM shops').get().data).city, 'Columbus');
  db.raw.prepare("UPDATE shops SET status='rejected'").run();
  await worker.fetch(post({ ...goodShop(), city: 'Toledo' }, { ip: '2.2.2.2' }), env(db));
  assert.equal(db.raw.prepare('SELECT status FROM shops').get().status, 'rejected');
});

test('worker: honeypot, origin, content-type, size, json, validation', async () => {
  const db = makeDb();
  let r = await worker.fetch(post({ ...goodShop(), hp: 'http://spam' }), env(db));
  assert.equal(r.status, 200);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM shops').get().n, 0);
  r = await worker.fetch(post(goodShop(), { origin: 'https://evil.example' }), env(db));
  assert.equal(r.status, 403);
  r = await worker.fetch(post(goodShop(), { ct: 'text/plain' }), env(db));
  assert.equal(r.status, 415);
  r = await worker.fetch(post(null, { raw: 'x'.repeat(30000) }), env(db));
  assert.equal(r.status, 413);
  r = await worker.fetch(post(null, { raw: '{not json' }), env(db));
  assert.equal(r.status, 400);
  r = await worker.fetch(post({ ...goodShop(), email: 'bad' }), env(db));
  assert.equal(r.status, 422);
  assert.ok((await r.json()).errors.email);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM shops').get().n, 0);
});

test('worker: rate limit per IP, other IPs unaffected', async () => {
  const db = makeDb();
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await worker.fetch(post({ ...goodShop(), email: `s${i}@x.example` }, { ip: '9.9.9.9' }), env(db))).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429]);
  const other = await worker.fetch(post({ ...goodShop(), email: 'other@x.example' }, { ip: '8.8.8.8' }), env(db));
  assert.equal(other.status, 200);
});

test('worker: CORS preflight only for allowed origins; health; 404', async () => {
  const db = makeDb();
  let r = await worker.fetch(new Request('https://w.example/api/shop', { method: 'OPTIONS', headers: { origin: ORIGIN } }), env(db));
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
  r = await worker.fetch(new Request('https://w.example/api/shop', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }), env(db));
  assert.equal(r.headers.get('access-control-allow-origin'), null);
  assert.equal((await worker.fetch(new Request('https://w.example/api/health'), env(db))).status, 200);
  assert.equal((await worker.fetch(new Request('https://w.example/nope'), env(db))).status, 404);
});

test('admin: auth required; list, csv (formula-safe) and status change', async () => {
  const db = makeDb();
  await worker.fetch(post({ ...goodShop(), company_name: '=HYPERLINK("http://x")' }), env(db));
  assert.equal((await worker.fetch(admin('/api/admin/shops', { token: null }), env(db))).status, 401);
  assert.equal((await worker.fetch(admin('/api/admin/shops', { token: 'wrong' }), env(db))).status, 401);
  assert.equal((await worker.fetch(admin('/api/admin/shops'), env(db, { ADMIN_TOKEN: undefined }))).status, 401);

  let r = await worker.fetch(admin('/api/admin/shops?status=pending'), env(db));
  const j = await r.json();
  assert.equal(j.count, 1);
  assert.equal(j.shops[0].email, 'pat@acme.example');

  r = await worker.fetch(admin('/api/admin/shops?format=csv'), env(db));
  const csv = await r.text();
  assert.match(csv.split('\n')[0], /^id,status,created_at/);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`), 'formula neutralised');
  assert.ok(csv.includes('milling_5ax|turning'));

  const id = j.shops[0].id;
  r = await worker.fetch(admin(`/api/admin/shops/${id}/status`, { method: 'POST', body: { status: 'verified' } }), env(db));
  assert.equal(r.status, 200);
  assert.equal(db.raw.prepare('SELECT status FROM shops').get().status, 'verified');
  r = await worker.fetch(admin(`/api/admin/shops/${id}/status`, { method: 'POST', body: { status: 'hacked' } }), env(db));
  assert.equal(r.status, 400);
  r = await worker.fetch(admin('/api/admin/shops/00000000-0000-0000-0000-000000000000/status', { method: 'POST', body: { status: 'verified' } }), env(db));
  assert.equal(r.status, 404);
  assert.equal((await worker.fetch(admin('/api/admin/shops?status=bogus'), env(db))).status, 400);
});

// ---------- Directory: RFQ to a listed shop, claim / remove ----------
const postTo = (p, body, { origin = ORIGIN, ip = '2.2.2.2' } = {}) => new Request(`https://w.example${p}`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}), 'cf-connecting-ip': ip }, body: JSON.stringify(body)
});
const goodRfq = () => ({
  shop_id: 'no-ab12cd', shop_name: 'Almek Industri AS', name: 'Sam Buyer', email: 'Sam@Buyer.example', company: 'Buyer Inc', country: 'US',
  description: '50 pcs 6061 housings, 3-axis, drawings available, tolerance +/-0.05 mm', material: 'aluminum', quantity: '11_100',
  export_control: 'no', drawing_url: 'https://files.example/part.pdf', consent: true, hp: ''
});
const goodClaim = () => ({ shop_id: 'fi-0a1b2c3d', shop_name: 'Konepaja Oy', kind: 'remove', name: 'Owner', email: 'owner@shop.example', role: 'CEO', message: 'Please remove our listing.' });

test('rfq: stored as new, contact data is not echoed, admin can list and change status', async () => {
  const db = makeDb(); const e = env(db);
  const r = await worker.fetch(postTo('/api/rfq', goodRfq()), e);
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.ok, true); assert.equal(body.ref.length, 8);
  const list = await (await worker.fetch(admin('/api/admin/rfqs?status=new'), e)).json();
  assert.equal(list.count, 1);
  assert.equal(list.rfqs[0].shop_id, 'no-ab12cd');
  assert.equal(list.rfqs[0].email, 'sam@buyer.example');
  assert.equal(list.rfqs[0].material, 'aluminum');
  const st = await worker.fetch(admin(`/api/admin/rfqs/${list.rfqs[0].id}/status`, { method: 'POST', body: { status: 'forwarded' } }), e);
  assert.equal(st.status, 200);
  assert.equal((await (await worker.fetch(admin('/api/admin/rfqs?status=new'), e)).json()).count, 0);
  const csv = await (await worker.fetch(admin('/api/admin/rfqs?format=csv'), e)).text();
  assert.match(csv, /^id,shop_id,status/);
});

test('rfq: a direct request to the site (shop_id "site") is accepted and stored', async () => {
  const db = makeDb(); const e = env(db);
  const r = await worker.fetch(postTo('/api/rfq', { ...goodRfq(), shop_id: 'site', shop_name: '' }), e);
  assert.equal(r.status, 200);
  const list = await (await worker.fetch(admin('/api/admin/rfqs?status=new'), e)).json();
  assert.equal(list.rfqs[0].shop_id, 'site');
  assert.equal((await worker.fetch(postTo('/api/rfq', { ...goodRfq(), shop_id: 'Site2' }), e)).status, 422);
});

test('rfq: validation errors, bad shop id, missing consent', async () => {
  const e = env(makeDb());
  const r = await worker.fetch(postTo('/api/rfq', { ...goodRfq(), shop_id: 'x', email: 'bad', description: 'short', material: 'gold', quantity: '5', export_control: '', consent: false, drawing_url: 'javascript:alert(1)' }), e);
  assert.equal(r.status, 422);
  const { errors } = await r.json();
  for (const k of ['shop_id', 'email', 'description', 'material', 'quantity', 'export_control', 'consent', 'drawing_url']) assert.ok(errors[k], `missing ${k}`);
});

test('rfq/claim: origin allow-list, honeypot stores nothing, rate limit shared with other forms', async () => {
  const db = makeDb(); const e = env(db);
  assert.equal((await worker.fetch(postTo('/api/rfq', goodRfq(), { origin: 'https://evil.example' }), e)).status, 403);
  const hp = await worker.fetch(postTo('/api/claim', { ...goodClaim(), hp: 'bot' }), e);
  assert.equal((await hp.json()).ok, true);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM claims').get().n, 0);
  for (let i = 0; i < 5; i++) await worker.fetch(postTo('/api/rfq', goodRfq(), { ip: '9.9.9.9' }), e);
  assert.equal((await worker.fetch(postTo('/api/claim', goodClaim(), { ip: '9.9.9.9' }), e)).status, 429);
});

test('claim: remove request stored open, correct needs a message, admin closes it', async () => {
  const e = env(makeDb());
  assert.equal((await worker.fetch(postTo('/api/claim', goodClaim()), e)).status, 200);
  const bad = await worker.fetch(postTo('/api/claim', { ...goodClaim(), kind: 'correct', message: '' }), e);
  assert.equal(bad.status, 422);
  assert.ok((await bad.json()).errors.message);
  const list = await (await worker.fetch(admin('/api/admin/claims?status=open'), e)).json();
  assert.equal(list.count, 1); assert.equal(list.claims[0].kind, 'remove'); assert.equal(list.claims[0].shop_id, 'fi-0a1b2c3d');
  await worker.fetch(admin(`/api/admin/claims/${list.claims[0].id}/status`, { method: 'POST', body: { status: 'done' } }), e);
  assert.equal((await (await worker.fetch(admin('/api/admin/claims?status=open'), e)).json()).count, 0);
});

test('admin endpoints for rfqs/claims require the token', async () => {
  const e = env(makeDb());
  assert.equal((await worker.fetch(admin('/api/admin/rfqs', { token: null }), e)).status, 401);
  assert.equal((await worker.fetch(admin('/api/admin/claims', { token: 'wrong' }), e)).status, 401);
});

// ---------- Directory data: what may be public ----------
test('directory data: only whitelisted public fields, unique ids and slugs, no contacts, built pages exist', () => {
  const root = path.join(here, '..', '..', '..', 'directory');
  const shops = JSON.parse(readFileSync(path.join(root, 'data', 'shops.json'), 'utf8'));
  const ALLOWED = ['id', 'slug', 'cc', 'country', 'name', 'city', 'founded', 'employees', 'processes', 'materials', 'certs', 'industries', 'makers', 'source'];
  assert.ok(shops.length > 0);
  const ids = new Set(), slugs = new Set();
  for (const s of shops) {
    assert.deepEqual(Object.keys(s).sort(), [...ALLOWED].sort());
    assert.match(s.id, /^[a-z]{2}-[a-z0-9]{8}$/);
    assert.ok(!ids.has(s.id) && !slugs.has(`${s.cc}/${s.slug}`), 'duplicate id/slug');
    ids.add(s.id); slugs.add(`${s.cc}/${s.slug}`);
    assert.ok(s.processes.length > 0, 'a listed shop must show at least one process');
    assert.ok(!/@|https?:|www\./i.test(JSON.stringify(s)), `contact-like text in ${s.id}`);
    readFileSync(path.join(root, s.cc.toLowerCase(), s.slug, 'index.html'), 'utf8'); // throws if page missing
  }
  // every shop id used in RFQ/claim validation shape
  assert.ok(shops.every((s) => S.validateRfq({ ...goodRfq(), shop_id: s.id }).ok));
});
