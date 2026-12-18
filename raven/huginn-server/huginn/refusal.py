# -*- coding: utf-8 -*-
"""**사정 칸의 이름은 여기 한 곳에만 있다.** [OWNER 2026-12-03 · INPUT-FIX 1a 뒤따름]

사정 칸(condition field)이란 도구가 결과의 **꼭대기**에 올리는 기계용 칸이다 —
「그 날은 거래가 없었다」·「구간 밖이다」·「구간을 이유로 거절했다」·「0 채움 열이라
집계를 거절했다」. 글(`absent[].reason`)과 **따로** 두는 까닭은 `fail()` 독스트링의
[L3] 그 교훈이다: 실측 `refuse-before-range` 는 도구가 거절했는데 모델이 다른 표에서
수를 가져왔고, **꼭대기 칸이 없어 검사가 아무것도 못 봤다.** 글만으로는 기계가 못 읽는다.

## 왜 이 파일이 생겼나 — 같은 짝이 **네 곳**에 손으로 적혀 있었다

실측 2026-12-03, `zeroFillRefused` 를 더한 다음날 전수조사:

    huginn/validate.py:665   ('nonTradingDay','outOfRange','rangeRefused','zeroFillRefused')
    huginn/evidence.py:135   ('nonTradingDay','outOfRange','rangeRefused')      ← 빠졌다
    huginn/graph.py:189      ('nonTradingDay','outOfRange','rangeRefused')      ← 빠졌다
    huginn/prompts/_common.md:62  글로 둘만 적었다(`nonTradingDay`·`outOfRange`)

★★★ **그래서 새 사정 칸 하나가 검사 한 곳에만 보였다.** 그 결과가 둘이다:
  · `evidence.py` 가 안 들고 가므로 **재생 관문이 그 거절을 오프라인으로 못 돈다** —
    그 파일의 주석이 바로 그 값을 치렀다고 적어 뒀다(「4.7 의 놓친 넷 가운데 셋이
    그 까닭으로 관문 밖에 있었다 · 관문은 울리지 않았고 채점자만 울렸다」).
  · `graph.py` 가 안 들고 가므로 **화면이 배지를 못 그린다**(그 파일: 「이 사건에 없는
    칸은 화면에도 없다」).

⇒ 목록을 **한 곳**으로 모았다. 이 리포의 규율 그대로다 — 「두 자리에 목록이 있으면 한
자리는 반드시 낡는다」(`qualified_tables` 가 `db.py` 에 사는 까닭 ·
`tools.CREDIT_RATE_COLS` 가 `aggs.GOVT_TENORS` 에서 이름을 짓는 까닭).

## 왜 **제 파일**인가 — `tools.py` 에 두지 않은 까닭

`validate.py`·`evidence.py` 는 `config`·`ledger` 만 들여온다(검사·기록 층). 목록을
`tools.py`(도구 층)에 두면 **검사가 제가 검사하는 것을 들여오게** 되고, 그 방향은
되돌리기 어렵다. 이 파일은 패키지 안의 어느 것도 들여오지 않으므로 **네 곳이 다
들여와도 고리가 안 생긴다.**

## 늘릴 때

새 사정 칸을 만들면 **여기에 한 줄**만 더한다. 그러면 검사·증거·화면이 같이 본다.
`tests/test_credit_zero_guard.py` 의 구조 시험 둘이 그것을 못으로 박는다 —
`fail()` 이 낼 수 있는 칸이 이 목록에 있나 · 이 목록의 칸을 소비자가 다 읽나.
⚠ 모델에게 가는 글(`prompts/_common.md`)은 **글이라 자동으로 안 따라온다** — 거기에
  이름을 적을지는 프롬프트 결정이고, 적을 때는 그 파일도 같이 고친다.
"""
from __future__ import annotations

#: 도구 결과의 **꼭대기 사정 칸** 전부. 생산자(`tools.fail`)와 소비자
#: (`validate.unstated_condition` · `evidence.tool_row` · `graph._COND_KEYS`)가
#: **이 하나**를 들여온다.
#:
#: ⚠ 차례가 뜻을 갖지 않는다 — 소비자는 전부 `if res.get(k)` 로 훑는다.
#: ⚠ `seriesRange`·`holidayTableEndsAt`·`previousBusinessDay`·`asofRequested` 는
#:   **여기 없다.** 그것들은 「사정」이 아니라 **곁자료**다(구간이 어디까지인가 ·
#:   휴장표가 어디까지 닿나). 사정은 「첫 문장이 물러나야 하는가」를 가르는 칸이고,
#:   곁자료를 섞으면 `unstated_condition` 이 멀쩡한 답을 붉힌다.
REFUSAL_KEYS: tuple[str, ...] = (
    'nonTradingDay',
    'outOfRange',
    'rangeRefused',
    'zeroFillRefused',
)
