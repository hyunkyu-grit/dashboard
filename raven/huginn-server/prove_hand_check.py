# -*- coding: utf-8 -*-
"""V6 — 라이브 답 하나를 **손으로 검산한다.** 그 답이 쓴 SQL 을 그대로 다시 돌린다.

[D7] 모델은 수를 만들지 않는다. 그 규율을 코드가 지킨다지만, **코드도 내가 짰다** ⇒
한 번은 사람 쪽에서 세어 봐야 한다. 검사기를 믿는 것과 **답이 맞는 것**은 다른 사실이다.

과녁: 2026-11-24 의 커브 질문
  「IRS 커브에서 3년과 10년 기울기가 최근 어떻게 달라졌나」
그 답이 부른 도구는 `curve_level`(3Y·10Y)과 `sql_read` 였고, SQL 이 사건에 그대로 실렸다.

돌리기:  .venv/Scripts/python.exe prove_hand_check.py
"""
from __future__ import annotations

import sys

from huginn.db import READER

#   답의 `sql_read` 가 보낸 SQL **그대로**(사건 `tool.start` 의 `target` 에서 옮겨 적었다).
SQL = ('SELECT irs_date, irs_3y, irs_10y, ROUND(irs_10y - irs_3y, 4) AS spread_10y_3y '
       'FROM sim_portfolio.mkt_irs_close ORDER BY irs_date DESC LIMIT 10')

#   답이 적은 수 — (글, 값, 무엇인가)
CLAIMS = [
    ('11/23 3년물', 3.5925, 'irs_3y'),
    ('11/23 10년물', 3.620, 'irs_10y'),
    ('11/23 스프레드 bp', 2.75, 'spread_bp'),
    ('11/20 스프레드 bp', 4.25, 'spread_bp_prev'),
    ('10영업일 최고 bp', 8.75, 'max_bp'),
    ('10영업일 최저 bp', 5.75, 'min_bp'),
]


def main() -> int:
    res = READER.query(SQL)
    rows = [dict(zip(res.columns, r)) for r in res.rows]
    print('V6 — 답의 수를 손으로 검산 (모델 호출 0 · 비용 0)')
    print(f'    다시 돌린 SQL 이 돌려준 줄 {len(rows)}개')
    print()
    print('  날짜          3Y        10Y      10Y-3Y(bp)')
    bps = {}
    for r in rows:
        d = str(r['irs_date'])
        bp = None if r['spread_10y_3y'] is None else float(r['spread_10y_3y']) * 100
        bps[d] = bp
        print(f'  {d}  {r["irs_3y"]:>8}  {r["irs_10y"]:>8}  '
              f'{"-" if bp is None else f"{bp:>8.2f}"}')
    print()

    dates = sorted(bps)
    latest, prev = dates[-1], dates[-2]
    vals = [v for v in bps.values() if v is not None]
    actual = {
        'irs_3y': float(rows[0]['irs_3y']),
        'irs_10y': float(rows[0]['irs_10y']),
        'spread_bp': bps[latest],
        'spread_bp_prev': bps[prev],
        'max_bp': max(vals),
        'min_bp': min(vals),
    }

    bad = 0
    for label, said, key in CLAIMS:
        got = actual[key]
        ok = got is not None and abs(got - said) < 0.01
        if not ok:
            bad += 1
        print(f'  {"맞다  " if ok else "틀리다 ⛔"} {label:16} 답 {said:>8} · 자료 '
              f'{"없음" if got is None else f"{got:.4g}"}')

    print()
    if bad == 0:
        print('✅ V6 통과 — 답의 수가 전부 자료와 같다.')
        return 0
    print(f'⛔ V6 — 어긋난 주장 {bad}개.')
    print('    ★ 이것은 **수를 지어낸 것이 아니다.** 자료에 있는 수들로 셈을 했고 그')
    print('      셈이 틀렸다 — D6 의 검사는 「그 수가 도구 결과에 있나」를 보므로')
    print('      **원리상 이 종류를 못 잡는다.** 사람이 세어야 보이는 자리다.')
    return 1


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
