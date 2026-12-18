# -*- coding: utf-8 -*-
"""HOME 의 **세로 살림** — 카드마다 줄이 몇이고 몇이 보이나, 어디서 잘리나.

    python tools/measure_home.py            # 1920x1080
    python tools/measure_home.py --width 1440 --height 900

`measure_tables.py` 는 패널의 **첫 표**만 본다(폭이 물음이라). 여기서는 패널 안의
**모든 표**를 돌며 줄을 세고, 카드의 상자 높이와 내용 높이를 같이 적는다 —
「반 줄」과 「안 보이는 줄」이 이 자의 물음이다.
"""
from __future__ import annotations

import argparse
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

JS = r"""() => {
  const out = []
  for (const panel of document.querySelectorAll('[data-panel]')) {
    const head = panel.querySelector('[data-panel-head]')
    const title = head ? (head.textContent || '').trim().slice(0, 26) : ''
    const body = panel.querySelector('[data-panel-body]') || panel
    const br = body.getBoundingClientRect()
    const pr = panel.getBoundingClientRect()
    const tables = Array.from(panel.querySelectorAll('table'))
    let total = 0
    let vis = 0
    let cut = 0
    let rowH = 0
    for (const t of tables) {
      const rows = Array.from(t.querySelectorAll('tbody tr'))
        .filter((tr) => tr.querySelectorAll('td, th').length > 1)
      total += rows.length
      for (const tr of rows) {
        const r = tr.getBoundingClientRect()
        rowH = rowH || Math.round(r.height)
        if (r.bottom <= br.bottom + 1) vis += 1
        else if (r.top < br.bottom - 1) cut += 1
      }
    }
    out.push({
      title,
      x: Math.round(pr.left),
      y: Math.round(pr.top),
      cardH: Math.round(pr.height),
      bodyH: Math.round(br.height),
      needH: Math.round(body.scrollHeight),
      over: Math.round(body.scrollHeight - body.clientHeight),
      tables: tables.length,
      total,
      vis,
      cut,
      rowH,
    })
  }
  return {
    panels: out,
    docH: document.documentElement.scrollHeight,
    winH: innerHeight,
    winScroll: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3179')
    ap.add_argument('--route', default='home/now')
    ap.add_argument('--width', type=int, default=1920)
    ap.add_argument('--height', type=int, default=1080)
    a = ap.parse_args(argv)

    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': a.width, 'height': a.height})
        pg.goto(f'{a.base}/{a.route}', wait_until='networkidle')
        pg.wait_for_timeout(400)
        d = pg.evaluate(JS)
        b.close()

    sys.stdout.write('%dx%d · 문서 %dpx · 창 %dpx · 창 스크롤 %s\n\n'
                     % (a.width, a.height, d['docH'], d['winH'],
                        '⚠있다' if d['winScroll'] else '없다'))
    sys.stdout.write('%-26s %5s %5s %6s %6s %6s %5s %4s %4s %4s\n'
                     % ('패널', 'x', 'y', '카드H', '몸통H', '필요H', '넘침', '줄', '보임', '반줄'))
    for t in d['panels']:
        sys.stdout.write(
            '%-26s %5d %5d %6d %6d %6d %5d %4d %4d %4d%s\n'
            % (t['title'][:26], t['x'], t['y'], t['cardH'], t['bodyH'], t['needH'],
               t['over'], t['total'], t['vis'], t['cut'],
               ' ⚠' if t['cut'] or t['vis'] < t['total'] else '')
        )
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
