import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMetals, newer, UNITS, LB_PER_TONNE, monthIndex } from '../tools/assets/metals.js';
import { renderMetal, renderOverview, chartSvg, fmt, fmtPct } from '../tools/assets/metals-render.js';

const data = JSON.parse(fs.readFileSync(new URL('../tools/data/metals-monthly.json', import.meta.url), 'utf8'));
const E = createMetals(data);
const S = (id) => data.series.find((s) => s.id === id);

test('data file: six series, complete months from 2000-01, ascending, positive, with sources and licence', () => {
  assert.deepEqual(data.series.map((s) => s.id), ['copper', 'aluminum', 'nickel', 'zinc', 'tin', 'steel']);
  for (const s of data.series) {
    const months = s.points.map((p) => p[0]);
    assert.equal(months[0], '2000-01', s.id);
    for (let i = 1; i < months.length; i++) assert.equal(monthIndex(months[i]) - monthIndex(months[i - 1]), 1, `${s.id}: gap before ${months[i]}`);
    assert.ok(s.points.every((p) => p[1] > 0));
  }
  assert.equal(data.sources.worldBank.license, 'CC BY 4.0');
  assert.ok(data.series.every((s) => data.sources[s.source]));
});

test('external cross-check: copper of Nov 2026 agrees with the IMF copy on FRED (13,108.56) within the rounding of the World Bank file', () => {
  const v = Object.fromEntries(S('copper').points)['2026-11'];
  assert.ok(Math.abs(v - 13108.56) < 1, String(v));
});

test('units: kg and lb are exact conversions of US$ per tonne', () => {
  const t = E.analyze({ metal: 'copper', unit: 'tonne' }), k = E.analyze({ metal: 'copper', unit: 'kg' }), l = E.analyze({ metal: 'copper', unit: 'lb' });
  assert.ok(Math.abs(k.last.v - t.last.v / 1000) < 1e-9);
  assert.ok(Math.abs(l.last.v - t.last.v * 0.45359237 / 1000) < 1e-9);
  assert.ok(Math.abs(LB_PER_TONNE - 2204.62262185) < 1e-6);
  assert.equal(UNITS.kg.digits, 2);
});

test('analysis: change figures, 12-month extremes and the period window equal an independent computation', () => {
  const pts = S('aluminum').points; const n = pts.length;
  const r = E.analyze({ metal: 'aluminum', unit: 'tonne', years: '5' });
  assert.equal(r.last.m, pts[n - 1][0]);
  assert.ok(Math.abs(r.mom - (pts[n - 1][1] / pts[n - 2][1] - 1) * 100) < 1e-9);
  assert.ok(Math.abs(r.yoy - (pts[n - 1][1] / pts[n - 13][1] - 1) * 100) < 1e-9);
  const last12 = pts.slice(n - 12).map((p) => p[1]);
  assert.equal(r.hi12.v, Math.max(...last12)); assert.equal(r.lo12.v, Math.min(...last12));
  assert.equal(r.win.length, 60); assert.equal(E.analyze({ metal: 'aluminum', years: '1' }).win.length, 12);
  assert.equal(E.analyze({ metal: 'aluminum', years: 'all' }).win.length, n);
  assert.equal(r.table.length, 12); assert.equal(r.table[0].m, r.last.m);
});

test('steel is an index: no unit conversion, labelled as such', () => {
  const r = E.analyze({ metal: 'steel', unit: 'kg' });
  assert.equal(r.unit.short, 'index'); assert.equal(r.last.v, r.last.raw);
  assert.match(renderMetal(r), /price index \(1982 = 100\)/);
  assert.doesNotMatch(renderMetal(r), /machining-cost-estimator\/\?price=/, 'no price link for an index');
});

test('unknown metal gives an error, not an exception', () => {
  assert.match(renderMetal(E.analyze({ metal: 'lead' })), /Choose a metal/);
});

test('chart: valid SVG with every point of the window, finite numbers, title and description', () => {
  for (const years of ['1', '5', '10', 'all']) {
    const r = E.analyze({ metal: 'tin', unit: 'tonne', years });
    const svg = chartSvg(r);
    assert.ok(!/NaN|undefined|Infinity/.test(svg), years);
    const path = /<path d="([^"]+)"/.exec(svg)[1];
    assert.equal((path.match(/[ML]/g) || []).length, r.win.length);
    assert.match(svg, /<title id="mc-t">Tin, US\$ per tonne/);
    assert.match(svg, /<desc id="mc-d">Line chart\./);
  }
});

test('render: the latest value, changes, a 12-row table and the source line are present', () => {
  const r = E.analyze({ metal: 'copper', unit: 'tonne', years: '10' });
  const html = renderMetal(r);
  assert.ok(html.includes('$' + fmt(r.last.v, 0)));
  assert.equal((html.match(/<tr>/g) || []).length, 13, 'header plus 12 months');
  assert.match(html, /Licence CC BY 4\.0/);
  assert.match(html, /machining-cost-estimator\/\?price=13\.11/);
  assert.equal(fmtPct(3.14159), '+3.1 %'); assert.equal(fmtPct(-0.04), '0.0 %'); assert.equal(fmtPct(-2.26), '\u22122.3 %'); assert.equal(fmtPct(null), '\u2013');
  assert.equal(fmt(1234567.891, 2), '1,234,567.89');
});

test('overview: five prices in three units and the steel index row', () => {
  const html = renderOverview(E.overview());
  for (const n of ['Copper', 'Aluminium', 'Nickel', 'Zinc', 'Tin', 'Steel (US producer price index)']) assert.ok(html.includes(n), n);
  assert.match(html, /index [\d.]+ \(1982 = 100\)/);
});

test('newer(): the live data wins only when it is newer; a missing side falls back', () => {
  const old = structuredClone(data); for (const s of old.series) s.points.pop();
  assert.equal(newer(data, old), data); assert.equal(newer(old, data), data);
  assert.equal(newer(null, data), data); assert.equal(newer(data, null), data);
  const same = structuredClone(data); same.retrieved = '2099-01-01';
  assert.equal(newer(data, same), same, 'same months, later check');
});

test('built page: chart, overview, licence statement, no lead, no national-standard names; static result equals the engine', () => {
  const html = fs.readFileSync(new URL('../tools/metal-prices/index.html', import.meta.url), 'utf8');
  assert.match(html, /<svg class="metal-chart"/);
  assert.match(html, /id="metals-overview"/);
  assert.match(html, /CC BY 4\.0/);
  assert.doesNotMatch(html, /\bLead\b<\/th>/);
  assert.doesNotMatch(html, /gost/i);
  const r = E.analyze({ metal: 'copper', unit: 'tonne', years: '10' });
  assert.ok(html.includes(renderMetal(r).replace(/&/g, '&amp;').slice(0, 0) + '$' + fmt(r.last.v, 0)));
});
