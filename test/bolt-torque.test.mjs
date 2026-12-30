import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThread } from '../tools/assets/thread.js';
import { createInchThreads } from '../tools/assets/inch-threads.js';
import { createTorque, stressArea, torqueCoefficient, N_PER_LBF, NM_PER_FTLB, NM_PER_INLB, MPA_PER_KSI, MM2_PER_IN2, K_TABLE } from '../tools/assets/bolt-torque.js';
import { renderTorque } from '../tools/assets/bolt-torque-render.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));
const TM = createThread(rd('tools', 'data', 'thread-metric.json'));
const TI = createInchThreads(rd('tools', 'data', 'inch-threads.json'));
const E = createTorque({ TM, TI });
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

test('stress area: metric formula against the textbook values, inch formula against the engine of ASME B1.1', () => {
  assert.ok(near(stressArea('metric', 10, 1.5), 58.0, 0.05));
  assert.ok(near(stressArea('metric', 12, 1.75), 84.3, 0.05));
  assert.ok(near(stressArea('metric', 6, 1), 20.1, 0.05));
  assert.ok(near(stressArea('metric', 24, 3), 353, 0.5));
  for (const r of TI.rows) assert.ok(near(stressArea('inch', r.d * 25.4, 25.4 / r.n) / MM2_PER_IN2, r.As, 1e-9), `${r.name}-${r.n}`);
});

test('nut factor form: T = K d F; preload from the strength; preload from the torque is the inverse', () => {
  const a = E.analyze({ val: 'M10', strength: '640', pct: '75', K: '0.2' });
  assert.ok(near(a.F, 0.75 * 640 * a.As, 1e-6));
  assert.ok(near(a.T, 0.2 * 0.010 * a.F, 1e-9));
  const b = E.analyze({ val: 'M10', torque: String(a.T), K: '0.2' });
  assert.ok(near(b.F, a.F, 1e-6));
  assert.equal(b.source, 'torque');
  const c = E.analyze({ val: 'M10', force: String(a.F / 1000), K: '0.2' });
  assert.ok(near(c.T, a.T, 1e-9));
  assert.equal(c.source, 'force');
  assert.ok(near(a.Keq, 0.2, 1e-12));
});

test('friction form: the three parts add up, K equivalent, and K = Keq gives the same torque', () => {
  const f = E.analyze({ val: 'M12', strength: '640', pct: '75', mode: 'friction', muth: '0.12', mub: '0.14' });
  const p = f.parts;
  assert.ok(near((p.lift + p.thread + p.bearing) * f.F, f.T, 1e-9));
  assert.ok(near(p.lift, 1.75 / (2 * Math.PI) / 1000, 1e-12));
  assert.ok(near(p.thread, 0.12 * (12 - 0.649519 * 1.75) / (2 * Math.cos(Math.PI / 6)) / 1000, 1e-12));
  assert.ok(near(f.Db, 1.3 * 12, 1e-9), 'the stated default bearing diameter');
  const k = E.analyze({ val: 'M12', strength: '640', pct: '75', mode: 'K', K: String(f.Keq) });
  assert.ok(near(k.T, f.T, 1e-9));
  // frictionless thread and bearing: only the helix lifts the load
  const z = torqueCoefficient({ mode: 'friction', muTh: 0, muB: 0, D: 12, P: 1.75, Db: 15.6 });
  assert.ok(near(z.c, 1.75 / (2 * Math.PI) / 1000, 1e-12));
  assert.ok(E.analyze({ val: 'M12', strength: '640', mode: 'friction', muth: '0.12', mub: '0.14', db: '20' }).Db === 20);
});

