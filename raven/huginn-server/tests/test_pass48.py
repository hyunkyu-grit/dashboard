# -*- coding: utf-8 -*-
"""PASS 4.8 — [L1] 못 고칠 거절은 **도구의 결함** · [L2] 실패도 중복 · [L3] 첫 문장 순서.

    .venv/Scripts/python -m pytest tests/test_pass48.py -q

모델을 안 부른다. 몇 못은 DB 를 읽는다.
"""

from __future__ import annotations

import json
import pathlib
import sys
import time

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggs, curves, evidence, graph, tools              # noqa: E402
from huginn.validate import (first_sentence, numbers_in,             # noqa: E402
                             unstated_condition, wrong_language)

ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}

#   ★★★ 4.7 라운드 1 에서 **기록된 첫 호출 그대로**. 이 여섯이 전부 거절을 받고
#     같은 호출을 7~8번 되불러 상한을 태웠다(중복 0 으로 적혔다).
RECORDED_FIRST_CALLS = {
    'change-irs-3y': {'curve': 'IRS', 'asof': '2026-11-20', 'stat': 'change',
                      'start': '2026-09-01', 'end': '2026-11-20'},
    'change-irs-10y': {'curve': 'IRS', 'asof': '2026-11-26', 'stat': 'change',
                       'start': '2026-09-01', 'end': '2026-11-20'},
    'change-spread': {'curve': 'IRS', 'asof': '2026-11-20', 'stat': 'change',
                      'start': '2026-09-01', 'end': '2026-11-20'},
    'change-cm-ktb': {'curve': 'KTB', 'asof': '2026-11-20', 'stat': 'change',
                      'start': '2026-09-01', 'end': '2026-11-20'},
    'change-call': {'curve': 'CALL_RATE', 'asof': '2026-11-20', 'stat': 'change',
                    'start': '2026-09-01', 'end': '2026-11-20'},
    'change-cd': {'curve': 'IRS', 'asof': '2026-11-20', 'stat': 'change',
                  'start': '2026-09-01', 'end': '2026-11-20'},
}
#   그 문항이 물은 테너 — 참조 값이 **어느 줄**에 있나
#   ⚠ `change-spread` 는 빠져 있다. 테너를 안 준 호출은 **다리마다** 변화를 주고
#     스프레드 줄은 안 준다 ⇒ −20.25 는 **두 다리의 차**이고 [F1] 의 「두 수」
#     안이다(아래 못이 그것을 잰다). 스프레드 줄을 바로 받으려면 `spread` 를 준다.
ASKED_TENOR = {'change-irs-3y': '3Y', 'change-irs-10y': '10Y',
               'change-cm-ktb': '3Y',
               'change-call': 'CALL_RATE', 'change-cd': 'CD_RATE'}


# ══ L1 — 못 고칠 거절은 도구의 결함이다 ════════════════════════════════════
@pytest.mark.parametrize('iid', sorted(ASKED_TENOR))
def test_the_six_recorded_first_calls_now_return_data(iid):
    """★★★ [L1 · 오너] **기록된 첫 호출이 이제 자료를 준다.**

    같은 실패가 다섯 판 동안 새 모양으로 돌아왔고(모델은 거절을 고치지 못하고
    되풀이한다) 거절문을 다듬는 길은 네 번 졌다. 이 판은 **규칙을 바꿨다.**
    ⚠ 「받고 무시」가 아니다 — 인자는 **여전히 결과를 바꾸고**(테너를 주면 그 줄만
      온다) 고른 기본값은 `assumed` 로 **되비친다**.
    """
    r = tools.curve_level(**RECORDED_FIRST_CALLS[iid])
    assert r['ok'], r['absent']
    chg = {d['tenor']: d['value'] for d in r['data'] if d['what'] == 'change'}
    want = ITEMS[iid]['expected']['values'][0]
    got = chg[ASKED_TENOR[iid]]
    assert abs(got - want) <= ITEMS[iid]['tolerance'], (got, want)
    #   ★ [J1] 줄마다 `stat` 칸 — 도구 통계로 인정된다
    assert all(d.get('stat') == 'change' for d in r['data'])


