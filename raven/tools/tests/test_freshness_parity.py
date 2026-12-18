# -*- coding: utf-8 -*-
"""낡음을 판정하는 자가 **둘**이다 — 갈리지 않나 [5.4 S2].

    python -m pytest tools/tests -q

★★★ **왜 생겼나.** 5.4 가 Huginn 의 `freshness` 도구를 **표의 제 박자**로 판정하게
  고쳤다(앞 판은 평평했다: `age==0 current · 1 behind · 그 밖 stale`). 그 셈은 이 리포에
  **이미 있었다** — `tools/check_freshness.py::assess` 다. 그런데 Huginn 쪽은 「자료 파일
  하나를 읽는 모듈」이라는 규율(`huginn/sources.py` 머리말) 때문에 `tools/` 를 import
  하지 않는다 ⇒ 셈이 **두 자리**에 산다.

  이 리포는 그 모양을 이미 한 번 겪었고 자를 만들어 뒀다 — `registry.json` 의 독자가
  TS 와 파이썬 둘이라 `check_registry_parity.py` 가 **푸는 쪽이 갈리나**를 센다(실제로
  한 번 갈렸다). 같은 자를 여기 둔다: **구현은 둘이어도 답은 하나**여야 한다.

⚠ DB·망을 안 탄다. 두 순수 함수에 같은 수를 넣어 본다.
⚠ 이 자가 빨개지면 고칠 것은 **둘 중 하나를 다른 쪽에 맞추는 것**이고, 어느 쪽이
  정본인지는 `tools/check_freshness.py::assess` 다(그 자가 게이트 밖이지만 먼저 있었고
  `tools/tests/test_freshness.py` 가 그 판정을 날짜까지 못으로 박아 뒀다).
"""

from __future__ import annotations

import datetime as dt
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve()
ROOT = HERE.parent.parent.parent
sys.path.insert(0, str(HERE.parent.parent))
sys.path.insert(0, str(ROOT / 'huginn-server'))

import check_freshness as F  # noqa: E402
import sources as PYREG  # noqa: E402

from huginn import sources as HREG  # noqa: E402

#   기대지연을 **아는 값들로 둘러** 본다 — 경계가 셋이다: 절반 · 딱 맞음 · 넘김.
EXPECTS = (0, 1, 2, 3, 5, 45, 65, 95, 120)
AGES = tuple(range(0, 14)) + (44, 45, 46, 64, 65, 66, 94, 95, 96, 119, 120, 121)


def _level_of_assess(age: int, expect: int) -> str:
    """`assess()` 의 판정만 끌어낸다 — 그 자는 원천 하나를 받으므로 날짜로 역산한다.

    ★ 판정을 **복제하지 않는다.** 복제하면 이 시험이 「내가 적은 규칙과 내가 적은
      규칙이 같나」를 재게 되고, 그건 아무것도 증명하지 않는다. `lagKind='cal'` 짜리
      원천 하나를 골라 `content` 를 `today - age` 로 놓고 **그 자를 부른다.**
    """
    sid, today = 'ecos-103Y002', dt.date(2026, 11, 30)
    s = PYREG.source(sid)
    assert s['lagKind'] == 'cal', '달력일 원천이어야 age = (today - content).days 가 된다'
    keep = s['expectLag']
    try:
        s['expectLag'] = expect
        return F.assess(sid, today - dt.timedelta(days=age), today)['level']
    finally:
        s['expectLag'] = keep


def test_the_two_level_rules_agree_everywhere_we_measure():
    """★★★ 같은 (나이, 기대지연)에 **같은 글자**가 나오나."""
    bad = []
    for expect in EXPECTS:
        for age in AGES:
            a = _level_of_assess(age, expect)
            b = HREG.level_for(age, expect)
            if a != b:
                bad.append(f'나이 {age} · 기대 {expect}: tools={a} huginn={b}')
    assert not bad, '낡음 판정이 두 자리에서 갈린다 — ' + ' · '.join(bad[:8])


def test_no_date_means_stale_in_both():
    """빈 표(최신일이 없다)는 **둘 다 stale** 이다 — 「모른다」가 「신선하다」가 되면 안 된다."""
    assert HREG.level_for(None, 3) == 'stale'
    row = F.assess('ecos-103Y002', None, dt.date(2026, 11, 30))
    assert row['level'] == 'stale'


def test_both_modules_read_the_same_registry_file():
    """두 자가 **같은 파일**을 보나 — 다른 파일을 보면 위 못이 뜻을 잃는다."""
    assert PYREG.PATH.resolve() == (
        (ROOT / 'huginn-server' / HREG.CFG.raw['paths']['source_registry'])
        .resolve()), (f'{PYREG.PATH} ↔ '
                      f'{HREG.CFG.raw["paths"]["source_registry"]}')
