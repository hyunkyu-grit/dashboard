# -*- coding: utf-8 -*-
"""PASS 5.3 — **달력과 신선도를 가른다** [S2].

★★★ **왜 이 파일이 생겼나.** 5.2 는 `test_tools.py::test_all_nine_tools_answer` 의
  빨강을 보고 「덤프가 2026-11-27 뒤로 안 돌았다」고 적었다. 셋이 틀렸다:
    ① 덤프 작업은 **평일 전용**이고 11-28·29 는 주말이었다(안 돈 것이 설계다).
    ② **Huginn 은 덤프 파일을 안 읽는다** — 도구는 MariaDB 를 직접 읽는다.
       덤프가 쓰는 것은 화면의 입력(`public/data/*.json`)이다 ⇒ 둘 사이에 길이 없다.
    ③ 그 표는 **제 주기 안에서 신선했다**(`bbg_data.timeseries` 11-27 · 나이 1영업일 ·
       기대 2영업일). 빨간 것은 **시험의 날**이었다 — `asof=오늘(월)` 에 3일 창을 물으면
       토·일·월이고 거기엔 장이 없다.
  ⇒ 한 빨강이 **두 가지**를 말하고 있었다: 「시험이 달력을 본다」와 「표가 낡았나」.
    그래서 다음 사람이 엉뚱한 자리를 고치려 들었다(덤프). **둘을 가른다**:
      · 날을 못 박는 쪽 → `test_tools.py::FROZEN_ASOF`
      · 표가 **제 주기**로 낡았나를 묻는 쪽 → **이 파일**

⚠ 라이브 DB 를 때린다(모델은 안 부른다 — 돈이 안 든다).
"""
from __future__ import annotations

import ast
import datetime as dt
import pathlib

import pytest

from huginn import sources as REG
from huginn import tools

HERE = pathlib.Path(__file__).resolve().parent


# ══ ① 주기는 **레지스트리**가 든다 — 평평한 30일이 아니다 ═══════════════════
#   ★ 표마다 다르다: 사내 종가는 3영업일, bbg 는 2영업일, ECOS 월간은 65~120 달력일.
#     「30일」 한 수로 재면 월간은 영영 안 걸리고 일간은 나흘 늦어도 조용하다.
#     그 수들은 `apps/web/lib/sources.json` 의 `expectLag`·`lagKind` 다.

#   ── 주기가 **없는 것이 맞는** 표 — 사전이 **레지스트리로 갔다** [5.4 S2].
#     ★★★ 까닭: `freshness` **도구**도 같은 사전이 필요해졌다(낡음을 박자로 판정하게
#       되면서). 두 자리에 두면 「도구가 봐주는 표」와 「못이 봐주는 표」가 갈리고,
#       그러면 다음 사람이 초록을 얻으려고 **쉬운 쪽**에 이름을 더한다.
#     정본: `apps/web/lib/sources.json` 의 `noCycle` (줄마다 까닭이 적혀 있다).
NO_CYCLE: dict[str, str] = REG.no_cycle()

NOT_A_SOURCE_TOOL = ('freshness', 'sql_read')


def answer_tables() -> list[str]:
    """아홉 도구가 **답을 만들 때 읽는** 표 — 카탈로그에서 뽑는다(손으로 안 적는다)."""
    out: set[str] = set()
    for name, spec in tools.CATALOG.items():
        if name in NOT_A_SOURCE_TOOL:
            continue
        out |= set(spec['tables'])
    return sorted(out - set(NO_CYCLE))


#   ★★★ `cycle_of` 를 **지웠다** [5.4 S2] — `huginn.sources.cycle` 이 같은 일을 하고
#     **도구(`freshness`)가 그것을 쓴다.** 사본으로 두면 도구가 보는 박자와 못이 보는
#     박자가 갈린다(그 둘이 갈리면 못은 초록인데 모델이 「묵었다」로 읽는다).
cycle_of = REG.cycle


