# -*- coding: utf-8 -*-
"""**울려 보기** — ⓘ 에서 한계 문장을 빼면 `check_cal_unsettled` 가 빨개지나.

    CAL_BASE=http://127.0.0.1:3197 python tools/prove_cal_unsettled.py

왜 — 「세 수가 다 있나」는 **거의 늘 참인 꼴**이라 초록이 쉽다. 쉬운 초록은 셀 대상이 비어도
초록이고, 그러면 아무것도 안 지킨다. ⇒ 화면에서 **그 문장만** 떼어 보고 빨개지는지 센다.

⚠ 떼는 것이 **항목 합과 못 매긴 양을 적는 문장**이어야 뜻이 있다. 총액은 다른 문장에도
  있어서, 총액만 떼면 자가 울려도 「무엇을 지키는지」가 흐려진다.
"""
from __future__ import annotations

import io
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
AX = HERE.parent / 'apps' / 'web-astryx'
TARGET = AX / 'app' / '(shell)' / 'cal' / 'moef' / 'page.tsx'
#: 한계 문장을 짓는 자리. 빈 글자로 만들면 ⓘ 에서 사라진다.
ANCHOR = '  const closes = Math.abs(sum - r.unsettledEok) < 1'
PLANT = '  const closes = true'
#: 개발 서버가 다시 구울 틈(초). 안 주면 옛 글자를 재고 조용히 통과한다.
WAIT = 7


def run() -> int:
    env = {**os.environ,
           'CAL_BASE': os.environ.get('CAL_BASE', 'http://127.0.0.1:3197')}
    r = subprocess.run([sys.executable, 'tools/check_cal_unsettled.py'],
                       cwd=AX, capture_output=True, text=True, timeout=600, env=env)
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
        time.sleep(WAIT)
        rc2 = run()
    finally:
        io.open(TARGET, 'w', encoding='utf-8', newline='').write(src)
        time.sleep(WAIT)

    print(('울렸다  ' if rc2 != 0 else 'STOP 조용함'), 'ⓘ 에서 한계 문장을 뺐다')
    rc3 = run()
    print(('초록 (되돌린 뒤)' if rc3 == 0 else 'STOP 되돌렸는데 빨갛다'), rc3)
    return 0 if (rc2 != 0 and rc3 == 0) else 1


if __name__ == '__main__':
    raise SystemExit(main())