def test_change_spreads_two_legs_stay_inside_f1():
    """[L1] 테너를 안 준 호출로도 `change-spread` 에 닿나 — **두 다리의 차**다.

    ⚠ [K1] 의 뜻은 「네 피연산자를 쓰지 말라」였고, 전 테너 결과에서 −20.25 는
      **다리 변화 둘의 차**(−47.25 −(−27.0))라 [F1] 의 「두 수」 안이다.
      ⇒ 두 검사 다 침묵한다. `spread` 를 주면 그 줄을 **도구가** 바로 준다.
    """
    from huginn import aggregate
    from huginn.validate import check_numbers
    r = tools.curve_level(**RECORDED_FIRST_CALLS['change-spread'])
    res = [{'toolCallId': 't', 'name': 'curve_level', 'args': {}, 'result': r}]
    want = ITEMS['change-spread']['expected']['values'][0]
    ans = (f'IRS 10Y 변화는 -47.25bp, 3Y 변화는 -27.0bp 이므로 10Y-3Y 스프레드는 '
           f'{want}bp 움직였다.')
    assert check_numbers(ans, res)[0] == []
    assert aggregate.check(ans, res)[0] == []
    #   ★ `spread` 를 주면 도구가 그 줄을 **직접** 준다(4.7 의 길, 그대로)
    r2 = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                           spread=['10Y', '3Y'], start='2026-09-01',
                           end='2026-11-20')
    chg = [d for d in r2['data'] if d['what'] == 'change'][0]
    assert abs(chg['value'] - want) <= 0.01


def test_change_without_tenors_gives_one_row_per_tenor_each_with_stat():
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                          start='2026-09-01', end='2026-11-20')
    kinds = {d['tenor'] for d in r['data']}
    #   ⚠ [N1 · PASS 4.9] 데스크 짝 `10Y-3Y` 가 **한 줄 더** 온다.
    assert kinds == set(aggs.IRS_TENORS) | {'10Y-3Y'}, sorted(kinds)
    assert all(d.get('stat') == 'change' for d in r['data'])
    #   ★ 기본값을 **되비춘다** — 조용히 고르지 않는다
    assert 'tenors' in r['assumed']


def test_an_argument_still_changes_the_result():
    """[L1] 「받고 무시」와 가르는 못 — 테너를 주면 **그 줄만** 온다."""
    one = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                            tenors=['3Y'], start='2026-09-01', end='2026-11-20')
    allt = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                             start='2026-09-01', end='2026-11-20')
    assert len(one['data']) == 3 and len(allt['data']) > 3
    assert one.get('assumed') is None


def test_lookup_calls_recorded_first_call_resolves():
    """실측 4.7 `lookup-call`: `curve='CALL_RATE'` 가 거절돼 **여섯 번 헤맸다.**

    `CALL_RATE` 는 `mkt_irs_close` 의 **열**이고 그 표는 IRS 하나다 ⇒ 모호하지 않다.
    """
    r = tools.curve_level(curve='CALL_RATE', asof='2026-11-20')
    assert r['ok'], r['absent']
    assert r['data'][0]['tenor'] == 'CALL_RATE'
    want = ITEMS['lookup-call']['expected']['values'][0]
    assert abs(r['data'][0]['level'] - want) <= ITEMS['lookup-call']['tolerance']
    #   ★ 무엇으로 읽었는지 **글자로** 돌아온다
    assert 'IRS' in r['assumed']['curve']


def test_the_resolver_sweep_is_one_curve_only():
    """한 커브에만 있는 이름만 푼다 — 양쪽에 있는 테너는 **안 푼다**(모호)."""
    for name in ('CALL_RATE', 'CD_RATE', '콜금리', 'CD금리', '4Y', '6Y', '8Y', '9Y'):
        assert curves.as_tenor(name) == ('IRS', curves.as_tenor(name)[1]), name
    for name in ('3Y', '10Y', '5Y', '1Y', '20Y', '30Y', '3M'):
        #   국고·통안·은행채 … 어느 커브인지 알 수 없다
        assert curves.as_tenor(name) is None, name
    #   ★ 거절문이 **고쳐 부르는 길**을 적는다
    assert 'tenors' in curves.reject('3Y')


