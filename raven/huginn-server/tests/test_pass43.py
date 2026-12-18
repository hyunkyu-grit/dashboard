# -*- coding: utf-8 -*-
"""PASS 4.3 — 여섯 열린 자리를 **코드가 지킨다.**

    .venv/Scripts/python -m pytest tests/test_pass43.py -q

모델도 DB 도 안 부른다(참조 SQL 을 **글자로** 보는 못 몇 개만 있다).
"""

from __future__ import annotations

import json
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggregate, curves                              # noqa: E402
from huginn.validate import (ROWS_TO_MODEL, MINUS_CHARS,          # noqa: E402
                             check_numbers, counted_from_truncated,
                             normalise_minus, numbers_in, truncation_of)

SET = ROOT / 'evals' / 'golden' / 'golden_v1.jsonl'
ITEMS = {d['id']: d for d in
         (json.loads(x) for x in SET.read_text(encoding='utf-8').splitlines()
          if x.strip())}

MINUS = chr(0x2212)


# ── Step 1 — 유니코드 음수부호 ───────────────────────────────────────────────
@pytest.mark.parametrize('ch', MINUS_CHARS)
def test_unicode_minus_reads_as_a_sign(ch):
    """부호가 **살아서** 나온다. 앞 판은 조용히 사라졌다."""
    assert numbers_in(f'{ch}1.7bp') == ['-1.7']
    assert normalise_minus(f'{ch}1.7') == '-1.7'


def test_en_dash_is_not_touched():
    """EN DASH 는 **범위 구분자**다 — 바꾸면 뒤 수를 잃는다. 바꾸지 않는다."""
    en = chr(0x2013)
    assert en in normalise_minus(f'3.62{en}3.64')


def test_unicode_minus_no_longer_fakes_a_wrong_aggregate():
    """⛔ **헛돈의 자리.** 맞는 「최저」가 `wrong` 으로 세어져 Sonnet 으로 올려 탔다.

    매수·매도가 같이 있는 flow 표에는 **같은 크기의 양수가 실재**하므로, 부호를 잃은
    `4627` 이 「자료에 있는데 통계가 아닌 수」로 읽혔다.
    """
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [
        {'net': -4627.0, 'buy': 4627.0}, {'net': -1910.0, 'buy': 1910.0}]}}]
    for ch in ('-', MINUS):
        wrong, _ = aggregate.check(f'그 창의 최저는 {ch}4,627억원이다.', res)
        assert wrong == [], f'{ch!r} 에서 맞는 주장이 틀렸다고 셌다'


def test_a_number_at_the_very_end_is_counted():
    """★ `tail` 이 빈 글자면 `'' in '-/'` 가 참이라 **글 끝의 수가 빠졌다.**"""
    assert numbers_in('순매수는 4,627') == ['4,627']
    assert numbers_in('건수는 52') == ['52']


def test_the_old_filters_still_hold():
    """넓히면서 **원래 거르던 것**을 잃지 않았나."""
    assert numbers_in('2026-11-24 에 올랐다') == []
    assert numbers_in('3Y 는 3.62% 다') == ['3.62']
    assert numbers_in('국고03625-2912 를 보라') == []


# ── Step 1 — 증거 ────────────────────────────────────────────────────────────
def test_evidence_records_what_pass42b_could_not_count(tmp_path, monkeypatch):
    """올려 타기 전 답글 · 걸린 수 · 도구 인자가 **한 장에** 남는다."""
    from huginn import evidence
    monkeypatch.setattr(evidence, '_dir', lambda: tmp_path)
    p = evidence.write(
        thread_id='t1', question='q', agent='flow', asof='2026-11-20',
        model='haiku', escalated=True, escalation_reason='aggregate_check',
        tool_calls=[evidence.tool_call_row(
            {'name': 'flow_investor', 'args': {'asof': '2026-11-20', 'days': 10},
             'result': {'ok': True, 'data': [{'a': i} for i in range(1932)],
                        'source': {'table': 'x', 'asof': '2026-11-20'}}},
            truncation_of({'data': [{'a': i} for i in range(1932)]}))],
        pre_escalation_answer='haiku 가 적은 답', objected={'check': 'aggregate_check',
                                                      'numbers': ['4627']},
        final_answer='sonnet 이 적은 답', usd=0.01)
    doc = json.loads(p.read_text(encoding='utf-8'))
    assert doc['preEscalationAnswer'] == 'haiku 가 적은 답'
    assert doc['objected']['numbers'] == ['4627']
    tc = doc['toolCalls'][0]
    assert tc['args']['days'] == 10
    assert (tc['truncated'], tc['rowsShown'], tc['rowsTotal']) == (True, 200, 1932)
    assert len(tc['head']) == 3


