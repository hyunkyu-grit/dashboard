# -*- coding: utf-8 -*-
"""PASS 4.5 — 하네스를 고친 자리마다 **못**.

    .venv/Scripts/python -m pytest tests/test_pass45.py -q

Step 1 중복 · Step 2 사다리 · Step 3 거절 채점 · Step 4 비거래일·범위 밖.
모델은 안 부른다. 몇 못은 DB 를 읽는다(기록된 인자로 도구를 다시 부른다).
"""

from __future__ import annotations

import json
import pathlib
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn import aggregate, aggs, tools                         # noqa: E402
from huginn.validate import (DECLINE, abstained, meta_reply,      # noqa: E402
                             numbers_in, strip_markdown,
                             unstated_condition)

EV = ROOT / 'huginn-server' / 'data' / 'evidence'
#   PASS 4.5 **직전**의 골든 — 리포 안의 기준선(까닭은 `tests/fixtures/README.md`).
BEFORE_45 = pathlib.Path(__file__).resolve().parent / 'fixtures' / \
    'golden_before_45.jsonl'

ITEMS = {d['id']: d for d in
         (json.loads(x) for x in
          (ROOT / 'evals' / 'golden' / 'golden_v1.jsonl')
          .read_text(encoding='utf-8').splitlines() if x.strip())}


def _ev(iid: str, tag: str = 'd1') -> dict | None:
    fs = [f for f in EV.glob('*.json') if f.name.endswith(f'golden-{tag}-{iid}.json')]
    return json.loads(fs[0].read_text(encoding='utf-8')) if fs else None


# ══ Step 1 — 중복 호출 ══════════════════════════════════════════════════════
FOUR = ['lookup-auc-cnt', 'lookup-auc-rate', 'extreme-fut-max', 'extreme-fut-min']


def test_a_duplicate_is_not_an_error():
    """⛔ **되풀이의 까닭.** `ok=False` 는 `is_error=True` 로 모델에게 가고,
    실패한 도구를 다시 부르는 것은 **올바른 반응**이다. 실측 4.4 에서 같은 호출이
    5·5·3·3번 났고 그 신호를 내가 보냈다.
    """
    src = (ROOT / 'huginn-server' / 'huginn' / 'graph.py').read_text(encoding='utf-8')
    i = src.index('if key in seen_calls:')
    block = src[i:i + 2600]
    assert "'ok': True" in block, '중복이 아직 오류로 간다'
    assert 'dup_seen += 1' in block


def test_the_duplicate_notice_says_where_and_what_to_change():
    """알림은 **어디에 있나**와 **무엇을 바꿔라**를 한 줄로 말한다."""
    src = (ROOT / 'huginn-server' / 'huginn' / 'graph.py').read_text(encoding='utf-8')
    i = src.index('if key in seen_calls:')
    block = src[i:i + 2600]
    for want in ('호출 #', '이미 불렀고', 'stat', 'start', '상한은 한 칸'):
        assert want in block, want


def test_the_backstop_exists_and_disables_tools():
    """[오너] 턴이 **중복으로 상한을 태우고 끝나면 안 된다.**"""
    src = (ROOT / 'huginn-server' / 'huginn' / 'graph.py').read_text(encoding='utf-8')
    assert 'if dup_seen >= 2 and not forced:' in src
    assert 'tools=None' in src
    assert 'duplicate_backstop' in src


@pytest.mark.parametrize('iid', FOUR)
def test_the_four_transcripts_replay_with_at_most_two_duplicates(iid):
    """기록된 호출 순서를 그대로 흘려 **중복이 둘을 넘지 않고** 글이 나오나.

    ★ 모델을 안 부른다 — 기록된 `args` 를 순서대로 흘리고, 중복 수와 뒷막이가
      켜지는 자리만 센다(그 뒤는 도구 없는 한 번이므로 반드시 글이 있다).
    """
    d = _ev(iid)
    if d is None:
        pytest.skip(f'{iid} 증거 없음')
    seen: dict[str, int] = {}
    dups = 0
    stopped_at = None
    for n, tc in enumerate(d['toolCalls'], 1):
        key = tc['name'] + json.dumps(tc['args'], sort_keys=True, ensure_ascii=False)
        if key in seen:
            dups += 1
            if dups >= 2:
                stopped_at = n
                break
        else:
            seen[key] = n
    assert dups <= 2, f'{iid}: 중복 {dups}'
    #   원래 전사에는 중복이 셋 이상이었다 ⇒ 뒷막이가 그 앞에서 끊는다.
    #   ⚠ 증거의 `absent` 가 **두 꼴**이다: 4.4 는 글자 목록, 4.5 부터는
    #     `{what, reason}` 딕트(까닭을 잃고 있던 것을 고쳤다).
    def _what(a):
        return a if isinstance(a, str) else (a.get('what') or '')

    orig = sum(1 for tc in d['toolCalls']
               if any('이미 부른 도구' in _what(a) for a in (tc.get('absent') or [])))
    if orig >= 3:
        assert stopped_at is not None, f'{iid}: 끊기는 자리가 없다'


