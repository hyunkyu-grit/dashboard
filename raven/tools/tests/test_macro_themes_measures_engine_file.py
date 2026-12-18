# -*- coding: utf-8 -*-
"""**계기는 엔진이 먹는 파일을 잰다**는 못. [OWNER 2026-12-02 결정 B]

    python -m pytest tools/tests -q

왜 생겼나 (실측 2026-12-02). `macro_themes_daily.csv` 가 **두 벌**이었다:

    02_apps/sauron-v2/backend/data/…   2,879행 · 마지막 2026-09-07  ← 엔진이 읽는다
    03_data/krw-macro-vintage/out/…    2,936행 · 마지막 2026-12-01  ← 계기가 읽었다

`backend/app/momentum.py:96` 의 `THEMES_CSV` 가 앞엣것이고, 레인에서 그리로 복사하던
아침 굽기가 **2026-09-09 에 멈췄다**(복사하는 스크립트가 어디에도 없다). 그런데 덤프의
`macroAsOf` 는 레지스트리가 잰 뒷것(12-01)을 적었다 ⇒ 화면이 **9월 거시에 12월 날짜**를
붙였다. 2026-11-25 에 「묵은 값에 신선한 날짜」를 막으려 넣은 바로 그 덮어쓰기가,
**다른 파일을 재는 바람에** 거꾸로 세탁을 하고 있었다.

⇒ 고친 것은 **`loc` 한 칸**이다. 이 파일은 그것이 되돌아가지 못하게 한다.

파일을 **읽지 않는다** — 경로 셈과 순수 함수 `assess()` 만 본다. 복사가 되살아나면
그 파일의 내용만 바뀌고 이 못은 그대로 선다.
"""

from __future__ import annotations

import datetime as dt
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent))

import check_freshness as F  # noqa: E402
import sources as REG  # noqa: E402

#: `backend/app/momentum.py:96` 이 적는 그 자리 — 거기 적힌 식을 **그대로** 다시 센다.
#:   THEMES_CSV = os.path.join(dirname(abspath(__file__)), '..', 'data',
#:                             'macro_themes_daily.csv')
ARGUS = HERE.parent.parent.parent                      # …/02_apps/argus
APPS = ARGUS.parent                                    # …/02_apps
ENGINE_FILE = (APPS / 'sauron-v2' / 'backend' / 'app' / '..' / 'data'
               / 'macro_themes_daily.csv')

TODAY = dt.date(2026, 12, 2)


def test_loc_resolves_to_the_file_the_engine_reads():
    """레지스트리의 `loc` 이 **엔진의 사본**으로 풀려야 한다."""
    loc = REG.source('macro-themes')['loc']
    assert (F.DATA / loc).resolve() == ENGINE_FILE.resolve()


def test_loc_is_not_the_lane_copy():
    """레인 사본을 재면 9월 값에 12월 날짜가 붙는다 — 그 자리로 되돌아가지 못하게."""
    loc = REG.source('macro-themes')['loc']
    lane = F.DATA / 'krw-macro-vintage' / 'out' / 'macro_themes_daily.csv'
    assert (F.DATA / loc).resolve() != lane.resolve()


def test_september_content_is_stale():
    """통과 조건 ① — 엔진 사본의 내용(2026-09-07)은 `stale` 이다."""
    r = F.assess('macro-themes', dt.date(2026, 9, 7), TODAY)
    assert r['level'] == 'stale'
    assert r['content'] == '2026-09-07'


def test_frozen_status_does_not_mask_the_level():
    """★ `status: "frozen"` 은 **`level` 을 가리지 않는다** — `failing` 만 바꾼다.

    오너가 결정 전에 물은 그것이다. `assess()` 는 `level` 을 **내용 날짜와 기대지연**
    으로만 내므로, 동결 꼬리표가 「허용된 낡음」으로 바꿔치지 않는다. 그리고 복사가
    되살아나면 같은 꼬리표로 **current** 가 된다 — 둘을 한자리에서 못으로 박는다.
    """
    assert REG.source('macro-themes')['status'] == 'frozen'
    stale = F.assess('macro-themes', dt.date(2026, 9, 7), TODAY)
    fresh = F.assess('macro-themes', dt.date(2026, 12, 1), TODAY)
    assert (stale['level'], fresh['level']) == ('stale', 'current')
    #   동결은 「게이트가 세는 수」에서만 빼 준다 — 판정 자체는 안 무르게 한다.
    assert stale['failing'] is False


def test_accept_text_is_untouched():
    """`accept` 는 화면(`macroWhy`)에 그대로 적힌다 ⇒ 결정 B 는 그 글자를 안 바꿨다."""
    assert REG.source('macro-themes')['accept'].startswith('FROZEN_AT.txt')