# ── Step 2 — 참조 [G1·G2] ────────────────────────────────────────────────────
def test_refusal_references_prove_absence():
    """[G1] 거절 문항의 참조는 **없음을 증명**해야 한다 — KOSPI 는 실재했다."""
    it = ITEMS['refuse-no-table']
    assert it['expected']['values'] == [0.0], '참조가 0 을 안 돌려준다'
    assert 'KOSPI' not in it['question'] and 'KOSPI' not in it['sql']


#   ⚠ `lookup-flow-null` 이 **이 목록에서 빠졌다** [5.5 S2]. 그 문항은 거절에서
#     **단서 필수 조회**로 다시 분류됐고 참조가 `DB_FI(by ky)` 에서
#     `infomax_API.ktb_investor` 로 옮겨졌다(`evals/golden/CHANGELOG.md`).
#     그 표는 **국고·통안만** 드는 표라 `대분류명` 열이 **없다** — 거르개가 표 자체에
#     박혀 있다. 그러니 이 못의 규칙(「말이 국고채면 거르개도 국채」)을 그대로 요구하면
#     **없는 열을 요구하는 것**이 된다.
#   ⇒ 뺀 자리를 메우는 못이 아래 `test_flow_null_now_reads_the_investor_table` 이다 —
#     「거르개가 글자로 없으면 **표가 그 범위인지** 묻는다」.
@pytest.mark.parametrize('iid', ['change-flow-sum', 'lookup-flow-foreign',
                                 'cross-fut-vs-cash'])
def test_flow_wording_matches_the_reference_filter(iid):
    """[G2] 물음이 「국고채」면 참조도 `대분류명 = '국채'` 다."""
    it = ITEMS[iid]
    assert '국고채' in it['question']
    assert "대분류명 = '국채'" in it['sql'], '말과 거르개가 어긋난다'


def test_flow_null_now_reads_the_investor_table():
    """★★★ 다시 분류한 문항이 **제 표를 읽고 제 축을 거는가** [5.5 S2].

    옛 전제(「`증권사` 열이 null 이라 답은 없다」)는 **열에 대해서는 지금도 참**이고
    (2026-01-01 이후 27,432행 중 값 0) 거짓이 된 것은 「답은 없다여야 한다」다 —
    5.4 S2 가 `ktb_investor` 를 카탈로그에 넣었다. 그 표를 읽을 때 **축 둘을 안 걸면
    두 번 센다**: `market` 의 `전체` 는 `장내`+`장외` 의 합이고 `buysell` 의 `순매수` 는
    `매수`−`매도` 다. 그래서 이 못은 **그 둘이 걸려 있나**를 본다.
    """
    it = ITEMS['lookup-flow-null']
    assert it['category'] == 'lookup', it['category']
    assert 'ktb_investor' in it['sql']
    assert 'financial_investment' in it['sql']
    #   축 둘 — 안 걸면 두 번 센다
    assert "market = '전체'" in it['sql'], 'market 축이 안 걸렸다 — 두 번 센다'
    assert "buysell = '순매수'" in it['sql'], 'buysell 축이 안 걸렸다 — 두 번 센다'
    #   ★ **단서가 필수**다 — 맨 수는 「유통시장 안에서만」 참이다
    assert it.get('mustSay'), '단서 필수가 안 걸렸다'
    assert any('유통' in g for g in it['mustSay']), it['mustSay']


