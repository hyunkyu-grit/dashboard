# -*- coding: utf-8 -*-
"""캐시 프리픽스 — **도구 정의가 캐시 안에 있나.**

    .venv/Scripts/python -m pytest tests/test_cache_prefix.py -q

★★★ 왜 이 못이 필요한가. 공식 규약은 렌더 순서가 `tools` → `system` → `messages` 이고
  캐시는 **프리픽스 일치**다. 그래서 **마지막 system 블록**에 `cache_control` 을 걸면
  그 앞의 `tools` 까지 함께 캐시된다. 이 판에서 `sql_read` 설명에 단위덫 아홉을 실어
  도구 정의가 **2,252 → 4,104 토큰**으로 늘었다(실측 2026-11-25) — 그 1,852 토큰이
  캐시 «안»이냐 «밖»이냐로 질문당 값이 네 배 가까이 갈린다.

  · 캐시 안: 쓰기 한 번(1.25×) + 읽기 여섯 번(0.1×)
  · 캐시 밖: 입력 일곱 번(1.0×)

  글자로 「캐시된다」고 적어 두는 것은 자가 아니다. **요청의 모양을 재는 것**이 자다.
  이 시험은 상류를 **부르지 않는다** — `CLIENT` 를 가로채 kwargs 만 본다($0).
"""

from __future__ import annotations

import pytest

from huginn import llm, tools


class _Spy:
    """`CLIENT` 대역 — 요청 kwargs 를 잡아 두고 더 안 간다."""

    def __init__(self) -> None:
        self.seen: dict | None = None
        self.messages = self

    def count_tokens(self, **kw):          # noqa: ANN003
        return type('C', (), {'input_tokens': 10})()

    def create(self, **kw):                # noqa: ANN003
        self.seen = kw
        raise _Stop()


class _Stop(Exception):
    pass


def _capture(kind: str, with_tools: bool) -> dict:
    spy = _Spy()
    real = llm.CLIENT
    llm.CLIENT = spy                       # type: ignore[assignment]
    try:
        defs = tools.tool_defs(['freshness', 'sql_read']) if with_tools else None
        with pytest.raises(Exception):
            llm.call(kind=kind, system='STABLE SYSTEM TEXT',
                     messages=[{'role': 'user', 'content': 'x'}], tools=defs)
    finally:
        llm.CLIENT = real                  # type: ignore[assignment]
    assert spy.seen is not None, '요청이 만들어지지 않았다'
    return spy.seen


# ── 끊는 자리 ─────────────────────────────────────────────────────────────────

def test_cache_control_sits_on_the_last_system_block():
    kw = _capture('specialist', with_tools=True)
    sysblocks = kw['system']
    assert isinstance(sysblocks, list) and sysblocks, sysblocks
    assert sysblocks[-1].get('cache_control') == {'type': 'ephemeral'}


def test_exactly_one_breakpoint():
    """끊는 자리는 요청당 넷까지인데 **하나만** 쓴다 — 둘을 두면 뒤쪽이 앞쪽을 덮는다."""
    kw = _capture('specialist', with_tools=True)
    n = sum(1 for b in kw['system'] if isinstance(b, dict) and b.get('cache_control'))
    assert n == 1, kw['system']


def test_tools_are_sent_so_they_fall_inside_the_cached_prefix():
    """★ 도구가 **같은 요청에** 실려야 프리픽스에 든다(순서는 tools → system)."""
    kw = _capture('specialist', with_tools=True)
    assert kw.get('tools'), '도구가 요청에 없다 — 그러면 캐시할 프리픽스에도 없다'
    assert any(d['name'] == 'sql_read' for d in kw['tools'])


def test_the_cached_system_text_has_no_per_request_bytes():
    """프리픽스에 날짜·난수가 들어가면 **매번 캐시가 깨진다.**

    기준일은 system 이 아니라 사용자 메시지에 넣는다는 그 규약의 자리다.
    """
    import datetime as dt
    kw = _capture('specialist', with_tools=True)
    text = ' '.join(b['text'] for b in kw['system'])
    today = dt.date.today()
    for stamp in (today.isoformat(), today.strftime('%Y%m%d'), str(today.year)):
        assert stamp not in text, stamp


def test_tool_defs_are_sorted_so_the_prefix_bytes_are_stable():
    """순서가 흔들리면 프리픽스 바이트가 바뀌고 캐시가 매번 깨진다."""
    names = [d['name'] for d in tools.tool_defs()]
    assert names == sorted(names), names


def test_router_sends_no_tools_but_still_caches_its_system():
    kw = _capture('router', with_tools=False)
    assert 'tools' not in kw
    assert kw['system'][-1].get('cache_control') == {'type': 'ephemeral'}
