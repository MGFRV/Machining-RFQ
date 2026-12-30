/*
 * Tightening torque and bolt preload. Pure geometry and the two textbook relations; no table of any fastener standard is used,
 * so the strength of the bolt is an input (take it from the fastener standard or the certificate).
 *
 *   tensile stress area  metric  As = pi/4 ((d2 + d3) / 2)^2, d2 = d - 0.649519 P, d3 = d - 1.226869 P   (definition used for metric fasteners)
 *                        inch    As = 0.7854 (D - 0.9743 P)^2                                           (ASME B1.1, see inch-threads.js)
 *   preload from strength  F = (percent / 100) x strength x As
 *   nut factor (K) form    T = K d F
 *   friction form          T = F (P / 2 pi + mu_thread d2 / (2 cos 30 deg) + mu_bearing Db / 2)
 *                          P / 2 pi lifts the load along the helix, the second term is thread friction on the 60 degree flank,
 *                          the third is friction under the head or nut at the effective bearing diameter Db.
 * Both forms are linear: T = c F, with c in metres. Units inside: mm, N, MPa, N m.
 */
import { createEngagement } from './engagement.js';

export const N_PER_LBF = 4.4482216152605;
export const NM_PER_FTLB = 1.3558179483314004;
export const NM_PER_INLB = 0.1129848290276167;
export const MPA_PER_KSI = 6.894757293168361;
export const MM2_PER_IN2 = 645.16;
export const DB_FACTOR = 1.3; // effective bearing diameter used when none is given: Db = 1.3 d (an assumption, stated on the page)
export const K_TABLE = [0.1, 0.12, 0.15, 0.18, 0.2, 0.25, 0.3];

export function stressArea(sys, D, P) {
  if (sys === 'inch') return 0.7854 * ((D - 0.9743 * P) / 25.4) ** 2 * MM2_PER_IN2;
  const d2 = D - 0.649519 * P, d3 = D - 1.226869 * P;
  return (Math.PI / 4) * ((d2 + d3) / 2) ** 2;
}

/** torque per unit of preload, N m per N: nut factor form or friction form */
export function torqueCoefficient({ mode, K, muTh, muB, D, P, Db }) {
  const d2 = D - 0.649519 * P;
  if (mode === 'friction') {
    const parts = { lift: P / (2 * Math.PI), thread: (muTh * d2) / (2 * Math.cos(Math.PI / 6)), bearing: (muB * Db) / 2 };
    const c = (parts.lift + parts.thread + parts.bearing) / 1000;
    return { c, parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v / 1000])) };
  }
  return { c: (K * D) / 1000, parts: null };
}

const num = (v) => (v === '' || v === undefined || v === null ? NaN : Number(String(v).replace(',', '.')));

/**
 * in: {val, strength, pct, force, torque, mode, K, muth, mub, db}; units follow the thread: metric = MPa, kN, N m, mm;
 * inch = ksi, lbf, ft lb, in. Returns {error} or the result.
 */
export function createTorque({ TM, TI }) {
  const resolve = createEngagement({ TM, TI, LI: null, Dr: null }).resolveThread;

  function analyze(inp) {
    const t = resolve(inp.val);
    if (t.error) return t;
    const inch = t.sys === 'inch';
    const mode = inp.mode === 'friction' ? 'friction' : 'K';
    const D = t.D, P = t.P;
    const As = stressArea(t.sys, D, P);
    // coefficients
    const K = inp.K === undefined || inp.K === '' ? 0.2 : num(inp.K);
    const muTh = num(inp.muth), muB = num(inp.mub);
    let Db = num(inp.db);
    if (!Number.isFinite(Db)) Db = DB_FACTOR * D; else Db = inch ? Db * 25.4 : Db;
    if (mode === 'K' && !(K > 0 && K < 1)) return { error: 'The nut factor K must be between 0 and 1 (for example 0.2).' };
    if (mode === 'friction') {
      if (!(muTh >= 0 && muTh < 1) || !(muB >= 0 && muB < 1)) return { error: 'Enter the friction coefficients of the thread and of the bearing surface (for example 0.12 and 0.14), each from 0 to 1.' };
      if (!(Db > 0)) return { error: 'The effective bearing diameter must be greater than zero.' };
    }
    const co = torqueCoefficient({ mode, K, muTh, muB, D, P, Db });

    // preload: given directly, from a torque, or from the strength
    const strengthRaw = num(inp.strength);
    const strength = Number.isFinite(strengthRaw) ? (inch ? strengthRaw * MPA_PER_KSI : strengthRaw) : NaN;
    const pct = num(inp.pct === '' || inp.pct === undefined ? 75 : inp.pct);
    let F, source;
    const forceRaw = num(inp.force), torqueRaw = num(inp.torque);
    if (Number.isFinite(forceRaw) && forceRaw > 0) { F = inch ? forceRaw * N_PER_LBF : forceRaw * 1000; source = 'force'; }
    else if (Number.isFinite(torqueRaw) && torqueRaw > 0) { const T = inch ? torqueRaw * NM_PER_FTLB : torqueRaw; F = T / co.c; source = 'torque'; }
    else if (Number.isFinite(strength) && strength > 0) {
      if (!(pct > 0 && pct <= 100)) return { error: 'The share of the strength must be between 0 and 100 %.' };
      F = (pct / 100) * strength * As; source = 'strength';
    } else return { error: `Enter the strength of the bolt (${inch ? 'ksi' : 'MPa'}) and the share to use, or the preload, or the torque.` };
    const T = co.c * F;
    const stress = F / As; // MPa
    return {
      sys: t.sys, name: t.name, note: t.note, D, P, As, mode, K, muTh, muB, Db, c: co.c, parts: co.parts,
      F, T, source, stress, strength: Number.isFinite(strength) ? strength : null, ratio: Number.isFinite(strength) && strength > 0 ? stress / strength : null,
      Keq: T / ((D / 1000) * F),
      table: K_TABLE.map((k) => ({ K: k, T: ((k * D) / 1000) * F, F: T / ((k * D) / 1000) })),
    };
  }
  return { analyze, resolve };
}
