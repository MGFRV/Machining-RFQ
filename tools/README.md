# ISO 286 limits and fits: data, engine, verification

Page: `/tools/iso-286-fits-calculator/` (built by `scripts/build-tools.js`).

## Files
- `assets/iso286.js` engine (pure functions, runs in browser and Node), `assets/iso286-ui.js` result formatting, `assets/iso286-page.js` page wiring.
- `data/iso286.json` generated data: IT table (ISO 286-1/-2 Table 1), fundamental deviations per letter and size row, list of tabulated classes (ISO 286-2 Tables 2-32), special case, the 12 documented print errors.
- `scripts/parse_iso286_2.py` reads the licensed ISO 286-2:2010 PDF (`pdftotext -bbox`) into class values; `scripts/check_it.py` normalises units and checks ES - EI = IT; `scripts/derive_fund.py` derives the fundamental deviations and fails if a base value is not constant across grades; `scripts/make_golden.py` picks the committed golden sample.
- The standards' PDFs are NOT in the repository (copyright). To regenerate: 
  `pdftotext -bbox ISO_286-2.pdf bbox.html && python3 -I tools/scripts/parse_iso286_2.py bbox.html parsed.json && python3 -I tools/scripts/check_it.py && python3 -I tools/scripts/derive_fund.py parsed_um.json it_table.json tools/data` (it_table.json comes from Table 1 of the same PDF).

## Verification
- `npm test` runs `test/iso286.test.mjs` (golden sample of 639 printed values, worked examples printed in ISO 286-1:2010, invariants over every tabulated class).
- Full check against every printed value (6,884 pairs) needs the licensed ISO 286-2 PDF: extract it with `scripts/parse_iso286_2.py`, then `ISO286_PARSED=/path/parsed_um.json npm test`. Without it, CI runs Table 1 and a sample of 639 values.

## Sources
ISO 286-1:2010 (rules, Table 1, worked examples, Figures 12 and 13; compared with the licensed PDF on 29.12.2026: 404 Table 1 values, six worked examples, preferred-fit figures) and ISO 286-2:2010 (Tables 1-32).
Known problems in the source copies: 12 printed values in ISO 286-2 contradict the table's own IT (see `print_typos` in the data file). Numbers were taken from the ISO 286-2 digital copy and cross-checked by rule (the base deviation of a letter must be constant across all grades, otherwise the generator fails).
