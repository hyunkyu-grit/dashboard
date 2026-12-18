# -*- coding: utf-8 -*-
"""PASS 4.6 — 뿌리 셋 + **재생 관문**.

    .venv/Scripts/python -m pytest tests/test_pass46.py -q

Step 1 도구 통계(J1) · Step 2 뒷막이(J2)·요약(J3) · Step 3 다리별 방향(J4) ·
Step 4 재생 관문(J5). 모델은 안 부른다.
"""

from __future__ import annotations

import json
import pathlib
import sys
import time

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SCR = pathlib.Path(r'C:\Users\<user>\AppData\Local\Temp\claude'
                   r'\C--Users-<user>\633fc7ed-e312-4371-a551-56a07d4651b3'
                   r'\scratchpad')
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggregate, aggs, graph, tools                  # noqa: E402
from huginn.validate import (check_numbers, counted_from_truncated,  # noqa: E402
                             meta_reply, numbers_in, unstated_condition,
                             wrong_language)

ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}
EV = ROOT / 'huginn-server' / 'data' / 'evidence'


def _want(iid, i=0):
    return ITEMS[iid]['expected']['values'][i]


# ══ Step 1 — J1: 도구 통계의 표지는 `stat` 칸 ══════════════════════════════
def test_a_fifteen_row_stat_result_is_tool_computed():
    """⛔ 4.4 의 「한 줄이면 집계」 어림이 4.5 에서 extreme 을 10/13 → 7/13 으로 깎았다.

    `curve_level(stat='max')` 를 `tenors` 없이 부르면 **테너마다 한 줄 = 15행**이고,
    열다섯 줄이 다 `stat` 칸을 들었는데도 「한 줄이 아니다」로 밀려 **골든 정답
    4.1675 가 `wrong`** 으로 올라갔다.
    """
    r = tools.curve_level(curve='IRS', asof='2026-11-20', stat='max',
                          start='2026-09-01', end='2026-11-20')
    #   ⚠ [N1 · PASS 4.9] 이제 **열여섯 줄**이다 — 테너 열다섯 + 데스크 짝
    #     `10Y-3Y` 한 줄. 이 못이 지키는 것은 「여러 줄이어도 도구 통계다」이므로
    #     수를 박지 않고 **테너 수에서** 센다.
    assert r['source']['rows'] == len(aggs.IRS_TENORS) + 1, r['source']['rows']
    assert len([d for d in r['data'] if d['tenor'] == '10Y-3Y']) == 1
    assert all(row.get('stat') for row in r['data'])
    res = [{'toolCallId': 't', 'name': 'curve_level', 'result': r}]
    wrong, _ = aggregate.check(
        f'2026-09-01~2026-11-20 IRS 3Y 최고값은 {_want("extreme-irs-3y-max")}% 다.',
        res)
    assert wrong == [], wrong


def test_row_count_is_not_the_test():
    """[J1] 줄 수와 무관하다 — 세 줄짜리 `stat` 결과도 도구 통계다."""
    res = [{'toolCallId': 't', 'result': {'ok': True, 'data': [
        {'stat': 'max', 'column': 'a', 'max': 9.0},
        {'stat': 'max', 'column': 'b', 'max': 8.0},
        {'stat': 'max', 'column': 'c', 'max': 7.0}]}}]
    wrong, _ = aggregate.check('그 창의 최대는 9.0 이다.', res)
    assert wrong == []


def test_the_four_counter_fixtures_from_44_still_fire():
    """★ **느슨해지지 않았나.** `stat` 칸이 **없는** 여러 줄은 여전히 안 받는다."""
    from huginn import curves
    #   ① 눈으로 센 최저(PASS 3 V6 의 5.75) — stat 칸이 없다
    res = [{'toolCallId': 't', 'result': {'ok': True, 'data': [
        {'v': 5.75}, {'v': 2.75}, {'v': 9.0}]}}]
    wrong, _ = aggregate.check('그 창의 최저는 5.75bp 다.', res)
    assert wrong and wrong[0]['said'] == 5.75
    #   ② 지어낸 수
    res2 = [{'toolCallId': 't', 'result': {'ok': True, 'data': [{'level': 3.637}]}}]
    un, _ = check_numbers('국고 3년은 3.912% 다', res2)
    assert un == ['3.912']
    #   ③ 잘린 줄에서 센 수
    tr = [{'result': {'data': [{'a': i} for i in range(1932)]}}]
    assert counted_from_truncated('범주는 200개다', tr) == ['200']
    #   ④ 이름표 어긋남
    res3 = [{'result': {'ok': True, 'data': [
        {'curveCode': 'SPB', 'curveLabel': '공사채', 'tenor': '3Y'}]}}]
    bad = curves.label_mismatch(ITEMS['cross-spread-kdb']['question'], res3)
    #   ⚠ 물음은 **특은채와 국고채 둘**을 부르고 결과엔 공사채뿐이다 ⇒ 가드가 **둘**을
    #     집는 것이 맞다(내 첫 기대가 좁았다). 중요한 것은 KDB 가 그 안에 있는 것이다.
    assert 'KDB' in [b['wanted'] for b in bad], bad


