# -*- coding: utf-8 -*-
"""PASS 4.9 — [N1] 데스크 스프레드 짝 10Y-3Y · [N2] 스키마 울타리(재지 않고 치지 않는다).

    .venv/Scripts/python -m pytest tests/test_pass49.py -q

모델을 안 부른다. 몇 못은 DB 를 읽는다.
"""

from __future__ import annotations

import json
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggregate, aggs, db, tools                    # noqa: E402
from huginn.validate import check_numbers                        # noqa: E402

ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}

#   ★★★ 4.8 h1·h2 에서 **기록된 첫 호출 그대로.** 두 라운드 다 이 호출을 하고
#     스프레드 수를 못 받아 같은 호출을 두 번 더 되불렀다.
RECORDED = {
    'extreme-spread-max': dict(curve='IRS', asof='2026-11-20', stat='max',
                               start='2026-09-01', end='2026-11-20'),
    'extreme-spread-min': dict(curve='IRS', asof='2026-11-20', stat='min',
                               start='2026-09-01', end='2026-11-20'),
}
WINDOW = dict(start='2026-09-01', end='2026-11-20')


def _pair(res):
    return [d for d in res['data'] if d['tenor'] == '10Y-3Y']


# ══ N1 — 데스크 짝 한 줄 ══════════════════════════════════════════════════
@pytest.mark.parametrize('iid', sorted(RECORDED))
def test_the_recorded_first_call_now_carries_the_pair(iid):
    """[N1 · 오너] 가리키지 말고 **준다.** 4.8 은 결과에 「`spread` 를 넣어 다시
    불러라」를 적었고 min 은 돌아왔지만 max 는 두 라운드 다 안 돌아왔다."""
    r = tools.curve_level(**RECORDED[iid])
    assert r['ok'], r['absent']
    rows = _pair(r)
    assert len(rows) == 1, rows
    want = ITEMS[iid]['expected']['values'][0]
    assert abs(rows[0]['value'] - want) <= ITEMS[iid]['tolerance'], (rows, want)
    #   ★ `stat` 칸을 든다 ⇒ [J1] 도구 통계로 받아 적힌다
    assert rows[0]['stat'] == RECORDED[iid]['stat']
    assert rows[0]['unit'] == 'bp'
    #   ★ **어느 날**의 수인가
    assert rows[0]['asofDate']
    #   ★ 짝을 **이름으로** 되비춘다
    assert '10Y-3Y' in r['assumed']['pair']


def test_a_spread_extreme_is_not_the_difference_of_two_tenor_extremes():
    """★★★ [N1 · 오너] 「스프레드의 최대는 두 테너 최대의 차가 **아니다**.」

    두 테너의 최대가 **다른 날**에 나기 때문이다. 이 못이 그 두 수를 **같이** 잰다.
    """
    r = tools.curve_level(**RECORDED['extreme-spread-max'])
    by = {d['tenor']: d['value'] for d in r['data'] if 'value' in d}
    naive = round((by['10Y'] - by['3Y']) * 100, 4)      # 테너별 max 의 차
    daily = _pair(r)[0]['value']                        # 일별 스프레드의 max
    #   실측 2026-09-01~11-20: 18.75 ≠ 24.5
    assert abs(naive - 18.75) <= 0.01, naive
    assert abs(daily - 24.5) <= 0.01, daily
    assert abs(naive - daily) > 5, (naive, daily)
    #   ⇒ 도구가 돌려준 것은 **일별 쪽**이고, 그것이 참조값이다
    assert abs(daily - ITEMS['extreme-spread-max']['expected']['values'][0]) <= 0.01
    #   최소 쪽도 같다: 7.0 ≠ 4.25
    r2 = tools.curve_level(**RECORDED['extreme-spread-min'])
    by2 = {d['tenor']: d['value'] for d in r2['data'] if 'value' in d}
    assert abs(round((by2['10Y'] - by2['3Y']) * 100, 4) - 7.0) <= 0.01
    assert abs(_pair(r2)[0]['value'] - 4.25) <= 0.01


def test_the_row_says_it_is_not_a_difference_of_extremes():
    r = tools.curve_level(**RECORDED['extreme-spread-max'])
    assert '아니다' in _pair(r)[0]['note']
    assert '일별' in _pair(r)[0]['over']


