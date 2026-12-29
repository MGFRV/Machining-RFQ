/*
 * Drill point and hole depth geometry. Pure functions, no DOM.
 *
 * The point of a twist drill is a cone with the point angle p (included angle):
 *   point length h = (D / 2) / tan(p / 2)            (0.3 D for 118 degrees, 0.2071 D for 135 degrees)
 * Programmed depth to put the full diameter at depth L = L + h.
 * Volume of a blind hole with a conical bottom = pi/4 D^2 (L + h / 3), L being the depth of the cylindrical part.
 * Countersink or chamfer: depth = ((Dc - D) / 2) / tan(c / 2), Dc the diameter at the surface, c the included angle of the tool.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const rad = (d) => (d * Math.PI) / 180;

export function drillPoint({ D, point = 118, depth }) {
  if (!pos(D)) return { error: 'Enter the drill diameter.' };
  if (!(typeof point === 'number' && point > 0 && point < 180)) return { error: 'The point angle must be between 0 and 180 degrees.' };
  const h = D / 2 / Math.tan(rad(point) / 2);
  const out = { pointLength: h, ratio: h / D };
  if (pos(depth)) {
    out.programmedDepth = depth + h;
    out.volume = (Math.PI / 4) * D * D * (depth + h / 3);
  }
  return out;
}

export function countersink({ D, Dc, angle = 90 }) {
  if (!pos(D) || !pos(Dc)) return { error: 'Enter the hole diameter and the diameter at the surface.' };
  if (Dc <= D) return { error: 'The diameter at the surface must be larger than the hole.' };
  if (!(typeof angle === 'number' && angle > 0 && angle < 180)) return { error: 'The tool angle must be between 0 and 180 degrees.' };
  return { depth: (Dc - D) / 2 / Math.tan(rad(angle) / 2) };
}