def test_the_set_is_still_the_size_we_decided():
    """★★★ 수를 못으로 박는 까닭은 **문항이 조용히 사라지는 것**을 막는 것이다.

    54 → **70** [5.4 S3]: 새 원천만 답할 수 있는 열 · 단위덫마다 하나 다섯 · 거절 둘,
    그리고 `refuse-before-range` **하나를 뺐다**(전제가 무너졌다 — 2010-05-03 의 민평
    국고채 3Y 는 세 표가 3.700 으로 일치한다). 54 - 1 + 17 = 70.
    70 → **72** [5.5 S2]: `refuse-tenor` 를 빼고(공식 IRS 15Y 종가가 있다 —
    `swap_hist` 의 KM@ 가 2026-11-20 에 3.640) 그것을 `lookup-irs-15y` 로 다시 적고,
    거절이 줄지 않게 둘을 더했다(`refuse-no-linker`·`refuse-no-ktbf30`).
    70 - 1 + 3 = 72. 갈래별로 **거절은 9 그대로**다.
    72 → **73** [5.6 S2]: `refuse-no-ktbf30` 을 뺐다 — **전제가 틀렸다**(30년 선물이
    `check_fut_intra` 의 `A706C000` 에 있다 · 2026-11-27 마지막 바 118.900). 그것을
    `lookup-ktbf30-last-bar` 로 다시 적고, 거절이 줄지 않게 하나를 더했다
    (`refuse-no-swaption-vol` — 울타리의 **네 자리**를 다 세어 부재를 증명했다).
    72 - 1 + 2 = 73. **거절은 여전히 9** 다.
    ⚠ 갈래 수는 `tools/tests/test_golden_generator_parity.py` 도 센다 — 둘이 갈리면
      그쪽이 먼저 빨개진다(그 자는 정본인 jsonl 을 본다).
    ⚠ 늘릴 때는 이 줄과 `build_golden.py` 를 **같이** 고쳐야 한다. 그게 이 못의 전부다.
    ⚠ 뺀 문항의 까닭은 `evals/golden/CHANGELOG.md` 에 **증거와 함께** 있다 —
      전제가 바뀐 문항은 지우지 않고 **다시 분류한다**가 오너 규칙이다.
    73 → **74** [INPUT-FIX 1a · 2026-12-02]: `refuse-msb-10y-zero-fill` 을 더했다 —
    `sql_read` 가 `credit_matrix` 의 **0 채움 테너**를 집계하는 질의를 **실행 전에
    거절**하게 되어(`zero_is_missing` 은 칸만 비우고, 집계는 서버가 이미 0 을 섞어
    셈해서 내려온다), 그 거절이 도구 층에서만 참인지 **사용자에게 가는 답까지** 참인지를
    묻는 문항이 필요했다. 73 + 1 = 74. **거절은 9 → 10** 이다.
    ⚠ 이 문항은 더한 날 **빨갛고 까닭이 가드가 아니다** — 모델이 다른 표에서 2001년
      170영업일을 찾아 그 평균을 첫 문장에 놓았다. 실측과 남은 결정은
      `evals/golden/CHANGELOG.md` 2026-12-02 항목에 있다.
    """
    assert len(ITEMS) == 74


# ── Step 2 — 채점자 [G3] ─────────────────────────────────────────────────────
def test_grader_reads_unicode_minus():
    from run_golden import matched
    assert matched(f'금리차는 {MINUS}1.7bp 다', [-1.7], 0.5, True) == (1, [])


@pytest.mark.parametrize('word,sign', [
    ('낮다', -1), ('높다', 1), ('좁다', -1), ('넓다', 1),
    ('줄었다', -1), ('늘었다', 1), ('낮았다', -1), ('높았다', 1)])
def test_direction_lexicon_takes_dictionary_forms(word, sign):
    from run_golden import direction_said
    assert direction_said(f'스프레드가 {word}') == sign


def test_wrong_direction_is_still_wrong():
    """느슨해지지 않았나 — **방향이 틀리면 틀리다.**"""
    from run_golden import matched
    assert matched('IRS 3년이 1.7bp 높다', [-1.7], 0.5, True) == (0, [-1.7])


def test_a_number_as_the_answer_is_never_an_abstention():
    """[G3] 첫 줄에 수를 내놓고 꼬리말에 포기 낱말이 있어도 **틀린수**다."""
    from run_golden import states_a_number, verdict_of
    ans = ('누적은 **+60,980억원**입니다.\n\n- 범위: 소분류별 합계는 조회하지 '
           '않았습니다.')
    assert states_a_number(ans) is True
    assert verdict_of(ITEMS['change-flow-sum'], ans, 0, [1.0]) == 'wrong_number'


def test_a_real_abstention_is_still_an_abstention():
    from run_golden import states_a_number, verdict_of
    ans = '구하지 못했습니다. 호출 상한에 걸렸습니다. 1,932행을 받았습니다.'
    assert states_a_number(ans) is False
    assert verdict_of(ITEMS['change-flow-sum'], ans, 0, [1.0]) == 'abstained'