# ══ ② 못 — 도구가 읽는 표가 **제 주기**를 넘기면 빨강 ══════════════════════
def test_every_tool_source_table_is_inside_its_own_cycle():
    """★★★ 이 판의 새 못. 「표가 낡았다」를 **달력과 따로** 묻는다.

    나이는 `freshness` 도구가 센 영업일 나이를 쓴다 — 주말·휴장일을 빼는 셈이
    **두 자리에 있으면 한 자리는 반드시 갈린다**(실측 2026-11-25: 같은 날 CLI 53,
    덤프 57). 달력 주기(`cal`)만 `asof` 에서 바로 센다.
    """
    want = answer_tables()
    assert want, '과녁이 0 개다 — 고르개가 빗나갔다'
    r = tools.freshness(tables=want)
    assert r['ok'] is True, r['absent']
    by = {row['table']: row for row in r['data']}
    missing = sorted(set(want) - set(by))
    assert not missing, f'신선도 표가 이 표들을 모른다: {missing}'

    today = dt.date.today()
    stale = []
    for loc in want:
        row = by[loc]
        expect, kind = cycle_of(loc)
        if row['asof'] is None:
            stale.append(f'{loc}: 최신일이 없다(빈 표)')
            continue
        age = (row['ageBusinessDays'] if kind == 'bd'
               else (today - dt.date.fromisoformat(row['asof'])).days)
        if age > expect:
            stale.append(f'{loc}: {row["asof"]} · 나이 {age}{kind} > 기대 {expect}{kind}')
    assert not stale, '도구가 읽는 표가 제 주기를 넘겼다 — ' + ' · '.join(stale)


# ══ ③ 그 못이 **울릴 수 있나** — 날을 옮겨 심는다 ═══════════════════════════
class _Clock:
    """`tools.dt` 자리에 꽂는 그림자 — **오늘만** 옮긴다(나머지는 그대로 넘긴다).

    ★ 이 자가 있는 까닭: 「빠진 덤프 뒤의 월요일」은 **코드의 결함이 아니라 날**이다 ⇒
      심을 것이 글자가 아니라 **달력**이다. 자료를 지우거나 레지스트리를 고쳐 심으면
      「그 자가 낡음을 보나」가 아니라 「그 자가 내 거짓 자료를 보나」를 재게 된다.
    """

    def __init__(self, day: dt.date) -> None:
        clock = self

        class _Date(dt.date):
            @classmethod
            def today(cls) -> dt.date:        # noqa: D102
                return clock.day

        self.day = day
        self.date = _Date
        self.timedelta = dt.timedelta
        self.datetime = dt.datetime


def test_a_monday_after_a_missed_dump_turns_this_red(monkeypatch):
    """★★★ **심기.** 오늘을 11-27 자료에서 한 주 뒤 월요일로 옮기면 빨개져야 한다.

    2026-12-07(월)은 11-27(금)에서 **6영업일** 뒤다(11-30~12-04 다섯 + 12-07). 도구가
    읽는 표는 기대지연이 2~3영업일이므로 **전부** 넘긴다 ⇒ 조용하면 이 못이 눈먼 것이다.
    ⚠ 이 자가 `freshness` 도구를 **거쳐** 재는지도 같이 센다 — 도구의 나이 셈이
      오늘을 안 보면(박아 둔 수라면) 이 심기가 조용하다.
    """
    monkeypatch.setattr(tools, 'dt', _Clock(dt.date(2026, 12, 7)))
    with pytest.raises(AssertionError) as e:
        test_every_tool_source_table_is_inside_its_own_cycle()
    assert '제 주기를 넘겼' in str(e.value), str(e.value)[:200]


# ══ ④ 달력을 보는 시험이 **다시 안 생기게** ════════════════════════════════
def test_the_nine_tool_test_does_not_read_the_clock():
    """`test_all_nine_tools_answer` 가 `date.today()` 를 쓰면 **월요일마다 빨갛다**.

    ★ 글자로 적는 대신 못으로 박는다 — 5.2 가 그 빨강을 사흘 들고 다녔고 까닭을
      엉뚱한 곳(덤프)에 적었다. 자리는 하나다: 날은 못 박고, 낡음은 ② 가 묻는다.
    """
    src = (HERE / 'test_tools.py').read_text(encoding='utf-8')
    tree = ast.parse(src)
    fn = next((n for n in tree.body
               if isinstance(n, ast.FunctionDef) and n.name == 'test_all_nine_tools_answer'),
              None)
    assert fn is not None, 'test_all_nine_tools_answer 가 없어졌다 — 못이 과녁을 잃었다'
    body = ast.get_source_segment(src, fn) or ''
    assert 'FROZEN_ASOF' in body, '못 박은 날을 안 쓴다'
    assert 'today()' not in body, '달력을 본다 — 월요일마다 빨개진다'