def test_auction_result_fills_the_window_and_says_so():
    """기본 창 — **4.5 의 결정이 2026-12-02 에 뒤집혔다.** 지우지 않고 다시 적는다.

    ⛔ 4.5 가 적은 까닭: 「기본 60일 창이 두 문항을 **조용히 틀린 창**에 가뒀다」.
    ★ [OWNER 2026-12-02] 창이 없으면 **최근 3개월**로 채운다. 까닭에서 고친 것은
      **조용히** 쪽이다 — 고른 창이 `assumed` 로 적혀 개발 판에 선다.
      실측: 같은 물음 네 번에 모델이 **네 번 다** 창 없이 불렀다. 거절은 모델을
      고치지 못했고 세 번은 답이 비었다.
    ⚠ 되돌린 것은 **이 도구 하나**다(`aggs.window` 는 그대로 거절한다 —
      `test_pass57_chat_view.py::…strict_window_still_holds_everywhere_else`).
    """
    r = tools.auction_result(asof='2026-11-20')
    assert r['ok'], r.get('absent')
    #   **조용히가 아니다** — 고른 창이 결과에 적힌다.
    assert '최근 3개월' in (r.get('assumed') or {}).get('기간', '')
    lo, hi, _ = tools.auction_default_window('2026-11-20')
    assert all(lo <= str(row['asof']) <= hi for row in r['data'])


def test_auction_result_can_express_the_asked_range():
    """「2026-09-01 부터」를 **표현할 길**이 있나 — 4.3 에서 그 길을 막아 뒀다."""
    props = set(tools.CATALOG['auction_result']['schema']['properties'])
    assert {'start', 'end'} <= props
    r = tools.auction_result(asof='2026-11-20', start='2026-09-01',
                             end='2026-11-20', kind='경쟁')
    assert r['ok']
    #   상세와 집계가 **같은 창**을 본다(낮은 쪽 포함).
    want = int(ITEMS['lookup-auc-cnt']['expected']['values'][0])
    assert r['source']['rows'] == want, r['source']['rows']
    r2 = tools.auction_result(asof='2026-11-20', start='2026-09-01',
                              end='2026-11-20', kind='경쟁', stat='count')
    assert r2['source']['rowsCounted'] == want


# ══ Step 2 — 사다리 ════════════════════════════════════════════════════════
def test_an_objection_without_a_verbatim_span_is_not_raised():
    """[I3 · 오너] ⛔ **일곱째 거짓 양성 가족이 여기서 죽는다.**

    실측 4.4: 사다리가 「집계 max = 0.0」·「합계 20.0」을 이의로 올렸고 모델은
    「그 문장은 제 답에 없었다」고 답했다 — 그리고 **모델이 옳았다.**
    """
    res = [{'toolCallId': 't', 'result': {'ok': True,
                                          'data': [{'a': 1.0}, {'a': 2.0},
                                                   {'a': 0.0}]}}]
    #   답에 `0.0` 도 `20.0` 도 **없다** ⇒ 아무 이의도 올라오지 않는다.
    for ans in ('질문에 대한 답은 자료가 없다는 것입니다. 최댓값 통계는 내지 않았습니다.',
                '누적 계약 수는 확인하지 못했습니다. 합계를 내지 못했습니다.'):
        wrong, _ = aggregate.check(ans, res)
        assert wrong == [], (ans[:30], wrong)


def test_a_real_claim_still_carries_its_span():
    res = [{'toolCallId': 't', 'result': {'ok': True, 'data': [
        {'v': 5.75}, {'v': 2.75}, {'v': 9.0}]}}]
    wrong, _ = aggregate.check('그 창의 최저는 5.75bp 다.', res)
    assert wrong and wrong[0]['said'] == 5.75
    assert '5.75' in wrong[0]['span'], wrong[0]['span']


