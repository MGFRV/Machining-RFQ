import { validateShop, validateRfq, validateClaim } from '../schema.js';

const MAX_BODY = 20 * 1024;
const RATE_LIMIT = 5;            // accepted-shaped POSTs per IP per hour
const STATUSES = ['pending', 'verified', 'rejected'];

const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }
});

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get('origin');
  if (origin && allowedOrigins(env).includes(origin)) {
    return { 'access-control-allow-origin': origin, 'vary': 'origin', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' };
  }
  return { vary: 'origin' };
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function safeEqual(a, b) {
  const [x, y] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

async function isAdmin(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const m = /^Bearer (.+)$/.exec(request.headers.get('authorization') || '');
  return !!m && (await safeEqual(m[1], env.ADMIN_TOKEN));
}

async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true; // optional layer
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token), remoteip: ip });
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const j = await r.json().catch(() => ({}));
  return j.success === true;
}

// Shared front door for every public POST: origin allow-list, JSON only, size cap, honeypot, per-IP rate limit, optional Turnstile.
// Returns { response } to stop early, or { body, cors } to continue.
async function guard(request, env) {
  const cors = corsHeaders(request, env);
  const origin = request.headers.get('origin');
  if (origin && !allowedOrigins(env).includes(origin)) return { response: json({ ok: false, error: 'forbidden_origin' }, 403, cors) };
  if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return { response: json({ ok: false, error: 'json_required' }, 415, cors) };

  const text = await request.text();
  if (text.length > MAX_BODY) return { response: json({ ok: false, error: 'too_large' }, 413, cors) };
  let body;
  try { body = JSON.parse(text); } catch { return { response: json({ ok: false, error: 'bad_json' }, 400, cors) }; }

  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (body && typeof body.hp === 'string' && body.hp.trim() !== '') return { response: json({ ok: true }, 200, cors) };

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ipHash = (await sha256Hex(`${env.IP_SALT || 'dev'}|${ip}`)).slice(0, 24);
  const now = new Date().toISOString();
  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();

  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE ip_hash = ? AND ts > ?').bind(ipHash, hourAgo).first();
  if ((recent?.n ?? 0) >= RATE_LIMIT) return { response: json({ ok: false, error: 'rate_limited' }, 429, { ...cors, 'retry-after': '3600' }) };
  await env.DB.prepare('INSERT INTO attempts (ip_hash, ts) VALUES (?, ?)').bind(ipHash, now).run();
  await env.DB.prepare('DELETE FROM attempts WHERE ts < ?').bind(new Date(Date.now() - 2 * 86400 * 1000).toISOString()).run();

  if (!(await verifyTurnstile(env, body?.cf_token, ip))) return { response: json({ ok: false, error: 'captcha_failed' }, 400, cors) };
  return { body, cors, now };
}

async function handleSubmit(request, env) {
  const g = await guard(request, env);
  if (g.response) return g.response;
  const { body, cors, now } = g;

  const res = validateShop(body);
  if (!res.ok) return json({ ok: false, error: 'validation', errors: res.errors }, 422, cors);

  const v = res.value;
  const data = JSON.stringify({ ...v, email: undefined });
  await env.DB.prepare(
    `INSERT INTO shops (id, email, status, created_at, updated_at, data) VALUES (?, ?, 'pending', ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at,
       status = CASE WHEN shops.status = 'rejected' THEN 'rejected' ELSE 'pending' END`
  ).bind(crypto.randomUUID(), v.email, now, now, data).run();

  return json({ ok: true }, 200, cors);
}

// Buyer -> one listed shop. We store it; a human forwards it (shop contacts never leave our side).
async function handleRfq(request, env) {
  const g = await guard(request, env);
  if (g.response) return g.response;
  const res = validateRfq(g.body);
  if (!res.ok) return json({ ok: false, error: 'validation', errors: res.errors }, 422, g.cors);
  const v = res.value;
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO rfqs (id, shop_id, status, created_at, updated_at, email, data) VALUES (?, ?, \'new\', ?, ?, ?, ?)')
    .bind(id, v.shop_id, g.now, g.now, v.email, JSON.stringify({ ...v, email: undefined, shop_id: undefined })).run();
  return json({ ok: true, ref: id.slice(0, 8) }, 200, g.cors);
}