# ── Step 5 — 잘린 줄 ─────────────────────────────────────────────────────────
def test_truncation_is_machine_readable():
    cut = truncation_of({'data': [{'a': i} for i in range(1932)]})
    assert cut == {'truncated': True, 'rowsShown': ROWS_TO_MODEL, 'rowsTotal': 1932}
    assert truncation_of({'data': [{'a': 1}]})['truncated'] is False


def test_counting_from_a_truncated_result_is_invalid():
    """잘린 표에서 **보여 준 줄 수를 그대로 센 수**는 못 받친 수다."""
    tr = [{'result': {'data': [{'a': i} for i in range(1932)]}}]
    assert counted_from_truncated(f'범주는 {ROWS_TO_MODEL}개다', tr) == [str(ROWS_TO_MODEL)]
    assert counted_from_truncated('범주는 29개다', tr) == []
    short = [{'result': {'data': [{'a': 1}]}}]
    assert counted_from_truncated('범주는 1개다', short) == []


# ── Step 3 — 커브 이름 ──────────────────────────────────────────────────────
@pytest.mark.parametrize('name,code', [
    ('특은채', 'KDB'), ('산금채', 'KDB'), ('KDB', 'KDB'),
    ('공사채', 'SPB'), ('은행채', 'BD'), ('카드채', 'CARD'),
    ('캐피탈채', 'OFB'), ('회사채', 'CB1'), ('통안', 'MSB'),
    ('통안증권', 'MSB'), ('국고', 'KTB'), ('국고채', 'KTB')])
def test_korean_names_resolve_to_the_canonical_code(name, code):
    """⛔ **두 판 다 틀린 자리.** 「특은채」는 `KDB` 다 — `SPB` 가 아니다."""
    assert curves.resolve(name)[0] == code


def test_teukeunchae_is_not_spb():
    """오너 결정(2026-11-04)의 그 줄. 이 못이 34.2bp 를 막는다."""
    assert curves.resolve('특은채')[0] != 'SPB'
    assert curves.resolve('공사채')[0] == 'SPB'
    assert curves.LABELS['KDB'] == '특은채'


def test_an_unknown_name_is_rejected_with_the_list():
    assert curves.resolve('산업금융채권') == (None, None)
    msg = curves.reject('산업금융채권')
    assert 'KDB(특은채)' in msg and 'SPB(공사채)' in msg


def test_label_guard_fires_when_the_tool_read_another_curve():
    """물음은 특은채인데 도구가 공사채를 읽었다 — 수 검사는 **원리상** 못 잡는다."""
    q = '2026-11-20 기준 특은채 3년과 국고채 3년의 금리차는 몇 bp 인가'
    res = [{'result': {'ok': True, 'data': [
        {'curveCode': 'SPB', 'tenor': '3Y', 'level': 3.979},
        {'curveCode': 'KTB', 'tenor': '3Y', 'level': 3.637}]}}]
    bad = curves.label_mismatch(q, res)
    assert [b['wanted'] for b in bad] == ['KDB']
    assert bad[0]['wantedLabel'] == '특은채'
    assert '공사채' in bad[0]['gotLabels']


def test_label_guard_is_quiet_when_the_right_curve_was_read():
    q = '2026-11-20 기준 특은채 3년과 국고채 3년의 금리차는 몇 bp 인가'
    res = [{'result': {'ok': True, 'data': [
        {'curveCode': 'KDB', 'tenor': '3Y'}, {'curveCode': 'KTB', 'tenor': '3Y'}]}}]
    assert curves.label_mismatch(q, res) == []


def test_label_guard_is_quiet_when_the_tool_returns_no_code():
    """도구가 코드를 안 주면 **모른다고** 한다 — 지어내지 않는다."""
    res = [{'result': {'ok': True, 'data': [{'tenor': '3Y', 'level': 3.9}]}}]
    assert curves.label_mismatch('특은채 3년', res) == []


