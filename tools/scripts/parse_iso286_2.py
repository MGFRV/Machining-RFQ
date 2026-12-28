#!/usr/bin/env python3
"""Parse ISO 286-2:2010 tables 2..32 (limit deviations) from the licensed PDF.

Input : pdftotext -bbox output of the PDF (path argument); the PDF itself is NOT in the repo.
Output: JSON list of {table, cls, lo, hi, es, ei, page} in micrometres + problem report.
Run   : python3 -I parse_iso286_2.py bbox.html out.json
"""
import json
import re
import sys
from decimal import Decimal

WORD = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>')
TITLE = re.compile(r'Table (\d+) — Limit deviations for (holes|shafts) \(fundamental deviations? ([^)]*)\)')
SIGNS = ('+', '−', '±')


def dec(s):
    return Decimal(s.replace(',', '.').replace('−', '-').replace('+', '').replace('±', ''))


def tokens_of(page):
    ws = [[float(a), float(b), float(c), float(d), t] for a, b, c, d, t in WORD.findall(page)]
    used = [False] * len(ws)
    # 1. attach a lone sign to the number that starts right after it
    for i, s in enumerate(ws):
        if s[4] in SIGNS and not used[i]:
            for j, n in enumerate(ws):
                if j != i and not used[j] and re.match(r'^\d', n[4]) and -0.8 <= n[0] - s[2] <= 1.8 and abs(n[1] - s[1]) < 2.0:
                    ws[j] = [s[0], min(s[1], n[1]), n[2], max(s[3], n[3]), s[4] + n[4]]
                    used[i] = True
                    break
    ws = [w for w, u in zip(ws, used) if not u]
    # 2. thousands groups "1 090"
    used = [False] * len(ws)
    for i, a in enumerate(ws):
        if used[i] or not re.match(r'^[+−±]?\d{1,3}$', a[4]):
            continue
        for j, b in enumerate(ws):
            if j != i and not used[j] and re.match(r'^\d{3}(,\d+)?$', b[4]) and 0 <= b[0] - a[2] < 4.6 and abs(b[1] - a[1]) < 1.8:
                ws[i] = [a[0], min(a[1], b[1]), b[2], max(a[3], b[3]), a[4] + b[4]]
                used[j] = True
                break
    return [tuple(w) for w, u in zip(ws, used) if not u]


