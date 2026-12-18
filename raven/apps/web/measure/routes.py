# -*- coding: utf-8 -*-
"""화면 목록은 **`lib/ia.ts` 에서만** 나온다 — 손으로 적지 않는다.

★★★ **왜 생겼나.** 세션 1 의 기준선 둘이 **34화면**을 쟀는데 앱은 **35화면**이다.
`risk/paper` 가 빠졌고, 까닭은 내가 `tools/check_routes.py` 의 출력을 `head` 로 **잘라서
베꼈기** 때문이다. 손으로 적은 목록은 **적는 순간부터 낡는다** — 화면이 하나 생기면
자가 조용히 그 화면을 안 보고, 「전부 쟀다」고 보고한다.

⇒ 목록을 **IA 에서 읽는다.** `lib/ia.ts` 가 라우트 정본이고(`check_routes.py` 도 그걸 읽는다)
  거기 없는 화면은 나브에 없는 화면이다.

⚠ 되보내기만 하는 라우트(`curve/change` 등 307)는 IA 에 **없고** 그게 의도다 — 그래서
  이 목록에도 안 들어온다. 그 넷을 재려면 그 사실을 아는 자가 따로 재야 한다.
"""

from __future__ import annotations

import pathlib
import re

WEB = pathlib.Path(__file__).resolve().parent.parent
IA = WEB / 'lib' / 'ia.ts'

#   `id:` 와 `label:` 사이에 **주석이 올 수 있다**(`check_routes.py` 가 그 사고를 적어 뒀다).
_MARK = re.compile(r"id:\s*'([^']+)'\s*,(?:\s|/\*[\s\S]*?\*/|//[^\n]*)*label:\s*'([^']+)'")
_SUBS = re.compile(r"\bsubs:\s*\[")


def ia_routes() -> list[str]:
    """`상위/하위` 꼴의 화면 목록. 상위인가 = **다음 `id:` 가 나오기 전에** `subs:` 가 있나."""
    src = IA.read_text(encoding='utf-8')
    marks = list(_MARK.finditer(src))
    if not marks:
        raise SystemExit(f'⛔ {IA} 에서 화면을 하나도 못 읽었다 — 꼴이 바뀌었으면 이 자도 고쳐라')
    out: list[str] = []
    top: str | None = None
    for i, m in enumerate(marks):
        nxt = marks[i + 1].start() if i + 1 < len(marks) else len(src)
        if _SUBS.search(src[m.end():nxt]):
            top = m.group(1)
        elif top:
            out.append(f'{top}/{m.group(1)}')
    if len(out) < 20:
        raise SystemExit(f'⛔ 화면이 {len(out)}개로 읽혔다 — 너무 적다. 파서가 깨졌을 것이다')
    return out