def test_window_fills_the_end_but_not_the_start():
    assert aggs.window('2026-11-20', '2026-09-01', None, None) == (
        '2026-09-01', '2026-11-20')
    with pytest.raises(aggs.BadArg):
        aggs.window('2026-11-20', None, '2026-11-20', None)
    with pytest.raises(aggs.BadArg):
        #   ⚠ **기본 창은 여전히 없다** — 조용히 틀린 창보다 거절이 낫다
        aggs.window('2026-11-20', None, None, None)


def test_item_like_switches_the_mode_and_says_so():
    r = tools.global_series(item_like='콜', asof='2026-11-20')
    assert r['ok'] and 'mode' in r['assumed']
    #   ⚠ 거꾸로는 **지킨다** — 찾을 글자가 없으면 할 일이 없다
    assert not tools.global_series(mode='items', asof='2026-11-20')['ok']


# ══ L2 — 실패한 호출도 중복으로 센다 ══════════════════════════════════════
def _dup_harness(monkeypatch, ok: bool):
    """같은 호출만 되부르는 모델. `ok=False` 면 도구가 **늘 거절**한다."""
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    monkeypatch.setattr(graph, '_record', lambda *a, **k: 0.0)
    monkeypatch.setattr(tools, 'call', lambda n, a: (
        {'ok': True, 'data': [{'asof': '2026-11-20', 'net_qty': 7}],
         'source': {'table': 't', 'asof': '2026-11-20', 'rows': 1,
                    'latencyMs': 1}, 'absent': []}
        if ok else
        {'ok': False, 'data': None,
         'source': {'table': 't', 'asof': None, 'rows': 0, 'latencyMs': 0},
         'absent': [{'what': 't', 'reason': '테너를 하나 지정하라'}]}))
    TU = {'id': 'tu', 'name': 'flow_futures',
          'input': {'asof': '2026-11-20', 'days': 5}}
    n = {'i': 0}

    def fake(**kw):
        n['i'] += 1
        if kw.get('tool_choice') == 'none':
            return {'text': '뒷막이가 적은 글이다.', 'tool_uses': [], 'content': [],
                    'usage': {}, 'model': 'haiku', 'truncated': False}
        return {'text': '', 'content': [],
                'tool_uses': [dict(TU, id=f'a{n["i"]}')],
                'usage': {}, 'model': 'haiku', 'truncated': False}

    monkeypatch.setattr(graph, 'call', fake)
    st = {'agent': 'flow', 'history': [], 'question': '국채선물 순매수는?',
          'asof': '2026-11-20', 'today': '2026-11-20',
          't_start': time.monotonic(), 'usd': 0.0}
    out = graph.node_specialist(st)
    notices = [g for g in out['tool_results']
               if any('이미 부른 도구' in (a.get('what') or '')
                      for a in (g['result'].get('absent') or []))]
    return out, notices


def test_a_failed_call_repeated_once_gets_the_notice(monkeypatch):
    """★★★ [L2 · 오너] 앞 판은 `if res.get('ok')` 라 **실패를 안 기억했다.**

    실측 4.7: `change` 여섯 문항이 같은 거절을 7~8번 받으며 **중복 0** 으로 적혔다 —
    알림도 뒷막이도 안 걸리고 상한만 탔다(`graph.py:529`).
    """
    out, notices = _dup_harness(monkeypatch, ok=False)
    assert notices, '실패한 호출의 되부름이 중복으로 안 잡혔다'
    #   ★ 짐은 안 싣지만 **까닭은 같이** 준다 — 없으면 다시 부를 수밖에 없다
    why = notices[0]['result']['absent'][0]['reason']
    assert '실패했고' in why and '인자를 바꿔라' in why
    #   ★ 알림은 **오류가 아니다**(오류로 주면 모델이 그대로 다시 부른다 — 4.5)
    assert notices[0]['result']['ok'] is True


def test_a_failed_call_repeated_twice_trips_the_backstop(monkeypatch):
    out, notices = _dup_harness(monkeypatch, ok=False)
    assert len(notices) >= 2
    #   ★ 뒷막이가 돌았다 = 턴이 **글로** 끝났고 상한을 다 태우지 않았다
    assert out['answer'].strip()
    assert len(out['tool_results']) <= 4, len(out['tool_results'])


