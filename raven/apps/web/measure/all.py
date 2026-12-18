# -*- coding: utf-8 -*-
"""`pnpm measure` 의 입구 — **있는 하네스를 다 돌리고 하나라도 죽으면 죽는다.**

    pnpm measure                 # 넷 다
    pnpm measure -- --only text   # 하나만

왜 있나 — `package.json` 의 `measure` 가 **없는 파일**(`measure/measure.mjs`)을 불러서
2026-11-04 까지 **그 명령이 그냥 죽었다**. 그런데 `CLAUDE.md` 의 「끝내기 전: pnpm test ·
pnpm measure · 눈으로 본다」는 그대로 있었다 ⇒ **공정의 3분의 1이 몇 날 동안 없었고
아무것도 그 사실을 말하지 않았다.** 「검사를 못 돌렸다」와 「검사가 통과했다」를 섞지 않는다.

도는 것 다섯(앞 셋은 **제품 dev 서버가 떠 있어야** 한다 — 주소는 `measure/base.py` 가
제품 `package.json` 에서 읽는다. ⛔ 레거시 `:3177` 은 **거절된다** [5.4 S4]):

  · `text_guard.py`    글자 — 34화면 × 세 폭 · 잘림·치수·겹침·대비
  · `curve_widths.py`  커브 다섯 탭 × 네 폭 · 창·가로·바닥·창밑·배지
  · `shot.py`          토큰 견본을 두 테마로 찍고 렌더된 DOM 에서 대비를 다시 잰다
  · `../tools/contrast_grid.py`  적힌 값으로 좋/나쁨 대비 격자 (서버 필요 없음)
"""

from __future__ import annotations

import argparse
import pathlib
import subprocess
import sys
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
WEB = HERE.parent
REPO = WEB.parent.parent

sys.path.insert(0, str(HERE))
from base import measure_base  # noqa: E402 — 과녁 주소는 한 자리에서

#   ★★★ [5.4 S4] **과녁이 제품(`apps/web-astryx`)이다.** 앞 판은 `:3177`(레거시
#     `@argus/web`)을 박아 두고 있었고, 제품이 2026-11-25 에 옮겨진 뒤로도 그대로여서
#     「끝내기 전에 돌리는 자」가 **제품이 아닌 앱을 재고 초록**을 줬다. 포트는
#     `measure/base.py` 가 제품 `package.json` 에서 읽고 레거시 번호를 **거절한다.**
URL = measure_base() + '/'

# (이름, 돌릴 것, 서버가 필요한가)
JOBS: list[tuple[str, list[str], bool]] = [
    ('글자 가드', [sys.executable, str(HERE / 'text_guard.py')], True),
    ('커브 폭', [sys.executable, str(HERE / 'curve_widths.py')], True),
    ('토큰 견본 대비', [sys.executable, str(HERE / 'shot.py')], True),
    ('좋/나쁨 격자', [sys.executable, str(REPO / 'tools' / 'contrast_grid.py')], False),
    #   레지스트리는 **읽는 코드가 둘**이다(TS·파이썬). 자료가 하나라도 푸는 쪽이 갈리면
    #   같은 물음에 두 답이 나오고 둘 다 「맞다」고 보고한다 — 실제로 한 번 갈렸다.
    ('레지스트리 두 로더 대사', [sys.executable, str(REPO / 'tools' / 'check_registry_parity.py')], False),
]


def server_up() -> bool:
    try:
        with urllib.request.urlopen(URL, timeout=4) as r:
            return r.status == 200
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='이름에 이 글자가 든 것만')
    a = ap.parse_args(argv)
    jobs = [j for j in JOBS if not a.only or a.only in j[0]]

    up = server_up()
    if not up:
        need = [n for n, _, s in jobs if s]
        if need:
            print(f'⛔ 제품 dev 서버({URL})가 안 떠 있다 — {" · ".join(need)} 를 못 돌린다.')
            print('   `pnpm --filter @raven/web-astryx exec next dev --port <N>` 를 띄우고')
            print('   `RAVEN_MEASURE_BASE` 로 가리켜라. 「못 돌렸다」는 「통과」가 아니다.')
            return 2

    rows: list[tuple[str, int]] = []
    for name, cmd, _ in jobs:
        print(f'\n{"=" * 70}\n== {name}\n{"=" * 70}')
        r = subprocess.run(cmd, cwd=str(WEB))
        rows.append((name, r.returncode))

    print(f'\n{"=" * 70}')
    for name, rc in rows:
        print(f'  {"초록" if rc == 0 else f"빨강(rc {rc})"}  {name}')
    bad = [n for n, rc in rows if rc != 0]
    if bad:
        print(f'\n⛔ {len(bad)}/{len(rows)} 빨강 — {" · ".join(bad)}')
        return 1
    print(f'\n{len(rows)}/{len(rows)} 초록')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
