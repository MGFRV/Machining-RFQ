#!/usr/bin/env python3
"""Derive fundamental deviations from ISO 286-2:2010 class tables and verify the rules of ISO 286-1:2010.

For every letter and size row the base deviation is taken from the printed class values and must be
CONSTANT across tolerance grades (after the delta rule of ISO 286-1 Table 3 where it applies).
Anything that is not constant is reported, never silently averaged.

Run: python3 -I derive_fund.py parsed_um.json it_table.json out_dir
"""
import json
import re
import sys
from collections import defaultdict
from decimal import Decimal as D

P = json.load(open(sys.argv[1]))
IT = {tuple(map(int, k.split('-'))): {g: D(v) for g, v in d.items()} for k, d in json.load(open(sys.argv[2])).items()}
STEPS = sorted(IT)

# the 12 cells where the printed table contradicts its own IT value (see report); resolved by the other class values
PRINT_TYPOS = {
    ('A9', 180, 200), ('H1', 2500, 3150), ('JS1', 3, 6), ('JS1', 6, 10), ('J6', 250, 315), ('S10', 10, 18),
    ('S9', 100, 120), ('S9', 450, 500), ('c12', 0, 3), ('k13', 3, 6), ('x9', 250, 280), ('za11', 225, 250),
}


def it_row(lo, hi):
    return [s for s in STEPS if s[0] <= lo and hi <= s[1]][0]


def delta(lo, hi, n):
    """Delta of ISO 286-1 Table 3: IT_n - IT_(n-1) for 3 < D <= 500, otherwise 0."""
    if lo < 3 or hi > 500:
        return D(0)
    r = IT[it_row(lo, hi)]
    return r[str(n)] - r[str(n - 1)]


by = defaultdict(list)
for e in P:
    lo = int(e['lo'].replace('—', '0'))
    hi = int(e['hi'])
    letter = re.match(r'^[A-Za-z]+', e['cls']).group(0)
    grade = int(re.sub(r'^[A-Za-z]+', '', e['cls']))
    if (e['cls'], lo, hi) in PRINT_TYPOS:
        continue
    by[(letter, lo, hi)].append((grade, D(e['es']), D(e['ei'])))

fund = {}
issues = []
for (letter, lo, hi), items in sorted(by.items(), key=lambda kv: (kv[0][0], kv[0][1])):
    up = letter.isupper()
    L = letter.upper()
    items.sort()
    if L == 'JS':
        continue
    key = letter
    rec = fund.setdefault(key, {})
    if L in ('A', 'B', 'C', 'CD', 'D', 'E', 'EF', 'F', 'FG', 'G', 'H'):
        vals = {(ei if up else es) for g, es, ei in items}
        if len(vals) != 1:
            issues.append((letter, lo, hi, 'not constant', sorted(vals)))
            continue
        rec[(lo, hi)] = {'base': str(vals.pop())}
    elif L == 'J':
        rec[(lo, hi)] = {'byGrade': {str(g): str(es if up else ei) for g, es, ei in items}}
    elif L == 'K':
        if up:
            vals = {es - delta(lo, hi, g) for g, es, ei in items if g <= 8}
            hi_vals = {es for g, es, ei in items if g > 8}
            if len(vals) != 1 or (hi_vals and hi_vals != {D(0)}):
                issues.append((letter, lo, hi, 'K', sorted(vals), sorted(hi_vals)))
                continue
            rec[(lo, hi)] = {'base': str(vals.pop()), 'above8': '0' if hi_vals else None}
        else:  # shaft k: ei = base for IT4..IT7, else 0
            vals = {ei for g, es, ei in items if 4 <= g <= 7}
            zero = {ei for g, es, ei in items if not 4 <= g <= 7}
            if len(vals) > 1 or (zero and zero != {D(0)}):
                issues.append((letter, lo, hi, 'k', sorted(vals), sorted(zero)))
                continue
            rec[(lo, hi)] = {'base': str(vals.pop() if vals else '0')}
    elif up and L in ('M', 'N'):
        lowg = {es - delta(lo, hi, g) for g, es, ei in items if g <= 8}
        highg = {es for g, es, ei in items if g > 8}
        if letter == 'M' and (lo, hi) == (250, 315):
            lowg = {es - delta(lo, hi, g) for g, es, ei in items if g <= 8 and g != 6}   # M6 is the special case
        if len(lowg) != 1 or len(highg) > 1:
            issues.append((letter, lo, hi, L, sorted(lowg), sorted(highg), [(g, str(es)) for g, es, ei in items]))
            continue
        rec[(lo, hi)] = {'base': str(lowg.pop()), 'above8': str(highg.pop()) if highg else None}
    elif up:  # P..ZC holes
        lowg = {es - delta(lo, hi, g) for g, es, ei in items if g <= 7}
        highg = {es for g, es, ei in items if g > 7}
        allb = lowg | highg
        if len(allb) != 1:
            issues.append((letter, lo, hi, 'P-ZC', sorted(lowg), sorted(highg), [(g, str(es)) for g, es, ei in items]))
            continue
        rec[(lo, hi)] = {'base': str(allb.pop())}
    else:  # shafts m..zc
        vals = {ei for g, es, ei in items}
        if len(vals) != 1:
            issues.append((letter, lo, hi, 'shaft ei', sorted(vals), [(g, str(ei)) for g, es, ei in items]))
            continue
        rec[(lo, hi)] = {'base': str(vals.pop())}

