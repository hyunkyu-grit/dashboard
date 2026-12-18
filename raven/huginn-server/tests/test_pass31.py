# -*- coding: utf-8 -*-
"""PASS 3.1 — 집계 검사(Item 3) · 프롬프트 길이 맞추기(Item 2) · 장부(Item 4).

⚠ 라이브 DB 도 모델도 **안 부른다.** 전부 고정물이다 — 돈이 안 든다.
"""
from __future__ import annotations

import json

import pytest

from huginn import aggregate, ledger, mask
from huginn.graph import SHRINK_ROWS, _shrink_tool_results

# ─────────────────────────────────────────────────────────────────────────────
#   Item 3 — 극값·집계 주장
# ─────────────────────────────────────────────────────────────────────────────

#   ★★★ PASS 3 의 V6 **실제 사례**. 2026-11-24 의 커브 답이 쓴 SQL 을 다시 돌려 얻은
#     열 그대로다(`prove_hand_check.py` 와 같은 수). 답은 「10영업일 최저 5.75bp」라
#     적었고 실제 최저는 **2.75bp** 였다 — 그 답이 두 문장 앞에서 스스로 적은 값이다.
V6_SPREADS = [2.75, 4.25, 4.50, 7.00, 7.75, 6.75, 8.75, 5.25, 5.75, 5.75]
V6_RESULT = [{
    'toolCallId': 'tc_v6',
    'name': 'sql_read',
    'result': {
        'ok': True,
        'data': [{'irs_date': f'2026-11-{10 + i:02d}', 'spread_bp': v}
                 for i, v in enumerate(V6_SPREADS)],
        'source': {'table': 'sim_portfolio.mkt_irs_close', 'asof': '2026-11-23',
                   'rows': 10, 'latencyMs': 14},
        'absent': [],
    },
}]


def test_v6_case_is_caught():
    """★★★ PASS 3 가 놓친 그 문장을 **잡는다.**

    `check_numbers` 는 이것을 **원리상 못 잡는다** — 5.75 는 자료에 실재하므로 「도구
    결과에 있나」로는 조용하다. 이 자는 **「그 주장이 참인가」**를 묻는다.
    """
    answer = ('최근 10영업일 안에서는 11/13의 8.75bp가 최고였고 '
              '11/10의 5.75bp가 최저였습니다.')
    wrong, unverified = aggregate.check(answer, V6_RESULT)
    said = {w['said'] for w in wrong}
    assert 5.75 in said, (wrong, unverified)
    #   같은 문장의 「최고 8.75」는 **참이다** — 참인 것까지 빨개지면 사람이 가드를 끈다.
    assert 8.75 not in said, wrong


def test_check_numbers_cannot_catch_it():
    """왜 새 자가 필요한가 — **옛 자는 조용하다**를 시험으로 못 박는다."""
    from huginn.validate import check_numbers
    answer = '10영업일 최저는 5.75bp 였습니다.'
    unmatched, _ = check_numbers(answer, V6_RESULT)
    assert '5.75' not in unmatched, '옛 자가 잡았다면 이 시험의 전제가 바뀐 것이다'


@pytest.mark.parametrize('answer,bad', [
    ('기간 최고는 5.75bp 였습니다.', 5.75),
    ('평균은 8.75bp 였습니다.', 8.75),
    ('최소값은 8.75bp 입니다.', 8.75),
])
def test_other_true_positives(answer, bad):
    """최고·평균·최소 — 자료에 **있는 수**를 엉뚱한 통계로 부르면 잡힌다.

    ⚠ 「자료에 **없는** 수」는 이 자의 몫이 아니다 — 그건 `check_numbers` 가 잡는다.
      첫 판 시험은 「평균 2.00」을 틀림으로 기대했는데 2.00 은 자료에 없다 ⇒
      「확인 못 함」이 맞다. **가드가 아니라 내 기대가 틀렸다.**
    """
    wrong, _ = aggregate.check(answer, V6_RESULT)
    assert bad in {w['said'] for w in wrong}, (answer, wrong)


