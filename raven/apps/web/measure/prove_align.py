# -*- coding: utf-8 -*-
"""`align.py` 가 **심은 결함에 울리나** — 초록은 아무것도 증명하지 않는다.

    python apps/web/measure/prove_align.py      # 7/7 이어야 한다

이 리포의 상시 규칙이다(`CLAUDE.md` 「새 검사는 심은 결함에 빨개지는지 먼저 본다」).
처음 돌린 `align.py` 는 `home/now` 에서 **결함 0** 을 냈는데, 그중 둘은 자의 눈이 좁아서였다
(`thead th` 로만 센 B · `.sr-panel-body` 로만 찾은 D). **「안 보여서 0」과 「없어서 0」**을
가르는 자가 없으면 그 차이를 아무도 모른다.

규칙 하나당 CSS 를 **한 줄 심고** 그 분류가 새로 울리는지 본다. 심은 것은 페이지에만
얹히고(실제 파일은 안 건드린다) 판정 뒤 사라진다.
"""

from __future__ import annotations

import pathlib
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from align import BASE, PROBE  # noqa: E402

ROUTE = 'home/now'  # 표 8 · 패널 10 · 그림 있음 — 일곱을 다 심을 수 있는 화면

#   (분류, 이름, 심을 CSS 또는 JS)  — JS 는 `js:` 접두사
PLANTS: list[tuple[str, str, str]] = [
    ('B', 'table-layout auto', 'table { table-layout: auto !important }'),
    ('C', '수 칸 왼쪽 정렬', 'td { text-align: left !important }'),
    ('C', 'tabular 끔', 'td { font-variant-numeric: normal !important }'),
    ('D', '머리 여백만 키움', '.sr-panel > header { padding-left: 32px !important }'),
    ('F', 'box-sizing content-box', '.sr-panel * { box-sizing: content-box !important }'),
    ("G", "그림 얹힌 자리를 밀어 둠", ".sr-panel-body > div { margin-left: 17px !important }"),
    ('H', '창 스크롤', 'js:document.body.style.minHeight = "3000px"'),
]


def run() -> int:
    ok, fail = 0, []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={'width': 1920, 'height': 1080})
        pg = ctx.new_page()
        pg.goto(f'{BASE}/{ROUTE}', wait_until='networkidle', timeout=45_000)
        pg.wait_for_timeout(500)
        base = pg.evaluate(PROBE)
        base_n = {c: sum(1 for d in base if d['cls'] == c) for c in 'ABCDEFGH'}
        print(f'심기 전 — 결함 {len(base)}  {base_n}')

        for cls, name, how in PLANTS:
            #   매번 새 페이지로 간다 — 심은 것이 다음 심기에 섞이면 「무엇이 울렸나」를 못 가른다.
            pg.goto(f'{BASE}/{ROUTE}', wait_until='networkidle', timeout=45_000)
            pg.wait_for_timeout(400)
            if how.startswith('js:'):
                pg.evaluate(how[3:])
            else:
                pg.add_style_tag(content=how)
            pg.wait_for_timeout(200)
            got = pg.evaluate(PROBE)
            n = sum(1 for d in got if d['cls'] == cls)
            rose = n > base_n[cls]
            print(f'  {"울렸다" if rose else "⛔ 조용했다"}  {cls}  {name:22s} {base_n[cls]} → {n}')
            if rose:
                ok += 1
            else:
                fail.append(f'{cls}/{name}')
        ctx.close()
        b.close()

    print(f'\n{ok}/{len(PLANTS)}')
    if fail:
        print('⛔ 안 울린 것: ' + ' · '.join(fail))
        print('   그 분류는 **못 재는 것**이다 — 그 자리의 0 을 「없다」로 읽지 마라.')
        return 1
    #   E 는 여기서 안 심는다 — 넘침은 CSS 한 줄로 못 만든다(내용이 있어야 한다).
    #   ⇒ 그 사실을 **적는다**. 「증명 안 된 자」를 조용히 두는 것이 이 리포에서 두 번 물린 자리다.
    print('E(min-width 넘침)는 CSS 한 줄로 못 심어서 증명에 없다 — 그 분류의 0 은 약한 0 이다.')
    print('A 는 DOM 자가 아니다(정적 CSS 를 센다) — `--static` 쪽에서 증명한다.')
    return 0


if __name__ == '__main__':
    sys.exit(run())
