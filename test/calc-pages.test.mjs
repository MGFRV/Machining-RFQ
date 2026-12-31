import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SLUGS = [
  'stl-volume-calculator', 'machining-cost-estimator', 'cutting-speed-feed-calculator', 'bolt-circle-calculator', 'true-position-calculator',
  'tolerance-stack-up-calculator', 'taper-and-sine-bar-calculator', 'turning-surface-finish-calculator', 'inch-fraction-to-mm-chart',
  'sheet-metal-bend-allowance-calculator', 'thread-measuring-wires-calculator', 'drill-point-depth-calculator',
  'spur-gear-calculator', 'drill-size-chart', 'unified-inch-thread-chart', 'tap-drill-size-chart', 'metric-tap-drill-chart', 'thread-percentage-calculator', 'bolt-torque-calculator', 'interference-fit-calculator', 'pipe-weight-calculator', 'pipe-schedule-chart', 'hex-nut-dimensions', 'flat-washer-dimensions', 'socket-head-cap-screw-dimensions', 'bolt-property-class-calculator', 'surface-roughness-parameter-calculator', 'hex-bolt-dimensions', 'clearance-hole-size-chart', 'counterbore-size-calculator', 'nm-to-ft-lb-converter', 'kw-to-hp-converter', 'psi-to-bar-converter', 'sfm-to-m-min-converter', 'ipm-to-mm-min-converter', 'lb-to-kg-converter', 'thou-to-mm-converter', 'metal-prices', 'steel-hardness-conversion'
];
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

for (const slug of SLUGS) {
  test(`page ${slug}: built, valid, no national-standard names, no broken numbers`, () => {
    const html = read(`tools/${slug}/index.html`);
    assert.ok(html.includes(`<link rel="canonical" href="https://precisionmachining.co/tools/${slug}/"`), 'canonical');
    assert.ok(!/gost|гост/i.test(html), 'national standard name on a public page');
    assert.ok(!/undefined|NaN|Infinity|\[object /.test(html), 'broken value in the HTML');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
    assert.ok(blocks.length >= 1);
    for (const b of blocks) JSON.parse(b[1]);
    assert.ok(/<h1[^>]*>/.test(html) && html.includes('id="result"') && html.includes('How this calculator was checked'));
    assert.ok(html.includes('Frequently asked questions'));
    // the page script it loads exists
    const src = html.match(/<script type="module" src="(\/tools\/assets\/[^"]+)"/);
    assert.ok(src && fs.existsSync(path.join(ROOT, src[1])), 'page script');
  });

  test(`page ${slug}: linked from the hub and the sitemap`, () => {
    assert.ok(read('tools/index.html').includes(`/tools/${slug}/`));
    assert.ok(read('sitemap.xml').includes(`/tools/${slug}/`));
  });
}

test('home page links every new calculator (card or the "more calculators" line)', () => {
  const home = read('index.html');
  for (const slug of SLUGS) assert.ok(home.includes(`href="/tools/${slug}/"`), slug);
});

test('the sample STL is the 40 x 25 x 10 block and is a valid binary file', () => {
  const buf = fs.readFileSync(path.join(ROOT, 'tools/assets/sample-box-40x25x10.stl'));
  assert.equal(buf.length, 84 + 50 * 12);
  assert.equal(buf.readUInt32LE(80), 12);
});

test('stock weight page offers the cost estimator and the script hands the blank over', () => {
  const html = read('tools/stock-weight-calculator/index.html');
  assert.ok(html.includes('id="cost-link"') && html.includes('/tools/machining-cost-estimator/'));
  const js = read('tools/assets/stock-page.js');
  assert.ok(js.includes('volumeCm3') && !js.includes("part: ''"), 'the blank is handed over; the part volume is no longer sent empty, it comes from My part when known');
});
