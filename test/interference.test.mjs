import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterference, lame } from '../tools/assets/interference.js';
import { renderInterference } from '../tools/assets/interference-render.js';
import { createIso286 } from '../tools/assets/iso286.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'data', 'iso286.json'), 'utf8'));
const E = createInterference(data);
const iso = createIso286(data);
const near = (a, b, rel = 1e-9) => Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b));
const base = { d: '50', hole: 'H7', shaft: 's6', Do: '100', di: '0', L: '40', mu: '0.12', Eh: '210', nuh: '0.3', Es: '210', nus: '0.3', Syh: '', Sys: '', flat: '', alpha: '', clearance: '' };

/**
 * Second derivation of the pressure from the boundary conditions of the Lame solution (not the closed form):
 * sigma_r = A - B / r^2, sigma_t = A + B / r^2, radial displacement u = ((1 - nu) A r + (1 + nu) B / r) / E (plane stress).
 */
function pressureByDisplacements({ d, Do, di, Eh, nuh, Es, nus, deltaMm }) {
  const a = d / 2, b = Do / 2, c = di / 2;
  // hub: sigma_r(a) = -p, sigma_r(b) = 0   shaft: sigma_r(a) = -p, sigma_r(c) = 0 (c = 0: no singular term, B = 0, A = -p)
  const uHub = (p) => { const A = (p * a * a) / (b * b - a * a), B = A * b * b; return ((1 - nuh) * A * a + (1 + nuh) * B / a) / (Eh * 1000); };
  const uShaft = (p) => {
    // shaft: sigma_r(a) = -p, sigma_r(c) = 0 ; solid shaft (c = 0): A = -p, B = 0
    const A = (-p * a * a) / (a * a - c * c), B = A * c * c;
    return ((1 - nus) * A * a + (1 + nus) * B / a) / (Es * 1000);
  };
  // interference closes when uHub(p) - uShaft(p) = delta / 2 ; both are linear in p
  const g1 = uHub(1) - uShaft(1);
  return deltaMm / 2 / g1;
}

test('the limits of the fit are those of the ISO 286 engine (H7/s6 at 50 mm: 18 to 59 um)', () => {
  const r = E.analyze(base);
  const f = iso.fit(50, 'H7', 's6');
  assert.equal(r.fit.minInterference, f.minInterference);
  assert.equal(r.fit.maxInterference, f.maxInterference);
  assert.equal(r.fit.minInterference, 18);
  assert.equal(r.fit.maxInterference, 59);
  assert.equal(r.type, 'interference');
  assert.ok(near(r.limits.hole.min, 50) && near(r.limits.shaft.max, 50.059));
});

test('pressure equals the independent displacement derivation, solid and hollow shaft, different materials', () => {
  for (const [Do, di, Eh, Es, nuh, nus] of [[100, 0, 210, 210, 0.3, 0.3], [60, 0, 210, 210, 0.3, 0.3], [100, 30, 210, 210, 0.3, 0.3], [90, 20, 110, 210, 0.34, 0.3], [150, 0, 70, 210, 0.33, 0.29]]) {
    const r = E.analyze({ ...base, Do: String(Do), di: String(di), Eh: String(Eh), Es: String(Es), nuh: String(nuh), nus: String(nus) });
    for (const x of [r.min, r.max]) {
      const p2 = pressureByDisplacements({ d: 50, Do, di, Eh, nuh, Es, nus, deltaMm: x.delta / 1000 });
      assert.ok(near(x.p, p2, 1e-9), `Do ${Do} di ${di}: ${x.p} vs ${p2}`);
    }
  }
});

test('limit of an infinitely thick hub on a solid shaft of the same material: p = delta E / (2 d)', () => {
  const r = E.analyze({ ...base, Do: '1000000' });
  assert.ok(near(r.max.p, (0.059 * 210000) / (2 * 50), 1e-6));
});

test('stresses: hoop stress at the bore, radial stress, equivalent stress; the shaft is in compression', () => {
  const r = E.analyze(base);
  const Q = 50 / 100;
  assert.ok(near(r.max.hub.hoop, r.max.p * (1 + Q * Q) / (1 - Q * Q)));
  assert.ok(near(r.max.shaft.hoop, -r.max.p) && near(r.max.shaft.vm, r.max.p), 'solid shaft: both stresses are -p, so the equivalent stress is p');
  const h = r.max.hub;
  assert.ok(near(h.vm, Math.sqrt(h.hoop ** 2 + h.hoop * r.max.p + r.max.p ** 2)));
  const hollow = E.analyze({ ...base, di: '30' });
  assert.ok(hollow.max.shaft.hoop < -hollow.max.p, 'hollow shaft: hoop stress larger than the pressure');
});

