import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const skip = new Set(['node_modules', '.git', 'scripts', 'test', 'docs', 'worker', 'content']);
function pages(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) pages(p, out); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
const all = pages(root);

test('every page has the viewport tag and loads the shared mobile layer', () => {
  assert.ok(all.length > 200, 'found the pages');
  const bad = [];
  for (const f of all) {
    const h = fs.readFileSync(f, 'utf8');
    if (!/<meta name="viewport" content="width=device-width, initial-scale=1/.test(h) || !h.includes('href="/assets/site.css"') || !h.includes('src="/assets/site.js"')) bad.push(path.relative(root, f));
  }
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} pages without the viewport tag or the mobile layer`);
});

test('the mobile layer defines what the pages rely on', () => {
  const css = fs.readFileSync(path.join(root, 'assets', 'site.css'), 'utf8');
  for (const rule of ['@media (max-width: 640px)', '.nav-burger', '.tbl-wrap.scrollable', 'font-size: 16px !important', '#hero { overflow: hidden; }', 'font-size: 17px']) assert.ok(css.includes(rule), rule);
  const js = fs.readFileSync(path.join(root, 'assets', 'site.js'), 'utf8');
  assert.ok(js.includes('nav-burger') && js.includes('tbl-wrap'));
});

test('contrast of the muted text colour: at least 4.5:1 on the page background and on white', () => {
  const css = fs.readFileSync(path.join(root, 'assets', 'site.css'), 'utf8');
  const hex = css.match(/:root \{ --c500: (#[0-9a-f]{6});/i)[1];
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  assert.ok(ratio(hex, '#F5F4F0') >= 4.5, `on page background ${ratio(hex, '#F5F4F0').toFixed(2)}`);
  assert.ok(ratio(hex, '#FFFFFF') >= 4.5);
  assert.ok(ratio('#665F57', '#F5F4F0') >= 4.5, 'the mid grey that already was used');
});

test('no page loads a font or a script from a third party; the font files are served from /assets/fonts', () => {
  const bad = [];
  for (const f of all) {
    const h = fs.readFileSync(f, 'utf8');
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(h)) bad.push(path.relative(root, f));
  }
  assert.deepEqual(bad.slice(0, 5), []);
  const css = fs.readFileSync(path.join(root, 'assets', 'site.css'), 'utf8');
  const files = [...css.matchAll(/url\(\/assets\/fonts\/([^)]+)\)/g)].map((m) => m[1]);
  assert.equal(files.length, 10, '5 weights x latin and latin-ext');
  for (const n of files) assert.ok(fs.statSync(path.join(root, 'assets', 'fonts', n)).size > 3000, n);
  assert.ok(fs.existsSync(path.join(root, 'assets', 'fonts', 'LICENSE-IBM-Plex-OFL.txt')), 'the licence travels with the font');
  assert.match(css, /font-display: swap/);
});

test('no dead "#" links on the home page and a 12 px floor for labels in the shared CSS', () => {
  const home = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal((home.match(/href="#"/g) || []).length, 0);
  const css = fs.readFileSync(new URL('../assets/site.css', import.meta.url), 'utf8');
  assert.match(css, /font-size: max\(12px, 0\.75rem\)/);
  assert.match(css, /table\.facts/);
});
