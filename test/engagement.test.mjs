import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThread } from '../tools/assets/thread.js';
import { createInchThreads } from '../tools/assets/inch-threads.js';
import { createInchLimits, percentThread, percentThreadOld, tapDrills } from '../tools/assets/inch-limits.js';
import { createDrills } from '../tools/assets/drills.js';
import { metricTap } from '../tools/assets/metric-tap.js';
import { createEngagement, pctOf, drillFor, BASES, MM } from '../tools/assets/engagement.js';
import { renderEngagement, metricBandRows, inchBandRows } from '../tools/assets/engagement-render.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));
const TM = createThread(rd('tools', 'data', 'thread-metric.json'));
const TI = createInchThreads(rd('tools', 'data', 'inch-threads.json'));
const LI = createInchLimits(rd('tools', 'data', 'inch-thread-limits.json'));
const Dr = createDrills(rd('tools', 'data', 'drill-sizes.json'));
const E = createEngagement({ TM, TI, LI, Dr });
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

test('formulas: 100 % at the basic minor diameter, 5/6 of it on the 1.299 P basis; drill and percent are inverse', () => {
  for (const [D, P] of [[10, 1.5], [6, 1], [24, 3], [0.25 * MM, MM / 20]]) {
    const basic = D - BASES.unified * P;
    assert.ok(near(pctOf(D, P, basic, BASES.unified), 100, 1e-9));
    assert.ok(near(pctOf(D, P, basic, BASES.older), 100 * BASES.unified / BASES.older, 1e-9));
    assert.ok(near(BASES.unified / BASES.older, 5 / 6, 1e-6));
    for (const p of [50, 60, 75, 90]) for (const k of Object.values(BASES)) assert.ok(near(pctOf(D, P, drillFor(D, P, p, k), k), p, 1e-9));
  }
});

test('metric examples: M10 with 8.5 mm is 92.4 % / 77.0 % and inside 6H; M10 with 8.8 mm is above the 6H maximum', () => {
  const a = E.analyze('M10', '8.5');
  assert.ok(near(a.pct, 92.376, 0.01) && near(a.pctOld, 76.980, 0.01));
  assert.equal(a.status, 'inside');
  assert.equal(a.limits.cls, '6H');
  assert.ok(near(a.engaged, 0.75, 1e-9) && near(a.full, 0.812, 0.001));
  assert.equal(E.analyze('M10', '8.8').status, 'above');
  assert.equal(E.analyze('M10', '8.3').status, 'below');
  assert.ok(E.analyze('M10', '8.5').note.includes('Coarse'));
  assert.equal(E.analyze('M10x1.25', '8.5').status, 'below');
  assert.equal(E.analyze('M10', '8.5', 75, 'unified', '7H').limits.cls, '7H');
});

test('inch examples agree with the tap drill chart percentages (1/4-20, #7)', () => {
  const c = E.analyze('1/4-20', '#7');
  assert.equal(c.sys, 'inch');
  assert.ok(near(c.pct, percentThread(0.25, 20, c.drill.inch), 0.01));
  assert.ok(near(c.pctOld, percentThreadOld(0.25, 20, c.drill.inch), 0.01));
  assert.equal(c.status, 'inside');
  assert.equal(c.limits.cls, '2B');
  assert.equal(E.analyze('1/4-20', '#7', 75, 'unified', '3B').limits.cls, '3B');
  assert.ok(E.analyze('1/4-20', '#7', 75, 'unified', '4B').error);
});

test('bare drill numbers: millimetres for metric threads, inches for inch threads; units and designations are understood', () => {
  assert.ok(near(E.analyze('M10', '8.5').drill.mm, 8.5));
  assert.ok(near(E.analyze('M10', '8.5 mm').drill.mm, 8.5));
  assert.ok(near(E.analyze('1/4-20', '0.201').drill.inch, 0.201));
  assert.ok(near(E.analyze('1/4-20', '5.1 mm').drill.mm, 5.1));
  assert.ok(near(E.analyze('M10', '#7').drill.inch, 0.201));
  assert.ok(E.analyze('3/8-16', '5/16').pct > 92 && E.analyze('3/8-16', '5/16').pct < 93);
});

