# -*- coding: utf-8 -*-
"""관문이 **로그인 뒤**를 긁게 하는 한 자리. [PASS 5.0 · R1 로 넓힘]

★★★ 왜 이 파일이 생겼나. [OWNER Q1] 로 Raven 의 **모든 길**이 세션을 요구하게 됐다.
  그러면 쿠키를 못 들고 가는 검사기는 **모든 화면에서 로그인으로 튕기고**, 그 로그인
  화면을 재서 수를 적는다 — 초록도 빨강도 아니고 **거짓**이다.
  실측 2026-11-26: `check_hscroll` 이 그렇게 **「패널 안 가로 넘침 47」**을 적었고
  그 47 은 전부 로그인 화면이었다(같은 자가 인증 전에는 0 이었다).
  ⇒ 이 리포가 세 번 진 그 모양이다: **가드가 과녁을 못 보면서 수를 낸다.**

★★★ [R1 · 오너] **「로그인 화면에 닿으면 소리 내어 터진다. 0 칸을 적지 않는다.」**
  검사기가 27개이고 모양이 다 달라서(`new_page` 만 쓰는 것, `new_context` 를 쓰는 것,
  `argparse` 가 없는 것) **24곳을 손으로 고치면 하나는 반드시 빠진다** — 5.0 에서
  `check_hscroll` 하나를 빼먹어 그 사고가 났다.
  ⇒ 고치는 자리를 **하나**로 만든다. 이 파일을 **임포트하면**:
      ① `Browser.new_page`·`new_context` 가 쿠키를 **저절로** 싣고
      ② `Page.goto` 가 로그인 화면에 닿으면 **`GateLoggedOut` 으로 터진다.**
    검사기가 할 일은 **한 줄**(`import gate_session`)이다.

쓰는 법 — 검사기 맨 위에 한 줄:

    import gate_session  # noqa: F401  관문 세션 — 로그인 뒤를 긁고, 로그인 화면이면 터진다

세션 값은 **환경변수 `RAVEN_GATE_COOKIE`**(`이름=값`)로 온다 — 명령줄에 안 적게.
`--cookie` 를 받는 검사기는 `add_cookie_arg`/`cookies_for` 를 그대로 쓴다.
⚠ 이 파일은 값을 **절대 찍지 않는다.**
⚠ 쿠키를 안 줘도 **종전과 같이 돈다** — 인증 없는 서버(landing 등)에서 그대로 쓴다.
  다만 **로그인으로 튕기면 터진다**: 그것이 이 파일의 요점이다.
"""
from __future__ import annotations

import os
from urllib.parse import urlparse

HELP = ('세션 쿠키 `이름=값`. Raven 의 모든 길이 로그인을 요구하므로 '
        '로그인 뒤를 긁으려면 필요하다. 환경변수 `RAVEN_GATE_COOKIE` 도 읽는다.')

#   로그인 화면을 알아보는 자 — **주소와 몸통 둘 다** 본다.
#   ⚠ 주소만 보면 리라이트에 속고, 몸통만 보면 로그인 글자를 담은 화면에 헛걸린다.
#   관문이 로그인하는 사람. `tools/gate_cookie.mjs` 가 **이 글자로** 쿠키를 찍고
#   `tools/make_eval_thread.py` 가 가닥의 임자로 쓴다. 두 자리가 어긋나면 임자
#   확인이 403 을 주고 화면이 **빈 채로** 재어진다(실측 2026-11-26) ⇒
#   `prove_gate_session.py` 가 그 둘이 같은지 센다.
GATE_USER = 'gate@local'

LOGIN_PATHS = ('/login', '/signin', '/api/auth/signin')
LOGIN_MARKS = ('name="password"', "name='password'", 'type="password"')


class GateLoggedOut(RuntimeError):
    """검사기가 **로그인 화면을 재고 있었다.** 수를 적지 말고 여기서 멈춘다."""


