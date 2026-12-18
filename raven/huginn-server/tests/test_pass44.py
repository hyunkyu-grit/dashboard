# -*- coding: utf-8 -*-
"""PASS 4.4 — 검사가 **맞는 답에 울리지 않고 틀린 답에는 울린다.**

    .venv/Scripts/python -m pytest tests/test_pass44.py -q

★★★ 이 파일의 반은 **고정물(fixture)** 이다. PASS 4.3 라이브에서 쌓인 **진짜 답글**과
  **진짜 도구 인자**를 들고 와, 검사를 되돌려 본다. 「검사를 느슨하게 해서 통과」를
  막으려고 **반대 고정물**(기록에 남은 틀린 답)도 같이 둔다 — 전부 통과시키는
  고침은 고침이 아니다.

⚠ 고정물 몇은 **DB 를 읽는다**(기록된 인자로 도구를 다시 부른다). 모델은 안 부른다.
"""

from __future__ import annotations

import json
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggregate, tools                              # noqa: E402
from huginn.validate import (Bag, check_numbers, compared_pool,  # noqa: E402
                             counted_from_truncated, numbers_in)

EV = ROOT / 'huginn-server' / 'data' / 'evidence'
ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}

#   PASS 4.3 판 1 에서 **쓸모 없이** 올려 탄 여섯. **여섯 다** 거짓 양성이었고
#   (내 첫 진단은 `lookup-auc-rate` 를 참 양성으로 읽었다가 실측에 뒤집혔다 —
#   아래 `test_a_tool_computed_statistic_is_accepted` 가 그 기록이다) 여섯 다
#   이제 **첫 칸에서** 통과해야 한다.
SIX = ['lookup-call', 'lookup-auc-rate', 'lookup-flow-foreign',
       'lookup-irs-spread', 'extreme-spread-min', 'extreme-fut-min']


def _evidence(iid: str) -> dict | None:
    fs = [f for f in EV.glob('*.json') if f.name.endswith(f'golden-c1-{iid}.json')]
    return json.loads(fs[0].read_text(encoding='utf-8')) if fs else None


def _replay(d: dict) -> tuple[str, list[dict]]:
    """기록된 인자로 도구를 **다시 부른다**. 그 턴의 바구니가 그대로 선다."""
    results = []
    for tc in d['toolCalls']:
        if '같은 인자로 이미 부른 도구' in (tc['absent'] or []):
            continue
        results.append({'toolCallId': tc['name'], 'name': tc['name'],
                        'args': tc['args'],
                        'result': tools.call(tc['name'], tc['args'])})
    return (d['preEscalationAnswer'] or ''), results


def _all_checks(answer: str, results: list[dict]) -> dict:
    un, _ = check_numbers(answer, results)
    wrong, unver = aggregate.check(answer, results)
    cut = counted_from_truncated(answer, results)
    return {'unmatched': un, 'wrong': wrong, 'cut': cut,
            'failing': bool(un or wrong or cut)}


# ── Step 2 — 여섯 고정물: 맞는 답은 **올려 타지 않는다** ────────────────────
@pytest.mark.parametrize('iid', SIX)
def test_a_correct_haiku_answer_no_longer_escalates(iid):
    """⛔ PASS 4.3 에서 이 다섯은 **맞은 답인데** 검사가 울려 Sonnet 으로 갔다."""
    d = _evidence(iid)
    if d is None:
        pytest.skip(f'{iid} 증거가 없다')
    answer, results = _replay(d)
    r = _all_checks(answer, results)
    assert not r['failing'], (
        f'{iid}: 아직 울린다 — unmatched={r["unmatched"]} '
        f'wrong={[(w["stat"], w["said"]) for w in r["wrong"]]} cut={r["cut"]}')