test('the percent of every drill listed on the tap drill charts equals the percent computed here', () => {
  let n = 0;
  for (const s of TM.sizes) for (const P of TM.pitches(s)) {
    const r = metricTap(TM, Dr, s.d, P);
    if (r.error) continue;
    for (const x of r.list) {
      const name = P === s.coarse ? `M${s.d}` : `M${s.d}x${P}`;
      const a = E.analyze(name, `${x.g.mm} mm`);
      assert.ok(!a.error, name);
      assert.ok(near(a.pct, x.pct, 1e-6) && near(a.pctOld, x.pctOld, 1e-6), `${name} ${x.g.mm}`);
      assert.equal(a.status, 'inside', `${name} ${x.g.mm}`);
      n += 1;
    }
  }
  assert.ok(n > 100, `only ${n} drills compared`);
  let m = 0;
  for (const r of TI.rows.filter((x) => x.s === 'UNC')) {
    const t = tapDrills(LI, Dr, r.d, r.n);
    if (!t) continue;
    for (const x of t.list) {
      const a = E.analyze(`${r.name}-${r.n}`, `${x.g.in} in`);
      assert.ok(!a.error, `${r.name}-${r.n}`);
      assert.ok(near(a.pct, x.pct, 1e-6), `${r.name}-${r.n}`);
      assert.equal(a.status, 'inside');
      m += 1;
    }
  }
  assert.ok(m > 60, `only ${m} inch drills compared`);
});

test('the wanted percent: the ideal hole, the nearest standard drills bracket it', () => {
  const a = E.analyze('M10', '8.5', 75, 'older');
  assert.ok(near(a.want.ideal, 10 - 0.75 * 1.299038106 * 1.5, 1e-9));
  assert.ok(a.want.near.below.mm <= a.want.ideal + 0.0006 && a.want.near.above.mm >= a.want.ideal - 0.0006);
  assert.equal(a.targetRows.length, 9);
  assert.ok(near(a.targetRows.find((x) => x.pct === 100).unified, 8.376, 0.0005));
  assert.ok(E.analyze('M10', '8.5', 0).error && E.analyze('M10', '8.5', 101).error);
});

test('errors: unknown sizes, several pitches, drill not smaller than the thread, nonsense', () => {
  assert.ok(E.analyze('M9', '8').error.includes('ISO 262'));
  assert.ok(E.analyze('M10 fine', '8').error.includes('Several pitches'));
  assert.ok(E.analyze('1/4', '7').error.includes('Several pitches'));
  assert.ok(E.analyze('M10', '12').error.includes('not smaller'));
  assert.ok(E.analyze('abc', '8').error);
  assert.ok(E.analyze('M10', 'zz').error);
  assert.ok(renderEngagement(E.analyze('M10', '12')).includes('calc-error'));
});

test('the static tables: rows, the claims of the page, no broken values', () => {
  const m = metricBandRows(TM), i = inchBandRows(TI, LI);
  assert.equal(m.length, 19);
  assert.equal(i.length, 33);
  for (const r of [...m, ...i]) for (const c of r) assert.ok(!/NaN|undefined|Infinity/.test(String(c)));
  assert.ok(m.every((r) => parseFloat(r[6]) >= parseFloat(r[2]) && parseFloat(r[6]) <= parseFloat(r[3])), 'the hole for 75 % on the older basis is inside 6H');
  assert.ok(i.every((r) => parseFloat(r[6]) >= parseFloat(r[2]) && parseFloat(r[6]) <= parseFloat(r[3])), 'and inside 2B');
  const html = fs.readFileSync(path.join(root, 'tools', 'thread-percentage-calculator', 'index.html'), 'utf8');
  assert.ok(html.includes('92.4 %') && html.includes('77.0 %'));
  assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(html));
  for (const f of ['index.html', 'tools/index.html', 'sitemap.xml', 'tools/metric-tap-drill-chart/index.html', 'tools/tap-drill-size-chart/index.html']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes('/tools/thread-percentage-calculator/'), f);
});

test('no national-standard references in the engine, page script or page description', () => {
  for (const f of ['tools/assets/engagement.js', 'tools/assets/engagement-render.js', 'tools/assets/engagement-page.js', 'scripts/calc-pages/thread-percentage-calculator.js']) {
    assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
  }
});