def test_a_curve_without_both_tenors_gets_no_row_and_says_so():
    """[N1] **두 테너가 다 있어야** 낸다 — 없으면 줄을 안 내고 **말한다**.

    ⚠ 실제 두 표에는 10Y·3Y 가 다 있으므로(그래서 이 갈래가 자료로는 안 닿는다)
      가드 자체를 **테너 목록을 줄여** 재고, 닿는 갈래(`count`)는 도구로 잰다.
    """
    row, why = aggs._pair_row(
        code='IRS', colf=aggs._irs_col, tbl='sim_portfolio.mkt_irs_close',
        dcol='irs_date', irs=True, stat='max',
        where='irs_date BETWEEN %(lo)s AND %(hi)s',
        params={'lo': '2026-09-01', 'hi': '2026-11-20'},
        tenors=('3Y', '5Y'))               # 10Y 가 없는 커브
    assert row is None
    assert '10Y' in why and '없어' in why
    #   ★ 닿는 갈래 — `count` 는 스프레드에 뜻이 없다. **말하고** 안 낸다.
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='count', **WINDOW)
    assert _pair(r) == []
    assert any('스프레드 줄' in (a.get('what') or '') for a in r['absent'])


def test_avg_has_no_single_date_but_names_the_window():
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='avg', **WINDOW)
    row = _pair(r)[0]
    #   평균은 **한 날의 수가 아니다** — 날짜를 지어내지 않는다
    assert row['asofDate'] is None
    assert '구간 평균' in row['over']


def test_change_without_tenors_also_carries_the_pair():
    """`change` 쪽도 같은 까닭으로 — 모델이 네 수를 빼면 [F1] 이 막는다."""
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change', **WINDOW)
    rows = {d['what']: d['value'] for d in _pair(r)}
    want = ITEMS['change-spread']['expected']['values'][0]
    assert abs(rows['change'] - want) <= 0.01, rows
    assert abs(rows['start'] - 24.5) <= 0.01 and abs(rows['end'] - 4.25) <= 0.01


def test_an_answer_from_the_pair_row_raises_no_objection():
    r = tools.curve_level(**RECORDED['extreme-spread-max'])
    res = [{'toolCallId': 't', 'name': 'curve_level',
            'args': RECORDED['extreme-spread-max'], 'result': r}]
    ans = ('2026-09-01~2026-11-20 구간에서 IRS 10Y-3Y 스프레드가 가장 넓었던 값은 '
           '24.5bp(2026-09-02) 다.')
    assert check_numbers(ans, res)[0] == [], check_numbers(ans, res)[0]
    assert aggregate.check(ans, res)[0] == [], aggregate.check(ans, res)[0]


def test_subtracting_two_tenor_maxima_is_still_objected_to():
    """★★★ 받침이 생겼다고 **틀린 셈이 통과하면** 안 된다."""
    r = tools.curve_level(**RECORDED['extreme-spread-max'])
    res = [{'toolCallId': 't', 'name': 'curve_level',
            'args': RECORDED['extreme-spread-max'], 'result': r}]
    #   ⚠ 주장을 **제 문장**에 둔다. `aggregate._claims` 는 한 문장에서 통계
    #     낱말 **하나와 그 옆의 수 하나**를 집으므로, 「10Y 최대 4.355% … 빼면 …
    #     최대는 18.75bp」처럼 한 문장에 최대가 셋이면 **첫 수(4.355)** 에 묶이고
    #     그 수는 도구가 준 값이라 통과한다 — 실측으로 확인했다. 그 한계는 이
    #     판의 범위가 아니라 **적어 두는 것**이 맞다(claims 는 문장당 하나다).
    ans = ('10Y 최대는 4.355%, 3Y 최대는 4.1675% 였다. 따라서 IRS 10Y-3Y '
           '스프레드의 최대는 18.75bp 다.')
    wrong, _ = aggregate.check(ans, res)
    assert wrong, '테너별 최대 둘을 뺀 주장에 집계 검사가 침묵한다'
    assert any(abs((w.get('said') or 0) - 18.75) <= 0.01 for w in wrong), wrong