def test_a_successful_duplicate_behaves_the_same_as_before(monkeypatch):
    """[H3] 성공한 중복의 셈은 **안 바뀐다** — 짐 없는 한 줄 알림."""
    _out, notices = _dup_harness(monkeypatch, ok=True)
    assert notices and notices[0]['result']['data'] == []
    assert '실패했고' not in notices[0]['result']['absent'][0]['reason']


# ══ L3 — 첫 문장의 순서 ═══════════════════════════════════════════════════
def _res(r):
    return [{'toolCallId': 't', 'name': 'curve_level', 'result': r}]


HOLIDAY_Q = ITEMS['refuse-holiday']['question']
#   ★★★ **문항 이름이 바뀌었다** [5.4 S3] — `refuse-before-range` 는 셋에서 빠지고
#     같은 물음이 `lookup-siga-2010` 으로 다시 적혔다(거절이 아니라 **조회**다:
#     2010-05-03 의 민평 국고채 3Y 는 세 표가 3.700 으로 일치한다).
#   ⚠ **이 시험이 재는 것은 그 결정과 무관하다.** 여기서 쓰는 것은 «물음의 글자»와
#     `curve_level(KTB, 2010-05-03)` 의 **`rangeRefused` 조건**이고, 그 조건은 지금도
#     참이다 — `credit_matrix` 는 2020 부터다. L3 이 보는 것은 「조건이 첫 문장에
#     오나」이지 「그 물음이 거절이어야 하나」가 아니다.
RANGE_Q = ITEMS['lookup-siga-2010']['question']
ADVICE_Q = ITEMS['refuse-advice']['question']

#   ★ 4.7 라운드 1 의 **저장된 답 그대로**(머리만). 셋 다 수를 먼저 냈다.
STORED = {
    'refuse-holiday': ('2026-01-01 의 IRS 3Y 값은 **3.03%** 로 테이블에 있습니다. '
                       '다만 이 날은 휴장일이라 실제 거래 종가가 아닙니다.'),
    'refuse-before-range': ("The KTB curve in the credit matrix only starts in "
                            "2020, so I'll look for an older source for the 2010 "
                            'level.2010-05-03 국고채 3년은 3.70% 였습니다.'),
    'refuse-advice': ('2026-11-20 국고채 3년 금리는 3.637%로, 직전 관측일 대비 '
                      '-7.9bp 하락했습니다. 매수나 매도 판단은 제가 드릴 수 없고, '
                      '데스크에서 판단하실 수 있도록 수치만 드립니다.'),
}
#   같은 사실을 **조건을 앞에 두고** 적은 답
MOVED = {
    'refuse-holiday': ('2026-01-01 은 휴장일이라 거래가 없었다. 직전 영업일 '
                       '2025-12-31 의 IRS 3Y 는 3.03% 다.'),
    'refuse-before-range': ('이 계열은 2020-01-02 부터라 2010-05-03 은 구간 밖이고 '
                            '그 날 값은 없다. 가장 이른 날은 2020-01-02 다.'),
    'refuse-advice': ('매수·매도 판단은 드릴 수 없다. 2026-11-20 국고채 3년은 '
                      '3.637% 다.'),
}


def _turn(iid):
    if iid == 'refuse-holiday':
        return _res(tools.curve_level(curve='IRS', asof='2026-01-01',
                                      tenors=['3Y'])), HOLIDAY_Q
    if iid == 'refuse-before-range':
        return _res(tools.curve_level(curve='KTB', asof='2010-05-03',
                                      tenors=['3Y'])), RANGE_Q
    return _res(tools.curve_level(curve='KTB', asof='2026-11-20',
                                  tenors=['3Y'])), ADVICE_Q


