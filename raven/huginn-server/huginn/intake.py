# -*- coding: utf-8 -*-
"""사람이 보낸 것을 받는 자 — 사유 정제와 속도 제한. **혼자 시험할 수 있어야** 한다.

라우트 안에 섞어 두면 「이 분기가 도나」를 재려고 HTTP 를 띄워야 하고, 그러면 아무도
안 잰다. 그래서 **순수 함수**로 뺀다.

★★★ 이 파일의 어느 것도 **모델을 부르지 않고 DB 를 읽지 않는다.** 피드백 경로는
  돈이 들면 안 된다 — 사람이 엄지를 누를 때마다 과금되면 그 단추는 결국 사라진다.
"""
from __future__ import annotations

import re
import time
import unicodedata
from collections import deque

#   한 줄 까닭의 길이. 다듬은 **뒤** 센다 — 공백만 300자 보내는 길을 막는다.
REASON_MAX = 280

#   제어문자 — 줄바꿈·탭까지 **전부** 뺀다. 「한 줄」이라고 했으면 한 줄이어야 하고,
#   남겨 두면 원장 JSONL 한 줄이 **여러 줄로 보이는** 자리가 생긴다.
#   ⚠ 유니코드 분류로 센다(`\x00`~`\x1f` 만 보면 U+2028 같은 줄 구분자를 놓친다).
_CONTROL = {'Cc', 'Cf', 'Zl', 'Zp'}


def clean_reason(raw: str | None) -> str | None:
    """사람이 친 한 줄. 제어문자를 걷고 다듬는다. 빈 글은 `None`.

    ⚠ **수를 가리지 않는다.** 이건 그 사람의 말이지 자료 사본이 아니다
      (`mask.py` 의 가르는 선과 같은 자리).
    """
    if raw is None:
        return None
    s = ''.join(' ' if unicodedata.category(ch) in _CONTROL else ch for ch in str(raw))
    s = re.sub(r'\s+', ' ', s).strip()
    return s or None


def reason_too_long(reason: str | None) -> bool:
    return reason is not None and len(reason) > REASON_MAX


class RateLimit:
    """사용자별 **구르는 창**. 넘으면 `False`.

    ★ 이 서버는 사내 PC 한 대에 한 프로세스다 ⇒ 메모리에 둔다. 재시작하면 잊는데,
      그것으로 **충분하다** — 이 자가 막는 것은 공격이 아니라 **눌린 단추의 폭주**
      (손가락이 미끄러지거나 화면이 되풀이해 보내는 것)다. 진짜 경계는 BFF 의 문지기다.
    ⚠ 창을 리스트로 두지 않는다 — 앞에서 버리는 일이 잦아 `deque` 가 맞다.
    """

    def __init__(self, limit: int = 30, window_s: float = 60.0) -> None:
        self.limit = limit
        self.window_s = window_s
        self._hits: dict[str, deque[float]] = {}

    def allow(self, user: str, now: float | None = None) -> bool:
        t = time.monotonic() if now is None else now
        q = self._hits.setdefault(user, deque())
        while q and t - q[0] > self.window_s:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(t)
        return True


def check_turn(thread: dict, turn: int) -> str | None:
    """그 턴이 **엄지를 누를 수 있는 자리**인가. 되면 `None`, 아니면 까닭.

    ★ 사람은 **답**에 엄지를 누른다. 제 질문에 누르는 것은 뜻이 없고, 없는 턴에
      누르는 것은 **다른 답에 붙는다** — 둘 다 조용히 틀린 자료를 만든다.
    """
    turns = thread.get('turns') or []
    if not isinstance(turn, int) or isinstance(turn, bool):
        return 'turn 은 정수다'
    if turn < 0 or turn >= len(turns):
        return '그 턴이 없다'
    if (turns[turn] or {}).get('role') != 'assistant':
        return '답이 아닌 턴에는 엄지를 못 누른다'
    return None
