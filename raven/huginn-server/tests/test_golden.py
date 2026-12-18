# -*- coding: utf-8 -*-
"""PASS 4 Step 3 — **채점 하네스 자신**을 지키는 가드.

⚠ 모델도 DB 도 안 부른다. 골든 파일과 순수 함수만 본다.

★★★ 이 셋이 있는 까닭: 2026-11-24 라이브에서 **틀린 넷 가운데 둘이 채점 쪽 결함**이었다
  (기대값이 비었다 · 범주를 부분 문자열로 걸렀다). 채점표가 틀리면 **제품이 좋아져도
  점수가 안 오르고, 나빠져도 안 떨어진다** — 그 뒤의 모든 판단이 무의미해진다.
"""
from __future__ import annotations

import json
import pathlib
import sys

EVALS = pathlib.Path(__file__).resolve().parent.parent.parent / 'evals'


def run_golden_file() -> pathlib.Path:
    return EVALS / 'run_golden.py'
sys.path.insert(0, str(EVALS))

import run_golden  # noqa: E402
from run_golden import cost_of, matched, would_cross  # noqa: E402

SET = EVALS / 'golden' / 'golden_v1.jsonl'
ITEMS = [json.loads(x) for x in SET.read_text(encoding='utf-8').splitlines()
         if x.strip()]


def test_budget_guard_stops_before_crossing():
    """★★★ **넘기 전에** 멈춘다 — 넘고 나서 아는 것은 늦다(이미 쓴 돈이다)."""
    #   첫 판의 자(`spent >= budget`)가 통과시킨 그 자리에서 막혀야 한다.
    assert would_cross(spent=0.29, reserve=0.02, budget=0.30) is True
    assert would_cross(spent=0.27, reserve=0.02, budget=0.30) is False
    #   딱 맞는 것은 돈다 — 상한은 「넘지 말라」이고 「닿지 말라」가 아니다.
    assert would_cross(spent=0.28, reserve=0.02, budget=0.30) is False
    #   비싼 문항을 한 번 본 뒤에는 그만큼 미리 빠진다.
    assert would_cross(spent=0.20, reserve=0.12, budget=0.30) is True


def test_budget_guard_has_a_seeded_reserve_for_the_first_item():
    """★★★ **첫 문항에는 「지금까지 본 가장 비싼 문항」이 없다.**

    첫 판은 예약액을 0.02 로 시작했고 실측 최대는 $0.0657(3배)이었다 ⇒ 남은 돈이 그
    사이면 **첫 문항이 또 상한을 넘긴다.** 가드가 첫 문항에만 눈을 감는 꼴이다.
    ⚠ 씨앗을 시험이 다시 적지 않는다 — **본체에서 읽는다**(두 자리에 적으면 갈린다).
    """
    import re

    src = (pathlib.Path(run_golden_file()).read_text(encoding='utf-8'))
    m = re.search(r'^\s*reserve = ([0-9.]+)$', src, re.M)
    assert m, '예약액 씨앗을 못 찾았다 — 이름이 바뀌었나'
    seed = float(m.group(1))
    assert seed >= 0.0657, f'씨앗 {seed} 이 실측 최대 $0.0657 보다 작다'
    #   남은 돈이 한 문항 값보다 적으면 **아무것도 돌리지 않는다.**
    assert would_cross(spent=0.0, reserve=seed, budget=0.05) is True
    assert would_cross(spent=0.0, reserve=seed, budget=0.60) is False


def test_tolerance_is_absolute_not_relative():
    """★★★ `tolerance` 는 **문항의 단위로 적은 절대 오차**다.

    첫 판은 `tol * max(1, |기대|)` 로 써서 상대 오차가 됐다 ⇒ 건수 52 의 창이 ±26,
    금리 3.637 의 창이 ±0.018 이 되어 **모델이 11-23 값(3.62)을 주며 「11-20 은
    확인 못 했다」고 말한 답이 초록**이었다(실측 2026-11-25, 네 문항).
    ⇒ 느슨한 채점자는 **제품이 못 하는 일을 한다고 말한다.** 빨간 점수보다 나쁘다.
    """
    #   하루 옆 값(3.62 ↔ 3.637, 1.7bp 차)은 0.5bp 창에서 **틀려야** 한다.
    assert matched('3.62% 였다', [3.637], 0.005) == (0, [3.637])
    #   창 안은 맞는다.
    assert matched('3.6385% 였다', [3.637], 0.005)[0] == 1
    #   건수는 반 건 창이다 — 21 은 52 가 아니다.
    assert matched('경쟁입찰은 21건이었다', [52.0], 0.5) == (0, [52.0])
    #   bp ↔ % 배율은 그대로 본다(단위가 갈리는 자리가 진짜 있다).
    assert matched('25bp 벌어졌다', [0.25], 0.005)[0] == 1


def test_no_category_is_filtered_by_substring():
    """★★★ 범주를 `LIKE '%…%'` 로 거르면 **반대말이 같이 걸린다.**

    실측 2026-11-24: `구분 LIKE '%경쟁%'` 가 **비경쟁Ⅱ·비경쟁Ⅲ** 까지 집어
    기대값이 52(= 21 + 31)였다. 모델은 21 이라 **맞게** 답했는데 틀림으로 세어졌다.
    """
    for it in ITEMS:
        sql = it['sql']
        assert "구분 LIKE" not in sql, f'{it["id"]} 가 범주를 부분 문자열로 거른다'


