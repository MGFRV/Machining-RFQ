/*
 * Property classes of bolts, screws and studs, ISO 898-1:2013: strength, hardness and elongation by class, and the loads of a given
 * metric thread. The loads of Tables 4 to 7 of the standard are A_s times a strength (the minimum tensile strength for the
 * minimum breaking load, the stress under proof load for the proof load); the engine computes them from the stress area with the
 * same definition as the bolt torque calculator, and the tests compare the result with the printed tables.
 */
import { createEngagement } from './engagement.js';
import { stressArea, N_PER_LBF } from './bolt-torque.js';

/** value rounded to three significant figures, the way Tables 4 to 7 of the standard print loads */
export const sf3 = (x) => (x > 0 ? Number(x.toPrecision(3)) : 0);

export function createBoltClass({ TM, TI, data }) {
  const resolve = createEngagement({ TM, TI, LI: null, Dr: null }).resolveThread;
  const classes = data.classes;
  /** the row of a class for a thread diameter: 8.8 has two (d <= 16 mm, d > 16 mm), 9.8 exists for d <= 16 mm only */
  function rowFor(id, d) {
    const rs = classes.filter((c) => c.id === id);
    if (!rs.length) return null;
    if (rs.length === 1) return id === '9.8' && d > 16 ? null : rs[0];
    return d <= 16 ? rs[0] : rs[1];
  }
  const ids = [...new Set(classes.map((c) => c.id))];
  const yieldOf = (c) => c.rp02_min ?? c.rel_min ?? c.rpf_min ?? null;
  const yieldName = (c) => (c.rp02_min ? 'R\u209a\u20820.2' : c.rel_min ? 'ReL' : c.rpf_min ? 'Rpf' : '');

  function loadsOf(c, As) {
    const y = yieldOf(c);
    return {
      id: c.id, size: c.size, rm: c.rm_min, yieldStrength: y, yieldName: yieldName(c), sp: c.sp,
      Fm: As * c.rm_min, Fp: As * c.sp, Fy: y === null ? null : As * y, c,
    };
  }

  /** v: { val: 'M10', cls: '8.8' (optional) } */
  function analyze(v) {
    const t = resolve(v.val);
    if (t.error) return t;
    if (t.sys !== 'metric') return { error: 'ISO 898-1 is a metric standard: enter an ISO metric thread such as M10 or M12x1.25. For inch bolts the grades come from SAE and ASTM standards.' };
    if (t.D < 1.6 - 1e-9 || t.D > 39 + 1e-9) return { error: 'ISO 898-1 covers threads from M1.6 to M39 (fine pitch from M8\u00d71 to M39\u00d73). The thread you entered is outside that range.' };
    // the standard computes the loads from A_s,nom, which its tables print to three significant figures
    const As = sf3(stressArea('metric', t.D, t.P));
    const all = ids.map((id) => rowFor(id, t.D)).filter(Boolean).map((c) => loadsOf(c, As));
    const want = String(v.cls ?? '').trim().replace(/\/12\.9$/, '');
    let sel = null;
    if (want) {
      sel = all.find((x) => x.id === want) || null;
      if (!sel) return { error: ids.includes(want) ? `Class ${want} is not defined for ${t.name} (the standard gives 9.8 for threads up to M16 only).` : `"${want}" is not a property class of ISO 898-1. Classes: ${ids.join(', ')}.` };
    }
    return { name: t.name, D: t.D, P: t.P, fine: t.series === 'fine' || false, As, all, sel };
  }
  return { classes, ids, rowFor, analyze, loadsOf, resolve, N_PER_LBF };
}
