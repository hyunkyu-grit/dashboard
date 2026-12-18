# -*- coding: utf-8 -*-
"""**흔들리는 값의 선언** — 자 둘이 읽는 **한 자리**.

    from volatile import VOLATILE_JS, SCREENS, live_reason

규약은 하나다: 흔들리는 값을 **화면이 그 노드에 적는다**.

    <span data-volatile="벽시계 — 분 자리가 run 마다 바뀐다">KST {clock}</span>

★★★ 왜 생겼나 [OWNER 2026-11-05 1a]. 세션 1이 「시계 한 자리는 흔들린다」를 알아내고
  `measure/numbers.py` **머리말에 산문으로** 적었다. 거기엔 「여기서 수를 추측해
  걸러내지 않는다」고까지 쓰여 있었다 — 곧 **관찰 기록**이지 기계가 읽는 자리가 아니다.
  그래서 2026-11-05 에 `today/home` 이 두 번 떠서 어긋났을 때 **아무것도 그것을 덮지
  않았다**. 「노드가 선언을 안 했나, 자가 선언을 안 읽나」가 아니라 **선언이 없었다.**

이 파일이 그 자리를 만든다. 지키는 규칙 둘:

  ① **선언한 값은 지우지 않고 «따로 적는다».** 조용히 빼면 수가 줄고, 그러면
     「33화면인데 35라고 말하는」 꼴이 된다 — 이 리포가 가장 싫어하는 모양이다.
  ② **선언에는 까닭이 있어야 한다.** 빈 `data-volatile` 은 선언이 아니라 회피다.

⚠ 이것은 **노드 하나**를 가리킨다. 화면 전체가 라이브인 것(`quotes/feed`·`quotes/bonds`)은
  **다른 장치**다 — `measure/live_screens.json` 과 그 만료 조건을 보라.
"""

from __future__ import annotations

import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
LIVE = HERE / 'live_screens.json'

#   두 자가 **같은 글자**를 쓴다 — 복붙하면 한쪽이 반드시 낡는다.
ATTR = 'data-volatile'

#   잎에서 「선언됐나」를 묻는 조각. 조상에 붙어도 딸린 글자를 덮는다 —
#   시계처럼 한 상자에 여러 토막이 서는 자리가 있다.
VOLATILE_JS = f"""(el) => {{
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {{
    const v = n.getAttribute('{ATTR}')
    if (v !== null) return v || '(까닭 없음)'
  }}
  return null
}}"""


def live_screens() -> dict[str, dict]:
    """**화면째 라이브**라고 선언된 것들. 없으면 빈 것."""
    if not LIVE.exists():
        return {}
    return json.loads(LIVE.read_text(encoding='utf-8')).get('screens', {})


def live_reason(route: str) -> str | None:
    s = live_screens().get(route)
    return s.get('why') if s else None
