# -*- coding: utf-8 -*-
"""신선도 판정과 원천 레지스트리의 **못**.

    python -m pytest tools/tests -q

DB·파일을 안 만진다 — `assess()` 가 순수 함수라서 날짜만 넣어 판정을 못으로 박는다.
그 가름이 이 시험의 전부다: 재는 쪽이 고장나도 **판정은 시험돼 있다**.
"""

from __future__ import annotations

import datetime as dt
import inspect
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent))

import check_freshness as F  # noqa: E402
import sources as REG  # noqa: E402

TODAY = dt.date(2026, 11, 25)


# ── ★★★ 이 파일이 있는 까닭: mtime 으로 재면 통과하던 자리들 ──────────────────

def test_crs_basis_is_stale_even_though_its_mtime_is_fresh():
    """`crs_irs_basis.parquet` — mtime 2026-11-23, 내용 2026-09-07.

    mtime 을 보면 「어제 들어왔다」이고 내용을 보면 **54영업일 낡았다**.
    이 시험이 빨개지는 유일한 길은 누가 신선도를 파일시각으로 되돌리는 것이다.
    """
    r = F.assess('crs-basis', dt.date(2026, 9, 7), TODAY)
    assert r['level'] == 'stale'
    assert r['age'] > r['expect']
    #   낡음이 **결정**인 자리라 까닭이 붙어 있어야 한다 [D5].
    assert r['accept'] and 'manual' in r['accept']


def test_three_macro_inputs_are_stale():
    """Step 1 의 셋. 내용 최신일은 전부 2026-09 초다."""
    got = {
        'macro-themes': F.assess('macro-themes', dt.date(2026, 9, 7), TODAY),
        'macro-neer': F.assess('macro-neer', dt.date(2026, 9, 7), TODAY),
        'macro-rates': F.assess('macro-rates', dt.date(2026, 9, 3), TODAY),
    }
    for sid, r in got.items():
        assert r['level'] == 'stale', sid
        assert r['age'] >= 53, sid


def test_assess_cannot_see_file_time_at_all():
    """판정 함수의 **서명**에 파일시각 자리가 없다.

    주석으로 「mtime 쓰지 말 것」이라 적는 것은 자가 아니다. 넣을 자리를 없애는 것이 자다.
    """
    params = set(inspect.signature(F.assess).parameters)
    assert params == {'sid', 'content', 'today', 'holidays'}
    #   ★★★ **글자로 훑지 않는다 — 토큰으로 본다.** 이 데스크가 한 세션에 다섯 번 밟은
    #     자리다: 금지를 «설명한 글»이 금지어로 잡히고, 그러면 다음 사람이 초록을 얻으려고
    #     설명을 지운다. `tokenize` 는 주석과 문자열을 떨구므로 **코드만** 남는다.
    import tokenize
    path = HERE.parent.parent / 'check_freshness.py'
    with tokenize.open(path) as fh:
        code = {t.string for t in tokenize.generate_tokens(fh.readline)
                if t.type == tokenize.NAME}
    for banned in ('st_mtime', 'getmtime', 'getctime', 'stat'):
        assert banned not in code, banned


# ── 판정의 경계 ───────────────────────────────────────────────────────────────

def test_live_daily_source_one_business_day_behind_is_current():
    #   2026-11-24(월) 자료를 11-25(화)에 보면 1영업일이고, 기대는 2영업일.
    r = F.assess('siga-daily', dt.date(2026, 11, 24), TODAY)
    assert (r['age'], r['level']) == (1, 'current')


def test_monthly_lag_counts_from_the_end_of_the_period():
    """월간은 **기간의 끝**에서 센다 — 월초로 놓으면 한 달을 공짜로 얻는다."""
    assert F._iso('202609', 'yyyymm') == dt.date(2026, 9, 30)
    assert F._iso('202612', 'yyyymm') == dt.date(2026, 12, 31)
    assert F._iso('202602', 'yyyymm') == dt.date(2026, 2, 28)
    r = F.assess('ecos-103Y002', F._iso('202609', 'yyyymm'), TODAY)
    assert r['age'] == 56 and r['lagKind'] == 'cal'