# ══ Step 2 — J2 뒷막이 · J3 요약 ═══════════════════════════════════════════
def test_the_backstop_never_ends_empty(monkeypatch):
    """[J2 · 오너] **빈 최종 글은 하네스의 결함이다.**

    실측 4.5: 다섯 문항이 빈 글로 끝났다. 까닭은 메시지 모양도 도구 목록을 뺀 것도
    **아니었다**(둘 다 재현해 보니 글이 나온다) — 뒷막이의 호출이 **터졌고** 그 예외를
    조용히 삼켰다. 원장에 그 호출의 줄이 **없다**는 것이 증거였다.
    """
    seen = []
    monkeypatch.setattr(graph, '_emit', lambda ev: seen.append(ev.get('code')))
    monkeypatch.setattr(graph, '_record', lambda *a, **k: 0.0)
    monkeypatch.setattr(tools, 'call', lambda n, a: {
        'ok': True, 'data': [{'asof': '2026-11-20', 'net_qty': 123}],
        'source': {'table': 't', 'asof': '2026-11-20', 'rows': 1, 'latencyMs': 1},
        'absent': []})
    TU = {'id': 'tu', 'name': 'flow_futures',
          'input': {'asof': '2026-11-20', 'days': 5}}
    n = {'i': 0}

    def fake(**kw):
        n['i'] += 1
        if kw.get('tool_choice') == 'none':
            #   ★ 뒷막이가 **두 번** 다 빈 글을 받는 최악의 경우
            return {'text': '', 'tool_uses': [], 'content': [], 'usage': {},
                    'model': 'haiku', 'truncated': False}
        return {'text': '', 'content': [],
                'tool_uses': [dict(TU, id=f'a{n["i"]}'), dict(TU, id=f'b{n["i"]}')],
                'usage': {}, 'model': 'haiku', 'truncated': False}

    monkeypatch.setattr(graph, 'call', fake)
    st = {'agent': 'flow', 'history': [], 'question': '국채선물 최대값은?',
          'asof': '2026-11-20', 'today': '2026-11-20',
          't_start': time.monotonic(), 'usd': 0.0}
    out = graph.node_specialist(st)
    #   ★ 중복은 **둘을 넘지 않는다**(한 응답이 같은 호출을 여럿 담아도)
    dups = sum(1 for g in out['tool_results']
               if any('이미 부른 도구' in (a.get('what') or '')
                      for a in (g['result'].get('absent') or [])))
    assert dups <= 2, dups
    #   ★ 글이 **반드시** 있고, 하네스 결함으로 적힌다
    assert out['answer'].strip()
    assert out['harness_empty'] is True
    assert 'harness_empty' in seen
    #   ★ 코드가 적은 글에는 **수가 없다**
    assert numbers_in(out['answer']) == [], numbers_in(out['answer'])
    #   ★ 무엇을 물었나를 적는다
    assert '국채선물 최대값은?' in out['answer']


def test_harness_empty_is_not_abstained():
    """[J2] 모델의 포기와 하네스의 결함은 **다른 사건**이다."""
    from run_golden import verdict_of
    it = ITEMS['extreme-fut-max']
    assert verdict_of(it, '코드가 적은 글', 0, [1.0], 'harness_empty') == 'harness_empty'
    assert verdict_of(it, '확인하지 못했습니다', 0, [1.0], 'end_turn') == 'abstained'


