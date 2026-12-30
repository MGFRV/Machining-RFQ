#!/usr/bin/env node
/*
 * Refreshes the FALLBACK snapshot tools/data/metals-monthly.json (what the metal prices page shows before, or without, the live
 * data of the pm-metals Worker, and what search engines see). The live data does not depend on this script: the Worker refreshes
 * itself on a schedule. Run this now and then, or in the same change as a rebuild.
 *   node scripts/update-metals.js              fetch the two sources directly (World Bank Pink Sheet, BLS steel price index from the BLS public API)
 *   node scripts/update-metals.js --worker     take what the Worker has stored (https://pm-metals.pmrfq.workers.dev/api/metals)
 *   add --dry to only report. Exit code 1 on any fetch or validation error; a shorter or older result never overwrites the file.
 */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'tools', 'data', 'metals-monthly.json');
const WORKER = 'https://pm-metals.pmrfq.workers.dev/api/metals';
const UA = 'precisionmachining.co data refresh (static site build)';

async function get(url, kind) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow' });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return kind === 'bytes' ? new Uint8Array(await r.arrayBuffer()) : r.text();
}

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

async function main() {
  const src = await import('../worker/metals/src/sources.js');
  const dry = process.argv.includes('--dry');
  let old = null;
  try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* first run */ }
  let data;
  if (process.argv.includes('--worker')) { data = JSON.parse(await get(WORKER, 'text')); src.validate(data, old); }
  else data = await src.fetchPayload(get, post, old);
  const latest = data.series.map((s) => `${s.id} ${s.points[s.points.length - 1].join(' ')}`).join(', ');
  if (src.sameData(old, data)) { console.log(`unchanged. latest: ${latest}`); return; }
  if (dry) { console.log(`DRY: would write ${OUT}. latest: ${latest}`); return; }
  fs.writeFileSync(OUT, JSON.stringify(data) + '\n');
  console.log(`written ${OUT}. latest: ${latest}`);
}

main().catch((e) => { console.error('update-metals failed:', e.message); process.exit(1); });
