# -*- coding: utf-8 -*-
"""**좁은 표를 전폭 카드에 늘였나** — 패널 안쪽 폭과 그 안 가장 넓은 표를 재서 빈자리를 센다.

    python tools/check_gap.py                         # 전 화면(묶는 창 첫째)
    python tools/check_gap.py --only curve/curve flow/holdings
    python tools/check_gap.py --json ../../raven/reports/gap.json
    python tools/check_gap.py --font risk/backtest     # SVG 글자 크기도 같이 잰다

왜 생겼나 (2026-12-08 감사)
────────────────────────────────────────────────────────────────────────────────
[OWNER 2026-11-18] 「**빈 자리를 낭비하지 않는다** — 좁은 표를 전폭 카드에 늘이지 않는다」는
화면 규칙인데 **재는 자가 없었다.** 그래서 감사가 그 자리를 넷 집어 놓고도 전부 「코드로 세운
의심」에 머물렀다(`LEFT_W = 1130` ↔ 표 750 같은 **소스의 상수 비교**). 상수는 그린 폭이
아니다 — 카드가 접히거나 표가 늘어나면 소스의 산수가 거짓이 된다.
⇒ 이 자는 **그린 상자**를 잰다: 패널 안쪽 너비 · 그 안 표의 실제 너비 · 남는 px.

★ 판정하지 않는다. **수를 적고** 문턱을 넘은 줄에 표를 붙인다 — 「얼마가 빈자리인가」는
  패널마다 사정이 다르고(그림만 있는 패널은 꽉 차는 것이 정상) 오너가 보는 수다.
★★★ **문턱은 200px 이다** [OWNER 2026-12-08] — 「안 쓰는 빈자리는 200px 이상일 때만 결함이고,
  그린 쪽에서 1920×911 에서 잰다」. 그래서 `--min 200 --fail` 로 **관문에 들어갔다**
  (`pnpm raven:check` 의 `gap` 단계). 그 전까지는 수만 찍고 아무것도 못 막았다.
⚠ **떨어뜨리는 것은 표가 선 패널뿐이다** — 오너 규칙 원문(§1 [OWNER 2026-11-18])이 「좁은
  **표**를 전폭 카드에 늘이지 않는다」라 표를 말한다. 그림 패널의 빈자리는 **경고로 적고**
  관문을 멈추지 않는다(실측: `flow.lendchart` 안쪽 948 · 그림 528 ⇒ 420px). 그림까지
  떨어뜨리려면 오너 한 줄이 필요하다 — `RAVEN_CHECKS.json::rules_added.open_question`.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

from playwright.sync_api import TimeoutError as PwTimeout
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from check_screens import routes  # noqa: E402

sys.path.insert(0, str(HERE.parents[2] / 'tools'))
import target  # noqa: E402
import gate_session  # noqa: E402,F401

#   패널의 손잡이는 `src/ui/shell/Panel.tsx` 가 단다 — 여기서 새 이름을 만들지 않는다.
JS = """
() => {
  const out = []
  for (const p of document.querySelectorAll('[data-panel-id]')) {
    const box = p.getBoundingClientRect()
    //   패널 «안쪽» = 물받이를 뺀 자리.
    const cs = getComputedStyle(p)
    const inner = box.width - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0)
    let widest = 0
    let kind = 'none'
    for (const t of p.querySelectorAll('table, .astryx-table')) {
      const w = t.getBoundingClientRect().width
      if (w > widest) { widest = w; kind = 'table' }
    }
    //   표가 없으면 그림을 본다 — 그림은 보통 폭을 채우므로 빈자리 물음이 아니다.
    if (widest === 0) {
      for (const c of p.querySelectorAll('svg, canvas, .recharts-wrapper')) {
        const w = c.getBoundingClientRect().width
        if (w > widest) { widest = w; kind = 'chart' }
      }
    }
    out.push({
      panel: (p.getAttribute('data-panel-id') || '').slice(0, 40),
      inner: Math.round(inner),
      widest: Math.round(widest),
      kind,
      gap: Math.round(inner - widest),
    })
  }
  return out
}
"""

FONT_JS = """
() => {
  const out = []
  for (const t of document.querySelectorAll('svg text')) {
    const px = getComputedStyle(t).fontSize
    const p = t.closest('[data-panel-id]')
    out.push({panel: (p && p.getAttribute('data-panel-id')) || '-', px,
              text: (t.textContent || '').trim().slice(0, 18)})
  }
  //   같은 (패널, 크기) 는 한 줄로 모은다 — 수백 줄을 찍을 자리가 아니다.
  const seen = new Map()
  for (const r of out) {
    const k = r.panel + '|' + r.px
    if (!seen.has(k)) seen.set(k, {...r, n: 0})
    seen.get(k).n += 1
  }
  return [...seen.values()]
}
"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=None)
    ap.add_argument('--only', nargs='*')
    ap.add_argument('--json')
    ap.add_argument('--font', nargs='*', default=[], help='이 화면들의 SVG 글자 크기도 잰다')
    ap.add_argument('--min', type=int, default=200,
                    help='빈자리 문턱(px) — 정본은 200 [OWNER 2026-12-08]')
    ap.add_argument('--fail', action='store_true', help='문턱을 넘으면 rc 1')
    a = ap.parse_args(argv)

    base = target.resolve_base(a.base)
    want = routes()
    if a.only:
        want = [r for r in want if r in a.only or r.split('/')[0] in a.only]
    if not want:
        print('STOP 볼 화면이 0개다')
        return 2
    vw, vh = target.BINDING_VIEWPORTS[0]

    rows: list[dict] = []
    fonts: list[dict] = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': vw, 'height': vh})
        try:
            for r in want:
                try:
                    pg.goto(f'{base}/{r}', wait_until='networkidle', timeout=45000)
                except PwTimeout:
                    pg.goto(f'{base}/{r}', wait_until='domcontentloaded', timeout=45000)
                    pg.wait_for_timeout(1500)
                for x in pg.evaluate(JS):
                    x['route'] = r
                    rows.append(x)
                if r in a.font:
                    for f in pg.evaluate(FONT_JS):
                        f['route'] = r
                        fonts.append(f)
        finally:
            b.close()

    print(f'창 {vw}×{vh} · 화면 {len(want)} · 패널 {len(rows)}')
    wide = [x for x in rows if x['kind'] == 'table' and x['gap'] >= a.min]
    for x in sorted(wide, key=lambda z: -z['gap']):
        print(f'  {x["route"]:22s} {x["panel"][:26]:26s} 안쪽 {x["inner"]:>5} · 표 {x["widest"]:>5}'
              f' ⇒ **{x["gap"]:>4}px 빈다**')
    print(f'표가 선 패널 {sum(1 for x in rows if x["kind"] == "table")} 중 '
          f'{a.min}px 이상 빈 것 **{len(wide)}**')
    for f in fonts:
        print(f'  글자 {f["route"]:18s} {f["panel"][:22]:22s} {f["px"]:>7s} × {f["n"]:>3}  {f["text"]}')
    if a.json:
        pathlib.Path(a.json).write_text(
            json.dumps({'viewport': [vw, vh], 'panels': rows, 'fonts': fonts},
                       ensure_ascii=False, indent=1), encoding='utf-8')
        print(f'적었다 → {a.json}')
    return 1 if (a.fail and wide) else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