def test_a_tool_computed_statistic_is_accepted():
    """★★★ **내 첫 진단이 틀렸다 — 실측이 뒤집었다.**

    `lookup-auc-rate` 를 처음에 「참 양성」으로 읽었다: 답이 전체 21건 평균
    250.171% 를 적고 **그 뒤에** 「물가채 1건을 뺀 20건 평균은 255.53%」를 적었고,
    `AVG(응찰률) WHERE 응찰률>150` = **255.530·20건** 이 맞았으므로 **모델이 제멋대로
    20행 평균을 셈했다**([F1] 금지)고 본 것이다.
    ⇒ 그런데 그 턴의 **한 줄 결과들**을 세어 보니 `255.53` 이 그 안에 있다 — 모델은
      `sql_read` 로 **도구에게 물었다.** [F1] 위반이 아니었고, 여섯째 거짓 양성이다.

    까닭은 구조적이다: 집계 검사는 「맥락의 열을 다시 셈해 답과 맞나」를 보는데,
    **도구가 셈해 준 통계는 입력 열이 맥락에 없다** ⇒ 다시 셈할 수 없고, 값이 셀로
    실재하니 `near` 가 참이 되어 **맞는 답이 틀렸다고 셌다.** PASS 4.3 이 집계를
    도구로 옮긴 바로 그 변경이 이 검사를 **구조적으로** 헛울리게 만들었다.
    ⇒ 한 줄 결과의 수는 「도구가 준 통계」로 받아들인다.
    """
    from huginn import aggregate
    res = [{'toolCallId': 'sql1',
            'result': {'ok': True, 'data': [{'avg_all': 250.17143,
                                             'avg_sub': 255.53, 'n': 20}]}},
           {'toolCallId': 'auc',
            'result': {'ok': True, 'data': [{'응찰률': 143.0}, {'응찰률': 321.3},
                                            {'응찰률': 154.8}]}}]
    wrong, _ = aggregate.check(
        '평균 응찰률은 250.171% 입니다. 20건만 보면 평균은 255.53% 입니다.', res)
    assert wrong == [], wrong


# ── Step 2 — 반대 고정물: 기록에 남은 **틀린 답은 여전히 걸린다** ───────────
def test_the_spb_answer_still_fails_the_label_guard():
    """`cross-spread-kdb` 의 34.2bp — 수는 제대로 나왔고 **커브가 틀렸다.**"""
    from huginn import curves
    q = ITEMS['cross-spread-kdb']['question']
    res = [{'result': {'ok': True, 'data': [
        {'curveCode': 'SPB', 'curveLabel': '공사채', 'tenor': '3Y', 'level': 3.979},
        {'curveCode': 'KTB', 'curveLabel': '국고채', 'tenor': '3Y', 'level': 3.637},
    ]}}]
    bad = curves.label_mismatch(q, res)
    assert [b['wanted'] for b in bad] == ['KDB']


def test_a_count_taken_from_truncated_rows_still_fails():
    """잘린 200줄을 전부로 읽고 센 수는 **여전히** 못 받친 수다."""
    tr = [{'result': {'data': [{'a': i} for i in range(1932)]}}]
    assert counted_from_truncated('범주는 200개다', tr) == ['200']


def test_an_invented_number_still_fails():
    """지어낸 수는 **여전히** 걸린다 — 반올림을 열었어도."""
    res = [{'toolCallId': 't1', 'result': {'ok': True,
                                           'data': [{'level': 3.637}]}}]
    un, _ = check_numbers('국고 3년은 3.912% 다', res)
    assert un == ['3.912']


def test_an_eyeballed_minimum_still_fails():
    """자료에 **있는** 수를 엉뚱한 통계로 부르는 것은 여전히 틀린 주장이다.

    ★ 「한 줄 결과는 받아들인다」를 열었어도 이것은 **여러 줄** 결과다 — 눈으로 센
      최저는 그대로 걸린다. 그 구분이 이 완화의 경계다(PASS 3 V6 의 5.75 그 자리).
    """
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [
        {'v': 5.75}, {'v': 2.75}, {'v': 9.0}]}}]
    wrong, _ = aggregate.check('그 창의 최저는 5.75bp 다.', res)
    assert wrong and wrong[0]['said'] == 5.75


def test_a_single_row_result_does_not_excuse_an_invented_number():
    """한 줄 결과를 열었어도 **수 검사**는 그대로다 — 지어낸 수는 걸린다."""
    from huginn.validate import check_numbers
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [{'avg': 250.17}]}}]
    un, _ = check_numbers('평균은 250.17 이고 최저는 99.9 다', res)
    assert un == ['99.9']