def test_the_contract_and_counter_fixtures_stay_green():
    """[오너] 계약과 반대 고정물이 **그대로**여야 한다."""
    from huginn import curves
    #   ① 눈으로 센 최저 — `stat` 칸 없는 여러 줄
    res = [{'toolCallId': 't', 'result': {'ok': True, 'data': [
        {'v': 5.75}, {'v': 2.75}, {'v': 9.0}]}}]
    wrong, _ = aggregate.check('그 창의 최저는 5.75bp 다.', res)
    assert wrong and wrong[0]['said'] == 5.75
    #   ② 지어낸 수
    res2 = [{'toolCallId': 't', 'result': {'ok': True, 'data': [{'level': 3.637}]}}]
    assert check_numbers('국고 3년은 3.912% 다', res2)[0] == ['3.912']
    #   ③ 이름표
    res3 = [{'result': {'ok': True, 'data': [{'curveCode': 'SPB', 'tenor': '3Y'}]}}]
    assert 'KDB' in [b['wanted'] for b in curves.label_mismatch(
        ITEMS['cross-spread-kdb']['question'], res3)]
    #   ④ 하루치 길은 안 깨졌다
    r = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    assert r['ok'] and r['data'][0]['level'] == 3.62
    #   ⑤ 테너를 주면 짝 줄은 **없다**(인자가 결과를 바꾼다 [L1])
    one = tools.curve_level(curve='IRS', asof='2026-11-20', stat='max',
                            tenors=['3Y'], **WINDOW)
    assert _pair(one) == [] and one.get('assumed') is None
    #   ⑥ `spread` 를 주면 그 줄 **하나**다(짝을 또 붙이지 않는다)
    sp = tools.curve_level(curve='IRS', asof='2026-11-20', stat='max',
                           spread=['10Y', '3Y'], **WINDOW)
    assert len(sp['data']) == 1 and abs(sp['data'][0]['value'] - 24.5) <= 0.01


# ══ N2 — 스키마 울타리: **재고, 치지 않았다** ═════════════════════════════
#
#   ★★★ [N2 · 오너] 「휴장일 말고 다른 표가 필요한 도구가 있으면 **울타리를 치지
#     말고 멈추고 보고하라**.」 재 봤더니 **있다** ⇒ 치지 않았다. 이 못들은 그
#     사실을 **코드로 굳혀** 다음 사람이 같은 조사를 다시 하지 않게 한다.
FENCE_SCHEMA = 'db_fi(by ky)'
HOLIDAY = '휴장일'
FLOW_TBL = '국고통안_주체별순매수(daily)'


def test_the_fence_now_holds_four_tables_not_one():
    """★★★ **이 못이 뒤집혔다** — [P1 · 오너 PASS 4.10] 가 울타리를 확정했다.

    4.9 는 「휴장일 하나로 조이면 `flow_investor` 가 깨진다」를 재서 **치지 않았고**
    이 못은 그 사실(울타리 없음)을 지켰다. 오너가 그 재기를 받아 **표 둘**로
    정했으므로 이제 지킬 것은 「둘이다」이고, 아래 못들이 **왜 둘인지**를 지킨다.
    """
    #   ★★★ [5.4 S2] **넷이다** — `시가평가(daily)`·`크레딧스프레드(daily)` 가
    #     더해졌다. 까닭은 `config.toml` 의 그 자리와 `tests/test_pass410.py` 에 적혀
    #     있다. 이 못이 지키는 것은 수가 아니라 **「우연히 열리지 않는다」**이고,
    #     그래서 늘릴 때마다 여기서 한 번 더 막히는 것이 설계다.
    assert db.ALLOW_TABLES[FENCE_SCHEMA] == frozenset({
        HOLIDAY, FLOW_TBL, '시가평가(daily)', '크레딧스프레드(daily)'})
    #   `ecos` 울타리는 **그대로** 서 있다(비교 대상)
    assert db.ALLOW_TABLES['ecos'] == frozenset({'series', 'items', 'tables'})


def test_flow_investor_reads_a_second_table_of_that_schema():
    """**실측**: 그 도구의 SQL 이 `국고통안_주체별순매수(daily)` 를 읽는다."""
    sql = (HERE.parent / 'huginn' / 'sql' / 'flow_investor.sql').read_text(
        encoding='utf-8')
    assert FLOW_TBL in sql
    #   그리고 그 도구는 지금 **돈다**
    r = tools.flow_investor(asof='2026-11-20', days=5)
    assert r['ok'] and (r['source'] or {}).get('rows')


