/*
 * Taper and sine-bar engine; theoretical surface roughness of a turned surface. Pure functions, no DOM.
 *
 * Taper from the two diameters and the length:
 *   ratio = (D - d) / L                     (a 1:5 taper has ratio 0.2)
 *   half angle = atan((D - d) / (2 L)),  included angle = 2 x half angle
 *   taper per foot = ratio x 12 (inch per foot of length), D - d for a 1 in length = ratio
 * Sine bar: stack height h = sine-bar length x sin(angle). The angle measured is the angle to the base plane.
 * Turned roughness (geometry of a tool nose of radius r moving at feed f):
 *   Rz ~ f^2 / (8 r),   Ra ~ f^2 / (32 r)   (valid while f is small compared with the nose radius)
 * This is the THEORETICAL, kinematic roughness. Real surfaces are rougher (tool wear, built-up edge, vibration, material
 * tearing) and sometimes smoother; use it to choose a feed, not to promise a finish.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;

export function taper({ D, d, L }) {
  if (!pos(D) || !(typeof d === 'number' && d >= 0 && Number.isFinite(d)) || !pos(L)) return { error: 'Enter the large diameter, the small diameter and the length.' };
  if (d >= D) return { error: 'The large diameter must be greater than the small diameter.' };
  const ratio = (D - d) / L;
  const half = Math.atan((D - d) / (2 * L));
  return { ratio, oneIn: 1 / ratio, halfDeg: deg(half), includedDeg: 2 * deg(half), perFoot: ratio * 12, perMeter: ratio * 1000, sineHalf: Math.sin(half) };
}

/** Small diameter from the large diameter, length and included angle (degrees). */
export function smallDiameter({ D, L, includedDeg }) {
  if (!pos(D) || !pos(L) || !pos(includedDeg) || includedDeg >= 180) return { error: 'Enter D, L and an included angle between 0 and 180 degrees.' };
  const d = D - 2 * L * Math.tan(rad(includedDeg / 2));
  return d <= 0 ? { error: 'With this length and angle the small diameter would be zero or negative.' } : { d };
}

export function sineBar({ length, angleDeg }) {
  if (!pos(length) || !pos(angleDeg) || angleDeg >= 90) return { error: 'Enter the sine bar length and an angle between 0 and 90 degrees.' };
  return { height: length * Math.sin(rad(angleDeg)) };
}

/** Angle obtained with a given stack height. */
export function sineBarAngle({ length, height }) {
  if (!pos(length) || !pos(height) || height >= length) return { error: 'The stack height must be positive and smaller than the bar length.' };
  return { angleDeg: deg(Math.asin(height / length)) };
}

/** feed f in mm/rev, nose radius r in mm -> Rz, Ra in micrometres */
export function turnedRoughness({ feed, noseRadius }) {
  if (!pos(feed) || !pos(noseRadius)) return { error: 'Enter the feed and the nose radius.' };
  const warn = feed > noseRadius ? 'The feed is larger than the nose radius: the formula no longer applies.' : null;
  return { RzUm: (feed * feed) / (8 * noseRadius) * 1000, RaUm: (feed * feed) / (32 * noseRadius) * 1000, warn };
}

/** Largest feed (mm/rev) that keeps the theoretical Ra at or below the target (micrometres). */
export function feedForRa({ RaUm, noseRadius }) {
  if (!pos(RaUm) || !pos(noseRadius)) return { error: 'Enter the target Ra and the nose radius.' };
  return { feed: Math.sqrt(32 * noseRadius * (RaUm / 1000)) };
}
