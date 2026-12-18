# -*- coding: utf-8 -*-
"""`diag/align_*.json` → 감사 문서의 **표를 짓는다**(손으로 베끼지 않는다).

    python tools/align_report.py                      # before 만
    python tools/align_report.py --after              # before ↔ after 비교표까지

왜 — 이 리포에서 손으로 적은 수는 **적는 순간부터 낡는다**(`measure/routes.py` 머리말이
같은 사고를 적어 뒀다: 34화면 vs 35화면). 감사 문서의 건수를 사람이 베끼면 다음 측정에서
문서와 자가 갈리고, **그때 사람은 문서를 믿는다.** ⇒ 표는 자가 짓는다.
"""

from __future__ import annotations

import argparse
import collections
import json
import pathlib

REPO = pathlib.Path(__file__).resolve().parent.parent
DIAG = REPO / 'diag'
CLASSES = 'ABCDEFGH'
NAMES = {
    'A': '공유 간격 램프 없음 / 박은 수',
    'B': '표 열 폭 고정 아님 (table-layout auto)',
    'C': '수 칸 오른쪽 정렬·tabular 아님',
    'D': '패널 머리와 몸통의 가로 여백이 다름',
    'E': 'flex/grid 자식에 min-width:0 없어 밀림',
    'F': 'box-sizing·테두리 폭 섞임',
    'G': '그림 안쪽 여백 ≠ 패널 여백',
    'H': '그 밖 — 열 왼쪽 흔들림 · 머리↔몸통 정렬 · 공유 몸통 미사용 · 창 스크롤',
}
#   오너가 세션 프롬프트에 적은 탭 열하나. `flow/daily` 는 307 되보내기다(아래 주석).
NAMED = ['home/now', 'curve/curve', 'curve/spreads', 'curve/vol', 'flow/daily',
         'flow/holdings', 'cal/events', 'macro/dash', 'macro/global', 'fx/fx', 'fx/commodity']


def load(name: str) -> dict:
    p = DIAG / name
    if not p.exists():
        raise SystemExit(f'⛔ {p} 가 없다 — `python apps/web/measure/align.py` 를 먼저 돌려라')
    return json.loads(p.read_text(encoding='utf-8'))


def counts(res: dict) -> collections.Counter:
    c: collections.Counter = collections.Counter()
    for v in res.values():
        for d in v.get('defects', []):
            c[d['cls']] += 1
    return c


def by_symptom(res: dict) -> collections.Counter:
    c: collections.Counter = collections.Counter()
    for v in res.values():
        for d in v.get('defects', []):
            c[(d['cls'], d['what'])] += 1
    return c


def screens_of(res: dict) -> dict:
    s: dict = collections.defaultdict(set)
    for k, v in res.items():
        route = k.split('@')[0]
        for d in v.get('defects', []):
            s[(d['cls'], d['what'])].add(route)
    return s


def per_route(res: dict) -> dict:
    """화면 -> {폭: 건수}"""
    out: dict = collections.defaultdict(dict)
    for k, v in res.items():
        route, vp = k.split('@')
        out[route][vp] = len(v.get('defects', []))
    return out


def md_counts(res: dict) -> str:
    c = counts(res)
    rows = ['| 뿌리 | 건수 | 무엇인가 |', '|---|---:|---|']
    for k in CLASSES:
        rows.append(f'| {k} | {c.get(k, 0)} | {NAMES[k]} |')
    rows.append(f'| **합** | **{sum(c.values())}** | |')
    return '\n'.join(rows)


def md_symptoms(res: dict) -> str:
    sym, scr = by_symptom(res), screens_of(res)
    rows = ['| 뿌리 | 증상 | 건수 | 화면 수 |', '|---|---|---:|---:|']
    for (cls, what), n in sym.most_common():
        rows.append(f'| {cls} | `{what}` | {n} | {len(scr[(cls, what)])} |')
    return '\n'.join(rows)


def md_routes(res: dict, only: list[str] | None = None) -> str:
    pr = per_route(res)
    keys = only if only else sorted(pr)
    rows = ['| 화면 | 1920×1080 | 1440×900 |', '|---|---:|---:|']
    for r in keys:
        v = pr.get(r)
        if v is None:
            rows.append(f'| {r} | — 안 쟀다 | — |')
            continue
        rows.append(f'| {r} | {v.get("1920x1080", "—")} | {v.get("1440x900", "—")} |')
    return '\n'.join(rows)


def md_diff(before: dict, after: dict) -> str:
    b, a = counts(before), counts(after)
    rows = ['| 뿌리 | 앞 | 뒤 | 무엇인가 |', '|---|---:|---:|---|']
    for k in CLASSES:
        rows.append(f'| {k} | {b.get(k, 0)} | {a.get(k, 0)} | {NAMES[k]} |')
    rows.append(f'| **합** | **{sum(b.values())}** | **{sum(a.values())}** | |')
    return '\n'.join(rows)


def md_route_diff(before: dict, after: dict) -> str:
    pb, pa = per_route(before), per_route(after)
    rows = ['| 화면 | 앞 1920 | 뒤 1920 | 앞 1440 | 뒤 1440 |', '|---|---:|---:|---:|---:|']
    for r in sorted(set(pb) | set(pa)):
        b, a = pb.get(r, {}), pa.get(r, {})
        if not (b.get('1920x1080') or a.get('1920x1080') or b.get('1440x900') or a.get('1440x900')):
            continue
        rows.append(f'| {r} | {b.get("1920x1080", "—")} | {a.get("1920x1080", "—")} '
                    f'| {b.get("1440x900", "—")} | {a.get("1440x900", "—")} |')
    return '\n'.join(rows)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--after', action='store_true')
    a = ap.parse_args()
    before = load('align_before.json')

    print('### 뿌리별 건수 — 앞\n')
    print(md_counts(before))
    print('\n### 증상별 (뿌리 안에서 무엇이 울렸나)\n')
    print(md_symptoms(before))
    print('\n### 오너가 적은 탭 열하나\n')
    print(md_routes(before, NAMED))
    print('\n### 전 화면\n')
    print(md_routes(before))

    if a.after:
        after = load('align_after.json')
        print('\n### 앞 ↔ 뒤 (뿌리)\n')
        print(md_diff(before, after))
        print('\n### 앞 ↔ 뒤 (화면)\n')
        print(md_route_diff(before, after))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
