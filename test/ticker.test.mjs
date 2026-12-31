import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const js = read('assets/site.js');
const css = read('assets/site.css');

// run the shared script against an empty page: the pure part of the strip is exposed on window
function load() {
  const noop = () => {};
  const document = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener: noop, createElement: () => ({ setAttribute: noop, addEventListener: noop, classList: { add: noop } }), body: null };
  const window = { addEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }) };
  window.top = window; window.self = window;
  vm.runInNewContext(js, { window, document, sessionStorage: { getItem: () => null }, localStorage: { getItem: () => null }, setTimeout, clearTimeout });
  return window.pmMetalStrip;
}
const S0 = load();
const S = { items: (d) => JSON.parse(JSON.stringify(S0.items(d))), monthLabel: S0.monthLabel }; // plain objects: the script ran in another realm
const data = JSON.parse(read('tools/data/metals-monthly.json'));

test('metal strip: one entry per metal of the metals page, in the same order, with the change on the month before', () => {
  const list = S.items(data);
  assert.deepEqual(list.map((x) => x.id), ['copper', 'aluminum', 'nickel', 'zinc', 'tin', 'steel']);
  for (const it of list) {
    const s = data.series.find((x) => x.id === it.id);
    const [a, b] = [s.points.at(-1), s.points.at(-2)];
    assert.equal(it.month, a[0]);
    assert.ok(Math.abs(it.pct - (a[1] / b[1] - 1) * 100) < 1e-9, it.id);
    assert.ok(/^(\$[\d,]+\/t|\d+\.\d)$/.test(it.text), `${it.id}: ${it.text}`);
  }
  const cu = list[0], st = list[5];
  assert.equal(cu.text, '$' + Math.round(data.series[0].points.at(-1)[1]).toLocaleString('en-US') + '/t');
  assert.equal(st.text, data.series.find((x) => x.id === 'steel').points.at(-1)[1].toFixed(1)); // an index, not dollars
});

test('metal strip: bad or short data leaves the strip out instead of showing wrong numbers', () => {
  assert.deepEqual(S.items(null), []);
  assert.deepEqual(S.items({}), []);
  assert.deepEqual(S.items({ series: [{ id: 'copper', kind: 'price', points: [['2026-01', 5]] }] }), []);
  assert.deepEqual(S.items({ series: [{ id: 'copper', kind: 'price', points: [['2026-01', 0], ['2026-02', 5]] }] }), []);
  assert.equal(S.items({ series: [{ id: 'tin', kind: 'price', points: [['2026-01', 100], ['2026-02', 110]] }] })[0].pct.toFixed(1), '10.0');
  assert.equal(S.monthLabel('2026-11'), 'Nov 2026');
});

test('metal strip: the script says what the numbers are, can be paused and closed, and respects reduced motion', () => {
  assert.match(js, /monthly averages/i);
  assert.match(js, /mt-pause/); assert.match(js, /aria-pressed/); assert.match(js, /pm-ticker-off/);
  assert.match(js, /prefers-reduced-motion/);
  assert.match(js, /pm-metals\.pmrfq\.workers\.dev\/api\/metals/); assert.match(js, /\/tools\/data\/metals-monthly\.json/);
  assert.match(js, /tabindex="-1"/); // the items of the scrolling line are not tab stops
});

test('metal strip: style sits under the 64 px header, stops on hover and keyboard focus, is not printed, and stays still for reduced motion', () => {
  assert.match(css, /\.metal-ticker \{ position: fixed; top: 64px;/);
  assert.match(css, /\.metal-ticker:hover \.mt-track\.run, \.metal-ticker:has\(:focus-visible\) \.mt-track\.run, \.metal-ticker\.paused \.mt-track\.run \{ animation-play-state: paused; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[^}]*\.mt-track\.run \{ animation: none; \}/);
  assert.match(css, /@media print \{ \.metal-ticker \{ display: none !important; \}/);
  assert.match(css, /@media \(scripting: none\) \{ html body:not\(\.ticker-off\) \{ padding-top: 0; \} \}/);
  assert.match(js, /classList\.add\('ticker-off'\)/);
  assert.match(css, /html body:not\(\.ticker-off\) \{ padding-top: 32px; \}/);
});

test('metal strip: every page loads the two shared files that hold it', () => {
  const walk = (d) => fs.readdirSync(new URL('../' + d, import.meta.url), { withFileTypes: true }).flatMap((e) => {
    if (['node_modules', '.git', '.gstack', 'vendor', 'docs', 'worker', 'content', 'scripts', 'test'].includes(e.name)) return [];
    const p = d ? `${d}/${e.name}` : e.name;
    return e.isDirectory() ? walk(p) : e.name.endsWith('.html') ? [p] : [];
  });
  const pages = walk('');
  assert.ok(pages.length > 300, `pages: ${pages.length}`);
  for (const f of pages) { const h = read(f); assert.ok(/assets\/site\.js/.test(h) && /assets\/site\.css/.test(h) && /<nav>/.test(h), `${f}: needs site.js, site.css and the nav`); }
});
