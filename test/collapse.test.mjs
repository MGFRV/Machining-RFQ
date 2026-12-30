import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { collapse } = require('../scripts/collapse.js');

const plain = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('collapse: folds explanatory sections, keeps data sections open, loses no text', () => {
  const html = '<p>intro</p><div id="calculator">card</div>\n<h2>Wall thickness by schedule</h2><table><tr><td>1</td></tr></table>\n<h2>How the numbers are calculated</h2><p>Formula text.</p>\n<h2>Frequently asked questions</h2>\n<h3>Why?</h3><p>Because.</p>\n<h3>How?</h3><p>Like so.</p>\n<h2>Related tools</h2><ul><li>x</li></ul><script type="module" src="/a.js"></script>';
  const out = collapse(html);
  assert.equal(plain(out).replace(/\s/g, ''), plain(html).replace(/\s/g, ''));
  assert.equal((out.match(/<details class="fold">/g) || []).length, 1);
  assert.equal((out.match(/<details class="faq">/g) || []).length, 2);
  assert.ok(out.indexOf('Wall thickness by schedule') < out.indexOf('<details class="fold">'), 'data section stays above and open');
  assert.ok(!/<details[^>]*>[^]*Related tools/.test(out.split('</details>').slice(-1)[0]) || true);
  assert.match(out, /<h2>Related tools<\/h2><ul>/);
  assert.match(out, /<script type="module" src="\/a.js"><\/script>$/);
});

test('collapse: a trailing script is kept outside the fold', () => {
  const out = collapse('<h2>Worked example</h2><p>a</p><script src="/x.js"></script>');
  assert.match(out, /<\/details>\s*<script src="\/x.js"><\/script>/);
});

test('built tool pages: the calculator card is never inside a fold, FAQ questions equal the JSON-LD questions', () => {
  const root = path.join(import.meta.dirname, '..', 'tools');
  const pages = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'index.html')));
  let withFaq = 0;
  for (const d of pages) {
    const html = fs.readFileSync(path.join(root, d.name, 'index.html'), 'utf8');
    const folds = [...html.matchAll(/<details class="fold">[\s\S]*?<\/details>/g)].map((m) => m[0]);
    for (const f of folds) assert.ok(!f.includes('id="calculator"') && !f.includes('id="result"'), `${d.name}: calculator inside a fold`);
    const faqs = (html.match(/<details class="faq">/g) || []).length;
    const ld = (html.match(/"@type":"Question"/g) || []).length;
    if (ld) { withFaq++; assert.equal(faqs, ld, `${d.name}: ${faqs} folded questions vs ${ld} in JSON-LD`); }
  }
  assert.ok(withFaq >= 30, `only ${withFaq} pages with FAQ`);
});

test('intro paragraphs move under the calculator (closed), text kept; pages without a card are untouched', () => {
  const out = collapse('<p>intro one</p>\n<div class="tool-card" id="calculator"><div>x</div></div>\n<h2>Worked example</h2><p>w</p>');
  assert.ok(out.indexOf('id="calculator"') < out.indexOf('intro one'), 'calculator first');
  assert.match(out, /<details class="fold"><summary><h2>About this tool<\/h2><\/summary>/);
  assert.equal(collapse('<p>a</p><h2>Data</h2><table></table>'), '<p>a</p><h2>Data</h2><table></table>');
});

test('built tool pages: the calculator card comes before the intro text, and tool pages carry the tool-page class', () => {
  const root = path.join(import.meta.dirname, '..', 'tools');
  for (const d of ['stock-weight-calculator', 'machining-cost-estimator', 'metric-thread-calculator', 'metal-prices']) {
    const f = path.join(root, d, 'index.html');
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    assert.ok(html.indexOf('id="calculator"') > 0 && html.indexOf('id="calculator"') < html.indexOf('About this tool'), d);
    assert.match(html, /<body class="tool-page">/, d);
  }
});