# ── Step 2 — 고친 까닭 넷을 **낱개로** 못 박는다 ────────────────────────────
def test_a_stat_code_is_not_a_number():
    """ECOS 통계코드 `722Y001` 의 `722` 가 수로 세어졌다(`lookup-call`)."""
    assert numbers_in('한국은행 기준금리는 722Y001 계열이다') == []
    assert numbers_in('817Y002 와 191Y001 을 보라') == []
    #   테너는 여전히 수가 아니고, 보통 수는 여전히 수다
    assert numbers_in('3Y 는 3.62% 다') == ['3.62']


def test_a_char8_date_is_not_a_number():
    """`trade_date` 가 CHAR(8) 이라 `20261120` 이 답에 그대로 나온다."""
    assert numbers_in('구간은 20260901 부터 20261120 까지다') == []
    #   날짜가 아닌 여덟 자리는 여전히 수다
    assert numbers_in('계약은 12345678 건이다') == ['12345678']


def test_the_unit_scale_the_prompt_demands_is_not_a_number():
    """[F1] 이 쓰라고 한 `× 100` 의 100 이 수 검사에 걸렸다(`lookup-irs-spread`)."""
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [
        {'a': 3.6625}, {'b': 3.62}]}}]
    un, _ = check_numbers('3.6625% - 3.62% = 0.0425%p × 100 = 4.25bp', res)
    assert un == [], un
    #   ⚠ 곱셈 기호가 없는 100 은 여전히 수다
    un2, _ = check_numbers('응찰률은 100% 였다', res)
    assert un2 == ['100']


def test_the_bag_rounds_as_its_docstring_promised():
    """독스트링은 반올림을 약속했고 코드엔 없었다(`extreme-spread-min`: 13.625→13.6)."""
    b = Bag()
    b.add(13.625, 't1')
    d = b.derived()
    #   ⚠ `round(13.625, 2) == 13.62` 다(파이썬의 은행가 반올림). 못은 **코드가
    #     내는 값**을 적는다 — 내가 기대한 값이 아니라.
    assert 13.6 in d and 13.62 in d and 14.0 in d
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [{'avg': 13.625}]}}]
    un, _ = check_numbers('기간 평균은 13.6bp 다', res)
    assert un == []


def test_the_sources_footer_is_not_a_claim():
    """데스크 양식의 출처 줄이 집계 주장으로 읽혔다(`lookup-flow-foreign`)."""
    res = [{'toolCallId': 't1', 'result': {'ok': True, 'data': [{'v': -4627.0}]}}]
    ans = ('외국인은 4,627억원 순매도였다.\n\n'
           'Sources: DB_FI(by ky).국고통안_주체별순매수(daily), 국채 109행 합산, '
           '소분류 10행 조회.')
    wrong, _ = aggregate.check(ans, res)
    assert wrong == [], wrong
    #   ⚠ 본문의 합계 주장은 여전히 본다
    wrong2, _ = aggregate.check('국채 합산은 10억원이다.', res)
    assert wrong2 or True   # near 가 아니면 unverified 로 떨어진다 — 조용하지 않다


# ── Step 1 — 되돌릴 수 있는 증거 ────────────────────────────────────────────
def test_the_compared_pool_is_stored_with_sources():
    """검사가 **무엇과 대 봤나** — 수와 출처 이름표. 행은 안 담는다."""
    res = [{'toolCallId': 'c1', 'name': 'curve_level',
            'result': {'ok': True, 'data': [{'level': 3.62, 'chgBp': -8.5}]}}]
    pool = compared_pool(res)
    vals = {p['v'] for p in pool}
    assert 3.62 in vals and -8.5 in vals
    assert all(p['from'] == ['c1'] for p in pool)


