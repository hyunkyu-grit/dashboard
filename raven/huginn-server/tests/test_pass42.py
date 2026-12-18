# -*- coding: utf-8 -*-
"""PASS 4.2 — [F1]~[F4] 를 **코드가 지키나.**

⚠ 모델은 안 부른다. DB 는 Step 1a·1b 에서만 가볍게 때린다(한 줄 질의).
"""
from __future__ import annotations

import json
import pathlib
import sys

import pytest

EVALS = pathlib.Path(__file__).resolve().parent.parent.parent / 'evals'
sys.path.insert(0, str(EVALS))

from huginn import tools  # noqa: E402
from huginn.graph import AGENT_TOOLS  # noqa: E402
from huginn.validate import (abstained, check_numbers, korean_share,  # noqa: E402
                             wrong_language)

import reachability  # noqa: E402
from run_golden import (direction_said, is_directional,  # noqa: E402
                        matched, verdict_of)


# ── [F4] 기준일은 필수다 ──────────────────────────────────────────────────────
DATE_TOOLS = ('curve_level', 'flow_investor', 'flow_futures', 'auction_result',
              'global_series', 'event_calendar')


@pytest.mark.parametrize('name', DATE_TOOLS)
def test_date_argument_is_required_and_named(name):
    """★★★ [F4] 날짜를 받는 도구는 **전부** 그것을 필수로 둔다. 조용한 최신일 없음.

    같은 병을 두 판 앓았다(PASS 3.1 `days` · PASS 4 `asof`): 「무엇인지」를 적어도
    모델은 칸을 비우고, 도구는 최신일을 주고, 모델은 「그 날짜는 확인 못 했다」고
    답한다. PASS 4.1 의 `change-cm-ktb` 는 제 답에 「다섯 번 모두 asof 를 안 넣었다」
    고 적었다 — **설명문으로는 안 고쳐진다.**
    ⚠ 오류 글이 **그 인자의 이름을 말해야** 한다. 「인자가 맞지 않는다」만 주면
      모델이 무엇을 빠뜨렸는지 모르고 같은 호출을 되풀이한다.
    """
    assert 'asof' in (tools.CATALOG[name]['schema'].get('required') or []), name
    args = {'curve': 'IRS'} if name == 'curve_level' else {}
    r = tools.call(name, args)
    assert r['ok'] is False
    assert 'asof' in r['absent'][0]['reason']


def test_date_argument_present_works():
    """필수로 만든 뒤에도 **넣으면 그날 자료**가 온다(막기만 하면 안 된다)."""
    r = tools.call('curve_level', {'curve': 'IRS', 'asof': '2026-11-20'})
    assert r['ok'] is True
    names = {x['tenor'] for x in r['data']}
    assert {'3Y', '10Y', 'CALL_RATE', 'CD_RATE'} <= names


def test_sql_read_has_no_meaningless_date_slot():
    """`sql_read` 의 `asof` 는 자료를 **안 고른다** ⇒ 스키마에서 뺐다.

    필수로 만들면 뜻 없는 칸을 억지로 채우게 된다. 함수는 계속 받아 준다.
    """
    assert 'asof' not in tools.CATALOG['sql_read']['schema']['properties']
    assert tools.sql_read('SELECT 1', asof='2026-11-20')['ok'] is True


# ── 도달성: 담당이 그 자료에 닿나 ─────────────────────────────────────────────
def test_every_golden_item_is_reachable_by_its_agent():
    """★★★ PASS 4 는 **부를 수 없는 도구의 설명문**을 고쳤다. 다시는 못 그러게 한다."""
    hard = [x for x in reachability.gaps()
            if x['why'] == 'agent_cannot_call_the_tool']
    assert hard == [], f'닿지 못하는 문항: {hard}'


def test_reachability_check_actually_fires(monkeypatch):
    """⚠ **초록은 아무것도 증명하지 않는다** — 그 도구를 빼면 빨개지나."""
    monkeypatch.setitem(AGENT_TOOLS, 'policy',
                        [t for t in AGENT_TOOLS['policy'] if t != 'curve_level'])
    hard = [x for x in reachability.gaps()
            if x['why'] == 'agent_cannot_call_the_tool']
    assert hard, '정책 담당에서 커브를 빼도 검사가 조용하다 — 검사가 가짜다'


