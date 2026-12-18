# -*- coding: utf-8 -*-
"""화면이 **성겨 보이는 까닭**을 센다 — 카드마다 빈 자리 · 칸 사이 틈 · 표 폭.

    python tools/check_density.py                       # 떠 있는 서버(:3179)
    python tools/check_density.py --only macro/policy
    python tools/check_density.py --json ../../reports/density.json

왜 이 셋인가 [OWNER 2026-11-18] 「화면이 성겨 보이는 건 **배치**가 느슨해서다 —
좁은 표 하나를 전폭 카드에 늘여 놓고 밀도는 기본값인 자리」. 그 말이 그대로 세 수다:

  ① **빈 자리 비율** — 카드 넓이 중 글자·그림이 **안 덮은** 몫. 높을수록 성기다.
  ② **열이 남아도는 폭** — 열 폭 − 그 열에서 가장 넓은 내용. `proportional` 을 짧은
     글자 칸에 쓰면 그 열이 남는 폭을 다 먹어 수와 수가 멀어진다.
     ⚠ 첫 판은 **줄 사이 틈**을 쟀는데 그것은 결함 탐지기가 아니었다 — 어느 한 줄이
       폭을 다 쓰면 멀쩡한 열인데도 짧은 줄에서 300px 로 나온다(2026-11-19).
  ③ **표 폭 ÷ 카드 폭** — 표가 카드의 절반도 못 채우면 그 카드는 **옆에 뭔가 서야 하는** 자리다.

★ 재는 자는 **자리(geometry)** 다 — 디자인 취향이 아니라 픽셀이다. 같은 화면을
  1920×1080 과 1440×900 둘에서 잰다(넓은 쪽에서만 성긴 자리가 있다).
⚠ 이 자는 **고치지 않는다.** 무엇을 고칠지는 사람이 정한다.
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

VIEWPORTS = [(1920, 1080), (1440, 900)]

#   카드 하나를 재는 자 — **잎의 넓이 합**을 카드 넓이로 나눈다.
#   잎 = 자식이 없고 글자가 있는 원소 · 그림(svg·canvas·img). 겹침은 드물어 합으로 센다.
CARD_JS = r"""() => {
  const out = []
  const cards = document.querySelectorAll('.sr-panel')
  for (const card of cards) {
    const cb = card.getBoundingClientRect()
    if (cb.width < 40 || cb.height < 40) continue
    let ink = 0
    //   ★ **아래 빈 자리** — 카드 바닥에서 가장 아래 내용까지. 넓이 비율보다 이것이
    //   사람이 보는 「성기다」에 가깝다(2026-11-19 실측: 비율은 겹침에 −50% 도 나온다).
    let lowest = cb.top
    for (const el of card.querySelectorAll('*')) {
      const isFig = el.tagName === 'svg' || el.tagName === 'CANVAS' || el.tagName === 'IMG'
      if (!isFig) {
        if (el.children.length > 0) continue
        if (!(el.textContent || '').trim()) continue
      }
      const r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      const w = Math.max(0, Math.min(r.right, cb.right) - Math.max(r.left, cb.left))
      const h = Math.max(0, Math.min(r.bottom, cb.bottom) - Math.max(r.top, cb.top))
      ink += w * h
      if (r.bottom > lowest && r.bottom <= cb.bottom) lowest = r.bottom
    }
    const hole = Math.round(cb.bottom - lowest)
    const area = cb.width * cb.height
    //   표 — 가장 넓은 것 하나를 카드의 표로 본다.
    let tw = 0, cols = 0, gap = 0
    for (const t of card.querySelectorAll('table')) {
      const tb = t.getBoundingClientRect()
      if (tb.width <= tw) continue
      tw = tb.width
      const head = t.querySelector('tr')
      cols = head ? head.children.length : 0
      //   ★ 그림이 든 열은 **빼고** 센다. 스파크라인 열은 한 줄에 1,200px 짜리 그림이
      //   서고 다른 줄은 짧은 글자라, 글자 줄에서 재면 이웃이 1,200px 멀어 보인다 —
      //   열이 남아도는 것이 아니다(`tools/fit_columns.py` 로 전 앱 확인, 2026-11-19).
      const body = [...t.querySelectorAll('tbody tr')]
      const nCols = head ? head.children.length : 0
      const figCol = new Array(nCols).fill(false)
      for (const tr of body) {
        for (let i = 0; i < Math.min(nCols, tr.children.length); i++) {
          if (tr.children[i].querySelector('svg, canvas, img')) figCol[i] = true
        }
      }
      //   ★ **열이 남아도는 폭** — 열 폭 − 그 열에서 가장 넓은 내용. 줄 사이 틈이
      //   아니다(짧은 줄에서 재면 멀쩡한 열도 300px 로 나온다 · 2026-11-19 실측).
      const widest = (cell) => {
        if (!cell) return 0
        let m = 0
        const kids = cell.querySelectorAll('*')
        const list = kids.length ? kids : [cell]
        for (const el of list) {
          const fig = el.tagName === 'svg' || el.tagName === 'CANVAS' || el.tagName === 'IMG'
          if (!fig) {
            if (el.children.length > 0) continue
            if (!(el.textContent || '').trim()) continue
          }
          const r = el.getBoundingClientRect()
          if (r.width > m) m = r.width
        }
        return m
      }
      for (let i = 0; i < nCols; i++) {
        const th = head.children[i]
        if (!th) continue
        let ink = widest(th)
        for (const tr of body) {
          const v = widest(tr.children[i])
          if (v > ink) ink = v
        }
        const slack = th.getBoundingClientRect().width - ink
        if (slack > gap) gap = slack
      }
    }
    const head = card.querySelector('[data-panel-head]')
    //   ── 왜 비었나 ─────────────────────────────────────────────────────────
    //   배치 탓이 아닌 넷을 먼저 걷어낸다. 안 걷으면 고칠 수 없는 것이 목록을 채운다.
    const txt = card.textContent || ''
    let figW = 0
    for (const f of card.querySelectorAll('canvas, svg')) {
      const r = f.getBoundingClientRect()
      if (r.width > figW) figW = r.width
    }
    const hasList = !!card.querySelector('ul, ol')
    let why = 'layout'
    if (cb.height < 80) why = 'collapsed'
    else if (!tw && !figW && /아직|받지 못|빈칸|없음 —|자료 없음|규칙을 적고/.test(txt))
      why = 'empty-state'
    else if (figW > cb.width * 0.5) why = 'figure'
    else if (hasList && !tw) why = 'list'
    out.push({
      id: card.getAttribute('data-panel-id') || '',
      title: (head ? head.textContent : '').trim().slice(0, 40),
      w: Math.round(cb.width), h: Math.round(cb.height),
      empty: area > 0 ? Math.round((1 - ink / area) * 1000) / 1000 : null,
      tableW: Math.round(tw), cols, gap: Math.round(gap), hole, why,
    })
  }
  return out
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3179')
    ap.add_argument('--only')
    ap.add_argument('--json')
    ap.add_argument('--shots', help='가장 성긴 카드가 있는 화면을 몇 장 찍어 둘 자리')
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
        for vw, vh in VIEWPORTS:
            pg = b.new_page(viewport={'width': vw, 'height': vh})
            probe = pg.goto(a.base, wait_until='domcontentloaded')
            if probe is None:
                print(f'STOP 서버가 안 뜬다 — {a.base}')
                b.close()
                return 2
            for r in want:
                pg.goto(f'{a.base}/{r}', wait_until='networkidle')
                for c in pg.evaluate(CARD_JS):
                    c['route'] = r
                    c['vw'] = vw
                    rows.append(c)
            pg.close()
        #   가장 성긴 카드가 있는 화면 다섯을 찍는다 — 수만으로는 안 보이는 것이 있다.
        if a.shots:
            out = pathlib.Path(a.shots)
            out.mkdir(parents=True, exist_ok=True)
            worst = sorted([x for x in rows if x['vw'] == 1920 and x['empty'] is not None],
                           key=lambda x: -x['empty'])
            seen: list[str] = []
            for x in worst:
                if x['route'] in seen:
                    continue
                seen.append(x['route'])
                if len(seen) > 5:
                    break
            pg = b.new_page(viewport={'width': 1920, 'height': 1080})
            for r in seen:
                pg.goto(f'{a.base}/{r}', wait_until='networkidle')
                pg.screenshot(path=str(out / f"{r.replace('/', '_').replace('?', '_')}_1920.png"))
            pg.close()
        b.close()

    if a.json:
        pathlib.Path(a.json).write_text(
            json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8')

    #   ★★★ **고칠 수 있는 칸만 센다.** 접힘·빈 상태·그림·목록은 배치 탓이 아니다 —
    #   섞어 세면 2026-11-19 처럼 「성긴 칸 열넷」을 열어 보고 **넷 다 고칠 게 없는** 일이
    #   난다. 까닭은 `why` 에 남으므로 `--json` 으로 전부 볼 수 있다.
    fix = [x for x in rows if x.get('why') == 'layout']
    bad_gap = [x for x in fix if x['gap'] > 48]
    #   ★ 아래가 **한 화면(900px)의 절반 넘게** 비면 그 칸은 늘어나 있다.
    bad_empty = [x for x in fix if x.get('hole', 0) > 450]
    loose = [x for x in fix if x['tableW'] and x['tableW'] / x['w'] < 0.6]
    import collections as _c
    tally = _c.Counter(x.get('why', '?') for x in rows)
    #   ⚠ 밀도(`density="compact"`)는 **DOM 에 안 나온다** — 그건 소스 검사의 몫이다
    #     (`scripts/astryx-check.mjs`). 여기서 「compact 아님 0」을 찍으면 **거짓 초록**이다.
    print(f'카드 {len(rows)}(두 폭) · 그중 **배치로 고칠 수 있는 것** {len(fix)}'
          f' — 접힘 {tally["collapsed"]} · 빈상태 {tally["empty-state"]}'
          f' · 그림 {tally["figure"]} · 목록 {tally["list"]}')
    print(f'고칠 수 있는 칸: 남아도는 열>48px {len(bad_gap)} · 아래 빈 자리>450px {len(bad_empty)}'
          f' · 표<60%폭 {len(loose)}')

    worst = sorted(fix, key=lambda x: -x.get('hole', 0))[:15]
    print()
    print(f'{"화면":26} {"카드":22} {"폭":>5} {"빈자리":>6} {"남음":>5} {"표/카드":>7}')
    for x in worst:
        ratio = f"{x['tableW'] / x['w']:.2f}" if x['tableW'] else '-'
        print(f"{x['route']:26} {(x['id'] or x['title'])[:22]:22} {x['vw']:>5}"
              f" {x['empty']:>6.0%} {x['gap']:>4} {ratio:>7}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
