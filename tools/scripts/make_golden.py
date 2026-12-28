#!/usr/bin/env python3
"""Pick a deterministic sample of ISO 286-2:2010 table values as golden test data.

Only a sample is committed (the full tables are the standard's copyrighted content); the full
comparison runs locally against the licensed PDF through ISO286_PARSED=<parsed json> (see test file).
Usage: python3 -I make_golden.py parsed_um.json out.json
"""
import json
import sys

P = json.load(open(sys.argv[1]))
TYPOS = {('A9', 180, 200), ('H1', 2500, 3150), ('JS1', 3, 6), ('JS1', 6, 10), ('J6', 250, 315), ('S10', 10, 18),
         ('S9', 100, 120), ('S9', 450, 500), ('c12', 0, 3), ('k13', 3, 6), ('x9', 250, 280), ('za11', 225, 250)}
rows = []
for e in P:
    lo = int(e['lo'].replace('—', '0'))
    hi = int(e['hi'])
    if (e['cls'], lo, hi) in TYPOS:
        continue
    rows.append({'t': e['table'], 'c': e['cls'], 'lo': lo, 'hi': hi, 'es': float(e['es']), 'ei': float(e['ei'])})
rows.sort(key=lambda r: (r['t'], r['c'], r['lo']))
sample = rows[::12]
# always include every class of the preferred fits of ISO 286-1 figures 12/13 at 25 mm (row 18..30) and 100 mm (row 80..120)
pref = {'H6', 'H7', 'H8', 'H9', 'H10', 'H11', 'h5', 'h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'g5', 'g6', 'f6', 'f7', 'e8', 'd9', 'c11', 'js6', 'k6', 'm6', 'n6', 'p6', 'r6', 's6', 't6', 'u6',
        'F8', 'G7', 'E9', 'D10', 'C11', 'JS7', 'K7', 'M7', 'N7', 'P7', 'R7', 'S7', 'T7', 'U7'}
extra = [r for r in rows if r['c'] in pref and (r['lo'], r['hi']) in ((18, 30), (80, 120)) and r not in sample]
sample += extra
sample.sort(key=lambda r: (r['t'], r['c'], r['lo']))
json.dump(sample, open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(rows), '->', len(sample))