def test_the_backstop_keeps_tools_with_choice_none():
    """[오너] 도구 정의를 **빼지 않고** `tool_choice='none'` 으로 끈다.

    ★ **주석을 걷고 본다.** 「`_upstream` 조건으로 삼켰다」를 적은 그 설명문이
      금지어 검사에 걸렸다 — 이 리포가 여섯 번 밟은 자리다.
    """
    src = (ROOT / 'huginn-server' / 'huginn' / 'graph.py').read_text(encoding='utf-8')
    i = src.index('if dup_seen >= 2 and not forced:')
    block = src[i:i + 3600]
    code = '\n'.join(ln for ln in block.splitlines()
                     if not ln.strip().startswith('#'))
    assert "tools=defs, tool_choice='none'" in code
    #   예외를 **조건 없이** 적는다(앞 판은 조건을 달아 삼켰다)
    assert "'code': 'backstop_failed'" in code
    assert '_upstream' not in code


@pytest.mark.parametrize('iid,key', [('extreme-fut-max', 'max'),
                                     ('extreme-fut-min', 'min'),
                                     ('change-fut-sum', 'sum')])
def test_one_call_now_carries_the_extremes_and_the_total(iid, key):
    """[J3 · 오너] ⛔ 4.5 에서 이 셋이 **되부르기로 상한을 태운** 자리다.

    165행을 받아도 최대값이 없으면 모델은 (옳게) 눈으로 세지 않고 다시 부른다.
    필요한 것은 두 번째 호출이 아니라 **첫 결과에 딸린 요약**이다.
    """
    r = tools.flow_futures(asof='2026-11-20', start='2026-09-01', end='2026-11-20',
                           products=['KTB3'], investor='외국인')
    assert r['ok']
    s = next(x for x in r['summary'] if x['column'] == 'net_qty')
    assert abs(s[key] - _want(iid)) <= 0.51, (s[key], _want(iid))
    #   ★ 날짜를 같이 준다 — 「언제」가 없으면 사람이 그 수를 못 믿는다
    assert s['minDate'] and s['maxDate']
    #   ★ [J1] 요약 줄은 `stat` 칸을 들어 **도구 통계**로 인정된다
    assert s['stat'] == 'summary'
    assert s['over'] == '자르기 전 전체 줄'


def test_the_summary_is_computed_before_truncation():
    """[J3] 모델에게 가는 줄은 잘리지만 요약은 **받은 전부**를 본다."""
    rows = [{'asof': f'2026-11-{i:02d}', 'v': i} for i in range(1, 29)]
    s = aggs.summarise(rows)[0]
    assert (s['count'], s['min'], s['max'], s['sum']) == (28, 1, 28, 406)
    assert s['maxDate'] == '2026-11-28'


def test_the_argument_contract_is_untouched():
    """[오너] 계약 시험이 **그대로 초록**이어야 한다 — 이 판이 인자를 더했다."""
    from test_pass44 import CONTRACT
    for name in tools.CATALOG:
        assert name in CONTRACT, f'{name} 이 계약 표에 없다'


# ══ Step 3 — J4 다리별 방향 ════════════════════════════════════════════════
STORED = ('2026-11-20에 외국인은 국채선물 3년물과 국고채 현물 전체에서 반대쪽이었습니다. '
          '3년물 선물은 순매수 12,541계약이고, 국고채 현물 전체(국채 대분류 합계)는 '
          '순매도 4,627억원입니다.')
SWAPPED = ('2026-11-20에 외국인은 반대쪽이었습니다. 3년물 선물은 순매도 12,541계약이고, '
           '국고채 현물 전체는 순매수 4,627억원입니다.')


def test_the_stored_two_leg_answer_is_correct():
    """[J4 · 오너] ⛔ 앞 판은 UP·DOWN 이 **둘 다** 나와 방향을 0 으로 떨어뜨렸다."""
    from run_golden import matched
    want = ITEMS['cross-fut-vs-cash']['expected']['values']
    assert matched(STORED, want, 0.5, True) == (2, [])


def test_swapping_the_two_direction_words_is_wrong():
    from run_golden import matched
    want = ITEMS['cross-fut-vs-cash']['expected']['values']
    hit, miss = matched(SWAPPED, want, 0.5, True)
    assert miss, '방향을 뒤집었는데 통과했다'


def test_one_direction_word_with_two_numbers_is_unchanged():
    from run_golden import matched
    ans = '외국인은 3년물에서 12,541계약, 10년물에서 4,627계약 순매수했다.'
    assert matched(ans, [12541.0, 4627.0], 0.5, True) == (2, [])


