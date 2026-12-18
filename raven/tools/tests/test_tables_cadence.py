# -*- coding: utf-8 -*-
"""박자 판정이 **심은 결함에 빨개지나** — 초록은 아무것도 증명하지 않는다.

지키는 것(2026-11-26 D2):
  · 매일 와야 하는 표가 비면 **빨강** — 단, 읽는 자가 있을 때만(없으면 적어 둘 일).
  · 이벤트·앞날·마스터는 **날짜로 안 잰다** — 「못 잼」이고 통과가 아니다.
  · 죽은 표 무늬(`infomax.matrix_*` 따위)는 자가 **안 본다**.
"""
from __future__ import annotations

import datetime as dt
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import tables as treg  # noqa: E402

TODAY = dt.date(2026, 11, 26)


def test_daily_stale_with_reader_is_red():
    v, _ = treg.judge("daily", dt.date(2026, 11, 13), TODAY, has_reader=True)
    assert v == "stale"


def test_daily_stale_without_reader_is_not_red():
    v, _ = treg.judge("daily", dt.date(2026, 11, 13), TODAY, has_reader=False)
    assert v == "stale-unread"


def test_daily_fresh_is_green():
    v, _ = treg.judge("daily", dt.date(2026, 11, 25), TODAY, has_reader=True)
    assert v == "ok"


def test_event_is_not_judged_by_date():
    #   입찰·지표지정은 두 달 조용해도 정상이다. 「초록」이 아니라 **「못 잼」**이어야 한다.
    v, _ = treg.judge("event", dt.date(2026, 8, 10), TODAY, has_reader=True)
    assert v == "unmeasured"


def test_forward_table_is_not_stale():
    #   만기표는 마지막 날짜가 **미래**인 것이 정상이다.
    v, _ = treg.judge("forward", dt.date(2027, 12, 31), TODAY, has_reader=True)
    assert v == "unmeasured"


def test_monthly_within_cadence_is_green():
    #   30일 한 수로 재면 월간 표가 빨개진다 — 그래서 박자가 있다.
    v, _ = treg.judge("monthly", dt.date(2026, 10, 31), TODAY, has_reader=True)
    assert v == "ok"


def test_dead_patterns_match_the_replaced_tables():
    reg = treg.load()
    pats = treg.dead_patterns(reg)
    assert treg.is_dead("infomax.matrix_회사채", pats)
    assert treg.is_dead("infomax.공사 스왑 롤", pats)
    assert not treg.is_dead("infomax_API.kofia_siga_matrix", pats), "후계는 죽은 것이 아니다"


def test_registry_entries_have_cadence_and_what():
    reg = treg.load()
    for name, meta in reg["tables"].items():
        assert meta.get("cadence"), name
        assert meta.get("what"), name
        if meta["cadence"] not in treg.NOT_BY_DATE:
            assert meta.get("datecol"), f"{name} — 날짜로 재는데 날짜 열이 없다"
