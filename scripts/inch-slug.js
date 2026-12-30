/*
 * Names and URL slugs of the unified inch thread sizes (CommonJS twin of sizeName in tools/assets/inch-threads.js, which the
 * sitemap builder cannot import; test/inch-size-pages.test.mjs checks that the two agree for every size).
 *   0.19 -> "#10" -> no-10;  0.25 -> "1/4" -> 1-4-in;  1.125 -> "1 1/8" -> 1-1-8-in;  6 -> "6" -> 6-in
 */
const NUMBER_SIZES = { 0: 0.06, 1: 0.073, 2: 0.086, 3: 0.099, 4: 0.112, 5: 0.125, 6: 0.138, 8: 0.164, 10: 0.19, 12: 0.216 };

function inchName(D) {
  for (const [k, v] of Object.entries(NUMBER_SIZES)) if (Math.abs(v - D) < 1e-9) return `#${k}`;
  const sixteenths = Math.round(D * 16);
  if (Math.abs(sixteenths / 16 - D) > 1e-9) return String(D);
  const whole = Math.floor(sixteenths / 16);
  let num = sixteenths % 16, den = 16;
  while (num && num % 2 === 0) { num /= 2; den /= 2; }
  const frac = num ? `${num}/${den}` : '';
  return whole ? (frac ? `${whole} ${frac}` : String(whole)) : frac;
}

function inchSlug(D) {
  const n = inchName(D);
  return n.startsWith('#') ? `no-${n.slice(1)}` : `${n.replace(/[ /]/g, '-')}-in`;
}

module.exports = { inchName, inchSlug, NUMBER_SIZES };
