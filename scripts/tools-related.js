/*
 * The map of related tools: one place that says which free tool page links to which, so that every tool is reachable from
 * several others and no page is a dead end. Used by the page builders (tools-calc.js, build-tools.js, threads-build.js) to print the
 * "Related tools" block, and by test/tools-links.test.mjs, which checks the map and the built pages.
 * Add a new tool here (title, one line, and its related slugs) in the same change that adds the page.
 */
const TOOLS = {
  'metric-thread-calculator': ['Metric thread calculator', 'limits of size of any ISO 965-1 class, pitch, hole before tapping, M1 to M100'],
  'metric-tap-drill-chart': ['Metric tap drill chart', 'drills inside the minor-diameter limits of ISO metric tapped holes'],
  'tap-drill-size-chart': ['UNC / UNF tap drill chart', 'drills and the 1A to 3B limits of unified inch threads'],
  'thread-percentage-calculator': ['Thread percentage calculator', 'percent of full thread from the drill, and the drill for a wanted percent'],
  'unified-inch-thread-chart': ['Unified inch thread chart', 'basic dimensions of UNC, UNF, UNEF and constant-pitch threads'],
  'thread-measuring-wires-calculator': ['Three-wire thread measurement', 'dimension over the wires and the best wire size'],
  'pipe-weight-calculator': ['Steel pipe weight calculator', 'lb/ft and kg/m of ASME B36.10M pipe by size and schedule, or of a custom diameter and wall'],
  'pipe-schedule-chart': ['Pipe schedule chart', 'wall thickness of steel pipe by NPS and schedule, STD, XS and XXS'],
  'hex-nut-dimensions': ['Hex nut dimensions', 'ISO 4032 width across flats, thickness, across corners and chamfer, M1.6 to M64'],
  'flat-washer-dimensions': ['Flat washer dimensions', 'ISO 7089 hole, outside diameter, thickness and mass'],
  'socket-head-cap-screw-dimensions': ['Socket head cap screw dimensions', 'ISO 4762 head, hex key, shank and thread length'],
  'hex-bolt-dimensions': ['Hex bolt dimensions', 'ISO 4014 head, shank and thread length by size'],
  'steel-hardness-conversion': ['Steel hardness conversion', 'HRC, HRB, HV, Brinell, Knoop and Leeb from the equations of ASTM E140'],
  'metal-prices': ['Metal prices', 'monthly copper, aluminium, nickel, zinc, tin and steel index, with a chart since 2000'],
  'bolt-property-class-calculator': ['Bolt property class calculator', 'ISO 898-1 classes 4.6 to 12.9: strength, proof load and breaking load by thread'],
  'surface-roughness-parameter-calculator': ['Surface roughness parameter calculator', 'Ra, Rq, Rz, Rsk, Rku, RSm and RΔq of a pasted profile, per ISO 4287'],
  'interference-fit-calculator': ['Interference fit calculator', 'pressure, stresses, holding torque and shrink temperature of an ISO 286 press fit'],
  'bolt-torque-calculator': ['Bolt torque calculator', 'preload and tightening torque from the stress area, K or friction'],
  'drill-size-chart': ['Drill size chart', 'number, letter, fractional and metric drills in inches and mm'],
  'drill-point-depth-calculator': ['Drill point and hole depth', 'cone length of the drill point and the depth to drill'],
  'iso-286-fits-calculator': ['ISO 286 fits calculator', 'limits and fits of holes and shafts, clearance and interference'],
  'iso-tolerance-grades-it': ['ISO tolerance grades IT01 to IT18', 'the width of the tolerance zone by nominal size'],
  'iso-2768-general-tolerances': ['ISO 2768 general tolerances', 'limits for dimensions without a tolerance on the drawing'],
  'tolerance-stack-up-calculator': ['Tolerance stack-up calculator', 'worst case and RSS gap of a chain of dimensions'],
  'true-position-calculator': ['True position calculator', 'deviation from X/Y, bonus tolerance and virtual condition'],
  'turning-surface-finish-calculator': ['Turning surface finish calculator', 'theoretical Ra and Rz from the feed and the nose radius'],
  'inch-fraction-to-mm-chart': ['Fraction to decimal to mm chart', 'inch fractions as decimals and millimetres'],
  'thou-to-mm-converter': ['Thou to mm converter', 'thousandths of an inch and micrometres'],
  'nm-to-ft-lb-converter': ['Nm to ft-lb converter', 'torque units'],
  'kw-to-hp-converter': ['kW to hp converter', 'power units'],
  'psi-to-bar-converter': ['psi to bar converter', 'pressure units'],
  'sfm-to-m-min-converter': ['SFM to m/min converter', 'cutting speed units'],
  'ipm-to-mm-min-converter': ['IPM to mm/min converter', 'feed rate units'],
  'lb-to-kg-converter': ['lb to kg converter', 'mass units'],
  'cutting-speed-feed-calculator': ['Cutting speed and feed calculator', 'spindle speed, feed rate, material removal rate and power'],
  'machining-cost-estimator': ['Machining cost estimator', 'material, machine time, set-up and margin into a part price'],
  'stock-weight-calculator': ['Stock weight calculator', 'weight of bar, plate and tube in kg and lb'],
  'stl-volume-calculator': ['STL and STEP volume calculator', 'weight of a part from an STL or STEP file, read in the browser'],
  'sheet-metal-bend-allowance-calculator': ['Sheet metal bend allowance', 'bend deduction, setback, flat length and K-factor'],
  'bolt-circle-calculator': ['Bolt circle calculator', 'X/Y of equally spaced holes, with a G81/G83 program'],
  'spur-gear-calculator': ['Spur gear calculator', 'pitch, outside and root diameter, tooth thickness and centre distance'],
  'taper-and-sine-bar-calculator': ['Taper and sine bar calculator', 'taper ratios, angles and sine bar heights'],
};