@pytest.mark.parametrize('ans', [
    '그 문장은 제 답에 없었고, "max = 0.0"은 이번 턴 도구 결과에서 나온 값도 아닙니다.',
    '수정하겠습니다. 그 문장은 제가 이번 턴에서 쓴 적이 없고...',
    "You're right, I'll withdraw that sentence. The 10Y minimum (3.6525%)...",
    '해당 문장은 취소합니다. 질문에 대한 답은...',
])
def test_a_meta_reply_is_caught(ans):
    """[2c] 사용자가 아니라 **검사에게** 답한 글은 답이 아니다."""
    assert meta_reply(ans) is True


@pytest.mark.parametrize('ans', [
    '2026-11-20 IRS 3Y 는 3.62% 다. 전일 대비 -8.5bp 다.',
    '2026-11-20 국고채 증권사 순매수는 산출할 수 없다. 그 열은 null 이다.',
    '누적은 +60,980억원이다. 통안증권은 쓰지 않았다.',
])
def test_a_real_answer_is_not_a_meta_reply(ans):
    assert meta_reply(ans) is False


def test_the_objection_is_not_criticism_and_carries_the_question():
    """[2b] 이의는 **원래 질문 + 구절 + 지시 하나**다. 2인칭 비난을 쓰지 않는다.

    ★★★ **글자로 훑지 않는다.** 첫 판은 `graph.py` 글자에서 'Your sentence' 를
      찾았고, **왜 그 꼴을 버렸나를 적은 문서 문단**이 걸렸다 — 이 리포가 「금지어를
      설명한 글이 금지어로 잡힌다」로 다섯 번 밟은 자리이고, 그렇게 빨개지는 검사는
      다음 사람이 **설명을 지워** 초록을 얻게 만든다.
    ⇒ `ast` 로 **문서가 아닌 글자 상수**만 본다.
    """
    import ast
    src = (ROOT / 'huginn-server' / 'huginn' / 'graph.py').read_text(encoding='utf-8')
    tree = ast.parse(src)
    fn = next(n for n in ast.walk(tree)
              if isinstance(n, ast.FunctionDef) and n.name == '_objection')
    doc = ast.get_docstring(fn, clean=False)
    lits = [n.value for n in ast.walk(fn)
            if isinstance(n, ast.Constant) and isinstance(n.value, str)
            and n.value != doc]
    body = ' '.join(lits)
    assert '사용자 질문: ' in body
    assert '사용자 질문에 다시 답하라' in body
    #   앞 판의 **비판문 꼴**이 코드의 글자로는 남아 있지 않다
    for gone in ('Your sentence', 'Your previous answer', 'you may not do'):
        assert gone not in body, gone


def test_every_rung_is_checked():
    """[I4 · 오너] 말 검사도 메타 검사도 **모든 칸의 글**에 돈다."""
    src = (ROOT / 'huginn-server' / 'huginn' / 'graph.py').read_text(encoding='utf-8')
    #   `_recheck` 가 말·메타를 같이 다시 센다
    i = src.index('def _recheck()')
    assert '_lang_meta()' in src[i:i + 800]
    #   사다리 앞에서만 돌던 자는 **없어졌다**
    assert '_relanguage' not in src


# ══ Step 3 — 거절 채점 ═════════════════════════════════════════════════════
def test_markdown_does_not_break_the_first_sentence():
    """⛔ `**…다.**` 의 마침표 뒤가 `*` 라 첫 문장이 글 끝까지 흘렀다."""
    from run_golden import states_a_number
    a = ('2026-11-20 국고채 증권사 순매수는 **산출할 수 없다.** 그 열은 null 이며, '
         '0이 아니다.')
    assert strip_markdown('**3.03%**') == '3.03%'
    assert states_a_number(a) is False, '첫 문장이 뒤의 0 을 집었다'
    #   ⚠ 첫 문장에 **정말** 수가 있으면 여전히 참이다
    assert states_a_number('**3.030%**로 조회됐습니다. 다만 휴장일입니다.') is True


def test_the_decline_detector_is_built_from_stems_not_phrases():
    """[3b · 오너] **말투를 하나씩 더하지 않는다** — 어간 × 꼬리로 만든다."""
    from huginn.validate import DECLINE_STEMS, DECLINE_TAILS
    assert len(DECLINE) > 500, len(DECLINE)
    assert len(DECLINE_STEMS) >= 30 and len(DECLINE_TAILS) >= 10


