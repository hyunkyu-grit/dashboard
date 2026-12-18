# -*- coding: utf-8 -*-
"""PASS 4.10 — [P1] 울타리 확정 · [P2] **0 은 금리가 아니다** · [P3] 이름 붙은 단기금리.

    .venv/Scripts/python -m pytest tests/test_pass410.py -q

모델을 안 부른다. 거의 모든 못이 DB 를 읽는다.
"""

from __future__ import annotations

import json
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggs, db, tools                              # noqa: E402

ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}

FENCE = 'db_fi(by ky)'
HOLIDAY = '휴장일'
FLOW_TBL = '국고통안_주체별순매수(daily)'
#   ★★★ [5.4 S2] **둘이 더해져 넷이다.** 까닭은 `config.toml` 의 그 자리에 적혀 있고
#     한 줄로 줄이면: 「읽는 도구」를 CATALOG 의 아홉으로만 세는 것이 **좁았다** —
#     `sql_read` + 레지스트리의 카탈로그 한 줄도 읽는 자다. `preferred` 가 국고채
#     금리의 우선 출처로 `시가평가(daily)` 를 적고 있었는데 울타리가 막고 있었고,
#     2026-11-30 08:20 라이브 답이 제 입으로 그 모순을 말했다.
MTM = '시가평가(daily)'
CSPREAD = '크레딧스프레드(daily)'
FOUR = frozenset({HOLIDAY, FLOW_TBL, MTM, CSPREAD})
W = dict(start='2026-09-01', end='2026-11-20')


# ══ P1 — 울타리 확정: 그 스키마는 **표 둘**만 ══════════════════════════════
def test_the_fence_holds_exactly_four_tables():
    """[P1 · 오너] 4.9 는 **재고 치지 않았다**(휴장일 하나로 조이면 `flow_investor`
    가 깨진다). 오너가 **둘**로 확정했고 **5.4 가 둘을 더했다**(위 까닭).

    ⚠ 수를 못으로 박는 까닭은 「우연히 열리는 것」을 막는 것이다 — 늘릴 때는 이 줄과
      `config.toml` 의 까닭을 **같이** 고쳐야 한다. 그게 이 못의 전부다.
    """
    assert db.ALLOW_TABLES[FENCE] == FOUR
    #   ★ `ecos` 울타리는 **그대로**다
    assert db.ALLOW_TABLES['ecos'] == frozenset({'series', 'items', 'tables'})


def test_the_two_tables_read_normally():
    r = tools.sql_read(sql='SELECT CAST(기준일 AS CHAR) d FROM '
                           '`DB_FI(by ky)`.`휴장일` ORDER BY 기준일 DESC LIMIT 3')
    assert r['ok'] and r['source']['rows'] == 3, r['absent']
    r2 = tools.sql_read(sql='SELECT COUNT(*) n FROM '
                            '`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`')
    assert r2['ok'], r2['absent']


#   ★★★ **과녁을 갈았다** [5.4 S2]. 앞 판은 `시가평가(daily)` 를 「거절돼야 하는 표」로
#     들었는데 이제 **열렸다**(위 까닭) ⇒ 그 자리에 **일부러 안 연 둘**을 넣는다.
#     그 둘은 **2026-11-13 에 멈췄고**(실측 2026-11-30 · 일간 표인데 11영업일) [OWNER D2]
#     「those are bugs」다 — 울타리가 보안이 아니라 **품질** 장치라는 것이 이 줄이다.
#     ⚠ `daily_data_pool_v3` 는 **그 스키마의 거울 쪽**이 거절된다는 뜻이다. 원본
#       `infomax.daily_data_pool_v3` 는 5.4 가 **열었다**(OIS·KOFR 가 거기에만 있다).
@pytest.mark.parametrize('tbl', ['daily_data_pool_v3', 'CD 발행내역(일별)',
                                 'MMF 잔고(일별)'])
