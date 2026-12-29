/*
 * Three-wire thread measurement: the dimension over the wires M for a given pitch diameter E, and the reverse. Pure functions.
 *
 * Three wires of diameter W lie in the thread grooves; a micrometer over them reads
 *   M = E + W (1 + 1 / sin(a/2)) - (P / 2) / tan(a/2)
 * with a the thread flank angle (60 for ISO metric and unified, 55 for Whitworth, 29 for Acme) and P the pitch.
 * For 60 degrees this is the well-known M = E + 3 W - 0.866025 P; for 55 degrees M = E + 3.1657 W - 0.9605 P; for 29 degrees
 * M = E + 4.9939 W - 1.9333 P.
 * Best wire size (the wire touches the flanks at the pitch diameter): W = P / (2 cos(a/2)), 0.57735 P at 60 degrees.
 * The helix angle of the thread is ignored; for a single-start thread of normal length its effect on M is far below the
 * tolerance of the measurement. The range of wire sizes allowed by the thread standards is not built in.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const rad = (d) => (d * Math.PI) / 180;

export const ANGLES = { 60: 'ISO metric and unified, 60°', 55: 'Whitworth, 55°', 29: 'Acme, 29°' };

export function constants(angle) {
  const h = rad(angle) / 2;
  return { wireFactor: 1 + 1 / Math.sin(h), pitchFactor: 0.5 / Math.tan(h), bestWire: 1 / (2 * Math.cos(h)) };
}

function check(angle, P) {
  if (!(typeof angle === 'number' && angle > 0 && angle < 90)) return 'The flank angle must be between 0 and 90 degrees.';
  if (!pos(P)) return 'Enter the pitch.';
  return null;
}

export function bestWire({ P, angle = 60 }) {
  const e = check(angle, P);
  return e ? { error: e } : { W: P * constants(angle).bestWire };
}

/** M over three wires from the pitch diameter. W defaults to the best wire. */
export function overWires({ E, P, angle = 60, W }) {
  const e = check(angle, P);
  if (e) return { error: e };
  if (!pos(E)) return { error: 'Enter the pitch diameter.' };
  const c = constants(angle);
  const w = pos(W) ? W : P * c.bestWire;
  return { M: E + w * c.wireFactor - P * c.pitchFactor, W: w, best: !pos(W) };
}

/** Pitch diameter from a measured M. */
export function pitchFromM({ M, P, angle = 60, W }) {
  const e = check(angle, P);
  if (e) return { error: e };
  if (!pos(M)) return { error: 'Enter the measured dimension over the wires.' };
  const c = constants(angle);
  const w = pos(W) ? W : P * c.bestWire;
  return { E: M - w * c.wireFactor + P * c.pitchFactor, W: w };
}
