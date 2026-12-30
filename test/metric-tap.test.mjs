import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThread } from '../tools/assets/thread.js';
import { createDrills } from '../tools/assets/drills.js';
import { metricTap, parseMetric, findMetric, percentMetric, percentMetricOld } from '../tools/assets/metric-tap.js';
import { renderMetricTap, metricTapRows } from '../tools/assets/metric-tap-render.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));
const data = rd('tools', 'data', 'thread-metric.json');
const T = createThread(data);
const Dr = createDrills(rd('tools', 'data', 'drill-sizes.json'));
const all = [];
for (const s of T.sizes) for (const P of T.pitches(s)) all.push([s.d, P]);

test('class 6H minor-diameter limits: basic D1 plus the grade-6 tolerance of ISO 965-1 Table 2', () => {
  let n = 0;
  for (const [d, P] of all) {
    const r = metricTap(T, Dr, d, P);
    if (r.error || r.usedCls !== '6H') continue;
    n += 1;
    const min = Math.round((d - 1.082532 * P) * 1000 + 1e-9);
    assert.equal(Math.round(r.minor.min * 1000), min, `M${d}x${P} min`);
    assert.equal(Math.round(r.minor.max * 1000), min + data.TD1[String(P)][6], `M${d}x${P} max`);
  }
  assert.ok(n >= 70, `only ${n} sizes checked`);
});

test('the drill list is exactly the drills inside the limits (brute force over the drill table, in micrometres)', () => {
  for (const [d, P] of all) {
    const r = metricTap(T, Dr, d, P);
    if (r.error) continue;
    const lo = Math.round(r.minor.min * 1000), hi = Math.round(r.minor.max * 1000);
    const want = Dr.groups.filter((g) => Math.round(g.mm * 1000) >= lo && Math.round(g.mm * 1000) <= hi).map((g) => g.mm);
    assert.deepEqual(r.list.map((x) => x.g.mm), want, `M${d}x${P}`);
  }
});

test('every thread of the drill table range has at least one drill; percentages stay within 0..100 for class 6H', () => {
  let rows = 0;
  for (const [d, P] of all) {
    const r = metricTap(T, Dr, d, P);
    if (r.error || r.minor.min > 25) continue;
    rows += 1;
    assert.ok(r.list.length >= 1, `M${d}x${P}: no drill`);
    for (const x of r.list) {
      assert.ok(x.pct <= 100 + 1e-6 && x.pct > 0, `M${d}x${P} ${x.pct}`);
      assert.ok(x.pctOld < x.pct, 'the older 1.299 P figure is lower');
    }
  }
  assert.equal(metricTapRows(T, Dr).length, rows);
  assert.equal(rows, 38);
});

test('percent of full thread: the basic minor diameter is 100 %, diameter minus pitch is 92.4 % / 77.0 %', () => {
  assert.ok(Math.abs(percentMetric(10, 1.5, 10 - 1.0825317547 * 1.5) - 100) < 1e-9);
  for (const [d, P] of [[6, 1], [10, 1.5], [24, 3]]) {
    assert.ok(Math.abs(percentMetric(d, P, d - P) - 92.376) < 0.01);
    assert.ok(Math.abs(percentMetricOld(d, P, d - P) - 76.980) < 0.01);
  }
});

test('shop rule "drill = d - P" lies inside the 6H band of every thread of the table', () => {
  for (const [d, P] of all) {
    const r = metricTap(T, Dr, d, P);
    if (r.error || r.minor.min > 25) continue;
    const u = Math.round((d - P) * 1000);
    assert.ok(u >= Math.round(r.minor.min * 1000) && u <= Math.round(r.minor.max * 1000), `M${d}x${P}`);
  }
});

test('other classes: 7H widens the band upward, 6G raises the minimum by the fundamental deviation', () => {
  const a = metricTap(T, Dr, 10, 1.5, '6H'), b = metricTap(T, Dr, 10, 1.5, '7H'), g = metricTap(T, Dr, 10, 1.5, '6G');
  assert.equal(b.minor.min, a.minor.min);
  assert.ok(b.minor.max > a.minor.max);
  assert.equal(Math.round((g.minor.min - a.minor.min) * 1000), data.fd['1.5'].G);
  assert.equal(Math.round((g.minor.max - a.minor.max) * 1000), data.fd['1.5'].G);
  assert.ok(metricTap(T, Dr, 10, 1.5, 'xx').error);
});