test('holding force and torque; the force to press in is the same expression at the largest pressure', () => {
  const r = E.analyze(base);
  assert.ok(near(r.min.F, 0.12 * r.min.p * Math.PI * 50 * 40));
  assert.ok(near(r.min.T, r.min.F * 50 / 2000));
  assert.ok(r.max.F > r.min.F && r.max.p > r.min.p);
  assert.ok(near(r.max.p / r.min.p, 59 / 18, 1e-9), 'pressure is proportional to the interference');
});

test('pressure falls with a thinner hub and with a hollow shaft; a stiffer pair gives more', () => {
  const p = (o) => E.analyze({ ...base, ...o }).max.p;
  assert.ok(p({ Do: '60' }) < p({ Do: '100' }) && p({ Do: '100' }) < p({ Do: '400' }));
  assert.ok(p({ di: '30' }) < p({ di: '0' }));
  assert.ok(p({ Eh: '70' }) < p({ Eh: '210' }));
});

test('flattening of the roughness lowers the effective interference and never below zero', () => {
  const r = E.analyze({ ...base, flat: '8' });
  assert.equal(r.min.eff, 10);
  assert.ok(near(r.min.p, E.analyze(base).min.p * 10 / 18, 1e-9));
  const big = E.analyze({ ...base, flat: '30' });
  assert.equal(big.min.eff, 0);
  assert.equal(big.min.p, 0);
});

test('safety factors and the warning when the equivalent stress reaches the yield strength', () => {
  const r = E.analyze({ ...base, Syh: '350', Sys: '450' });
  assert.ok(near(r.max.hub.safety, 350 / r.max.hub.vm) && near(r.max.shaft.safety, 450 / r.max.shaft.vm));
  assert.ok(!renderInterference(r).includes('no longer holds'));
  assert.ok(renderInterference(E.analyze({ ...base, Syh: '150' })).includes('no longer holds'));
  assert.equal(E.analyze(base).max.hub.safety, null);
});

test('shrink temperature', () => {
  const r = E.analyze({ ...base, alpha: '12', clearance: '20' });
  assert.ok(near(r.shrink.dT, (59 + 20) / 1000 / (12e-6 * 50), 1e-9));
  assert.equal(E.analyze(base).shrink, null);
});

test('transition and clearance fits, wrong classes, wrong input', () => {
  const t = E.analyze({ ...base, shaft: 'n6' });
  assert.equal(t.type, 'transition');
  assert.equal(t.min, null);
  assert.ok(t.max.p > 0);
  assert.ok(renderInterference(t).includes('transition fit'));
  assert.ok(E.analyze({ ...base, shaft: 'g6' }).error.includes('clearance fit'));
  assert.ok(E.analyze({ ...base, hole: 'h7' }).error);
  assert.ok(E.analyze({ ...base, d: '' }).error.includes('nominal diameter'));
  assert.ok(E.analyze({ ...base, Do: '50' }).error.includes('larger than the nominal'));
  assert.ok(E.analyze({ ...base, di: '60' }).error.includes('smaller than the nominal'));
  assert.ok(E.analyze({ ...base, L: '0' }).error.includes('length'));
  assert.ok(E.analyze({ ...base, mu: '' }).error.includes('friction'));
  assert.ok(E.analyze({ ...base, Eh: '' }).error.includes('moduli'));
  assert.ok(E.analyze({ ...base, nuh: '0.7' }).error.includes('Poisson'));
  assert.ok(renderInterference(E.analyze({ ...base, mu: '' })).includes('calc-error'));
});

test('lame(): the factors', () => {
  const c = lame({ d: 50, Do: 100, di: 0, Eh: 210000, nuh: 0.3, Es: 210000, nus: 0.3 });
  assert.ok(near(c.Kh, 1.25 / 0.75 + 0.3) && near(c.Ks, 0.7));
  assert.ok(near(c.hoopHub, 1.25 / 0.75) && near(c.hoopShaft, -1));
});

test('the built page: examples, table of interference, links; no national-standard names', () => {
  const html = fs.readFileSync(path.join(root, 'tools', 'interference-fit-calculator', 'index.html'), 'utf8');
  assert.ok(html.includes('28.3') && html.includes('92.9') && html.includes('18 to 59'));
  assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(html) && !/undefined|NaN/.test(html));
  for (const f of ['index.html', 'tools/index.html', 'sitemap.xml']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes('/tools/interference-fit-calculator/'), f);
  for (const f of ['tools/assets/interference.js', 'tools/assets/interference-render.js', 'tools/assets/interference-page.js', 'scripts/calc-pages/interference-fit-calculator.js']) assert.ok(!/gost|\u0433\u043e\u0441\u0442/i.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
});
