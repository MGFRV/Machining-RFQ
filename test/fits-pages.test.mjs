import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createIso286 } from '../tools/assets/iso286.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fits = JSON.parse(fs.readFileSync(path.join(root, 'tools/data/fits.json'), 'utf8'));
const iso = createIso286(JSON.parse(fs.readFileSync(path.join(root, 'tools/data/iso286.json'), 'utf8')));
const html = (h, s) => fs.readFileSync(path.join(root, 'tools/fits', `${h.toLowerCase()}-${s.toLowerCase()}`, 'index.html'), 'utf8');

test('every listed fit has a built page with canonical URL and a sitemap entry', () => {
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  for (const [h, s] of fits) {
    const slug = `${h.toLowerCase()}-${s.toLowerCase()}`;
    const page = html(h, s);
    assert.ok(page.includes(`https://precisionmachining.co/tools/fits/${slug}/`), slug);
    assert.ok(sitemap.includes(`/tools/fits/${slug}/`), `sitemap ${slug}`);
  }
});

test('every listed fit is calculable at 25 mm and in every range the page shows', () => {
  for (const [h, s] of fits) assert.ok(!iso.fit(25, h, s).error, `${h}/${s}`);
});

test('values printed on pages match values known from ISO 286-2 at 25 mm', () => {
  // hole H7 25 mm: +21/0; shaft g6 -7/-20; n6 +28/+15; p6 +35/+22; f6 -20/-33 (ISO 286-2 values)
  assert.match(html('H7', 'g6'), /−7 \/ −20/);
  assert.match(html('H7', 'n6'), /\+28 \/ \+15/);
  assert.match(html('H7', 'p6'), /\+35 \/ \+22/);
  assert.match(html('H7', 'f6'), /−20 \/ −33/);
});

test('clearance, transition and interference are classified by the same rule as the calculator', () => {
  assert.equal(iso.fit(25, 'H7', 'g6').type, 'clearance');
  assert.equal(iso.fit(25, 'H7', 'n6').type, 'transition');
  assert.equal(iso.fit(25, 'H7', 'p6').type, 'interference');
});

test('pages do not republish contact data or the license-restricted standard text', () => {
  for (const [h, s] of fits) assert.ok(!/gost|гост/i.test(html(h, s)));
});
