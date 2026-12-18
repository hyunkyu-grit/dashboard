# -*- coding: utf-8 -*-
"""[PASS 5.1 · R1] **세션 없이 긁으면 소리 내어 터지나** — 심은 결함으로 잰다.

    python tools/prove_gate_session.py --base http://127.0.0.1:3280

★★★ 왜 이 자가 있나. 5.0 에서 `check_hscroll` 이 로그인 화면을 재고 「가로 넘침 47」
  을 적었다 — **초록도 빨강도 아니고 거짓**이었다. 「고쳤다」를 믿지 않는다:
  **세션을 빼고 돌려서 빨개지는지** 본다(이 리포의 규율 — 초록은 아무것도 증명하지
  않는다).

재는 것 셋:
  ① 브라우저를 띄우는 검사기가 **전부** `gate_session` 을 들고 있나(글자로)
  ② 세션 **없이** 화면을 긁으면 `GateLoggedOut` 이 터지나(진짜 브라우저로)
  ③ 세션을 **주면** 같은 화면이 그냥 열리나(막는 자가 참인 것도 막으면 안 된다)
  ④ **쿠키를 찍는 사람과 가닥의 임자가 같은 글자인가**(`GATE_USER`)
★★★ ④ 가 왜 있나 [2026-11-26 실측]. 가닥 임자가 평가 사용자였고 쿠키의 사람은
  `gate@local` 이라 **임자 확인이 403** 을 줬다. 화면은 `!r.ok` 면 조용히 지나가므로
  대화판이 **턴 없이** 그려졌고, 검사기는 「본 칸 0 · 판 0」을 적었다 — 로그인 화면이
  아니어서 ②가 안 터졌다. **문을 지키는 자가 임자는 안 봤다.** 이름이 두 자리
  (`gate_cookie.mjs` · `gate_session.py`)에 살므로 어긋나면 같은 일이 또 난다.
"""
from __future__ import annotations

import argparse
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402
from gate_session import GATE_USER, GateLoggedOut  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
#   로그인 뒤에 있는 화면 둘 — 하나는 대화 화면, 하나는 옆 레인 것
GUARDED = ('/huginn', '/curve/rates')


def every_checker_is_wired() -> tuple[int, list[str]]:
    """브라우저를 띄우는 자는 **전부** 그 한 줄을 들어야 한다."""
    miss, n = [], 0
    for d in (ROOT / 'tools', ROOT / 'apps' / 'web-astryx' / 'tools'):
        for p in sorted(d.glob('*.py')):
            if p.name in ('gate_session.py', 'prove_gate_session.py'):
                continue
            t = p.read_text(encoding='utf-8')
            if 'playwright' not in t:
                continue
            n += 1
            if 'gate_session' not in t:
                miss.append(str(p.relative_to(ROOT)))
    return n, miss


def one_name_for_the_gate_user() -> tuple[bool, str]:
    """쿠키를 찍는 `.mjs` 와 임자를 적는 파이썬이 **같은 글자**를 쓰나."""
    mjs = (ROOT / 'tools' / 'gate_cookie.mjs').read_text(encoding='utf-8')
    thr = (ROOT / 'tools' / 'make_eval_thread.py').read_text(encoding='utf-8')
    in_mjs = f"'{GATE_USER}'" in mjs or f'"{GATE_USER}"' in mjs
    #   가닥 짓는 자는 **글자를 박지 않고** `GATE_USER` 를 불러야 한다.
    uses_const = 'GATE_USER' in thr and f"'{GATE_USER}'" not in thr
    return (in_mjs and uses_const,
            f'쿠키 {"O" if in_mjs else "X"} · 가닥이 상수를 쓴다 '
            f'{"O" if uses_const else "X"}')


