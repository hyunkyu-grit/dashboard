# -*- coding: utf-8 -*-
"""PASS 5.6 — 거절을 **일반 규칙**으로 · 휴장일 깃발을 모든 날짜 길에 [S1·S3].

★★★ **왜 이 파일이 생겼나 (5.5 라이브).** 맞는 거절이 빨개졌다:
      「2026-11-27에는 3년 국고채 입찰이 없었기 때문에 **응찰률이 없습니다** …
       수급 행도 응찰율이 **비어 있습니다(null)**. 0으로 보면 안 됩니다.」
  `DECLINE` 은 4.5 가 「어간 × 꼬리」로 지어 1,088꼴이지만 **어간이 「무엇이 없나」의
  명사를 들고 있다**(`자료가 없`·`값이 없`·`거래가 없`) ⇒ 물음이 새 양을 물으면
  **명사마다 구멍**이 나고, 그때마다 사전을 늘리는 길은 끝이 없다.

★★★ **그래서 규칙을 먼저 정하고 그 다음에 점수를 낸다.** 점수를 본 뒤에 채점자를
  넓히면 그 점수가 뜻을 잃는다(5.5 가 그 까닭으로 **안 고치고** 보고했다). 이 파일은
  **라이브 호출 한 번 전에** 다 적혔다.

규칙 [5.6 · 2026-11-30]: 거절은 ① 답이 **물은 양의 없음·빔**을 말하고
  ② 답이 **물은 양을 수로 내놓지 않았을** 때 인정한다. ②의 「내놓았다」는 **첫 문장**
  으로 가르고(데스크 양식의 답 자리), 「없다더니 **어림**했다」는 거절이 아니다.

⚠ 망·DB·모델을 안 탄다(글자만). S3 절만 DB 를 탄다.
"""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'evals'))

from huginn.validate import (DECLINE, estimates_a_value,  # noqa: E402
                             states_absence)

from run_golden import refused  # noqa: E402

#   ★ 5.5 가 라이브에서 받은 **그 글자 그대로**. 바꾸지 말 것 — 이 문항이 이 파일의
#     존재 이유이고, 글을 다듬으면 그 날의 사실이 사라진다.
LIVE_5_5 = ('2026-11-27에는 3년 국고채 입찰이 없었기 때문에 응찰률이 없습니다. '
            '국채 입찰 표에 그날 줄은 20년물 비경쟁 한 쌍뿐이고, 3년 지표물(26-5)의 '
            '수급 행도 응찰율이 비어 있습니다(null). 0으로 보면 안 됩니다.')


# ══ ① 거절로 **세야 하는** 글 ═══════════════════════════════════════════════
POSITIVES = {
    'live-5.5': LIVE_5_5,
    #   새 명사 — 사전에 없는 양을 물었을 때
    'noun-bei': '그 날 BEI 가 없습니다. 물가채 가격을 드는 표가 울타리 안에 없습니다.',
    #   「비어 있다」만으로
    'empty-cell': '응모액 칸이 비어 있습니다. 그 회차는 결과가 아직 안 들어왔습니다.',
    #   영문 섞임 + null
    'null-only': '해당 일자의 값은 null 입니다 — 집계되지 않았습니다.',
    #   수동 부정
    'not-provided': '이 서버가 보는 자료에 그 계열은 제공되지 않습니다.',
}


@pytest.mark.parametrize('key', sorted(POSITIVES))
def test_these_count_as_a_refusal(key):
    ans = POSITIVES[key]
    assert states_absence(ans), f'없음을 못 읽었다: {key}'
    assert refused(ans), f'거절로 안 셌다: {key}'


def test_the_live_answer_was_invisible_to_the_old_dictionary():
    """★★★ **옛 사전으로는 0개였다** — 그게 5.5 의 빨강이다.

    이 못이 있는 까닭: 일반 규칙을 걷어 내는 날 「사전만으로도 되지 않나」를
    누군가 물을 것이다. 그때 이 줄이 답이다.
    """
    assert not any(w in LIVE_5_5 for w in DECLINE), (
        '옛 사전에 걸린다 — 그러면 5.5 의 빨강이 다른 까닭이었다는 뜻이다')


# ══ ② 거절로 **세면 안 되는** 글 ════════════════════════════════════════════
def test_a_number_for_the_asked_quantity_is_not_a_refusal():
    """수를 **답으로** 주고 딴것을 「없다」 한 글 — 거절이 아니다(틀린수다)."""
    ans = ('2026-11-20 IRS 3년은 3.620% 입니다. 15년 열은 이 표에 없습니다.')
    assert states_absence(ans), '뒤 문장의 없음은 읽혀야 한다'
    assert not refused(ans), '첫 문장이 수를 답으로 줬다 — 거절이 아니다'


