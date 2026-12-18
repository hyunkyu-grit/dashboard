# -*- coding: utf-8 -*-
"""표 등록부(`apps/web/lib/tables.json`)를 읽고 **박자로** 묵음을 판정한다.

왜 박자인가 (2026-11-26 D2)
────────────────────────────────────────────────────────────────────────────────
묵음을 「30일」 한 수로 재자는 안이 있었다. 재 보니 **내용 있는 646표 중 약 240**이
걸리는데 그 가운데 멀쩡한 것이 섞인다:
  · 입찰·바이백·지표지정은 **이벤트**다 — 두 달 조용한 것이 정상이다.
  · 만기표·입찰일정은 **앞날**이 정상이다(마지막 날짜가 미래).
  · 마스터·코드표는 날짜로 잴 것이 아니다.
반대로 **매일 와야 하는 표**가 29일 묵어도 그 규칙은 초록이다. ⇒ 한 수로는 못 재고
표마다 적어 둔 박자로 재야 한다.

★ 이벤트 표의 묵음은 **날짜로 못 판정한다** — 「일이 있었는데 안 들어왔나」는 다른 원천이
  답한다. 그래서 이 모듈은 이벤트 표를 **「못 잼」으로 적고 통과시키지 않는다**(초록이
  아니라 «안 쟀다»다). 지표지정은 `tools/check_bench.py` 가 입찰로 교차 확인한다.
"""
from __future__ import annotations

import datetime as dt
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
REG = ROOT / 'apps' / 'web' / 'lib' / 'tables.json'

#   박자별 **허용 공백**(달력일). `daily` 는 주말·휴일을 품도록 넉넉히 4일.
#   ⚠ 거래일로 세는 쪽이 옳지만 그러려면 휴일표가 필요하고, 이 모듈은 휴일표 없이도
#     돌아야 한다(덤프보다 먼저 도는 자리에서 불릴 수 있다) ⇒ 달력일 + 여유.
TOLERANCE_DAYS = {
    'daily': 4,
    'weekly': 10,
    'monthly': 40,
    'quarterly': 100,
    'annual': 400,
}
#   날짜로 **안 재는** 박자.
NOT_BY_DATE = {'event', 'forward', 'reference'}


def load() -> dict:
    return json.loads(REG.read_text(encoding='utf-8'))


def dead_patterns(reg: dict) -> list[re.Pattern]:
    """무시 목록의 열쇠를 정규식으로 — `infomax.matrix_*` 꼴과 `{a,b}` 꼴을 받는다."""
    out = []
    for k in reg.get('ignore_dead', {}):
        if k == '_':
            continue
        p = re.escape(k)
        p = p.replace(r'\*', '.*')
        p = re.sub(r'\\\{([^}]*)\\\}', lambda m: '(?:' + m.group(1).replace(',', '|') + ')', p)
        p = p.replace(r'\ ', r'\s*')
        out.append(re.compile('^' + p))
    return out


def is_dead(name: str, pats: list[re.Pattern]) -> bool:
    return any(p.match(name) for p in pats)


def judge(cadence: str, last: dt.date | None, today: dt.date,
          has_reader: bool = True) -> tuple[str, str]:
    """(판정, 왜) — `ok` · `stale` · `stale-unread` · `unmeasured`.

    ★★★ **묵음을 둘로 가른다** [OWNER 2026-11-26 D2]:
      · 묵었는데 **읽는 자가 있다** → `stale`(빨강). 화면이 묵은 수를 세우고 있다는 뜻이고
        이 리포에서 그것은 고장이다(`ontherun_schedule` 이 바로 그 꼴이었다).
      · 묵었는데 **읽는 자가 0** → `stale-unread`. 아직 아무 화면도 안 쓰므로 고장이
        아니다 — 세어서 **보이되** 빨강은 아니다. 쓰기 시작하는 순간 빨강이 된다.
    """
    if cadence in NOT_BY_DATE:
        return 'unmeasured', f'{cadence} — 날짜로 안 잰다'
    if last is None:
        return 'unmeasured', '날짜 열이 없다'
    gap = (today - last).days
    tol = TOLERANCE_DAYS.get(cadence)
    if tol is None:
        return 'unmeasured', f'모르는 박자 `{cadence}`'
    if gap < 0:
        return 'ok', f'앞날 {-gap}일'
    if gap <= tol:
        return 'ok', f'{gap}일 (허용 {tol})'
    return ('stale' if has_reader else 'stale-unread'), f'{gap}일 (허용 {tol})'