#   ★★★ 헛울림이 없어야 한다. PASS 3 에서 헛울리는 가드가 질문 하나 비용의 **88%** 를
#     태웠다(테너에 붙은 조사 · 창 크기 말 · 종목코드 조각). **돈을 태우는 가드는 꺼진다.**
@pytest.mark.parametrize('answer', [
    #   ① 참인 최고
    '기간 최고는 8.75bp 였습니다.',
    #   ② 참인 최저
    '기간 최저는 2.75bp 였습니다.',
    #   ③ 참인 평균 (10개의 평균 = 5.85)
    '평균은 5.85bp 입니다.',
    #   ④ 극값 낱말이 아예 없는 문장 — 수가 많아도 조용해야 한다
    '11-23 기준 3년물은 3.5925%, 10년물은 3.620% 이고 차는 2.75bp 입니다.',
    #   ⑤ 극값 낱말은 있지만 **수가 없는** 문장 — 주장이 아니다
    '기간 최저가 언제였는지는 도구가 계산해 주지 않아 적지 않았습니다.',
    #   ⑥ 창 크기 말이 수처럼 보이는 자리 — `10영업일` 의 10 은 figure 가 아니다
    '최근 10영업일 구간에서 최고는 8.75bp 였습니다.',
    #   ⑦ 자료에 아예 없는 수 — 이건 `check_numbers` 의 몫이고 여기서는 **확인 못 함**이다
    '최고는 123.45bp 였습니다.',
])
def test_no_false_alarms(answer):
    wrong, _ = aggregate.check(answer, V6_RESULT)
    assert wrong == [], (answer, wrong)


#   ★★★ **헛울린 라이브 답 전체** (2026-11-24). 이 답의 수는 전부 SQL 의 `MIN/MAX/AVG`
#     가 셈한 **올바른 값**인데 첫 판 검사가 올려 타게 해 **$0.049** 를 태웠다
#     (질문 하나 비용 $0.0566 의 87% · `unverifiedAggregates` 는 9 였다).
#     까닭: 「최고」가 든 문장의 **모든 수**를 그 주장으로 봤다 — 종목코드 조각까지.
#   ⇒ 주장은 낱말 **옆**에 있다. 멀리 있는 수는 곁가지다.
LIVE_ANSWER = (
    '최근 60일(입찰일 2026-09-25~2026-11-24) 응찰률이 가장 높았던 종목은 3년물 '
    '국고03625-2912(2026-11-09 경쟁입찰)로 321.3%였습니다. 가장 낮았던 종목은 '
    '물가채 물가01125-3606(2026-10-08 경쟁입찰)으로 143.0%였습니다.\n'
    '- **낮은 쪽:** 최저 다음은 50년물 국고04625-7609(2026-11-13)로 160.0%였습니다. '
    '그다음은 30년 국고04500-5609 교환발행(2026-11-17)의 192.3%, 같은 종목 '
    '경쟁입찰(2026-11-03)의 196.8%입니다.\n'
    '- **높은 쪽:** 최고 다음은 10년물 국고04250-3606(2026-11-16)으로 304.4%였고, '
    '3년물 국고03500-2906(2026-11-09)이 303.0%였습니다.\n'
    '- **전체:** 응찰률이 집계된 20건의 평균은 251.78%였습니다.'
)
#   그 답이 받은 도구 결과 — SQL 이 창 함수로 최소·최대·평균을 같이 냈다.
LIVE_RATES = [143.0, 160.0, 192.3, 196.8, 251.78, 303.0, 304.4, 321.3]
LIVE_RESULT = [{
    'toolCallId': 'tc_live',
    'name': 'sql_read',
    'result': {
        'ok': True,
        'data': [{'응찰률': v, '최소': 143.0, '최대': 321.3, '평균': 251.78,
                  '건수': 20} for v in LIVE_RATES],
        'source': {'table': 'infomax_API.ktb_auction_result', 'asof': '2026-11-24',
                   'rows': 20, 'latencyMs': 19},
        'absent': [],
    },
}]


def test_live_false_alarm_does_not_repeat():
    """★★★ 라이브에서 **$0.049 를 태운** 헛울림이 다시 나면 빨개진다.

    이 답의 수는 전부 SQL 이 셈한 올바른 값이다 ⇒ **틀림 0건**이어야 한다.
    ⚠ 「확인 못 함」도 적게 나와야 한다 — 그 수가 크면 검사가 열·창을 못 집고 있다는
      뜻이고, 그 상태로 두면 다음 사람이 이 자를 끈다.
    """
    wrong, unverified = aggregate.check(LIVE_ANSWER, LIVE_RESULT)
    assert wrong == [], wrong
    assert len(unverified) <= 1, unverified


def test_live_answer_with_a_real_error_is_still_caught():
    """그래도 **진짜 틀린 극값**은 잡는다 — 조여서 눈이 멀면 안 된다."""
    #   ⚠ 「가장 높았던 종목은 … 로 321.3%」는 수가 낱말에서 **멀다**(종목코드와 날짜가
    #     사이에 있다) ⇒ 설계상 주장으로 안 센다. 붙은 꼴로 심어야 이 자를 겨눈다.
    bad = LIVE_ANSWER + ' 기간 최대는 304.4%였습니다.'
    wrong, _ = aggregate.check(bad, LIVE_RESULT)
    assert any(w['said'] == 304.4 for w in wrong), wrong


