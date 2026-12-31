import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = read('assets/site.css');
const js = read('assets/site.js');
const printCss = css.slice(css.indexOf('Printing a tool page'));

test('print: a tool page prints the tool and its tables, not the menu, sidebar, FAQ or related list', () => {
  for (const sel of ['nav', 'footer', '.article-sidebar', 'details.faq', 'details.fold', 'ul.tool-related', '.part-bar', '.result-bar', '.calc-actions']) {
    assert.ok(printCss.includes(`body:has(.tool-card) ${sel}`), `${sel} is not hidden in print`);
  }
  assert.match(printCss, /\.tbl-wrap \{ overflow: visible !important; \}/); // a scrolling wrapper would cut a wide table
  assert.match(printCss, /thead \{ display: table-header-group; \}/);
});

test('print: the printed page carries its address and the date, and a button opens the print dialog', () => {
  assert.match(js, /beforeprint/);
  assert.match(js, /afterprint/);
  assert.match(js, /location\.href/);
  assert.match(js, /Print or save as PDF/);
  assert.match(css, /\.print-source \{ display: none; \}/);
});

test('print: only tool pages are changed (the rules are scoped to pages with a tool card)', () => {
  const rules = printCss.split('\n').filter((l) => /^\s+(body|\.print-source)/.test(l) || /^\s+@page/.test(l));
  assert.ok(rules.length > 5);
  assert.ok(rules.every((l) => /body:has\(\.tool-card\)|\.print-source|@page/.test(l)));
});

test('keyboard: a skip link comes first, hidden until focused, and not printed', () => {
  assert.match(js, /skip-link/);
  assert.match(js, /Skip to content/);
  assert.match(css, /\.skip-link:focus \{ top: 8px;/);
  assert.match(css, /@media print \{ \.skip-link \{ display: none !important; \} \}/);
});
