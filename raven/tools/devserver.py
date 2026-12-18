# -*- coding: utf-8 -*-
"""dev 서버가 살아 있나 — **트리를 통째로 다시 쓰는 자가 마지막에 부른다.**

[OWNER 2026-11-05 ②] 「dev 서버 교훈을 **습관이 아니라 검사**로 만들어라. 트리를 통째로
다시 쓰는 도구는 **마지막 단계로** `:3177` 이 200 을 주는지 assert 하고, 아니면 실패한다.
스스로 신고한 것은 옳았지만 **「다음엔 조심한다」는 고침이 아니다**.」

무슨 일이 있었나 (2026-11-05): `tools/check_eol.py --all --fix` 가 글자 파일 **159개**를
다시 썼고 그 대량 재컴파일에 dev 서버가 **꺼졌다**. 아무것도 그 사실을 말하지 않았고,
뒤이은 `tsc` 가 `.next/dev/types/` 의 깨진 생성 타입 셋을 보고해서 **엉뚱한 자리를 의심**
하게 만들었다. 오너의 상시 법은 「`:3177` 을 죽이지 않는다」다.

⚠ **「서버가 원래 안 떠 있었다」와 「내가 죽였다」를 가른다.** 쓰기 **전에** 한 번 보고
  **뒤에** 또 본다 — 앞이 꺼져 있었으면 뒤가 꺼져 있어도 내 탓이 아니고, 그 사실을 적는다.
"""

from __future__ import annotations

import urllib.error
import urllib.request

URL = 'http://127.0.0.1:3177/home/now'


def up(timeout: float = 5.0, url: str | None = None) -> bool:
    """그 주소가 200 을 주나. 네트워크 오류는 **죽은 것**으로 센다.

    ⚠ `url` 꼭지는 **증명용**이다(`tools/prove_devserver.py` 가 버리는 서버를 다른 포트에
      띄워 이 함수가 뜬 것과 죽은 것을 **실제로** 가르는지 센다). 호출하는 자는 비워 둔다.
      가짜로 바꿔 끼우는 것만으로는 **이 함수 자체가 안 증명된다** — 이 리포에서 증명 안 된
      측정기를 믿어 두 번 물렸다(`contrast_grid` 의 박힌 팔레트 · `plant.py` 의 줄끝).
    """
    try:
        with urllib.request.urlopen(url or URL, timeout=timeout) as r:
            return r.status == 200
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


class Watch:
    """쓰기 전/후를 둘 다 본다.

        w = Watch()                      # 쓰기 전에 만든다
        …트리를 다시 쓴다…
        rc = w.verdict()                 # 0 이면 통과, 1 이면 내가 죽였다
    """

    def __init__(self, timeout: float = 5.0) -> None:
        self.before = up(timeout)
        self.timeout = timeout

    def verdict(self, *, what: str = '트리를 다시 썼다') -> int:
        after = up(self.timeout)
        if after:
            if not self.before:
                print(f'  · dev :3177 — 쓰기 전에도 꺼져 있었고 지금은 떠 있다({what})')
            return 0
        if not self.before:
            print(f'  · dev :3177 — **쓰기 전부터 꺼져 있었다**. {what} 때문이 아니다.')
            print('    (띄우려면 `pnpm dev`. 이 자는 이것을 실패로 세지 않는다)')
            return 0
        print(f'⛔ dev :3177 이 **죽었다** — {what} 뒤에 200 을 못 받았다.')
        print('   오너 상시 법: 「:3177 dev 서버를 죽이지 않는다」.')
        print('   `pnpm dev` 로 되살리고, 되살린 뒤 이 자를 다시 돌려라.')
        return 1