const RELATED = {
  'metric-thread-calculator': ['metric-tap-drill-chart', 'thread-percentage-calculator', 'thread-measuring-wires-calculator', 'unified-inch-thread-chart', 'drill-size-chart', 'bolt-torque-calculator'],
  'metric-tap-drill-chart': ['metric-thread-calculator', 'thread-percentage-calculator', 'tap-drill-size-chart', 'drill-size-chart', 'thread-measuring-wires-calculator'],
  'tap-drill-size-chart': ['unified-inch-thread-chart', 'thread-percentage-calculator', 'metric-tap-drill-chart', 'drill-size-chart', 'inch-fraction-to-mm-chart'],
  'thread-percentage-calculator': ['metric-tap-drill-chart', 'tap-drill-size-chart', 'drill-size-chart', 'metric-thread-calculator', 'unified-inch-thread-chart'],
  'unified-inch-thread-chart': ['tap-drill-size-chart', 'thread-percentage-calculator', 'metric-thread-calculator', 'inch-fraction-to-mm-chart', 'thread-measuring-wires-calculator', 'bolt-torque-calculator'],
  'thread-measuring-wires-calculator': ['metric-thread-calculator', 'unified-inch-thread-chart', 'metric-tap-drill-chart', 'turning-surface-finish-calculator', 'iso-tolerance-grades-it'],
  'drill-size-chart': ['tap-drill-size-chart', 'metric-tap-drill-chart', 'thread-percentage-calculator', 'drill-point-depth-calculator', 'inch-fraction-to-mm-chart', 'cutting-speed-feed-calculator'],
  'drill-point-depth-calculator': ['drill-size-chart', 'cutting-speed-feed-calculator', 'tap-drill-size-chart', 'metric-tap-drill-chart', 'machining-cost-estimator', 'bolt-circle-calculator'],
  'iso-286-fits-calculator': ['iso-tolerance-grades-it', 'iso-2768-general-tolerances', 'tolerance-stack-up-calculator', 'true-position-calculator', 'turning-surface-finish-calculator', 'interference-fit-calculator'],
  'iso-tolerance-grades-it': ['iso-286-fits-calculator', 'iso-2768-general-tolerances', 'tolerance-stack-up-calculator', 'true-position-calculator', 'surface-roughness-parameter-calculator', 'interference-fit-calculator'],
  'iso-2768-general-tolerances': ['iso-286-fits-calculator', 'iso-tolerance-grades-it', 'tolerance-stack-up-calculator', 'true-position-calculator', 'machining-cost-estimator', 'surface-roughness-parameter-calculator'],
  'tolerance-stack-up-calculator': ['iso-286-fits-calculator', 'iso-tolerance-grades-it', 'iso-2768-general-tolerances', 'true-position-calculator', 'bolt-circle-calculator', 'interference-fit-calculator'],
  'true-position-calculator': ['bolt-circle-calculator', 'tolerance-stack-up-calculator', 'iso-2768-general-tolerances', 'iso-286-fits-calculator', 'drill-point-depth-calculator', 'spur-gear-calculator'],
  'turning-surface-finish-calculator': ['cutting-speed-feed-calculator', 'iso-tolerance-grades-it', 'iso-286-fits-calculator', 'machining-cost-estimator', 'surface-roughness-parameter-calculator', 'steel-hardness-conversion'],
  'inch-fraction-to-mm-chart': ['thou-to-mm-converter', 'drill-size-chart', 'unified-inch-thread-chart', 'tap-drill-size-chart', 'lb-to-kg-converter', 'pipe-schedule-chart'],
  'thou-to-mm-converter': ['inch-fraction-to-mm-chart', 'drill-size-chart', 'iso-286-fits-calculator', 'turning-surface-finish-calculator', 'sheet-metal-bend-allowance-calculator', 'pipe-schedule-chart'],
  'nm-to-ft-lb-converter': ['bolt-torque-calculator', 'psi-to-bar-converter', 'kw-to-hp-converter', 'lb-to-kg-converter', 'metric-thread-calculator', 'unified-inch-thread-chart'],
  'kw-to-hp-converter': ['cutting-speed-feed-calculator', 'nm-to-ft-lb-converter', 'sfm-to-m-min-converter', 'ipm-to-mm-min-converter', 'machining-cost-estimator', 'psi-to-bar-converter'],
  'psi-to-bar-converter': ['nm-to-ft-lb-converter', 'lb-to-kg-converter', 'kw-to-hp-converter', 'thou-to-mm-converter', 'sheet-metal-bend-allowance-calculator', 'pipe-schedule-chart'],
  'sfm-to-m-min-converter': ['cutting-speed-feed-calculator', 'ipm-to-mm-min-converter', 'kw-to-hp-converter', 'turning-surface-finish-calculator', 'thou-to-mm-converter'],
  'ipm-to-mm-min-converter': ['cutting-speed-feed-calculator', 'sfm-to-m-min-converter', 'thou-to-mm-converter', 'kw-to-hp-converter', 'turning-surface-finish-calculator'],
  'lb-to-kg-converter': ['stock-weight-calculator', 'stl-volume-calculator', 'machining-cost-estimator', 'nm-to-ft-lb-converter', 'pipe-weight-calculator', 'metal-prices'],
  'cutting-speed-feed-calculator': ['sfm-to-m-min-converter', 'ipm-to-mm-min-converter', 'kw-to-hp-converter', 'turning-surface-finish-calculator', 'drill-point-depth-calculator', 'machining-cost-estimator'],
  'steel-hardness-conversion': ['bolt-property-class-calculator', 'stock-weight-calculator', 'metal-prices', 'turning-surface-finish-calculator', 'bolt-torque-calculator'],
  'metal-prices': ['machining-cost-estimator', 'stock-weight-calculator', 'lb-to-kg-converter', 'pipe-weight-calculator', 'stl-volume-calculator', 'steel-hardness-conversion'],
  'machining-cost-estimator': ['stock-weight-calculator', 'stl-volume-calculator', 'cutting-speed-feed-calculator', 'sheet-metal-bend-allowance-calculator', 'iso-2768-general-tolerances', 'metal-prices'],
  'stock-weight-calculator': ['stl-volume-calculator', 'machining-cost-estimator', 'lb-to-kg-converter', 'sheet-metal-bend-allowance-calculator', 'pipe-weight-calculator', 'steel-hardness-conversion'],
  'stl-volume-calculator': ['stock-weight-calculator', 'machining-cost-estimator', 'lb-to-kg-converter', 'sheet-metal-bend-allowance-calculator', 'cutting-speed-feed-calculator', 'pipe-weight-calculator'],
  'sheet-metal-bend-allowance-calculator': ['stock-weight-calculator', 'machining-cost-estimator', 'thou-to-mm-converter', 'bolt-circle-calculator', 'stl-volume-calculator'],
  'bolt-circle-calculator': ['true-position-calculator', 'drill-point-depth-calculator', 'spur-gear-calculator', 'tolerance-stack-up-calculator', 'sheet-metal-bend-allowance-calculator', 'taper-and-sine-bar-calculator'],
  'spur-gear-calculator': ['bolt-circle-calculator', 'taper-and-sine-bar-calculator', 'iso-286-fits-calculator', 'machining-cost-estimator', 'turning-surface-finish-calculator'],
  'taper-and-sine-bar-calculator': ['spur-gear-calculator', 'turning-surface-finish-calculator', 'bolt-circle-calculator', 'tolerance-stack-up-calculator', 'thou-to-mm-converter'],
  'bolt-torque-calculator': ['nm-to-ft-lb-converter', 'metric-thread-calculator', 'unified-inch-thread-chart', 'thread-percentage-calculator', 'interference-fit-calculator', 'bolt-property-class-calculator'],
  'interference-fit-calculator': ['iso-286-fits-calculator', 'iso-tolerance-grades-it', 'tolerance-stack-up-calculator', 'bolt-torque-calculator', 'turning-surface-finish-calculator', 'thou-to-mm-converter'],
  'hex-bolt-dimensions': ['hex-nut-dimensions', 'flat-washer-dimensions', 'bolt-property-class-calculator', 'bolt-torque-calculator', 'socket-head-cap-screw-dimensions'],
  'hex-nut-dimensions': ['flat-washer-dimensions', 'socket-head-cap-screw-dimensions', 'bolt-property-class-calculator', 'bolt-torque-calculator', 'metric-thread-calculator', 'hex-bolt-dimensions'],
  'flat-washer-dimensions': ['hex-nut-dimensions', 'socket-head-cap-screw-dimensions', 'bolt-torque-calculator', 'bolt-property-class-calculator', 'metric-thread-calculator', 'hex-bolt-dimensions'],
  'socket-head-cap-screw-dimensions': ['hex-nut-dimensions', 'flat-washer-dimensions', 'bolt-property-class-calculator', 'bolt-torque-calculator', 'metric-tap-drill-chart', 'hex-bolt-dimensions'],
  'bolt-property-class-calculator': ['bolt-torque-calculator', 'hex-nut-dimensions', 'socket-head-cap-screw-dimensions', 'flat-washer-dimensions', 'metric-thread-calculator', 'steel-hardness-conversion'],
  'surface-roughness-parameter-calculator': ['turning-surface-finish-calculator', 'iso-tolerance-grades-it', 'iso-286-fits-calculator', 'iso-2768-general-tolerances', 'taper-and-sine-bar-calculator', 'thread-measuring-wires-calculator'],
  'pipe-weight-calculator': ['pipe-schedule-chart', 'stock-weight-calculator', 'lb-to-kg-converter', 'psi-to-bar-converter', 'machining-cost-estimator', 'metal-prices'],
  'pipe-schedule-chart': ['pipe-weight-calculator', 'stock-weight-calculator', 'inch-fraction-to-mm-chart', 'thou-to-mm-converter', 'psi-to-bar-converter', 'lb-to-kg-converter'],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The "Related tools" block for a tool page: curated links with a one-line description each. */
function relatedBlock(slug, max = 6) {
  const list = (RELATED[slug] || []).slice(0, max);
  if (!list.length) return '';
  return `<h2>Related tools</h2>\n<ul class="tool-related">${list.map((s) => `<li><a href="/tools/${s}/"><strong>${esc(TOOLS[s][0])}</strong></a>: ${esc(TOOLS[s][1])}.</li>`).join('\n')}</ul>`;
}


/*
 * The sections of the tools hub (/tools/) and of the home page strip: every tool is in exactly one section (test/tools-links.test.mjs).
 * Order inside a section is the order on the page.
 */
const CATEGORIES = [
  { id: 'tolerances', title: 'Tolerances, fits and GD&T', blurb: 'What a drawing allows: ISO fits, general tolerances, stack-ups, position and surface finish.',
    slugs: ['iso-286-fits-calculator', 'iso-tolerance-grades-it', 'iso-2768-general-tolerances', 'interference-fit-calculator', 'tolerance-stack-up-calculator', 'true-position-calculator', 'surface-roughness-parameter-calculator', 'turning-surface-finish-calculator'] },
  { id: 'threads', title: 'Threads and holes', blurb: 'Metric and inch threads, tap drills, drills and hole patterns.',
    slugs: ['metric-thread-calculator', 'metric-tap-drill-chart', 'tap-drill-size-chart', 'unified-inch-thread-chart', 'thread-percentage-calculator', 'thread-measuring-wires-calculator', 'drill-size-chart', 'drill-point-depth-calculator', 'bolt-circle-calculator'] },
  { id: 'fasteners', title: 'Fasteners', blurb: 'Dimensions of standard nuts, washers and screws, bolt strength classes and tightening torque.',
    slugs: ['hex-bolt-dimensions', 'hex-nut-dimensions', 'flat-washer-dimensions', 'socket-head-cap-screw-dimensions', 'bolt-property-class-calculator', 'bolt-torque-calculator'] },
  { id: 'material', title: 'Material, weight and pipe', blurb: 'How much stock weighs, what a model weighs, steel pipe and the price of the metal.',
    slugs: ['stock-weight-calculator', 'stl-volume-calculator', 'steel-hardness-conversion', 'pipe-weight-calculator', 'pipe-schedule-chart', 'metal-prices'] },
  { id: 'cutting', title: 'Cutting and forming', blurb: 'Speeds and feeds, gears, tapers and sheet metal bends.',
    slugs: ['cutting-speed-feed-calculator', 'spur-gear-calculator', 'taper-and-sine-bar-calculator', 'sheet-metal-bend-allowance-calculator'] },
  { id: 'cost', title: 'Cost', blurb: 'What a part costs, from your own rates.',
    slugs: ['machining-cost-estimator'] },
  { id: 'units', title: 'Unit converters', blurb: 'Exact conversions from the definitions of the units.',
    slugs: ['inch-fraction-to-mm-chart', 'thou-to-mm-converter', 'lb-to-kg-converter', 'nm-to-ft-lb-converter', 'psi-to-bar-converter', 'kw-to-hp-converter', 'sfm-to-m-min-converter', 'ipm-to-mm-min-converter'] },
];

/* Extra words people type that are not in the title or the line of a tool; used only by the search box (not shown). */
const KEYWORDS = {
  'iso-286-fits-calculator': 'h7 g6 f7 h6 k6 p6 s6 m6 n6 h8 h11 clearance interference transition press fit shaft hole limits deviations tolerance class',
  'iso-tolerance-grades-it': 'it6 it7 it8 it9 it11 it14 grade tolerance micron',
  'iso-2768-general-tolerances': 'mk fh general default tolerance unspecified fine medium coarse',
  'interference-fit-calculator': 'press fit shrink fit interference pressure torque holding force heating',
  'tolerance-stack-up-calculator': 'stack stackup worst case rss chain dimension',
  'true-position-calculator': 'gdt gd&t position mmc bonus feature control frame',
  'surface-roughness-parameter-calculator': 'ra rz rq rsk rku finish profile',
  'turning-surface-finish-calculator': 'ra finish feed nose radius lathe turning',
  'metric-thread-calculator': 'm3 m4 m5 m6 m8 m10 m12 m16 m20 pitch 6g 6h tap drill coarse fine iso 262 965',
  'metric-tap-drill-chart': 'tap drill m3 m4 m5 m6 m8 m10 m12 hole before tapping',
  'tap-drill-size-chart': 'unc unf 1/4-20 10-32 tap drill inch',
  'unified-inch-thread-chart': 'unc unf unef 1/4-20 3/8-16 inch thread tpi',
  'thread-percentage-calculator': 'thread engagement percent full thread tap drill',
  'thread-measuring-wires-calculator': 'three wire pitch diameter measurement',
  'drill-size-chart': 'drill bit number letter fractional decimal inch mm',
  'drill-point-depth-calculator': 'drill point cone 118 135 depth blind hole',
  'bolt-circle-calculator': 'pcd bolt hole pattern g-code coordinates bcd',
  'hex-bolt-dimensions': 'hex head screw iso 4014 m6 m8 m10 m12 across flats head height',
  'hex-nut-dimensions': 'nut iso 4032 m6 m8 m10 m12 across flats thickness',
  'flat-washer-dimensions': 'washer iso 7089 m6 m8 m10 m12 outside diameter',
  'socket-head-cap-screw-dimensions': 'shcs allen hex key cap screw iso 4762 m6 m8 m10',
  'bolt-property-class-calculator': 'grade 8.8 10.9 12.9 strength proof load tensile stress area',
  'bolt-torque-calculator': 'tightening torque preload nut factor k lubricated',
  'stock-weight-calculator': 'weight mass bar plate tube round hex square flat steel aluminum aluminium brass titanium kg lb density',
  'stl-volume-calculator': 'stl step stp volume 3d model mass weight cad solid',
  'pipe-weight-calculator': 'pipe weight lb/ft kg/m nps schedule steel',
  'pipe-schedule-chart': 'pipe schedule 40 80 160 wall thickness nps dn',
  'steel-hardness-conversion': 'hrc hrb hv hb brinell rockwell vickers knoop leeb hld hardness hardened steel conversion astm e140 scleroscope',
  'metal-prices': 'price copper aluminum aluminium nickel zinc tin steel lme chart commodity',
  'cutting-speed-feed-calculator': 'rpm sfm surface speed feed chip load spindle milling turning drilling',
  'spur-gear-calculator': 'gear module teeth pitch diameter pressure angle',
  'taper-and-sine-bar-calculator': 'taper angle sine bar gauge blocks morse',
  'sheet-metal-bend-allowance-calculator': 'bend allowance deduction k factor flat pattern sheet',
  'machining-cost-estimator': 'price quote cost per part estimate shop rate setup time',
  'inch-fraction-to-mm-chart': 'fraction inch to mm decimal 1/8 1/4 3/8',
  'thou-to-mm-converter': 'thou mil 0.001 inch micron tenths',
  'lb-to-kg-converter': 'pound kilogram lbs mass weight',
  'nm-to-ft-lb-converter': 'torque newton metre foot pound in-lb',
  'psi-to-bar-converter': 'pressure psi bar mpa kpa',
  'kw-to-hp-converter': 'power kilowatt horsepower',
  'sfm-to-m-min-converter': 'surface speed feet per minute metres per minute',
  'ipm-to-mm-min-converter': 'feed rate inches per minute mm per minute',
};

module.exports = { TOOLS, RELATED, CATEGORIES, KEYWORDS, relatedBlock };
