import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const js = read('assets/site.js');
const css = read('assets/site.css');

test('result bar: script and style are in the shared files every page loads', () => {
  assert.match(js, /result-bar/);
  assert.match(js, /getElementById\('result'\)/);
  assert.match(css, /\.result-bar\s*\{ display: none; \}/); // hidden by default, shown only on a phone
  assert.match(css, /@media \(max-width: 760px\)[^}]*\{[\s\S]*\.result-bar\s*\{ position: fixed/);
});

test('result bar: it respects reduced motion and the phone safe area', () => {
  assert.match(js, /prefers-reduced-motion/);
  assert.match(css, /safe-area-inset-bottom/);
});

test('result bar: the headline rows of the pages that need one are marked', () => {
  assert.match(read('tools/assets/bolt-torque-render.js'), /<tr data-headline><th scope="row">Tightening torque T/);
  assert.match(read('tools/bolt-torque-calculator/index.html'), /data-headline/);
  assert.match(read('tools/metric-thread-calculator/index.html'), /data-headline/);
});

test('result bar: every calculator page loads the shared script that holds it', () => {
  const dirs = fs.readdirSync(new URL('../tools/', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const d of dirs) {
    const f = `tools/${d.name}/index.html`;
    if (!fs.existsSync(new URL('../' + f, import.meta.url))) continue;
    const html = read(f);
    if (!/id="result"/.test(html)) continue;
    assert.match(html, /\/assets\/site\.js/, `${f} has a result block but does not load site.js`);
  }
});
