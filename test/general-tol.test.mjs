import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../tools/assets/general-tol.js';

test('Part 1 Table 1: every cell as printed (rows f, m, c, v)', () => {
  assert.deepEqual(g.LINEAR_RANGES.map((r) => r[1]), [3, 6, 30, 120, 400, 1000, 2000, 4000]);
  assert.deepEqual(g.LINEAR.f, [0.05, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, null]);
  assert.deepEqual(g.LINEAR.m, [0.1, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2]);
  assert.deepEqual(g.LINEAR.c, [0.2, 0.3, 0.5, 0.8, 1.2, 2, 3, 4]);
  assert.deepEqual(g.LINEAR.v, [null, 0.5, 1, 1.5, 2.5, 4, 6, 8]);
});

test('linear lookup: interval edges belong to the lower interval, 0.5 is included', () => {
  assert.equal(g.linear('m', 0.5).tol, 0.1);
  assert.equal(g.linear('m', 3).tol, 0.1);
  assert.equal(g.linear('m', 3.0001).tol, 0.1); // 3 to 6
  assert.equal(g.linear('m', 6).tol, 0.1);
  assert.equal(g.linear('m', 6.01).tol, 0.2);
  assert.equal(g.linear('m', 30).tol, 0.2);
  assert.equal(g.linear('m', 30.01).tol, 0.3);
  assert.equal(g.linear('m', 120).tol, 0.3);
  assert.equal(g.linear('m', 120.1).tol, 0.5);
  assert.equal(g.linear('c', 1000).tol, 2);
  assert.equal(g.linear('c', 4000).tol, 4);
  assert.equal(g.linear('v', 100).tol, 1.5);
});

test('linear lookup: below 0.5 mm, above 4000 mm and class v up to 3 mm have no general tolerance', () => {
  assert.ok(g.linear('m', 0.4).error);
  assert.ok(g.linear('m', 4001).error);
  assert.ok(g.linear('v', 2).error);
  assert.ok(g.linear('f', 3000).error);
  assert.ok(g.linear('x', 10).error);
});

test('typical values every machinist knows: 2768-m gives +/-0.2 at 25 mm, +/-0.3 at 50 mm, +/-0.5 at 200 mm', () => {
  assert.equal(g.linear('m', 25).tol, 0.2);
  assert.equal(g.linear('m', 50).tol, 0.3);
  assert.equal(g.linear('m', 200).tol, 0.5);
});

test('Part 1 Tables 2 and 3: broken edges and angles', () => {
  assert.deepEqual(g.EDGE.f, [0.2, 0.5, 1]);
  assert.deepEqual(g.EDGE.m, [0.2, 0.5, 1]);
  assert.deepEqual(g.EDGE.c, [0.4, 1, 2]);
  assert.deepEqual(g.EDGE.v, [0.4, 1, 2]);
  assert.equal(g.edge('c', 10).tol, 2);
  assert.equal(g.fmtAngle(g.angle('m', 8)), '1°');
  assert.equal(g.fmtAngle(g.angle('f', 30)), '30′');
  assert.equal(g.fmtAngle(g.angle('c', 5)), '1°30′');
  assert.equal(g.fmtAngle(g.angle('c', 30)), '1°');
  assert.equal(g.fmtAngle(g.angle('v', 100)), '1°');
  assert.equal(g.fmtAngle(g.angle('v', 500)), '20′');
  assert.equal(g.fmtAngle(g.angle('m', 500)), '5′');
  assert.deepEqual(g.ANGLE.f, g.ANGLE.m); // f and m share one row in the table
});

test('Part 2 tables: straightness/flatness, perpendicularity, symmetry, run-out', () => {
  assert.deepEqual(g.STRAIGHTNESS.H, [0.02, 0.05, 0.1, 0.2, 0.3, 0.4]);
  assert.deepEqual(g.STRAIGHTNESS.K, [0.05, 0.1, 0.2, 0.4, 0.6, 0.8]);
  assert.deepEqual(g.STRAIGHTNESS.L, [0.1, 0.2, 0.4, 0.8, 1.2, 1.6]);
  assert.deepEqual(g.PERPENDICULARITY.H, [0.2, 0.3, 0.4, 0.5]);
  assert.deepEqual(g.PERPENDICULARITY.K, [0.4, 0.6, 0.8, 1]);
  assert.deepEqual(g.PERPENDICULARITY.L, [0.6, 1, 1.5, 2]);
  assert.deepEqual(g.SYMMETRY.H, [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual(g.SYMMETRY.K, [0.6, 0.6, 0.8, 1]);
  assert.deepEqual(g.SYMMETRY.L, [0.6, 1, 1.5, 2]);
  assert.deepEqual([g.runout('H').tol, g.runout('K').tol, g.runout('L').tol], [0.1, 0.2, 0.5]);
  assert.equal(g.straightnessFlatness('K', 80).tol, 0.2);
  assert.equal(g.perpendicularity('H', 250).tol, 0.3);
  assert.ok(g.straightnessFlatness('K', 3001).error);
});

test('invariants: tolerance never decreases with size or with a coarser class', () => {
  for (const cls of Object.keys(g.LINEAR)) {
    const row = g.LINEAR[cls].filter((v) => v !== null);
    for (let i = 1; i < row.length; i++) assert.ok(row[i] >= row[i - 1], `${cls} ${i}`);
  }
  for (let i = 0; i < 8; i++) {
    const col = ['f', 'm', 'c', 'v'].map((c) => g.LINEAR[c][i]).filter((v) => v !== null);
    for (let j = 1; j < col.length; j++) assert.ok(col[j] >= col[j - 1], `col ${i}`);
  }
  for (const t of [g.STRAIGHTNESS, g.PERPENDICULARITY, g.SYMMETRY]) {
    for (const [a, b] of [['H', 'K'], ['K', 'L']]) t[a].forEach((v, i) => assert.ok(t[b][i] >= v));
  }
});

test('ISO 2768-2:1989 interval boundaries: "over a up to and including b"', () => {
  assert.deepEqual(g.FORM_RANGES, [[0, 10], [10, 30], [30, 100], [100, 300], [300, 1000], [1000, 3000]]);
  assert.deepEqual(g.POS_RANGES, [[0, 100], [100, 300], [300, 1000], [1000, 3000]]);
  assert.equal(g.straightnessFlatness('H', 10).tol, 0.02);
  assert.equal(g.straightnessFlatness('H', 10.01).tol, 0.05);
  assert.equal(g.straightnessFlatness('L', 3000).tol, 1.6);
  assert.equal(g.perpendicularity('K', 100).tol, 0.4);
  assert.equal(g.perpendicularity('K', 100.5).tol, 0.6);
  assert.equal(g.perpendicularity('L', 3000).tol, 2);
});
