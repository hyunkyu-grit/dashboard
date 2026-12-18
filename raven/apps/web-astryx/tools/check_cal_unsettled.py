# -*- coding: utf-8 -*-
"""**미결제 ⓘ 가 셈을 숨기지 않나** — 안 닫히는 목록이면 세 수를 다 적어야 한다.

    CAL_BASE=http://127.0.0.1:3197 python tools/check_cal_unsettled.py

왜 — 미결제는 **순액**이고, 종목까지 매긴 목록은 그 일부만 설명한다(실측 2026-11-24:
항목 합 9,000 · 총액 17,260 · 종목코드 없이 실린 낙찰 22,000). ⓘ 가 큰 항목 둘만 적으면
읽는 사람은 **그 둘이 총액을 설명한다**고 읽는다 — 틀린 그림이고, 수가 커 보여서 더 믿는다.

★★★ **자는 자료와 글자를 같이 본다.** 덤프에서 세 수를 읽고, 그 값이 서로 다르면
  **렌더된 ⓘ 글자 안에 셋이 다 있는지**를 센다. 글자만 보면 「숫자가 세 개 있다」까지만
  알고, 자료만 보면 화면이 무엇을 적었는지 모른다.
⚠ 항목 합과 총액이 **같아지는 해**가 있을 수 있다(못 매긴 낙찰이 0). 그때는 한계 문장이
  거짓이 되므로 **요구하지 않는다** — 자가 그 분기를 같이 들고 있어야 화면과 안 갈린다.
⚠ 덤프가 낡아 「없음」으로 읽히면 ⓘ 에 수가 아예 없다. 그건 결함이 아니라 **다른 상태**라
  건너뛴다(`cal-reader-keys` 가 그 길을 따로 지킨다).
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

BASE = os.environ.get('CAL_BASE', 'http://127.0.0.1:3179').rstrip('/')
HERE = Path(__file__).resolve().parent
DUMP = HERE.parent.parent / 'web' / 'public' / 'data' / 'ktb_redemption.json'

TIP_JS = """() => {
  const out = [];
  for (const e of document.querySelectorAll('[aria-describedby]')) {
    const n = document.getElementById(e.getAttribute('aria-describedby') || '');
    if (n && (n.textContent || '').includes('미결제')) out.push(n.textContent);
  }
  return out.join(String.fromCharCode(10));
}"""


def main() -> int:
    if not DUMP.exists():
        print('STOP 상환 덤프가 없다 — 셀 대상이 없으면 0 은 아무 뜻이 없다')
        return 2
    d = json.loads(DUMP.read_text(encoding='utf-8'))
    recon = d.get('recon') or {}
    items = recon.get('unsettledItems')
    if items is None or 'unattributedEok' not in recon:
        print('건너뜀 — 덤프가 옛 판이라 화면이 「없음」을 그린다(cal-reader-keys 의 몫)')
        return 0

    total = float(recon['unsettledEok'])
    unattr = float(recon['unattributedEok'])
    item_sum = round(sum(float(x['diffEok']) for x in items), 1)
    closes = abs(item_sum - total) < 1.0

    with sync_playwright() as pw:
        br = pw.chromium.launch()
        pg = br.new_page(viewport={'width': 1920, 'height': 911})
        pg.goto(f'{BASE}/cal/moef', wait_until='networkidle', timeout=90_000)
        pg.wait_for_timeout(900)
        tip = pg.evaluate(TIP_JS)
        br.close()

    if not tip.strip():
        print('STOP 미결제를 적은 ⓘ 를 못 찾았다 — 고르개가 빗나갔다')
        return 2

    def ko(v: float) -> str:
        return f'{v:,.0f}'

    bad: list[str] = []
    if closes:
        print(f'목록이 닫힌다(항목 합 {ko(item_sum)} = 총액 {ko(total)}) — 한계 문장을 안 센다')
    else:
        #   ★ 셋 다 있어야 한다. 하나라도 빠지면 읽는 사람이 **일부를 전부로** 읽는다.
        for label, v in (('항목 합', item_sum), ('미결제 총액', total), ('못 매긴 낙찰', unattr)):
            if ko(v) not in tip:
                bad.append(f'ⓘ 에 {label} {ko(v)} 가 없다')
        print(f'목록이 안 닫힌다 — 항목 합 {ko(item_sum)} · 총액 {ko(total)} · '
              f'못 매김 {ko(unattr)}')

    for b in bad:
        print(f'FAIL {b}')
    print(f'어긋난 곳 {len(bad)}')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
