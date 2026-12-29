module.exports = (ctx) => require('./_units.js')(ctx, {
 "slug": "sfm-to-m-min-converter",
 "cat": "speed",
 "from": "sfm",
 "to": "mmin",
 "value": 300,
 "name": "SFM to m/min converter",
 "title": "SFM to m/min Converter (Cutting Speed) with Table",
 "desc": "Free SFM to m/min cutting speed converter, both ways, with a table of common values and the exact factor 0.3048. Use it with the RPM calculator.",
 "h1": "SFM to <strong>m/min</strong> Converter",
 "crumb": "SFM to m/min",
 "lead": "Surface feet per minute to metres per minute and back, with a table.",
 "intro": "Tool catalogues give cutting speed in surface feet per minute (SFM) or metres per minute. Enter a speed to convert it; use the result in the <a href=\"/tools/cutting-speed-feed-calculator/\">cutting speed and feed calculator</a> to get the spindle speed.",
 "values": [
  50,
  100,
  150,
  200,
  250,
  300,
  400,
  500,
  600,
  800,
  1000
 ],
 "tableTitleFwd": "SFM to m/min",
 "tableTitleBack": "m/min to SFM",
 "derivation": "A surface foot per minute is one foot of cutting edge travel per minute, and the foot is exactly 0.3048 m, so 1 SFM = 0.3048 m/min exactly.",
 "check": "1 SFM = 0.3048 m/min and 100 m/min = 328.0839895 SFM are tested.",
 "faq": [
  [
   "How do I convert SFM to m/min?",
   "Multiply by 0.3048. 300 SFM is 91.44 m/min."
  ],
  [
   "How do I convert m/min to SFM?",
   "Multiply by 3.28084. 100 m/min is 328.08 SFM."
  ],
  [
   "Is SFM the same as SFPM?",
   "Yes. SFM, SFPM and \"surface speed\" in ft/min all mean surface feet per minute."
  ]
 ],
 "related": "Next: the <a href=\"/tools/cutting-speed-feed-calculator/\">cutting speed and feed calculator</a> and the <a href=\"/tools/ipm-to-mm-min-converter/\">ipm to mm/min converter</a>.",
 "hub": "surface feet per minute to metres per minute and back.",
 "sym": ""
});
