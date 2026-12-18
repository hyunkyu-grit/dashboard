# -*- coding: utf-8 -*-
"""화면 전수 스크린샷 — `diag/before/` · `diag/after/` 를 짓는다.

    uv run apps/web/measure/shots.py --tag before
    uv run apps/web/measure/shots.py --tag after --w 1440

**눈으로 보는 공정이 측정기와 별개**라서 있다(2026-11-04 사고: 자 8/8 초록인데 글자가
12px 잘려 있었다). 자는 자가 보는 것만 본다 — 사람이 볼 것을 같이 남긴다.

폭은 명세의 둘(1440×900 · 1920×1080). 전폭 캡처가 아니라 **뷰포트** 캡처다 — 「창이
구르지 않는다」가 수락 기준이므로 접힌 아래쪽은 애초에 없어야 한다.
"""

from __future__ import annotations

import argparse
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
REPO = WEB.parent.parent
DIAG = REPO / 'diag'

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from text_guard import ROUTES  # noqa: E402
from base import measure_base  # noqa: E402  — 과녁 주소는 **한 자리**에서

#   ★★★ [2026-11-30] 과녁이 **제품**이다 — 주소는 `measure/base.py` 한 자리에서 온다
#     (`text_guard` 가 5.4 S4 에서 먼저 옮겼고 이 셋만 남아 있었다). 앞 판의 기본값
#     `:3177` 은 **레거시 `@argus/web`** 이고 `measure_base()` 가 그 번호를 **거절한다** —
#     「기준선을 떴는데 다른 앱이었다」가 조용히 안 나게.
#   ⚠ `ARGUS_URL` 은 더 이상 안 읽는다. 워크트리에서는 `RAVEN_MEASURE_BASE` 다.
#   ⚠ 이 커밋 **앞의 기준선은 레거시 앱의 기준선**이고 폐기다 — 다시 떠야 한다.
BASE = measure_base()

SIZES = [(1440, 900), (1920, 1080)]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--tag', required=True)
    ap.add_argument('--w', type=int, action='append')
    #   ★ 탭 하나를 옮기는 세션은 **그 탭만** 찍는다 — 57장을 두 번 찍으면 4분이 든다.
    ap.add_argument('--only', help='한 탭(`curve`)이나 한 화면(`curve/rates`)만')
    #   ★ 브리프의 관문은 스샷을 `docs/rebuild/shots/<탭>/` 에 둔다고 적는다.
    ap.add_argument('--out', help='폴더(기본 `diag/<tag>/`)')
    a = ap.parse_args(argv)
    sizes = [(w, h) for (w, h) in SIZES if not a.w or w in a.w]
    routes = [r for r in ROUTES if not a.only or r == a.only or r.split('/')[0] == a.only]
    #   ★ 쿼리로 가르는 **안쪽 보기**(`scan/rv?v=carry`)는 `ROUTES` 에 없다 — 주소가 하나라서다.
    #     그래도 눈으로 봐야 하므로 통째로 받는다.
    if not routes and a.only and '?' in a.only:
        routes = [a.only]
    if not routes:
        raise SystemExit(f'⛔ `--only {a.only}` 에 걸리는 화면이 없다')

    out = pathlib.Path(a.out) if a.out else DIAG / a.tag
    out.mkdir(parents=True, exist_ok=True)
    n = 0
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        for w, h in sizes:
            ctx = br.new_context(viewport={'width': w, 'height': h})
            #   ★★★ **dev HMR 소켓을 끊는다.** 안 끊으면 `next dev` 가 스스로 전체
            #     재적재를 되풀이해(실측 초에 두세 번 · 파일 변경 0) 찍는 순간에
            #     빈 화면이 들어온다. 까닭과 증거는 `docs/rebuild/KNOWN_ISSUES.md`.
            ctx.route_web_socket('**/*', lambda ws: None)
            for route in routes:
                pg = ctx.new_page()
                #   `?`·`=` 는 윈도 파일 이름에 못 쓴다(실측 `OSError 22`).
                name = re.sub('[^0-9A-Za-z._-]+', '_', route)
                try:
                    #   ⚠ **라이브 화면은 `networkidle` 도 `load` 도 안 닿는다.**
                    #     `quotes/feed`·`quotes/bonds` 가 둘 다 만료로 「못 쟀다」가 됐다
                    #     (끊이지 않는 하위 요청이 `load` 를 붙잡는다). 「검사를 못 돌렸다」가
                    #     제품 결함으로 보고되면 그건 자의 결함이다 ⇒ `domcontentloaded` 뒤에
                    #     **1.5초 정착**. 정착 시간을 짧게 두면 라이브 화면의 수가 아직 안 서서
                    #     수 대사가 run 마다 흔들린다 — 그쪽이 더 나쁘다.
                    #   ⚠ **문턱 60초.** `quotes/bonds` 가 HTML 을 주는 데 **42초**가 걸린다(실측 두 번:
                    #     42.7s · 41.0s). 30초로 두면 그 화면이 세 폭 모두 「못 쟀다」로 빠지고, 기준선에
                    #     **구멍**이 생긴다 — 「검사를 못 돌렸다」를 「통과」와 섞지 않는다.
                    #     ⇒ 느린 것은 **제품 결함으로 따로 보고**하고(인계문), 자는 일단 재야 한다.
                    pg.goto(f'{BASE}/{route}', wait_until='domcontentloaded', timeout=60000)
                    pg.wait_for_timeout(1500)
                    pg.screenshot(path=str(out / f'{name}_{w}.png'))
                    n += 1
                except Exception as e:  # noqa: BLE001
                    print(f'  ⛔ {route} @{w}: {str(e)[:70]}')
                pg.close()
            ctx.close()
            print(f'  {w}×{h} — {len(routes)}화면')
        br.close()
    print(f'\n{n}장 → {out}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