def test_unverified_is_not_a_failure():
    """못 가르면 **틀렸다고 하지 않는다** — 「확인 못 함」으로 적고 넘어간다."""
    wrong, unverified = aggregate.check('최고는 123.45bp 였습니다.', V6_RESULT)
    assert wrong == []
    assert unverified and unverified[0]['said'] == 123.45


def test_no_tool_results_means_silence():
    """도구 결과가 없으면 **아무 말도 하지 않는다.** 셈할 자료가 없다."""
    assert aggregate.check('최저는 1.0 이다.', []) == ([], [])


# ─────────────────────────────────────────────────────────────────────────────
#   Item 2 — 천장을 넘을 때 **도구 결과부터** 줄인다
# ─────────────────────────────────────────────────────────────────────────────

def _big_messages(rows: int) -> list[dict]:
    res = {'ok': True,
           'data': [{'d': f'2026-11-{i % 28 + 1:02d}', 'v': i * 1.5} for i in range(rows)],
           'source': {'table': 't', 'asof': '2026-11-24', 'rows': rows, 'latencyMs': 1},
           'absent': []}
    return [
        {'role': 'user', 'content': '앞 턴 질문'},
        {'role': 'assistant', 'content': '앞 턴 답'},
        {'role': 'user', 'content': '이번 질문'},
        {'role': 'assistant', 'content': [{'type': 'tool_use', 'id': 'a'}]},
        {'role': 'user', 'content': [{'type': 'tool_result', 'tool_use_id': 'a',
                                      'content': json.dumps(res, ensure_ascii=False)}]},
    ]


def test_shrink_cuts_rows_and_says_so():
    """도구 결과가 **줄어들고**, 자른 사실이 `absent` 에 남는다."""
    msgs = _big_messages(5000)
    before = len(json.dumps(msgs, ensure_ascii=False))
    out, cut = _shrink_tool_results(msgs, 50)
    after = len(json.dumps(out, ensure_ascii=False))
    assert cut == 1
    assert after < before / 10, (before, after)
    res = json.loads(out[-1]['content'][0]['content'])
    assert len(res['data']) == 50
    assert any('줄였다' in a['reason'] for a in res['absent']), res['absent']


def test_shrink_ladder_reaches_zero_rows():
    """사다리 끝은 **0줄**이다 — 머리와 `absent` 는 그래도 남는다."""
    msgs = _big_messages(5000)
    for keep in SHRINK_ROWS:
        msgs, _ = _shrink_tool_results(msgs, keep)
    res = json.loads(msgs[-1]['content'][0]['content'])
    assert res['data'] == []
    assert res['source']['table'] == 't', '출처는 버리지 않는다'
    assert res['absent'], '무엇을 못 말하는지는 버리지 않는다'


def test_shrink_keeps_the_question_and_plain_turns():
    """글자 턴은 **안 건드린다** — 질문이 거기 있다."""
    msgs = _big_messages(300)
    out, _ = _shrink_tool_results(msgs, 10)
    assert out[2] == {'role': 'user', 'content': '이번 질문'}
    assert out[0]['content'] == '앞 턴 질문'


# ─────────────────────────────────────────────────────────────────────────────
#   Item 4 — 장부 넷
# ─────────────────────────────────────────────────────────────────────────────

@pytest.fixture()
def book(tmp_path, monkeypatch):
    """장부를 **임시 폴더**로 돌린다 — 진짜 원장을 시험이 더럽히지 않는다."""
    monkeypatch.setitem(ledger.CFG.raw['paths'], 'ledger_dir', str(tmp_path / 'ledger'))
    return tmp_path


def _read(p):
    return [json.loads(x) for x in p.read_text(encoding='utf-8').splitlines() if x.strip()]


def test_call_row_carries_prompt_length_and_tier(book):
    """2b — **호출마다** 프롬프트 길이와 과금 구간이 남는다."""
    e = ledger.write(user='u', thread_id='t', node='flow',
                     model=ledger.CFG.model_specialist,
                     usage={'input_tokens': 1000, 'cache_read_input_tokens': 2000,
                            'cache_creation_input_tokens': 500, 'output_tokens': 10})
    assert e.promptTokens == 3500
    assert e.tier == '<=100K'
    big = ledger.write(user='u', thread_id='t', node='flow',
                       model=ledger.CFG.model_specialist,
                       usage={'input_tokens': 99_000, 'cache_read_input_tokens': 5_000,
                              'output_tokens': 10})
    assert big.promptTokens == 104_000
    assert big.tier == '>100K', '100K 를 넘었는데 싼 구간으로 적혔다'
    #   ★ 구간이 바뀌면 **단가도 바뀌어야** 한다 — 이름표만 바뀌면 소용없다.
    assert big.usd / big.promptTokens > e.usd / e.promptTokens


