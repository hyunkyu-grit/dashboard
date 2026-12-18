# -*- coding: utf-8 -*-
"""**「N more」가 참말인가** — 판에 선 줄 + 숨은 줄 = 창에 선 줄.

    python tools/check_cal_more.py                 # 떠 있는 서버가 필요하다
    CAL_BASE=http://127.0.0.1:3189 python tools/check_cal_more.py

왜 — 2026-11-24 까지 「N more」는 **글자**였고 아무도 그 수를 대조하지 않았다. 입찰 이력이
「40 more」라 적었지만 그 40 줄 가운데 **18 줄은 어떤 조작으로도 못 봤다**. 수를 적는 것과
줄이 있는 것은 다른 일이고, 둘이 갈리면 **화면이 거짓말을 한다** — 그것도 믿음직한 말투로.

이 자가 세는 **세 가지**:
  ① 단추가 말한 전체(접근 이름 「전체 N줄 열기」)와 **창에 실제로 선 줄 수**가 같다.
  ② 단추가 말한 숨은 수(보이는 글자 「N more」)와 **창 − 판** 이 같다.
  ③ 판에 선 줄이 창의 **앞머리 그대로**다 — 순서가 같고 빠진 것도 겹친 것도 없다.

★★★ ③ 이 핵심이다. ①②만 세면 **수만 맞고 내용이 다른** 창을 통과시킨다 — 창이 엉뚱한
  51줄을 보여도 51은 51이다. 줄의 **글자**를 맞춰야 「빠짐 없음·겹침 없음」이 증명된다.
⚠ 겹쳐 보이는 줄이 **진짜로** 있다(같은 날 같은 테너 두 회차). 그래서 집합이 아니라
  **차례 있는 목록**으로 견준다 — 집합으로 세면 그 둘을 하나로 세어 조용히 통과한다.
"""
from __future__ import annotations

import os
import re
import sys

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

BASE = os.environ.get('CAL_BASE', 'http://127.0.0.1:3179').rstrip('/')
ROUTES = ('cal/events', 'cal/moef', 'cal/bok')
#: 창을 **둘** 본다 — 큰 창에서는 거의 다 들어가서 단추가 한 개뿐이고,
#:   그러면 「0 어긋남」이 셀 대상이 비어서 나온 0 인지 알 수 없다.
VIEWS = ((1920, 911), (1440, 810))

#: 판마다 「N more」 단추를 찾는다. 접근 이름이 전체 수를, 보이는 글자가 숨은 수를 말한다.
FIND_JS = """() => [...document.querySelectorAll('[data-panel-id]')].flatMap((p) =>
  [...p.querySelectorAll('button')]
    .filter((b) => /\\d+\\s+more$/.test((b.innerText || '').trim()))
    .map((b) => ({
      panel: p.getAttribute('data-panel-id'),
      text: (b.innerText || '').trim(),
      name: b.getAttribute('aria-label') || '',
      tip: (document.getElementById(b.getAttribute('aria-describedby') || '') || {})
             .textContent || '',
      focusable: b.tabIndex >= 0 && !b.disabled,
    })))"""

#: 줄의 **글자**를 걷는다 — 칸을 탭으로 이어 한 줄을 한 글자로 만든다.
ROWS_JS = """(sel) => {
  const root = document.querySelector(sel);
  if (!root) return null;
  return [...root.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('td')]
      .map((td) => (td.innerText || '').replace(/\\s+/g, ' ').trim())
      .join('|'));
}"""


def _missing(shown: list[str], full: list[str]) -> str | None:
    """판의 줄이 창에 **차례대로 한 번씩** 다 있나. 없는 첫 줄을 돌려준다."""
    it = iter(full)
    for row in shown:
        for cand in it:
            if cand == row:
                break
        else:
            return row
    return None


def main() -> int:
    bad: list[str] = []
    seen = 0
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        for vw, vh in VIEWS:
          print(f'=== {vw}x{vh}')
          for route in ROUTES:
              pg = br.new_page(viewport={'width': vw, 'height': vh})
              pg.goto(f'{BASE}/{route}', wait_until='networkidle', timeout=90_000)
              pg.wait_for_timeout(900)
              #   ⚠ 창을 열면 판이 다시 그려질 수 있으므로 **단추 목록을 먼저** 걷는다.
              for b in pg.evaluate(FIND_JS):
                  seen += 1
                  pid, text, name = b['panel'], b['text'], b['name']
                  hidden = int(re.search(r'(\d+)', text).group(1))
                  m = re.search(r'전체 (\d+)줄', name)
                  if m is None:
                      bad.append(f'{vw}x{vh} {pid}: 단추 이름이 전체 줄 수를 안 말한다 — {name!r}')
                      continue
                  claim = int(m.group(1))
                  if not b['focusable']:
                      bad.append(f'{vw}x{vh} {pid}: 단추에 자판이 못 닿는다')
                  if not b['tip'].strip():
                      bad.append(f'{vw}x{vh} {pid}: 단추에 말풍선이 없다')

                  shown = pg.evaluate(ROWS_JS, f'[data-panel-id="{pid}"]')
                  pg.locator(f'[data-panel-id="{pid}"] button', has_text=text).nth(0).click()
                  pg.wait_for_timeout(450)
                  full = pg.evaluate(ROWS_JS, 'dialog[open]')
                  pg.keyboard.press('Escape')
                  pg.wait_for_timeout(250)

                  if full is None:
                      bad.append(f'{vw}x{vh} {pid}: 단추를 눌러도 창이 안 뜬다')
                      continue
                  if len(full) != claim:
                      bad.append(f'{vw}x{vh} {pid}: 전체라 말한 {claim}줄인데 창에 {len(full)}줄')
                  if len(full) - len(shown) != hidden:
                      bad.append(f'{vw}x{vh} {pid}: 「{text}」인데 창 {len(full)} − 판 {len(shown)} '
                                 f'= {len(full) - len(shown)}')
                  #   ★★★ **부분열 대조** — 빠짐도 겹침도 여기서 잡힌다.
                  #     앞머리가 아니라 부분열인 까닭: 연중 공급은 **합계 줄을 맨 뒤에**
                  #     박으므로 판이 [테너 7 + 합계]이고 창이 [테너 8 + 합계]다. 앞머리로
                  #     세면 그 설계가 영원히 빨갛다. 부분열이면 「판의 모든 줄이 창에
                  #     같은 차례로 **한 번씩** 있다」를 그대로 센다.
                  miss = _missing(shown, full)
                  if miss is not None:
                      bad.append(f'{vw}x{vh} {pid}: 판의 줄이 창에 없다 — {miss!r}')
                  ok = _missing(shown, full) is None
                  print(f'  {pid:<20} 판 {len(shown):>3} + 숨은 {hidden:>3} = 창 {len(full):>3}'
                        f'  부분열 {"맞다" if ok else "아니다"}')
              pg.close()
        br.close()

    if seen == 0:
        print('STOP 「N more」 단추를 하나도 못 찾았다 — 셀 대상이 비면 0 은 아무 뜻이 없다')
        return 2
    for x in bad:
        print(f'FAIL {x}')
    print(f'\n단추 {seen} — 어긋난 곳 {len(bad)}')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