def test_an_edition_number_counts_from_the_start_of_its_month():
    """★ OECD 에디션 `202611` 은 그 달 «중» 어느 날 나온다 — 며칠인지 원천이 안 준다.

    월말로 세면 그 달 안에는 나이가 **음수**가 되어 「늦었나」를 영영 못 묻는다.
    """
    assert F._iso('202611', 'yyyymm-start') == dt.date(2026, 11, 1)
    r = F.assess('oecd-vintage-archive', F._iso('202611', 'yyyymm-start'), TODAY)
    assert r['age'] == 24 and r['level'] == 'current'
    #   한 회차를 통째로 놓치면 빨개진다(202609 가 최신인 채 11-25 를 맞으면).
    late = F.assess('oecd-vintage-archive', F._iso('202609', 'yyyymm-start'), TODAY)
    assert late['level'] == 'stale' and late['failing'] is True


def test_business_days_skips_weekends_and_holidays():
    #   2026-11-20(금) → 11-25(수): 토·일을 빼고 23·24·25 셋.
    assert F.business_days(dt.date(2026, 11, 20), TODAY) == 3
    assert F.business_days(dt.date(2026, 11, 20), TODAY,
                           frozenset({'2026-11-24'})) == 2


def test_missing_content_is_stale_not_zero():
    r = F.assess('siga-daily', None, TODAY)
    assert r['level'] == 'stale' and r['age'] is None and r['failing'] is True


# ── 레지스트리 자체의 못 ──────────────────────────────────────────────────────

def test_every_item_points_at_a_real_source():
    ids = {s['id'] for s in REG.sources()}
    for it in REG.items():
        if it['sourceId'] is not None:
            assert it['sourceId'] in ids, it


def test_every_source_is_complete_enough_to_measure():
    for s in REG.sources():
        assert s['kind'] in ('sql', 'csv', 'parquet'), s['id']
        #   ★ `event` 가 더해졌다 [5.4 S2] — 입찰·바이백·발행처럼 **일이 있을 때만**
        #     느는 표다. 그 줄에서 `expectLag` 는 「언제까지 들어왔으면 되나」가 아니라
        #     **「한 회차를 통째로 놓쳤다」만 잡는 달력일**이고, 그래서 아래 `> 0` 못은
        #     그대로 걸린다(0 을 쓰면 「영원히 신선」이 되고 그건 안 재는 것과 같다).
        assert s['lagKind'] in ('bd', 'cal', 'event'), s['id']
        assert isinstance(s['expectLag'], int) and s['expectLag'] > 0, s['id']
        assert s['status'] in ('live', 'stale-by-design', 'frozen', 'dead'), s['id']
        assert s['probe'].get('dateCol'), s['id']
        assert s['probe'].get('dateKind') in (
            'date', 'char8', 'yyyymm', 'yyyymm-start', 'iso'), s['id']
        #   낡은 것이 결정이면 **까닭이 글자로** 있어야 한다. 없으면 그 낡음은 결함이다.
        if s['status'] in ('stale-by-design', 'frozen'):
            assert s.get('accept'), s['id']


def test_dead_tables_carry_their_stop_date():
    dead = REG.dead_locs()
    assert dead['infomax.통안채_입찰'] == '2026-04-27'
    assert dead['infomax.daily_data_pool_v6'] == '2026-01-12'
    for d in REG.dead_entries():
        assert d['why'] and d['useInstead'], d['loc']


def test_no_live_source_is_also_listed_dead():
    dead = set(REG.dead_locs())
    for s in REG.sources():
        assert s['loc'] not in dead, s['id']


def test_irs_curve_is_pinned_to_one_broker():
    """[D4] 커브는 중개사 하나다. 섞으면 같은 테너가 두 수를 갖는다."""
    s = REG.source('irs-curve-km')
    assert s['broker'] == 'KM@'
    assert 'KM@KRWIRSA5Q03C' in s['probe']['where']
    for other in ('CK@', 'PB@', 'SM@', 'TD@'):
        assert other not in s['probe']['where']


def test_unit_traps_name_the_four_the_data_check_found():
    traps = ' '.join(t['what'] for t in REG.unit_traps())
    for must in ('잔고수량', '당일대차잔량', '상장잔액', 'check_fut_investor_daily'):
        assert must in traps, must
