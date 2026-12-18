# -*- coding: utf-8 -*-
"""`dump_scan_ta.guard_ohlc` 가 **울 수 있나** — 심은 결함 넷.

    uv run tools/prove_ohlc_guard.py

2026-11-09 에 [OWNER] 가 「고가·저가를 읽는 종을 전부 뺐다 > 이 결정 되돌릴게」로 열 금지를
풀었다. 열이 돌아오면 **열 때문에만 생기는 결함 둘**이 같이 돌아온다:

  ① 표의 열 순서가 `시가 · 저가 · 고가`(고저가 뒤집힌 순서)라 **자리로 집으면** 고가와
     저가가 바뀐다. 바뀌면 캔들의 심지가 거꾸로 서는데, 수는 다 그럴듯해서 **눈으로 안 잡힌다.**
  ② 원천에 「종가가 그날 고저 밖」인 행이 **있다**(`daily_lktb_price` 2012년 6행).
     알려진 사실이므로 멈추지 않고 세는데, 그 봐주기가 **새 이탈을 숨기면** 안 된다.

⇒ 가드가 ①에는 멈추고 ②에는 「옛 자리면 적고 새 자리면 멈춘다」로 갈라야 한다. 그 넷을 심는다.

★ 이 자는 **바이트도 git 인덱스도 안 건드린다** — 합성 프레임을 만들어 함수에 먹인다.
  `guards/plant.py` 가 숙주의 줄끝을 갈아치운 사고가 있었고(2026-11-04), 되돌릴 것이
  없는 플랜트가 그 사고를 **원리상** 못 낸다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'apps' / 'web' / 'scripts'))

import dump_scan_ta as D  # noqa: E402


def frame(rows: list[tuple[str, float, float, float, float]]) -> pd.DataFrame:
    """`(날짜, 시, 고, 저, 종)` → `guard_ohlc` 가 받는 모양."""
    idx = pd.DatetimeIndex([r[0] for r in rows])
    return pd.DataFrame(
        {'O': [r[1] for r in rows], 'H': [r[2] for r in rows],
         'L': [r[3] for r in rows], 'C': [r[4] for r in rows]}, index=idx)


def run(F: pd.DataFrame) -> tuple[bool, list[dict], list[dict], str]:
    """(멈췄나, 가드줄, defect줄, 사유)."""
    guards: list[dict] = []
    defects: list[dict] = []
    try:
        D.guard_ohlc('plant', F, guards, defects, 'infomax.plant')
        return False, guards, defects, ''
    except D.GuardFailed as e:
        return True, guards, defects, str(e)


def main() -> int:
    ok = 0

    #   ── ① 깨끗한 프레임 — 멈추지 않고 defect 도 없어야 한다 ───────────────────
    #     초록이 「아무것도 안 샜다」를 뜻하게 하려면 **통과하는 자리**도 재야 한다.
    clean = frame([('2026-11-04', 103.5, 103.9, 103.4, 103.8),
                   ('2026-11-05', 103.8, 104.0, 103.7, 103.9)])
    stopped, guards, defects, why = run(clean)
    if not stopped and not defects and all(g['passed'] for g in guards):
        print('  OK  ① 깨끗한 프레임 — 통과 · defect 0 · 가드 ' + str(len(guards)) + '줄')
        ok += 1
    else:
        print('  빨강 ① 깨끗한 프레임이 통과하지 않았다: ' + (why or str(defects)))

    #   ── ② 고가 < 저가 — **멈춰야** 한다 (열을 자리로 집은 모양) ────────────────
    #     `시가 · 저가 · 고가` 순서를 자리로 읽으면 정확히 이 모양이 된다.
    swapped = frame([('2026-11-04', 103.5, 103.4, 103.9, 103.8)])
    stopped, guards, _, why = run(swapped)
    if stopped and '고가가 저가보다 낮은' in why:
        print('  OK  ② 고가 < 저가 — 멈췄다')
        ok += 1
    else:
        print('  빨강 ② 고가 < 저가인데 안 멈췄다 (가드가 못 본다)')

    #   ── ③ 종가가 고저 밖 · **2013 뒤** — 멈춰야 한다 (새 결함) ────────────────
    fresh = frame([('2026-11-04', 103.5, 103.9, 103.4, 104.6)])
    stopped, _, _, why = run(fresh)
    if stopped and '2013-01-01 뒤에' in why:
        print('  OK  ③ 종가가 고저 밖 · 2013 뒤 — 멈췄다')
        ok += 1
    else:
        print('  빨강 ③ 새 이탈인데 안 멈췄다 — 알려진 defect 가 새 defect 를 숨겼다')

    #   ── ④ 종가가 고저 밖 · **2012** — 멈추지 않고 «세야» 한다 (원천의 사실) ────
    #     `daily_lktb_price` 의 그 6행이다. 멈추면 덤프가 영영 안 돈다.
    old = frame([('2012-03-05', 103.5, 103.9, 103.4, 104.6),
                 ('2026-11-04', 103.5, 103.9, 103.4, 103.8)])
    stopped, guards, defects, why = run(old)
    counted = defects and defects[0]['rows'] == 1 and defects[0]['dates'] == ['2012-03-05']
    if not stopped and counted and all(g['passed'] for g in guards):
        print('  OK  ④ 종가가 고저 밖 · 2012 — 멈추지 않고 1행으로 셌다')
        ok += 1
    else:
        print('  빨강 ④ 옛 이탈 처리가 틀렸다: 멈춤=' + str(stopped) + ' · defect=' + str(defects))

    print('심은 결함 ' + str(ok) + '/4')
    return 0 if ok == 4 else 1


if __name__ == '__main__':
    raise SystemExit(main())
