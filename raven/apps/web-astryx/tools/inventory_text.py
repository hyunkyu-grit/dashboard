# -*- coding: utf-8 -*-
"""화면마다 **무슨 글자가 서 있나** — 패널 제목 · 출처 줄 · ⓘ · 표 머리 · 설명 글.

    python tools/inventory_text.py --out ../../reports/text_inventory.md

왜 — [OWNER 2026-11-20] 「삭제할만한거 고민하자 … 진지하게」. 「이미 다 아는 수치」·
「부연설명」·「같은 수가 두 번」을 **고르려면 먼저 전부 늘어놓아야** 한다. 코드를 훑으면
조건부로만 뜨는 글을 놓치고, 눈으로 32화면을 돌면 스무 번째에서 기준이 흔들린다.
⇒ 떠 있는 서버(:3179)에서 **그려진 대로** 긁는다. 이 자는 고치지 않는다 — 고를 사람은 오너다.

무엇을 세나 — 패널(`.sr-panel`)마다
  · 제목(h2) · 출처 줄(`data-panel-source`) · ⓘ(`data-panel-info` 의 aria-label) · 배지
  · 표마다 **머리줄** + 줄 수
  · **설명 글** = 표 밖의 잎 글자 가운데 10자 넘는 것(꼬리말·빈 상태 문구·Facts)
패널 밖의 긴 글자(큰 수 띠의 이름표 따위)도 따로 담는다.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / 'tools'))
from check_screens import routes  # noqa: E402

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

BASE = 'http://127.0.0.1:3179'

JS = r"""() => {
  const sq = s => (s || '').replace(/\s+/g, ' ').trim()
  /*  ★★★ **보이는 것**만 센다 — `display`·`visibility` 만 보면 **말풍선(`Tooltip`) 속 글**이
      본문 글로 섞인다(실측 2026-11-20: 「1년 범위 위치 — …」 정의문이 다섯 화면에서 본문처럼
      찍혔는데, 실제로는 열 머리 ⓘ 안의 0×0 숨은 글이었다 — ⓘ 는 규칙이 **원하는** 자리다).
      ⇒ 자리(`getBoundingClientRect`)가 0 이면 안 보이는 것이다. */
  const vis = el => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }
  const leafTexts = (root, skip) => {
    const out = []
    for (const el of root.querySelectorAll('*')) {
      if (el.children.length > 0) continue
      if (!vis(el)) continue
      if (el.closest(skip)) continue
      if (el.closest('[role="tooltip"], .astryx-tooltip')) continue
      const t = sq(el.textContent)
      if (t.length >= 10) out.push(t)
    }
    return [...new Set(out)]
  }
  const panels = []
  for (const p of document.querySelectorAll('.sr-panel')) {
    const head = p.querySelector('[data-panel-head]')
    const body = p.querySelector('[data-panel-body]') || p
    const tables = [...p.querySelectorAll('table')].map(t => ({
      headers: [...t.querySelectorAll('thead th, thead td')].map(c => sq(c.textContent)).filter(Boolean),
      rows: t.querySelectorAll('tbody tr').length,
    }))
    panels.push({
      title: sq(p.querySelector('h2')?.textContent),
      source: sq(p.querySelector('[data-panel-source]')?.textContent),
      info: sq(p.querySelector('[data-panel-info]')?.getAttribute('aria-label')),
      badge: sq(p.querySelector('[data-panel-badge]')?.textContent),
      tables,
      //   표 안·단추 안·머리 안의 글자는 뺀다 — 남는 것이 설명 글이다.
      texts: leafTexts(body, 'table, button, [role="tablist"], [data-panel-head], svg'),
      controls: [...p.querySelectorAll('button, [role="tab"], [role="radio"], select, input')]
        .filter(vis).map(el => sq(el.getAttribute('aria-label') || el.textContent)).filter(Boolean).slice(0, 12),
    })
  }
  const main = document.querySelector('main') || document.body
  const outside = []
  for (const el of main.querySelectorAll('*')) {
    if (el.closest('.sr-panel, nav, [role="tablist"]')) continue
    if (el.closest('[role="tooltip"], .astryx-tooltip')) continue
    if (el.children.length > 0) continue
    if (!vis(el)) continue
    const t = sq(el.textContent)
    if (t.length >= 6) outside.push(t)
  }
  return {url: location.pathname + location.search, panels, outside: [...new Set(outside)]}
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(HERE.parent.parent / 'reports' / 'text_inventory.md'))
    ap.add_argument('--json', default=str(HERE.parent.parent / 'reports' / 'text_inventory.json'))
    a = ap.parse_args(argv)

    rs = [r for r in routes() if not r.startswith('docs/')]
    seen: set[str] = set()
    pages: list[dict] = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1440, 'height': 900})
        for r in rs:
            pg.goto(f'{BASE}/{r}', wait_until='networkidle')
            pg.wait_for_timeout(400)
            m = pg.evaluate(JS)
            #   되보내기는 **도착한 주소**로 센다 — 같은 화면을 두 번 적지 않는다.
            if m['url'] in seen:
                continue
            seen.add(m['url'])
            m['route'] = r
            pages.append(m)
            print(f"{r:28s} → {m['url']:28s} 패널 {len(m['panels']):2d}")
        b.close()

    pathlib.Path(a.json).write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding='utf-8')

    lines = ['# 화면 글자 전수 — 1440×900 · :3179', '']
    for pgd in pages:
        lines.append(f"## `{pgd['url']}`")
        if pgd['outside']:
            lines.append('- 패널 밖: ' + ' | '.join(pgd['outside'][:30]))
        for pn in pgd['panels']:
            lines.append(f"- **{pn['title'] or '(제목 없음)'}**"
                         + (f" — {pn['source']}" if pn['source'] else '')
                         + (f" · 배지 {pn['badge']}" if pn['badge'] else ''))
            if pn['info']:
                lines.append(f"  - ⓘ {pn['info']}")
            for t in pn['tables']:
                lines.append(f"  - 표 {t['rows']}줄: {' · '.join(t['headers'])}")
            for t in pn['texts']:
                lines.append(f"  - 글: {t}")
            if pn['controls']:
                lines.append(f"  - 조작부: {' | '.join(pn['controls'])}")
        lines.append('')
    pathlib.Path(a.out).write_text(chr(10).join(lines), encoding='utf-8')
    print(f'→ {a.out} ({len(pages)}화면)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
