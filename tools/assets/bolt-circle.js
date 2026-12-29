/*
 * Bolt circle (pitch circle) engine: X/Y coordinates of N equally spaced holes, chord spacing and a G-code drilling block.
 * Pure functions, no DOM.
 *
 * x = X0 + R cos(a0 + 360 i / N),  y = Y0 + R sin(a0 + 360 i / N),  R = pitch circle diameter / 2, angles counter-clockwise from +X.
 * Chord between neighbouring holes = 2 R sin(180 / N).
 * The G-code is a plain absolute-mode canned-cycle program in the style most controllers accept (G81 / G83). Controllers
 * differ in cycle parameters and modal behaviour: read it, prove it out in the simulator, and adapt it before running a machine.
 */

const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

const clean = (v, d) => { const r = Number(v.toFixed(d)); return Object.is(r, -0) ? 0 : r; };

export function boltCircle({ holes, pcd, startAngle = 0, cx = 0, cy = 0, clockwise = false, decimals = 4 }) {
  if (!(Number.isInteger(holes) && holes >= 2 && holes <= 360)) return { error: 'The number of holes must be a whole number from 2 to 360.' };
  if (!pos(pcd)) return { error: 'Enter the pitch circle diameter.' };
  if (!fin(startAngle) || !fin(cx) || !fin(cy)) return { error: 'Start angle and centre must be numbers.' };
  const R = pcd / 2;
  const step = (clockwise ? -360 : 360) / holes;
  const pts = [];
  for (let i = 0; i < holes; i++) {
    const a = startAngle + step * i;
    const rad = (a * Math.PI) / 180;
    pts.push({ n: i + 1, angle: ((a % 360) + 360) % 360, x: clean(cx + R * Math.cos(rad), decimals), y: clean(cy + R * Math.sin(rad), decimals) });
  }
  return { holes, pcd, R, stepDeg: 360 / holes, chord: 2 * R * Math.sin(Math.PI / holes), points: pts, decimals };
}

export function gcode(r, { unit = 'mm', depth, retract = 2, feed = 100, cycle = 'G81', peck, program = 1001, hole = '' } = {}) {
  if (r.error) return '';
  const u = unit === 'in' ? 'G20' : 'G21';
  const lines = [
    `O${program} (BOLT CIRCLE ${r.holes} X PCD ${r.pcd}${hole ? ' ' + hole : ''})`,
    `${u} G90 G17 G40 G80`,
    '(ADD TOOL CALL, WORK OFFSET AND SPINDLE START HERE)',
  ];
  const z = `Z-${Math.abs(depth)}`;
  const first = r.points[0];
  lines.push(`G00 X${first.x.toFixed(r.decimals)} Y${first.y.toFixed(r.decimals)}`);
  const peckTxt = cycle === 'G83' && peck ? ` Q${peck}` : '';
  r.points.forEach((p, i) => {
    const xy = `X${p.x.toFixed(r.decimals)} Y${p.y.toFixed(r.decimals)}`;
    lines.push(i === 0 ? `${cycle} ${xy} ${z} R${retract}${peckTxt} F${feed}` : xy);
  });
  lines.push('G80', 'G00 Z50.', 'M30');
  return lines.join('\n');
}

export function toCSV(r) {
  return ['hole,angle_deg,x,y', ...r.points.map((p) => `${p.n},${p.angle.toFixed(4)},${p.x.toFixed(r.decimals)},${p.y.toFixed(r.decimals)}`)].join('\n');
}

export function renderBolt(r, unit = 'mm') {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  const f = (v) => v.toFixed(r.decimals);
  return `<p class="calc-fit"><strong>${r.holes} holes</strong> on Ø${r.pcd} ${unit}: ${+r.stepDeg.toFixed(4)}° apart, chord between neighbouring holes <strong>${f(r.chord)} ${unit}</strong></p>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Hole</th><th scope="col">Angle, °</th><th scope="col">X, ${unit}</th><th scope="col">Y, ${unit}</th></tr></thead><tbody>${r.points.map((p) => `<tr><th scope="row">${p.n}</th><td>${+p.angle.toFixed(4)}</td><td>${f(p.x)}</td><td>${f(p.y)}</td></tr>`).join('')}</tbody></table></div>`;
}
