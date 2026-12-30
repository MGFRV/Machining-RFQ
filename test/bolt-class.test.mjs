import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThread } from '../tools/assets/thread.js';
import { createInchThreads } from '../tools/assets/inch-threads.js';
import { createBoltClass, sf3 } from '../tools/assets/bolt-class.js';
import { renderBoltClass, renderClassTable } from '../tools/assets/bolt-class-render.js';
import { stressArea } from '../tools/assets/bolt-torque.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));
const data = rd('tools', 'data', 'iso898-1-classes.json');
const E = createBoltClass({ TM: createThread(rd('tools', 'data', 'thread-metric.json')), TI: createInchThreads(rd('tools', 'data', 'inch-threads.json')), data });
const printed = rd('test', 'fixtures', 'iso898-1-printed-loads.json');
const CLS = ['4.6', '4.8', '5.6', '5.8', '6.8', '8.8', '9.8', '10.9', '12.9'];

test('the designation system: first number x 100 = nominal tensile strength, product of the two numbers x 10 = nominal yield', () => {
  assert.equal(data.classes.length, 10);
  for (const c of data.classes) {
    const [a, b] = c.id.split('.').map(Number);
    assert.equal(c.rm_nom, a * 100, c.id);
    const yieldNom = c.rp02_nom ?? c.rpf_nom ?? c.rel_min;
    assert.equal(yieldNom, a * b * 10, `nominal yield of ${c.id}`);
    assert.ok(c.rm_min >= c.rm_nom - 1e-9 || c.rm_min === c.rm_nom, `min tensile of ${c.id}`);
    assert.ok(c.hv[0] < c.hv[1] && c.hbw[0] < c.hbw[1], `hardness range ${c.id}`);
  }
});

test('the proof load ratio of the standard is S_p over the minimum yield, for all ten columns', () => {
  for (const c of data.classes) {
    const y = c.rel_min ?? c.rp02_min ?? c.rpf_min;
    assert.ok(Math.abs(c.sp / y - c.proof_ratio) < 0.006, `${c.id} ${c.size}: ${c.sp / y} vs ${c.proof_ratio}`);
    assert.ok(c.sp < y, 'proof stress below the yield');
  }
});

test('the stress area of the thread engine reproduces the printed A_s of 61 rows (three significant figures)', () => {
  for (const f of printed) {
    const t = E.resolve(f.thread);
    assert.ok(!t.error, f.thread);
    assert.equal(sf3(stressArea('metric', t.D, t.P)), f.As, f.thread);
  }
});

test('computed breaking and proof loads agree with every value printed in Tables 4 to 7 within 1 %, and 90 % of them to the last printed digit', () => {
  let n = 0, exact = 0;
  for (const f of printed) {
    const r = E.analyze({ val: f.thread });
    for (const id of CLS) {
      const printedV = f.values[id];
      if (printedV === null) continue;
      const x = r.all.find((q) => q.id === id);
      assert.ok(x, `${f.thread} ${id}`);
      const calc = f.kind === 'break' ? x.Fm : x.Fp;
      assert.ok(Math.abs(calc - printedV) / printedV < 0.01, `${f.kind} ${f.thread} ${id}: ${calc} vs ${printedV}`);
      if (sf3(calc) === printedV) exact++;
      n++;
    }
  }
  assert.ok(n > 450, `compared ${n} values`);
  assert.ok(exact / n > 0.9, `${exact} of ${n} equal to three significant figures`);
});

test('class 8.8 changes at 16 mm; 9.8 exists up to M16 only; scope and class errors', () => {
  const m16 = E.analyze({ val: 'M16', cls: '8.8' }).sel, m20 = E.analyze({ val: 'M20', cls: '8.8' }).sel;
  assert.equal(m16.rm, 800); assert.equal(m16.sp, 580);
  assert.equal(m20.rm, 830); assert.equal(m20.sp, 600);
  assert.ok(E.analyze({ val: 'M16', cls: '9.8' }).sel);
  assert.match(E.analyze({ val: 'M20', cls: '9.8' }).error, /9\.8 for threads up to M16/);
  assert.equal(E.analyze({ val: 'M20' }).all.some((q) => q.id === '9.8'), false);
  assert.match(E.analyze({ val: 'M45' }).error, /M1\.6 to M39/);
  assert.match(E.analyze({ val: '1/2-13' }).error, /metric/);
  assert.match(E.analyze({ val: 'M10', cls: '7.7' }).error, /not a property class/);
  assert.equal(E.analyze({ val: 'M10', cls: '12.9/12.9' }).sel.id, '12.9');
});

test('known loads: M10 class 8.8, M12 class 10.9; fine pitch has a larger area; rounding to three figures', () => {
  const a = E.analyze({ val: 'M10', cls: '8.8' });
  assert.ok(Math.abs(a.As - 58.0) < 0.05);
  assert.equal(sf3(a.sel.Fm), 46400);
  assert.equal(sf3(a.sel.Fp), 33600);
  const b = E.analyze({ val: 'M12', cls: '10.9' });
  assert.equal(sf3(b.sel.Fm), 87700);
  assert.ok(E.analyze({ val: 'M10x1.25' }).As > a.As);
  assert.equal(sf3(0), 0); assert.equal(sf3(12345), 12300); assert.equal(sf3(0.012345), 0.0123);
});

test('rendering: the result with a class, the table of classes, errors', () => {
  const html = renderBoltClass(E.analyze({ val: 'M10', cls: '8.8' }));
  assert.match(html, /M10, class 8\.8/);
  assert.match(html, /46\.4 kN/);
  assert.match(html, /33\.6 kN/);
  assert.match(html, /class="pref"/);
  assert.equal((renderClassTable(data.classes).match(/<tr>/g) || []).length, 11);
  assert.match(renderBoltClass({ error: 'x <b>' }), /x &lt;b&gt;/);
});
