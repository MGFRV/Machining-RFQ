/* Shared builder for the unit converter pages. cfg: slug-level text and the pair; numbers come from tools/assets/units.js. */
module.exports = async ({ esc, field, grid, table }, cfg) => {
  const u = await import('../../tools/assets/units.js');
  const c = u.CATEGORIES[cfg.cat];
  const nm = (k) => c.units[k][0];
  const sy = (k) => c.units[k][2];
  const f = u.factor(cfg.cat, cfg.from, cfg.to), fr = u.factor(cfg.cat, cfg.to, cfg.from);
  const def = u.convert(cfg.cat, cfg.from, cfg.to, cfg.value).value;
  const optsAll = Object.entries(c.units).map(([k, [n]]) => [k, n]);
  const fwd = cfg.values.map((v) => [u.fmt(v), u.fmt(u.convert(cfg.cat, cfg.from, cfg.to, v).value)]);
  const back = cfg.values.map((v) => [u.fmt(v), u.fmt(u.convert(cfg.cat, cfg.to, cfg.from, v).value)]);
  const sym = cfg.sym;
  return {
    name: cfg.name,
    title: cfg.title,
    desc: cfg.desc,
    h1: cfg.h1,
    crumb: cfg.crumb,
    lead: cfg.lead,
    intro: cfg.intro,
    testFile: 'test/calc-tools4.test.mjs',
    script: 'unit-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate data-cat="${cfg.cat}" data-from="${cfg.from}" data-to="${cfg.to}">
    ${grid(field('value', 'Value', { value: String(cfg.value) }), field('from', 'From', { options: optsAll, value: cfg.from }), field('to', 'To', { options: optsAll, value: cfg.to }))}
  </form>`,
    result: `<p class="calc-fit"><strong>${u.fmt(cfg.value)} ${esc(sy(cfg.from))} = ${u.fmt(def)} ${esc(sy(cfg.to))}</strong></p><h3>The same value in every unit</h3>${u.renderAll(cfg.cat, cfg.from, cfg.value)}`,
    sections: `
<h2>Conversion factor</h2>
<p>1 ${esc(sy(cfg.from))} = <strong>${u.fmt(f, 10)}</strong> ${esc(sy(cfg.to))}, and 1 ${esc(sy(cfg.to))} = <strong>${u.fmt(fr, 10)}</strong> ${esc(sy(cfg.from))}.</p>
<p>${cfg.derivation}</p>

<h2>${esc(cfg.tableTitleFwd)}</h2>
${table([esc(sy(cfg.from)), esc(sy(cfg.to))], fwd)}

<h2>${esc(cfg.tableTitleBack)}</h2>
${table([esc(sy(cfg.to)), esc(sy(cfg.from))], back)}`,
    checks: [
      cfg.check,
      'Every factor is derived from exact definitions (inch = 25.4 mm, pound = 0.45359237 kg, g = 9.80665 m/s²). The tests compare the engine with an independent exact-fraction calculation and check that converting there and back returns the start value for every pair of units.',
    ],
    limits: cfg.limits || ['Unit conversion only. The result has as many significant digits as the factor allows; round it to the precision of your measurement.'],
    faq: cfg.faq,
    related: cfg.related,
    hub: `<a href="/tools/${cfg.slug}/"><strong>${esc(cfg.name)}</strong></a>: ${cfg.hub}`,
    teaser: { mark: '// Units', title: cfg.name, body: cfg.hub, cta: 'Open converter →' },
  };
};