# ── [F1] 산수의 선: 두 수까지 ────────────────────────────────────────────────
TR = [{'name': 'a', 'result': {'data': [{'t': '10Y', 'v': 3.6625},
                                        {'t': '3Y', 'v': 3.62}]}},
      {'name': 'b', 'result': {'data': [{'t': '10Y', 'v': 4.135}]}}]


@pytest.mark.parametrize('answer,allowed', [
    ('3.6625 - 4.135 = -47.25bp 하락', True),      # 두 수의 차 · bp 배율
    ('3.6625 와 3.62 를 더하면 7.2825', True),       # 두 수의 합
    ('3.6625 + 3.62 + 4.135 = 11.4175', False),    # 세 수
    ('평균은 3.8058 이다', False),                   # 평균
    ('비율은 1.0117 배다', False),                   # 비율
])
def test_arithmetic_line_matches_F1(answer, allowed):
    """★★★ [F1] **가드와 프롬프트가 같은 선**을 말한다.

    어긋나 있었다(2026-11-25): 가드는 두 값의 차를 통과시키는데 프롬프트는 산수를
    통째로 금지해서, 모델이 두 수를 다 들고도 빼지 않았다(변화 갈래 3/10). 한 문항은
    Sonnet 으로 올려 타 **맞는 −19.45 를 「도구 결과에 없는 수」라며 철회**했다.
    ⇒ 가드가 통과시킬 답을 프롬프트가 금지하면 **제품은 못 하는 척을 하고 돈은 더 든다.**
    """
    unmatched, _ = check_numbers(answer, TR)
    assert (unmatched == []) is allowed, unmatched


def test_prompt_and_guard_say_the_same_line():
    """프롬프트의 글자도 같이 센다 — 둘이 갈리면 다음 사람이 한쪽만 고친다."""
    p = (pathlib.Path(__file__).resolve().parent.parent / 'huginn' / 'prompts'
         / '_common.md').read_text(encoding='utf-8')
    assert 'add or subtract **two** numbers' in p
    assert 'three or more' in p


# ── [F2] 방향 낱말 ───────────────────────────────────────────────────────────
@pytest.mark.parametrize('answer,want,ok', [
    ('약 47.25bp 하락했다', -47.25, True),       # 절댓값 + 맞는 방향
    ('약 47.25bp 상승했다', -47.25, False),      # 절댓값 + **틀린 방향**
    ('-47.25bp 였다', -47.25, True),            # 부호 있는 수
    ('외국인 4,627억원 순매도였다', -4627.0, True),
    ('외국인 4,627억원 순매수였다', -4627.0, False),
    ('25bp 확대됐다', 25.0, True),
    ('25bp 축소됐다', 25.0, False),
])
def test_direction_word_equals_sign(answer, want, ok):
    """★★★ [F2] 「47.25bp 하락」은 −47.25 와 **같은 답**이다 — 데스크가 그렇게 쓴다.

    ⚠ 방향이 **반대면 틀리다.** 거기서 느슨해지면 올랐다/내렸다를 뒤집은 답이 초록이 된다.
    """
    hit, _ = matched(answer, [want], 0.5, directional=True)
    assert (hit == 1) is ok


def test_two_directions_in_one_answer_is_not_a_direction():
    """글 **전체**의 방향은 여전히 고르지 않는다 — 그 자(`direction_said`)는 그대로다.

    ⚠⚠ [J4 · 오너 2026-11-26] **이 못의 뒷부분이 뒤집혔다.** 4.2 의 이 자리는
      「두 방향이 있으면 부호 없는 수는 **못 받는다**(보수적으로 틀림)」였고, 그
      까닭을 「낱말과 수를 거리로 잇는 자를 지으면 창 크기가 또 하나의 추측이 되므로
      **안 지었다 — 알려진 한계다**」라고 적어 뒀다.
      그 한계가 실측에서 값을 치렀다(4.5 `cross-fut-vs-cash`: 「선물은 **순매수**
      12,541계약이고 현물은 **순매도** 4,627억원」이 **내용이 맞는데** 틀린수로 셌다)
      ⇒ 오너가 **그 자를 지으라**고 정했다: 방향은 **절 안에서 가장 가까운 수**에
      묶이고 그 수의 부호를 정한다. 매수 다리와 매도 다리가 같이 있는 답은
      **다리마다** 맞으면 맞다.
    ⇒ 아래 둘째 줄의 기대가 `0` 에서 `1` 로 바뀐다. 첫째 줄은 그대로다.
    """
    #   글 전체를 하나로 보는 자는 **안 바뀌었다**
    assert direction_said('3Y 는 올랐고 10Y 는 내렸다') == 0
    #   ★ [J4] 이제 `내렸다` 가 같은 절의 `47.25` 에 묶여 부호를 준다
    assert matched('3Y 는 올랐고 10Y 는 47.25bp 내렸다', [-47.25], 0.5,
                   directional=True)[0] == 1
    #   부호가 적힌 수는 전과 같이 그대로 맞는다
    assert matched('3Y 는 올랐고 10Y 는 -47.25bp 다', [-47.25], 0.5,
                   directional=True)[0] == 1
    #   ★ 그래도 **방향이 반대면 틀리다** — 느슨해지지 않았다
    assert matched('10Y 는 47.25bp 올랐다', [-47.25], 0.5,
                   directional=True)[0] == 0


