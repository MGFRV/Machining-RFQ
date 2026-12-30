import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createInchThreads, sizeName, tpiText } from '../tools/assets/inch-threads.js';
import { createInchLimits, fMinor } from '../tools/assets/inch-limits.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { inchName, inchSlug } = require('../scripts/inch-slug.js');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const rd = (f) => JSON.parse(read('tools', 'data', f));
const T = createInchThreads(rd('inch-threads.json'));
const L = createInchLimits(rd('inch-thread-limits.json'));
const sizes = T.sizes();
const dirs = fs.readdirSync(path.join(root, 'tools', 'inch-threads')).sort();

test('the slug helper agrees with sizeName of the engine for every size, and slugs are unique', () => {
  const slugs = new Set();
  for (const D of sizes) {
    assert.equal(inchName(D), sizeName(D), `name of ${D}`);
    slugs.add(inchSlug(D));
  }
  assert.equal(slugs.size, sizes.length);
  assert.equal(sizes.length, 71);
  assert.deepEqual([...slugs].sort(), dirs);
});

test('every size has a page; the sitemap and the unified chart list all of them', () => {
  const sitemap = read('sitemap.xml');
  const chart = read('tools', 'unified-inch-thread-chart', 'index.html');
  for (const D of sizes) {
    const s = inchSlug(D);
    assert.ok(fs.existsSync(path.join(root, 'tools', 'inch-threads', s, 'index.html')), s);
    assert.ok(sitemap.includes(`<loc>https://precisionmachining.co/tools/inch-threads/${s}/</loc>`), `sitemap ${s}`);
    assert.ok(chart.includes(`href="/tools/inch-threads/${s}/"`), `chart ${s}`);
  }
  assert.equal((sitemap.match(/\/tools\/inch-threads\//g) || []).length, sizes.length);
});

test('each page: canonical, one h1, JSON-LD, no broken values, no national-standard names', () => {
  for (const D of sizes) {
    const s = inchSlug(D);
    const html = read('tools', 'inch-threads', s, 'index.html');
    assert.ok(html.includes(`<link rel="canonical" href="https://precisionmachining.co/tools/inch-threads/${s}/"`), `${s} canonical`);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${s} h1`);
    assert.ok(!/undefined|NaN|Infinity|\[object /.test(html), `${s} broken value`);
    assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(html), `${s} national standard`);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
    assert.ok(blocks.length >= 1, `${s} ld`);
    for (const b of blocks) JSON.parse(b[1]);
    assert.ok(html.includes('Frequently asked questions') && html.includes('Standards used'), `${s} sections`);
  }
});

test('each page lists every pitch of its size with the printed limits of the engine', () => {
  let checked = 0;
  for (const D of sizes) {
    const html = read('tools', 'inch-threads', inchSlug(D), 'index.html');
    const rows = T.rows.filter((r) => Math.abs(r.d - D) < 1e-9);
    const pitches = [...new Set(rows.map((r) => r.n))];
    for (const n of pitches) {
      assert.ok(html.includes(`${sizeName(D)}-${tpiText(n)}`), `${sizeName(D)}-${n} heading`);
      const row = L.get(D, n);
      if (!row) { assert.ok(html.includes('gives no limits of size'), `${sizeName(D)}-${n} note`); continue; }
      const i = L.int(row, '2B');
      assert.ok(html.includes(`<td>${fMinor(i.minmin, '2B')}</td><td>${fMinor(i.minmax, '2B')}</td>`), `${sizeName(D)}-${n} 2B minor limits`);
      checked += 1;
    }
  }
  assert.equal(checked, 343);
});

test('the one misprint of the standard is explained on the page of its size and nowhere else', () => {
  for (const D of sizes) {
    const html = read('tools', 'inch-threads', inchSlug(D), 'index.html');
    assert.equal(html.includes('One printed value of the standard is not copied'), Math.abs(D - 0.625) < 1e-9, inchSlug(D));
  }
});

test('previous and next links lead to the neighbouring sizes', () => {
  sizes.forEach((D, i) => {
    const html = read('tools', 'inch-threads', inchSlug(D), 'index.html');
    if (i > 0) assert.ok(html.includes(`Previous size: <a href="/tools/inch-threads/${inchSlug(sizes[i - 1])}/">`), `${inchSlug(D)} previous`);
    if (i < sizes.length - 1) assert.ok(html.includes(`Next size: <a href="/tools/inch-threads/${inchSlug(sizes[i + 1])}/">`), `${inchSlug(D)} next`);
  });
});

test('no national-standard names in the builder', () => {
  for (const f of ['scripts/inch-threads-build.js', 'scripts/inch-slug.js']) assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(read(f)), f);
});
