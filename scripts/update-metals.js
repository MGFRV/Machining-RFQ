#!/usr/bin/env node
/*
 * Refreshes tools/data/metals-monthly.json from two free official sources (the only script that uses the network):
 *   1. World Bank Commodity Price Data ("Pink Sheet"), monthly, nominal USD: aluminium, copper, nickel, zinc, tin, lead.
 *      The values are monthly averages of the London Metal Exchange settlement prices. Licence: CC BY 4.0.
 *   2. U.S. Bureau of Labor Statistics Producer Price Index, iron and steel (WPU101), via the FRED CSV download.
 * Usage: node scripts/update-metals.js [--dry]     Exit code 0 = file is current or was rewritten, 1 = fetch or validation error.
 * It refuses to write if a series got shorter, lost its latest month, or a value is not a positive number.
 */
const fs = require('fs');
const path = require('path');
const { readSheet } = require('./lib/xlsx-lite.js');

const OUT = path.join(__dirname, '..', 'tools', 'data', 'metals-monthly.json');
const FIRST_YEAR = 2000;
const PAGE = 'https://www.worldbank.org/en/research/commodity-markets';
const UA = 'precisionmachining.co data refresh (static site build)';

const METALS = [
  { id: 'copper', col: 'Copper', name: 'Copper', desc: 'London Metal Exchange grade A copper, minimum 99.9935 % purity, cathodes and wire bar shapes, settlement price' },
  { id: 'aluminum', col: 'Aluminum', name: 'Aluminium', desc: 'London Metal Exchange unalloyed primary aluminium ingots, high grade, minimum 99.7 % purity, settlement price' },
  { id: 'nickel', col: 'Nickel', name: 'Nickel', desc: 'London Metal Exchange nickel cathodes, minimum 99.8 % purity, settlement price' },
  { id: 'zinc', col: 'Zinc', name: 'Zinc', desc: 'London Metal Exchange high grade zinc, minimum 99.95 % purity, settlement price' },
  { id: 'tin', col: 'Tin', name: 'Tin', desc: 'London Metal Exchange refined tin, 99.85 % purity, settlement price' },
  { id: 'lead', col: 'Lead', name: 'Lead', desc: 'London Metal Exchange refined lead, 99.97 % purity, settlement price' },
];

async function get(url, binary) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow' });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return binary ? Buffer.from(await r.arrayBuffer()) : r.text();
}

function monthlyFromPink(buf) {
  const rows = readSheet(buf, 'Monthly Prices');
  const hi = rows.findIndex((r) => r.some((c) => String(c).trim() === 'Copper'));
  if (hi < 0) throw new Error('header row with Copper not found');
  const head = rows[hi].map((c) => String(c).trim());
  const units = rows[hi + 1];
  const updated = rows.slice(0, hi).map((r) => r.join(' ')).join(' ').match(/Updated on ([A-Za-z]+ \d{1,2}, \d{4})/);
  const out = {};
  for (const m of METALS) {
    const ci = head.indexOf(m.col);
    if (ci < 0) throw new Error(`column ${m.col} not found`);
    if (!/\(\$\/mt\)/.test(units[ci] || '')) throw new Error(`unit of ${m.col} is ${units[ci]}, expected ($/mt)`);
    const pts = [];
    for (const r of rows.slice(hi + 2)) {
      const mm = /^(\d{4})M(\d{2})$/.exec(String(r[0] || '').trim());
      if (!mm || Number(mm[1]) < FIRST_YEAR) continue;
      const v = Number(r[ci]);
      if (r[ci] === '' || r[ci] === undefined || !Number.isFinite(v)) continue; // "…" marks a missing month
      pts.push([`${mm[1]}-${mm[2]}`, Math.round(v * 100) / 100]);
    }
    out[m.id] = pts;
  }
  return { series: out, updated: updated ? new Date(`${updated[1]} UTC`).toISOString().slice(0, 10) : null };
}

async function main() {
  const dry = process.argv.includes('--dry');
  const page = await get(PAGE);
  const link = (page.match(/https:\/\/thedocs\.worldbank\.org\/[^"'\s]*CMO-Historical-Data-Monthly\.xlsx/) || [])[0];
  if (!link) throw new Error('link to CMO-Historical-Data-Monthly.xlsx not found on the World Bank page');
  const pink = monthlyFromPink(await get(link, true));
  const csv = await get('https://fred.stlouisfed.org/graph/fredgraph.csv?id=WPU101');
  const steel = csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(',')).filter((c) => /^\d{4}-\d{2}-01$/.test(c[0]) && Number(c[0].slice(0, 4)) >= FIRST_YEAR && c[1] !== '.' && Number.isFinite(Number(c[1])))
    .map((c) => [c[0].slice(0, 7), Math.round(Number(c[1]) * 1000) / 1000]);

  const data = {
    about: 'Monthly metal prices and a steel price index for the metal prices page. Refreshed by scripts/update-metals.js; do not edit by hand.',
    retrieved: new Date().toISOString().slice(0, 10),
    sources: {
      worldBank: { name: 'World Bank Commodity Price Data (The Pink Sheet)', url: 'https://www.worldbank.org/en/research/commodity-markets', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', updated: pink.updated, file: link, note: 'Monthly averages in nominal US dollars per metric ton; the underlying prices are London Metal Exchange settlement prices' },
      bls: { name: 'U.S. Bureau of Labor Statistics, Producer Price Index by Commodity: Iron and Steel (WPU101), via FRED', url: 'https://fred.stlouisfed.org/series/WPU101', note: 'Index 1982 = 100, not seasonally adjusted' },
    },
    series: [
      ...METALS.map((m) => ({ id: m.id, name: m.name, kind: 'price', unit: 'usd_per_tonne', source: 'worldBank', desc: m.desc, points: pink.series[m.id] })),
      { id: 'steel', name: 'Steel (US producer price index)', kind: 'index', unit: 'index_1982', source: 'bls', desc: 'Iron and steel, all products, US producer prices', points: steel },
    ],
  };

  // validation
  for (const s of data.series) {
    if (s.points.length < 200) throw new Error(`${s.id}: only ${s.points.length} points`);
    const months = s.points.map((p) => p[0]);
    if (new Set(months).size !== months.length || [...months].sort().join() !== months.join()) throw new Error(`${s.id}: months not unique and ascending`);
    if (s.points.some((p) => !(p[1] > 0))) throw new Error(`${s.id}: a value is not positive`);
  }
  let old = null;
  try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* first run */ }
  if (old) {
    for (const s of old.series) {
      const n = data.series.find((x) => x.id === s.id);
      if (!n) throw new Error(`series ${s.id} disappeared`);
      if (n.points.length < s.points.length) throw new Error(`${s.id}: got shorter (${s.points.length} -> ${n.points.length})`);
      if (n.points[n.points.length - 1][0] < s.points[s.points.length - 1][0]) throw new Error(`${s.id}: latest month went backwards`);
    }
  }
  const same = old && JSON.stringify({ ...old, retrieved: 0 }) === JSON.stringify({ ...data, retrieved: 0 });
  const latest = data.series.map((s) => `${s.id} ${s.points[s.points.length - 1].join(' ')}`).join(', ');
  if (same) { console.log(`unchanged. latest: ${latest}`); return; }
  if (dry) { console.log(`DRY: would write ${OUT}. latest: ${latest}`); return; }
  fs.writeFileSync(OUT, JSON.stringify(data) + '\n');
  console.log(`written ${OUT}. latest: ${latest}`);
}

main().catch((e) => { console.error('update-metals failed:', e.message); process.exit(1); });