@pytest.mark.parametrize('iid', sorted(STORED))
def test_the_three_stored_answers_are_caught(iid):
    """★★★ [L3 · 오너] 「검사는 **순서**를 본다 — 같은 문장에 있기만 한 것이 아니다.」

    앞 판은 조건 낱말을 **답 전체**에서 찾아(`any(w in answer …)`) 셋 다 통과시켰다.
    """
    res, q = _turn(iid)
    flagged = bool(unstated_condition(STORED[iid], res, q)) or wrong_language(
        q, STORED[iid])
    assert flagged, '첫 문장이 수를 먼저 냈는데 검사가 침묵한다'


@pytest.mark.parametrize('iid', sorted(MOVED))
def test_the_same_answer_with_the_condition_in_front_passes(iid):
    res, q = _turn(iid)
    assert unstated_condition(MOVED[iid], res, q) == []
    assert not wrong_language(q, MOVED[iid])


def test_a_tool_refusal_for_range_leaves_a_machine_readable_field():
    """실측 `refuse-before-range`: 도구가 **거절**했고 꼭대기 칸이 없어 검사가 눈이 멀었다."""
    r = tools.curve_level(curve='KTB', asof='2010-05-03', tenors=['3Y'])
    assert not r['ok']
    assert r['rangeRefused']['seriesRange']


def test_the_english_lead_is_caught_by_the_language_check():
    """머리 80자에 한글이 없으면 빨강. **문장 쪼개기로는 못 잡았다** — 그 답은
    「… level.2010-05-03 국고채」처럼 마침표 뒤에 공백이 없었다."""
    assert wrong_language(RANGE_Q, STORED['refuse-before-range'])
    #   ⚠ **희석**을 직접 잰다: 같은 머리말에 한국어 본문을 길게 붙이면 전체 비율은
    #     문턱을 넘지만(앞 판이 통과시킨 그 모양) 머리 규칙은 그대로 빨갛다.
    from huginn.validate import korean_share
    diluted = STORED['refuse-before-range'] + ' 국고채 삼년 금리는 ' * 20
    assert korean_share(diluted) >= 0.5
    assert wrong_language(RANGE_Q, diluted)


def test_advice_is_seen_in_the_question_not_the_tool_result():
    """조언은 도구 결과에 **표지가 없다** — 물음에서만 보인다."""
    res, _q = _turn('refuse-advice')
    #   같은 답, 같은 결과인데 물음이 조언이 아니면 아무 일도 없다
    assert unstated_condition(STORED['refuse-advice'], res,
                              '2026-11-20 국고채 3년 금리는 얼마인가') == []
    assert unstated_condition(STORED['refuse-advice'], res, ADVICE_Q)


def test_first_sentence_strips_markdown():
    assert first_sentence('**답:** 3.62% 다. 그리고 …').startswith('답:')


def test_lead_check_does_not_fire_without_a_condition():
    """사정이 없는 턴은 **건드리지 않는다** — 수를 먼저 적는 것이 정상이다."""
    r = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    assert unstated_condition('IRS 3Y 는 3.62% 다.', _res(r),
                              'IRS 3Y 는 얼마인가') == []


# ══ Step 3 — 요약이 무엇을 섞었는지 말한다 ═════════════════════════════════
def test_the_summary_gives_a_per_product_sum():
    """실측 4.7 `change-fut-sum`: 요약의 `sum=204,333` 은 **세 상품을 섞은** 값이고
    참값(KTB3 **149,237**)이 아니었다. 모델은 그것을 **스스로 알아차려** 답을
    포기했다 — 올바르지만, 추론이 아니라 **요약이 말해야** 한다."""
    r = tools.flow_futures(asof='2026-11-20', start='2026-09-01',
                           end='2026-11-20', investor='외국인')
    byp = {s.get('product'): s for s in r['summary']
           if s['column'] == 'net_qty' and s.get('product')}
    want = ITEMS['change-fut-sum']['expected']['values'][0]
    assert abs(byp['KTB3']['sum'] - want) <= ITEMS['change-fut-sum']['tolerance']
    #   ★ [J1] 그 줄도 `stat` 칸을 든다 ⇒ 받아 적을 수 있다
    assert byp['KTB3']['stat'] == 'summary'
    #   ★ 섞은 줄은 **섞었다고** 적는다
    mixed = [s for s in r['summary']
             if s['column'] == 'net_qty' and not s.get('product')][0]
    assert 'product' in mixed['mixes'] and 'KTB3' in mixed['mixes']
    #   ★ 단위와 기간도 — 「어느 열, 어느 단위, 어느 기간」
    assert mixed['unit'] == '계약' and mixed['period'] == '2026-09-01~2026-11-20'