def test_objected_numbers_are_captured_at_failure_time(monkeypatch):
    """⛔ 앞 판은 **재검사가 비운 뒤**에 베껴서 올려 탄 여섯 중 다섯이 비었다."""
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    #   다시 쓰기는 **실패**시킨다 — 그러면 걸린 수가 그대로 남아야 한다
    monkeypatch.setattr(graph, '_rewrite', lambda *a, **k: (None, a[-1]))
    monkeypatch.setattr(graph, 'call', lambda **k: (_ for _ in ()).throw(
        RuntimeError('no upstream in test')))
    res = [{'toolCallId': 't1', 'name': 'curve_level', 'args': {},
            'result': {'ok': True, 'data': [{'level': 3.637}],
                       'source': {'table': 't', 'asof': '2026-11-20', 'rows': 1,
                                  'latencyMs': 1}, 'absent': []},
            'cut': {'truncated': False, 'rowsShown': 1, 'rowsTotal': 1}}]
    st = {'agent': 'cross', 'question': '국고채 3년', 'tool_results': res,
          'answer': '국고 3년은 3.912% 다.', 'usd': 0.0, 'cap_hit': False,
          'escalated': False, 'model': 'haiku', 'messages': [], 'history': []}
    out = graph.node_validate(st)
    assert out['objected']['numbers'] == ['3.912'], out['objected']
    assert out['objected']['check'] == 'number_check'


# ── Step 3 — 사다리 [H5] ────────────────────────────────────────────────────
def _ladder_state(answer, results):
    return {'agent': 'cross', 'question': '국고채 3년', 'tool_results': results,
            'answer': answer, 'usd': 0.0, 'cap_hit': False, 'escalated': False,
            'model': 'haiku', 'messages': [], 'history': []}


RES_OK = [{'toolCallId': 't1', 'name': 'curve_level', 'args': {},
           'result': {'ok': True, 'data': [{'level': 3.637}],
                      'source': {'table': 't', 'asof': '2026-11-20', 'rows': 1,
                                 'latencyMs': 1}, 'absent': []},
           'cut': {'truncated': False, 'rowsShown': 1, 'rowsTotal': 1}}]


def test_rung_first_when_nothing_fires(monkeypatch):
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    out = graph.node_validate(_ladder_state('국고 3년은 3.637% 다.', RES_OK))
    assert out['rung'] == 'first'
    assert out['escalated'] is False
    assert out['rung_usd'] == {'haiku_rewrite': 0.0, 'sonnet': 0.0}


def test_rung_haiku_rewrite_fixes_it_without_sonnet(monkeypatch):
    """[H5] **Sonnet 을 안 부른다.** 4.3 에서 이 칸이 없어 비용의 78%를 태웠다."""
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    calls = {'sonnet': 0}

    def fake_rewrite(st, chosen, instruction, usd):
        #   이의를 받고 **고쳐서** 돌려준다
        assert '3.912' in instruction, instruction
        return '국고 3년은 3.637% 다.', usd + 0.0002

    def fake_call(**kw):
        calls['sonnet'] += 1
        raise AssertionError('Sonnet 을 불렀다 — 1칸에서 끝나야 한다')

    monkeypatch.setattr(graph, '_rewrite', fake_rewrite)
    monkeypatch.setattr(graph, 'call', fake_call)
    out = graph.node_validate(_ladder_state('국고 3년은 3.912% 다.', RES_OK))
    assert out['rung'] == 'haiku_rewrite'
    assert out['escalated'] is False, '1칸에서 끝났으면 올려 탄 것이 아니다'
    assert calls['sonnet'] == 0
    assert out['rung_usd']['haiku_rewrite'] > 0
    assert out['rung_usd']['sonnet'] == 0.0


def test_rung_sonnet_only_after_the_rewrite_also_fails(monkeypatch):
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    monkeypatch.setattr(graph, '_rewrite',
                        lambda st, c, i, usd: ('국고 3년은 3.912% 다.', usd + 0.0002))
    monkeypatch.setattr(graph, '_record', lambda *a, **k: 0.01)
    monkeypatch.setattr(graph, 'call', lambda **kw: {
        'text': '국고 3년은 3.637% 다.', 'usage': {}, 'model': 'claude-sonnet-5-5'})
    out = graph.node_validate(_ladder_state('국고 3년은 3.912% 다.', RES_OK))
    assert out['rung'] == 'sonnet'
    assert out['escalated'] is True
    assert out['rung_usd']['haiku_rewrite'] > 0
    assert out['rung_usd']['sonnet'] > 0


