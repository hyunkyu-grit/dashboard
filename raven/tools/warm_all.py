# -*- coding: utf-8 -*-
"""관문 ④ 전에 **모든 경로를 데운다** [OWNER 2026-12-01 08:24 ②].

왜: 오늘 아침 `check_scroll` 이 16개 「못 열었다」로 빨갰고, 까닭은 결함이 아니라 **첫 컴파일
동시 쇄도**였다 — 16개가 전부 **첫 뷰포트에서만** 터졌고, 같은 53화면이 90초 뒤 `check_hscroll`
에서 초록이었고, 16개를 손으로 curl 하니 **16/16 이 0.15~2.37초에** 떴다. 데우고 **같은 검사기를
통짜로** 다시 돌려 초록을 받았다 — 타임아웃은 안 늘렸다.
⇒ 관문 ④ 는 **한 번만** 도므로, 그 한 번이 컴파일 쇄도에 걸리면 안 된다.

★ 남의 것을 **다시 짓지 않는다**: 경로 목록은 `check_scroll.routes()` 가, 데우는 일은
  `target.warm()` 이 이미 한다. 이 자는 **그 둘을 잇는 열 줄**이다.
⚠ 데우는 것은 **측정이 아니다.** 여기 수를 통과의 근거로 쓰지 않는다 — 검사기가 제 수를
  다시 잰다. 「컴파일을 미리 치러 둔다」가 전부다.
"""
from __future__ import annotations

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import check_scroll  # noqa: E402
import target  # noqa: E402


def main() -> int:
    base = target.base_url()
    rs = check_scroll.routes()
    served = target.served_cwd(base)
    print('과녁 ' + base)
    print('서버가 말하는 자리 ' + (served or '(없다)'))
    #   ★ 과녁 대사 — 남의 트리를 데우면 **내 화면은 하나도 안 데워진다**(그리고 그것이
    #     오늘 아침 전에 세 번 난 사고다: 워크트리의 검사가 본 체크아웃을 재고 초록을 줬다).
    if served and 'argus-muninn-l2' not in served:
        print('⛔ 남의 트리다 — 데우지 않는다. rc 2')
        return 2
    print('데울 경로 ' + str(len(rs)))
    res = target.warm(base, rs)
    ok = sum(1 for v in res.values() if 200 <= v < 400)
    bad = {r: v for r, v in res.items() if not (200 <= v < 400)}
    print('열린 경로 ' + str(ok) + ' / ' + str(len(rs)))
    if bad:
        print('⛔ 안 열린 경로 ' + str(len(bad)) + ' — 갈래를 적는다(통과로 내리지 않는다):')
        for r, v in sorted(bad.items()):
            print('   ' + r + '  status=' + str(v) + '  why=' + target.why_closed(base, r))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