def scrape(base: str, path: str, cookie: str | None):
    """진짜 브라우저로 한 화면. 쿠키를 주거나 안 주거나."""
    from playwright.sync_api import sync_playwright
    old = os.environ.get('RAVEN_GATE_COOKIE')
    if cookie is None:
        os.environ.pop('RAVEN_GATE_COOKIE', None)
    else:
        os.environ['RAVEN_GATE_COOKIE'] = cookie
    try:
        with sync_playwright() as p:
            br = p.chromium.launch()
            pg = br.new_page(viewport={'width': 1920, 'height': 911})
            try:
                pg.goto(base + path, wait_until='domcontentloaded',
                        timeout=60_000)
                return None
            finally:
                br.close()
    finally:
        if old is None:
            os.environ.pop('RAVEN_GATE_COOKIE', None)
        else:
            os.environ['RAVEN_GATE_COOKIE'] = old


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3280')
    ap.add_argument('--cookie', default=None, help=gate_session.HELP)
    a = ap.parse_args(argv)
    cookie = a.cookie or os.environ.get('RAVEN_GATE_COOKIE')

    print('V-R1 — 세션 없이 긁으면 터지나 (심은 결함 셋)')
    ok = True

    n, miss = every_checker_is_wired()
    if miss:
        ok = False
        print(f'  ⛔ ① 브라우저 검사기 {n} 가운데 **{len(miss)} 개가 안 이어졌다**')
        for m in miss:
            print(f'        {m}')
    else:
        print(f'  ✅ ① 브라우저 검사기 **{n} 개 전부** gate_session 을 든다')

    #   ★★★ 이 서버에 **로그인이 켜져 있나**를 먼저 본다 [PASS 5.2].
    #     꺼져 있으면(`RAVEN_OPEN_ACCESS=1`) 세션 없이도 화면이 열리고 ②는 **잴 수
    #     없다** — 로그인 화면이 없으니 `GateLoggedOut` 이 설 자리가 없다. 그때
    #     「안 터졌다 = 실패」라고 적으면 **틀린 글**이고(실측 2026-11-26 에 그랬다),
    #     「안 터졌다 = 통과」로 넘기면 더 나쁘다. ⇒ **「못 쟀다」로 가른다.**
    import urllib.request as _u
    try:
        with _u.urlopen(f'{a.base}/huginn', timeout=60) as _r:
            open_access = _r.status == 200 and 'password' not in _r.read(
                4000).decode('utf-8', 'replace')
    except Exception:                                   # noqa: BLE001
        open_access = False

    #   ② 세션 없이 — **터져야** 한다
    for path in ([] if open_access else GUARDED):
        try:
            scrape(a.base, path, None)
            ok = False
            print(f'  ⛔ ② {path} 를 세션 없이 긁었는데 **안 터졌다** — '
                  '로그인 화면을 재고 수를 적을 자리다')
        except GateLoggedOut as exc:
            msg = str(exc)
            good = 'measured the login page' in msg
            print(f'  {"✅" if good else "⛔"} ② {path} 세션 없이 → '
                  f'GateLoggedOut{"" if good else " (글이 다르다)"}')
            ok = ok and good
        except Exception as exc:                        # noqa: BLE001
            ok = False
            print(f'  ⛔ ② {path} 에서 다른 것이 터졌다: '
                  f'{type(exc).__name__}: {str(exc)[:90]}')

    if open_access:
        print('  ⬜ ② 못 쟀다 — 이 서버는 **로그인이 꺼져 있다**'
              '(`RAVEN_OPEN_ACCESS=1`). 세션 없이도 화면이 열리므로 로그인 화면에'
              ' 닿을 수 없다. 켠 서버에서 다시 재라 — **통과로 넘기지 않는다.**')

    #   ③ 세션을 주면 — **그냥 열려야** 한다
    if not cookie:
        print('  ⚠ ③ 건너뜀 — 세션이 없다(환경변수 `RAVEN_GATE_COOKIE` 를 주면 잰다)')
    else:
        for path in GUARDED:
            try:
                scrape(a.base, path, cookie)
                print(f'  ✅ ③ {path} 세션으로 → 열린다')
            except Exception as exc:                    # noqa: BLE001
                ok = False
                print(f'  ⛔ ③ {path} 가 세션을 줬는데도 막혔다: '
                      f'{type(exc).__name__}: {str(exc)[:90]}')

    #   ④ 이름이 한 자리인가
    good, how = one_name_for_the_gate_user()
    ok = ok and good
    print(f'  {"✅" if good else "⛔"} ④ 관문의 사람 `{GATE_USER}` — {how}')

    print()
    if open_access:
        print('⬜ V-R1 **반쪽만 쟀다** — ②는 로그인을 켠 서버에서 재야 한다')
    print('✅ V-R1 통과' if ok else '⛔ V-R1 실패 — 관문이 로그인 화면을 잴 수 있다')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