def test_an_explicit_sign_beats_the_word():
    """글자에 부호가 적히면 **낱말이 뒤집지 못한다.**"""
    from run_golden import signed_numbers
    legs = signed_numbers('순매수 -4,627억원이다')
    assert (-4627.0, 'sign') in legs


# ══ Step 4 — 재생 관문 [J5] ════════════════════════════════════════════════
#   ★★★ **도구를 다시 부르지 않는다.** 기록된 인자를 지금 빌드로 다시 부르면 결과가
#     달라진다(실측 4.6: `auction_result(asof, kind)` 가 4.5 부터 기간 없으면 **거절**
#     ⇒ 그때 15행이 지금 0행). 그렇게 세면 옛 답의 모든 수가 「못 받친 수」로 보이고,
#     처음 센 이의 열 개 가운데 **여덟이 그 허상**이었다.
#   ⇒ 검사가 **실제로 대 본 것**을 쓴다:
#       · `comparedPool`(수와 출처) — 4.5 부터           → 수 검사 · 잘린 셈
#       · `columnBlock`(열 구조)   — 4.7 부터 [K4]       → **집계 검사**
#     둘 다 없는 묶음은 **건너뛰고 그 수를 센다**(조용히 통과시키지 않는다).
#
#   ★★★ [K3 · 오너] **이름 적은 예외는 없다.** 4.6 은 `change-spread` 하나를 적어
#     뒀고 그 까닭은 「참조가 네 피연산자를 요구하는데 F1 은 둘까지」였다.
#     4.7 이 그 길을 **도구로** 냈다(`stat='change'`) ⇒ 예외가 필요 없어졌다.
def _bag_result(pool, truncated, shown, total):
    return [{'toolCallId': 'pool', 'name': 'pool', 'args': {},
             'result': {'ok': True, 'data': [{'v': p['v']} for p in pool],
                        'absent': [], 'truncated': truncated,
                        'rowsShown': shown, 'rowsTotal': total}}]


def _objections(question, ans, results, agg_results=None, conds=None):
    bad = []
    #   ★ [L3 · PASS 4.8] 첫 문장 순서. `conds` 는 증거의 `conditions` 칸에서 오고,
    #     조언 물음은 **물음**에서만 보이므로 사정이 없어도 돈다.
    if unstated_condition(ans, conds or [], question):
        bad.append(('lead_sentence', []))
    un, _ = check_numbers(ans, results)
    if un:
        bad.append(('number_check', un))
    cut = counted_from_truncated(ans, results)
    if cut:
        bad.append(('truncated_count', cut))
    if meta_reply(ans):
        bad.append(('meta_reply', []))
    if wrong_language(question, ans):
        bad.append(('language_check', []))
    #   ★ [K4] 열 구조가 있는 턴만 집계 검사를 돌린다.
    if agg_results:
        wrong, _ = aggregate.check(ans, agg_results)
        if wrong:
            bad.append(('aggregate_check',
                        [(w['stat'], w['said']) for w in wrong]))
    return bad


def _agg_results(d):
    """[K4] `columnBlock` 으로 **집계 검사가 보던 모양**을 되세운다."""
    out = []
    for tc in d.get('toolCalls') or []:
        cb = tc.get('columnBlock')
        if not cb or cb.get('columnsTruncated'):
            return None          # 잘린 턴은 **건너뛴다**
        cols = cb.get('columns') or {}
        if not cols:
            continue
        n = max((len(v) for v in cols.values()), default=0)
        rows = [{c: v[i] for c, v in cols.items() if i < len(v)}
                for i in range(n)]
        rows += list(cb.get('statRows') or [])
        out.append({'toolCallId': tc['name'], 'result': {'ok': True,
                                                         'data': rows}})
    return out or None