def main(bbox_path, out_path):
    html = open(bbox_path, encoding='utf-8').read()
    pages = html.split('<page ')[1:]
    result, problems = [], []
    for pno, page in enumerate(pages, 1):
        text = ' '.join(t for *_, t in WORD.findall(page))
        m = TITLE.search(text)
        if not m:
            continue
        table = int(m.group(1))
        letters = [x.strip() for x in re.split(r',| and ', m.group(3)) if x.strip()]
        toks = tokens_of(page)
        incl = [t for t in toks if t[4] == 'including']
        if not incl:
            problems.append((table, pno, 'no "including" word'))
            continue
        y_incl = incl[0][1]
        nominal = [t for t in toks if t[4] == 'Nominal']
        x_nom = nominal[0][0] if nominal else 0
        data_tok = lambda t: re.match(r'^[+−±]\d', t[4])
        signed = [t for t in toks if data_tok(t) and t[1] > y_incl + 4 and t[1] < 700]
        if not signed:
            problems.append((table, pno, 'no data tokens'))
            continue
        first_data_y = min(t[1] for t in signed) - 2
        hdr = [t for t in toks if re.match(r'^\d{1,2}$', t[4]) and 125 < t[1] < first_data_y and t[0] > x_nom + 40 and 1 <= int(t[4]) <= 18]
        hdr.sort(key=lambda t: t[0])
        if not hdr:
            problems.append((table, pno, 'no header cols'))
            continue
        cols, g, prev = [], 0, 0
        for t in hdr:
            n = int(t[4])
            if cols and n <= prev:
                g += 1
            cols.append((g, n, (t[0] + t[2]) / 2))
            prev = n
        if g + 1 != len(letters):
            problems.append((table, pno, f'groups {g + 1} != letters {letters}'))
        x_hdr0 = min(t[0] for t in hdr)
        pitch = min(b[2] - a[2] for a, b in zip(cols, cols[1:])) if len(cols) > 1 else 20
        # size column: left of the first data column
        left = [t for t in toks if t[2] < x_hdr0 - 6 and t[1] > y_incl + 4 and t[1] < 700 and (re.match(r'^\d{1,4}$', t[4]) or t[4] == '—')]
        left.sort(key=lambda t: (round(t[1]), t[0]))
        rows = []
        used = set()
        for i, a in enumerate(left):
            if i in used:
                continue
            for j, b in enumerate(left):
                if j > i and j not in used and abs(a[1] - b[1]) < 3.8 and b[0] != a[0]:
                    a2, b2 = (a, b) if a[0] < b[0] else (b, a)
                    rows.append((a2[4], b2[4], (a2[1] + a2[3]) / 2))
                    used.update((i, j))
                    break
        if not rows:
            problems.append((table, pno, 'no size rows'))
            continue
        rows.sort(key=lambda r: r[2])
        gap = min(b[2] - a[2] for a, b in zip(rows, rows[1:])) if len(rows) > 1 else 20
        zero = [t for t in toks if t[4] == '0' and t[1] > y_incl + 4 and t[0] > x_hdr0 - 14 and t[1] < 700]
        data = [t for t in toks if (data_tok(t)) and t[1] > first_data_y - 2 and t[1] < 700 and t[2] > x_hdr0 - 14] + zero
        cell = {}
        for t in data:
            yc = (t[1] + t[3]) / 2
            r = min(rows, key=lambda r: abs(r[2] - yc))
            if abs(r[2] - yc) > gap * 0.62:
                problems.append((table, pno, f'far row {t[4]} y={yc:.1f}'))
                continue
            xc = (t[0] + t[2]) / 2
            c = min(cols, key=lambda c: abs(c[2] - xc))
            if abs(c[2] - xc) > pitch * 0.62:
                problems.append((table, pno, f'far col {t[4]} x={xc:.1f} y={yc:.1f}'))
                continue
            cell.setdefault((r[0], r[1], c[0], c[1]), []).append((yc, t[4]))
        for (lo, hi, gi, grade), items in cell.items():
            if gi >= len(letters):
                continue
            cls = f'{letters[gi]}{grade}'
            ent = {'table': table, 'cls': cls, 'lo': lo, 'hi': hi, 'page': pno}
            items.sort()
            try:
                if len(items) == 1:
                    if not (items[0][1].startswith('±') or 'JS' in cls.upper()):
                        problems.append((table, pno, f'single token {cls} {lo}-{hi}: {items}'))
                        continue
                    v = dec(items[0][1])
                    ent['es'], ent['ei'] = str(v), str(-v)
                elif len(items) == 2:
                    ent['es'], ent['ei'] = str(dec(items[0][1])), str(dec(items[1][1]))
                else:
                    problems.append((table, pno, f'odd cell {cls} {lo}-{hi}: {items}'))
                    continue
            except Exception as e:  # noqa
                problems.append((table, pno, f'bad {cls} {lo}-{hi}: {items} {e}'))
                continue
            result.append(ent)
    json.dump(result, open(out_path, 'w'), ensure_ascii=False)
    print('entries', len(result))
    per = {}
    for e in result:
        per.setdefault(e['table'], []).append(e)
    for t in sorted(per):
        print(t, len(per[t]), sorted({e['cls'] for e in per[t]}, key=lambda c: (re.sub(r'\d', '', c), int(re.sub(r'\D', '', c))))[:5], '...')
    print('problems', len(problems))
    for p in problems[:80]:
        print(p)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