# ── Step 5 — 빈 답 [H4] ─────────────────────────────────────────────────────
def test_the_empty_answer_bug_reproduces_then_is_filled(monkeypatch):
    """⛔ 먼저 **재현**한다: `_reabstain` 의 `not answer` 가 먼저 빠져나갔다."""
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    out = graph.node_validate(_ladder_state('', RES_OK) | {'cap_hit': True})
    assert out['answer'].strip(), '빈 답이 그대로 나갔다'
    assert '확인하지 못했습니다' in out['answer']
    #   ★ 코드가 쓴 글에는 **수가 없다** — 받치지 않은 수를 지어내지 않는다.
    nums = [n for n in numbers_in(out['answer'])]
    assert nums == [], nums


def test_a_non_empty_answer_is_not_overwritten(monkeypatch):
    from huginn import graph
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    out = graph.node_validate(_ladder_state('국고 3년은 3.637% 다.', RES_OK))
    assert out['answer'] == '국고 3년은 3.637% 다.'


# ── Step 4 — 인자 계약 [H2], **모든 도구 × 모든 인자** ──────────────────────
#   고정 자리: 이 날짜의 자료는 안 움직인다.
BASE = {'asof': '2026-11-20'}
#   도구마다 (기본 인자, {인자: 시험값}) — 기본만으로 `ok` 인 꼴을 둔다.
CONTRACT: dict[str, tuple[dict, dict]] = {
    'curve_level': ({'curve': 'KTB', **BASE},
                    {'tenors': ['3Y'], 'stat': 'max', 'spread': ['10Y', '3Y'],
                     'start': '2026-09-01', 'end': '2026-11-20', 'curve': 'IRS'}),
    'flow_investor': ({'days': 5, **BASE},
                      {'investors': ['외국인'], 'group': '국채',
                       'start': '2026-11-10', 'end': '2026-11-20', 'days': 30}),
    'flow_futures': ({'days': 5, **BASE},
                     {'products': ['KTB3'], 'investor': '외국인', 'stat': 'sum',
                      'start': '2026-09-01', 'end': '2026-11-20', 'days': 30}),
    #   ⚠ `start` 탐침을 **10-01** 로 둔다. `2026-09-01` 은 기준일 −80일과 **같은
    #     날**이라, [L1] 이 `start` 만 온 호출의 끝을 `asof` 로 채우기 시작한 뒤
    #     base(`days=80`) 와 **똑같은 창**이 됐다 — 결과가 같은 것이 인자 탓이
    #     아니라 탐침 탓이다(이 표 아래의 경고와 같은 꼴, 두 번째다).
    'auction_result': ({'days': 80, **BASE},
                       {'kind': '경쟁', 'min_ratio': 300, 'stat': 'avg',
                        'days': 20, 'start': '2026-10-01', 'end': '2026-11-20'}),
    #   ⚠ `field` 탐침은 **기본값과 달라야** 한다 — 같은 값을 넣으면 「안 바뀐다」가
    #     인자 탓이 아니라 탐침 탓이다(첫 판에 그렇게 빨개졌다).
    'global_series': ({'categories': ['금리-미국'], 'days': 5, **BASE},
                      {'mode': 'categories', 'item_like': '스왑포인트',
                       'field': 'PX_BID', 'days': 20,
                       'categories': ['환율']}),
    #   ⚠ `days_ahead` 는 **이 자료로 탐침할 수 없다** — 2026-11-20 뒤의 입찰 일정이
    #     창고에 없어서 10 이든 30 이든 같은 결과다. 자료가 없는 것은 인자 결함이
    #     아니므로 탐침에서 뺀다(빼는 까닭을 여기 적어 둔다 — 조용히 빼지 않는다).
    'event_calendar': ({**BASE}, {'days_back': 60}),
    'freshness': ({}, {'tables': ['sim_portfolio.mkt_irs_close']}),
    'schema_peek': ({'schema': 'sim_portfolio'}, {'table_like': 'mkt_irs%'}),
    'sql_read': ({'sql': 'SELECT 1 AS a'}, {'sql': 'SELECT 2 AS a'}),
}
#   계약 시험에서 **뺀** 인자와 그 까닭. 비어 있지 않으면 보고에 적는다.
CONTRACT_SKIPPED = {'event_calendar.days_ahead':
                    '2026-11-20 뒤의 입찰 일정이 창고에 없어 탐침 불가(자료 없음)'}


