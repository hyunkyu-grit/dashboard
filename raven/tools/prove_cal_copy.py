# -*- coding: utf-8 -*-
"""**울려 보기** — 글자 훑는 자가 **말풍선에 숨은 금지어**에 빨개지나.

    python tools/prove_cal_copy.py          # 떠 있는 서버가 있어야 한다

왜 필요한가 — 2026-11-24 까지 `check_cal_copy.py` 는 판 몸통의 `innerText` 만 봤다.
ⓘ 와 막대 말풍선은 `aria-describedby` 가 가리키는 **숨은 칸**에 글자로 있어서 거기
가운뎃점 넷이 **초록인 채로** 살아 있었다. 자를 넓힌 뒤에도 「넓혔다」는 말만으로는
못 믿는다 ⇒ **말풍선 안에만** 금지어를 심어 보고 빨개지는지 센다.

⚠ 심는 자리가 **몸통이 아니라 말풍선**이어야 뜻이 있다. 몸통에 심으면 옛 자도 잡는다.
"""
from __future__ import annotations

import io
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
AX = REPO / 'apps' / 'web-astryx'
#: 말풍선 **하나**에만 글자를 심는다 — 이 판의 ⓘ 는 몸통에 안 나온다.
TARGET = AX / 'app' / '(shell)' / 'cal' / 'bok' / '_Panels.tsx'
ANCHOR = '만기일은 회차의 일수로 깔아 센다'
#: 금지 조각 가운데 **가운뎃점** 하나. `BAN` 에 있는 글자여야 한다.
GLYPH = chr(0xB7)
#: 둘째 심기 — **손으로 적은 네 자리 수**. 렌더가 아니라 **소스**를 보는 판이다.
NUM_ANCHOR = '통안증권 잔액은 만기 자료를 잇기 전까지 안 세운다.'
NUM_PLANT = '통안증권 잔액은 만기 자료를 잇기 전까지 안 세운다. 지금 9,260 억원.'
#: 개발 서버가 다시 구울 틈(초). 안 주면 옛 글자를 재고 조용히 통과한다.
WAIT = 7


def run() -> int:
    #   ⚠ `CAL_BASE` 를 **반드시** 넘긴다 — 안 넘기면 자가 :3179(본 체크아웃, 다른 세션의
    #     서버)로 가서 **남의 화면**을 재고 그 결과를 내 것처럼 적는다(2026-11-24 실측).
    env = {**os.environ, 'CAL_BASE': os.environ.get('CAL_BASE', 'http://127.0.0.1:3196')}
    r = subprocess.run([sys.executable, 'tools/check_cal_copy.py'],
                       cwd=AX, capture_output=True, text=True, timeout=600, env=env)
    return r.returncode


def main() -> int:
    rc = run()
    print(('초록 (심기 전)' if rc == 0 else 'STOP 심기 전에 이미 빨갛다'), rc)
    if rc != 0:
        return 2

    ok = True
    #   둘을 **따로** 심는다 — 한 번에 심으면 어느 판이 울렸는지 모른다.
    for what, anchor, plant in (
        ('말풍선에 심은 가운뎃점', ANCHOR, f'만기일은 회차의 {GLYPH} 일수로 깔아 센다'),
        ('ⓘ 에 손으로 적은 네 자리 수', NUM_ANCHOR, NUM_PLANT),
    ):
        src = io.open(TARGET, encoding='utf-8', newline='').read()
        if src.count(anchor) != 1:
            print(f'STOP 심을 자리를 못 찾았다 — {anchor!r}')
            return 2
        io.open(TARGET, 'w', encoding='utf-8', newline='').write(
            src.replace(anchor, plant, 1))
        try:
            time.sleep(WAIT)      # 개발 서버가 다시 구울 틈
            rc2 = run()
        finally:
            io.open(TARGET, 'w', encoding='utf-8', newline='').write(src)
            time.sleep(WAIT)
        print(('울렸다  ' if rc2 != 0 else 'STOP 조용함'), what)
        ok = ok and rc2 != 0

    rc3 = run()
    print(('초록 (되돌린 뒤)' if rc3 == 0 else 'STOP 되돌렸는데 빨갛다'), rc3)
    return 0 if (ok and rc3 == 0) else 1


if __name__ == '__main__':
    raise SystemExit(main())