test('inch threads: ksi, lbf, ft lb; the bearing diameter is entered in inches', () => {
  const a = E.analyze({ val: '1/2-13', strength: '92', pct: '75', K: '0.2' });
  assert.ok(near(a.F, 0.75 * 92 * MPA_PER_KSI * a.As, 1e-6));
  assert.ok(near(a.T / NM_PER_FTLB, 0.2 * 0.5 * (a.F / N_PER_LBF) / 12, 1e-6), 'T [ft lb] = K D [in] F [lbf] / 12');
  assert.ok(near(E.analyze({ val: '1/2-13', strength: '92', mode: 'friction', muth: '0.1', mub: '0.1', db: '1' }).Db, 25.4, 1e-9));
  const f = E.analyze({ val: '1/2-13', force: '9000', K: '0.2' });
  assert.ok(near(f.F, 9000 * N_PER_LBF, 1e-6));
  assert.ok(near(NM_PER_FTLB / NM_PER_INLB, 12, 1e-9));
});

test('the table of K: torque for the preload and preload at the torque, both from the same linear relation', () => {
  const a = E.analyze({ val: 'M10', strength: '640', pct: '75', K: '0.2' });
  assert.equal(a.table.length, K_TABLE.length);
  for (const x of a.table) {
    assert.ok(near(x.T, x.K * 0.01 * a.F, 1e-9));
    assert.ok(near(x.F * x.K, a.F * 0.2, 1e-6), 'F at the torque is inversely proportional to K');
  }
  assert.ok(near(a.table.find((x) => x.K === 0.1).F / a.table.find((x) => x.K === 0.2).F, 2, 1e-12));
});

test('stress and share of the strength, warnings', () => {
  const a = E.analyze({ val: 'M10', strength: '640', pct: '75', K: '0.2' });
  assert.ok(near(a.stress, 480, 1e-6) && near(a.ratio, 0.75, 1e-9));
  const over = E.analyze({ val: 'M10', strength: '640', force: '40', K: '0.2' });
  assert.ok(over.ratio > 1);
  assert.ok(renderTorque(over).includes('above it'));
  assert.ok(renderTorque(E.analyze({ val: 'M10', strength: '640', force: '34', K: '0.2' })).includes('very close'));
  assert.ok(!renderTorque(a).includes('calc-warn'));
});

test('errors: unknown thread, no input, bad share, bad K and friction values', () => {
  assert.ok(E.analyze({ val: 'M9', strength: '640' }).error.includes('ISO 262'));
  assert.ok(E.analyze({ val: 'M10' }).error.includes('Enter the strength'));
  assert.ok(E.analyze({ val: 'M10', strength: '640', pct: '120' }).error.includes('between 0 and 100'));
  assert.ok(E.analyze({ val: 'M10', strength: '640', K: '2' }).error.includes('between 0 and 1'));
  assert.ok(E.analyze({ val: 'M10', strength: '640', mode: 'friction' }).error.includes('friction coefficients'));
  assert.ok(E.analyze({ val: '1/4', strength: '60' }).error.includes('Several pitches'));
  assert.ok(renderTorque(E.analyze({ val: 'M10' })).includes('calc-error'));
});

test('exact unit factors', () => {
  assert.equal(N_PER_LBF, 4.4482216152605);
  assert.ok(near(NM_PER_FTLB, 4.4482216152605 * 0.3048, 1e-12));
  assert.ok(near(MPA_PER_KSI, 4.4482216152605 / 645.16 * 1000, 1e-9));
});

test('the built page, its links, and no tables of property classes or national-standard names', () => {
  const html = fs.readFileSync(path.join(root, 'tools', 'bolt-torque-calculator', 'index.html'), 'utf8');
  assert.ok(html.includes('55.7 N\u00b7m') && html.includes('58.0'));
  assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(html));
  assert.ok(!/property class(?:es)?\s*\d|\bclass\s*(?:4\.6|4\.8|5\.8|8\.8|9\.8|10\.9|12\.9)\b|\bgrade\s*(?:2|5|8)\b|Rp0\.2|\bSAE\b/i.test(html), 'no property class or grade tables');
  for (const f of ['index.html', 'tools/index.html', 'sitemap.xml']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes('/tools/bolt-torque-calculator/'), f);
  for (const f of ['tools/assets/bolt-torque.js', 'tools/assets/bolt-torque-render.js', 'tools/assets/bolt-torque-page.js', 'scripts/calc-pages/bolt-torque-calculator.js']) assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
});
