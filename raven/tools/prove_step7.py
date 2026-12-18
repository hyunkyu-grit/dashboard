# -*- coding: utf-8 -*-
"""[PASS 5.1 · Step 7] **랜 주소에서** 사람이 쓸 수 있나 — 여섯 줄.

    python tools/prove_step7.py --lan 211.45.118.67

재는 것(오너 글 그대로):
  ① 랜딩이 뜬다            ② 로그인이 **된다**
  ③ 세션 없는 API 는 거부   ④ 데스크 사람의 **진짜 질문**이 답을 흘리고 **증거 줄**이 온다
  ⑤ 원장이 **그 사람**을 적는다        ⑥ 데스크 셈이 **1** 움직인다
⚠ 암호는 `landing/.env.local` 의 `ARGUS_TEST_*` 에서 읽는다 — **찍지 않는다.**
⚠ 빌드한 서버다(`next start`) ⇒ 개발 스위치는 **안 읽힌다**(`NODE_ENV=production`)
  — 그래서 ③ 이 개발 스위치 못 ④ 를 겸한다.
"""
from __future__ import annotations

import argparse
import http.cookiejar
import json
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]


def env(key: str) -> str:
    """`landing/.env.local` 의 한 값. ⚠ 돌려주기만 하고 **찍지 않는다.**"""
    for ln in (ROOT / 'landing' / '.env.local').read_text(
            encoding='utf-8', errors='replace').splitlines():
        if ln.strip().startswith(key + '='):
            return ln.split('=', 1)[1].strip().strip('"').strip("'")
    raise SystemExit(f'⛔ {key} 가 없다')


def opener():
    jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(jar)), jar


def get(op, url: str, timeout: int = 60):
    try:
        with op.open(urllib.request.Request(url), timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as exc:                            # noqa: BLE001
        return None, str(exc).encode()


def post(op, url: str, data: bytes, ctype: str, extra=None, timeout: int = 300):
    req = urllib.request.Request(url, data=data, method='POST')
    req.add_header('content-type', ctype)
    for k, v in (extra or {}).items():
        req.add_header(k, v)
    try:
        with op.open(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as exc:                            # noqa: BLE001
        return None, str(exc).encode()


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--lan', required=True)
    ap.add_argument('--web', type=int, default=3380)
    ap.add_argument('--login', type=int, default=3381)
    #   ★★★ **어느 나무의 서버를 재는가.** 원장은 그 나무의
    #     `huginn-server/data/ledger/` 에 적힌다 — 다른 나무의 꾸러미를 임포트하면
    #     **빈 서랍**을 센다(실측 2026-11-26: ④ 는 200 인데 ⑤ 가 「줄 0」이었다).
    ap.add_argument('--server-root', default=str(ROOT),
                    help='`Raven-huginn` 이 도는 나무(기본: 이 파일의 리포)')
    a = ap.parse_args(argv)
    sys.path.insert(0, str(pathlib.Path(a.server_root).resolve()
                           / 'huginn-server'))
    web = f'http://{a.lan}:{a.web}'
    login = f'http://{a.lan}:{a.login}'
    ok = True
    print(f'V-STEP7 — 랜 {a.lan} · 웹 {a.web} · 로그인 {a.login}')

    op, jar = opener()

    # ── ① 랜딩 ──────────────────────────────────────────────────────────────
    st, body = get(op, f'{login}/login')
    html = body.decode('utf-8', 'replace')
    good = st == 200 and 'password' in html
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 랜딩 {login}/login → {st} · '
          f'암호칸 {"있다" if "password" in html else "없다"}')

    # ── ② 로그인 ────────────────────────────────────────────────────────────
    st, body = get(op, f'{login}/api/auth/csrf')
    csrf = json.loads(body or b'{}').get('csrfToken', '')
    form = urllib.parse.urlencode({
        'csrfToken': csrf, 'email': env('ARGUS_TEST_EMAIL'),
        'password': env('ARGUS_TEST_PASSWORD'), 'redirect': 'false',
        'callbackUrl': f'{login}/'}).encode()
    st, body = post(op, f'{login}/api/auth/callback/credentials', form,
                    'application/x-www-form-urlencoded', {'origin': login})
    sess = [c for c in jar if 'session-token' in c.name]
    user = env('ARGUS_TEST_EMAIL').lower()
    good = bool(sess)
    ok &= good
    print(f'  {"✅" if good else "⛔"} ② 로그인 → {st} · 세션 쿠키 '
          f'{"받았다" if sess else "**못 받았다**"} (사람 {user})')

    # ── ③ 세션 없는 API ─────────────────────────────────────────────────────
    bare, _ = opener()
    st, _ = get(bare, f'{web}/api/huginn/budget')
    good = st == 401
    ok &= good
    print(f'  {"✅" if good else "⛔"} ③ 세션 없이 {web}/api/huginn/budget → '
          f'{st} (401 이어야 · 스위치 못 ④ 를 겸한다)')

    # ── ④ 진짜 질문 ─────────────────────────────────────────────────────────
    from huginn import ledger
    before = ledger.questions_today()
    thread = 'th_step7_lan'
    st, raw = post(op, f'{web}/api/huginn/ask', json.dumps(
        {'question': '2026-11-20 기준 국고채 3년 금리는 얼마인가',
         'threadId': thread}, ensure_ascii=False).encode(),
        'application/json', {'origin': web, 'sec-fetch-site': 'same-origin'})
    answer, evidence = '', None
    for ln in (raw or b'').decode('utf-8', 'replace').splitlines():
        if ln.startswith('data: '):
            try:
                ev = json.loads(ln[6:])
            except json.JSONDecodeError:
                continue
            if ev.get('type') == 'evidence':
                evidence = ev
            elif ev.get('type') == 'message.end':
                answer = ev.get('answer') or ''
    good = st == 200 and bool(answer.strip()) and evidence is not None
    ok &= good
    print(f'  {"✅" if good else "⛔"} ④ 질문 → {st} · 답 {len(answer)}자 · '
          f'증거 줄 {"왔다" if evidence else "**안 왔다**"}')
    if answer:
        print(f'        답: {answer[:90]}'.replace('\n', ' '))
    if evidence:
        print(f'        증거: 호출 {len(evidence.get("calls") or [])} · '
              f'표 {evidence.get("tables")} · 기준일 {evidence.get("asofDates")} · '
              f'답한 날 {evidence.get("answeredAsof")}')

    # ── ⑤ 원장이 그 사람을 적는다 ───────────────────────────────────────────
    rows = [r for r in ledger._all_rows()
            if (r.get('threadId') or '') == thread]
    users = sorted({r.get('user') for r in rows})
    good = users == [user]
    ok &= good
    print(f'  {"✅" if good else "⛔"} ⑤ 원장 줄 {len(rows)} · 임자 {users} '
          f'(그 사람 하나여야)')

    # ── ⑥ 데스크 셈이 1 움직인다 ────────────────────────────────────────────
    after = ledger.questions_today()
    good = after == before + 1
    ok &= good
    print(f'  {"✅" if good else "⛔"} ⑥ 데스크 셈 {before} → {after} (1 늘어야)')

    print()
    print('✅ V-STEP7 통과' if ok else '⛔ V-STEP7 실패')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