# J6 at 250..315: the printed ES (+25) agrees with GOST 25346 Table 2 (J: +25/+36/+55 for IT6/IT7/IT8); only the printed EI (-5) is wrong
fund['J'][(250, 315)]['byGrade']['6'] = D(25)

print('letters', len(fund), 'issues', len(issues))
for i in issues:
    print(i)
# M6 at 250..315 mm: ISO 286-1 Table 2 note b: ES = -9 (not -11 as computed with the delta rule)
SPECIAL = {('M6', 250, 315): '-9'}

# availability: which classes are printed in ISO 286-2 for which size rows
avail = defaultdict(set)
for e in P:
    lo = int(e['lo'].replace('—', '0'))
    hi = int(e['hi'])
    avail[e['cls']].add((lo, hi))


def merge(rows):
    rows = sorted(rows)
    out = []
    for lo, hi in rows:
        if out and out[-1][1] == lo:
            out[-1][1] = hi
        else:
            out.append([lo, hi])
    return out


typos = []
for e in P:
    lo = int(e['lo'].replace('—', '0'))
    hi = int(e['hi'])
    if (e['cls'], lo, hi) in PRINT_TYPOS:
        typos.append({'cls': e['cls'], 'from': lo, 'to': hi, 'printed_es': e['es'], 'printed_ei': e['ei'], 'table': e['table'], 'pdf_page': e['page']})

def fmt(x):
    s = format(D(x), 'f')
    return s.rstrip('0').rstrip('.') if '.' in s else s

data = {
    'meta': {
        'standards': [
            'ISO 286-1:2010 Geometrical product specifications (GPS) - ISO code system for tolerances on linear sizes - Part 1: Basis of tolerances, deviations and fits',
            'ISO 286-2:2010 ... Part 2: Tables of standard tolerance classes and limit deviations for holes and shafts',
            'GOST 25346-2013 (ISO 286-1:2010, MOD); GOST 25347-2013 (ISO 286-2:2010, MOD)',
        ],
        'generated_from': 'ISO 286-2:2010 Tables 1-32 (digital copy), rules of ISO 286-1:2010 clause 4.3 / Tables 1-5 as printed in GOST 25346-2013',
        'unit': 'micrometre',
        'rows': 'size row (lo, hi]: lo < D <= hi, millimetres',
    },
    'it': {f'{lo}-{hi}': {g: fmt(v) for g, v in d.items()} for (lo, hi), d in sorted(IT.items())},
    'fund': {k: [[lo, hi, {a: (b if a != 'byGrade' else {gg: fmt(vv) for gg, vv in b.items()}) for a, b in v.items() if b is not None}] for (lo, hi), v in sorted(rows.items())] for k, rows in fund.items()},
    'special': [{'cls': c, 'from': lo, 'to': hi, 'es': v, 'note': 'ISO 286-1 Table 2 note b: M6 over 250 to 315 mm uses ES = -9 um, not the computed -11 um'} for (c, lo, hi), v in SPECIAL.items()],
    'avail': {c: merge(r) for c, r in sorted(avail.items())},
    'print_typos': typos,
}
for k, rows in data['fund'].items():
    for r in rows:
        for a, b in list(r[2].items()):
            if isinstance(b, str):
                r[2][a] = fmt(b)
json.dump(data, open(sys.argv[3] + '/iso286.json', 'w'), separators=(',', ':'))
print('wrote iso286.json', len(json.dumps(data)))