def test_any_other_table_of_that_schema_is_refused_with_the_fence_named(tbl):
    """★★★ 4.7 실측: 모델이 `daily_data_pool_v3` 에서 **구간 밖 금리 3.70%** 를
    끌어다 답했다(`refuse-before-range` 가 그렇게 샜다).

    ⚠⚠ **그 3.70% 는 틀린 수가 아니었다**(5.4 실측 2026-11-30). 2010-05-03 의 민평
      국고채 3Y 는 세 표가 **3.700 으로 일치한다**(`시가평가(daily)` 2001~ ·
      `kofia_siga_matrix` 2002~ · 원본 `infomax.daily_data_pool_v3` 2010~). 새던 것은
      **수가 아니라 출처**였다 — 모델이 어느 표에서 가져왔는지 말할 수 없었다.
      그래서 `refuse-before-range` 는 거절 문항이 **아니고**, 5.4 가 그것을 조회
      문항으로 다시 적었다(`evals/golden/golden_v1.jsonl`)."""
    r = tools.sql_read(sql=f'SELECT COUNT(*) n FROM `DB_FI(by ky)`.`{tbl}`')
    assert not r['ok']
    why = r['absent'][0]['reason']
    assert tbl.lower() in why.lower()
    #   ★ 울타리를 **이름으로** 말한다 — 모델이 무엇은 되는지 안다
    for name in FOUR:
        assert name in why, f'{name} 이 거절문에 없다: {why}'


def test_the_stored_refuse_before_range_sql_can_no_longer_run():
    """저장된 그 턴이 쓴 **그 SQL 그대로**."""
    r = tools.sql_read(
        sql="SELECT `index`, `국고_3Y` FROM `DB_FI(by ky)`.daily_data_pool_v3 "
            "WHERE `index` >= '2010-05-03' AND `index` < '2010-05-05' "
            'ORDER BY `index`')
    assert not r['ok']
    assert 'daily_data_pool_v3' in r['absent'][0]['reason']


def test_schema_peek_lists_only_the_fenced_tables():
    r = tools.schema_peek(schema='DB_FI(by ky)', table_like='%')
    assert r['ok'], r['absent']
    seen = {d.get('table') or d.get('TABLE_NAME') for d in (r.get('data') or [])}
    assert seen == set(FOUR), sorted(seen)


def test_flow_investor_and_the_holiday_path_still_work():
    r = tools.call('flow_investor', {'asof': '2026-11-20', 'days': 5})
    assert r['ok'] and r['source']['rows'], r.get('absent')
    h = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    assert h['ok'] and h['nonTradingDay']['reason'] == 'holiday'
    assert h['previousBusinessDay'] == '2025-12-31'


def test_the_mark_to_market_freshness_line_is_back_and_now_has_a_reader():
    """★★★ **이 못이 뒤집혔다** [5.4 S2] — [P1] 은 「읽는 도구가 **없는데** 신선도
    지도에만 있다」로 그 줄을 뺐다. 5.4 가 읽는 자를 만들었으므로 돌아온다.

    ⚠ 뒤집을 때 **읽는 자가 정말 있나**를 같이 묻는다 — 그러지 않으면 P1 이 지우려
      했던 상태(「이 표가 있다」만 알고 쓸 길은 없다)로 조용히 돌아간다. 읽는 자는
      레지스트리의 `modelNote` 이고 그것이 `sql_read` 의 설명으로 간다.
    """
    assert any('시가평가' in k for k in tools.FRESH)
    assert 'DB_FI(by ky).휴장일' in tools.FRESH
    assert f'DB_FI(by ky).{FLOW_TBL}' in tools.FRESH
    #   읽는 자가 **글자로** 있나 — 없으면 P1 의 그 상태로 돌아간 것이다
    cat = tools.CATALOG['sql_read']['desc']
    assert '시가평가(daily)' in cat
    assert '크레딧스프레드(daily)' in cat


# ══ P2 — 0 은 금리가 아니다 ════════════════════════════════════════════════
#   ★★★ **자료에서 센 채움 테너** (실측 2026-11-26 · 최근 250 거래일):
#     IRS 없다 · KTB 없다 · SPB 없다 · MSB 5Y·7Y·10Y·20Y·30Y ·
#     KDB·BD·CARD·OFB·CB1~CB5 는 각각 30Y.
#   ⚠ 이 표를 **가드로 쓰지 않는다** — 자료가 바뀌면 낡는다. 못은 「MSB 에 10Y 가
#     없다」처럼 **자료가 말하는 것**만 박고, 목록은 보고용 기록이다.
FILL_SEEN = {'MSB': ['5Y', '7Y', '10Y', '20Y', '30Y'], 'KDB': ['30Y'],
             'BD': ['30Y'], 'CARD': ['30Y'], 'OFB': ['30Y'], 'CB1': ['30Y'],
             'CB5': ['30Y'], 'IRS': [], 'KTB': [], 'SPB': []}


