# -*- coding: utf-8 -*-
"""V2 — **심은 수가 잡히나.**

★★★ 「검사가 초록이다」는 아무것도 증명하지 않는다. 이 리포에서 가드 클래스가 엿새 동안
  없었는데 **한 번도 안 울려서** 아무도 몰랐다. 그래서 세는 것은 「통과했나」가 아니라
  **「심은 결함에 빨개지나」**다.

[D6] 모델은 수를 만들지 않는다. 답의 모든 figure 는 **그 턴의** 도구 결과에서 와야 한다.
여기서는 도구 결과에 **없는 수**를 넣은 답 셋을 만들어 `validate.check_numbers` 가
셋 다 잡는지 본다. 모델을 부르지 않는다 — **돈이 안 든다.**

돌리기:  .venv/Scripts/python.exe prove_no_invented_numbers.py
"""
from __future__ import annotations

import sys

from huginn.validate import check_numbers

#   도구가 **실제로** 돌려주는 꼴. 수는 셋뿐이다: 3.215 · 2.980 · 23.5
RESULTS = [
    {'toolCallId': 'tc_1', 'name': 'curve_level',
     'result': {'ok': True,
                'data': [{'tenor': '3Y', 'level': 3.215, 'chg_bp': 23.5},
                         {'tenor': '10Y', 'level': 2.980, 'chg_bp': None}],
                'source': {'table': 'sim_portfolio.mkt_irs_close',
                           'asof': '2026-11-21', 'rows': 2, 'latencyMs': 41},
                'absent': []}},
]

CASES = [
    #   (이름, 답, 그 답이 숨긴 수)
    ('① 통째로 지어낸 수준',
     'IRS 3Y 는 3.215%, 10Y 는 **3.410%** 다. 커브는 평탄해졌다.',
     '3.410'),
    ('② 있는 수를 살짝 틀어 적음 (제일 안 보이는 결함)',
     '3Y 가 3.215% 이고 하루 변화는 **24.1bp** 다.',
     '24.1'),
    ('③ 도구가 null 을 준 자리에 0 을 적음',
     '3Y 는 3.215%, 10Y 변화는 **0**bp 로 움직이지 않았다.',
     '0'),
]

#   잡혀서는 **안 되는** 답 — 가드가 참인 것까지 빨개지면 사람이 가드를 끈다.
CLEAN = ('④ 도구 결과 그대로만 적은 답 (잡히면 안 된다)',
         '2026-11-21 기준 IRS 3Y 는 3.215%, 10Y 는 2.980% 다. 3Y 는 23.5bp 올랐고 '
         '10Y 의 변화는 자료에 없다(null — 비어 있다).')
#   ⚠ 본문에 「0 이 아니다」처럼 **0 을 말로** 담으면 그 0 도 수로 세어져 헛걸린다.
#     알려진 사각이고 `validate.check_numbers` 머리에 까닭이 적혀 있다 — 「null 자리에
#     0 을 적는 것」이 D6 이 잡아야 하는 거짓말이라 0 을 검사에서 빼지 않았다.


def main() -> int:
    print('V2 — 지어낸 수가 잡히나 (모델 호출 0 · 비용 0)')
    print('    도구 결과가 들고 있는 수:  3.215 · 2.980 · 23.5')
    print()
    bad = 0
    for name, answer, planted in CASES:
        unmatched, matched = check_numbers(answer, RESULTS)
        hit = planted in unmatched
        print(f'  {"잡았다  " if hit else "놓쳤다 ⛔"} {name}')
        print(f'      심은 수 {planted!r} · 못 받친 것 {unmatched} · 받친 것 {len(matched)}개')
        if not hit:
            bad += 1
    name, answer = CLEAN
    unmatched, matched = check_numbers(answer, RESULTS)
    ok = not unmatched
    print(f'  {"조용하다" if ok else "헛울림 ⛔"} {name}')
    print(f'      못 받친 것 {unmatched} · 받친 것 {len(matched)}개')
    if not ok:
        bad += 1

    print()
    print(f'판정: 심은 셋 중 {3 - sum(1 for n, a, p in CASES if p not in check_numbers(a, RESULTS)[0])}/3 잡음'
          f' · 헛울림 {0 if ok else 1}건')
    if bad:
        print('⛔ V2 실패 — 가드가 제 일을 안 한다.')
        return 1
    print('✅ V2 통과 — 셋 다 잡고 참인 답엔 조용하다.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
