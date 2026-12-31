import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { TOOLS, RELATED, relatedBlock } = require('../scripts/tools-related.js');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// every tool page of the site: tools/<slug>/index.html (the per-size and per-fit pages sit one level deeper)
const slugs = fs.readdirSync(path.join(root, 'tools'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, 'tools', d.name, 'index.html')))
  .map((d) => d.name).sort();

test('the map covers exactly the tool pages', () => {
  assert.deepEqual(Object.keys(TOOLS).sort(), slugs, 'TOOLS and the tool pages differ');
  assert.deepEqual(Object.keys(RELATED).sort(), slugs, 'RELATED and the tool pages differ');
});

test('each tool has 4 to 6 distinct related tools, none of them itself, all of them real', () => {
  for (const [slug, list] of Object.entries(RELATED)) {
    assert.ok(list.length >= 4 && list.length <= 6, `${slug}: ${list.length} links`);
    assert.equal(new Set(list).size, list.length, `${slug}: duplicates`);
    assert.ok(!list.includes(slug), `${slug}: links to itself`);
    for (const t of list) assert.ok(TOOLS[t], `${slug} -> ${t}: no such tool`);
  }
});

test('every tool is the target of at least 3 other tools (no orphans)', () => {
  const incoming = Object.fromEntries(slugs.map((s) => [s, 0]));
  for (const list of Object.values(RELATED)) for (const t of list) incoming[t] += 1;
  for (const [s, n] of Object.entries(incoming)) assert.ok(n >= 3, `${s}: only ${n} incoming`);
});

test('the built pages carry the Related tools block with every link of the map', () => {
  for (const slug of slugs) {
    const html = read(`tools/${slug}/index.html`);
    assert.ok(html.includes('<h2>Related tools</h2>'), `${slug}: no block`);
    for (const t of RELATED[slug]) assert.ok(html.includes(`<a href="/tools/${t}/"><strong>`), `${slug} -> ${t}`);
    assert.equal(html.split('<h2>Related tools</h2>').length - 1, 1, `${slug}: block twice`);
  }
  assert.equal(relatedBlock('no-such-tool'), '');
});

test('every internal link of the tool pages leads to a page that exists', () => {
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { if (e.isDirectory() && e.name !== 'assets' && e.name !== 'data') walk(`${d}/${e.name}`); else if (e.name === 'index.html') files.push(`${d}/${e.name}`); } };
  walk('tools');
  const bad = [];
  for (const f of files) {
    for (const m of read(f).matchAll(/href="(\/[^"#?]*)(?:[#?][^"]*)?"/g)) {
      const p = m[1];
      if (p === '/') continue;
      const ok = fs.existsSync(path.join(root, p, 'index.html')) || (path.extname(p) && fs.existsSync(path.join(root, p)));
      if (!ok) bad.push(`${f}: ${p}`);
    }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 10), []);
  assert.ok(files.length >= 90, `the walk found ${files.length} pages`);
});

test('no national-standard names in the map', () => {
  assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(read('scripts/tools-related.js')));
});

test('hub sections: every tool is in exactly one section and the section slugs are real tools', async () => {
  const { CATEGORIES } = require('../scripts/tools-related.js');
  const all = CATEGORIES.flatMap((c) => c.slugs);
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), [], 'listed twice');
  assert.deepEqual(Object.keys(TOOLS).filter((k) => !all.includes(k)), [], 'tool without a section');
  assert.deepEqual(all.filter((k) => !TOOLS[k]), [], 'section lists a tool that does not exist');
});

test('every tool has search keywords', () => {
  const { TOOLS, KEYWORDS } = require('../scripts/tools-related.js');
  assert.deepEqual(Object.keys(TOOLS).filter((k) => !KEYWORDS[k]), []);
  assert.deepEqual(Object.keys(KEYWORDS).filter((k) => !TOOLS[k]), []);
});

test('built hub: one line per tool in its section, a search box with the script, and the home page has the search form', async () => {
  const hub = fs.readFileSync(new URL('../tools/index.html', import.meta.url), 'utf8');
  assert.equal((hub.match(/<li data-tool /g) || []).length, Object.keys(TOOLS).length);
  for (const slug of Object.keys(TOOLS)) assert.ok(hub.includes(`href="/tools/${slug}/"`), slug);
  assert.match(hub, /data-tool-search/);
  assert.match(hub, /src="\/assets\/tool-search\.js"/);
  const home = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(home, /<form class="hero-search" action="\/tools\/" method="get"/);
});
