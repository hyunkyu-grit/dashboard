# -*- coding: utf-8 -*-
"""**울려 보기** — 창에서 줄 하나를 빼면 `check_cal_more` 가 빨개지나.

    python tools/prove_cal_more.py          # 떠 있는 서버가 있어야 한다

왜 — 「판 + 숨은 = 창」 은 **거의 늘 참인 꼴**이라 초록이 쉽다. 초록이 쉬운 검사는 셀 대상이
비어도 초록이고, 그러면 아무것도 안 지킨다. ⇒ **한 줄을 일부러 빠뜨려** 보고, 그때 빨개지는
지로 자의 값어치를 센다(`CLAUDE.md` 「새 검사는 심은 결함에 빨개지는지 먼저 본다」).

⚠ 빼는 자리가 **창**이어야 뜻이 있다. 판에서 빼면 「숨은 수」가 같이 움직여 자가 못 본다 —
  그것이 바로 앞 판의 결함(수만 맞고 줄이 안 맞는 것)이고, 이 증명이 겨누는 과녁이다.
"""
from __future__ import annotations

import io
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
AX = HERE.parent / 'apps' / 'web-astryx'
TARGET = AX / 'app' / '(shell)' / 'cal' / 'moef' / '_Panels.tsx'
#: 창이 받는 **전체 줄**. `.slice(1)` 를 끼우면 첫 줄이 조용히 사라진다.
ANCHOR = '<HistTable rows={rows} onPick={setPicked} hasBars={histBars} />'
PLANT = '<HistTable rows={rows.slice(1)} onPick={setPicked} hasBars={histBars} />'
WAIT = 7


def run() -> int:
    env = {**__import__('os').environ, 'CAL_BASE': 'http://127.0.0.1:3189'}
    r = subprocess.run([sys.executable, 'tools/check_cal_more.py'],
                       cwd=AX, capture_output=True, text=True, timeout=900, env=env)
    return r.returncode


def main() -> int:
    rc = run()
    print(('초록 (심기 전)' if rc == 0 else 'STOP 심기 전에 이미 빨갛다'), rc)
    if rc != 0:
        return 2

    src = io.open(TARGET, encoding='utf-8', newline='').read()
    if src.count(ANCHOR) != 1:
        print(f'STOP 심을 자리를 못 찾았다 — {ANCHOR!r}')
        return 2
    io.open(TARGET, 'w', encoding='utf-8', newline='').write(src.replace(ANCHOR, PLANT, 1))
    try:
        time.sleep(WAIT)          # 개발 서버가 다시 구울 틈
        rc2 = run()
    finally:
        io.open(TARGET, 'w', encoding='utf-8', newline='').write(src)
        time.sleep(WAIT)

    print(('울렸다  ' if rc2 != 0 else 'STOP 조용함'), '창에서 첫 줄을 뺐다')
    rc3 = run()
    print(('초록 (되돌린 뒤)' if rc3 == 0 else 'STOP 되돌렸는데 빨갛다'), rc3)
    return 0 if (rc2 != 0 and rc3 == 0) else 1


if __name__ == '__main__':
    raise SystemExit(main())
