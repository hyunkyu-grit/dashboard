# -*- coding: utf-8 -*-
"""보이는 **이름표**로 묻는다 — 커브 목록에 같은 줄이 두 번 서지 않는가.

[OWNER 2026-12-01 16:16 2] 「Change the uniqueness guards to key on the **displayed label**
(rates/credit/spreads lists) and the normalized code (orderbook), **so both cases would have
failed**.」

★★★ **왜 「보이는 이름표」인가.** 오늘 같은 병이 두 곳에서 났고 **둘 다 가드가 초록이었다**:
 · `/curve/rates` — 「IRS 7Y」가 **두 줄**. 「줄 id 가 안 겹친다」 가드를 **id 가 달라서**
   통과했다(`irs-7y` ↔ `irssrc-7y`). 사람은 **한 테너를 둘로** 봤다.
 · `/orderbook` — 한 채권이 두 줄. `code` 가 `26-5`/`26-05` 로 갈려 **다른 Map 열쇠**인데
   `name` 도 `mp` 도 같았다(그쪽은 `orderbook.test.ts` ⑪b 가 **정규화한 code** 로 묻는다).
⇒ 가드가 **내부 열쇠**로 물으면 내부 열쇠가 갈린 중복은 **원리상 안 걸린다.** 사람이 보는 것은
  **이름표**이므로, 중복인지 아닌지도 **이름표로** 물어야 한다. 이 자는 그래서 DOM 을 읽는다.

⚠ 이 자가 **못 보는 것**: 같은 이름표가 **일부러** 두 번 서는 설계(예: 다른 묶음의 같은 테너).
  지금은 **펼쳐진 묶음만 그려지므로**(실측: rates 15줄 = 국고 하나) 사실상 한 묶음 안을 센다.
  묶음을 둘 이상 펼치는 날에는 **묶음 머리로 끊어서** 세도록 고쳐야 한다 — 지금 그렇게 적혀
  있지 않다는 것을 여기 적어 둔다(문서가 코드보다 앞서가면 다음 사람이 문서를 믿는다).
⚠ 「못 열었다」는 **통과가 아니다** — 갈래를 적고 rc 1 로 죽는다.
"""
from __future__ import annotations

import argparse
import pathlib
import re
import sys
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import target  # noqa: E402

ROUTES = ['/curve/rates', '/curve/credit', '/curve/spreads']
#   ★ 줄의 **보이는 이름표**를 뽑는다. `DenseTable` 은 줄에 `data-row-id` 를 붙이고(내부 열쇠)
#     그 바로 뒤에 첫 칸의 글자가 온다 ⇒ **내부 열쇠가 아니라 그 «뒤의 글자»** 를 센다.
#     실측 2026-12-01 `/curve/rates`: id 가 `ktbsrc-3m` · `ktb-6m` 처럼 **원천마다 접두사가
#     다르다** — `irs-7y` ↔ `irssrc-7y` 중복을 만든 바로 그 모양이다. 그래서 id 로 물으면 안 된다.
#   ⚠ 여는 꼬리표의 **나머지를 먹어야** 한다 — 안 그러면 이름표가 `'> 국고 3M'` 처럼 `>` 를
#     달고 나온다(실측). 그 상태로 심은 결함을 「국고 3M」이라 적으면 **안 울린다.**
ROW = re.compile(r'data-row-id="[^"]+"[^>]*>(.{0,400}?)<td', re.S)
TAG = re.compile(r'<[^>]*>')


def labels_of(html: str) -> list[str]:
    out = []
    for seg in ROW.findall(html):
        t = ' '.join(TAG.sub(' ', seg).split())
        if t:
            out.append(t)
    return out


def fetch(base: str, route: str) -> str:
    with urllib.request.urlopen(base.rstrip('/') + route, timeout=180) as r:
        return r.read().decode('utf-8', 'replace')


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=None)
    ap.add_argument('--plant', action='store_true',
                    help='심은 결함: **실제로 뽑힌 첫 이름표를 한 번 더** 넣어 울리는지 본다. '
                         '글자를 손으로 적지 않는다 — 적으면 서식이 어긋나 조용히 안 울린다'
                         '(실제로 한 번 그랬다)')
    a = ap.parse_args()
    base = target.resolve_base(a.base)
    served = target.served_cwd(base)
    print('과녁 ' + base + '  (' + (served or '?') + ')')

    bad = 0
    unread = 0
    for route in ROUTES:
        try:
            html = fetch(base, route)
        except (urllib.error.URLError, OSError, TimeoutError):
            print('  ⛔ ' + route + ' 못 열었다 — ' + target.why_closed(base, route))
            unread += 1
            continue
        labels = labels_of(html)
        if a.plant and labels:
            #   ★ **뽑힌 것을 복제한다.** 손으로 적은 글자는 서식이 한 글자만 달라도 안 울리고,
            #     그러면 「초록」이 「검사기가 못 본다」를 가린다 — 오늘 그걸 한 번 밟았다.
            labels = [*labels, labels[0]]
        if not labels:
            #   ★ 「0 개」와 「못 셌다」를 섞지 않는다.
            print('  ⚠ ' + route + ' 이름표를 **못 읽었다**(줄 0개) — 통과로 안 센다')
            unread += 1
            continue
        seen: dict[str, int] = {}
        for t in labels:
            seen[t] = seen.get(t, 0) + 1
        dup = sorted(k for k, v in seen.items() if v > 1)
        mark = '✓' if not dup else '⛔'
        print('  ' + mark + ' ' + route.ljust(16) + ' 줄 ' + str(len(labels)).rjust(3) +
              ' · 겹친 이름표 ' + str(len(dup)) + ('  ' + ', '.join(dup[:6]) if dup else ''))
        bad += len(dup)

    if unread:
        print('⛔ 못 읽은 경로 ' + str(unread) + ' — 「못 쟀다」는 「통과」가 아니다. rc 1')
        return 1
    if bad:
        print('⛔ 같은 이름표가 두 번 선 자리 ' + str(bad) + ' — 사람은 한 물건을 둘로 본다. rc 1')
        return 1
    print('✓ 커브 목록 셋 — 겹친 이름표 0')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
