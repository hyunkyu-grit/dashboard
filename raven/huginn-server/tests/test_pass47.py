# -*- coding: utf-8 -*-
"""PASS 4.7 — [K1] 두 날짜의 변화를 **도구가** 셈한다 · [K4] 증거가 열 구조를 든다.

    .venv/Scripts/python -m pytest tests/test_pass47.py -q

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

from huginn import aggregate, aggs, evidence, tools              # noqa: E402
from huginn.validate import check_numbers                        # noqa: E402

ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}

CHANGE_ARGS = dict(curve='IRS', asof='2026-11-20', stat='change',
                   spread=['10Y', '3Y'], start='2026-09-01', end='2026-11-20')


# ══ K1 — 도구가 두 날짜의 값과 변화를 준다 ═════════════════════════════════
def test_the_tool_returns_both_dates_and_the_change():
    """[K1 · 오너] ⛔ 이 길이 없어서 4.6 이 **측정을 못 하고 멈췄다.**

    `change-spread` 의 참조 **−20.25bp** 는 「두 날짜의 스프레드를 각각 구해 다시
    뺀다」 = **네 피연산자**이고 [F1] 은 **둘**까지다 ⇒ 모델이 직접 뽑으면 수 검사가
    **반드시** 이의를 건다. F1 을 넓히는 대신 **도구가** 셈한다.
    """
    r = tools.curve_level(**CHANGE_ARGS)
    assert r['ok'], r['absent']
    by = {d['what']: d for d in r['data']}
    assert abs(by['start']['value'] - 24.5) <= 0.01, by['start']
    assert abs(by['end']['value'] - 4.25) <= 0.01, by['end']
    want = ITEMS['change-spread']['expected']['values'][0]
    assert abs(by['change']['value'] - want) <= 0.01, (by['change'], want)
    #   ★ 날짜를 **실제로 쓴 날**로 되비춘다
    assert by['start']['asofDate'] == '2026-09-01'
    assert by['end']['asofDate'] == '2026-11-20'
    #   ★ [J1] 세 줄 다 `stat` 칸을 들어 도구 통계로 인정된다
    assert all(d['stat'] == 'change' for d in r['data'])


def test_an_answer_from_that_result_raises_no_objection():
    """받아 적은 답에는 **아무 이의도** 없다."""
    r = tools.curve_level(**CHANGE_ARGS)
    res = [{'toolCallId': 't', 'name': 'curve_level', 'args': CHANGE_ARGS,
            'result': r}]
    ans = ('IRS 10Y-3Y 스프레드는 2026-09-01 +24.5bp 에서 2026-11-20 +4.25bp 로 '
           '-20.25bp 움직였다(축소).')
    un, _ = check_numbers(ans, res)
    assert un == [], un
    wrong, _ = aggregate.check(ans, res)
    assert wrong == [], wrong


def test_deriving_it_from_four_raw_yields_is_still_objected_to():
    """★★★ **F1 이 그대로 서 있나.** 도구가 그 줄을 안 줬으면 −20.25 는 못 받친 수다."""
    raw = [{'toolCallId': 't1', 'name': 'curve_level',
            'result': {'ok': True, 'data': [{'tenor': '10Y', 'level': 4.135},
                                            {'tenor': '3Y', 'level': 3.89}]}},
           {'toolCallId': 't2', 'name': 'curve_level',
            'result': {'ok': True, 'data': [{'tenor': '10Y', 'level': 3.6625},
                                            {'tenor': '3Y', 'level': 3.62}]}}]
    un, _ = check_numbers('스프레드는 24.5bp 에서 4.25bp 로 -20.25bp 움직였다.', raw)
    assert '-20.25' in un, un


def test_change_without_two_dates_is_refused_with_the_combination():
    """[H2] 받고 무시하지 않는다 — **쓸 수 있는 짝**을 말하고 거절한다."""
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                          spread=['10Y', '3Y'])
    assert not r['ok']
    why = r['absent'][0]['reason']
    assert 'start' in why and 'end' in why and 'change' in why


def test_change_without_tenors_now_returns_every_tenor():
    """★★★ [L1 · 오너 PASS 4.8] **이 못이 뒤집혔다.**

    4.7 은 테너가 없으면 거절했다. 실측 4.7: 모델이 그 거절문을 **읽고도**
    (`change-irs-3y` 답: 「… 테너를 하나 지정하라고 했는데, 제가 보낸 호출에
    `tenors` 인자를 넣지…」) 같은 호출을 **일곱 번** 되불러 상한을 태웠다 —
    change 열 문항 중 여섯이 그 모양이었다.
    ⇒ [L1] 「모델이 고칠 수 없는 거절은 **도구의 결함**이다.」 뜻이 분명하므로
      (`stat='max'` 는 이미 전 테너를 준다) 전 테너를 주고 `assumed` 로 되비춘다.
    """
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                          start='2026-09-01', end='2026-11-20')
    assert r['ok'], r['absent']
    assert r['assumed']['tenors']
    chg = {d['tenor']: d['value'] for d in r['data'] if d['what'] == 'change'}
    assert len(chg) >= 13, sorted(chg)
    #   4.7 에서 깨진 넷이 **한 호출에** 다 있다
    assert abs(chg['3Y'] - (-27.0)) <= 0.01
    assert abs(chg['10Y'] - (-47.25)) <= 0.01
    assert abs(chg['CD_RATE'] - 25.0) <= 0.01
    assert abs(chg['CALL_RATE'] - 1.8) <= 0.01
    assert all(d.get('stat') == 'change' for d in r['data'])


def test_change_also_works_on_a_single_tenor():
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='change',
                          tenors=['3Y'], start='2026-09-01', end='2026-11-20')
    assert r['ok'], r['absent']
    by = {d['what']: d for d in r['data']}
    #   3Y 는 3.89% → 3.62% ⇒ −27.0bp (도구가 셈한다)
    assert by['change']['unit'] == 'bp'
    assert abs(by['change']['value']
               - (by['end']['value'] - by['start']['value']) * 100) <= 0.01


def test_the_description_mentions_the_route():
    """모델이 **그 길이 있다는 것을 알아야** 한다 — 설명문 한 줄."""
    desc = tools.CATALOG['curve_level']['desc']
    assert 'change' in desc and '변화' in desc
    enum = tools.CATALOG['curve_level']['schema']['properties']['stat']['enum']
    assert 'change' in enum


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
    un, _ = check_numbers('국고 3년은 3.912% 다', res2)
    assert un == ['3.912']
    #   ③ 이름표
    res3 = [{'result': {'ok': True, 'data': [{'curveCode': 'SPB', 'tenor': '3Y'}]}}]
    assert 'KDB' in [b['wanted'] for b in curves.label_mismatch(
        ITEMS['cross-spread-kdb']['question'], res3)]
    #   ④ 하루치 길은 안 깨졌다
    r = tools.curve_level(curve='IRS', asof='2026-11-20', tenors=['3Y'])
    assert r['ok'] and r['data'][0]['level'] == 3.62


# ══ K4 — 증거가 집계 검사가 쓰는 열 구조를 든다 ═════════════════════════════
def test_the_evidence_keeps_the_column_structure():
    """[K4 · 오너] 4.6 의 관문은 집계 검사를 **못 돌렸다** — 열별 값이 없었다."""
    r = tools.flow_futures(asof='2026-11-20', start='2026-09-01',
                           end='2026-11-20', products=['KTB3'], investor='외국인')
    cb = evidence.column_block(r)
    assert 'net_qty' in cb['columns']
    assert len(cb['columns']['net_qty']) == r['source']['rows']
    assert cb['columnsTruncated'] is False
    #   ★ 요약 줄(=[J1] 의 표지)도 같이 담긴다
    assert any(s.get('stat') == 'summary' for s in cb['statRows'])


def test_a_long_column_is_marked_truncated_not_silently_cut():
    """잘렸으면 **그렇게 적는다** — 관문이 그 턴을 건너뛰고 센다."""
    big = {'ok': True, 'data': [{'v': i} for i in range(evidence.COLUMN_VALUES + 50)]}
    cb = evidence.column_block(big)
    assert cb['columnsTruncated'] is True
    assert len(cb['columns']['v']) == evidence.COLUMN_VALUES


def test_the_tool_call_row_carries_it():
    r = tools.curve_level(**CHANGE_ARGS)
    row = evidence.tool_call_row(
        {'name': 'curve_level', 'args': CHANGE_ARGS, 'result': r},
        {'truncated': False, 'rowsShown': 3, 'rowsTotal': 3})
    assert row['columnBlock']['statRows']
    assert row['absent'] == [] or isinstance(row['absent'][0], dict)


# ══ K3 — 관문에 이름 적은 예외가 없다 ══════════════════════════════════════
def test_the_gate_has_no_exception_list():
    """[K3 · 오너] `GATE_KNOWN` 이 **사라졌다.**"""
    src = (HERE / 'test_pass46.py').read_text(encoding='utf-8')
    code = '\n'.join(ln for ln in src.splitlines()
                     if not ln.strip().startswith('#'))
    assert 'GATE_KNOWN' not in code, '예외 목록이 남아 있다'
    assert 'assert alarms == []' in code, '관문이 0 을 요구하지 않는다'


def test_the_gate_counts_what_it_skips():
    """건너뛴 것을 **센다** — 조용히 버리지 않는다."""
    sys.path.insert(0, str(HERE))
    import test_pass46 as T
    _a, _m, _n, cover = T._replay()
    assert 'skipped_legacy' in cover and 'skipped_no_pool' in cover
    assert isinstance(cover.get('legacyIds'), list)