def test_question_row_has_every_field_and_no_answer_numbers(book):
    """★★★ 표본 질문 하나가 **모든 칸**을 적고, 답의 수는 **한 개도** 안 들어간다."""
    question = '국고 3Y 가 2026-11-24 에 어디까지 왔나'
    sql = ("SELECT irs_date, irs_3y FROM `sim_portfolio`.`mkt_irs_close` "
           "WHERE irs_date >= '2026-11-10' AND irs_3y > 3.5 LIMIT 10")
    q = ledger.write_question(
        user='local', thread_id='2026-11-24T10-00-00_ab12', question=question,
        tools_used=['freshness', 'curve_level', 'sql_read'], sqls=[sql],
        prompt_version='c88cfa9e79fc', escalated=True,
        escalation_reason='number_check', agent='cross', stop_reason='end_turn')

    rows = _read(ledger._book('questions'))
    assert len(rows) == 1
    got = rows[0]
    for field in ('ts', 'user', 'threadId', 'questionTemplate', 'toolsUsed',
                  'sqlTemplate', 'promptVersion', 'modelPath', 'escalationReason',
                  'agent', 'stopReason', 'unverifiedAggregates'):
        assert field in got, f'{field} 칸이 없다'
    assert got['toolsUsed'] == ['freshness', 'curve_level', 'sql_read'], '부른 차례대로'
    assert got['modelPath'] == 'haiku->sonnet'
    assert got['escalationReason'] == 'number_check'

    #   ★★★ **답의 수가 한 개도 안 들어갔나.** 이것이 이 시험의 과녁이다.
    #     (열 이름의 숫자 — `irs_3y` — 는 값이 아니라 **이름**이라 남는다.)
    answer_numbers = ['3.5925', '3.620', '2.75', '-1.7', '3.5', '2026-11-10',
                      '2026-11-24', '10']
    blob = got['questionTemplate'] + ' ' + ' '.join(got['sqlTemplate'])
    for n in answer_numbers:
        assert n not in blob, f'가린 꼴에 {n} 이 남았다: {blob}'
    assert '<DATE>' in got['questionTemplate']
    assert '<STR>' in got['sqlTemplate'][0] and '<NUM>' in got['sqlTemplate'][0]
    #   표·열 이름은 **남는다** — 어느 표를 읽었는지는 원장이 알아야 하는 사실이다.
    assert '`sim_portfolio`.`mkt_irs_close`' in got['sqlTemplate'][0]
    assert q.modelPath == 'haiku->sonnet'


def test_feedback_is_append_only(book):
    """엄지는 **고치지 않는다** — 마음이 바뀌면 줄을 하나 더 적는다."""
    ledger.write_feedback(user='local', thread_id='t1', turn=0, vote=1)
    ledger.write_feedback(user='local', thread_id='t1', turn=0, vote=-1,
                          reason='표의 기준일이 하루 묵었다')
    rows = _read(ledger._book('feedback'))
    assert [r['vote'] for r in rows] == [1, -1], '덧붙이기여야 한다'
    assert rows[-1]['reason'] == '표의 기준일이 하루 묵었다'
    assert rows[0]['user'] == 'local'
    with pytest.raises(ValueError):
        ledger.write_feedback(user='local', thread_id='t1', turn=0, vote=0)


def test_view_log_has_no_outcome_column(book):
    """★★★ 견해 줄에 **결과 칸이 없다.** 그것이 설계다."""
    v = ledger.write_view(user='local', thread_id='t1', source='cross',
                          instrument='KTB 3Y', direction='down', horizon='1w',
                          rationale='수급이 한쪽으로 몰렸고 입찰이 비어 있다')
    rows = _read(ledger._book('views'))
    assert len(rows) == 1
    got = rows[0]
    for field in ('ts', 'source', 'instrument', 'direction', 'horizon', 'rationale'):
        assert field in got
    #   쓸 때 결과를 채우면 「그때 알았던 것」과 「나중에 안 것」이 한 줄에 섞인다.
    for banned in ('outcome', 'result', 'pnl', 'correct', 'score', 'realized'):
        assert banned not in got, f'{banned} 칸이 생겼다 — 채점은 다른 작업의 몫이다'
    assert v.direction == 'down'


