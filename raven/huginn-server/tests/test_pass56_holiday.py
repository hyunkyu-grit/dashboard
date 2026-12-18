# -*- coding: utf-8 -*-
"""PASS 5.6 S3 — 휴장 깃발이 **날짜를 받는 도구 전부**에 있나.

    .venv/Scripts/python -m pytest tests/test_pass56_holiday.py -q

★★★ **왜 생겼나.** 5.5 까지 `aggs.day_status` 를 부르는 자리가 **하나**였다
  (`curve_level` 안의 그 한 줄) ⇒ 깃발이 `mkt_irs_close`·`credit_matrix` **둘만**
  지켰다. 날짜를 받는 도구는 **일곱**이고, 2026-01-01(신정)에 줄이 서는 표는 울타리
  안에 **여섯**이다. 그 가운데 `infomax_API.swap_hist` 는 **실제 수를 든 줄**이
  서는데 `prev_close` 가 **0.000000** 이고(=이월이 아니라 빈 칸), 모델은 `sql_read`
  로 그 줄을 **깃발 없이** 읽을 수 있었다.

★ 못의 모양: 자료가 아니라 **규율**을 잰다. 「이 표엔 휴장일 줄이 없으니 괜찮다」는
  오늘의 자료 성질이고 내일 바뀐다 ⇒ 도구마다 **같은 자를 부르는지**를 본다.

⚠ DB 를 읽는다(휴장일 표·직전 영업일). 모델은 안 부른다.
"""

from __future__ import annotations

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from huginn import aggs, tools                                    # noqa: E402
from huginn.db import READER, qualified_tables                    # noqa: E402

HOLIDAY = '2026-01-01'     # 신정 — `DB_FI(by ky).휴장일` 에 있다
PREV_BD = '2025-12-31'     # 그 앞 영업일(수요일)
WEEKEND = '2026-11-29'     # 일요일
BIZ_DAY = '2026-11-27'     # 금요일 — 거래일


# ══ ① 전제 — 그 유령 줄이 **정말로 있다** ═══════════════════════════════════
def test_swap_hist_really_has_holiday_rows_with_prev_close_zero():
    """★★★ 전제를 못 박는다. 이 줄이 사라지면 아래 못들의 **까닭**이 사라진다."""
    r = READER.query(
        'SELECT COUNT(*) n, SUM(CASE WHEN prev_close = 0 THEN 1 ELSE 0 END) z '
        "FROM infomax_API.swap_hist WHERE trade_date = '20260101'", {}, cap=2)
    n, z = int(r.rows[0][0]), int(r.rows[0][1] or 0)
    assert n > 0, '휴장일 줄이 없어졌다 — 그러면 이 가드의 까닭을 다시 적어야 한다'
    assert z > 0, f'{n}행 중 prev_close = 0 이 하나도 없다'


# ══ ② 자 — 옮기는가, 어느 표에서 ═══════════════════════════════════════════
def test_the_guard_moves_the_asked_day_to_the_previous_business_day():
    g = tools.day_guard('infomax_API.swap_hist', HOLIDAY)
    assert g['day']['nonTradingDay']['reason'] == 'holiday'
    assert g['prev'] == PREV_BD and g['moved'] is True
    assert g['asof'] == PREV_BD and g['requested'] == HOLIDAY


def test_the_guard_moves_a_weekend_too():
    g = tools.day_guard('sim_portfolio.mkt_irs_close', WEEKEND)
    assert g['day']['nonTradingDay']['reason'] == 'weekend'
    assert g['moved'] is True and g['asof'] == BIZ_DAY


def test_a_business_day_is_not_touched():
    """★ 가드가 **참인 날**을 건드리면 아무도 안 쓴다."""
    g = tools.day_guard('sim_portfolio.mkt_irs_close', BIZ_DAY)
    assert g['day']['nonTradingDay'] is None
    assert g['moved'] is False and g['asof'] == BIZ_DAY and g['prev'] is None


def test_a_foreign_series_is_flagged_but_never_moved():
    """★★★ 한국이 쉰 날의 **해외 관측은 참된 값**이다 — 이월값으로 바꾸면 안 된다."""
    g = tools.day_guard('bbg_data.timeseries', HOLIDAY)
    ntd = g['day']['nonTradingDay']
    assert ntd['koreanTraded'] is False
    assert '한국 거래값이 아니다' in ntd['what']
    assert g['moved'] is False and g['asof'] == HOLIDAY


def test_the_table_name_is_matched_whatever_its_case():
    """★★★ **조용한 실패를 막는 못.** `sql_read` 로 들어온 이름은 소문자다
    (`db._bare`), 레지스트리는 `infomax_API` 로 적는다 — 글자로 맞추면 깃발이
    아무 말도 없이 안 붙는다(실측 2026-11-30 에 그렇게 떨어졌다)."""
    assert aggs.canon_table('infomax_api.swap_hist') == 'infomax_API.swap_hist'
    assert aggs.date_col_of('INFOMAX_API.SWAP_HIST') == ('trade_date', 'char8')
    assert tools.day_guard('infomax_api.swap_hist', HOLIDAY)['prev'] == PREV_BD


# ══ ③ 도구마다 — **일곱 가운데 날짜를 받는 여섯** ═══════════════════════════
def test_curve_level_irs_answers_with_the_previous_business_day():
    r = tools.curve_level(curve='IRS', asof=HOLIDAY, tenors=['3Y'])
    assert r['ok']
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['previousBusinessDay'] == PREV_BD
    assert r['asofRequested'] == HOLIDAY
    assert r['source']['asof'] == PREV_BD, '휴장일로 찍힌 줄을 돌려줬다'