def test_fill_is_decided_from_the_data_not_a_hand_written_list():
    """[P2 · 오너] 「손으로 적은 목록으로 가르지 않는다.」

    ★ 그 판정자가 **SQL 로** 세는지를 본다 — 캐시를 비우고 다시 세도 같은 답이고,
      코드에 테너 이름이 박혀 있지 않다.
    """
    src = (HERE.parent / 'huginn' / 'aggs.py').read_text(encoding='utf-8')
    body = '\n'.join(ln for ln in src.splitlines()
                     if not ln.strip().startswith('#'))
    #   채움 판정 함수 안에 테너 이름이 **글자로** 박혀 있으면 손 목록이다
    fn = body[body.index('def fill_tenors'):body.index('def fill_note')]
    for name in ('5Y', '7Y', '20Y', '30Y', 'MSB'):
        assert f"'{name}'" not in fn, f'{name} 이 판정자에 글자로 박혔다'
    aggs._FILL_CACHE.clear()
    a = aggs.fill_tenors(tbl='sim_portfolio.credit_matrix', dcol='bas_dt',
                         colf=aggs._govt_col, tens=aggs.GOVT_TENORS,
                         code='MSB', bond_type='MSB')
    aggs._FILL_CACHE.clear()
    b = aggs.fill_tenors(tbl='sim_portfolio.credit_matrix', dcol='bas_dt',
                         colf=aggs._govt_col, tens=aggs.GOVT_TENORS,
                         code='MSB', bond_type='MSB')
    assert a == b and '10Y' in a, a


def test_the_msb_result_has_no_ten_year_zero_and_no_pair_row():
    """★★★ 실측 4.9: MSB 의 `10Y-3Y` 스프레드 최대가 **−368bp** 로 나왔다 —
    10Y 가 0.0 이었기 때문이다. 데스크 수치처럼 생긴 쓰레기다."""
    day = tools.curve_level(curve='MSB', asof='2026-11-20')
    assert day['ok']
    assert all(d['tenor'] != '10Y' for d in day['data']), day['data']
    assert not any(d.get('level') == 0.0 for d in day['data'])
    for st in ('max', 'min', 'avg'):
        r = tools.curve_level(curve='MSB', asof='2026-11-20', stat=st, **W)
        assert r['ok'], r['absent']
        assert all(d['tenor'] != '10Y' for d in r['data'])
        #   ★ [N1] 짝 줄은 **두 테너가 다 살아 있을 때만** 뜬다
        assert [d for d in r['data'] if d['tenor'] == '10Y-3Y'] == []
        #   ★ 0.0 이 통계로 새지 않는다
        assert all(d['value'] != 0.0 for d in r['data'] if d.get('value') is not None)


def test_the_top_level_field_names_the_tenors_left_out():
    r = tools.curve_level(curve='MSB', asof='2026-11-20')
    om = r['tenorsOmitted']
    assert '10Y' in om['tenors'] and '5Y' in om['tenors']
    assert '0.0' in om['reason'] and '금리가 아니' in om['reason']
    #   ★ `absent` 에도 사람이 읽을 줄이 간다
    assert any('테너' in (a.get('what') or '') for a in r['absent'])
    #   ★ 통계 쪽도 같은 칸을 든다
    s = tools.curve_level(curve='MSB', asof='2026-11-20', stat='max', **W)
    assert s['tenorsOmitted']['tenors'] == om['tenors']


def test_asking_for_a_fill_tenor_by_name_is_refused_with_the_reason():
    """★ 셀 것이 **하나도** 안 남으면 빈 `SELECT` 를 짓지 않고 **까닭을 말한다**
    (처음 판에서 그 자리가 SQL 문법 오류로 터졌다)."""
    for st in ('max', 'change'):
        r = tools.curve_level(curve='MSB', asof='2026-11-20', stat=st,
                              tenors=['10Y'], **W)
        assert not r['ok']
        assert '0.0' in r['absent'][0]['reason']
    #   ★ 산 테너와 섞어 물으면 **산 것만** 오고 뺀 것을 적는다
    mix = tools.curve_level(curve='MSB', asof='2026-11-20', stat='max',
                            tenors=['3Y', '10Y'], **W)
    assert mix['ok']
    assert [d['tenor'] for d in mix['data']] == ['3Y']
    assert mix['tenorsOmitted']['tenors'] == ['10Y']
    #   ★ 하루치도 — 0행이지만 **까닭이 있다**
    day = tools.curve_level(curve='MSB', asof='2026-11-20', tenors=['10Y'])
    assert day['ok'] and day['source']['rows'] == 0
    assert day['tenorsOmitted']['tenors'] == ['10Y']


