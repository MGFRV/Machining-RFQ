# ISO 286 limits and fits: data, engine, verification

Page: `/tools/iso-286-fits-calculator/` (built by `scripts/build-tools.js`).

## Files
- `assets/iso286.js` engine (pure functions, runs in browser and Node), `assets/iso286-ui.js` result formatting, `assets/iso286-page.js` page wiring.
- `data/iso286.json` generated data: IT table (ISO 286-1/-2 Table 1), fundamental deviations per letter and size row, list of tabulated classes (ISO 286-2 Tables 2-32), special case, the 12 documented print errors.
- `scripts/parse_iso286_2.py` reads the licensed ISO 286-2:2010 PDF (`pdftotext -bbox`) into class values; `scripts/check_it.py` normalises units and checks ES - EI = IT; `scripts/derive_fund.py` derives the fundamental deviations and fails if a base value is not constant across grades; `scripts/make_golden.py` picks the committed golden sample.
- The standards' PDFs are NOT in the repository (copyright). To regenerate: 
  `pdftotext -bbox ISO_286-2.pdf bbox.html && python3 -I tools/scripts/parse_iso286_2.py bbox.html parsed.json && python3 -I tools/scripts/check_it.py && python3 -I tools/scripts/derive_fund.py parsed_um.json it_table.json tools/data` (it_table.json comes from Table 1 of the same PDF).

## Verification
- `npm test` runs `test/iso286.test.mjs` (golden sample of 639 printed values, worked examples of GOST 25346-2013, invariants over every tabulated class).
- Full check against every printed value (6,884 pairs): `ISO286_PARSED=/path/parsed_um.json npm test`.

## Sources
ISO 286-1:2010 (via GOST 25346-2013, MOD), ISO 286-2:2010, GOST 25347-2013 (MOD of ISO 286-2).
Known problems in the source copies: 12 printed values in ISO 286-2 contradict the table's own IT; the text layer of GOST 25346 (OCR) has digit errors (e.g. za for 315-355 mm printed +600, should be +900). Numbers were therefore taken from the ISO 286-2 digital copy and cross-checked by rule (constant base deviation across all grades), not copied from the GOST OCR.
