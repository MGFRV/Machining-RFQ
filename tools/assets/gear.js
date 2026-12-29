/*
 * Spur gear geometry (external, full-depth 20 degree system, no profile shift). Pure functions, no DOM.
 *
 * With module m (mm) and tooth count z:
 *   pitch diameter       d  = m z
 *   outside diameter     da = m (z + 2)          addendum  ha = m
 *   root diameter        df = m (z - 2.5)        dedendum  hf = 1.25 m
 *   whole depth          h  = 2.25 m
 *   circular pitch       p  = pi m
 *   tooth thickness on the pitch circle  s = pi m / 2   (zero backlash)
 *   base diameter        db = d cos(alpha)
 *   centre distance of a pair a = m (z1 + z2) / 2,  ratio = z2 / z1
 * Diametral pitch P (teeth per inch of pitch diameter) = z / d(in), so m = 25.4 / P.
 * The smallest tooth count without undercut for a standard rack is z = 2 / sin^2(alpha) = 17.1 at 20 degrees.
 * The proportions (addendum 1 m, dedendum 1.25 m) are the common full-depth system; a gear with other
 * proportions or a profile shift follows other formulas and is not covered.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const rad = (d) => (d * Math.PI) / 180;

export const moduleFromDP = (P) => 25.4 / P;
export const dpFromModule = (m) => 25.4 / m;

export function spur({ m, z, alpha = 20 }) {
  if (!pos(m)) return { error: 'Enter the module (or the diametral pitch).' };
  if (!(Number.isInteger(z) && z >= 6 && z <= 1000)) return { error: 'The number of teeth must be a whole number from 6 to 1000.' };
  if (!(typeof alpha === 'number' && alpha >= 14 && alpha <= 30)) return { error: 'The pressure angle must be between 14 and 30 degrees.' };
  const d = m * z;
  const zmin = 2 / Math.sin(rad(alpha)) ** 2;
  const out = {
    m, z, alpha, d, da: m * (z + 2), df: m * (z - 2.5), h: 2.25 * m, ha: m, hf: 1.25 * m, p: Math.PI * m, s: (Math.PI * m) / 2, db: d * Math.cos(rad(alpha)),
    dp: dpFromModule(m), zmin, warnings: [],
  };
  if (z < Math.floor(zmin)) out.warnings.push(`Fewer than ${Math.floor(zmin)} teeth: a standard rack cutter undercuts the tooth root at ${alpha}°. Use a profile shift or a bigger tooth count.`);
  return out;
}

export function pair({ m, z1, z2, alpha = 20 }) {
  const a = spur({ m, z: z1, alpha }), b = spur({ m, z: z2, alpha });
  if (a.error) return a;
  if (b.error) return b;
  return { centre: (m * (z1 + z2)) / 2, ratio: z2 / z1, a, b };
}

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
export function renderGear(r, u = 'mm') {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const rows = [
    ['Pitch diameter d', `<strong>${t(r.d)} ${u}</strong>`], ['Outside diameter da', `<strong>${t(r.da)} ${u}</strong>`], ['Root diameter df', `${t(r.df)} ${u}`],
    ['Whole depth h', `${t(r.h)} ${u}`], ['Circular pitch p', `${t(r.p)} ${u}`], ['Tooth thickness on the pitch circle', `${t(r.s)} ${u}`],
    ['Base diameter db', `${t(r.db)} ${u}`], ['Diametral pitch (teeth per inch of pitch diameter)', t(r.dp, 4)],
  ];
  return `${r.warnings.map((x) => `<p class="calc-warn">${x}</p>`).join('')}<table class="calc-table"><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>`;
}
