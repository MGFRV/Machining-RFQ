/*
 * Interference (press and shrink) fit of a hub on a shaft: contact pressure, stresses, holding force and torque, insertion force.
 * The limits of the fit come from the ISO 286 engine (iso286.js); the mechanics is the elastic thick-walled cylinder of Lame,
 * plane stress, the same material constants for the whole part. Pure functions, units: mm, MPa (N/mm2), N, N mm.
 *
 *   hub (outer diameter Do, bore d, Q_h = d / Do):    K_h = (1 + Q_h^2) / (1 - Q_h^2) + nu_h
 *   shaft (bore di, outer d, Q_s = di / d):            K_s = (1 + Q_s^2) / (1 - Q_s^2) - nu_s     (solid shaft: Q_s = 0, K_s = 1 - nu_s)
 *   diametral interference                              delta = p d (K_h / E_h + K_s / E_s)
 *   hoop stress at the bore of the hub (tension)         sigma_t,h = p (1 + Q_h^2) / (1 - Q_h^2),  radial stress -p
 *   hoop stress at the surface of the shaft              sigma_t,s = -p (1 + Q_s^2) / (1 - Q_s^2), radial stress -p
 *   equivalent (von Mises) stress, plane stress          sqrt(s_t^2 - s_t s_r + s_r^2)
 *   holding axial force F = mu p pi d L,  torque T = F d / 2,  insertion force at the largest pressure, same formula
 *   shrink fitting: temperature difference dT = (delta_max + clearance) / (alpha d)
 * The interference that counts is the printed interference less what the roughness peaks flatten (an input, default 0).
 */
import { createIso286 } from './iso286.js';


/** pressure per micrometre of effective diametral interference and the stress factors */
export function lame({ d, Do, di, Eh, nuh, Es, nus }) {
  const Qh = d / Do, Qs = di / d;
  const Kh = (1 + Qh * Qh) / (1 - Qh * Qh) + nuh;
  const Ks = (1 + Qs * Qs) / (1 - Qs * Qs) - nus;
  const stiff = d * (Kh / Eh + Ks / Es); // mm per (N/mm2): delta [mm] = p [MPa] x stiff
  return {
    Qh, Qs, Kh, Ks, stiff,
    hoopHub: (1 + Qh * Qh) / (1 - Qh * Qh), // sigma_t,h / p
    hoopShaft: -(1 + Qs * Qs) / (1 - Qs * Qs), // sigma_t,s / p
  };
}
const vm = (st, sr) => Math.sqrt(st * st - st * sr + sr * sr);

const num = (v) => (v === '' || v === undefined || v === null ? NaN : Number(String(v).replace(',', '.')));

export function createInterference(data) {
  const iso = createIso286(data);

  /** inp: {d, hole, shaft, Do, di, L, mu, Eh, nuh, Es, nus, Syh, Sys, flat, alpha, clearance}; E in GPa, strengths in MPa, flat and clearance in um, alpha in 1e-6/K */
  function analyze(inp) {
    const d = num(inp.d);
    if (!(d > 0)) return { error: 'Enter the nominal diameter in millimetres.' };
    const f = iso.fit(d, String(inp.hole).trim(), String(inp.shaft).trim());
    if (f.error) return { error: f.error };
    if (f.type === 'clearance') return { error: `${f.hole.cls}/${f.shaft.cls} at ${d} mm is a clearance fit (${f.minClearance} to ${f.maxClearance} \u00b5m): there is no interference to calculate.`, fit: f };
    const Do = num(inp.Do), di = num(inp.di) || 0, L = num(inp.L);
    if (!(Do > d)) return { error: 'The outer diameter of the hub must be larger than the nominal diameter.' };
    if (!(di >= 0 && di < d)) return { error: 'The bore of a hollow shaft must be smaller than the nominal diameter (0 = solid shaft).' };
    if (!(L > 0)) return { error: 'Enter the length of the fit in millimetres.' };
    const mu = num(inp.mu);
    if (!(mu > 0 && mu < 1)) return { error: 'Enter the friction coefficient of the fit (greater than 0, less than 1).' };
    const Eh = num(inp.Eh) * 1000, Es = num(inp.Es) * 1000, nuh = num(inp.nuh), nus = num(inp.nus);
    if (!(Eh > 0 && Es > 0)) return { error: 'Enter the moduli of elasticity of the hub and of the shaft in GPa.' };
    if (!(nuh >= 0 && nuh < 0.5 && nus >= 0 && nus < 0.5)) return { error: 'Poisson\u2019s ratio must be between 0 and 0.5.' };
    const flat = Number.isFinite(num(inp.flat)) ? num(inp.flat) : 0;
    if (!(flat >= 0)) return { error: 'The interference lost to flattening cannot be negative.' };
    const Syh = num(inp.Syh), Sys = num(inp.Sys);
    const alpha = num(inp.alpha), clr = Number.isFinite(num(inp.clearance)) ? num(inp.clearance) : 0;
    const co = lame({ d, Do, di, Eh, nuh, Es, nus });

    const at = (deltaUm) => {
      const eff = Math.max(0, deltaUm - flat); // um
      const p = (eff / 1000) / co.stiff; // MPa
      const sth = p * co.hoopHub, sts = p * co.hoopShaft;
      const F = mu * p * Math.PI * d * L; // N
      return {
        delta: deltaUm, eff, p, hub: { hoop: sth, vm: vm(sth, -p), safety: Syh > 0 ? Syh / vm(sth, -p) : null },
        shaft: { hoop: sts, vm: vm(sts, -p), safety: Sys > 0 ? Sys / vm(sts, -p) : null },
        F, T: (F * d) / 2000, // N m
      };
    };
    const min = f.minInterference > 0 ? at(f.minInterference) : null; // a transition fit has no guaranteed interference
    const max = at(f.maxInterference);
    const shrink = alpha > 0 ? { dT: (f.maxInterference + clr) / 1000 / (alpha * 1e-6 * d), alpha, clearance: clr } : null;
    return { d, fit: f, type: f.type, limits: { hole: iso.sizeLimits(d, f.hole), shaft: iso.sizeLimits(d, f.shaft) }, Do, di, L, mu, flat, co, min, max, shrink, Syh: Syh > 0 ? Syh : null, Sys: Sys > 0 ? Sys : null };
  }
  return { analyze, iso };
}
