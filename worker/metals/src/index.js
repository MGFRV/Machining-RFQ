/*
 * pm-metals: keeps the monthly metal prices of the "Metal prices" tool page up to date.
 *  - scheduled (every 6 hours; the sources change monthly, a failed run is simply retried): fetches the World Bank Pink Sheet and the BLS steel price index (BLS public API), validates them, stores the result in D1.
 *    A bad or shorter download never replaces good data; the error is recorded and visible at /api/metals/status.
 *  - POST /api/metals/refresh (Bearer ADMIN_TOKEN): run the same refresh now.
 *  - GET /api/metals: the stored data (CORS only for the site). GET /api/metals/status: when it was refreshed, latest month, last error.
 * It reads public data only and stores no personal data.
 */
import { fetchPayload, sameData } from './sources.js';

const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra } });

function cors(request, env) {
  const origin = request.headers.get('origin');
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return origin && allowed.includes(origin) ? { 'access-control-allow-origin': origin, vary: 'origin' } : { vary: 'origin' };
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function isAdmin(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const m = /^Bearer (.+)$/.exec(request.headers.get('authorization') || '');
  if (!m) return false;
  const [x, y] = await Promise.all([sha256Hex(m[1]), sha256Hex(env.ADMIN_TOKEN)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

const getKey = async (env, key) => (await env.DB.prepare('SELECT value FROM kv WHERE key = ?').bind(key).first())?.value ?? null;
const setKey = (env, key, value) => env.DB.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(key, value, new Date().toISOString()).run();

async function http(url, kind) {
  const r = await fetch(url, { headers: { 'user-agent': 'precisionmachining.co metal prices refresh' }, redirect: 'follow' });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return kind === 'bytes' ? new Uint8Array(await r.arrayBuffer()) : r.text();
}

async function httpPost(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'precisionmachining.co metal prices refresh' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

export async function refresh(env, get = http, now = new Date(), post = httpPost) {
  const checked = now.toISOString();
  try {
    const prevText = await getKey(env, 'payload');
    const prev = prevText ? JSON.parse(prevText) : null;
    const warnings = [];
    const next = await fetchPayload(get, post, prev, now, (w) => warnings.push(w));
    if (!sameData(prev, next)) await setKey(env, 'payload', JSON.stringify(next));
    const prevStatus = JSON.parse((await getKey(env, 'status')) || '{}');
    await setKey(env, 'status', JSON.stringify({ ok: true, checked, changed: !sameData(prev, next), latest: Object.fromEntries(next.series.map((s) => [s.id, s.points[s.points.length - 1][0]])), error: null, failingSince: null, warnings, warnSince: warnings.length ? (prevStatus.warnSince || checked) : null }));
    return { ok: true, changed: !sameData(prev, next), warnings };
  } catch (e) {
    const prevStatus = JSON.parse((await getKey(env, 'status')) || '{}');
    await setKey(env, 'status', JSON.stringify({ ...prevStatus, ok: false, checked, error: String(e && e.message || e).slice(0, 300), errorAt: checked, failingSince: prevStatus.failingSince || checked }));
    return { ok: false, error: String(e && e.message || e) };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const h = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-max-age': '86400' } });
    if (request.method === 'POST' && url.pathname === '/api/metals/refresh') {
      // run a refresh now (owner only): same code as the daily schedule
      if (!(await isAdmin(request, env))) return json({ ok: false, error: 'unauthorized' }, 401, h);
      return json(await refresh(env), 200, { ...h, 'cache-control': 'no-store' });
    }
    if (request.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405, h);
    if (url.pathname === '/api/metals') {
      const body = await getKey(env, 'payload');
      if (!body) return json({ ok: false, error: 'no_data' }, 503, { ...h, 'cache-control': 'no-store' });
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600', ...h } });
    }
    if (url.pathname === '/api/metals/status') {
      return json(JSON.parse((await getKey(env, 'status')) || '{"ok":false,"error":"never refreshed"}'), 200, { ...h, 'cache-control': 'no-store' });
    }
    return json({ ok: false, error: 'not_found' }, 404, h);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refresh(env));
  },
};
