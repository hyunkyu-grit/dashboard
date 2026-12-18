# -*- coding: utf-8 -*-
"""기준일 판정의 **못**.

    python -m pytest tools/tests -q

DB·파일을 안 만진다 — `prev_session`·`gap_bd`·`dig` 가 순수 함수라서 날짜와 dict 만
넣어 판정을 박을 수 있다. 그 가름이 이 시험의 전부다: 재는 쪽(휴장일 질의·파일 읽기)이
고장나도 **판정은 시험돼 있다**.
"""

from __future__ import annotations

import datetime as dt
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent))

import check_asof as A  # noqa: E402

NONE: frozenset[str] = frozenset()


# ── ★★★ 이 파일이 있는 까닭: 2026-11-26 의 실제 모양 ──────────────────────────

def test_thanksgiving_moves_the_us_expectation_but_not_the_korean_one():
    """2026-11-26 은 한국은 평일이고 미국은 추수감사절 휴장이다.

    이 시험이 빨개지는 길은 누가 기대일을 **상수 하나**로 되돌리는 것이다 —
    그러면 미 계열이 열리지 않은 장을 기다리거나, 한국 계열이 하루를 건너뛴다.
    """
    today = dt.date(2026, 11, 26)
    us = A.us_holidays()
    assert '2026-11-26' in us, 'us_holidays.csv 에 추수감사절이 있어야 한다'
    #   둘 다 11-25 로 같아지는 날이다 — 미국은 오늘이 휴장이고 한국은 오늘이 장중이다.
    assert A.prev_session(today, us) == dt.date(2026, 11, 25)
    assert A.prev_session(today, NONE) == dt.date(2026, 11, 25)
    #   하루 뒤(금요일)에는 갈린다: 미국은 11-27 조기폐장이라 장이 섰고 한국도 섰다.
    assert A.prev_session(dt.date(2026, 11, 27), us) == dt.date(2026, 11, 25)


def test_prev_session_skips_the_weekend():
    """월요일에 부르면 금요일. 토요일 아침에 돌아도 금요일을 기대한다."""
    assert A.prev_session(dt.date(2026, 11, 23), NONE) == dt.date(2026, 11, 20)  # 월 → 금
    assert A.prev_session(dt.date(2026, 11, 21), NONE) == dt.date(2026, 11, 20)  # 토 → 금


def test_two_sessions_behind_is_red_and_one_is_not():
    """11-23 짜리 덤프를 11-26 아침에 보면 **2거래일** 뒤처진 것이다 — 그게 빨강이다.

    2026-11-24~26 에 실제로 일어난 모양이고, 허용치가 1 인 까닭은 아침 바퀴가
    돌기 전의 창과 밤에 들어오는 원천을 덮기 위해서다.
    """
    expect = dt.date(2026, 11, 25)
    assert A.gap_bd(dt.date(2026, 11, 23), expect, NONE) == 2
    assert A.gap_bd(dt.date(2026, 11, 24), expect, NONE) == 1
    assert A.gap_bd(dt.date(2026, 11, 25), expect, NONE) == 0
    #   장중 자료는 기대보다 **앞선다** — 음수이고 빨강이 아니다.
    assert A.gap_bd(dt.date(2026, 11, 26), expect, NONE) == -1
    assert 2 > A.TOLERANCE_BD >= 1


def test_gap_counts_trading_days_not_calendar_days():
    """금요일 자료를 월요일 아침에 보면 **0거래일** 뒤처진 것이다(달력으로는 사흘)."""
    assert A.gap_bd(dt.date(2026, 11, 20), dt.date(2026, 11, 20), NONE) == 0
    assert A.gap_bd(dt.date(2026, 11, 19), dt.date(2026, 11, 20), NONE) == 1


# ── 기준일을 어디서 읽나 ──────────────────────────────────────────────────────

def test_asof_prefers_the_declared_path_then_top_level_then_sources():
    d = {'asof': '2026-11-20', 'deep': {'asof': '2026-11-25'},
         'sources': [{'id': 'a', 'max': '2026-11-18'}, {'id': 'b', 'max_date': '2026-11-24'}]}
    assert A.asof_of('x.json', d, 'deep.asof')[0] == '2026-11-25'
    assert A.asof_of('x.json', d, None)[0] == '2026-11-20'
    assert A.asof_of('x.json', {k: v for k, v in d.items() if k != 'asof'}, None)[0] == '2026-11-24'
    assert A.asof_of('x.json', {}, None) == (None, '못 찾았다')


def test_sources_range_is_read_from_its_right_side():
    """`curve_hist` 의 `sources[].range` 는 `2020-01-02~2026-11-23` 꼴이다."""
    d = {'sources': [{'id': 'a', 'range': '2020-01-02~2026-11-23'}]}
    assert A.asof_of('x.json', d, None)[0] == '2026-11-23'


def test_dig_pairs_points_with_the_axis_one_level_up():
    """`macro_bbg.curves` 는 `axis` 와 나라별 `points` 가 **평행 배열**이다.

    축이 `points` 와 같은 dict 에 **없다** — 한 단 위에 있다. 이 시험이 빨개지는 길은
    누가 축을 같은 자리에서 찾도록 되돌리는 것이고, 그러면 미 2Y 짝이 조용히
    「견줄 자리가 둘이 안 된다」로 넘어가 **값 대사가 안 돈다**.
    """
    d = {'curves': {'axis': ['2Y', '10Y'],
                    'levels': [{'id': 'us', 'points': [4.6938, 4.9437]}]}}
    assert A.dig(d, 'curves.levels.us.points#2Y') == 4.6938
    assert A.dig(d, 'curves.levels.us.points#10Y') == 4.9437
    assert A.dig(d, 'curves.levels.us.points#30Y') is None
    assert A.dig(d, 'curves.levels.jp.points#2Y') is None


def test_dig_walks_parallel_arrays_from_the_end():
    """`risk.hedge.3Y` 는 `dates`·`cash` 가 짝인 긴 배열이고 **끝**이 오늘 수다."""
    d = {'hedge': {'3Y': {'dates': ['2026-11-20', '2026-11-23'], 'cash': [3.68, 3.62]}}}
    assert A.last_of(A.dig(d, 'hedge.3Y.dates')) == '2026-11-23'
    assert A.last_of(A.dig(d, 'hedge.3Y.cash')) == 3.62


# ── 면제와 등록 ───────────────────────────────────────────────────────────────

def test_every_exemption_carries_a_reason_in_words():
    """규율 ③ — 면제는 코드가 아니라 **글자**로 적혀 있어야 한다."""
    exempt = {k: v for k, v in A.SPECS.items() if v.get('why')}
    assert len(exempt) >= 8
    for name, spec in exempt.items():
        assert len(spec['why']) >= 10, f'{name} 의 면제 까닭이 너무 짧다'


def test_every_spec_names_a_calendar():
    for name, spec in A.SPECS.items():
        assert spec['market'] in ('KR', 'US'), f'{name} 에 시장이 없다'


def test_the_five_series_are_each_read_from_two_dumps():
    """과제문이 못 박은 다섯. 짝이 하나로 줄면 대사가 **조용히** 안 돈다."""
    assert set(A.PAIRS) == {'국고 3Y', '국고 10Y', '미 2Y', '미 10Y', '달러원'}
    for series, places in A.PAIRS.items():
        assert len(places) >= 2, f'{series} 는 견줄 자리가 둘이 안 된다'
        assert len({p[0] for p in places}) == len(places), f'{series} 가 같은 파일을 두 번 본다'