// Shop owner (or anyone) asks to claim, correct or remove a listing. Removals are honoured by the next build.
async function handleClaim(request, env) {
  const g = await guard(request, env);
  if (g.response) return g.response;
  const res = validateClaim(g.body);
  if (!res.ok) return json({ ok: false, error: 'validation', errors: res.errors }, 422, g.cors);
  const v = res.value;
  await env.DB.prepare('INSERT INTO claims (id, shop_id, kind, status, created_at, updated_at, email, data) VALUES (?, ?, ?, \'open\', ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), v.shop_id, v.kind, g.now, g.now, v.email, JSON.stringify({ ...v, email: undefined, shop_id: undefined, kind: undefined })).run();
  return json({ ok: true }, 200, g.cors);
}

const CSV_COLS = ['id', 'status', 'created_at', 'updated_at', 'company_name', 'contact_name', 'email', 'phone', 'website', 'state', 'city', 'processes', 'materials', 'tolerance_best', 'batches', 'certs', 'secondary', 'machines_count', 'max_envelope_in', 'note'];

function csvCell(v) {
  let s = Array.isArray(v) ? v.join('|') : v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function rowToRecord(row) {
  return { id: row.id, status: row.status, created_at: row.created_at, updated_at: row.updated_at, email: row.email, ...JSON.parse(row.data) };
}

async function handleAdminList(request, env, url) {
  const status = url.searchParams.get('status');
  if (status && !STATUSES.includes(status)) return json({ ok: false, error: 'bad_status' }, 400);
  const rs = status
    ? await env.DB.prepare('SELECT * FROM shops WHERE status = ? ORDER BY created_at').bind(status).all()
    : await env.DB.prepare('SELECT * FROM shops ORDER BY created_at').all();
  const records = (rs.results || []).map(rowToRecord);
  if (url.searchParams.get('format') === 'csv') {
    const lines = [CSV_COLS.join(','), ...records.map((r) => CSV_COLS.map((c) => csvCell(r[c])).join(','))];
    return new Response(lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } });
  }
  return json({ ok: true, count: records.length, shops: records });
}

async function handleAdminStatus(request, env, id) {
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad_json' }, 400); }
  if (!STATUSES.includes(body?.status)) return json({ ok: false, error: 'bad_status' }, 400);
  const r = await env.DB.prepare('UPDATE shops SET status = ?, updated_at = ? WHERE id = ?').bind(body.status, new Date().toISOString(), id).run();
  if (!r.meta?.changes) return json({ ok: false, error: 'not_found' }, 404);
  return json({ ok: true });
}

const TABLES = {
  rfqs: { statuses: ['new', 'forwarded', 'closed', 'spam'], cols: ['id', 'shop_id', 'status', 'created_at', 'name', 'email', 'company', 'country', 'material', 'quantity', 'export_control', 'drawing_url', 'description', 'shop_name'] },
  claims: { statuses: ['open', 'done', 'rejected'], cols: ['id', 'shop_id', 'kind', 'status', 'created_at', 'name', 'email', 'role', 'message', 'shop_name'] }
};

async function handleAdminTable(env, url, table) {
  const t = TABLES[table];
  const status = url.searchParams.get('status');
  if (status && !t.statuses.includes(status)) return json({ ok: false, error: 'bad_status' }, 400);
  const rs = status
    ? await env.DB.prepare(`SELECT * FROM ${table} WHERE status = ? ORDER BY created_at`).bind(status).all()
    : await env.DB.prepare(`SELECT * FROM ${table} ORDER BY created_at`).all();
  const records = (rs.results || []).map((row) => ({ ...row, ...JSON.parse(row.data), data: undefined }));
  if (url.searchParams.get('format') === 'csv') {
    const lines = [t.cols.join(','), ...records.map((r) => t.cols.map((c) => csvCell(r[c])).join(','))];
    return new Response(lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } });
  }
  return json({ ok: true, count: records.length, [table]: records });
}

async function handleAdminTableStatus(request, env, table, id) {
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad_json' }, 400); }
  if (!TABLES[table].statuses.includes(body?.status)) return json({ ok: false, error: 'bad_status' }, 400);
  const r = await env.DB.prepare(`UPDATE ${table} SET status = ?, updated_at = ? WHERE id = ?`).bind(body.status, new Date().toISOString(), id).run();
  if (!r.meta?.changes) return json({ ok: false, error: 'not_found' }, 404);
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, '') || '/';

      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) });
      if (path === '/api/health') return json({ ok: true });
      if (path === '/api/shop' && request.method === 'POST') return await handleSubmit(request, env);
      if (path === '/api/rfq' && request.method === 'POST') return await handleRfq(request, env);
      if (path === '/api/claim' && request.method === 'POST') return await handleClaim(request, env);

      if (path.startsWith('/api/admin/')) {
        if (!(await isAdmin(request, env))) return json({ ok: false, error: 'unauthorized' }, 401);
        if (path === '/api/admin/shops' && request.method === 'GET') return await handleAdminList(request, env, url);
        for (const table of ['rfqs', 'claims']) {
          if (path === `/api/admin/${table}` && request.method === 'GET') return await handleAdminTable(env, url, table);
          const mt = new RegExp(`^/api/admin/${table}/([0-9a-f-]{36})/status$`).exec(path);
          if (mt && request.method === 'POST') return await handleAdminTableStatus(request, env, table, mt[1]);
        }
        const m = /^\/api\/admin\/shops\/([0-9a-f-]{36})\/status$/.exec(path);
        if (m && request.method === 'POST') return await handleAdminStatus(request, env, m[1]);
      }
      return json({ ok: false, error: 'not_found' }, 404);
    } catch (err) {
      console.error('intake error', err && err.message);
      return json({ ok: false, error: 'server_error' }, 500);
    }
  }
};
