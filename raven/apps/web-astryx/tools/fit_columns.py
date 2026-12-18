# -*- coding: utf-8 -*-
"""표의 **열마다 내용 폭을 실측**해서, 남는 폭을 빨아들이는 열을 집어 준다.

    python tools/fit_columns.py                 # 떠 있는 서버(:3179) 전 화면
    python tools/fit_columns.py --only news
    python tools/fit_columns.py --min-slack 200 # 이만큼 남아도는 열만

왜 [OWNER 2026-11-18 밀도 시범 · 2026-11-19 「다 손보기」]:
`proportional` 은 「남는 폭을 가져가라」는 뜻이다. 짧은 글자 칸에 쓰면 그 칸이 혼자
1,696px 이 되고 이웃 수까지 **1,728px** 떨어진다(실측 `news/feeds`). 고치려면 그 칸의
**내용이 실제로 몇 px 인지**를 알아야 하는데, 그건 띄워 놓고 재는 수밖에 없다.

재는 것 — 열마다
  · `w`     지금 열 폭
  · `ink`   그 열에서 **가장 넓은 글자 상자**(머리 포함)
  · `slack` `w - ink` — 이게 크면 그 열이 남는 폭을 먹고 있다
⇒ 고치는 쪽은 `pixel(ink + 24)` 쯤으로 못 박고 표에 `FIT.table` 을 단다.

⚠ 이 자는 **고치지 않는다.** 어느 열을 못 박을지는 사람이 정한다 — 긴 산문 칸은
  남는 폭을 먹는 것이 맞다(까닭·적어 둔 것).
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / 'tools'))
from check_screens import inner_views, routes  # noqa: E402

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

COL_JS = r"""() => {
  const out = []
  let ti = 0
  for (const t of document.querySelectorAll('table')) {
    ti += 1
    const card = t.closest('.sr-panel')
    const headCells = [...(t.querySelector('tr')?.children || [])]
    const bodyRows = [...t.querySelectorAll('tbody tr')]
    headCells.forEach((th, i) => {
      const w = Math.round(th.getBoundingClientRect().width)
      //   그 열에서 가장 넓은 «글자 상자» — 칸이 아니라 안의 글이다.
      let ink = 0
      const measure = (cell) => {
        if (!cell) return
        const kids = cell.querySelectorAll('*')
        const list = kids.length ? kids : [cell]
        for (const el of list) {
          //   그림도 «내용»이다 — 그림 칸(스파크라인)을 글자 0 으로 세면 1,816px 이
          //   「남아도는 열」로 찍힌다(실측 2026-11-19 · 첫 판이 그랬다).
          const fig = el.tagName === 'svg' || el.tagName === 'CANVAS' || el.tagName === 'IMG'
          if (!fig) {
            if (el.children.length > 0) continue
            if (!(el.textContent || '').trim()) continue
          }
          const r = el.getBoundingClientRect()
          if (r.width > ink) ink = r.width
        }
      }
      measure(th)
      for (const tr of bodyRows) measure(tr.children[i])
      out.push({
        table: ti,
        col: i,
        header: (th.textContent || '').trim().slice(0, 16),
        w,
        ink: Math.round(ink),
        slack: Math.round(w - ink),
        tableW: Math.round(t.getBoundingClientRect().width),
        cardW: card ? Math.round(card.getBoundingClientRect().width) : 0,
        panel: card ? (card.getAttribute('data-panel-id') || '') : '',
      })
    })
  }
  return out
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3179')
    ap.add_argument('--only')
    ap.add_argument('--json')
    ap.add_argument('--min-slack', type=int, default=200)
    a = ap.parse_args(argv)

    want = routes()
    if a.only:
        want = [r for r in want if r == a.only or r.split('/')[0] == a.only]
    want = [r for w in want for r in (w, *inner_views(w))]
    if not want:
        print('STOP 볼 화면이 0개다')
        return 2

    rows: list[dict] = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1920, 'height': 1080})
        if pg.goto(a.base, wait_until='domcontentloaded') is None:
            print(f'STOP 서버가 안 뜬다 — {a.base}')
            b.close()
            return 2
        for r in want:
            pg.goto(f'{a.base}/{r}', wait_until='networkidle')
            for c in pg.evaluate(COL_JS):
                c['route'] = r
                rows.append(c)
        b.close()

    if a.json:
        pathlib.Path(a.json).write_text(
            json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8')

    loose = [x for x in rows if x['slack'] >= a.min_slack]
    print(f'열 {len(rows)} · 남아도는 열(≥{a.min_slack}px) {len(loose)}')
    print()
    print(f'{"화면":22} {"표":>3} {"열 이름":16} {"폭":>6} {"내용":>6} {"남음":>6}')
    for x in sorted(loose, key=lambda y: -y['slack'])[:40]:
        print(f'{x["route"]:22} {x["table"]:>3} {x["header"]:16} '
              f'{x["w"]:6} {x["ink"]:6} {x["slack"]:6}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
