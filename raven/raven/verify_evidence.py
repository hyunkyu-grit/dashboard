# -*- coding: utf-8 -*-
"""`RAVEN_CHECKS.json` 의 **증거가 실제로 그 자리에 있나** — 재현 못 한 항목을 집는다.

    python raven/verify_evidence.py            # 표로 찍는다(rc 1 = 못 집은 줄이 있다)

★★★ **왜 생겼나 (2026-12-08).** 감사를 fresh context 의 자 여덟이 적었고, 그 가운데 하나가
  `today/_cells.tsx:131` 을 인용했다 — **그 파일은 97줄이다.** 줄 번호가 없는 자리를 가리키는
  증거는 증거가 아니고, 그대로 두면 MODE B 가 **없는 자리를 고치려 든다**.
  ⇒ 사람이 눈으로 백서른 줄을 대조하는 대신 **파일이 있나 · 그 줄이 있나**를 기계가 센다.
  (「그 줄에 그 글자가 있나」까지는 안 센다 — 증거가 산문이라 글자 맞추기가 거짓 양성을 낸다.
   shortcut: 줄 범위만 본다. 인용 글자까지 대려면 증거를 `file:line:quote` 꼴로 못 박아야 한다.)
"""
from __future__ import annotations

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHECKS = ROOT / 'raven' / 'RAVEN_CHECKS.json'
#   `apps/web-astryx/app/(shell)/x/_Y.tsx:123` 꼴 — 괄호와 대괄호가 경로에 든다.
REF = re.compile(r'([A-Za-z0-9_./()\[\]-]+\.(?:tsx?|py|json|md|mjs|css)):(\d+)')


#   ★ 증거는 사람이 적은 산문이라 **온 경로가 아닐 수 있다**(`_Levels.tsx:46` 처럼 파일
#     이름만, 또는 `curve/curve/_Factors.tsx` 처럼 중간부터). 이름이 리포에서 **하나뿐**이면
#     그것으로 푼다 — 둘 이상이면 못 푼 것으로 적는다(조용히 통과시키지 않는다).
#   ⚠ `pathlib.glob` 은 `[threadId]`·`[sec]` 같은 경로를 **글자 모둠**으로 읽어 못 찾는다
#     ⇒ 한 번 걸어서 목록을 만들고 꼬리로 맞춘다.
def _all_files() -> list[pathlib.Path]:
    import os
    out: list[pathlib.Path] = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs
                   if d not in ('node_modules', '.git', '.scratch') and not d.startswith('.next')]
        for fn in files:
            out.append(pathlib.Path(base) / fn)
    return out


FILES: list[pathlib.Path] = []


def resolve(path: str, route: str = '') -> pathlib.Path | None:
    path = path.lstrip('(').lstrip()
    direct = ROOT / path
    if direct.exists():
        return direct
    if not FILES:
        FILES.extend(_all_files())
    want = path.replace(chr(92), '/')
    hits = [p for p in FILES if str(p).replace(chr(92), '/').endswith(want)]
    if len(hits) == 1:
        return hits[0]
    #   ★ 같은 이름이 옛 앱과 재건에 다 있다(`curve/rates/RatesTab.tsx` 가 그렇다) ⇒
    #     이 감사의 과녁은 **재건**이므로 그쪽을 집는다.
    mine = [p for p in hits if 'web-astryx' in str(p).replace(chr(92), '/')]
    if len(mine) == 1:
        return mine[0]
    hits = mine or hits
    #   이름이 겹치면 **그 항목의 화면 경로**로 가른다(`RatesTab.tsx` 가 curve 와 macro 둘에 있다).
    tab = route.split('/')[0]
    near = [p for p in hits if f'/{route}/' in str(p).replace(chr(92), '/')] or \
           [p for p in hits if f'/{tab}/' in str(p).replace(chr(92), '/')]
    return near[0] if len(near) == 1 else None


def main() -> int:
    data = json.loads(CHECKS.read_text(encoding='utf-8'))
    bad: list[str] = []
    seen = 0
    for item in data['items']:
        refs = REF.findall(item.get('evidence') or '')
        if not refs:
            bad.append(f'{item["id"]}: 증거에 file:line 이 없다')
            continue
        for path, line in refs:
            seen += 1
            f = resolve(path, item.get('route') or '')
            if f is None:
                bad.append(f'{item["id"]}: 파일을 못 풀었다 — {path}')
                continue
            n = len(f.read_text(encoding='utf-8', errors='replace').splitlines())
            if int(line) > n:
                bad.append(f'{item["id"]}: {path} 는 {n}줄인데 {line} 을 가리킨다')
    print(f'항목 {len(data["items"])} · 증거 자리 {seen} · 못 집은 것 {len(bad)}')
    for b in bad:
        print('  ✗ ' + b)
    return 1 if bad else 0


if __name__ == '__main__':
    raise SystemExit(main())