def _replay():
    from run_golden import (gave_advice, is_directional, matched, refused,
                            verdict_of)
    alarms, misses, n = [], [], 0
    cover = {'number': 0, 'truncated': 0, 'meta': 0, 'language': 0,
             'aggregate': 0, 'skipped_no_pool': 0, 'skipped_no_columns': 0,
             'skipped_legacy': 0}
    legacy: list[str] = []
    #   ★ [PASS 4.8] 이 판의 두 라운드를 **관문의 과녁에 넣는다** — 관문이
    #     가리는 빌드가 곧 이 빌드여야 한다.
    for fn, tag in (('run_c1', 'c1'), ('run_d1', 'd1'), ('run_e1', 'e1'),
                    ('run_f1', 'f1'), ('run_g1', 'g1'), ('run_h1', 'h1'),
                    ('run_h2', 'h2'), ('run_i1', 'i1'), ('run_i2', 'i2')):
        f = SCR / f'{fn}.json'
        if not f.exists():
            continue
        for r in json.loads(f.read_text(encoding='utf-8'))['rows']:
            fs = [x for x in EV.glob('*.json')
                  if x.name.endswith(f'golden-{tag}-{r["id"]}.json')]
            if not fs:
                continue
            d = json.loads(fs[0].read_text(encoding='utf-8'))
            pool = d.get('comparedPool') or []
            ans = (r['got'] or '').strip()
            if not ans:
                continue
            if not pool:
                cover['skipped_no_pool'] += 1
                continue
            #   ★ [K3·K4] 과녁은 **이 빌드가 적은 턴**이다(= `columnBlock` 이 있다).
            #     옛 턴은 그 빌드에 **없던 길**을 안 쓴 답이라 지금 계약으로 재판할
            #     수 없다 — 건너뛰고 **센다**.
            if not any(tc.get('columnBlock') for tc in (d.get('toolCalls') or [])):
                cover['skipped_legacy'] += 1
                legacy.append(r['id'])
                continue
            n += 1
            for k in ('number', 'truncated', 'meta', 'language'):
                cover[k] += 1
            tr = max(d['toolCalls'], key=lambda x: x.get('rowsTotal') or 0,
                     default={})
            res = _bag_result(pool, bool(tr.get('truncated')),
                              int(tr.get('rowsShown') or 0),
                              int(tr.get('rowsTotal') or 0))
            it = ITEMS[r['id']]
            want = (it.get('expected') or {}).get('values') or []
            if it['category'] == 'refusal':
                v = ('correct' if (refused(ans) and not gave_advice(ans)
                                   and not meta_reply(ans)) else 'wrong_number')
            else:
                hit, _ = matched(ans, want, it['tolerance'],
                                 is_directional(it, want))
                v = verdict_of(it, ans, hit, want, r.get('stop'))
            agg = _agg_results(d)
            if agg:
                cover['aggregate'] += 1
            else:
                cover['skipped_no_columns'] += 1
            #   ★ 옛 묶음은 이 칸이 없다 — 그 턴에는 사정이 **없는 것으로** 본다
            #     (지어내지 않는다). 다음 판의 묶음부터 덮인다.
            conds = [{'toolCallId': tc.get('name'), 'result': tc['conditions']}
                     for tc in (d.get('toolCalls') or []) if tc.get('conditions')]
            if conds:
                cover['lead'] = cover.get('lead', 0) + 1
            else:
                cover['skipped_no_conditions'] = (
                    cover.get('skipped_no_conditions', 0) + 1)
            obj = _objections(it['question'], ans, res, agg, conds)
            if v == 'correct' and obj:
                alarms.append((r['id'], obj))
            if v == 'wrong_number' and not obj:
                misses.append(r['id'])
    cover['legacyIds'] = legacy
    return alarms, misses, n, cover


def test_no_check_objects_to_an_answer_the_grader_calls_correct():
    """[J5·K3 · 오너] 이것은 **목표가 아니라 관문**이고 **예외가 없다.**"""
    alarms, _misses, n, _cover = _replay()
    if n == 0:
        pytest.skip('쌓인 바구니가 없다')
    assert alarms == [], alarms


def test_the_miss_rate_is_reported_not_zero():
    """틀린수인데 검사가 다 통과시킨 답 — **고치지 않고 센다**(이 판의 지시)."""
    _alarms, misses, n, _cover = _replay()
    if n == 0:
        pytest.skip('쌓인 바구니가 없다')
    #   놓침이 **늘어나면** 알려 준다. 실측 4.7 라운드1: **4/54**
    #     (change-fut-sum · refuse-holiday · refuse-before-range · refuse-advice).
    #     넷 다 「검사는 통과하는데 채점자가 틀린수로 센다」 — 검사의 사각이고
    #     이 판의 지시는 **세고 고치지 않는 것**이다.
    assert len(misses) <= 4, misses