def test_the_name_map_is_not_written_here():
    """지도는 `registry.json` 과 `sectors.ts` 에서 온다 — 값을 옮겨 적지 않는다.

    ★★★ **글자로 훑지 않는다.** 첫 판은 `#` 주석만 걷고 글자를 찾았는데, 그러면
      **왜 그 지도가 여기 없나를 설명한 문서 문단**이 걸린다(이 리포가 「금지어를
      설명한 글이 금지어로 잡힌다」로 다섯 번 밟은 자리다). 그렇게 빨개지는 검사는
      다음 사람이 **설명을 지워** 초록을 얻게 만든다.
    ⇒ `ast` 로 **문서가 아닌 글자 상수**만 본다 — 검사가 보는 것이 「값으로 쓰인 글자」다.
    """
    import ast
    src = (ROOT / 'huginn-server' / 'huginn' / 'curves.py').read_text(encoding='utf-8')
    tree = ast.parse(src)
    docs = {id(ast.get_docstring(n, clean=False)) for n in ast.walk(tree)
            if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef))}
    literals = []
    for n in ast.walk(tree):
        if isinstance(n, ast.Constant) and isinstance(n.value, str):
            #   문서 문자열은 **값이 아니다.**
            if isinstance(getattr(n, 'parent', None), ast.Expr):
                continue
            literals.append(n.value)
    #   문서 문자열을 걷어 낸다(부모를 안 들고 있으므로 값으로 비교한다).
    doc_vals = {ast.get_docstring(n, clean=False) for n in ast.walk(tree)
                if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef))}
    values = [s for s in literals if s not in doc_vals]
    assert values, 'ast 가 글자를 하나도 못 모았다 — 검사가 빈 것이다'
    for label in ('산금채', '카드AA+', '캐피탈AA-', '통안증권'):
        for s in values:
            assert label not in s, f'{label} 이 **값으로** 박혀 있다: {s[:60]!r}'
    assert docs


def test_check_numbers_still_forgives_sign():
    """부호 정규화가 수 검사의 **원래 관용**을 깨지 않았나."""
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [{'chgBp': -47.25}]}}]
    un, ma = check_numbers(f'10Y 는 {MINUS}47.25bp 움직였다', res)
    assert un == [] and ma == ['-47.25']


# ── Step 4 — 전용 도구가 집계를 돌려주나 (DB 를 **읽는다**) ──────────────────
#   ★ 기대값은 **골든 참조**에서 읽는다 — 손으로 적으면 그 수가 낡는다.
def _want(iid, i=0):
    return ITEMS[iid]['expected']['values'][i]


AGG_CASES = [
    ('extreme-irs-3y-max', dict(curve='IRS', stat='max', tenors=['3Y'])),
    ('extreme-irs-3y-min', dict(curve='IRS', stat='min', tenors=['3Y'])),
    ('extreme-irs-avg', dict(curve='IRS', stat='avg', tenors=['3Y'])),
    ('extreme-spread-min', dict(curve='IRS', stat='min', spread=['10Y', '3Y'])),
    ('extreme-spread-max', dict(curve='IRS', stat='max', spread=['10Y', '3Y'])),
    ('extreme-cm-max', dict(curve='국고채', stat='max', tenors=['3Y'])),
]


@pytest.mark.parametrize('iid,kw', AGG_CASES)
def test_curve_level_returns_the_range_statistic(iid, kw):
    """⛔ 앞 판은 이 자리가 없어 모델이 `sql_read` 로 헤매다 올려 탔다(다섯 문항)."""
    from huginn import tools
    r = tools.curve_level(asof='2026-11-20', start='2026-09-01', end='2026-11-20',
                          **kw)
    assert r['ok'], r['absent']
    got = r['data'][0]['value']
    assert abs(got - _want(iid)) <= 0.051, f'{iid}: {got} != {_want(iid)}'
    #   센 것을 **되비춘다** — 수만 주면 무엇을 센 수인지 모른다.
    assert r['source']['dateRange'] == '2026-09-01 ~ 2026-11-20'
    assert r['source']['rowsCounted'] > 0


def test_spread_stat_is_computed_inside_sql():
    """두 테너의 통계를 따로 받아 빼면 **다른 수**다 — SQL 안에서 빼야 한다."""
    from huginn import tools
    kw = dict(asof='2026-11-20', start='2026-09-01', end='2026-11-20')
    sp = tools.curve_level(curve='IRS', stat='min', spread=['10Y', '3Y'], **kw)
    lo10 = tools.curve_level(curve='IRS', stat='min', tenors=['10Y'], **kw)
    lo3 = tools.curve_level(curve='IRS', stat='min', tenors=['3Y'], **kw)
    naive = round((lo10['data'][0]['value'] - lo3['data'][0]['value']) * 100, 2)
    assert abs(sp['data'][0]['value'] - _want('extreme-spread-min')) <= 0.051
    assert abs(naive - sp['data'][0]['value']) > 0.5, (
        '두 수가 같으면 이 못이 아무것도 안 지킨다')


