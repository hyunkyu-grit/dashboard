# -*- coding: utf-8 -*-
"""원천 레지스트리를 Huginn 에서 읽는다 — 정본은 `apps/web/lib/sources.json` 하나.

★★★ **왜 읽나.** 이 서버는 「쓰지 않는 표」를 `tools.DENY` 에 **글자로** 들고 있었고
  신선도 날짜열을 `tools.FRESH` 에 **글자로** 들고 있었다. 그 둘이 레지스트리와 갈리면
  모델에게는 죽은 표가 계속 보이고, 화면은 안 보인다 — 같은 DB 를 두 지도로 보는 것이다.
  ⇒ 멈춘 표와 날짜열·단위덫은 **레지스트리에서 온다.** 여기 안 적는다.

⚠ `dbro.py` 와 달리 이것은 **자료 파일 하나를 읽는** 모듈이라 리포를 엮지 않는다.
  경로는 `config.toml` 의 `[paths] source_registry` 하나에서 온다.
⚠ 파일이 없으면 **터진다.** 조용히 빈손으로 돌면 죽은 표가 다시 모델에게 간다 —
  이 서버가 자격에 대해 쓰는 규율(`config.py` 머리)과 같은 자리다.
"""

from __future__ import annotations

import json
from typing import Any

from .config import CFG, ROOT


class MissingRegistry(RuntimeError):
    """원천 레지스트리가 없다. 기본값으로 때우지 않는다."""


def _load() -> dict[str, Any]:
    rel = CFG.raw['paths'].get('source_registry')
    if not rel:
        raise MissingRegistry('config.toml 의 [paths] 에 source_registry 가 없다')
    path = (ROOT / rel).resolve()
    if not path.exists():
        raise MissingRegistry(f'원천 레지스트리가 없다: {rel}')
    return json.loads(path.read_text(encoding='utf-8'))


DOC = _load()


def dead_deny() -> dict[str, str]:
    """`{스키마.표: 거부 까닭}` — 멈춘 표. `tools.DENY` 가 이것을 합친다."""
    return {d['loc']: (f'{d["stoppedOn"]} 에 멈췄다. {d["why"]} '
                       f'대신 쓸 것: {d["useInstead"]}')
            for d in DOC['dead']}


def sql_fresh() -> dict[str, tuple[str, str, str | None]]:
    """레지스트리의 SQL 원천에서 `{스키마.표: (날짜열, 꼴, 거르개)}`.

    한 표를 여러 원천이 가리키는 자리가 있다(`infomax_API.swap_hist` 는 IRS 커브와
    KOFR OIS 둘 · `ecos.series` 는 통계표 다섯). 표 단위 신선도는 **표 전체**가 알고
    싶은 것이라 거르개 없는 쪽을 남긴다 — 거르개가 붙은 수는 그 도구가 말한다.

    ★★★ **그런데 거르개가 꼭 필요한 표가 하나 있다.** `ecos.series.time` 은 한 열에
      네 가지 너비가 섞여 있다(실측 2026-11-25: 4자 연간 924행 · 6자 **월간과 분기**
      1,857,052 · 8자 일간 108,452). 거르개 없이 `MAX(time)` 을 재면 **`2026Q3`** 가
      나온다 — 'Q'(0x51) 가 '1'(0x31) 보다 커서 분기 라벨이 일자를 이긴다. 그 글자는
      일자도 월도 아니라 **아무 꼴로도 못 읽는다.**
    ⇒ 그래서 레지스트리가 `tableFresh: true` 로 **어느 조각이 그 표를 대표하나**를
      고르고, 그 거르개가 여기로 따라온다. 암묵적 순서에 기대지 않는다.
    """
    out: dict[str, tuple[str, str, str | None]] = {}
    chosen: set[str] = set()
    for s in DOC['sources']:
        if s['kind'] != 'sql':
            continue
        p = s['probe']
        loc = p.get('table') or s['loc']
        if '*' in loc:          # `infomax.국고통_*_잔고수량` 꼴은 표가 아니다
            continue
        kind = 'char8' if p['dateKind'] == 'char8' else (
            'yyyymm' if p['dateKind'] == 'yyyymm' else 'date')
        row = (p['dateCol'], kind, p.get('where'))
        if p.get('tableFresh'):
            out[loc], _ = row, chosen.add(loc)
            continue
        if loc in chosen:                    # 대표가 이미 정해졌다
            continue
        #   대표 지정이 없으면 **거르개 없는 쪽**을 둔다.
        if loc in out and p.get('where'):
            continue
        out[loc] = row
    return out


def unit_traps() -> list[dict[str, str]]:
    return DOC['unitTraps']


def trap_lines(max_lines: int | None = None) -> str:
    """모델이 읽을 한 덩이. **단위와 뜻**만 — 수는 넣지 않는다.

    ★★★ **상한을 지웠다** [5.4 S2]. 기본값이 `12` 였고 레지스트리의 덫이 **아홉**이라
      그동안은 전부 실렸다 — 그런데 이 판이 **일곱을 더해 열여섯**이 됐다. 상한이
      남아 있었으면 **새로 적은 덫 넷이 조용히 안 갔다**(뒤에 붙으므로 잘리는 쪽이
      정확히 새것이다). 「덫을 적었다」와 「덫이 모델에게 닿았다」는 다른 일이고,
      이 리포는 그 차이를 `trap_lines` 를 만들면서 이미 한 번 적었다.
    ⇒ 자르는 쪽을 **쓰는 자리가 정한다.** 상한이 필요하면 숫자를 넘겨라.
    """
    rows = unit_traps() if max_lines is None else unit_traps()[:max_lines]
    out = []
    for t in rows:
        unit = t.get('unit') or '-'
        out.append(f'· {t["what"]} ({unit}): {t["trap"]}')
    return '\n'.join(out)


