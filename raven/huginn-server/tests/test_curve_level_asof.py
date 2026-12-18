# -*- coding: utf-8 -*-
"""**과거 `asof` 를 물으면 그 날을 받는다**는 못. [OWNER 2026-12-03 결정 ④ b]

    .venv\\Scripts\\python -m pytest tests/test_curve_level_asof.py -q

★★★ **왜 생겼나.** `evals/golden/pass4_run.json:105` 에 모델의 발언이 그대로 남아 있다:

    「`curve_level` 도구는 asof 인자를 줘도 계속 2026-11-23 자료를 돌려줘서,
      날짜를 지정해 `credit_matrix` 를 직접 조회해 얻었습니다」

즉 **날 SQL 우회는 모델의 불복이 아니라 가드의 고장에 대한 대응**이었다. 그래서 수리
순서가 뒤집힌다 — `sql_read` 를 조이기 전에 **이 자리를 고쳐야** 한다. 안 고치고 조이면
모델이 답을 낼 길이 아예 없어진다(오너가 결정 ④에서 b 를 c 앞에 둔 까닭).

⚠ **이 파일은 「고쳤다」를 적는 자리가 아니라 「되살아나면 울리는」 자리다.** 실측
  2026-12-03: `tools.day_guard`(`tools.py:366`)와 `[5.6 S3]` 의 **옮기기**가 이미 들어
  있어 이 못이 **처음부터 초록**이었다 — 그 고장은 뒤 판에서 이미 닫혔고, 닫힌 것을
  **셈으로** 증명한 적이 없었다. 이 파일이 그 증명이고, 되돌아가면 여기가 빨개진다.
  (「이미 고쳐져 있었다」를 적는 것이 「내가 고쳤다」보다 정직하다.)

DB 를 읽는다(읽기 전용). DB 가 없으면 **건너뛰지 않고 그 사실을 말한다** — 「못 쟀다」와
「통과했다」를 섞지 않는 것이 이 리포의 상시 법이다.
"""

from __future__ import annotations

import datetime as dt

import pytest

from huginn import tools

CURVES = ('KTB', 'MSB')


def _level(curve: str, asof: str) -> dict:
    out = tools.curve_level(curve=curve, asof=asof)
    if not out.get('ok') and 'env' in str(out.get('error', '')).lower():
        pytest.fail(f'DB 를 못 읽었다 — 못 쟀다(통과가 아니다): {out.get("error")}')
    return out


def _past_dates(n: int = 2) -> list[str]:
    """표에 **실제로 있는** 과거 날짜 `n` 개. 최신에서 열 칸쯤 떨어진 데서 고른다.

    ★★★ **날짜를 손으로 박지 않는다.** 박으면 자료가 전진하는 날 이 못이 빨개지고,
      다음 사람은 그것을 결함으로 읽는다 — 2026-12-03 에 옆 세션이 `COUNT(*) == 1697`
      핀으로 정확히 그 일을 겪었다(MSB 가 1,698행으로 자랐다). 「오늘 값」이 아니라
      **「표가 들고 있는 것」**을 묻는다.
    """
    #   `query()` 는 `Result`(columns + rows: list[tuple]) 를 준다 — dict 로 푸는 것은
    #   이 모듈의 관용구인 `tools._rows` 다(첫 판에 그냥 순회해서 TypeError 를 봤다).
    res = tools.READER.query(
        'SELECT DISTINCT CAST(bas_dt AS CHAR) d FROM sim_portfolio.credit_matrix '
        'ORDER BY bas_dt DESC LIMIT 40', {}, cap=40)
    days = [r['d'] for r in tools._rows(res)]
    if len(days) < 12 + n:
        pytest.fail(f'표에 날짜가 모자라다({len(days)}) — 못 쟀다')
    #   최신 열 칸은 비낀다 — 「오늘/어제」와 섞이면 이 못이 약해진다.
    return days[10:10 + n]


@pytest.mark.parametrize('curve', CURVES)
def test_a_past_asof_comes_back_as_that_date(curve: str) -> None:
    """★ 오너가 요구한 그 못 — **물은 날이 돌아온다.**"""
    past = _past_dates(1)[0]
    out = _level(curve, past)
    assert out.get('ok'), f'{curve}: 질의가 실패했다 — {out.get("error")}'
    got = out['source']['asof']
    assert got == past, (
        f'{curve}: {past} 를 물었는데 {got} 를 받았다. '
        f'이것이 pass4 의 우회를 낳은 그 고장이다')


@pytest.mark.parametrize('curve', CURVES)
def test_a_past_asof_is_not_silently_replaced_by_today(curve: str) -> None:
    """오늘 것을 돌려주는 것이 **가장 고약한 실패 모양**이다 — 수가 그럴듯해 보인다."""
    past = _past_dates(1)[0]
    out = _level(curve, past)
    today = dt.date.today().isoformat()
    assert out['source']['asof'] != today, (
        f'{curve}: 과거({past})를 물었는데 **오늘**({today})을 받았다')


def test_two_different_past_dates_give_two_different_answers() -> None:
    """한 날만 보면 「우연히 맞음」과 구별이 안 된다 — **두 날이 갈려야** 한다.

    ⚠ 수준이 같을 수는 있다(금리가 안 움직인 날). 그래서 **`source.asof`** 를 센다.
    """
    d1, d2 = _past_dates(2)
    assert d1 != d2, '표에서 고른 두 날이 같다 — 고르는 자가 고장'
    a, b = _level('KTB', d1), _level('KTB', d2)
    assert a['source']['asof'] == d1, f'{d1} → {a["source"]["asof"]}'
    assert b['source']['asof'] == d2, f'{d2} → {b["source"]["asof"]}'


def test_a_non_trading_day_moves_and_says_so() -> None:
    """비거래일은 **옮기는 것이 옳다** — 다만 **옮겼다고 적어야** 한다.

    `day_guard`(`tools.py:366`) 의 계약이고, 이 못이 없으면 다음 사람이 위 셋을
    초록으로 만들려고 **옮기기 자체를 지울** 수 있다. 옮기기는 결함이 아니다.

    일요일을 **셈으로** 고른다(날짜를 박으면 또 낡는다).
    """
    base = dt.date.fromisoformat(_past_dates(1)[0])
    sunday = base - dt.timedelta(days=(base.weekday() + 1) % 7 or 7)
    assert sunday.weekday() == 6, sunday
    out = _level('KTB', sunday.isoformat())
    assert out.get('ok'), out.get('error')
    assert out['source']['asof'] != sunday.isoformat(), '비거래일로 찍힌 줄을 그대로 줬다'
    assert out.get('nonTradingDay'), '옮겼는데 **옮겼다고 적지 않았다**'
