# -*- coding: utf-8 -*-
"""[PASS 5.2 · OWNER S1] **로그인 없이** 쓰는 판의 못 — 랜 주소에서, 쿠키 없이.

    python tools/prove_open_access.py --lan 211.45.118.67 \
        --server-root "C:/.../argus"

재는 것(오너 글 그대로):
  ① 쿠키 없이 `/huginn` 200 · 진짜 질문이 답을 흘리고 **증거 줄**이 온다 ·
     원장 줄에 **익명 id** 와 **부른 주소** 가 있다 · 데스크 셈이 **1** 움직인다
  ② **다른 브라우저**(새 쿠키 단지)는 앞 사람의 가닥을 **못 연다**(404)
  ③ 지어낸 `X-Raven-User` 머리글은 **무시된다**
  ④ 낯선 `Origin` 의 POST 는 **거절**된다
  ⑤ 한 id 의 **31번째** 질문은 **429**
⚠ ⑤ 는 **모델을 부르지 않는다** — 원장에 질문 머리 30줄을 심어 상한에 닿게 하고,
  재고 나서 **심은 줄만** 지우고 파일 해시가 돌아왔는지 확인한다(돈 0).
⚠ 로그인을 **켠** 판으로 돌아오는 못은 `tools/prove_step7.py` 다 — 그 자가 5.1 의
  검사를 그대로 돈다.
"""
from __future__ import annotations

import argparse
import hashlib
import http.cookiejar
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
ANON = re.compile(r'^anon-[0-9a-f]{12}$')


def opener():
    jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(jar)), jar


