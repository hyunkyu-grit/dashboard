# -*- coding: utf-8 -*-
"""가장자리 규약 — **제목 글자**와 **첫 열 글자**가 패널 왼쪽에서 몇 px 인가, 전 화면에서.

    python apps/web/measure/edges.py

왜 따로 있나 — `align.py` 의 D(머리↔몸통 여백)는 **요소 상자**를 견주는데, 이 리포의 표는
**일부러 패널 가장자리까지** 나간다(`globals.css:608` 이 `.sr-table` 을 −12px 로 밀어낸다).
그래서 「머리 content-left ↔ 몸통 content-left」로 재면 표를 몸통으로 쓰는 패널이 전부
12px 어긋난 것처럼 나오는데, **글자로 재면 정상 패널과 완전히 같다**(실측 2026-11-16:
정상 `fx/fx` 와 「어긋났다」던 `curve/rates` 가 **둘 다** 제목 +13 · 칸 글자 +9).

⇒ 사람이 보는 것은 상자가 아니라 **글자의 선**이다. 이 자는 그 선만 센다:
     `headΔ` = 제목 글자 왼쪽 − 패널 왼쪽
     `cellΔ` = 첫 열 **몸통 칸** 글자 왼쪽 − 패널 왼쪽
   둘의 **분포**를 낸다. 값이 하나면 규약이 지켜지는 것이고, 여러 개면 **그 수가 결함**이다.
"""

from __future__ import annotations

import collections
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from routes import ia_routes  # noqa: E402

REPO = pathlib.Path(__file__).resolve().parent.parent.parent.parent
DIAG = REPO / 'diag'
BASE = 'http://127.0.0.1:3177'
VIEWPORTS = [(1920, 1080), (1440, 900)]

PROBE = r"""() => {
  const out = []
  /* 글리프 상자로 잰다 — 요소 상자는 여백을 품어서 「글자가 어디 서나」를 안 말한다. */
  const textLeft = (el) => {
    if (!el) return null
    const r = document.createRange()
    r.selectNodeContents(el)
    const rects = [...r.getClientRects()].filter(x => x.width > 0)
    return rects.length ? Math.round(rects[0].left * 10) / 10 : null
  }
  for (const p of document.querySelectorAll('.sr-panel')) {
    const pr = p.getBoundingClientRect()
    if (pr.width < 80 || pr.height < 20) continue
    if (p.tagName === 'DETAILS' && !p.open) continue
    const head = p.querySelector(':scope > header, :scope > summary')
    const h2 = head ? head.querySelector('h2') : null
    const t = p.querySelector('table.sr-table')
    //  첫 열의 **몸통** 칸. 줄머리(`th[scope=row]`)도 첫 열이다.
    const cell = t ? t.querySelector('tbody tr > :first-child') : null
    const hx = textLeft(h2), cx = textLeft(cell)
    out.push({
      headD: hx === null ? null : Math.round((hx - pr.left) * 10) / 10,
      cellD: cx === null ? null : Math.round((cx - pr.left) * 10) / 10,
      hasTable: !!t,
      sel: (p.className || '').slice(0, 40),
    })
  }
  return out
}"""


def main() -> int:
    routes = ia_routes()
    headD: collections.Counter = collections.Counter()
    cellD: collections.Counter = collections.Counter()
    odd: list = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for w, h in VIEWPORTS:
            ctx = b.new_context(viewport={'width': w, 'height': h})
            pg = ctx.new_page()
            for r in routes:
                try:
                    pg.goto(f'{BASE}/{r}', wait_until='networkidle', timeout=45_000)
                except Exception:  # noqa: BLE001
                    continue
                pg.wait_for_timeout(350)
                try:
                    rows = pg.evaluate(PROBE)
                except Exception:  # noqa: BLE001
                    continue
                for x in rows:
                    if x['headD'] is not None:
                        headD[x['headD']] += 1
                    if x['cellD'] is not None:
                        cellD[x['cellD']] += 1
                    #   규약에서 벗어난 것만 적는다 — 전체를 적으면 아무도 안 읽는다.
                    if x['headD'] is not None and x['headD'] != 13:
                        odd.append({'route': r, 'vp': f'{w}x{h}', 'kind': 'head', **x})
                    if x['cellD'] is not None and x['cellD'] != 9:
                        odd.append({'route': r, 'vp': f'{w}x{h}', 'kind': 'cell', **x})
            ctx.close()
        b.close()

    print('제목 글자 Δ (패널 왼쪽 기준) — 값: 건수')
    for k, n in sorted(headD.items()):
        print(f'  {k:8} {n:6d}')
    print('\n첫 열 몸통 칸 글자 Δ — 값: 건수')
    for k, n in sorted(cellD.items()):
        print(f'  {k:8} {n:6d}')
    print(f'\n규약(제목 13 · 칸 9)에서 벗어난 것 {len(odd)}건')
    seen: collections.Counter = collections.Counter()
    for o in odd:
        seen[(o['kind'], o['headD'] if o['kind'] == 'head' else o['cellD'], o['route'])] += 1
    for (kind, val, route), n in seen.most_common(25):
        print(f'  {kind:5s} Δ={val:7} {route:20s} {n}건')
    DIAG.mkdir(exist_ok=True)
    (DIAG / 'edges.json').write_text(
        json.dumps({'headD': {str(k): v for k, v in headD.items()},
                    'cellD': {str(k): v for k, v in cellD.items()},
                    'odd': odd}, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'\n→ {DIAG / "edges.json"}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
