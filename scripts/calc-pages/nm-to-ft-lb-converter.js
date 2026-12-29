module.exports = (ctx) => require('./_units.js')(ctx, {
 "slug": "nm-to-ft-lb-converter",
 "cat": "torque",
 "from": "Nm",
 "to": "lbfft",
 "value": 100,
 "name": "Nm to ft-lb converter",
 "title": "Nm to ft-lb Converter (N·m to lbf·ft) with Table",
 "desc": "Free N·m to ft-lb torque converter, both ways, with a table of common values and the exact factor. Also lbf·in, kgf·m and N·mm.",
 "h1": "Nm to <strong>ft-lb</strong> Converter",
 "crumb": "Nm to ft-lb",
 "lead": "Newton metres to pound-force feet and back, with a table.",
 "intro": "Type a torque in newton metres to get pound-force feet, or change the units to convert the other way. The same value is shown in every torque unit below. Fastener and spindle torque is quoted in both systems, so both directions are in the tables.",
 "values": [
  1,
  2,
  5,
  10,
  20,
  25,
  50,
  75,
  100,
  150,
  200,
  300,
  500
 ],
 "tableTitleFwd": "Newton metres to pound-force feet",
 "tableTitleBack": "Pound-force feet to newton metres",
 "derivation": "One pound-force is 0.45359237 kg × 9.80665 m/s² = 4.4482216152605 N, and one foot is 0.3048 m, so 1 lbf·ft = 4.4482216152605 × 0.3048 = 1.3558179483314 N·m. A pound-force inch is one twelfth of that.",
 "check": "1 lbf·ft = 1.3558179483314 N·m, 1 N·m = 0.7375621492772654 lbf·ft and 1 lbf·ft = 12 lbf·in are tested.",
 "faq": [
  [
   "How do I convert Nm to ft-lb?",
   "Multiply the newton metres by 0.737562. For example 100 N·m is 73.7562 lbf·ft."
  ],
  [
   "How do I convert ft-lb to Nm?",
   "Multiply the pound-force feet by 1.355818. For example 50 lbf·ft is 67.79 N·m."
  ],
  [
   "Is ft-lb the same as lbf·ft?",
   "In torque specifications \"ft-lb\" is the usual shorthand for pound-force feet. It is not the foot-pound of energy, although the number of the unit is the same."
  ]
 ],
 "related": "See also the <a href=\"/tools/kw-to-hp-converter/\">kW to hp converter</a> and the <a href=\"/tools/cutting-speed-feed-calculator/\">cutting speed and feed calculator</a>, which gives spindle torque.",
 "hub": "newton metres to pound-force feet and back, with tables.",
 "sym": ""
});