def hit(op, url: str, method: str = 'GET', body: bytes | None = None,
        headers: dict | None = None, timeout: int = 300):
    req = urllib.request.Request(url, data=body, method=method)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with op.open(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as exc:                            # noqa: BLE001
        return None, str(exc).encode()


def ask(op, web: str, question: str, thread: str, extra: dict | None = None):
    return hit(op, f'{web}/api/huginn/ask', 'POST',
               json.dumps({'question': question, 'threadId': thread},
                          ensure_ascii=False).encode(),
               {'content-type': 'application/json', 'origin': web,
                'sec-fetch-site': 'same-origin', **(extra or {})})


def sse(raw: bytes) -> tuple[str, dict | None]:
    answer, evidence = '', None
    for ln in (raw or b'').decode('utf-8', 'replace').splitlines():
        if not ln.startswith('data: '):
            continue
        try:
            ev = json.loads(ln[6:])
        except json.JSONDecodeError:
            continue
        if ev.get('type') == 'evidence':
            evidence = ev
        elif ev.get('type') == 'message.end':
            answer = ev.get('answer') or ''
    return answer, evidence


def anon_of(jar) -> str | None:
    for c in jar:
        if c.name == 'raven-anon':
            return c.value
    return None


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--lan', required=True)
    ap.add_argument('--web', type=int, default=3380)
    ap.add_argument('--server-root', default=str(ROOT),
                    help='`Raven-huginn` 이 도는 나무(원장이 거기 있다)')
    a = ap.parse_args(argv)
    sys.path.insert(0, str(pathlib.Path(a.server_root).resolve() / 'huginn-server'))
    web = f'http://{a.lan}:{a.web}'
    ok = True
    print(f'V-OPEN — 랜 {a.lan}:{a.web} · 세션 없음 · 쿠키 없음')

    from huginn import ledger
    from huginn.config import CFG

    # ── ① 쿠키 없이 들어가서 하나 묻는다 ────────────────────────────────────
    op, jar = opener()
    st, _page = hit(op, f'{web}/huginn')
    good = st == 200
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① /huginn → {st} (200 이어야)')
    got = anon_of(jar)
    good = bool(got and ANON.match(got))
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 익명 id 쿠키 {got!r} '
          '(`anon-` + 12자리 16진수여야)')

    before = ledger.questions_today()
    #   ★ 가닥 이름에 **그 브라우저의 id** 를 넣는다. 고정 이름으로 두면 두 번째
    #     실행에서 **앞 사람의 가닥**에 묻게 되고 임자 확인이 404 를 준다 — 못이
    #     제 설계 때문에 빨개진다(실측 2026-11-26: 두 번째 돌림에서 그랬다).
    thread = f'th_open_{(got or "x")[5:]}'
    st, raw = ask(op, web, '2026-11-20 기준 국고채 3년 금리는 얼마인가', thread)
    answer, evidence = sse(raw)
    good = st == 200 and bool(answer.strip()) and evidence is not None
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 질문 → {st} · 답 {len(answer)}자 · '
          f'증거 줄 {"왔다" if evidence else "**안 왔다**"}')
    if answer:
        print(f'        답: {answer[:88]}'.replace('\n', ' '))
    if evidence:
        print(f'        증거: 호출 {len(evidence.get("calls") or [])} · '
              f'표 {evidence.get("tables")} · 기준일 {evidence.get("asofDates")}')

    #   질문 책은 따로 산다(`_book('questions')`) — 읽는 자가 없어서 여기서 읽는다.
    qbook = ledger._book('questions')
    qrows = []
    for ln in qbook.read_text(encoding='utf-8').splitlines() if qbook.exists() else []:
        if ln.strip():
            r = json.loads(ln)
            if (r.get('threadId') or '') == thread:
                qrows.append(r)
    users = sorted({r.get('user') for r in qrows})
    ips = sorted({r.get('ip') for r in qrows})
    good = (len(users) == 1 and bool(ANON.match(users[0] or ''))
            and users[0] == got and ips and ips[0] not in (None, '', 'unknown'))
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 원장 줄 {len(qrows)} · 임자 {users} · '
          f'주소 {ips}')
    after = ledger.questions_today()
    good = after == before + 1
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 데스크 셈 {before} → {after} (1 늘어야)')

    # ── ② 다른 브라우저 ────────────────────────────────────────────────────
    op2, jar2 = opener()
    hit(op2, f'{web}/huginn')
    other = anon_of(jar2)
    st, _ = hit(op2, f'{web}/api/huginn/threads/{thread}')
    st_mine, _ = hit(op, f'{web}/api/huginn/threads/{thread}')
    good = (st in (403, 404) and st_mine == 200
            and bool(other) and other != got)
    ok &= good
    print(f'  {"✅" if good else "⛔"} ② 다른 브라우저({other}) → 남의 가닥 {st}'
          f'(403·404 여야) · 제 주인 {st_mine}(200 이어야)')

    # ── ③ 지어낸 머리글 ────────────────────────────────────────────────────
    st, _ = hit(op2, f'{web}/api/huginn/threads/{thread}',
                headers={'x-raven-user': got or 'anon-000000000000'})
    good = st in (403, 404)
    ok &= good
    print(f'  {"✅" if good else "⛔"} ③ `X-Raven-User` 를 앞 사람 id 로 지어내도 '
          f'{st} (안 열려야)')

    # ── ④ 낯선 Origin ──────────────────────────────────────────────────────
    st, b4 = hit(op, f'{web}/api/huginn/ask', 'POST', b'{"question":"x"}',
                 {'content-type': 'application/json',
                  'origin': 'http://evil.example',
                  'sec-fetch-site': 'cross-site'})
    good = st == 403
    ok &= good
    print(f'  {"✅" if good else "⛔"} ④ 낯선 Origin POST → {st} (403 이어야) '
          f'{b4[:60].decode("utf-8", "replace")}')

    # ── ⑤ 한 시간에 31번째 ─────────────────────────────────────────────────
    cap = int(CFG.caps.get('questions_per_hour_per_user') or 0)
    book = ledger._file()
    raw_before = book.read_bytes()
    sha_before = hashlib.sha256(raw_before).hexdigest()
    seeded = []
    for i in range(cap):
        seeded.append(json.dumps(
            {'ts': ledger.kst_now().isoformat(timespec='seconds'),
             'user': got, 'threadId': f'th_seed_{i}', 'node': 'router',
             'model': 'seed', 'input': 0, 'cacheRead': 0, 'cacheWrite': 0,
             'output': 0, 'thinking': 0, 'promptTokens': 0, 'tier': 'single',
             'usd': 0.0, 'escalated': False, 'pass': 'seed-5.2'},
            ensure_ascii=False))
    try:
        with book.open('a', encoding='utf-8') as fh:
            for ln in seeded:
                fh.write(ln + '\n')
        used = ledger.questions_last_hour(got)
        st, b5 = ask(op, web, '2026-11-20 기준 국고채 3년 금리는 얼마인가',
                     'th_open_cap')
        payload = json.loads(b5 or b'{}') if st else {}
        good = st == 429 and payload.get('error') == 'hourly_cap'
        ok &= good
        print(f'  {"✅" if good else "⛔"} ⑤ 심은 {cap} + 1 번째 → {st} · '
              f'{payload.get("error")} · used={payload.get("used")} '
              f'cap={payload.get("cap")} (그 id 의 지난 1시간 = {used})')
    finally:
        #   심은 줄만 **정확히** 걷어 내고 파일이 **바이트까지** 돌아왔는지 본다.
        book.write_bytes(raw_before)
        sha_after = hashlib.sha256(book.read_bytes()).hexdigest()
        same = sha_after == sha_before
        ok &= same
        print(f'  {"✅" if same else "⛔"} ⑤ 심은 줄을 걷었다 — 원장 해시 '
              f'{"그대로" if same else "**달라졌다**"}')

    print()
    print('✅ V-OPEN 통과' if ok else '⛔ V-OPEN 실패')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
