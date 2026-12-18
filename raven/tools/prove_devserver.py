# -*- coding: utf-8 -*-
"""dev 서버 검사가 **울 수 있나** — 심은 결함 셋.

    uv run tools/prove_devserver.py

★★★ **왜 있나.** 「다음엔 조심한다」는 고침이 아니다([OWNER 2026-11-05 ②]). 검사로 만들었고,
  그 검사가 **실제로 죽는지**를 센다 — 서버를 진짜로 죽이지 않고.

두 층을 **따로** 센다. 하나만 재면 다른 하나가 증명 안 된 채 남는다:

**A. `up()` 자체** — 뜬 서버와 죽은 서버를 **실제로** 가르나
  [OWNER 2026-11-05 ②] 「`up()` 은 아직 증명이 안 됐다. 가짜로 바꿔 끼운 것은 **판정 세
  갈래**를 확인했을 뿐 `up()` 이 **죽은 서버를 알아보는지**는 아니다.」
  ⇒ `:3177` 을 건드리지 않고 **버리는 서버를 다른 포트에** 띄운다 → `up()` 이 참이어야
    하고, 끈 뒤에는 **거짓**이어야 한다.
  ★★★ 이 리포는 **증명 안 된 측정기를 믿어 두 번 물렸다**: `contrast_grid` 가 박힌
    팔레트를 재고 초록을 줬고(몇 달), `plant.py` 가 줄끝을 바꿔 놓고 점검을 통과했다.
    같은 솔기를 여기 남겨 두지 않는다.

**B. 판정 세 갈래** — `Watch` 가 올바른 rc 를 내나(`up()` 을 가짜로 바꿔 센다)
  ① 쓰기 전 살아 있었고 뒤에 죽었다 → **실패(1)**  ← 2026-11-05 에 실제로 난 꼴
  ② 쓰기 전부터 죽어 있었다 → **통과(0)**, 「내 탓이 아니다」를 적는다
  ③ 둘 다 살아 있다 → **통과(0)**

⚠ `:3177` 을 진짜로 끄지 않는다 — 그게 바로 오너가 금지한 일이고 되살리는 데 몇 분이 든다.
  A 는 **다른 포트**의 버리는 서버로, B 는 **가짜 `up()`** 으로 센다.
"""

from __future__ import annotations

import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS = ROOT / 'tools'
sys.path.insert(0, str(TOOLS))

import devserver  # noqa: E402  — 재는 대상

CASES = [
    ('쓰기 전 살아 있었고 뒤에 죽었다 → 실패', 'True,False', 1, '**죽었다**'),
    ('쓰기 전부터 죽어 있었다 → 통과', 'False,False', 0, '쓰기 전부터 꺼져 있었다'),
    ('둘 다 살아 있다 → 통과', 'True,True', 0, ''),
]

SCRIPT = '''
import sys
sys.path.insert(0, r"{tools}")
import devserver

seq = [{seq}]
calls = []


def fake(timeout=5.0):
    calls.append(1)
    return seq[min(len(calls) - 1, len(seq) - 1)]


devserver.up = fake
w = devserver.Watch()
rc = w.verdict(what="가짜 쓰기")
print("RC", rc)
sys.exit(rc)
'''


def prove_up() -> tuple[int, int]:
    """A. `up()` 이 **뜬 것과 죽은 것**을 실제로 가르나. (잡은 수, 센 수)"""
    import http.server
    import socket
    import threading

    #   포트 0 = OS 가 빈 포트를 준다. :3177 을 건드리지 않는다.
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        port = probe.getsockname()[1]

    class Quiet(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'ok')

        def log_message(self, *_: object) -> None:
            pass

    srv = http.server.HTTPServer(('127.0.0.1', port), Quiet)
    url = f'http://127.0.0.1:{port}/'
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()

    ok = 0
    try:
        alive = devserver.up(timeout=3, url=url)
        ok += alive
        print(f'  {"OK  " if alive else "FAIL"} A1 뜬 서버를 **뜬 것으로** 본다 (:{port})')
    finally:
        srv.shutdown()
        srv.server_close()
        t.join(timeout=5)

    dead = devserver.up(timeout=3, url=url)
    ok += (not dead)
    print(f'  {"OK  " if not dead else "FAIL"} A2 끈 서버를 **죽은 것으로** 본다 (:{port})')
    if dead:
        print('       ⛔ 끈 뒤에도 200 을 받았다 — 다른 무엇이 그 포트를 물었거나 '
              'up() 이 오류를 삼킨다')
    return ok, 2


def main() -> int:
    print('A. `up()` 자체 — 버리는 서버를 다른 포트에 띄워 가른다')
    a_ok, a_n = prove_up()
    print('\nB. 판정 세 갈래 — `up()` 을 가짜로 바꿔 센다')
    ok = 0
    for name, seq, want_rc, want_text in CASES:
        src = SCRIPT.format(tools=str(TOOLS), seq=seq)
        r = subprocess.run([sys.executable, '-c', src], capture_output=True, text=True,
                           encoding='utf-8', errors='replace')
        out = (r.stdout or '') + (r.stderr or '')
        good = r.returncode == want_rc and (not want_text or want_text in out)
        ok += good
        print(f'  {"OK  " if good else "FAIL"} {name}  (rc {r.returncode}, 기대 {want_rc})')
        if not good:
            for ln in [x for x in out.splitlines() if x.strip()][-4:]:
                print(f'       {ln[:110]}')

    print(f'\n지금 실제 :3177 — {"200" if devserver.up() else "안 뜸"}')
    total_ok, total_n = a_ok + ok, a_n + len(CASES)
    print(f'A(up 자체) {a_ok}/{a_n} · B(판정) {ok}/{len(CASES)} — 합 **{total_ok}/{total_n}**')
    return 0 if total_ok == total_n else 1


if __name__ == '__main__':
    sys.exit(main())
