# -*- coding: utf-8 -*-
"""**이 워크트리의 dev 서버를 띄운다 — 포트는 사람이 안 고른다.**

    python tools/devstart.py              # 앞단에서 돈다 (Ctrl-C 로 멈춘다)
    python tools/devstart.py --print      # 띄우지 않고 **포트와 명령만** 적는다
    python tools/devstart.py --prod       # 지어서 띄운다(`next build` + `next start`)

★★★ **왜 생겼나 (실측 2026-11-30, 하루에 세 번).** 워크트리에서 브라우저 검사를 돌리며
  포트를 **사람이** 골랐고, 세 번 `:3179`(본 체크아웃)를 쟀다. 그 수는 통과도 실패도 아닌
  **딴 트리의 수**다. ⇒ 포트는 `tools/target.py` 가 **경로에서 센다**(같은 트리는 늘 같은
  수 · 막힌 번호는 비껴간다). 띄우는 자와 재는 자가 **같은 함수**를 부르므로 어긋날 자리가
  없다.

★★★ **`.next` 크기를 시작할 때 찍는다** [S2d]. 2026-11-30 16:44 에 C: 의 빈자리가 **0 GB**
  가 됐고 범인은 워크트리 열두 벌의 빌드 캐시 **약 27 GB** 였다. 디스크가 차면 빌드가
  **엉뚱한 자리에서** 죽으므로 그 고장은 원인을 안 말한다 — 그래서 **매번 눈에 띄게** 적고,
  걷는 자는 `tools/clean_caches.py` 다.

⚠ `.env.local` 이 **없거나 열쇠가 모자라면** 모든 화면이 307 로 로그인으로 튕긴다(실측
  2026-11-30: 이 워크트리가 두 칸짜리 옛 사본을 들고 있었다). 띄우기 **전에** 그것을 본다 —
  307 을 재는 것이 「통과」가 되는 길을 막는다.
"""

from __future__ import annotations

import argparse
import os
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import target  # noqa: E402

APP = 'apps/web-astryx'
#   본 체크아웃의 `.env.local` 이 들고 있는 열쇠 — 워크트리의 사본이 이것을 다 들어야 한다.
#   ⚠ 값은 안 본다(비밀이다). **열쇠 집합**만 센다.
WANT_KEYS = ('AUTH_SECRET', 'RAVEN_OPEN_ACCESS')


def dir_size(d: pathlib.Path) -> int:
    if not d.is_dir():
        return 0
    return sum(p.stat().st_size for p in d.rglob('*') if p.is_file())


def env_keys(p: pathlib.Path) -> set[str]:
    if not p.is_file():
        return set()
    out = set()
    for ln in p.read_text(encoding='utf-8', errors='replace').splitlines():
        ln = ln.strip()
        if ln and not ln.startswith('#') and '=' in ln:
            out.add(ln.split('=', 1)[0].strip())
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--print', dest='only_print', action='store_true')
    ap.add_argument('--prod', action='store_true', help='`next build` 뒤 `next start`')
    ap.add_argument('--port', type=int, default=None, help='**쓰지 마라** — 세는 수가 정본이다')
    a = ap.parse_args()

    root = target.repo_root()
    port = a.port or target.worktree_port(root)
    app = root / APP
    nxt = app / '.next'

    print(f'워크트리  {root}')
    print(f'포트      {port}' + ('  (손으로 준 것 — 재는 자와 어긋날 수 있다)' if a.port else ''))
    print(f'.next     {dir_size(nxt) / 1024 ** 3:.2f} GB'
          + ('' if nxt.is_dir() else '  (없다 — 첫 빌드다)'))
    print(f'주소      http://127.0.0.1:{port}')

    #   ⚠ 열쇠가 모자라면 **띄우기 전에** 말한다 — 307 을 재는 일이 거기서 시작한다.
    have = env_keys(app / '.env.local')
    missing = [k for k in WANT_KEYS if k not in have]
    if missing:
        print(f'⛔ {APP}/.env.local 에 열쇠가 없다: {", ".join(missing)}')
        print('   그대로 띄우면 **모든 화면이 307** 이고 재는 자가 로그인 화면을 잰다.')
        print('   `python tools/worktree_bootstrap.py --force-env` 로 본 체크아웃에서 받아라.')
        return 2

    exe = app / 'node_modules' / 'next' / 'dist' / 'bin' / 'next'
    if a.prod:
        cmd = ['node', str(exe), 'start', '--port', str(port)]
        build = ['node', str(exe), 'build']
    else:
        cmd = ['node', str(exe), 'dev', '--hostname', '127.0.0.1', '--port', str(port)]
        build = None

    if a.only_print:
        if build:
            print('$ ' + ' '.join(build))
        print('$ ' + ' '.join(cmd))
        return 0

    env = {**os.environ}
    if build:
        rc = subprocess.run(build, cwd=str(app), env=env).returncode
        if rc != 0:
            print(f'⛔ `next build` rc={rc} — 띄우지 않는다')
            return rc
    return subprocess.run(cmd, cwd=str(app), env=env).returncode


if __name__ == '__main__':
    raise SystemExit(main())
