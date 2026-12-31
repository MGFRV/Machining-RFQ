import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCounterbore, renderCounterbore, renderCounterboreChart, up01, ROOMS } from '../tools/assets/counterbore.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, 'tools', 'data', f), 'utf8'));
const shcs = rd('iso4762-shcs.json'), holes = rd('iso273-clearance-holes.json');
const C = createCounterbore(shcs, holes);

test('rounding up to 0.1 mm without float noise', () => {
  assert.equal(up01(14.27), 14.3); assert.equal(up01(14.3), 14.3); assert.equal(up01(13.27 + 1), 14.3); assert.equal(up01(10.22 + 0.5), 10.8);
  assert.equal(up01(9.2200001), 9.3); assert.equal(up01(11), 11);
});

// worked by hand from the head sizes of ISO 4762 and the holes of ISO 273 (not read back from the code)
test('worked examples: M8, M6, M10, M5 close, M12 loose, M3', () => {
  const m8 = C.find('M8');
  assert.deepEqual([m8.D, m8.t, m8.H], [14.3, 8, 9]);        // 13.27 + 1 = 14.27 -> 14.3; head 8; medium hole 9
  assert.equal(m8.ring, 1.665);                                // (12.33 - 9) / 2
  assert.equal(m8.wall, 0.515);                                // (14.3 - 13.27) / 2
  assert.deepEqual([C.find('M6').D, C.find('M6').t, C.find('M6').H], [11.3, 6, 6.6]);
  assert.equal(C.find('M6').ring, 1.39);                       // (9.38 - 6.6) / 2
  assert.deepEqual([C.find('M10').D, C.find('M10').t, C.find('M10').H], [17.3, 10, 11]);
  assert.equal(C.find('M10').ring, 2.165);                     // (15.33 - 11) / 2
  assert.equal(C.find('M5', { room: '0.5' }).D, 9.3);          // 8.72 + 0.5 = 9.22
  assert.equal(C.find('M12', { room: '2' }).D, 20.3);          // 18.27 + 2 = 20.27
  assert.equal(C.find('M3').D, 6.7);                           // 5.68 + 1 = 6.68
  assert.equal(C.find('M2.5').D, 5.7);                         // 4.68 + 1 = 5.68
});

test('options: head below the surface, series of the hole, plate thickness', () => {
  const a = C.find('M8', { below: '1', series: 'coarse', plate: '16' });
  assert.deepEqual([a.t, a.H, a.floor], [9, 10, 7]);           // 8 + 1; coarse hole 10; 16 - 9
  assert.equal(a.ring, 1.165);                                  // (12.33 - 10) / 2
  assert.equal(C.find('M8', { plate: '12,5' }).floor, 4.5);     // decimal comma
  assert.equal(C.find('M8').floor, null);
  assert.equal(C.find('M8', { plate: '' }).floor, null);
});

test('errors: unknown size, bad input, plate too thin, bad numbers', () => {
  assert.match(C.find('M7').error, /not in the table/);
  assert.match(C.find('xyz').error, /Enter a thread/);
  assert.match(C.find('M8', { plate: '8' }).error, /as deep as the plate/);
  assert.match(C.find('M8', { plate: '5' }).error, /as deep as the plate/);
  assert.match(C.find('M8', { plate: '-3' }).error, /plate thickness/);
  assert.match(C.find('M8', { plate: 'abc' }).error, /plate thickness/);
  assert.match(C.find('M8', { room: '-1' }).error, /room/);
  assert.match(C.find('M8', { below: 'x' }).error, /below the surface/);
  assert.match(C.find('M8', { series: 'wide' }).error, /fine, medium or coarse/);
  assert.match(renderCounterbore(C.find('M99')), /calc-error/);
});

test('all 20 sizes: a clearance hole exists, the counterbore is wider than the largest head and than the hole, the depth is the head height', () => {
  assert.equal(C.sizes.length, 20);
  for (const d of C.sizes) {
    for (const room of ROOMS) {
      const x = C.find(`M${d}`, { room });
      assert.ok(!x.error, `M${d}`);
      assert.ok(x.D >= x.dkKnurled + room - 1e-9 && x.D < x.dkKnurled + room + 0.1, `diameter M${d} room ${room}`);
      assert.ok(x.D > x.H, `wider than the hole M${d}`);
      assert.equal(x.t, x.k, `flush depth M${d}`);
    }
    assert.ok(C.find(`M${d}`).ring > 0, `bearing ring M${d} (medium hole)`);
  }
});

test('the result and the chart are plain tables with a headline row and every size', () => {
  const html = renderCounterbore(C.find('M8', { plate: '12' }));
  assert.match(html, /<tr data-headline><th scope="row">Counterbore diameter<\/th><td><strong>\u2300 14\.3 mm/);
  assert.match(html, /Counterbore depth/); assert.match(html, /Material left under the counterbore/);
  assert.doesNotMatch(renderCounterbore(C.find('M8')), /Material left/);
  const chart = renderCounterboreChart(C);
  assert.equal((chart.match(/<tr><th scope="row">M/g) || []).length, 20);
  assert.match(chart, /<tr><th scope="row">M8<\/th><td>13\.27<\/td><td>8<\/td><td>9<\/td><td>13\.8<\/td><td>14\.3<\/td><td>15\.3<\/td><\/tr>/);
});

test('the built page: no national standard names, the form fields, and a link from the clearance page', () => {
  const html = fs.readFileSync(path.join(root, 'tools', 'counterbore-size-calculator', 'index.html'), 'utf8');
  for (const id of ['val', 'room', 'below', 'series', 'plate']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /<tr data-headline>/);
  assert.doesNotMatch(html, /GOST|ГОСТ/);
  assert.match(fs.readFileSync(path.join(root, 'tools', 'clearance-hole-size-chart', 'index.html'), 'utf8'), /counterbore-size-calculator/);
});