def add_cookie_arg(ap) -> None:
    """`--cookie` 를 그 파서에 더한다. 이름을 한 자리에서 정한다."""
    ap.add_argument('--cookie', default=None, help=HELP)


def cookie_list(base: str, raw: str | None = None) -> list[dict]:
    """`이름=값; 이름=값` → playwright 쿠키 목록. 없으면 **빈 목록**."""
    raw = raw or os.environ.get('RAVEN_GATE_COOKIE') or ''
    host = urlparse(base).hostname or '127.0.0.1'
    out: list[dict] = []
    for part in raw.split(';'):
        part = part.strip()
        if not part or '=' not in part:
            continue
        name, _, value = part.partition('=')
        out.append({'name': name.strip(), 'value': value.strip(),
                    'domain': host, 'path': '/'})
    return out


def cookies_for(ctx, base: str, raw: str | None) -> int:
    """컨텍스트에 쿠키를 심는다. 심은 수를 돌려준다(0 이면 아무 일도 안 했다)."""
    ck = cookie_list(base, raw)
    if ck:
        ctx.add_cookies(ck)
    return len(ck)


def _wanted_login(url: str) -> bool:
    """**부른 쪽이** 로그인 화면을 원했나 — 그러면 터지지 않는다."""
    p = urlparse(url).path.rstrip('/')
    return any(p == x or p.startswith(x + '/') for x in LOGIN_PATHS)


def _is_login(url: str, body: str) -> bool:
    if _wanted_login(url):
        return True
    return any(m in body for m in LOGIN_MARKS)


def install() -> None:
    """playwright 에 **한 번** 손을 댄다. 두 번 불러도 한 번만 먹는다."""
    try:
        from playwright.sync_api._generated import Browser, Page
    except Exception:                                   # noqa: BLE001
        return
    if getattr(Browser, '_raven_gate', False):
        return
    Browser._raven_gate = True

    raw_ctx = Browser.new_context
    raw_page = Browser.new_page
    raw_goto = Page.goto

    def _seed(obj) -> None:
        """쿠키를 심는다 — 실패해도 검사기를 죽이지 않는다(값이 없을 수도 있다)."""
        ck = cookie_list('http://127.0.0.1')
        if not ck:
            return
        try:
            obj.add_cookies(ck)
        except Exception:                               # noqa: BLE001
            pass

    def new_context(self, *a, **k):
        ctx = raw_ctx(self, *a, **k)
        _seed(ctx)
        return ctx

    def new_page(self, *a, **k):
        """`new_page` 는 제 컨텍스트를 몰래 만든다 ⇒ 그 쪽에 심는다."""
        pg = raw_page(self, *a, **k)
        try:
            _seed(pg.context)
        except Exception:                               # noqa: BLE001
            pass
        return pg

    def goto(self, url, *a, **k):
        resp = raw_goto(self, url, *a, **k)
        #   ★★★ [R1] **로그인 화면이면 소리 내어 터진다.** 0 칸을 적지 않는다.
        try:
            final = self.url
            body = self.content()[:4000]
        except Exception:                               # noqa: BLE001
            return resp
        if _wanted_login(url):
            return resp
        if _is_login(final, body):
            raise GateLoggedOut(
                'measured the login page — 세션 없이 긁었다. '
                f'부른 주소 {url} · 닿은 주소 {final}. '
                '환경변수 `RAVEN_GATE_COOKIE` 에 `이름=값` 을 넣고 다시 돌려라 '
                '(수를 적지 않았다).')
        return resp

    Browser.new_context = new_context
    Browser.new_page = new_page
    Page.goto = goto


#   ★ **임포트하면 선다.** 검사기가 할 일이 한 줄이어야 하므로 부작용을 둔다 —
#     이 리포에서 「검사기마다 세 줄」은 한 번 해 봤고 하나를 빼먹어 사고가 났다.
install()