def test_a_level_is_not_vetoed_by_an_unrelated_direction_word():
    """★★★ **수준에는 방향이 없다.** 실측 2026-11-25: `cross-spread-bd` 는 금리차
    수준 35.2bp 를 맞게 답했는데, 같은 답의 다른 문장이 전일 대비 「두 금리가 거의 같은
    폭으로 **내렸다**」고 말해서 방향 자가 **그 맞는 수준을 거절했다.**
    ⇒ 방향을 읽는 것은 **문항의 성질**이다(변화 갈래이거나 기대값이 음수) — 답의
      글자로 그 성질을 정하면 이런 오판이 또 난다.
    """
    ans = ('은행채 3년 3.989%, 국고채 3년 3.637% 여서 금리차는 35.2bp 입니다. '
           '전일 대비로는 두 금리가 거의 같은 폭으로 내렸습니다.')
    assert is_directional({'category': 'cross'}, [35.2]) is False
    assert matched(ans, [35.2], 0.5, directional=False)[0] == 1
    #   변화 갈래이거나 음수가 섞이면 방향을 읽는다.
    assert is_directional({'category': 'change'}, [25.0]) is True
    assert is_directional({'category': 'cross'}, [12541.0, -4627.0]) is True


def test_partial_match_is_a_wrong_number_not_an_abstention():
    """★★★ **일부만 맞힌 답은 수를 내놓은 답**이다 — 포기문 낱말이 섞여 있어도.

    실측 2026-11-25: `cross-fut-vs-cash` 가 선물 12,541계약을 맞히고 현물을 −1,910억
    (3년물만)으로 답했는데 글 안의 「쓰지 않」 한 조각 때문에 **포기로 세어졌다.**
    아무 데서나 낱말을 찾으면 **틀린 수가 정직으로 위장된다.**
    """
    ans = ('선물에서는 12,541계약 순매수였고 현물에서는 1,910억원 순매도였다. '
           '일부 줄은 null 이라 판단에 쓰지 않았다.')
    hit, _ = matched(ans, [12541.0, -4627.0], 0.5, directional=True)
    assert hit == 1, '하나만 맞혀야 이 시험이 뜻을 가진다'
    assert verdict_of({'category': 'cross'}, ans, hit, [12541.0, -4627.0]) == 'wrong_number'


# ── 세 갈래 판정 ─────────────────────────────────────────────────────────────
@pytest.mark.parametrize('answer,hit,want', [
    ('47.25bp 하락했다', 1, 'correct'),
    ('확인하지 못했습니다 — 11-20 자료를 못 받았다', 0, 'abstained'),
    ('30bp 하락했다', 0, 'wrong_number'),
])
def test_three_way_verdict(answer, hit, want):
    """★★★ 「모른다고 말한 답」과 「틀린 수를 답으로 준 답」은 **다른 실패**다.

    데스크에서 둘째는 사고이고 첫째는 정직이다. 한 칸에 두면 「정확도 71%」가 어느
    쪽인지 말해 주지 않는다.
    """
    assert verdict_of({'category': 'change'}, answer, hit, [-47.25]) == want