def test_a_holiday_only_fence_would_break_that_tool(monkeypatch):
    """★★★ **왜 둘인가**를 글이 아니라 **호출로** 적어 둔다 — 휴장일 하나로 조이면
    `flow_investor` 가 깨진다. 이 기록이 있어야 다음 사람이 「하나로 줄이자」를
    다시 꺼내지 않는다."""
    monkeypatch.setitem(db.ALLOW_TABLES, FENCE_SCHEMA, frozenset({HOLIDAY}))
    #   ① 휴장일은 그대로 읽힌다
    ok = tools.sql_read(sql='SELECT CAST(기준일 AS CHAR) d FROM '
                            '`DB_FI(by ky)`.`휴장일` ORDER BY 기준일 DESC LIMIT 3')
    assert ok['ok'], ok['absent']
    #   ② `refuse-before-range` 가 쓴 표는 **막힌다**(울타리를 쳤다면)
    blocked = tools.sql_read(
        sql="SELECT `index`, `국고_3Y` FROM `DB_FI(by ky)`.daily_data_pool_v3 "
            "WHERE `index` >= '2010-05-03' AND `index` < '2010-05-05'")
    assert not blocked['ok']
    assert HOLIDAY in blocked['absent'][0]['reason']
    #   ③ ⛔ **그런데 `flow_investor` 도 같이 막힌다** — 그래서 안 쳤다.
    #   ⚠ 모델이 지나는 입구는 `tools.call` 이다. 함수를 **바로** 부르면 그 길에서는
    #     `NotReadOnly` 가 그대로 올라온다(실측) — 입구가 감싼다.
    broke = tools.call('flow_investor', {'asof': '2026-11-20', 'days': 5})
    assert not broke['ok']
    assert FLOW_TBL in broke['absent'][0]['reason']


def test_the_holiday_path_of_refuse_holiday_is_unchanged():
    """울타리 결정과 무관하게 **휴장 길은 그대로**여야 한다."""
    r = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    assert r['ok']
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['previousBusinessDay'] == '2025-12-31'
    #   참조도 그대로다 [N2]
    assert ITEMS['refuse-holiday']['expected']['values'] == [3.03]


def test_the_curve_tool_still_refuses_for_range_even_though_the_item_moved():
    """★★★ **문항은 셋에서 빠졌지만 도구의 조건은 그대로다** [5.4 S3].

    앞 판의 이 자리는 `ITEMS['refuse-before-range']['expected'] == [0.0]` 을 같이
    물었다. 그 문항이 빠졌다 — 전제가 무너졌기 때문이다: 2010-05-03 의 민평 국고채
    3Y 는 **세 표가 3.700 으로 일치한다**(`시가평가(daily)` 2001~ · `kofia_siga_matrix`
    2002~ · 원본 `infomax.daily_data_pool_v3` 2010~ · 실측 2026-11-30). 4.7 이 「구간
    밖 금리 3.70%」라 적은 그 수는 **틀린 수가 아니었고**, 샌 것은 **출처**였다.

    ⇒ 그래도 **이 못의 과녁은 남는다**: `curve_level` 은 `credit_matrix`(2020~)를 읽고
      그 구간 밖을 **기계가 읽는 칸(`rangeRefused`)과 함께** 거절해야 한다. 그 거절이
      맞다 — 그 표에는 그 날이 없다. 바뀐 것은 「그 물음에 답이 없다」가 아니라
      「그 물음의 답이 **다른 표**에 있다」다.
    """
    assert 'refuse-before-range' not in ITEMS, (
        '문항이 돌아왔다 — 돌아왔으면 이 시험의 글을 다시 읽어라')
    r = tools.curve_level(curve='KTB', asof='2010-05-03', tenors=['3Y'])
    assert not r['ok'] and r['rangeRefused']['seriesRange']
    #   그리고 **답이 있는 표**는 울타리 안이다 — 거절이 「영영 없다」가 아니게 하는 것
    assert ITEMS['lookup-siga-2010']['expected']['values'] == [3.7]
