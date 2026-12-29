module.exports = (ctx) => require('./_units.js')(ctx, {
 "slug": "ipm-to-mm-min-converter",
 "cat": "feed",
 "from": "ipm",
 "to": "mmmin",
 "value": 20,
 "name": "ipm to mm/min converter",
 "title": "IPM to mm/min Converter (Feed Rate) with Table",
 "desc": "Free ipm to mm/min feed rate converter, both ways, with a table of common values and the exact factor 25.4. Use it with the speed and feed calculator.",
 "h1": "IPM to <strong>mm/min</strong> Converter",
 "crumb": "ipm to mm/min",
 "lead": "Inches per minute to millimetres per minute and back, with a table.",
 "intro": "Feed rates are programmed in inches per minute (ipm, in/min) on inch machines and in millimetres per minute on metric ones. Enter a feed to convert it.",
 "values": [
  1,
  2,
  5,
  10,
  15,
  20,
  30,
  50,
  100
 ],
 "tableTitleFwd": "ipm to mm/min",
 "tableTitleBack": "mm/min to ipm",
 "derivation": "The inch is exactly 25.4 mm, so 1 in/min = 25.4 mm/min exactly.",
 "check": "1 ipm = 25.4 mm/min is tested, together with the round trip.",
 "faq": [
  [
   "How do I convert ipm to mm/min?",
   "Multiply by 25.4. 20 ipm is 508 mm/min."
  ],
  [
   "How do I convert mm/min to ipm?",
   "Divide by 25.4. 1000 mm/min is 39.37 ipm."
  ],
  [
   "What is the difference between ipm and ipr?",
   "ipm is feed per minute, ipr is feed per revolution. ipm = ipr × rpm; the <a href=\"/tools/cutting-speed-feed-calculator/\">cutting speed and feed calculator</a> does it."
  ]
 ],
 "related": "Next: the <a href=\"/tools/cutting-speed-feed-calculator/\">cutting speed and feed calculator</a> and the <a href=\"/tools/sfm-to-m-min-converter/\">SFM to m/min converter</a>.",
 "hub": "inches per minute to millimetres per minute and back.",
 "sym": ""
});