def test_curve_level_ktb_answers_with_the_previous_business_day():
    r = tools.curve_level(curve='KTB', asof=HOLIDAY, tenors=['3Y'])
    assert r['ok'] and r['asofRequested'] == HOLIDAY
    assert r['source']['asof'] == r['previousBusinessDay']


def test_flow_investor_is_guarded():
    r = tools.flow_investor(asof=HOLIDAY, days=5)
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['asofRequested'] == HOLIDAY and r['previousBusinessDay'] == PREV_BD


def test_flow_futures_is_guarded():
    r = tools.flow_futures(asof=HOLIDAY, days=5)
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['asofRequested'] == HOLIDAY


def test_auction_result_is_guarded():
    r = tools.auction_result(asof=HOLIDAY, days=10)
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['asofRequested'] == HOLIDAY


def test_global_series_is_flagged_with_the_foreign_wording():
    r = tools.global_series(asof=HOLIDAY, days=1)
    assert r['nonTradingDay']['koreanTraded'] is False
    assert 'asofRequested' not in r, '해외 계열을 이월값으로 바꿨다'


def test_a_business_day_carries_no_flag_in_any_tool():
    """★ 넷 다 **조용해야** 한다 — 늘 우는 가드는 꺼진다."""
    for r in (tools.curve_level(curve='IRS', asof=BIZ_DAY, tenors=['3Y']),
              tools.flow_investor(asof=BIZ_DAY, days=5),
              tools.flow_futures(asof=BIZ_DAY, days=5),
              tools.auction_result(asof=BIZ_DAY, days=30)):
        assert r.get('nonTradingDay') is None
        assert 'asofRequested' not in r


# ══ ④ sql_read — 유령 줄이 샜던 길 ═════════════════════════════════════════
def test_sql_read_withholds_the_holiday_row_of_swap_hist():
    """★★★ 과제문: 「휴장일 날짜는 **그 날로 찍힌 줄을 돌려주지 않는다**」.

    솎지 않고 **거절**하는 까닭: `COUNT`·`SUM` 이 섞인 SQL 에서 줄을 조용히 솎으면
    **수가 바뀐다**. 거절은 모델을 오너 규칙의 답(「휴장이다 → 직전 영업일 X」)으로
    보낸다.
    """
    r = tools.sql_read("SELECT jcode, trade_date, rate, prev_close "
                       "FROM infomax_API.swap_hist "
                       "WHERE trade_date = '20260101' LIMIT 5")
    assert r['ok'] is False and not r.get('data')
    why = r['absent'][0]['reason']
    assert '휴장일' in why and PREV_BD in why


def test_sql_read_withholds_an_iso_dated_holiday_row_too():
    r = tools.sql_read('SELECT irs_3y FROM sim_portfolio.mkt_irs_close '
                       f"WHERE irs_date = '{HOLIDAY}'")
    assert r['ok'] is False and '휴장일' in r['absent'][0]['reason']


def test_sql_read_lets_a_range_through_but_says_the_holiday():
    """★ 달을 묻는 물음은 **참된 물음**이다 — 거절하면 가드가 일을 막는다.
    그래도 그 안에 휴장일이 들었다는 것은 말한다(옮겼다고는 **안** 한다)."""
    r = tools.sql_read('SELECT jcode, trade_date, rate FROM infomax_API.swap_hist '
                       "WHERE trade_date BETWEEN '20260101' AND '20260109' LIMIT 5")
    assert r['ok'] is True and r['data']
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['previousBusinessDay'] == PREV_BD
    assert 'asofRequested' not in r
    assert not any('아래 수는' in (a['reason'] or '') for a in r['absent']), \
        'SQL 을 다시 돌리지 않았는데 「아래 수는 직전 영업일의 것」이라 적었다'


def test_sql_read_is_quiet_on_a_business_day():
    r = tools.sql_read('SELECT jcode, rate FROM infomax_API.swap_hist '
                       "WHERE trade_date = '20261127' LIMIT 3")
    assert r['ok'] is True and r.get('nonTradingDay') is None


# ══ ⑤ SQL 글자에서 날짜·표를 읽는 자 ═══════════════════════════════════════
def test_dates_in_sql_tells_a_pinned_day_from_a_range():
    assert tools.dates_in_sql("WHERE d = '2026-01-01'") == [('2026-01-01', True)]
    assert tools.dates_in_sql("WHERE d = '20260101'") == [('2026-01-01', True)]
    assert tools.dates_in_sql("BETWEEN '2026-01-01' AND '2026-01-31'") == [
        ('2026-01-01', False), ('2026-01-31', False)]
    #   ⚠ `<=` 는 「같다」가 아니다 — 범위의 끝이다.
    assert tools.dates_in_sql("WHERE d <= '2026-01-01'") == [('2026-01-01', False)]
    #   날짜가 아닌 여덟 자리는 안 읽는다(바 시각·코드).
    assert tools.dates_in_sql('WHERE bar_time = 154500000') == []
    assert tools.dates_in_sql("WHERE d = '20261332'") == []


def test_qualified_tables_is_the_fence_s_own_finder():
    sql = ('SELECT 1 FROM infomax_API.swap_hist s '
           'JOIN `DB_FI(by ky)`.`휴장일` h ON 1 = 1')
    assert qualified_tables(sql) == ['infomax_api.swap_hist', 'db_fi(by ky).휴장일']
    #   주석 안의 표 이름은 안 센다(울타리와 같은 눈).
    assert qualified_tables('SELECT 1 -- from ecos.series' + chr(10)) == []
