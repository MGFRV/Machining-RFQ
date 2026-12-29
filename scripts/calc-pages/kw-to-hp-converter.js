module.exports = (ctx) => require('./_units.js')(ctx, {
 "slug": "kw-to-hp-converter",
 "cat": "power",
 "from": "kW",
 "to": "hp",
 "value": 10,
 "name": "kW to hp converter",
 "title": "kW to HP Converter (Mechanical and Metric PS) with Table",
 "desc": "Free kW to hp converter, both ways: mechanical horsepower and metric horsepower (PS), with a table of motor and spindle sizes and the exact factors.",
 "h1": "kW to <strong>HP</strong> Converter",
 "crumb": "kW to hp",
 "lead": "Kilowatts to mechanical and metric horsepower and back, with a table.",
 "intro": "Spindle and motor power is quoted in kilowatts or horsepower depending on the maker. Enter a value and read it in kilowatts, watts, mechanical horsepower and metric horsepower (PS). The tables list common sizes in both directions.",
 "values": [
  0.5,
  1,
  2.2,
  3,
  4,
  5.5,
  7.5,
  11,
  15,
  18.5,
  22,
  30,
  37,
  45,
  55,
  75
 ],
 "tableTitleFwd": "Kilowatts to horsepower",
 "tableTitleBack": "Horsepower to kilowatts",
 "derivation": "A mechanical horsepower is 550 foot-pounds-force per second: 550 × 4.4482216152605 N × 0.3048 m = 745.69987158 W. A metric horsepower (PS) is 75 kilogram-force metres per second: 75 × 9.80665 = 735.49875 W.",
 "check": "1 hp = 745.6998715823 W, 1 kW = 1.341022089595 hp, 1 kW = 1.359621617304 PS and 1 hp = 1.013869665424 PS are tested.",
 "faq": [
  [
   "How many horsepower is 1 kW?",
   "1 kW is 1.341022 mechanical horsepower, or 1.359622 metric horsepower (PS)."
  ],
  [
   "What is the difference between hp and PS?",
   "The mechanical horsepower is 745.7 W and the metric horsepower (PS, CV, cv) is 735.5 W, about 1.4 % smaller. Check which one your machine plate means."
  ],
  [
   "Which horsepower do motor plates use?",
   "It depends on the maker and the country. Other conventions, such as the 746 W electrical horsepower, differ from the mechanical one by less than 0.1 %."
  ]
 ],
 "related": "See also the <a href=\"/tools/cutting-speed-feed-calculator/\">cutting speed and feed calculator</a>, which returns the cutting power in kW and hp, and the <a href=\"/tools/nm-to-ft-lb-converter/\">Nm to ft-lb converter</a>.",
 "hub": "kilowatts to mechanical and metric horsepower and back.",
 "sym": ""
});
