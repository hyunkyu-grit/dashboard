# -*- coding: utf-8 -*-
"""**한 화면만** 접힘을 센다 — `check_wrap.py` 의 PROBE·ALLOW 를 그대로 빌려 쓴다.

    python tools/probe_wrap_one.py curve/rates curve/curve

까닭: 관문의 `check_wrap` 은 라우트 거르개가 없어서 **제품 전부 × 세 창**을 돈다(몇 분).
한 화면을 고치는 중에 「지금 접히나」를 묻는 자가 따로 필요했다. **셈은 안 베낀다** —
`PROBE`·`ALLOW`·창 목록을 저 파일에서 import 한다(두 벌이 되면 한쪽이 낡는다).
"""

from __future__ import annotations

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import target  # noqa: E402
from check_wrap import ALLOW, PROBE, SLACK_MIN  # noqa: E402
#   ★ 가로 넘침·잘림은 **저 자가 이미 센다** — 두 벌로 적지 않는다(`check_hscroll.PROBE`).
from check_hscroll import PROBE as HPROBE  # noqa: E402
from gate_session import cookies_for  # noqa: E402

#   ★★★ **`check_wrap.PLANT` 를 안 쓴다 — 그것이 «안 접힌다»**(실측 2026-12-02).
#     저쪽은 `td.style.maxWidth = '24px'` 로 심는데 **CSS `max-width` 는 `display:
#     table-cell` 에 효력이 없다**(표 배치 알고리즘이 열 폭을 정한다). 그래서
#     `python tools/check_wrap.py --plant` 가 `curve/rates` 에서 **접힌 칸 0** 을 준다 —
#     즉 관문의 그 자는 **「심은 결함에 빨개지나」를 스스로 증명하지 못한다.**
#     ⇒ 여기서는 칸을 **블록으로 만들어** 폭을 먹게 한 뒤 심는다. 재는 쪽(PROBE 의
#       줄 상자 세기)은 손대지 않으므로 증명되는 것은 **같은 자**다.
#     ⬜ `check_wrap.PLANT` 를 고치는 것은 공유 관문이라 보고에 올렸다(내 범위 밖).
PLANT = (
    " const td = document.querySelector('td');"
    " if (td) { td.style.display = 'block'; td.style.maxWidth = '24px';"
    "   td.textContent = '접히는 아주 긴 글자 열두 자 이상'; }"
)


def main(argv: list[str]) -> int:
    routes = [a for a in argv if not a.startswith('-')]
    plant = '--plant' in argv
    if not routes:
        print('쓰기: python tools/probe_wrap_one.py curve/rates [--plant]')
        return 2
    base = target.resolve_base()
    target.require_target(base, who='probe_wrap_one')

    from playwright.sync_api import sync_playwright

    probe = PROBE.replace('__ALLOW__', json.dumps([a['sel'] for a in ALLOW], ensure_ascii=False))
    run = '() => {' + PLANT + ' return (' + probe + ')(); }' if plant else probe

    bad_total = 0
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, h in ((1920, 911), (1920, 1080)):
            ctx = br.new_context(viewport={'width': w, 'height': h})
            cookies_for(ctx, base, None)
            pg = ctx.new_page()
            target.warm(base, routes)
            for route in routes:
                pg.goto(f'{base}/{route}', wait_until='domcontentloaded', timeout=90000)
                pg.wait_for_timeout(900)
                r = pg.evaluate(run)
                mark = 'OK' if not r['bad'] else 'FOLD'
                print(f'{mark} {route}@{w}x{h}  본 칸 {r["seen"]}  접힌 칸 {len(r["bad"])}')
                for b in r['bad']:
                    print(f'      [{b["kind"]}] {b["lines"]}줄  panel={b["panel"]}  {b["text"]!r}')
                #   ⚠ 이름을 `h` 로 두면 **창 높이를 덮는다**(처음에 그렇게 썼고 줄 이름표가
                #     `curve/rates@1920x{...}` 로 찍혔다 — 수는 맞고 글자가 거짓이었다).
                hs = pg.evaluate(HPROBE)
                hbad = hs.get('bad') or []
                print(f'   {"OK " if not hbad else "HSCROLL"} 가로 — 본 판 {hs.get("panels")}  '
                      f'구르는/잘린 칸 {len(hbad)}')
                for b in hbad:
                    print(f'      [{b["kind"]}] {b["panel"]}  {b["tag"]}  '
                          f'폭 {b["cw"]} < 내용 {b["sw"]} (+{b["d"]})  {b["cls"]!r}')
                bad_total += len(hbad)
                for t in r['tables']:
                    slack = None if t['box'] is None else round(t['box'] - t['w'], 1)
                    flag = '' if slack is None or slack >= SLACK_MIN else f'  ⛔ 여유 < {SLACK_MIN}'
                    print(f'      표 폭 {t["w"]} / 상자 {t["box"]}  여유 {slack}{flag}  {t["head"][:60]}')
                bad_total += len(r['bad'])
            pg.close()
        br.close()
    print()
    print(f'접힌 칸 합계 {bad_total}')
    return 1 if bad_total else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
