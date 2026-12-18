# -*- coding: utf-8 -*-
"""값 명세에서 **탭·화면별 밀도 표**를 짓는다 — 문서의 표를 손으로 베끼지 않는다.

    python apps/web/measure/manifest_stats.py             # 탭별
    python apps/web/measure/manifest_stats.py --screens    # 화면별

쓰임: `docs/rebuild/PLAN.md` §0.2(쓰기 어려움)의 수와 §0.3(목표)의 전후 비교.
`tools/align_report.py` 와 같은 규율이다 — 「이 문서의 표는 자가 짓는다」.
"""

from __future__ import annotations

import argparse
import glob
import json
import pathlib
import sys

REPO = pathlib.Path(__file__).resolve().parent.parent.parent.parent
INV = REPO / 'docs' / 'rebuild' / 'inventory'
KEYS = ('panels', 'tables', 'rows', 'cells', 'charts', 'controls', 'leaves')
KO = {'panels': '패널', 'tables': '표', 'rows': '표줄', 'cells': '칸',
      'charts': '그림', 'controls': '조작부', 'leaves': '잎'}


def load() -> list[tuple[str, dict]]:
    out: list[tuple[str, dict]] = []
    for f in sorted(glob.glob(str(INV / '*.json'))):
        if f.endswith('index.json'):
            continue
        doc = json.loads(pathlib.Path(f).read_text(encoding='utf-8'))
        for sc in doc['screens']:
            out.append((doc['_tab'], sc))
    return out


def counts(sc: dict) -> dict[str, int]:
    pa = sc.get('panels', [])
    tables = [t for p in pa for t in p['tables']]
    return {
        'panels': len(pa),
        'tables': len(tables),
        'rows': sum(len(t['rows']) for t in tables),
        'cells': sum(len(r) for t in tables for r in t['rows']),
        'charts': sum(len(p['charts']) for p in pa),
        'controls': sum(len(p['controls']) for p in pa),
        'leaves': sum(len(p['leaves']) for p in pa),
    }


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--screens', action='store_true')
    a = ap.parse_args(argv)
    rows = load()
    if not rows:
        raise SystemExit(f'⛔ `{INV}` 가 비었다 — `manifest.py --tag main` 을 먼저 돌려라')
    cols = ' | '.join(KO[k] for k in KEYS)

    if a.screens:
        print(f'| 화면 | {cols} |')
        print('|---|' + '---:|' * len(KEYS))
        for _tab, sc in rows:
            c = counts(sc)
            print(f'| `{sc["route"]}` | ' + ' | '.join(str(c[k]) for k in KEYS) + ' |')
        return 0

    print(f'| 탭 | 화면 | {cols} | 한 화면 최대 패널 |')
    print('|---|---:|' + '---:|' * len(KEYS) + '---:|')
    tabs: dict[str, list[dict[str, int]]] = {}
    for tab, sc in rows:
        tabs.setdefault(tab, []).append(counts(sc))
    for tab, cs in tabs.items():
        agg = {k: sum(c[k] for c in cs) for k in KEYS}
        print(f'| `{tab}` | {len(cs)} | ' + ' | '.join(str(agg[k]) for k in KEYS)
              + f' | {max(c["panels"] for c in cs)} |')
    allc = [counts(sc) for _t, sc in rows]
    agg = {k: sum(c[k] for c in allc) for k in KEYS}
    print(f'| **합** | **{len(rows)}** | ' + ' | '.join(f'**{agg[k]}**' for k in KEYS) + ' | |')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