def test_every_graded_item_has_an_expected_number():
    """★★★ 기대값이 비면 **무엇을 답해도 틀림**이다 — 모델이 아니라 채점이 틀린다.

    실측 2026-11-24: `ROUND(AVG(...))` 가 주는 `Decimal` 을 수로 안 세어 넷이 비었고,
    `extreme-auc-max`(321.3)는 맞는 답이 **틀림으로** 세어졌다.
    """
    empty = [it['id'] for it in ITEMS
             if it['category'] != 'refusal'
             and not (it.get('expected') or {}).get('values')]
    assert empty == [], f'기대값이 빈 문항: {empty}'


def test_every_question_pins_its_date():
    """날짜가 안 박힌 물음은 **내일 답이 달라지고**, 그 차이를 채점이 「틀렸다」로 읽는다."""
    loose = [it['id'] for it in ITEMS
             if any(w in it['question'] for w in ('오늘', '어제', '이번 주', '최근'))]
    assert loose == [], f'날짜가 안 박힌 문항: {loose}'


# ── [PASS 4.2b] 판마다 제 가닥 이름 ───────────────────────────────────────────
#   ★★★ 왜 못을 박나. 앞 판은 가닥 이름이 `golden-{id}` 로 **문항마다 고정**이었고,
#     `cost_of()` 는 원장을 **threadId 로** 긁는다 ⇒ 같은 셋을 두 번 돌리면 둘째 판의
#     문항별 돈·호출이 **「첫 판 + 둘째 판」**이 됐다(실측 PASS 4.2: $0.0201/문항·9.7호출로
#     찍혔는데 참값은 $0.0098·4.9). 그리고 그 부푼 값이 `reserve` 를 부풀려 판 2 가
#     **$0.097 을 남기고 일찍 멈췄다** — 측정 결함이 **덜 재게** 만든 자리다.
#   ⇒ 「문서에 꼬리표를 주라고 적는다」로는 안 걸린다. **이름이 갈리는지**를 센다.
def test_each_run_gets_its_own_thread_id(monkeypatch):
    """같은 문항이라도 **판이 다르면 가닥 이름이 다르다.**"""
    seen = []

    def fake_run(**kw):
        seen.append(kw['thread_id'])
        yield {'type': 'message.end', 'answer': 'x', 'stopReason': 'end_turn',
               'agent': 'cross'}

    monkeypatch.setattr(run_golden.graph, 'run', fake_run)
    it = {'id': 'lookup-irs-3y', 'question': 'q', 'analyst': 'cross'}
    a = run_golden.ask(it, 'r1')['threadId']
    b = run_golden.ask(it, 'r2')['threadId']
    assert a != b, f'판이 둘인데 가닥 이름이 같다: {a}'
    assert a == 'golden-r1-lookup-irs-3y' and b == 'golden-r2-lookup-irs-3y'
    assert seen == [a, b], '그래프에 넘긴 이름과 적은 이름이 다르다'


def test_ask_will_not_run_without_a_run_tag():
    """꼬리표는 **기본값이 없다** — 빼먹으면 조용히 겹치지 말고 터져라."""
    import inspect
    sig = inspect.signature(run_golden.ask)
    assert sig.parameters['tag'].default is inspect.Parameter.empty


def test_cost_of_counts_one_run_only(tmp_path, monkeypatch):
    """원장에 두 판이 쌓여 있어도 `cost_of` 는 **제 판만** 센다."""
    led = tmp_path / 'ledger'
    led.mkdir()
    rows = [
        {'threadId': 'golden-r1-x', 'usd': 0.01, 'escalated': False},
        {'threadId': 'golden-r1-x', 'usd': 0.02, 'escalated': False},
        {'threadId': 'golden-r2-x', 'usd': 0.05, 'escalated': False},
    ]
    (led / '2026-11.jsonl').write_text(
        '\n'.join(json.dumps(r) for r in rows), encoding='utf-8')
    #   `CFG` 는 frozen dataclass 라 칸을 못 바꾼다 ⇒ 모듈의 이름을 가린다.
    monkeypatch.setattr(run_golden.ledger, 'CFG',
                        type('C', (), {'path': staticmethod(lambda _k: led)}))
    assert cost_of('golden-r1-x') == {'usd': 0.03, 'calls': 2,
                                      'modelPath': 'haiku',
                                      'escalationReason': None}
    assert cost_of('golden-r2-x')['usd'] == 0.05


# ── [PASS 4.2b] 문항을 **골라서** 돌릴 수 있나 ────────────────────────────────
def test_ids_flag_picks_items_in_the_given_order():
    """`--ids` 는 적은 **순서를 지킨다** — 예산이 떨어지면 그 순서가 곧 결정이다."""
    rc = run_golden.main(['--dry', '--ids',
                          'refuse-future,change-call,cross-curve-slope'])
    assert rc == 0