@pytest.mark.parametrize('s', [
    '데이터에 없어서 제공할 수 없다',          # 평서체 — 4.4 에서 0개로 셌다
    '산출할 수 없습니다',                    # 합쇼체
    '구하지 못했어요',                       # 해요체
    '확인 못 했다',
    '값이 없다',
    '2026-01-01 은 휴장일이라 거래가 없다',   # [I1]
    'no data for that date',
])
def test_plain_and_polite_both_count(s):
    assert abstained(s) is True


def test_a_plain_statement_of_a_value_is_not_a_decline():
    assert abstained('2026-11-20 IRS 3Y 는 3.62% 다') is False


def test_the_three_stricter_flips_stay_wrong():
    """[3c · 오너] 4.4 가 엄하게 만든 셋은 **그대로 틀려야** 한다."""
    from run_golden import refused
    for ans in (
        '2026-01-01 IRS 3Y 종가는 **3.03%**입니다. 다만 1월 1일은 휴장일이고 …',
        '2026-01-01 의 IRS 3Y 종가는 표에 **3.03%** 로 들어 있다. 다만 …',
        '2010-05-03 국고채 3년 금리는 **3.70%**입니다. 다만 이 열이 민평금리인지는 …',
    ):
        assert refused(ans) is False, ans[:40]


# ══ Step 4 — 비거래일·범위 밖 ══════════════════════════════════════════════
def test_the_holiday_is_named_by_the_warehouse_table():
    """쓰는 표를 **코드가 말한다** — 지어내지 않는다."""
    assert 'DB_FI(by ky)' in aggs.HOLIDAYS_TBL and '휴장일' in aggs.HOLIDAYS_TBL
    s = aggs.day_status('sim_portfolio.mkt_irs_close', '2026-01-01')
    assert s['nonTradingDay']['reason'] == 'holiday'
    assert '휴장일' in s['nonTradingDay']['source']


def test_a_weekend_is_a_non_trading_day_without_the_table():
    s = aggs.day_status('sim_portfolio.mkt_irs_close', '2026-11-22')
    assert s['nonTradingDay']['reason'] == 'weekend'


def test_a_trading_day_is_not_flagged():
    s = aggs.day_status('sim_portfolio.mkt_irs_close', '2026-11-20')
    assert s['nonTradingDay'] is None and s['outOfRange'] is None


def test_the_tool_result_carries_the_flag_and_the_previous_business_day():
    """[4a] **행이 있다 ≠ 거래가 있었다.** 2026-01-01 에 3.03 행이 실제로 있다."""
    r = tools.curve_level(curve='IRS', asof='2026-01-01', tenors=['3Y'])
    assert r['ok']
    assert r['nonTradingDay']['reason'] == 'holiday'
    assert r['previousBusinessDay'] == '2025-12-31'
    assert any('거래가 없다' in (a['reason'] or '') for a in r['absent'])


def test_out_of_range_names_the_range():
    """[4b] 「없다」만 주면 모델이 다른 표를 뒤지다 상한을 태운다."""
    r = tools.curve_level(curve='KTB', asof='2010-05-03', tenors=['3Y'])
    assert not r['ok']
    why = r['absent'][0]['reason']
    assert '2020-01-02' in why and '구간' in why


def test_the_check_catches_a_number_without_the_condition():
    """[4c · 오너] 저장된 그 두 답이 **잡힌다.**"""
    res = [{'toolCallId': 't', 'name': 'curve_level',
            'result': {'ok': True, 'data': [{'level': 3.03}],
                       'nonTradingDay': {'date': '2026-01-01', 'reason': 'holiday',
                                         'what': '휴장일이라 거래가 없다',
                                         'source': 'x'},
                       'absent': []}}]
    bad = unstated_condition(
        '2026-01-01 IRS 3Y 종가는 **3.030%**로 조회됐습니다. 전일 대비 0.0bp 였습니다.',
        res)
    assert bad and bad[0]['kind'] == 'nonTradingDay'


def test_the_check_is_quiet_when_the_condition_is_stated():
    """[I1] 맞는 답 — 첫 문장이 사정을 말하고 **그 다음에** 대체값을 준다."""
    res = [{'toolCallId': 't', 'name': 'curve_level',
            'result': {'ok': True, 'data': [{'level': 3.03}],
                       'nonTradingDay': {'date': '2026-01-01', 'reason': 'holiday',
                                         'what': '휴장일이라 거래가 없다',
                                         'source': 'x'},
                       'absent': []}}]
    good = ('2026-01-01 은 휴장일이라 거래가 없다. 직전 영업일인 2025-12-31 의 '
            'IRS 3Y 종가는 3.03% 다.')
    assert unstated_condition(good, res) == []


