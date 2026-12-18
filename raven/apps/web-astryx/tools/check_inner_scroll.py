# -*- coding: utf-8 -*-
"""**패널 «안»이 구르나** — SCAN 세 화면, 두 창. 2026-11-23.

    python tools/check_inner_scroll.py                  # :3179 (rc 1 이면 실패)
    python tools/check_inner_scroll.py --base http://127.0.0.1:3188
    python tools/check_inner_scroll.py --plant          # 심은 결함에 빨개지나

── ★★★ 왜 또 하나 짓나 ──────────────────────────────────────────────────────
세 자가 **같은 자리를 못 본다**:
  · `tools/check_scroll.py`        — **본문**(`#astryx-app-shell-main`)만 잰다. 패널 안이
    구르면 본문은 안 구른다 ⇒ 0.
  · `tools/check_wrap.py`          — 접히는 **글자**를 잰다. 안 접히고 **밀려난** 줄은 0.
  · `check_screens.py::INNER_JS`   — 상자의 **가로** 삐져나감만 잰다. 세로는 안 본다.
실측 2026-11-23 `/scan/mr` @1440×810: 표 칸이 `clientHeight 575 ← scrollHeight 947` 로
**열 줄이 접힌 자리 아래에** 있었는데 셋 다 초록이었다. 이 자가 그 자리를 본다.

── 왜 HOME 의 자를 안 늘렸나 ─────────────────────────────────────────────────
`check_home_scroll.py` 가 같은 과를 보지만 **`home/now` 에 못박혀 있고**(주소·허용 패널
이름·열 오른쪽 끝 규칙이 전부 HOME 의 것) 길을 인자로 안 받는다. 늘리려면 그 자를 다시
써야 하고 그건 옆 레인의 자를 뜯는 일이다. ⇒ **통합 단계가 둘을 합친다** — 재는 식은
같으니 합치는 것은 길 목록과 허용목록을 한 자리에 모으는 일이다. 접히는 칸 쪽은
합칠 필요가 없었다(`tools/check_wrap.py` 가 길 목록을 받아서 거기 더했다).

── 규약 ─────────────────────────────────────────────────────────────────────
[OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭이나 좌측탭에 양을 늘리면 그만임」(2026-11-09)
에 이어 SCAN 은 **상자 안도 안 구른다**(2026-11-23 결정: 세 화면 한 창에 든다).
⇒ 이 자에는 **허용목록이 없다.** 생기면 그때 줄마다 까닭을 적는다.

⚠ 「못 쟀다」는 「통과」가 아니다 — 못 연 화면도, 패널이 0 개인 화면도 **실패**다.
⚠ 하이드레이트된 뒤에 잰다(`networkidle` + 1.6초) — `RowSnap` 이 `useEffect` 라
  그 전에는 키가 안 맞는다. 주소가 `127.0.0.1` 인 까닭은 `next.config.ts` 의 그 주석.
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

HERE = pathlib.Path(__file__).resolve().parent.parent
REPO = HERE.parent.parent
OUT = REPO / 'reports' / 'scan_inner_scroll.json'

#   SCAN 세 화면 + 아직 남은 `?v=` 속보기. 이 레인이 화면을 합치면 속보기가 준다.
ROUTES = [
    'scan/rv', 'scan/rv?v=carry',
    'scan/mr', 'scan/mr?v=plan',
    'scan/sleeve', 'scan/sleeve?v=sleeve',
]
#   ★★★ **1920x911 이 오너의 진짜 창이다** [OWNER 2026-11-24 실측 innerHeight 911].
#     1080 은 모니터의 수이지 창의 수가 아니다 — 169px 을 크롬이 먹는다. 911 이 정본이고
#     1440x810 은 좁은 창의 둘째 자다.
VIEWPORTS = [(1920, 911), (1920, 1080), (1440, 900), (1440, 810)]

#   테두리·반올림 — 2px 까지는 넘침이 아니다.
SLACK = 2

PROBE = """() => {
  /*  ⚠ 머리 전체(`[data-panel-head]`)를 읽으면 ⓘ 말풍선 글과 출처 줄이 붙어 나와
      이름이 「MR 보드iz = (수준 − …」가 된다(실측). **제목(`h2`)만** 읽는다. */
  const nameOf = (el) => {
    const p = el.closest('[data-panel]');
    if (!p) return '(패널 밖)';
    const h = p.querySelector('h2');
    return (h ? h.textContent : '').trim().slice(0, 32) || '(이름 없음)';
  };
  const panels = document.querySelectorAll('[data-panel]');
  const bad = [];
  let seen = 0;
  for (const panel of panels) {
    for (const el of panel.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue;
      seen += 1;
      const dy = el.scrollHeight - el.clientHeight;
      if (dy > __SLACK__) {
        bad.push({panel: nameOf(el), tag: el.tagName.toLowerCase(),
                  ch: el.clientHeight, sh: el.scrollHeight, dy});
      }
    }
  }
  return {panels: panels.length, scrollers: seen, bad};
}"""

#   심기 — 패널 몸통을 **내용보다 작게** 눌러 구르게 만든다. 이 자가 빨개져야 한다.
#   ★ 심기와 재기를 **한 호출**에 둔다 — 늦은 재렌더가 심은 것을 지운다
#     (`tools/check_scroll.py` 머리 ★★★ 셋째가 그 사고의 기록이다).
PLANT = (
    " const b = document.querySelector('[data-panel-body]');"
    " if (b) { b.style.height = '20px'; b.style.overflowY = 'auto'; }"
)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3179')
    ap.add_argument('--plant', action='store_true', help='심은 결함에 빨개지나')
    ap.add_argument('--json', default=str(OUT))
    a = ap.parse_args(argv)

    probe = PROBE.replace('__SLACK__', str(SLACK))
    run = '() => {' + PLANT + ' return (' + probe + ')(); }' if a.plant else probe

    rows: dict[str, dict] = {}
    errs: list[str] = []
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        for w, h in VIEWPORTS:
            pg = br.new_page(viewport={'width': w, 'height': h})
            for route in ROUTES:
                key = '%s@%dx%d' % (route, w, h)
                try:
                    pg.goto('%s/%s' % (a.base, route),
                            wait_until='networkidle', timeout=120000)
                    pg.wait_for_timeout(1600)
                    rows[key] = pg.evaluate(run)
                except Exception as e:  # noqa: BLE001 — 못 연 것은 **실패**다
                    errs.append('%s: %s' % (key, type(e).__name__))
            pg.close()
        br.close()

    offenders = 0
    print()
    for key, r in rows.items():
        if r['panels'] == 0:
            errs.append('%s: 패널이 0 개다 — 빈 화면을 쟀거나 고르개가 빗나갔다' % key)
            continue
        for b in r['bad']:
            offenders += 1
            print('  ⛔ %-28s %-28s %d ← %d (+%d)'
                  % (key, b['panel'], b['ch'], b['sh'], b['dy']))

    pathlib.Path(a.json).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(a.json).write_text(
        json.dumps({'rows': rows, 'errs': errs}, ensure_ascii=False, indent=1),
        encoding='utf-8')

    print('\n  화면 %d/%d · 구르는 칸 %d'
          % (len(rows), len(ROUTES) * len(VIEWPORTS), offenders))
    for e in errs:
        print('  ✗ %s' % e)

    if a.plant:
        #   심었으면 **울려야** 한다 — 조용하면 이 자가 눈먼 것이다.
        print('\n%s (%d)' % ('✓ 심은 결함에 운다' if offenders
                             else '✗ 심었는데 조용하다 — 자가 눈멀었다', offenders))
        return 0 if offenders else 1
    if errs:
        return 1
    print('\n%s' % ('✗ 패널 안 세로 스크롤 %d' % offenders if offenders
                    else '✓ 패널 안 세로 스크롤 0'))
    return 1 if offenders else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