test('where ISO 965-1 prints no 6H the finer class is used and said so; sizes not in ISO 262 are rejected', () => {
  const r = metricTap(T, Dr, 1, 0.25);
  assert.equal(r.usedCls, '5H');
  assert.equal(r.cls, '6H');
  assert.ok(renderMetricTap(T, Dr, 'M1', '6H').includes('prints no 6H'));
  assert.ok(metricTap(T, Dr, 10, 1.4).error);
  assert.ok(metricTap(T, Dr, 10, 1.5, '6H').error === undefined);
});

test('threads larger than the drill table: limits are given and the table end is stated', () => {
  const r = metricTap(T, Dr, 30, 3.5);
  assert.equal(r.list.length, 0);
  assert.ok(renderMetricTap(T, Dr, 'M30', '6H').includes('ends at 25 mm'));
});

test('the text parser: M10, M10x1.25, 10 x 1,5, M8 fine, nonsense', () => {
  assert.deepEqual(parseMetric('M10'), { d: 10, P: null, kind: null });
  assert.deepEqual(parseMetric('M10x1.25'), { d: 10, P: 1.25, kind: null });
  assert.deepEqual(parseMetric('10 x 1,5'), { d: 10, P: 1.5, kind: null });
  assert.deepEqual(parseMetric('m10\u00d71.25'), { d: 10, P: 1.25, kind: null });
  assert.deepEqual(parseMetric('M8 fine'), { d: 8, P: null, kind: 'fine' });
  assert.ok(parseMetric('').error && parseMetric('abc').error && parseMetric('M0').error);
  assert.equal(findMetric(T, parseMetric('M10')).length, 3);
  assert.equal(findMetric(T, parseMetric('M10 coarse')).length, 1);
  assert.equal(findMetric(T, parseMetric('M10 fine')).length, 2);
  assert.equal(findMetric(T, parseMetric('M10x1.4')).length, 0);
});

test('the finder: result for M10, unknown sizes and pitches, bad class', () => {
  const h = renderMetricTap(T, Dr, 'M10', '6H');
  assert.ok(h.includes('8.376') && h.includes('8.676') && h.includes('8.5 mm'));
  assert.equal((h.match(/<h3>/g) || []).length, 3);
  assert.ok(renderMetricTap(T, Dr, 'M9', '6H').includes('not a size selected in ISO 262'));
  assert.ok(renderMetricTap(T, Dr, 'M10x1.4', '6H').includes('Listed pitches'));
  assert.ok(renderMetricTap(T, Dr, 'M10', '6Q').includes('calc-error'));
  assert.ok(!/undefined|NaN/.test(renderMetricTap(T, Dr, 'M12', '7H')));
});

test('the built page has the finder result, the table, the links and no national-standard name', () => {
  const html = fs.readFileSync(path.join(root, 'tools', 'metric-tap-drill-chart', 'index.html'), 'utf8');
  assert.ok(html.includes('8.376') && html.includes('M27\u00d72'));
  assert.equal((html.match(/<tr><th scope="row">M\d/g) || []).length, 38 + 6, 'table rows plus worked examples');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(index.includes('/tools/metric-tap-drill-chart/'), 'home page link');
  assert.ok(fs.readFileSync(path.join(root, 'tools', 'index.html'), 'utf8').includes('/tools/metric-tap-drill-chart/'), 'hub link');
  assert.ok(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('/tools/metric-tap-drill-chart/'), 'sitemap');
  assert.ok(fs.readFileSync(path.join(root, 'tools', 'threads', 'm10', 'index.html'), 'utf8').includes('/tools/metric-tap-drill-chart/?val=M10x1.5'), 'link from the size page');
});

test('no national-standard references in the engine, page script or page description', () => {
  for (const f of ['tools/assets/metric-tap.js', 'tools/assets/metric-tap-render.js', 'tools/assets/metric-tap-page.js', 'scripts/calc-pages/metric-tap-drill-chart.js']) {
    assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
  }
});
