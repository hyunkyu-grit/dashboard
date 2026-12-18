# -*- coding: utf-8 -*-
"""공개 URL 로 들어가 화면 다섯을 **1920×911** 로 찍는다. [2026-12-02]

    python tools/tunnel_shots.py                       # diag/tunnel-shots/ 에 쌓는다
    python tools/tunnel_shots.py --base https://raven.tailnet.ts.net

왜 `apps/web-astryx/tools/shots1920.py` 를 안 쓰나 — 저쪽은 찍기 전에
`target.py::served_cwd` 로 과녁을 대사하고 그 자는 **urllib** 로 `/api/gate-target` 을
부른다. 이 PC 의 **파이썬 CA 묶음이 낡아서** ts.net 의 Let's Encrypt 사슬을
`CERTIFICATE_VERIFY_FAILED: certificate has expired` 로 거절한다(실측 2026-12-02).
**인증서는 멀쩡하다** — `openssl s_client` 로 재면 notAfter 2027-01-03 이고 curl 과
크롬은 통과한다. 즉 고장은 **재는 자의 신뢰 묶음**이고 터널이 아니다.
⇒ 크로미움은 제 신뢰 묶음을 쓰므로 여기서는 Playwright 로 바로 들어간다. 과녁 대사는
  **curl 로 이미 했다**(`/api/gate-target` 가 serve/tunnel 트리를 돌려줬다).

⚠ 저쪽(`shots1920.py`)을 고치지 않았다 — 전·후 픽셀 대조가 제 일이고, HTTPS 를 들이면
  그 자에 TLS 선택지가 생긴다. 공개 URL 로 찍는 일은 **이 자 하나**다.
⚠ 창은 1920×911 이다 [OWNER 2026-11-24 · 실측 innerHeight]. 1080 은 틀린 상수다.
"""
from __future__ import annotations

import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent

#   브리프가 적은 다섯. CALENDAR 는 기재부 탭이다(공고 원천이 서는 자리).
SHOTS: dict[str, str] = {
    'HOME': 'home/now',
    'CURVE': 'curve/curve',
    'FLOW': 'flow/recap',
    'CALENDAR': 'cal/moef',
    'HUGINN': 'huginn',
}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='https://machine.tailnet.ts.net')
    ap.add_argument('--out', default=str(ROOT / 'diag' / 'tunnel-shots'))
    ap.add_argument('--width', type=int, default=1920)
    ap.add_argument('--height', type=int, default=911)
    a = ap.parse_args(argv)

    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    base = a.base.rstrip('/')
    bad = 0

    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': a.width, 'height': a.height})
        for name, route in SHOTS.items():
            url = f'{base}/{route}'
            try:
                r = pg.goto(url, wait_until='networkidle', timeout=120_000)
                status = r.status if r else 0
            except Exception as exc:  # noqa: BLE001 — 까닭을 적고 계속 돈다
                print(f'  ⛔ {name:9} {url} — {type(exc).__name__}: {exc}', flush=True)
                bad += 1
                continue
            #   ★ 「찍혔다」가 아니라 **「로그인 화면이 아닌가」**를 센다. 로그인을 끈
            #     판이므로 그 글자가 보이면 설정이 되돌아간 것이다.
            body = pg.inner_text('body')[:4000]
            logged_out = '로그인' in body or 'Sign in' in body
            pg.screenshot(path=str(out / f'{name}.png'), full_page=False)
            flag = ' ⛔로그인화면' if logged_out else ''
            if status != 200 or logged_out:
                bad += 1
            print(f'  {name:9} {status} {url}{flag}', flush=True)
        b.close()

    print(f'\n{len(SHOTS) - bad}/{len(SHOTS)} 장 — {out}')
    return 0 if bad == 0 else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
