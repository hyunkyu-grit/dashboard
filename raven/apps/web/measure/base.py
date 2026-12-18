# -*- coding: utf-8 -*-
"""`pnpm measure` 가 재는 **주소 한 자리** [5.4 S4].

★★★ **왜 생겼나 (실측 2026-11-30).** 하네스 넷이 각자 `ARGUS_URL` 기본값으로
  `http://127.0.0.1:3177` 을 들고 있었다 — 그것은 **레거시 `@argus/web`** 이다. 제품은
  2026-11-25 에 `apps/web-astryx` 로 옮겨졌고 스크롤 검사 셋은 그날 과녁을 제품으로
  돌렸는데(`tools/check_scroll.py::product_base`), **`pnpm measure` 만 안 따라왔다.**
  그래서 「끝내기 전: pnpm test · **pnpm measure** · 눈으로 본다」가 **제품이 아닌 앱을
  재고 초록을 주고 있었다.** 이 리포는 그 모양을 「404 를 104px 로 적은」 일로 한 번
  겪었다 — 조용히 통과하는 것이 제일 나쁜 실패다.

★ **포트를 손으로 안 적는다.** `check_scroll.py::product_base()` 가 제품 앱의
  `package.json` 의 `dev` 스크립트에서 번호를 읽는다 — 같은 자리에서 읽는다
  (`check_hscroll.py::base_url` 과 **같은 모양**이다. 규약을 늘리지 않는다).

★★★ **레거시 주소는 거절한다.** 환경에 묵은 `ARGUS_URL=…:3177` 이 남아 있으면 이 자가
  조용히 그쪽을 재게 된다 — 고치려는 바로 그 병이다. 그래서 기본값을 바꾸는 데서
  멈추지 않고 **그 번호를 못으로 막는다.** 레거시를 재야 하면 그것은 `pnpm measure` 가
  아니라 손으로 할 일이다.

    RAVEN_MEASURE_BASE=http://127.0.0.1:3279 pnpm measure   # 워크트리
    pnpm measure                                            # 제품 기본 포트
"""

from __future__ import annotations

import json
import os
import pathlib
import re
import sys

WEB = pathlib.Path(__file__).resolve().parent.parent
ROOT = WEB.parent.parent
#   레거시 앱의 포트. **그 앱의 `package.json` 에서 읽는다** — 숫자를 두 자리에 적으면
#   한 자리는 반드시 낡는다(그 앱이 포트를 바꾸면 이 못이 엉뚱한 번호를 막는다).
LEGACY_PKG = WEB / 'package.json'


def legacy_port() -> int | None:
    try:
        dev = json.loads(LEGACY_PKG.read_text(encoding='utf-8'))['scripts']['dev']
    except Exception:  # noqa: BLE001 — 못 읽으면 막을 번호가 없다는 뜻이다
        return None
    m = re.search(r'--port\s+(\d+)', dev)
    return int(m.group(1)) if m else None


class LegacyTarget(SystemExit):
    """레거시 앱을 가리켰다. **못 쟀다**이고 통과가 아니다."""


def measure_base(*, check_target: bool = True) -> str:
    """제품 주소. 환경 → 제품 `package.json` 순으로 읽고 레거시면 터진다.

    ★★★ **그리고 「어느 트리냐」까지 본다** [S2b · 2026-11-30]. 레거시 번호를 막는 것은
      「엉뚱한 **앱**」을 막는 것이고, 워크트리가 여럿이면 **같은 앱의 엉뚱한 트리**를
      재는 일이 남는다 — 2026-11-30 하루에 **세 번** 그렇게 쟀다. `tools/target.py` 가
      `/api/gate-target` 으로 서버에게 **제 자리를 물어** 내 트리와 대사한다.
    ⚠ 이 자를 부르는 일곱(`all`·`text_guard`·`curve_widths`·`shot`·`shots`·`numbers`·
      `manifest`)은 **전부 뜬 서버가 필요하다** ⇒ 한 자리에서 막으면 일곱이 다 막힌다.
      그래서 각 자에 한 줄씩 넣지 않는다(일곱 자리에 적으면 한 자리는 반드시 빠진다).
    ⚠ `check_target=False` 는 **증명기용**이다(`tools/prove_*`). 쓰는 자가 과녁을
      스스로 대사하는 자리에만.
    """
    sys.path.insert(0, str(ROOT / 'tools'))
    from check_scroll import product_base  # noqa: PLC0415

    url = (os.environ.get('RAVEN_MEASURE_BASE')
           or os.environ.get('RAVEN_SCROLL_BASE')
           or os.environ.get('ARGUS_SCROLL_BASE')
           or product_base()).rstrip('/')
    bad = legacy_port()
    if bad is not None and f':{bad}' in url:
        raise LegacyTarget(
            f'⛔ {url} 는 **레거시 `@argus/web`**(:{bad}) 다 — `pnpm measure` 는 '
            '제품(`apps/web-astryx`)만 잰다 [5.4 S4].\n'
            '   ⚠ `ARGUS_URL` 은 더 이상 읽지 않는다. 워크트리에서는 제 dev 서버를 '
            '띄우고 `RAVEN_MEASURE_BASE` 로 가리켜라:\n'
            '     python tools/devstart.py        # 포트는 이 트리의 한 수다\n'
            '     RAVEN_MEASURE_BASE=http://127.0.0.1:<그 포트> pnpm measure')
    #   ★ **레거시 검사 뒤에 둔다** — `:3177` 을 가리켰을 때 위의 또렷한 말이 먼저 나와야
    #     한다(과녁 가드는 「머리말이 없다」로만 말하므로 까닭이 덜 또렷하다).
    if check_target:
        import target  # noqa: PLC0415
        target.require_target(url, who='pnpm measure', root=ROOT)
    return url