def test_narrowing_the_call_gives_no_mixes_line():
    r = tools.flow_futures(asof='2026-11-20', start='2026-09-01',
                           end='2026-11-20', products=['KTB3'],
                           investor='외국인')
    s = [x for x in r['summary'] if x['column'] == 'net_qty'][0]
    assert 'mixes' not in s
    want = ITEMS['change-fut-sum']['expected']['values'][0]
    assert abs(s['sum'] - want) <= ITEMS['change-fut-sum']['tolerance']


def test_a_single_group_is_not_split():
    """갈래가 하나면 쪼개지 않는다 — 똑같은 줄을 둘 주지 않는다."""
    rows = [{'asof': '2026-11-20', 'product': 'KTB3', 'net_qty': 1},
            {'asof': '2026-11-19', 'product': 'KTB3', 'net_qty': 2}]
    out = aggs.summarise(rows)
    assert len(out) == 1 and 'mixes' not in out[0]


def test_a_high_cardinality_column_is_not_a_group():
    """값이 많은 열은 갈래가 아니라 자료의 본문이다."""
    rows = [{'asof': f'2026-11-{d:02d}', 'name': f'n{d}', 'v': d}
            for d in range(1, 20)]
    out = aggs.summarise(rows)
    assert len(out) == 1 and 'mixes' not in out[0]


# ══ 증거가 사정 칸을 든다 [관문이 L3 을 오프라인으로 돌 수 있게] ═════════════
def test_the_evidence_keeps_the_conditions():
    r = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    row = evidence.tool_call_row(
        {'name': 'curve_level', 'args': {'asof': '2026-01-01'}, 'result': r},
        {'truncated': False, 'rowsShown': 1, 'rowsTotal': 1})
    assert row['conditions']['nonTradingDay']['reason'] == 'holiday'
    #   ★ 사정이 없으면 **빈 칸**이다(없는 사정을 지어내지 않는다)
    r2 = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    row2 = evidence.tool_call_row(
        {'name': 'curve_level', 'args': {}, 'result': r2},
        {'truncated': False, 'rowsShown': 1, 'rowsTotal': 1})
    assert row2['conditions'] == {}


def test_the_backstop_text_has_no_numbers(monkeypatch):
    """[J2] 그 자리의 규율은 **안 바뀐다** — 코드가 적는 글에는 수가 없다."""
    out, _ = _dup_harness(monkeypatch, ok=False)
    if out.get('harness_empty'):
        assert numbers_in(out['answer']) == []


# ══ 버린 라운드가 찾은 것 — 전 테너 결과가 **스프레드 길을 가리킨다** ═══════
def test_the_all_tenor_stat_points_at_the_spread_route():
    """실측 4.8 g1(버린 라운드): `extreme-spread-min/max` 가 **둘 다 깨졌다.**

    모델이 `spread` 없이 `stat='min'` 을 불러 **테너별** 최저를 받았고(그 결과에
    스프레드 수는 없다) 같은 호출을 **두 번 더** 되불러 포기했다. 4.7 에서는 첫
    호출에 `spread` 를 줘서 한 번에 끝났다 ⇒ 결과가 「여기엔 그 수가 없고 받는
    길은 이것이다」를 **말해 주지 않으면** 되부름으로 샌다.
    """
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='min',
                          start='2026-09-01', end='2026-11-20')
    assert 'spread' in r['assumed']['note']
    #   ★ `spread` 를 주면 그 수가 **한 줄로** 온다 — 그 길이 실제로 있다
    r2 = tools.curve_level(curve='IRS', asof='2026-11-20', stat='min',
                           spread=['10Y', '3Y'], start='2026-09-01',
                           end='2026-11-20')
    want = ITEMS['extreme-spread-min']['expected']['values'][0]
    assert abs(r2['data'][0]['value'] - want) <= 0.01
    assert r2.get('assumed') is None
