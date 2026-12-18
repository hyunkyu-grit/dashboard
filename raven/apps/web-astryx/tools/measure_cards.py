# -*- coding: utf-8 -*-
"""한 화면의 **판 조각 치수**를 잰다 — x · y · 폭 · 높이.

[OWNER 2026-11-18] 「at 1440x900, measure curve/credit's left panel and right cards
(x, y, width, height) and the same for curve/vol. **These credit numbers are the target.**」

패널을 가려잡는 자: 이 앱의 패널은 제목을 든 `Card` 다. 제목 글을 같이 적어 **무엇의
치수인지** 사람이 알아보게 한다.
"""
from __future__ import annotations

import argparse
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

BASE = 'http://127.0.0.1:3179'

PANELS_JS = """
() => {
  //   판 조각 = **제목을 든 카드**. 말풍선처럼 떠 있는 것과 안쪽 작은 카드는 뺀다.
  const out = []
  for (const c of document.querySelectorAll('.astryx-card')) {
    const r = c.getBoundingClientRect()
    if (r.width < 120 || r.height < 80) continue
    if (c.closest('.astryx-popover')) continue
    //   중첩된 카드는 **바깥 것만** 센다(안쪽 카드는 판이 아니라 칸이다).
    if (c.parentElement && c.parentElement.closest('.astryx-card')) continue
    const head = c.querySelector('h1, h2, h3, h4, .astryx-heading')
    out.push({
      title: (head ? head.textContent : '').trim().slice(0, 28),
      x: Math.round(r.x), y: Math.round(r.y),
      w: Math.round(r.width), h: Math.round(r.height),
    })
  }
  return out.sort((a, b) => a.x - b.x || a.y - b.y)
}
"""

SCROLL_JS = """
() => {
  const doc = document.documentElement
  const inner = []
  for (const e of document.querySelectorAll('.astryx-card *')) {
    if (e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 40) {
      inner.push({cls: String(e.className).slice(0, 30), sh: e.scrollHeight, ch: e.clientHeight})
    }
  }
  return {
    pageScroll: doc.scrollHeight > doc.clientHeight + 1,
    pageX: doc.scrollWidth > doc.clientWidth + 1,
    innerScroll: inner.slice(0, 5),
  }
}
"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('routes', nargs='+', help='예: curve/credit curve/vol')
    ap.add_argument('--width', type=int, default=1440)
    ap.add_argument('--height', type=int, default=900)
    a = ap.parse_args(argv)

    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        pg = br.new_context(viewport={'width': a.width, 'height': a.height}).new_page()
        for r in a.routes:
            pg.goto(f'{BASE}/{r}', wait_until='domcontentloaded', timeout=60000)
            pg.wait_for_timeout(3000)
            print(f'── /{r}  @{a.width}x{a.height}')
            for c in pg.evaluate(PANELS_JS):
                print(f'   x{c["x"]:>5} y{c["y"]:>5} {c["w"]:>5}x{c["h"]:<5} {c["title"]}')
            s = pg.evaluate(SCROLL_JS)
            print(f'   창 스크롤 {s["pageScroll"]} · 가로 {s["pageX"]} · 칸 안 구름 {len(s["innerScroll"])}')
            for i in s['innerScroll']:
                print(f'      {i}')
        br.close()
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
