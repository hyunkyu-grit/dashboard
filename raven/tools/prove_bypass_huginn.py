# -*- coding: utf-8 -*-
"""[PASS 5.1 · OWNER 2026-11-26] 개발 스위치가 **Huginn 만** 연다 — 다섯 못.

    python tools/prove_bypass_huginn.py --base http://127.0.0.1:3281 --lan <랜주소>

세션을 **안 쓴다** — 그것이 과녁이다. 재는 것(오너 글 그대로):
  ① 스위치 켜짐·세션 없음: `/huginn` 200 · `/api/huginn/budget` 200 ·
     진짜 질문 하나가 흐르고 · 원장 줄이 `local-owner` 라고 적고 · 데스크 셈이 1 움직인다
  ② 스위치 켜짐·세션 없음: **다른 `/api` 는 그대로 401**
  ③ 서버가 `0.0.0.0` 에 묶였고 스위치가 켜져 있으면: `/api/huginn/*` **401**(종전대로)
  ④ 빌드한 서버(Step 7 작업): 세션 없이 `/api/huginn/*` **401**
  ⑤ 랜 주소에서 dev 포트: **연결 거부**(종전대로)
⚠ ③④⑤ 는 **다른 서버**가 필요하다 — 띄울 수 없으면 「못 쟀다」로 적는다(통과로
  넘기지 않는다).
"""
from __future__ import annotations

import argparse
import json
import pathlib
import socket
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'huginn-server'))
WANT_USER = 'local-owner'


def hit(url: str, method: str = 'GET', body: str | None = None,
        headers: dict | None = None, timeout: int = 200):
    r = urllib.request.Request(url, method=method,
                               data=body.encode() if body else None)
    for k, v in (headers or {}).items():
        r.add_header(k, v)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as exc:                            # noqa: BLE001
        return None, str(exc).encode()


def desk_count() -> int:
    from huginn import ledger
    return ledger.questions_today()


