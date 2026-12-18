# -*- coding: utf-8 -*-
"""C6 — 음영 밀도 가드. `lib/signal.ts::sideOf` 와 `lib/stats.ts` 의 규칙을 그대로 옮겨 센다(읽기 전용).

    python tools/check_shade_density.py          # rc 0 중위 ≤ 40% · rc 1 넘음 · rc 2 덤프 없음

규칙(2026-11-13 · FIX_SPEC §3.1): `(연속 ≥3 AND 하루 순위 ≥95%) OR 1년 포지션 백분위 ≥95% / ≤5%`.
국채선물 12계열(3선·10선 × 주체 여섯)의 **1Y 창(250거래일)** 에서 칠해진 날의 비율을 재고
**중위가 40% 를 넘으면 빨강**이다. 앞 판(or 셋)은 62% 였다 — 「늘 켜진 깜빡이」.

⚠ 이 파일의 상수 넷은 `lib/signal.ts` 와 **같아야 한다**. TS 쪽을 고치면 여기도 고친다 —
  `lib/signal.test.ts` 가 TS 상수를 [3, 95, 95, 5] 로 못 박고 있어 한쪽만 바뀌면 거기서 먼저 빨개진다.
"""
from __future__ import annotations

import json
import statistics
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
DUMP = WEB / "public" / "data" / "flow_futures.json"

STREAK_ON, RANK_ON, POS_HI, POS_LO, WIN = 3, 95, 95, 5, 250
ANCHOR = "2023-01-02"  # lib/stats.ts::POSITION_ANCHOR
MEDIAN_MAX = 40.0


def pct_of(sample, x):
    """stats.percentileOf — **이하**인 관측의 비율 × 100."""
    if not sample:
        return None
    return sum(1 for v in sample if v <= x) / len(sample) * 100


def tail(xs, n):
    v = [x for x in xs if x is not None]
    return v[-n:] if len(v) >= n else None


def streak(f):
    n, sign = 0, 0
    for x in reversed(f):
        if x is None or x == 0:
            break
        s = 1 if x > 0 else -1
        if sign == 0:
            sign = s
        elif s != sign:
            break
        n += 1
    return n * sign


def side_of(flows, pos):
    f = flows[-1]
    if f is None or f == 0:
        return None
    st = streak(flows)
    t = tail(flows, WIN)
    rk = pct_of([abs(v) for v in t], abs(t[-1])) if t else None
    tp = tail(pos, WIN)
    pp = pct_of(tp, tp[-1]) if tp else None
    big = rk is not None and rk >= RANK_ON
    buy = (st >= STREAK_ON and big and f > 0) or (pp is not None and pp >= POS_HI)
    sell = (st <= -STREAK_ON and big and f < 0) or (pp is not None and pp <= POS_LO)
    if buy and sell:
        return "buy" if f > 0 else "sell"
    return "buy" if buy else ("sell" if sell else None)


def position_from(dates, flows):
    out, acc = [], None
    for d, f in zip(dates, flows):
        if acc is None and d >= ANCHOR:
            acc = 0.0
        if acc is None:
            out.append(None)
            continue
        if f is not None:
            acc += f
        out.append(acc)
    return out


def density(dates, flows, last_n=WIN):
    pos = position_from(dates, flows)
    sides = [side_of(flows[: i + 1], pos[: i + 1]) for i in range(len(flows))]
    s = sides[-last_n:]
    shaded = sum(1 for x in s if x)
    runs, cur = [], 0
    for x in s:
        if x:
            cur += 1
        else:
            if cur:
                runs.append(cur)
            cur = 0
    if cur:
        runs.append(cur)
    return shaded / len(s) * 100, len(runs), (statistics.median(runs) if runs else 0)


def main() -> int:
    if not DUMP.exists():
        print(f"덤프 없음: {DUMP} — python scripts/dump_flow_futures.py --write")
        return 2
    fut = json.loads(DUMP.read_text(encoding="utf-8"))
    pcts, wins = [], []
    print("futures (1Y 창 안 · 음영 % · 창 수 · 중위 길이)")
    for prod in fut["products"]:
        for g in fut["groups"]:
            v = fut["series"][prod].get(g)
            if not v:
                continue
            pct, nwin, med = density(fut["dates"], v)
            pcts.append(pct)
            wins.append(nwin)
            print(f"  {g} {prod}: {pct:.0f}% · {nwin} windows · median {med:.0f}d")
    med_pct = statistics.median(pcts)
    print(f"중위 음영 {med_pct:.0f}% · 중위 창 수 {statistics.median(wins):.0f} · 문턱 {MEDIAN_MAX:.0f}%")
    if med_pct > MEDIAN_MAX:
        print("⛔ 음영이 너무 잦다 — lib/signal.ts 의 문턱을 보라")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