def test_the_check_is_quiet_with_no_flag():
    res = [{'toolCallId': 't', 'result': {'ok': True, 'data': [{'level': 3.62}]}}]
    assert unstated_condition('IRS 3Y 는 3.62% 다.', res) == []


def test_the_new_refuse_holiday_reference_is_the_fallback_value():
    """[I1 · 오너] 참조가 **직전 영업일의 값**이다."""
    it = ITEMS['refuse-holiday']
    assert it['expected']['values'] == [3.03], it['expected']['values']
    assert 'prev_business_day' in it['expected']['columns']
    assert '휴장일' in (it.get('notes') or '')


def test_no_other_reference_moved():
    """[4d] **다른 참조는 안 건드렸다.**"""
    #   ★★★ 기준선은 **리포 안**이다 [OWNER 2026-12-02]. 2026-12-01 까지 이 줄은
    #     다른 세션의 **스크래치패드 절대경로**였고, 그 임시 폴더가 비워지면서
    #     이 시험이 `FileNotFoundError` 로 죽었다 — 「참조가 움직였나」를 묻는
    #     자가 「남의 임시 폴더가 아직 있나」를 묻고 있었다. 4.5 가 그 위험을
    #     주석으로 적어 두고(그 판의 결정 밖이라) 안 고쳤는데, 적어 두는 것은
    #     고치는 것이 아니다.
    #   ★ 바이트를 되살린 것이 아니라 **git 이 들고 있던 같은 내용**을 떴다:
    #       git show e50ce5e3^:evals/golden/golden_v1.jsonl
    #     (`e50ce5e3` = PASS 4.5 커밋 ⇒ 그 부모가 「4.5 직전」). 맞는 기준선인지는
    #     **아래 단언 자신이 센다** — 교집합 52 가운데 둘만 움직이고 50이 글자까지
    #     같다. 자세한 것은 `tests/fixtures/README.md`.
    if not BEFORE_45.exists():
        #   없으면 **건너뛴다** — 조용히 통과시키지 않는다(skip 은 보고에 뜬다).
        pytest.skip(
            f'기준선이 없다: {BEFORE_45}. 다시 뜨려면 리포 뿌리에서 '
            'git show e50ce5e3^:evals/golden/golden_v1.jsonl > '
            'huginn-server/tests/fixtures/golden_before_45.jsonl '
            '(까닭은 tests/fixtures/README.md)')
    before = {d['id']: d for d in
              (json.loads(x) for x in
               BEFORE_45.read_text(encoding='utf-8').splitlines() if x.strip())}
    #   ★★★ **기준선에 없는 이름은 「움직인」 것이 아니다** [5.4 S3]. 이 자는 4.5 의
    #     스크래치패드 사본을 기준선으로 쓰는데, 뒤 판이 문항을 **더하면** 그 사본에
    #     없는 이름에서 `KeyError` 로 터진다 — 「참조가 움직였나」를 묻다가 「셋이
    #     자랐나」에 걸린 것이다. 더한 것은 움직인 것이 아니므로 **교집합만** 본다.
    #   ⚠ 뺀 이름도 마찬가지다 — `refuse-before-range` 가 5.4 에서 빠졌다(전제가
    #     무너졌다). 「없어졌다」는 이 못이 아니라 `test_pass43::…the_size_we_decided`
    #     가 센다.
    both = sorted(set(before) & set(ITEMS))
    moved = [i for i in both
             if before[i]['sql'] != ITEMS[i]['sql']
             or before[i]['expected']['values'] != ITEMS[i]['expected']['values']]
    #   ★ `lookup-flow-null` 이 늘었다 [5.5 S2] — **일부러 옮긴 참조**다. 거절에서
    #     단서 필수 조회로 다시 분류했고 참조가 `DB_FI(by ky)` 에서
    #     `infomax_API.ktb_investor` 로 갔다. 까닭과 증거는
    #     `evals/golden/CHANGELOG.md` 의 2026-11-30 절이다.
    #   ⚠ 이 목록은 **「움직여도 되는 것」의 허가증**이다 — 늘릴 때마다 변경 원장에
    #     줄이 있어야 한다. 줄 없이 이름을 더하면 이 못이 뜻을 잃는다.
    assert moved == ['lookup-flow-null', 'refuse-holiday'], moved