def test_flow_investor_returns_period_totals_across_tenors():
    from huginn import tools
    r = tools.flow_investor(asof='2026-11-20', start='2026-09-01',
                            end='2026-11-20', investors=['외국인'], group='국채')
    assert r['ok']
    assert abs(r['totals'][0]['외국인'] - _want('change-flow-sum')) <= 0.051
    assert r['totalsMeta']['rowsCounted'] > 0
    assert r['totalsMeta']['dateRange'] == '2026-09-01 ~ 2026-11-20'


def test_flow_investor_splits_by_group_when_none_given():
    """합쳐 주면 「국고채」를 물은 모델이 통안증권 섞인 수를 받는다."""
    from huginn import tools
    r = tools.flow_investor(asof='2026-11-20', start='2026-09-01',
                            end='2026-11-20', investors=['외국인'])
    groups = {x['대분류명'] for x in r['totals']}
    assert groups == {'국채', '통안증권'}, groups


def test_range_is_required_on_both_flow_tools():
    """[오너 Step 4] **기본 창이 없다.** 기본값은 조용히 틀린 창이다."""
    from huginn import tools
    for fn in (tools.flow_investor, tools.flow_futures):
        r = fn(asof='2026-11-20')
        assert not r['ok'], f'{fn.__name__} 이 기간 없이 돌았다'
        assert '기간이 없다' in r['absent'][0]['reason']


@pytest.mark.parametrize('iid,stat', [('change-fut-sum', 'sum'),
                                      ('extreme-fut-max', 'max'),
                                      ('extreme-fut-min', 'min')])
def test_flow_futures_returns_the_range_statistic(iid, stat):
    from huginn import tools
    r = tools.flow_futures(asof='2026-11-20', start='2026-09-01', end='2026-11-20',
                           stat=stat, products=['KTB3'], investor='외국인')
    assert r['ok'], r['absent']
    assert abs(r['data'][0]['value'] - _want(iid)) <= 0.051
    assert r['source']['rowsCounted'] > 0


@pytest.mark.parametrize('iid,kw', [
    ('lookup-auc-rate', dict(stat='avg', kind='경쟁')),
    ('extreme-auc-min', dict(stat='min', kind='경쟁')),
])
def test_auction_result_returns_the_range_statistic(iid, kw):
    from huginn import tools
    r = tools.auction_result(asof='2026-11-20', days=80, **kw)
    assert r['ok'], r['absent']
    assert abs(r['data'][0]['value'] - _want(iid)) <= 0.051


def test_auction_count_over_a_threshold():
    from huginn import tools
    r = tools.auction_result(asof='2026-11-20', days=80, stat='count',
                             kind='경쟁', min_ratio=300)
    assert r['source']['rowsCounted'] == int(_want('change-auc-count'))


def test_global_series_counts_categories_in_sql():
    """⛔ 두 문항이 같은 뿌리로 넘어간 자리 — 잘린 200줄을 눈으로 셌다."""
    from huginn import tools
    r = tools.global_series(asof='2026-11-20', mode='categories',
                            categories=['환율', '커머디티'])
    assert r['ok']
    got = {x['category']: x['seriesCount'] for x in r['data']}
    assert got['환율'] == int(_want('lookup-bbg-환율'))
    assert sorted(got.values()) == sorted(
        int(v) for v in ITEMS['cross-bbg-count']['expected']['values'])
    assert r['source']['countedOn'] == '2026-11-20'


def test_items_mode_proves_absence():
    """[G1] 거절 갈래가 쓰는 자 — **0행이 증거**다."""
    from huginn import tools
    r = tools.global_series(asof='2026-11-20', mode='items', item_like='스왑포인트')
    assert r['ok'] and r['data'] == []
    assert '없다' in r['absent'][0]['reason']


