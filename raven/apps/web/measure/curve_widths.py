# -*- coding: utf-8 -*-
"""커브 섹션 다섯 탭을 **여러 폭에서** 잰다 — `CURVE_SECTION_DIAG.md` §6.2 의 표를 짓는 쪽.

    uv run apps/web/measure/curve_widths.py              # 1920 · 1440 · 1200 · 375
    uv run apps/web/measure/curve_widths.py --w 1200     # 한 폭만

왜 파일로 두나 — 앞 판의 표(1920·1440·375)는 **손으로 재서 적혔다.** 그러면 ① 다음 사람이
다시 못 재고 ② 「15/15 통과」가 무엇을 센 수인지 글만 남는다. 실제로 이 레인에서 한 번
났다: **자 8/8 이 초록인데 글자가 12px 로 잘려 있었다** — 잰 것과 적은 것이 갈렸다.

★ 1200 을 더하는 까닭. 명세의 접힘 문턱이 **1279px** 이다(`.cv-body` 의 `flex-wrap: wrap`).
  1440 과 375 만 재면 **문턱 바로 아래**가 한 번도 안 뜬다 — 접히고도 목록이 `50vh` 를 안
  넘는지, 오른쪽 열이 그 아래로 제대로 내려오는지가 그 폭에서만 보인다.

무엇을 세나 — 다섯 다 **틀려도 오류가 안 나는** 것들이다.
  ① 창      : 콘솔 오류(React 경고 포함)
  ② 가로    : **문서**의 가로 넘침(px) — 명세가 375 에 요구하는 하나
  ③ 바닥    : 목록(`.cv-list`) 바닥 = 오른쪽 열(`.cv-right`) 바닥 (접히면 `접힘`)
              ⚠ 이 **수**는 창 «높이»에 딸린 것이고 폭과 무관하다 — 「같음」만 뜻이 있다.
  ④ 창밑    : 몸통 바닥과 뷰포트 바닥 사이 — 음수면 창이 구른다
  ⑤ 배지 겹침: 끝 값 배지끼리 겹친 쌍 수(절대배치 + 왼쪽 띠로 찾는다)

종료코드는 ①②④ 가 0 이 아니면 1 이다. ③⑤ 는 폭마다 기대가 달라 **수만 적고 판정하지
않는다** — 판정을 코드에 박으면 접힌 폭에서 영영 빨갛고, 빨간 검사는 다음 사람이 끈다.
"""

from __future__ import annotations

import argparse
import os
import sys

from playwright.sync_api import sync_playwright

import pathlib  # noqa: E402

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from base import measure_base  # noqa: E402

#   ★★★ [5.4 S4] 과녁이 **제품**이다 — 레거시 `:3177` 은 거절된다.
BASE = measure_base()
TABS = ['curve', 'rates', 'spreads', 'credit', 'vol']
WIDTHS = [1920, 1440, 1200, 375]

PROBE = r"""() => {
  const q = (s) => document.querySelector(s)
  const list = q('.cv-list'), right = q('.cv-right')
  //  `커브` 탭은 `.cv-body` 를 안 쓴다(겹치기 그림 넷이 제 틀을 든다) — 뿌리로 되돌아간다.
  const body = q('.cv-body') || q('.cv-root')
  const r = (el) => el ? el.getBoundingClientRect() : null
  /*  ② 가로 — **문서가 구르나**만 센다. 앞 판은 `scrollWidth > clientWidth` 인 요소를 전부
      세었는데 절대배치·인라인 요소가 그 조건을 늘 맞춰서 **1920 에서도 1** 이 나왔다.
      「가로 스크롤 0」은 명세의 문장이고 그것이 가리키는 것은 문서다. */
  const over = Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
  /*  ⑤ 끝 값 배지 — 인라인 스타일은 `left:100%`(**빈칸 없이**) 로 적힌다. 글자로 찾으면
      빈칸 하나에 0개가 되니 **모양으로** 찾는다: 절대배치 + 왼쪽 띠. */
  const chips = [...document.querySelectorAll('span')].filter((e) => {
    const cs = getComputedStyle(e)
    return cs.position === 'absolute' && Number.parseFloat(cs.borderLeftWidth) > 0
  })
  let hit = 0
  for (let i = 0; i < chips.length; i++)
    for (let j = i + 1; j < chips.length; j++) {
      const a = chips[i].getBoundingClientRect(), b = chips[j].getBoundingClientRect()
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) hit++
    }
  const lb = r(list), rb = r(right), bb = r(body)
  //  접혔나 = 오른쪽 열의 윗변이 목록의 아랫변 아래로 내려갔나.
  const wrapped = !!(lb && rb) && rb.top >= lb.bottom - 1
  return {
    over,
    wrapped,
    listBottom: lb ? Math.round(lb.bottom) : null,
    rightBottom: rb ? Math.round(rb.bottom) : null,
    underWindow: bb ? Math.round(window.innerHeight - bb.bottom) : null,
    listH: lb ? Math.round(lb.height) : null,
    halfVh: Math.round(window.innerHeight * 0.5),
    chips: chips.length,
    overlap: hit,
  }
}"""


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--w', type=int, action='append', help='이 폭만 잰다(여러 번 줄 수 있다)')
    ap.add_argument('--height', type=int, default=1000)
    a = ap.parse_args(argv)
    widths = a.w or WIDTHS

    rows: list[tuple] = []
    worst = 0
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        for w in widths:
            ctx = br.new_context(viewport={'width': w, 'height': a.height})
            print(f'\n── {w} × {a.height} ' + '─' * 40)
            for tab in TABS:
                pg = ctx.new_page()
                errs: list[str] = []
                pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
                pg.goto(f'{BASE}/curve/{tab}', wait_until='networkidle', timeout=60000)
                pg.wait_for_timeout(500)
                m = pg.evaluate(PROBE)
                if m['listBottom'] is None or m['rightBottom'] is None:
                    bottoms = '한 열'  # 목록·오른쪽 열 틀이 아닌 탭
                elif m['wrapped']:
                    bottoms = '접힘'
                elif m['listBottom'] == m['rightBottom']:
                    bottoms = f"같음 {m['listBottom']}"
                else:
                    bottoms = f"{m['listBottom']} ≠ {m['rightBottom']}"
                cap = ''
                if m['wrapped'] and m['listH'] is not None and m['listH'] > m['halfVh'] + 1:
                    cap = f" ⚠ 목록 {m['listH']} > 50vh {m['halfVh']}"
                print(
                    f"  {tab:8s} 창 {len(errs)} · 가로 {m['over']} · 바닥 {bottoms}"
                    f" · 창밑 {m['underWindow']} · 배지 {m['chips']}개 겹침 {m['overlap']}{cap}"
                )
                if errs:
                    for e in errs[:2]:
                        print(f'      창: {e[:120]}')
                under = m['underWindow'] if m['underWindow'] is not None else 0
                bad = len(errs) + m['over'] + (1 if under < 0 else 0) + (1 if cap else 0)
                worst += bad
                rows.append((w, tab, len(errs), m['over'], bottoms, under, m['overlap'], bad))
                pg.close()
            ctx.close()
        br.close()

    ok = sum(1 for r in rows if r[7] == 0)
    print(f'\n통과 {ok}/{len(rows)} (창·가로·창밑·50vh 가 다 0 인 칸)')
    print('배지 겹침은 폭마다 기대가 달라 **수만 적는다** — 판정하지 않는다.')
    return 0 if worst == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