def _wrap(ok: bool, a) -> int:
    """①② 를 건너뛸 때도 ③④⑤ 는 재고 끝 줄을 적는다."""
    if a.open_base:
        st, _ = hit(f'{a.open_base}/api/huginn/budget')
        good = st == 401
        ok = ok and good
        print(f'  {"✅" if good else "⛔"} ③ 0.0.0.0 서버의 /api/huginn → {st} '
              '(401 이어야)')
    if a.prod:
        st, _ = hit(f'{a.prod}/api/huginn/budget')
        good = st == 401
        ok = ok and good
        print(f'  {"✅" if good else "⛔"} ④ 빌드한 서버의 /api/huginn → {st} '
              '(401 이어야)')
    print()
    print('✅ V-BYPASS(고른 못) 통과' if ok else '⛔ V-BYPASS 실패')
    return 0 if ok else 1


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:3281',
                    help='스위치가 켜진 **dev** 서버')
    ap.add_argument('--prod', default=None, help='빌드한 서버(Step 7 작업) 주소')
    ap.add_argument('--open-base', default=None,
                    help='`0.0.0.0` 에 묶고 스위치를 켠 서버 주소')
    ap.add_argument('--lan', default=None, help='이 PC 의 랜 주소(IP 만)')
    ap.add_argument('--dev-port', type=int, default=3281)
    a = ap.parse_args(argv)
    ok = True
    print('V-BYPASS — 개발 스위치가 Huginn 만 연다 (세션 없이)')
    #   ⚠ 못 ①②(열린다)와 ③(안 열린다)은 **묶인 자리가 다른 서버**를 요구하고
    #     Next 는 같은 디렉터리에서 **dev 서버를 둘 띄우지 않는다**(실측) ⇒ 한 번에
    #     하나씩 재고 세 줄을 모아 적는다. `--base ''` 면 ①②를 건너뛴다.
    if not a.base:
        print('  ⬜ ①② 건너뜀 — `--base` 가 비었다(루프백에 묶은 서버가 필요하다)')

    # ── ① ───────────────────────────────────────────────────────────────────
    if not a.base:
        return _wrap(ok, a)
    st, _ = hit(f'{a.base}/huginn')
    good = st == 200
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① /huginn → {st} (200 이어야)')

    st, body = hit(f'{a.base}/api/huginn/budget')
    good = st == 200
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① /api/huginn/budget → {st} (200 이어야) '
          f'{body[:70].decode("utf-8", "replace")}')

    before = desk_count()
    st, raw = hit(f'{a.base}/api/huginn/ask', 'POST',
                  json.dumps({'question': '2026-11-20 기준 IRS 3Y 금리는 얼마인가',
                              'threadId': 'th_bypass_pin'}, ensure_ascii=False),
                  {'content-type': 'application/json', 'origin': a.base,
                   'sec-fetch-site': 'same-origin'})
    answer = ''
    for line in raw.decode('utf-8', 'replace').splitlines():
        if line.startswith('data: '):
            ev = json.loads(line[6:])
            if ev.get('type') == 'message.end':
                answer = ev.get('answer') or ''
    good = st == 200 and bool(answer.strip())
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 진짜 질문 → {st} · 답 '
          f'{len(answer)}자: {answer[:60]}'.replace('\n', ' '))

    from huginn import ledger
    rows = [r for r in ledger._all_rows()
            if (r.get('threadId') or '') == 'th_bypass_pin']
    users = sorted({r.get('user') for r in rows})
    good = users == [WANT_USER]
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 원장 줄의 임자 {users} '
          f'(`{WANT_USER}` 하나여야)')
    after = desk_count()
    good = after == before + 1
    ok &= good
    print(f'  {"✅" if good else "⛔"} ① 데스크 셈 {before} → {after} (1 늘어야)')

    # ── ② ───────────────────────────────────────────────────────────────────
    st, _ = hit(f'{a.base}/api/v2/health')
    good = st == 401
    ok &= good
    print(f'  {"✅" if good else "⛔"} ② 다른 /api (v2) → {st} (401 이어야)')

    #   ②ʹ 가닥 임자 확인은 **이 사람에게도 똑같이** 걸린다 [오너 규칙 넷째].
    #      `th_gate_thread` 의 임자는 관문의 사람(`gate@local`)이다 — 남의 가닥이다.
    st_other, _ = hit(f'{a.base}/api/huginn/threads/th_gate_thread')
    st_mine, _ = hit(f'{a.base}/api/huginn/threads/th_bypass_pin')
    good = st_other in (403, 404) and st_mine == 200
    ok &= good
    print(f'  {"✅" if good else "⛔"} ②ʹ 가닥 임자 — 남의 것 {st_other}'
          f'(403·404 여야) · 제 것 {st_mine}(200 이어야)')

    # ── ③ ───────────────────────────────────────────────────────────────────
    if a.open_base:
        st, _ = hit(f'{a.open_base}/api/huginn/budget')
        good = st == 401
        ok &= good
        print(f'  {"✅" if good else "⛔"} ③ 0.0.0.0 서버의 /api/huginn → {st} '
              '(401 이어야)')
    else:
        ok = False
        print('  ⛔ ③ 못 쟀다 — `--open-base` 를 안 줬다(통과로 넘기지 않는다)')

    # ── ④ ───────────────────────────────────────────────────────────────────
    if a.prod:
        st, _ = hit(f'{a.prod}/api/huginn/budget')
        good = st == 401
        ok &= good
        print(f'  {"✅" if good else "⛔"} ④ 빌드한 서버의 /api/huginn → {st} '
              '(401 이어야)')
    else:
        ok = False
        print('  ⛔ ④ 못 쟀다 — `--prod` 를 안 줬다')

    # ── ⑤ ───────────────────────────────────────────────────────────────────
    if a.lan:
        s = socket.socket()
        s.settimeout(5)
        try:
            s.connect((a.lan, a.dev_port))
            s.close()
            ok = False
            print(f'  ⛔ ⑤ 랜 {a.lan}:{a.dev_port} 에 **붙었다** — dev 포트가 '
                  '랜에 나가 있다')
        except ConnectionRefusedError:
            #   ★ 이것만 **통과**다 — 그 자리에 귀가 없다는 뜻이다.
            print(f'  ✅ ⑤ 랜 {a.lan}:{a.dev_port} → 연결 거부')
        except TimeoutError:
            #   ★★★ 시간 초과는 **다른 사실**이다 — 소켓이 열려 있고 **방화벽**이
            #     막았을 수 있다(실측 2026-11-26: `0.0.0.0` 에 묶은 서버가 그랬다).
            #     앞 판은 둘을 섞어 ✅ 를 적었고, 그러면 랜에 나간 서버도 통과한다.
            ok = False
            print(f'  ⛔ ⑤ 랜 {a.lan}:{a.dev_port} → **시간 초과**(못 쟀다). '
                  '소켓이 열렸고 방화벽이 막은 것일 수 있다 — 루프백에 묶은 '
                  '서버에서 다시 재라')
        except Exception as exc:                        # noqa: BLE001
            ok = False
            print(f'  ⛔ ⑤ 랜 {a.lan}:{a.dev_port} → 못 쟀다 '
                  f'({type(exc).__name__}: {str(exc)[:60]})')
    else:
        ok = False
        print('  ⛔ ⑤ 못 쟀다 — `--lan` 을 안 줬다')

    print()
    print('✅ V-BYPASS 통과' if ok else '⛔ V-BYPASS 실패')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
