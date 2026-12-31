import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, emptyPart, load, patch, clear, sanitize, summaryLines, rfqUrl, rfqMaterial, rfqQuantity, steps, isEmpty } from '../tools/assets/part-store.js';
import { MATERIALS } from '../tools/assets/stock.js';

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('an empty or damaged store gives an empty part, never an exception', () => {
  const s = fake();
  assert.deepEqual(load(s), emptyPart());
  s.setItem(KEY, '{not json'); assert.deepEqual(load(s), emptyPart());
  s.setItem(KEY, '"a string"'); assert.deepEqual(load(s), emptyPart());
  assert.deepEqual(load({ getItem() { throw new Error('blocked'); } }), emptyPart(), 'storage that throws (private mode)');
});

test('patch merges numbers, keeps earlier ones, stamps the time and stores one result per tool', () => {
  const s = fake(); const t1 = new Date('2026-12-31T10:00:00Z'), t2 = new Date('2026-12-31T10:05:00Z');
  patch(s, { data: { material: 'steel', density: 7.85, qty: 10, blankVolume: 196.35 }, result: { slug: 'stock-weight-calculator', title: 'Stock', summary: 'Round bar 50 x 100 mm' } }, t1);
  const p = patch(s, { data: { partVolume: 15.7, size: [20, 20, 50] }, result: { slug: 'stl-volume-calculator', title: 'Model', summary: '15.7 cm3' } }, t2);
  assert.equal(p.data.material, 'steel'); assert.equal(p.data.partVolume, 15.7); assert.deepEqual(p.data.size, [20, 20, 50]);
  assert.equal(p.updated, t2.toISOString()); assert.deepEqual(Object.keys(p.results).sort(), ['stl-volume-calculator', 'stock-weight-calculator']);
  assert.deepEqual(load(s), p, 'what is stored is what patch returned');
});

test('invalid values are dropped, a null removes a field, unknown fields are ignored, text is cleaned and capped', () => {
  const s = fake();
  const p = patch(s, { data: { material: 'unobtainium', density: -3, qty: 12.9, blankVolume: NaN, size: [1, 2], rate: 1e9, currency: '¥', name: ` ${'x'.repeat(200)}\u0000 `, evil: 'x' } });
  assert.equal(p.data.material, undefined); assert.equal(p.data.density, undefined); assert.equal(p.data.qty, 12);
  assert.equal(p.data.blankVolume, undefined); assert.equal(p.data.size, undefined); assert.equal(p.data.rate, undefined); assert.equal(p.data.currency, undefined);
  assert.equal(p.data.name.length, 80); assert.equal(p.data.evil, undefined);
  assert.equal(patch(s, { data: { qty: null } }).data.qty, undefined);
});

test('stored data is re-checked on load: a hand-edited store cannot inject markup-sized junk or bad slugs', () => {
  const p = sanitize({ data: { qty: '5', name: 'ok' }, results: { 'good-tool': { title: 'T', summary: 'S' }, 'Bad Slug!': { title: 'T', summary: 'S' }, 'no-summary': { title: 'T' } } });
  assert.deepEqual(Object.keys(p.results), ['good-tool']); assert.equal(p.data.qty, undefined, 'a numeric string is not a number');
  const many = {}; for (let i = 0; i < 40; i++) many['tool-' + i] = { title: 'T', summary: 'S' };
  assert.equal(Object.keys(sanitize({ results: many }).results).length, 16);
});

test('clear removes everything', () => {
  const s = fake(); patch(s, { data: { qty: 3 } }); assert.ok(!isEmpty(load(s)));
  clear(s); assert.equal(s.m.size, 0); assert.ok(isEmpty(load(s)));
});

