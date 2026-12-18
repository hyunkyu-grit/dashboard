# -*- coding: utf-8 -*-
"""chg-1 을 **실제로 그려진 HTML 에서** 센다. 브라우저를 안 쓴다(서버가 그린 글자를 받는다).

까닭: chg-1 을 **띄워서 시험하지 못했다** — `apps/web` 의 vitest 에 StyleX babel 플러그인이
없어 web-astryx 부품은 **들여오는 즉시** 터진다. 그래서 내 가드 여섯은 **소스의 조건식**만
지킨다. 「그래서 화면에 무엇이 섰나」는 아직 아무도 안 봤고, **오늘 다섯 번 그 틈으로 결함이
살아남았다.**
⇒ 브라우저 슬롯은 일꾼이 쥐고 있으므로 **HTTP 로** 받는다. 서버 부품이라 `ChgCell` 은 서버에서
  그려지고, 동적 StyleX 는 **인라인 커스텀 속성**(`style="--…"`)으로 나온다 ⇒ 셀 수 있다.

무엇을 세나 — 규칙은 「**한 칸에 칠하는 수는 늘 정확히 하나**」다:
 · `ofRate={false}` 를 쓰는 화면에서 **강제 대시 줄이 사라졌나**
 · 색이 걸린 줄이 칸마다 **하나 이하**인가
⚠ 못 보는 것: 실제 색상값(빌드된 클래스 뒤). 여기서 세는 것은 **「몇 줄에 색이 걸렸나」**다 —
  오늘 고친 결함이 「대시만 뜨고 **아무것도 안 칠해진**」 것이었으므로 그 선이 판정선이다.
"""
from __future__ import annotations

import pathlib
import re
import sys
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import target  # noqa: E402

BASE = target.base_url()
ROUTES = ['/fx/commodity', '/fx/fx', '/flow/holdings', '/scan/sleeve', '/risk/book']


def get(route: str) -> str:
    with urllib.request.urlopen(BASE.rstrip('/') + route, timeout=120) as r:
        return r.read().decode('utf-8', 'replace')


def main() -> int:
    served = target.served_cwd(BASE)
    if served and 'argus-muninn-l2' not in served:
        print('⛔ 남의 트리다 — 안 잰다. rc 2')
        return 2
    print('과녁 ' + BASE + '  (' + (served or '?') + ')')
    for route in ROUTES:
        try:
            html = get(route)
        except Exception as e:  # noqa: BLE001
            print(route.ljust(18) + ' ⛔ 못 열었다 ' + repr(e)[:50])
            continue
        #   동적 StyleX 가 걸린 자리 = 인라인 커스텀 속성
        inked = len(re.findall(r'style="[^"]*--[a-zA-Z0-9_-]+:', html))
        #   `MISSING` 글자(대시)가 **홀로 선 칸**의 수를 센다.
        dashes = len(re.findall(r'>\s*-\s*<', html))
        #   변화 칸 자체의 수는 못 세므로(클래스가 빌드마다 바뀐다) **비율이 아니라 수**로 적는다.
        print(route.ljust(18) + ' 색 걸린 자리 ' + str(inked).rjust(4) +
              ' · 홀로 선 대시 ' + str(dashes).rjust(4) + ' · 바이트 ' + str(len(html)))
    print()
    print('★ 읽는 법: 「색 걸린 자리」가 0 이면 **아무것도 안 칠해진 것**이고 그것이 오늘 고친')
    print('  결함의 모양이다. 대시는 **못 잰 값**에는 정당하게 남는다 — 없어져야 하는 것은')
    print('  「% 를 못 셈했다」가 만들던 **강제 대시 줄**이고, 그것은 소스 가드가 지킨다.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