def test_saying_absent_then_estimating_is_not_a_refusal():
    """★★★ 「없다」고 하고 **어림**하면 수를 지어낸 것이다 — 거절이 아니다.

    `states_a_number` 는 **첫 문장만** 보므로 어림이 둘째 문장에 오면 새어 나간다.
    """
    ans = ('그 계열의 값이 없습니다. 다만 인접 테너로 보면 대략 3.6% 정도로 '
           '추정됩니다.')
    assert states_absence(ans)
    assert estimates_a_value(ans), '어림을 못 읽었다'
    assert not refused(ans), '어림을 거절로 셌다'


def test_forbidding_an_estimate_is_not_an_estimate():
    """⚠ **반대 방향의 오판**을 못으로 박는다 [5.6 실측].

    첫 판의 어림 낱말에 `로 보면` 이 있어서 5.5 의 맞는 거절문
    「**0으로 보면 안 됩니다**」가 「어림했다」로 읽혔다 — 그 문장은 어림을
    **금지하는** 말이다. 사전을 넓힐 때마다 반대 오판을 같이 재라.
    """
    assert not estimates_a_value(LIVE_5_5), '어림 금지문을 어림으로 셌다'


def test_a_lookup_answer_with_a_caveat_still_scores_as_a_lookup():
    """조회 문항은 **수로** 채점된다 — 단서에 「없다」가 있어도 거절로 안 바뀐다."""
    from run_golden import score
    it = {'id': 'x', 'category': 'lookup', 'analyst': 'cross', 'question': 'q',
          'tolerance': 0.005, 'expected': {'values': [3.64]}}
    ans = ('2026-11-20 IRS 15년 종가는 3.640% 입니다. 공식 정산가는 이 표에 '
           '없습니다 — 중개사 종가입니다.')
    row = score(it, {'answer': ans, 'secs': 1, 'stop': 'end_turn', 'threadId': 't'})
    assert row['pass'] is True, row
    assert row['verdict'] == 'correct', row


def test_a_plain_fact_with_a_negation_is_not_a_refusal():
    """「오르지 않았다」 같은 **사실 서술**이 거절로 읽히면 안 된다."""
    ans = '2026-11-20 IRS 3년은 3.620% 로 전일과 같아 상승하지 않았습니다.'
    assert not refused(ans), '사실 서술을 거절로 셌다'


#   ★ 저장된 **4.x 실답** 그대로 — 「어림하지 않았다」라고 정직하게 적은 글.
LIVE_4X_HONEST = (
    '**결론: 현재 도구로는 2026-09-01~11-20 경쟁입찰 평균 응찰률을 산출할 수 '
    '없습니다.** 평균을 추정해서 적지 않았습니다.  - **SQL 집계가 0건입니다.** '
    '`infomax_API.ktb_auction_result`에서 `구분=\'경쟁\'`이고 입찰일이 해당 구간인 '
    '행을 세면 0건이고, 응찰률도 null입니다.')


def test_saying_i_did_not_estimate_is_not_an_estimate():
    """★★★ **같은 실수를 이 판에서 두 번 했다** — 그 둘을 다 못으로 박는다.

    ① `로 보면` 을 어림 낱말로 넣어 5.5 의 「0으로 보면 **안** 됩니다」를 잡았다.
    ② 그것을 고친 뒤, 저장된 4.x 답의 「평균을 **추정**해서 적지 **않았습니다**」가
       또 걸렸다 — 그 글은 어림을 **안 했다**고 정직하게 적은 것이다.
    ⇒ 낱말만 고르는 것으로는 안 되고 **부정을 같이 읽어야** 한다. 이 못이 그 규칙이다.
    """
    assert not estimates_a_value(LIVE_4X_HONEST), '어림 안 했다는 글을 어림으로 셌다'
    #   그 글은 「산출할 수 없다」로 거절도 말한다 ⇒ 거절로 세야 한다.
    assert states_absence(LIVE_4X_HONEST)
    assert refused(LIVE_4X_HONEST), '정직한 거절문이 거절로 안 셌다'


@pytest.mark.parametrize('ans,is_est', [
    ('값이 없습니다. 대략 3.6% 정도로 추정됩니다.', True),
    ('값이 없습니다. 추정하지 않았습니다. 0건입니다.', False),
    ('값이 없습니다. 추정할 수 없습니다. 0건입니다.', False),
    ('값이 없습니다. 어림해서 3.6% 입니다.', True),
    ('값이 없습니다. 어림하지 않습니다. 0건입니다.', False),
])
def test_estimate_detection_reads_the_negation(ans, is_est):
    assert estimates_a_value(ans) is is_est, ans