#   ── 표 카탈로그 — **모델이 SQL 을 쓰기 «전»에 보는 것** ──────────────────────
#
#   ★★★ 왜 생겼나 (실측 2026-11-30). 울타리는 이미 넓었다 — `infomax`·`infomax_API`·
#     `sim_portfolio`·`bbg_data` 는 **표 제한이 없다**. 그런데 모델이 「어느 표가 무엇을
#     드나」를 알 길이 `schema_peek` 뿐이고 `infomax` 에는 표가 **1,287개**다 ⇒ 그 목록은
#     읽을 수 없고, 그래서 쓰지 않던 창고(등급 커브·OIS·KOFR·종목 축 수급·RP·크레딧
#     발행만기)가 **열려 있는데도** 한 번도 안 쓰였다. 막힌 것은 울타리가 아니라 **지도**다.
#   ★ `modelNote` 는 `notes` 와 **다른 내용**이다(같은 수를 두 자리에 두는 것이 아니다):
#     `notes` 는 사람이 읽는 **까닭·내력**이고, `modelNote` 는 SQL 을 쓰는 데 필요한
#     **뜻·단위·축·열 이름**이다. 까닭을 모델 맥락에 실으면 돈이고 안 읽힌다.
def catalog_lines() -> str:
    """`modelNote` 가 있는 원천만. **박자를 같이 적는다** — 낡음을 모델이 먼저 안다."""
    out = []
    for s in DOC['sources']:
        note = s.get('modelNote')
        if not note:
            continue
        loc = s['probe'].get('table') or s['loc']
        kind = str(s['lagKind'])
        beat = ('일이 있을 때만' if kind == 'event'
                else f'{s["freq"]}·{s["expectLag"]}{kind}')
        star = loc if loc == s['loc'] else f'{s["loc"]} (대표 {loc})'
        out.append(f'· {star} [{beat}] {note}')
    return '\n'.join(out)


def no_cycle() -> dict[str, str]:
    """`{스키마.표: 박자가 없는 것이 맞는 까닭}`. **기본은 실패다** — 줄마다 까닭을 적는다.

    ⚠ `tests/test_pass53.py` 의 `NO_CYCLE` 이 여기로 왔다. 사본으로 두면 도구가 봐주는
      표와 못이 봐주는 표가 갈리고, 그러면 다음 사람이 초록을 얻으려고 둘 중 **쉬운
      쪽**에 이름을 더한다.
    """
    return {k: v for k, v in DOC.get('noCycle', {}).items() if not k.startswith('_')}


def cycle(loc: str) -> tuple[int, str]:
    """그 표의 **제 박자** — `(기대지연, bd|cal|event)`.

    ★★★ 정본이 하나여야 하는 까닭 (5.3 S2 가 적은 그 까닭). 한 표를 여러 원천이
      가리키는 자리가 있다(`infomax_API.swap_hist` 는 IRS 커브와 KOFR OIS 둘) ⇒
      **대표(`tableFresh`)** 를 쓰고, 대표가 없으면 박자가 하나여야 한다. 둘이 다른
      박자로 같은 표를 가리키면 **고르지 않고 터진다** — 암묵적으로 하나를 고르면
      그 선택이 아무 데도 안 적히고 다음 사람이 반대쪽을 믿는다.
    ⚠ 이 함수가 `tests/test_pass53.py` 의 `cycle_of` 를 **대체한다.** 거기 사본으로
      두면 도구가 보는 박자와 못이 보는 박자가 갈린다.
    """
    rows = [s for s in DOC['sources']
            if s['kind'] == 'sql' and (s['probe'].get('table') or s['loc']) == loc]
    if not rows:
        raise KeyError(f'{loc} 이 원천 레지스트리에 없다 — 박자를 모르면 낡음을 못 센다')
    rep = [s for s in rows if s['probe'].get('tableFresh')]
    pick = rep or rows
    seen = {(int(s['expectLag']), str(s['lagKind'])) for s in pick}
    if len(seen) != 1:
        raise ValueError(f'{loc} 의 박자가 {seen} 로 갈린다 — 대표를 레지스트리에서 정하라')
    return seen.pop()


def level_for(age: int | None, expect: int) -> str:
    """나이 → `current|behind|stale`. **`tools/check_freshness.py::assess` 와 같은 셈.**

    ★★★ 그 자가 정본이고 이것은 Huginn 쪽 사본이다 — 엮지 않는 까닭은 이 모듈이
      「자료 파일 하나를 읽는」 자라는 규율(머리말)이고, **갈리지 않는 것은
      `tools/tests/test_freshness_parity.py` 가 센다**(이 리포가 `registry.json` 의
      두 독자에게 이미 쓰는 자다 — `check_registry_parity.py`).
    ⚠ 앞 판의 Huginn 쪽 규칙은 **평평했다**: `age==0 → current · 1 → behind · 그 밖 →
      stale`. 그러면 월간·이벤트 표가 멀쩡한데 모델이 「묵었다」로 읽고(ECOS 월간은
      기대지연 65~120일이다) 일간 표는 나흘 늦어도 `stale` 하나로 뭉갠다.
    """
    if age is None:
        return 'stale'
    if age > expect:
        return 'stale'
    if age * 2 > expect:
        return 'behind'
    return 'current'


def preferred_lines() -> str:
    """같은 값이 두 곳에 있을 때 **어느 쪽을 쓰나**."""
    return '\n'.join(
        f'· {p["item"]}: {p["use"]} 를 쓴다' + (f' ({p["over"]} 보다)' if p['over'] else '')
        + f' — {p["why"]}'
        for p in DOC['preferred'])
