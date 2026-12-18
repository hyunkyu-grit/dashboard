# -*- coding: utf-8 -*-
"""**진단 파일 이름이 「어느 앱 · 어느 포트」를 말한다.** 2026-11-26.

    from audit_name import audit_path
    OUT = audit_path('scroll', base)        # diag/scroll_web-astryx_3283.json

── 왜 생겼나 ──────────────────────────────────────────────────────────────────
`diag/scroll_audit.json` 이라는 이름이 **어느 앱을 쟀는지 말하지 않았다.** 이 리포에는
화면 앱이 **둘**이고(`apps/web` = 레거시 :3177 · `apps/web-astryx` = 제품) 재는 포트도
레인마다 다르다(제 dev 서버를 빈 포트에 띄운다).
실측 2026-11-26: 본 체크아웃의 `diag/scroll_audit.json` 이 **레거시(:3177) 측정**이었는데
그 파일을 제품의 측정으로 읽어 「`risk/backtest` 가 179px 구른다」를 제품의 결함으로
한 번 보고했다 — 제품에는 그 화면이 **없다**. 이름이 거짓말을 하면 다음 사람이 그
거짓말을 인용한다.

⇒ 이름에 **앱과 포트**를 박는다. 포트는 주소에서 **재서** 넣고, 앱은 아래 지도에서
  고른다. 지도에 없는 포트는 **`app-unknown`** 으로 적고 그 사실을 소리 내어 말한다 —
  모르는 것을 그럴듯한 이름으로 덮지 않는다(`--app` 으로 적어 주면 그 이름을 쓴다).
"""

from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIAG = ROOT / 'diag'

#   포트 → 앱. **못 박은 포트만** 적는다(예약작업·CLAUDE.md 가 그 수의 정본이다).
#   ⚠ 레인이 띄우는 임시 포트는 여기 없다 — 그래서 `--app` 이 있다.
PORT_APP: dict[str, str] = {
    '3177': 'web',          # 레거시 dev (CLAUDE.md: 포트를 바꾸지 말 것)
    '3178': 'web',          # 레거시 prod — 2026-11-03 부터 안 돈다
    '3179': 'web-astryx',   # 제품 dev
    '3000': 'landing',      # 다른 세션
    '3100': 'landing',
}


def port_of(base: str) -> str:
    """주소에서 포트를 **재서** 뽑는다. 없으면 `'noport'`."""
    m = re.search(r':(\d{2,5})\b', base or '')
    return m.group(1) if m else 'noport'


def app_of(base: str, app: str | None = None) -> str:
    """앱 이름. `--app` 이 있으면 그것, 없으면 포트 지도, 지도에 없으면 `app-unknown`."""
    if app:
        return app
    return PORT_APP.get(port_of(base), 'app-unknown')


def audit_path(kind: str, base: str, app: str | None = None,
               announce: bool = True) -> pathlib.Path:
    """`diag/{kind}_{app}_{port}.json`. 앱을 모르면 **그 사실을 말한다.**"""
    name = app_of(base, app)
    port = port_of(base)
    if announce and name == 'app-unknown':
        sys.stdout.write(
            f'  ⚠ 포트 {port} 가 어느 앱인지 모른다 — 진단 파일을 '
            f'`{kind}_app-unknown_{port}.json` 으로 쓴다. `--app <이름>` 으로 적어 주면 '
            '그 이름을 쓴다(`tools/audit_name.py::PORT_APP`).\n')
    return DIAG / f'{kind}_{name}_{port}.json'
