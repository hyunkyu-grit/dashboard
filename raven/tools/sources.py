# -*- coding: utf-8 -*-
"""원천 레지스트리를 **파이썬에서** 읽는다 — `tools/registry.py` 와 같은 모양.

    import sys; sys.path.insert(0, r'…/02_apps/argus/tools')
    from sources import load, source, expect_lag, dead_locs, probe_of

    load()                       # 한 번 읽고 캐시
    source('crs-basis')['status']        # 'stale-by-design'
    expect_lag('ecos-191Y001')           # (52, 'cal')
    dead_locs()                          # {'infomax.통안채_입찰': '2026-04-27', …}

★★★ **왜 이 파일이 있나.** `tools/registry.py` 머리의 그 까닭과 같다 — 원천 지도가 TS
  안에만 있으면 덤프(파이썬)와 Huginn 이 제 지도를 **다시 적게** 되고, 그 순간 「같은
  원천 같은 기대지연」이 한 자리에서만 거짓이 된다. 셋이 같은 JSON 을 본다.

⚠ **여기에 값을 적지 않는다.** 정본은 `apps/web/lib/sources.json` 하나다. 기본값을
  적어 두면(「없으면 2영업일」) 그 기본값이 두 번째 진실이 된다 ⇒ 없으면 **던진다**.
"""

from __future__ import annotations

import json
import pathlib
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / 'apps' / 'web' / 'lib' / 'sources.json'

_DOC: dict[str, Any] | None = None


def load(force: bool = False) -> dict[str, Any]:
    global _DOC
    doc = _DOC
    if doc is None or force:
        doc = json.loads(PATH.read_text(encoding='utf-8'))
        _DOC = doc
    return doc


def sources() -> list[dict[str, Any]]:
    return load()['sources']


def source(sid: str) -> dict[str, Any]:
    for s in sources():
        if s['id'] == sid:
            return s
    raise KeyError(f'레지스트리에 없는 원천 id: {sid}')


def expect_lag(sid: str) -> tuple[int, str]:
    """`(기대지연, 'bd'|'cal')`. 레지스트리에 없으면 **던진다**."""
    s = source(sid)
    return int(s['expectLag']), str(s['lagKind'])


def probe_of(sid: str) -> dict[str, Any]:
    """신선도를 어디서 어떻게 재나 — `kind` 와 `loc` 을 같이 돌려준다."""
    s = source(sid)
    p = dict(s['probe'])
    p['kind'] = s['kind']
    p['loc'] = s['loc']
    return p


def items() -> list[dict[str, Any]]:
    return load()['items']


def dead_locs() -> dict[str, str]:
    """`{스키마.표: 멈춘 날}`. 읽는 쪽을 막는 자가 이것을 본다."""
    return {d['loc']: d['stoppedOn'] for d in load()['dead']}


def dead_entries() -> list[dict[str, Any]]:
    return load()['dead']


def unit_traps() -> list[dict[str, Any]]:
    return load()['unitTraps']


def preferred() -> list[dict[str, Any]]:
    return load()['preferred']


def accept_reason(sid: str) -> str | None:
    """낡은 것이 **결정**인 자리의 까닭. 없으면 None — 그러면 그 낡음은 결함이다."""
    return source(sid).get('accept')