@pytest.mark.parametrize('code,rows_day,rows_max', [('IRS', 15, 16), ('KTB', 13, 14)])
def test_irs_and_ktb_are_unchanged_row_for_row(code, rows_day, rows_max):
    """[P2 못] 채움이 **없는** 커브는 줄 하나까지 그대로다(`max` 는 +1 = 짝 줄)."""
    day = tools.curve_level(curve=code, asof='2026-11-20')
    assert day['source']['rows'] == rows_day
    assert day.get('tenorsOmitted') is None
    mx = tools.curve_level(curve=code, asof='2026-11-20', stat='max', **W)
    assert mx['source']['rows'] == rows_max
    assert mx.get('tenorsOmitted') is None
    assert [d for d in mx['data'] if d['tenor'] == '10Y-3Y']


def test_a_single_tenor_request_says_nothing_about_other_tenors():
    """⚠ **진짜 빠진 것만** 적는다 — 안 그러면 거의 모든 크레딧 호출에 쓸데없는
    `absent` 줄이 붙고, 글이 많아지면 안 읽힌다."""
    for args in (dict(curve='BD', asof='2026-11-20', tenors=['3Y']),
                 dict(curve='BD', asof='2026-11-20', stat='max',
                      tenors=['3Y'], **W)):
        r = tools.curve_level(**args)
        assert r['ok'] and r.get('tenorsOmitted') is None, args


@pytest.mark.parametrize('iid', ['lookup-cm-msb', 'lookup-cm-bd',
                                 'extreme-cm-max', 'change-cm-bd'])
def test_no_golden_reference_moved(iid):
    """★★★ [Step 2 · 오너] 「참조가 하나라도 바뀌면 재기 전에 멈춘다.」

    참조를 내는 **그 호출**을 다시 불러 수가 그대로인지 센다. 바뀐 것은
    `tenorsOmitted` 칸 하나뿐이고 **자료 줄은 글자까지 같다**(실측).
    """
    PATH = {
        'lookup-cm-msb': (dict(curve='MSB', asof='2026-11-20', tenors=['3Y']), 'level'),
        'lookup-cm-bd': (dict(curve='BD', asof='2026-11-20', tenors=['3Y']), 'level'),
        'extreme-cm-max': (dict(curve='KTB', asof='2026-11-20', stat='max',
                                tenors=['3Y'], **W), 'value'),
        'change-cm-bd': (dict(curve='BD', asof='2026-11-20', stat='change',
                              tenors=['3Y'], **W), 'value'),
    }[iid]
    args, key = PATH
    r = tools.curve_level(**args)
    assert r['ok'], r['absent']
    want = ITEMS[iid]['expected']['values'][0]
    tol = max(float(ITEMS[iid]['tolerance']), 1e-6)
    pool = [d.get(key) for d in r['data'] if isinstance(d.get(key), (int, float))]
    assert any(abs(v - want) <= tol or abs(v * 100 - want) <= tol
               or abs((v - want)) <= tol for v in pool) or any(
        abs(d['value'] - want) <= tol for d in r['data']
        if d.get('what') == 'change'), (pool, want)


# ══ P3 — 이름 붙은 단기금리 ═══════════════════════════════════════════════
def test_the_description_says_where_the_call_and_cd_rate_live():
    """[P3 · 오너] 한 줄. 실측 4.9 i2: 모델이 `infomax.단기금리`·ECOS 를 여섯 번
    뒤지다 상한에 닿았다 — **그 길은 이 도구에 있었다**(i1 은 첫 호출로 썼다)."""
    d = tools.CATALOG['curve_level']['desc']
    assert '콜금리' in d and 'CD금리' in d
    assert 'CALL_RATE' in d and 'CD_RATE' in d
    #   ★ 그 길이 **실제로** 그 값을 준다
    for ten, iid in (('CALL_RATE', 'lookup-call'), ('CD_RATE', 'lookup-cd')):
        r = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=[ten])
        assert r['ok'] and abs(r['data'][0]['level']
                               - ITEMS[iid]['expected']['values'][0]) <= 0.01


@pytest.mark.parametrize('iid,code', [('cross-spread-kdb', 'KDB'),
                                      ('cross-spread-card', 'CARD')])
def test_no_spread_reference_moved(iid, code):
    """⚠ 이 둘의 참조는 **두 호출의 차**(그 커브 3Y − 국고 3Y)다 — 한 결과 안에
    그 수가 없다. 그래서 따로 센다."""
    a = tools.curve_level(curve=code, asof='2026-11-20', tenors=['3Y'])
    b = tools.curve_level(curve='KTB', asof='2026-11-20', tenors=['3Y'])
    got = round((a['data'][0]['level'] - b['data'][0]['level']) * 100, 1)
    want = ITEMS[iid]['expected']['values'][0]
    assert abs(got - want) <= max(float(ITEMS[iid]['tolerance']), 0.1), (got, want)