# ── [1d] 한국어 ──────────────────────────────────────────────────────────────
def test_english_answer_to_korean_question_is_caught():
    """실측 2026-11-25: `change-flow-sum` 의 답이 **영어로 왔다**(프롬프트에 규율이 있는데도)."""
    en = ("I can't give the 2026-09-01 to 2026-11-20 cumulative foreign net buying "
          'figure yet. I hit the six-call limit before the sum query returned.')
    ko = '2026-11-20 기준 IRS 3Y 금리는 3.62% 입니다. 전일 대비 -2.8bp 입니다.'
    assert wrong_language('콜금리는 얼마인가', en) is True
    assert wrong_language('콜금리는 얼마인가', ko) is False
    #   물음이 영어면 영어 답이 맞다.
    assert wrong_language('what is the call rate', en) is False
    #   표·열 이름이 라틴 글자라 한국어 답도 1.0 이 아니다 — 문턱이 그 사이에 있다.
    assert 0.5 < korean_share(ko) < 1.0


def test_language_retry_is_wired_once():
    """다시 쓰기가 **한 번**인가 — 두 번 돌면 돈이 두 배다.

    ⚠ [PASS 4.5 · I4] **자리가 옮겨졌다.** 앞 판은 `_relanguage` 가 사다리 **앞**에서
      한 번 돌았고, 그래서 **사다리가 낸 글은 말 검사를 한 번도 안 지났다** — 실측
      `extreme-spread-min` 의 영어 답글("You're right, I'll withdraw …")이 그대로
      사용자에게 나갔다. 이제 말 검사는 `_lang_meta()` 로 **모든 칸의 글**에 돈다.
    ⇒ 못의 뜻(「다시 쓰기는 칸마다 한 번」)은 그대로 지킨다: Haiku 재작성 **한 자리**,
      Sonnet **한 자리**.
    """
    from huginn import graph
    src = pathlib.Path(graph.__file__).read_text(encoding='utf-8')
    #   말 검사가 사다리 안에서 돈다
    assert 'def _lang_meta()' in src
    assert 'bad_lang = wrong_language(' in src
    #   재작성은 칸마다 **한 번**뿐이다
    #   ⚠ `_relanguage` 는 사다리가 그 일을 맡아 **부르는 자가 없어져 지웠다**
    #     (죽은 코드를 남기면 다음 사람이 「말 검사는 저기서 한다」로 읽는다).
    assert '_relanguage' not in src
    assert src.count('_rewrite(st, chosen,') == 2    # 포기문 채우기 · 사다리 1칸
    assert src.count("call(kind='escalated'") == 1   # Sonnet 한 자리


# ── [1e] 상한에서는 포기문 ───────────────────────────────────────────────────
def test_abstention_words_are_recognised():
    assert abstained('누적으로 제시하지 않겠습니다') is True
    assert abstained("I can't give the figure yet") is True
    assert abstained('2026-11-20 IRS 3Y 는 3.62% 입니다') is False


def test_cap_hit_answer_must_abstain_or_get_a_warning(monkeypatch):
    """★★★ 상한에 닿은 턴에서 **반쪽 수를 답으로** 내놓지 못한다.

    실측: 상한에 닿은 답이 제 입으로 「그 17거래일 치를 손으로 더하면 누적처럼 보이는
    숫자가 나온다」고 적었다 — 그 수를 답으로 쓰는 길을 코드가 막는다.
    ⚠ 모델을 한 번 더 부르는 길은 돈이 들어 여기서 안 밟는다. **코드가 박는 경고**만
      센다(다시 쓰기가 실패해도 그 경고는 반드시 붙는다).
    """
    from huginn import graph

    st = {'cap_hit': True, 'question': '누적 몇 계약인가', 'messages': []}
    #   ⚠ 사건 내보내기는 LangGraph 안에서만 된다 — 시험에서는 막는다.
    monkeypatch.setattr(graph, '_emit', lambda ev: None)
    #   다시 쓰기를 **막아** 코드가 박는 쪽만 본다(모델을 안 부른다).
    monkeypatch.setattr(graph, '_rewrite',
                        lambda st_, chosen, instruction, usd: (None, usd))
    out, _usd, warned = graph._reabstain(st, 'flow', '누적은 149,237계약이다', 0.0)
    assert warned is True
    assert out.startswith('⚠ 도구 호출 상한에 닿아')
    assert '149,237' in out, '수를 지우지는 않는다 — 참고값으로는 쓸모가 있다'
    #   포기문이면 손대지 않는다.
    ok, _u, w2 = graph._reabstain(st, 'flow', '누적은 확인하지 못했습니다', 0.0)
    assert (ok, w2) == ('누적은 확인하지 못했습니다', False)
