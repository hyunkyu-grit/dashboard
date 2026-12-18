# -*- coding: utf-8 -*-
"""**훑을 것이 0 이면 통과가 아니다.**

[OWNER 2026-11-05 ④] 「네가 세운 규칙을 전부에 적용해라 — 훑을 자리가 0 이면 rc 2 이고
절대 초록이 아니다. **아무것도 못 찾은 검사는 꺼진 검사다.**」

── 왜 ──────────────────────────────────────────────────────────────────────
이 리포에서 **세 번** 났다. 가장 비싼 판은 가드가 **존재하지 않는 절대경로**를 읽어
조용히 넘어가며 몇 달간 초록이었던 것이다. 그 뒤로도 펄 다섯이 숙주가 여섯 줄짜리
redirect 로 바뀌면서 전부 「심지도 못함」이 됐고, 요약 줄에서 그것이 「안 걸림」과
**글자가 같았다**.

핵심은 수가 아니라 **rc 다**:
  rc 0  훑었고 깨끗하다
  rc 1  훑었고 **결함을 찾았다**
  rc 2  **못 훑었다** — 판정이 아니다

셋을 안 가르면 「검사를 못 돌렸다」가 「통과」로 보고되고, 그 보고를 받은 사람은
고칠 것이 없다고 믿는다.

⚠ **「0 이 정상인 자리」에는 쓰지 마라.** 「위반 0건」은 좋은 것이고 이 함수가 말하는
  것이 아니다. 이 함수는 **「셀 대상이 0」**을 말한다 — 위반을 셀 자리가 없으면 그
  검사는 아무 말도 안 한 것이다.
"""

from __future__ import annotations

import sys


class EmptyScope(Exception):
    """훑을 것이 없다. **판정이 아니다.**"""


def require(n: int, what: str, hint: str = '') -> None:
    """`n` 이 0 이면 던진다. 부르는 쪽은 `main()` 에서 받아 **rc 2** 로 죽는다."""
    if n > 0:
        return
    msg = f'훑을 것이 **0** 이다: {what}'
    if hint:
        msg += chr(10) + f'  {hint}'
    msg += chr(10) + '  ⇒ 이것은 **통과가 아니라 못 돌린 것**이다(rc 2). 범위부터 고쳐라.'
    raise EmptyScope(msg)


def guard(fn):
    """`main()` 을 감싸 `EmptyScope` 를 **rc 2** 로 바꾼다."""

    def wrapped(*a, **k):
        try:
            return fn(*a, **k)
        except EmptyScope as e:
            print(f'⛔ {e}', file=sys.stderr)
            print(f'⛔ {e}')
            return 2

    return wrapped
