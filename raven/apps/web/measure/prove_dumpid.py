# -*- coding: utf-8 -*-
"""덤프 id 의 **제외 목록이 아직 옳은가** [5.4 S4].

    python apps/web/measure/prove_dumpid.py            # 센다 (rc 1 = 빨강)
    python apps/web/measure/prove_dumpid.py --plant     # 심은 결함에 **울리나**

★★★ **왜 생겼나.** 5.4 가 `orderbook.json` 을 덤프 id 에서 뺐다. 까닭은 그 파일이
  장중(08:50~17:05) **1분마다** 다시 쓰이고(예약 `Argus-dump-orderbook`), 덤프 id 는
  내용 해시이므로 **서른둘 중 그 하나가 id 를 1분마다 바꿔** 「기준선을 뜨고 비교한다」가
  장중에 **원리상 끝나지 않는다**는 것이다(5.3 이 `pnpm measure` 의 글자 가드로 그것을
  실측했다).

★★★ **그런데 그 예외는 조건부다 — 「재는 화면이 그 파일을 안 읽는다」.** 그 조건이
  깨지면 예외는 **바뀐 것을 안 보는 자**가 된다. 제외 목록은 정의상 아무도 다시 안
  보므로(이 리포가 `future_tick_2025` 로 밟은 그 덫) **자가 대신 본다.**

⚠ 조건을 **정확히** 적는다: 제품에는 `/orderbook` 화면이 **있다**(`apps/web-astryx/
  app/(shell)/orderbook/`). 그래서 「아무도 안 읽는다」는 **거짓**이다. 참인 것은
  **「재는 목록에 그 화면이 없다」**이고, 재는 목록은 `measure/routes.py::ia_routes()`
  (레거시 `apps/web/lib/ia.ts`)가 준다. 그 목록에 orderbook 이 들어오는 날 이 자가
  빨개지고, 그때 할 일은 **제외를 거두고 기준선을 장외에 뜨는 것**이다.
⚠ 망·DB·브라우저를 안 탄다(파일 둘).
"""

from __future__ import annotations

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import dumpid  # noqa: E402
from routes import ia_routes  # noqa: E402


def rows() -> list[tuple[bool, str]]:
    out: list[tuple[bool, str]] = []
    a = out.append

    #   ① 제외 목록이 **빈 적이 없다** — 비면 이 자가 셀 것이 없고 늘 초록이다.
    a((bool(dumpid.VOLATILE), f'제외 목록이 비어 있지 않다 ({len(dumpid.VOLATILE)}개)'))

    files = {p.name for p in dumpid.DATA.glob('*.json')}
    measured = ia_routes()
    for name in sorted(dumpid.VOLATILE):
        #   ② 그 파일이 **실제로 있다.** 없으면 제외가 뜻이 없고, 이름이 바뀐 것을
        #     「제외돼서 통과」로 읽게 된다.
        a((name in files, f'{name} 이 덤프에 있다'))
        #   ③ 그 파일이 **id 에 안 들어간다**(제외가 동작한다).
        a((name not in {p.name for p in dumpid._files()},
           f'{name} 이 덤프 id 에서 빠졌다'))
        #   ④ ★★★ **조건** — 재는 목록에 그 이름의 화면이 없다.
        stem = name.rsplit('.', 1)[0]
        hit = [r for r in measured if stem in r]
        a((not hit, f'재는 {len(measured)}화면에 `{stem}` 이 없다'
                    + (f' — 있다: {hit}' if hit else '')))

    #   ⑤ 제외가 **id 를 상수로 만들지 않았다**(남은 파일이 있다).
    try:
        n = dumpid.stamp()['files']
    except dumpid.StaleBaseline as exc:
        a((False, f'덤프 id 를 못 냈다: {exc}'))
        return out
    a((n > 1, f'id 가 세는 파일이 {n}개 (1개 이하면 상수에 가깝다)'))
    return out


def main(argv: list[str]) -> int:
    plant = '--plant' in argv
    if plant:
        #   ★★★ **심는 것은 조건이다** — 재는 목록에 orderbook 을 끼워 넣는다.
        #     「제외가 동작하나」를 심으면 그건 코드가 아니라 사전을 재는 것이다.
        import routes
        real = routes.ia_routes
        routes.ia_routes = lambda: [*real(), 'orderbook']
        globals()['ia_routes'] = routes.ia_routes
        print('심었다 — 재는 목록에 `orderbook` 을 끼웠다. ④ 가 빨개져야 한다.')

    bad = 0
    for ok, why in rows():
        print(('  초록  ' if ok else '  빨강  ') + why)
        bad += 0 if ok else 1
    print()
    if plant:
        print(f'심은 결함에 빨강 {bad}개 — **1 이어야 한다**')
        return 0 if bad == 1 else 1
    print(f'빨강 {bad}개')
    return 0 if bad == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
