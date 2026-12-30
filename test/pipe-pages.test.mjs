import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createPipe } from '../tools/assets/pipe.js';
import { f2 } from '../tools/assets/pipe-render.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { npsSlug, DESIGNATIONS } = require('../scripts/pipe-slug.js');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const P = createPipe(JSON.parse(read('tools', 'data', 'pipe-b3610.json')));

test('slugs are unique and every size and every designation has a page', () => {
  const sizeSlugs = P.sizes.map((z) => npsSlug(z.nps));
  assert.equal(new Set(sizeSlugs).size, 44);
  assert.deepEqual(fs.readdirSync(path.join(root, 'tools', 'pipe-sizes')).sort(), [...sizeSlugs].sort());
  const wanted = DESIGNATIONS.filter((d) => P.sizes.some((z) => P.pickWall(z, d.token))).map((d) => d.slug);
  assert.deepEqual(fs.readdirSync(path.join(root, 'tools', 'pipe-schedules')).sort(), [...wanted].sort());
  assert.equal(wanted.length, 14);
  for (const s of sizeSlugs) assert.ok(fs.existsSync(path.join(root, 'tools', 'pipe-sizes', s, 'index.html')));
});

test('the sitemap and the chart list every pipe page; the home page and the hub link the two tools', () => {
  const sitemap = read('sitemap.xml');
  const chart = read('tools', 'pipe-schedule-chart', 'index.html');
  for (const z of P.sizes) {
    const u = `/tools/pipe-sizes/${npsSlug(z.nps)}/`;
    assert.ok(sitemap.includes(`<loc>https://precisionmachining.co${u}</loc>`), u);
    assert.ok(chart.includes(`href="${u}"`), `chart ${u}`);
  }
  for (const d of DESIGNATIONS) {
    const u = `/tools/pipe-schedules/${d.slug}/`;
    assert.ok(sitemap.includes(`<loc>https://precisionmachining.co${u}</loc>`), u);
    assert.ok(chart.includes(`href="${u}"`), `chart ${u}`);
  }
  for (const s of ['pipe-weight-calculator', 'pipe-schedule-chart']) {
    assert.ok(sitemap.includes(`<loc>https://precisionmachining.co/tools/${s}/</loc>`), s);
    assert.ok(read('index.html').includes(`href="/tools/${s}/"`), `home ${s}`);
    assert.ok(read('tools', 'index.html').includes(`href="/tools/${s}/"`), `hub ${s}`);
  }
  assert.equal((sitemap.match(/\/tools\/pipe-sizes\//g) || []).length, 44);
  assert.equal((sitemap.match(/\/tools\/pipe-schedules\//g) || []).length, 14);
});

test('a size page shows the engine\u2019s numbers: OD, every wall, weights, the designations and the notes of the standard', () => {
  const z = P.findSize('2');
  const html = read('tools', 'pipe-sizes', 'nps-2', 'index.html');
  const w40 = P.pickWall(z, '40');
  assert.match(html, /NPS 2 \(DN 50\)/);
  assert.ok(html.includes('2.375 in (60.32 mm)'));
  for (const r of z.rows) assert.ok(html.includes(`<td>${r.tIn.toFixed(3)}</td><td>${f2(r.tMm)}</td>`), `wall ${r.tIn}`);
  assert.ok(html.includes(`${f2(w40.lbFt)} lb/ft`) && html.includes(`${f2(w40.kgM)} kg/m`));
  assert.ok(html.includes('/tools/pipe-schedules/schedule-40/'));
  assert.ok(html.includes('FAQPage'));
  const p8 = read('tools', 'pipe-sizes', 'nps-8', 'index.html');
  assert.match(p8, /prints 25\.58 for the wall in mm/);
  const p42 = read('tools', 'pipe-sizes', 'nps-42', 'index.html');
  assert.match(p42, /prints 527\.52 for the mass in kg\/m/);
  assert.match(read('tools', 'pipe-sizes', 'nps-20', 'index.html'), /372\.905/);
  assert.ok(!/prints 25\.58/.test(html));
});

test('a schedule page lists exactly the sizes that have the designation, with the standard\u2019s walls', () => {
  const html = read('tools', 'pipe-schedules', 'schedule-40', 'index.html');
  const have = P.sizes.filter((z) => P.pickWall(z, '40'));
  assert.equal((html.match(/<a href="\/tools\/pipe-sizes\/nps-[^"]*\/">NPS /g) || []).length >= have.length, true);
  for (const z of have) assert.ok(html.includes(`/tools/pipe-sizes/${npsSlug(z.nps)}/`), z.nps);
  for (const z of P.sizes.filter((x) => !P.pickWall(x, '40'))) assert.ok(!new RegExp(`<tr><th scope="row"><a href="/tools/pipe-sizes/${npsSlug(z.nps)}/">`).test(html), `NPS ${z.nps} has no Sch 40`);
  assert.match(html, /Schedule 40/);
  const sizeNames = have.map((z) => z.nps);
  assert.ok(sizeNames.includes('2') && sizeNames.includes('12'));
});

test('claims made in the page texts are true of the table', () => {
  // "Schedule 40 is the same wall as STD up to NPS 10, and not from NPS 12" (chart FAQ)
  for (const z of P.sizes) {
    const std = P.pickWall(z, 'STD'), s40 = P.pickWall(z, '40');
    if (!std || !s40) continue;
    if (z.npsValue <= 10) assert.equal(std, s40, `NPS ${z.nps}`);
    else assert.notEqual(std, s40, `NPS ${z.nps}`);
  }
  // DN 50 is NPS 2, DN 100 is NPS 4
  assert.equal(P.findSize('DN 50').nps, '2');
  assert.equal(P.findSize('DN 100').nps, '4');
  // no S schedules anywhere
  assert.ok(P.rows.every((r) => !/S/.test(String(r.sched))));
});

test('the pages say ASME and never cite a national adoption of a standard', () => {
  for (const f of ['tools/pipe-weight-calculator/index.html', 'tools/pipe-schedule-chart/index.html', 'tools/pipe-sizes/nps-4/index.html', 'tools/pipe-schedules/schedule-80/index.html']) {
    const html = read(...f.split('/'));
    assert.ok(html.includes('ASME B36.10M'), f);
    assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(html), f);
  }
  assert.ok(!/gost/i.test(read('tools', 'data', 'pipe-b3610.json')));
});
