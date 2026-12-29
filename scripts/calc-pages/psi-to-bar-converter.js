module.exports = (ctx) => require('./_units.js')(ctx, {
 "slug": "psi-to-bar-converter",
 "cat": "pressure",
 "from": "psi",
 "to": "bar",
 "value": 100,
 "name": "psi to bar converter",
 "title": "psi to bar Converter (also MPa, kPa, ksi) with Table",
 "desc": "Free psi to bar converter, both ways, also MPa, kPa, ksi and kgf/cm², with a table of common coolant, hydraulic and air pressures and the exact factor.",
 "h1": "psi to <strong>bar</strong> Converter",
 "crumb": "psi to bar",
 "lead": "Pounds per square inch to bar, MPa and kPa and back, with a table.",
 "intro": "Coolant, hydraulic and compressed air pressures are quoted in psi, bar and MPa. Enter a pressure, choose the units and read it in every pressure unit. Material strengths in ksi and MPa are included.",
 "values": [
  10,
  15,
  20,
  30,
  50,
  100,
  150,
  200,
  300,
  500,
  1000,
  3000
 ],
 "tableTitleFwd": "psi to bar",
 "tableTitleBack": "bar to psi",
 "derivation": "One psi is one pound-force on one square inch: 4.4482216152605 N ÷ 0.00064516 m² = 6894.757293168 Pa. One bar is exactly 100,000 Pa, one MPa 1,000,000 Pa.",
 "check": "1 psi = 6894.757293168 Pa, 1 bar = 14.50377377302 psi, 1 MPa = 145.0377377302 psi and 1 ksi = 1000 psi are tested.",
 "faq": [
  [
   "How do I convert psi to bar?",
   "Divide by 14.5038, or multiply by 0.0689476. 100 psi is 6.89476 bar."
  ],
  [
   "How many psi is 1 MPa?",
   "1 MPa is 145.0377 psi, and 1 ksi is 6.894757 MPa."
  ],
  [
   "Is psi gauge or absolute?",
   "The conversion does not care. If the psi value is a gauge pressure, the bar value is gauge as well; add the atmospheric pressure only if you need an absolute value."
  ]
 ],
 "related": "See also the <a href=\"/tools/nm-to-ft-lb-converter/\">Nm to ft-lb converter</a> and the <a href=\"/tools/true-position-calculator/\">true position calculator</a>.",
 "hub": "psi to bar, MPa, kPa and ksi and back.",
 "sym": ""
});
