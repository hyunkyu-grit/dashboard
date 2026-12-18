# -*- coding: utf-8 -*-
"""`guards/orderbook-col-fit.test.ts` 가 **울 수 있나**를 심은 결함으로 증명한다.

    python tools/prove_orderbook_col_fit.py

왜 있나 — 이 자가 막는 결함은 **눈에 잘 안 띈다.** 칸이 `overflow:hidden` 이라
글자가 조용히 깎이고(배지가 통째로 사라져도 줄은 멀쩡해 보인다) 화면은 200 OK 다.
레인 E 가 **아홉 줄**을 세기 전까지 아무도 못 봤다.

되돌리기는 **바이트 단위**다(`read_bytes`/`write_bytes`).
"""

from __future__ import annotations

import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'apps' / 'web'
OB = ROOT / 'apps' / 'web-astryx' / 'app' / '(shell)' / 'orderbook'
TEST = 'guards/orderbook-col-fit.test.ts'

COL1 = OB / '_Col1.tsx'
COL2 = OB / '_Col2.tsx'

PLANTS: list[tuple[str, pathlib.Path, str, str]] = [
    (
        '종목 열을 옛 폭으로 되돌린다 (민평 54 ⇒ 1fr 이 84 로 줄어 배지가 다시 잘린다)',
        COL1, '  mp: 44,', '  mp: 54,',
    ),
    (
        '매수호가 비중을 옛 폭으로 (74 < 글자 79.2 ⇒ `100%` 가 잘린다)',
        COL1, '  bid: 80,', '  bid: 74,',
    ),
    (
        '딜러 열을 옛 폭으로 (100 < 자료 최악 142 ⇒ 긴 한글 이름이 잘린다)',
        COL2, '  dealer: 152,', '  dealer: 100,',
    ),
    (
        '트랙 합을 몸통 밖으로 민다 (가로 내부 스크롤)',
        COL2, '  vscons: 84,', '  vscons: 184,',
    ),
    (
        '폭을 CW 밖에 **날 수로** 흩어 적는다',
        COL1, "w: CW.tenor,", "w: 46,",
    ),
]


def run_test() -> int:
    r = subprocess.run(
        [str(WEB / 'node_modules' / '.bin' / 'vitest.CMD'), 'run', TEST],
        cwd=str(WEB), capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.returncode


def main() -> int:
    rc = run_test()
    if rc != 0:
        print(f'⛔ 깨끗한 상태에서 이미 빨갛다(rc {rc}) — 그것부터 고친다.')
        return 2
    print(f'깨끗한 상태 초록 확인. 결함 {len(PLANTS)}개를 하나씩 심는다.\n')

    caught = 0
    for name, path, find, repl in PLANTS:
        raw = path.read_bytes()
        text = raw.decode('utf-8')
        if text.count(find) != 1:
            print(f'  SKIP {name}  ← 심을 자리가 {text.count(find)}곳 ({path.name})')
            continue
        try:
            path.write_bytes(text.replace(find, repl, 1).encode('utf-8'))
            rc = run_test()
            if rc != 0:
                print(f'  OK   {name}')
                caught += 1
            else:
                print(f'  FAIL {name}  ← 결함을 심었는데 초록이다')
        finally:
            path.write_bytes(raw)
            if path.read_bytes() != raw:
                print(f'  ⛔ 되돌리기 실패: {path} — 손으로 확인할 것')
                return 3

    rc = run_test()
    print(f'\n{caught}/{len(PLANTS)} 결함이 잡혔다 · 복구 후 상태: '
          f'{"초록" if rc == 0 else f"⛔ 빨강(rc {rc})"}')
    return 0 if caught == len(PLANTS) and rc == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