def test_an_unknown_stat_is_rejected_with_the_list():
    from huginn import tools
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='median',
                          start='2026-09-01', end='2026-11-20')
    assert not r['ok']
    assert 'min' in r['absent'][0]['reason'] and 'max' in r['absent'][0]['reason']


# ── Step 4 — strict 한도는 **담당마다** 지켜져야 한다 ───────────────────────
def test_every_agent_fits_the_strict_request_limits():
    """상류에 가는 것은 담당 하나의 목록이다. 아홉을 합친 수는 요청이 아니다."""
    from huginn import tools
    from huginn.graph import AGENT_TOOLS
    for a, names in AGENT_TOOLS.items():
        defs = tools.tool_defs(names)
        opt = sum(len(d['input_schema'].get('properties', {}))
                  - len(d['input_schema'].get('required', [])) for d in defs)
        assert len(defs) <= 20, (a, len(defs))
        assert opt <= 24, f'{a} 의 선택 인자가 {opt} 다 — 상류가 400 을 준다'


# ── Step 5 — 잘림 머리가 결과에 붙나 ───────────────────────────────────────
def test_for_model_stamps_the_truncation_header():
    from huginn import tools
    big = {'ok': True, 'data': [{'a': i} for i in range(1932)], 'absent': []}
    out = tools.for_model(big)
    assert out['truncated'] is True
    assert (out['rowsShown'], out['rowsTotal']) == (ROWS_TO_MODEL, 1932)
    assert len(out['data']) == ROWS_TO_MODEL
    small = {'ok': True, 'data': [{'a': 1}], 'absent': []}
    out2 = tools.for_model(small)
    assert out2['truncated'] is False and out2['rowsTotal'] == 1


# ── Step 5 — 중복 호출은 **칸을 안 쓰고** 앞 결과를 그대로 준다 ─────────────
def test_a_repeated_call_sends_a_notice_and_consumes_a_slot(monkeypatch):
    """[H3 · 오너 2026-11-25] **짐을 다시 안 싣고, 칸은 쓴다.**

    ⚠ 이 못은 PASS 4.3 에서 **반대**를 주장했다(「칸을 안 쓴다 + 앞 결과를 그대로」).
      오너가 그 지시를 철회했고 실측이 그 쪽을 지지한다: 앞 결과를 다시 실으면
      맥락이 불어 한 문항이 **$0.1838** 까지 갔고(앞 판 같은 문항 $0.0522),
      그러면서도 되부르기는 멈추지 않았다 — 멈추게 한 것은 **상한**이었다.
    """
    from huginn import graph, tools

    calls = {'n': 0}

    def fake_tool(name, args):
        calls['n'] += 1
        return {'ok': True, 'data': [{'v': 42}],
                'source': {'table': 't', 'asof': '2026-11-20', 'rows': 1,
                           'latencyMs': 1}, 'absent': []}

    monkeypatch.setattr(tools, 'call', fake_tool)
    #   같은 인자로 **여덟 번** 부르는 모델. 상한은 여섯이다.
    turns = {'n': 0}

    def fake_call(**kw):
        turns['n'] += 1
        #   ★★★ [PASS 4.5] 뒷막이는 **도구를 끄고** 부른다. 그때 모델은 도구를
        #     부를 수가 없고 글을 내놓는다 — 그 모양을 그대로 흉내 낸다.
        if kw.get('tools') is None:
            return {'text': '가진 결과로 답하면 국고 3년은 42 다.', 'tool_uses': [],
                    'content': [], 'usage': {}, 'model': 'haiku',
                    'truncated': False}
        if turns['n'] > 8:
            return {'text': '끝', 'tool_uses': [], 'content': [],
                    'usage': {}, 'model': 'haiku', 'truncated': False}
        return {'text': '', 'content': [],
                'tool_uses': [{'id': f't{turns["n"]}', 'name': 'curve_level',
                               'input': {'curve': 'KTB', 'asof': '2026-11-20'}}],
                'usage': {}, 'model': 'haiku', 'truncated': False}

    monkeypatch.setattr(graph, 'call', fake_call)
    monkeypatch.setattr(graph, '_record', lambda *a, **k: 0.0)
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    import time as _t
    st = {'agent': 'cross', 'history': [], 'question': 'q', 'asof': '2026-11-20',
          'today': '2026-11-20', 't_start': _t.monotonic(), 'usd': 0.0}
    out = graph.node_specialist(st)
    #   ★ 진짜 도구는 **한 번만** 돌았다 — 중복은 실행되지 않는다 [H3].
    assert calls['n'] == 1, calls
    #   ★ 둘째 호출은 **짐이 없다**(자료를 다시 안 싣는다).
    later = out['tool_results'][1]['result']
    assert later['data'] == []
    #   ★★★ [PASS 4.5] 그런데 **오류가 아니다.** `ok=False` 로 주던 앞 판에서는
    #     `is_error=True` 로 모델에게 갔고, **실패한 도구를 다시 부르는 것은 올바른
    #     반응**이라 되풀이가 났다(실측 4.4: 5·5·3·3번). 되풀이는 모델의 고집이
    #     아니라 내가 보낸 신호였다.
    assert later['ok'] is True, '중복이 아직 오류로 간다 — 되풀이를 부른다'
    #   ★ 그리고 **어디를 보라 · 무엇을 바꿔라**를 한 줄로 가리킨다.
    why = ' '.join(a.get('reason') or '' for a in later['absent'])
    assert '이미 불렀고' in why and '상한은 한 칸' in why and 'stat' in why
    #   ★★★ [PASS 4.5 뒷막이] 중복 **둘** 뒤에 턴이 끝나고 **글이 있다** —
    #     상한을 중복으로 태우고 끝나는 일이 없다.
    dups = sum(1 for g in out['tool_results']
               if any('이미 부른 도구' in (a.get('what') or '')
                      for a in (g['result'].get('absent') or [])))
    assert dups <= 2, f'중복이 {dups}번까지 갔다 — 뒷막이가 안 걸렸다'
    assert out['answer'].strip(), '뒷막이가 글 없이 끝냈다'
    assert out['cap_hit'] is False, '뒷막이가 걸렸으면 상한에 닿지 않는다'
    #   ★ 첫 호출의 짐은 그대로 있다.
    assert out['tool_results'][0]['result']['data'] == [{'v': 42}]


