import { mount, guard, num } from './calc-ui.js';
import { cutting, renderCutting } from './cutting.js';

guard(() => {
  const $ = (id) => document.getElementById(id);
  mount({
    ids: ['unit', 'op', 'speed', 'diameter', 'teeth', 'feed', 'ap', 'ae', 'kc', 'eff', 'length'],
    onUpdate: (v) => {
      const inch = v.unit === 'inch', op = v.op;
      const L = inch ? { speed: 'Surface speed, SFM', diameter: 'Diameter, in', ap: 'Depth of cut ap, in', ae: 'Radial width ae, in', kc: 'Specific cutting force kc, psi', length: 'Length of pass, in' }
        : { speed: 'Cutting speed Vc, m/min', diameter: 'Diameter, mm', ap: 'Depth of cut ap, mm', ae: 'Radial width ae, mm', kc: 'Specific cutting force kc, N/mm²', length: 'Length of pass, mm' };
      L.feed = op === 'mill' ? `Feed per tooth fz, ${inch ? 'in' : 'mm'}` : `Feed per revolution f, ${inch ? 'in' : 'mm'}/rev`;
      L.diameter = (op === 'turn' ? 'Workpiece diameter' : op === 'drill' ? 'Drill diameter' : 'Cutter diameter') + (inch ? ', in' : ', mm');
      for (const [k, t] of Object.entries(L)) { const el = $('l-' + k); if (el) el.textContent = t; }
      $('teeth-field').hidden = op !== 'mill';
      $('ae-field').hidden = op !== 'mill';
      $('ap-field').hidden = op === 'drill';
    },
    compute: (v) => cutting({
      unit: v.unit, operation: v.op, speed: num(v.speed), diameter: num(v.diameter), teeth: num(v.teeth), feed: num(v.feed),
      ap: v.op === 'drill' ? NaN : num(v.ap), ae: v.op === 'mill' ? num(v.ae) : NaN, kc: num(v.kc), efficiency: num(v.eff) / 100, length: num(v.length),
    }),
    render: (r) => renderCutting(r),
  });
});