test('summary lines carry the part in words, with the mass from volume x density', () => {
  const s = fake();
  const p = patch(s, { data: { name: 'Bracket', material: 'al6061', density: 2.7, qty: 25, blankVolume: 196.35, blankMass: 0.53, blankNote: 'Round bar 50 x 100 mm', partVolume: 100, size: [40, 25, 10] }, result: { slug: 'machining-cost-estimator', title: 'Machining cost estimate', summary: '$41.20 per part at 25 pcs (my own rates)' } });
  patch(s, { result: { slug: 'stock-weight-calculator', title: 'Stock', summary: 'Round bar' } });
  const t = summaryLines(load(s)).join('\n');
  assert.ok(!/Stock:/.test(t), 'stock and model results are not repeated as text');
  assert.match(t, /Part: Bracket/); assert.match(t, /Material: Aluminium 6061 \(2\.7 g\/cm³\)/); assert.match(t, /Quantity: 25/);
  assert.match(t, /Blank: Round bar 50 x 100 mm, 0\.53 kg each, 196\.3 cm³/);
  assert.match(t, /Finished part: 100 cm³, 0\.27 kg, bounding box 40 × 25 × 10 mm/);
  assert.match(t, /Machining cost estimate: \$41\.20 per part at 25 pcs/);
});

test('request address: material and quantity map to the form lists; every material of the stock list maps; text is capped', () => {
  for (const m of MATERIALS) assert.ok(rfqMaterial(m.id), m.id);
  assert.deepEqual([1, 10, 11, 100, 101, 1000, 1001].map(rfqQuantity), ['1_10', '1_10', '11_100', '11_100', '101_1000', '101_1000', '1000_plus']);
  const s = fake(); const p = patch(s, { data: { material: 'ss316', qty: 50, name: 'Housing' } });
  const u = new URL('https://x' + rfqUrl(p, ['Part description:', 'Bolt circle: 6 holes on a 100 mm circle']));
  assert.equal(u.pathname, '/rfq/'); assert.equal(u.searchParams.get('material'), 'stainless'); assert.equal(u.searchParams.get('quantity'), '11_100');
  const d = u.searchParams.get('description'); assert.match(d, /^Bolt circle: 6 holes/); assert.match(d, /Part: Housing/); assert.ok(!/Part description:/.test(d), 'template headings are dropped');
  assert.ok(rfqUrl(p, ['x'.repeat(5000)]).length < 2300);
  assert.equal(rfqUrl(emptyPart()), '/rfq/');
});

test('steps: done marks follow what is stored and the last step carries the part to the form', () => {
  const s = fake(); const p = patch(s, { data: { blankVolume: 10, material: 'steel' } });
  const st = steps(p);
  assert.deepEqual(st.map((x) => x.done), [true, false, false, false, false, false]);
  assert.match(st.at(-1).href, /^\/rfq\/\?/);
});

import fs from 'node:fs';
test('built pages: every tool page loads the My part bar, the sheet exists and is not indexed, no tool script builds a mailto request any more', () => {
  const hub = fs.readFileSync(new URL('../tools/index.html', import.meta.url), 'utf8');
  assert.match(hub, /part-ui\.js/); assert.match(hub, /href="\/part\/"/);
  assert.match(fs.readFileSync(new URL('../tools/stock-weight-calculator/index.html', import.meta.url), 'utf8'), /part-ui\.js/);
  const sheet = fs.readFileSync(new URL('../part/index.html', import.meta.url), 'utf8');
  assert.match(sheet, /name="robots" content="noindex"/); assert.match(sheet, /part-sheet\.js/);
  const sitemap = fs.readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
  assert.ok(!sitemap.includes('/part/'), 'a personal page stays out of the sitemap');
  for (const f of fs.readdirSync(new URL('../tools/assets/', import.meta.url)).filter((x) => x.endsWith('.js'))) {
    const t = fs.readFileSync(new URL('../tools/assets/' + f, import.meta.url), 'utf8');
    assert.ok(!/mailto:rfq@/.test(t), `${f} still builds a mailto request`);
  }
  assert.match(fs.readFileSync(new URL('../privacy/index.html', import.meta.url), 'utf8'), /local storage/);
});