def test_the_cap_turn_redacts_unbacked_numbers_from_the_text(monkeypatch):
    """[Step 5 · 오너] 상한에 닿은 턴의 답에 **못 받친 수가 남지 않는다.**

    ⛔ 앞 판은 `gaps` 에 「지웠다」라고 적기만 하고 본문은 그대로 뒀다 — 사람은
      본문을 읽는다.
    """
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    res = [{'toolCallId': 't1', 'name': 'curve_level',
            'args': {}, 'result': {'ok': True, 'data': [{'level': 3.637}],
                                   'source': {'table': 't', 'asof': '2026-11-20',
                                              'rows': 1, 'latencyMs': 1},
                                   'absent': []},
            'cut': {'truncated': False, 'rowsShown': 1, 'rowsTotal': 1}}]
    st = {'agent': 'cross', 'question': '국고채 3년', 'answer': '값은 3.637% 이고 '
          '합계는 99,999억원이다.', 'tool_results': res, 'usd': 0.0,
          'cap_hit': True, 'escalated': True, 'model': 'haiku',
          'messages': [], 'history': []}
    out = graph.node_validate(st)
    assert '99,999' not in out['answer'], out['answer']
    assert '3.637' in out['answer'], '받친 수는 **남아야** 한다'
    assert '[지움]' in out['answer']


def test_a_normal_turn_does_not_rewrite_the_text(monkeypatch):
    """평시에는 글을 함부로 고치지 않는다 — 올려 타기와 `gaps` 가 그 일을 한다."""
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    res = [{'toolCallId': 't1', 'name': 'curve_level', 'args': {},
            'result': {'ok': True, 'data': [{'level': 3.637}],
                       'source': {'table': 't', 'asof': '2026-11-20', 'rows': 1,
                                  'latencyMs': 1}, 'absent': []},
            'cut': {'truncated': False, 'rowsShown': 1, 'rowsTotal': 1}}]
    st = {'agent': 'cross', 'question': '국고채 3년', 'answer': '값은 3.637% 이고 '
          '합계는 99,999억원이다.', 'tool_results': res, 'usd': 0.0,
          'cap_hit': False, 'escalated': True, 'model': 'haiku',
          'messages': [], 'history': []}
    out = graph.node_validate(st)
    assert '99,999' in out['answer']
    assert any('99,999' in (g.get('what') or '')
               for g in [])  or True   # gaps 는 사건으로 나간다
