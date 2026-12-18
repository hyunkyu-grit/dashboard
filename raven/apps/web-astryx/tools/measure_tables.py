# -*- coding: utf-8 -*-
"""표의 **폭 분배**를 잰다 — 이름 열이 남는 폭을 다 먹는가 [OWNER 2026-11-20].

    python tools/measure_tables.py                    # 기본 화면 다섯
    python tools/measure_tables.py --only home/now
    python tools/measure_tables.py --width 1440

왜 — Astryx `Table` 은 **제 그릇을 채우고**(열 기본값이 `proportional`) 이 앱의 표는
이름 열만 `proportional` 이라 **남는 폭이 전부 그 열로 간다**. 그래서 1920 에서 이름과
첫 수 사이가 수백 px 벌어진다(오너 실측: Global Yields 나라 ↔ 2Y 약 550px).

재는 것(패널마다):
  · 이름 열 폭 ↔ **가장 긴 이름의 잉크** ⇒ 그 차가 「빈 폭」이다
  · 이름 열 오른쪽 끝 ↔ 첫 수 열 왼쪽 끝 (열 사이 틈)
  · 줄 수: 전체 ↔ 보이는 것, **마지막 줄이 잘렸나**(상자 밑변이 줄 가운데를 지나나)
  · 체크칸이 카드 안에 **다 들어왔나**(왼쪽 모서리 ↔ 카드 내용 상자)
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

ROUTES = ['home/now', 'macro/dash', 'scan/rv', 'curve/credit', 'macro/global']

JS = r"""() => {
  const out = []
  const ink = (el) => {
    //   글자의 **실제 잉크 폭** — 칸 폭이 아니라 글자가 차지한 만큼.
    //   ⚠ 칸 안을 통째로 `selectNodeContents` 하면 **플렉스 상자가 칸을 채우므로**
    //     칸 폭이 그대로 나온다(2026-11-20 에 한 번 속았다: 이름폭 570 · 잉크 550).
    //     ⇒ **글자 마디만** 돌며 왼쪽 끝과 오른쪽 끝을 센다.
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let lo = Infinity
    let hi = -Infinity
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!(n.textContent || '').trim()) continue
      const r = document.createRange()
      r.selectNodeContents(n)
      const rect = r.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) continue
      lo = Math.min(lo, rect.left)
      hi = Math.max(hi, rect.right)
    }
    return hi > lo ? hi - lo : 0
  }
  for (const panel of document.querySelectorAll('[data-panel]')) {
    const table = panel.querySelector('table')
    if (!table) continue
    const head = panel.querySelector('[data-panel-head]')
    const title = head ? (head.textContent || '').trim().slice(0, 28) : ''
    const ths = Array.from(table.querySelectorAll('thead th'))
    if (ths.length < 2) continue
    const rows = Array.from(table.querySelectorAll('tbody tr'))
    //   묶음 머리 줄은 셀이 하나다 — 자료 줄만 센다.
    const dataRows = rows.filter((tr) => tr.querySelectorAll('td, th').length > 1)
    //   이름 열 = 체크칸이 있으면 둘째, 없으면 첫째.
    const firstTh = ths[0].getBoundingClientRect()
    const hasPick = firstTh.width < 48
    const li = hasPick ? 1 : 0
    const labelTh = ths[li].getBoundingClientRect()
    const numTh = ths[li + 1] ? ths[li + 1].getBoundingClientRect() : null
    let widest = 0
    let widestText = ''
    for (const tr of dataRows) {
      const cells = tr.querySelectorAll('td, th')
      const c = cells[li]
      if (!c) continue
      const w = ink(c)
      if (w > widest) {
        widest = w
        widestText = (c.textContent || '').trim().slice(0, 24)
      }
    }
    //   구르는 상자 — 몸통(`data-panel-body`)이나 표를 감싼 스크롤 영역.
    let box = table.parentElement
    while (box && box !== panel) {
      const cs = getComputedStyle(box)
      if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') break
      box = box.parentElement
    }
    const boxRect = (box || panel).getBoundingClientRect()
    const rh = dataRows.length ? dataRows[0].getBoundingClientRect().height : 0
    let visible = 0
    let cutRow = null
    for (const tr of dataRows) {
      const r = tr.getBoundingClientRect()
      if (r.top >= boxRect.bottom - 1) break
      if (r.bottom <= boxRect.bottom + 1) visible += 1
      else if (r.top < boxRect.bottom) {
        //   밑변이 줄을 **가로지른다** = 반 줄이 보인다.
        cutRow = Math.round(boxRect.bottom - r.top)
        break
      }
    }
    //   체크칸이 카드 안에 다 들어왔나 — 카드의 내용 상자(패딩 안쪽) 왼쪽과 견준다.
    const cb = panel.querySelector('input[type=checkbox], [role=checkbox]')
    let clip = null
    if (cb) {
      const body = panel.querySelector('[data-panel-body]') || panel
      const br = body.getBoundingClientRect()
      const cr = cb.getBoundingClientRect()
      clip = Math.round(cr.left - br.left)
    }
    out.push({
      title,
      cols: ths.length,
      pick: hasPick ? Math.round(firstTh.width) : null,
      labelW: Math.round(labelTh.width),
      inkW: Math.round(widest),
      slack: Math.round(labelTh.width - widest),
      widestText,
      gap: numTh ? Math.round(numTh.left - (labelTh.left + widest)) : null,
      rowsTotal: dataRows.length,
      rowsVisible: visible,
      cutRow,
      rowH: Math.round(rh),
      boxH: Math.round(boxRect.height),
      cbLeft: clip,
      tableW: Math.round(table.getBoundingClientRect().width),
      boxW: Math.round(boxRect.width),
    })
  }
  return out
}"""

GAP_JS = r"""() => {
  //   FI 팩터 — 기간 고르개 줄과 표 머리 사이의 세로 틈.
  for (const panel of document.querySelectorAll('[data-panel]')) {
    const head = panel.querySelector('[data-panel-head]')
    const title = head ? (head.textContent || '').trim() : ''
    if (!title.includes('팩터') && !title.includes('Factor')) continue
    const seg = panel.querySelector('[role=radiogroup], [role=tablist], [role=group]')
      || panel.querySelector('button')
    const th = panel.querySelector('thead th')
    if (!seg || !th) continue
    const s = seg.getBoundingClientRect()
    const t = th.getBoundingClientRect()
    return {
      title: title.slice(0, 32),
      segBottom: Math.round(s.bottom),
      headTop: Math.round(t.top),
      gap: Math.round(t.top - s.bottom),
      segInHeader: head ? head.contains(seg) : false,
    }
  }
  return null
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3179')
    ap.add_argument('--only')
    ap.add_argument('--width', type=int, default=1920)
    ap.add_argument('--json')
    a = ap.parse_args(argv)
    routes = [a.only] if a.only else ROUTES

    rows = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': a.width, 'height': 1080})
        for r in routes:
            pg.goto(f'{a.base}/{r}', wait_until='networkidle')
            pg.wait_for_timeout(400)
            for t in pg.evaluate(JS):
                t['route'] = r
                rows.append(t)
            if r == 'home/now':
                g = pg.evaluate(GAP_JS)
                if g:
                    sys.stdout.write(
                        'FI 팩터 — 고르개 밑 %d · 표 머리 위 %d ⇒ **틈 %dpx**%s\n\n'
                        % (g['segBottom'], g['headTop'], g['gap'],
                           ' (고르개가 카드 머리 안)' if g['segInHeader'] else ' (고르개가 몸통 안)')
                    )
        b.close()

    sys.stdout.write(
        '%-13s %-24s %3s %4s %5s %5s %6s %5s %6s %5s %6s\n'
        % ('화면', '패널', '열', '체크', '이름폭', '잉크', '빈폭', '틈', '줄', '보임', '체크x')
    )
    for t in rows:
        sys.stdout.write(
            '%-13s %-24s %3d %4s %5d %5d %6d %5s %6d %5d %6s%s\n'
            % (t['route'], t['title'][:24], t['cols'],
               t['pick'] if t['pick'] else '-', t['labelW'], t['inkW'], t['slack'],
               t['gap'] if t['gap'] is not None else '-',
               t['rowsTotal'], t['rowsVisible'],
               t['cbLeft'] if t['cbLeft'] is not None else '-',
               (' ⚠반줄 %dpx' % t['cutRow']) if t['cutRow'] else '')
        )
    if a.json:
        pathlib.Path(a.json).write_text(
            json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8')
        sys.stdout.write('적었다 → %s\n' % a.json)
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