def test_view_log_refuses_a_view_that_cannot_be_scored(book):
    """기간 없는 견해는 **맞고 틀림이 없다** ⇒ 안 받는다."""
    with pytest.raises(ValueError):
        ledger.write_view(user='u', thread_id=None, source='cross', instrument='x',
                          direction='down', horizon='', rationale='r')
    with pytest.raises(ValueError):
        ledger.write_view(user='u', thread_id=None, source='cross', instrument='x',
                          direction='뭔가', horizon='1w', rationale='r')


def test_masking_leaves_no_number_in_question():
    """가린 질문에 **수가 한 글자도** 없다."""
    for q in ['국고 3Y 가 2026-11-24 에 3.62% 였나',
              '최근 5영업일 외국인 순매수가 -1,735억원 이었나',
              '국고03625-2912 의 낙찰금리가 2.95% 인가']:
        t = mask.question_template(q)
        assert not mask.has_digit(t), (q, t)

# ─────────────────────────────────────────────────────────────────────────────
#   LangGraph 는 **뼈대만** [OWNER 2026-11-24]
# ─────────────────────────────────────────────────────────────────────────────

def test_langgraph_is_skeleton_only():
    """노드 **안에서는** Anthropic SDK 를 직접 부른다 — 래퍼도 prebuilt 도 안 쓴다.

    ★★★ 이것은 **조용히 되돌아가는** 종류다. 누군가 `ChatAnthropic` 이나
      `create_react_agent` 를 들이면 코드는 **그대로 돌고** 시험도 초록인데,
      프롬프트 글자·캐시 끊는 자리·`usage` 칸이 우리 손을 떠난다. 그러면
      ① 프롬프트 캐시가 매번 깨지고 ② 원장 금액이 틀리기 시작하는데
      **아무 데도 빨간 불이 안 켜진다.** 그래서 글자로 못 박는다.

    ⚠ `langchain-core` 가 깔려 있는 것은 **langgraph 의 전이 의존성**이라 그렇고,
      우리가 import 하지 않는 한 상관없다 — 그래서 「깔렸나」가 아니라
      **「우리 코드가 부르나」**를 센다.
    """
    import pathlib
    import re

    pkg = pathlib.Path(__file__).resolve().parent.parent / 'huginn'
    files = sorted(pkg.glob('*.py'))
    assert files, '읽을 파일이 없다 — 경로가 틀렸나'

    banned = re.compile(r'^\s*(?:from|import)\s+(langchain\w*|langgraph\.prebuilt)',
                        re.M)
    allowed_langgraph = {'langgraph.config', 'langgraph.graph', 'langgraph.checkpoint'}
    seen_langgraph: set[str] = set()

    for f in files:
        src = f.read_text(encoding='utf-8')
        #   주석·문서 글은 걷는다 — 「무엇을 안 쓴다」고 적은 **설명문**이 선언으로
        #   세어지면, 다음 사람이 **설명을 지워** 초록을 얻는다(이 리포가 겪었다).
        code = re.sub(r'""".*?"""', '', src, flags=re.S)
        code = re.sub(r'^\s*#.*$', '', code, flags=re.M)
        hit = banned.search(code)
        assert hit is None, f'{f.name} 이 {hit.group(1) if hit else ""} 를 들인다'
        for m in re.finditer(r'^\s*from\s+(langgraph[\w.]*)\s+import', code, re.M):
            seen_langgraph.add(m.group(1))

    #   쓰는 면이 **좁은지**도 센다 — 넓어지면 「뼈대만」이 말로만 남는다.
    extra = {m for m in seen_langgraph
             if not any(m == a or m.startswith(a + '.') for a in allowed_langgraph)}
    assert not extra, f'LangGraph 의 다른 면을 쓴다: {extra}'

    #   그리고 모델을 **직접** 부르는가.
    llm = (pkg / 'llm.py').read_text(encoding='utf-8')
    assert 'anthropic.Anthropic(' in llm, 'Anthropic SDK 를 직접 안 부른다'


def test_requirements_pin_langgraph_as_a_range():
    """`langgraph>=1.2,<2.0` — 2.0 은 **열어 두지 않는다.**"""
    import pathlib
    req = (pathlib.Path(__file__).resolve().parent.parent
           / 'requirements.txt').read_text(encoding='utf-8')
    line = next((x.strip() for x in req.splitlines()
                 if x.strip().startswith('langgraph')), None)
    assert line == 'langgraph>=1.2,<2.0', line
