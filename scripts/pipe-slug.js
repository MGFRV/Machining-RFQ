/* URL slugs of the steel pipe pages (shared by the builders, the sitemap and the tests). */
const npsSlug = (label) => `nps-${String(label).replace(/ /g, '-').replace('/', '-')}`;
/** one page per designation: schedule numbers, then STD, XS, XXS */
const DESIGNATIONS = [5, 10, 20, 30, 40, 60, 80, 100, 120, 140, 160].map((n) => ({ token: String(n), slug: `schedule-${n}`, name: `Schedule ${n}`, short: `Sch ${n}` }))
  .concat([
    { token: 'STD', slug: 'standard-weight-std', name: 'Standard weight (STD)', short: 'STD' },
    { token: 'XS', slug: 'extra-strong-xs', name: 'Extra-strong (XS)', short: 'XS' },
    { token: 'XXS', slug: 'double-extra-strong-xxs', name: 'Double extra-strong (XXS)', short: 'XXS' },
  ]);
module.exports = { npsSlug, DESIGNATIONS };