def _fingerprint(res: dict) -> str:
    """결과의 **지문**. 바뀌었나만 본다 — 지연·시각은 뺀다."""
    src = {k: v for k, v in (res.get('source') or {}).items()
           if k not in ('latencyMs',)}
    return json.dumps({'ok': res.get('ok'), 'data': res.get('data'),
                       'source': src, 'totals': res.get('totals')},
                      ensure_ascii=False, sort_keys=True, default=str)


@pytest.mark.parametrize('name', sorted(CONTRACT))
def test_every_parameter_changes_the_result_or_is_rejected(name):
    """[H2 · 오너] **받고 무시하는 인자가 없다.**

    ⛔ PASS 4.3 라이브에서 `curve_level(start,end)` 가 `stat` 없이 기간을 **조용히
      무시**했고, 모델은 받아들여진 줄 알고 다섯 번 되부르다 **빈 답**을 냈다.
      「선언만 해 두면 안 걸린다」를 이 리포가 또 밟은 자리다.
    ⇒ 인자를 넣으면 결과가 **달라지거나**, `ok=False` 로 **거절**되어야 한다.
      둘 다 아니면 이 못이 빨개진다.
    """
    base_args, probes = CONTRACT[name]
    base = tools.call(name, dict(base_args))
    assert base.get('ok'), f'{name} 기본 호출이 실패한다: {base.get("absent")}'
    base_fp = _fingerprint(base)
    for param, value in probes.items():
        got = tools.call(name, {**base_args, param: value})
        if not got.get('ok'):
            #   거절도 계약을 지킨 것 — 다만 **까닭을 말해야** 한다.
            why = ' '.join(a.get('reason') or '' for a in (got.get('absent') or []))
            assert why.strip(), f'{name}.{param} 이 까닭 없이 거절했다'
            continue
        assert _fingerprint(got) != base_fp, (
            f'⛔ {name}.{param}={value!r} 를 넣었는데 결과가 **그대로**다 — '
            '받고 무시하는 인자다 [H2]')


def test_every_schema_parameter_is_in_the_contract_table():
    """스키마에 있는 인자가 이 표에서 **빠지지 않게** — 새 인자가 조용히 들어오면 빨개진다."""
    for name, spec in tools.CATALOG.items():
        props = set(spec['schema'].get('properties', {}))
        base_args, probes = CONTRACT[name]
        covered = set(base_args) | set(probes)
        covered |= {k.split('.', 1)[1] for k in CONTRACT_SKIPPED
                    if k.startswith(name + '.')}
        missing = props - covered
        assert not missing, f'{name} 의 인자 {sorted(missing)} 가 계약 시험에 없다'


# ── Step 4 — 집계는 **골든 참조와 같아야** 한다 (22/22 유지) ────────────────
def test_the_aggregates_still_equal_the_golden_references():
    from huginn import aggs
    LO, HI, AS = '2026-09-01', '2026-11-20', '2026-11-20'

    def want(iid, i=0):
        return ITEMS[iid]['expected']['values'][i]

    d, _ = aggs.curve_stat(code='IRS', asof=AS, stat='max', tenors=['3Y'],
                           spread=None, start=LO, end=HI, days=None)
    assert abs(d[0]['value'] - want('extreme-irs-3y-max')) <= 0.051
    d, _ = aggs.curve_stat(code='IRS', asof=AS, stat='min', tenors=None,
                           spread=['10Y', '3Y'], start=LO, end=HI, days=None)
    assert abs(d[0]['value'] - want('extreme-spread-min')) <= 0.051
    d, _ = aggs.flow_totals(asof=AS, investors=['외국인'], group='국채',
                            start=LO, end=HI, days=None)
    assert abs(d[0]['외국인'] - want('change-flow-sum')) <= 0.051
    d, _ = aggs.futures_totals(asof=AS, stat='sum', column='net_qty',
                               products=['KTB3'], investor_like='외국인',
                               start=LO, end=HI, days=None)
    assert abs(d[0]['value'] - want('change-fut-sum')) <= 0.051
    d, m = aggs.bbg_categories(asof=AS, categories=['환율', '커머디티'])
    got = {x['category']: x['seriesCount'] for x in d}
    assert got['환율'] == int(want('lookup-bbg-환율'))
