# -*- coding: utf-8 -*-
"""미리보기 프로덕션 서버 — **`:3177` 을 건드리지 않고** 고친 것을 눈으로 본다.

    python apps/web/scripts/prod_preview.py --build      # 짓고 다시 띄운다
    python apps/web/scripts/prod_preview.py              # 띄우기만
    python apps/web/scripts/prod_preview.py --stop

★★★ 왜 있나 [OWNER 2026-11-16] 「Do not stop the dev server. Run the production build into
  an isolated output directory … start it in production mode on a separate port (e.g. 3178),
  and run hydration checks, manifest extraction and screenshots against that port.」

까닭은 실측이다(`docs/rebuild/KNOWN_ISSUES.md` K1): `:3177` 의 `next dev` 가 **파일이 하나도
안 바뀌는데** 초에 두세 번 전체 재적재를 되풀이한다. 그 사이에는 **효과(effect)가 끝까지 못
돌아서** LWC 캔버스가 한 장도 안 선다 — 재는 자가 「그림이 없다」로 읽는다.
프로덕션 서버에서는 같은 화면이 **캔버스 7장**으로 뜬다(실측).

⚠ 산출물은 `.next-base` 다 — `:3177` 이 쓰는 `.next` 와 **다른 폴더**라 서로 안 덮는다
  (`next.config.ts` 의 `distDir: process.env.ARGUS_DIST ?? '.next'`).
⚠ **`:3177` 을 죽이지 않는다**(오너 상시 법). 이 자는 3178 만 죽이고 띄운다.
"""

from __future__ import annotations

import argparse
import os
import pathlib
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request

WEB = pathlib.Path(__file__).resolve().parent.parent
DIST = '.next-base'
PORT = 3178
URL = f'http://127.0.0.1:{PORT}/curve/rates'
DEV = 'http://127.0.0.1:3177/home/now'


def up(url: str, timeout: float = 4.0) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.status == 200
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def stop() -> None:
    """3178 을 쓰는 node 만 죽인다 — 명령줄로 가린다(포트로 죽이면 남의 것을 잡는다)."""
    ps = (
        "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | "
        f"Where-Object {{ $_.CommandLine -like '*next*start*{PORT}*' }} | "
        "ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
    )
    subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--build', action='store_true')
    ap.add_argument('--stop', action='store_true')
    a = ap.parse_args(argv)

    dev_before = up(DEV)
    if a.stop:
        stop()
        print(f'미리보기 :{PORT} 내렸다')
        return 0

    #   ⚠ `shell=True` 를 쓰지 않는다 — 윈도에서 `pnpm`/`npx` 가 `.cmd` 라 쓰기는 쉽지만,
    #     셸이 끼면 인자가 메타문자로 읽히는 길이 열린다. 실행 파일을 **찾아서** 목록으로 준다.
    npx = shutil.which('npx') or shutil.which('npx.cmd')
    if not npx:
        print('⛔ `npx` 를 못 찾았다')
        return 1

    if a.build:
        pnpm = shutil.which('pnpm') or shutil.which('pnpm.cmd')
        if not pnpm:
            print('⛔ `pnpm` 을 못 찾았다')
            return 1
        env = {**os.environ, 'ARGUS_DIST': DIST}
        r = subprocess.run([pnpm, 'build'], cwd=str(WEB), env=env)
        if r.returncode != 0:
            print('⛔ 빌드 실패 — 띄우지 않는다')
            return r.returncode

    stop()
    env = {**os.environ, 'ARGUS_DIST': DIST}
    subprocess.Popen(
        [npx, 'next', 'start', '--port', str(PORT)],
        cwd=str(WEB), env=env,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    for _ in range(30):
        if up(URL):
            break
        time.sleep(1)
    else:
        print(f'⛔ :{PORT} 가 안 떴다')
        return 1

    #   ★ 「내가 :3177 을 죽였나」를 **가른다**(`tools/devserver.py` 와 같은 규율).
    dev_after = up(DEV)
    print(f'미리보기 :{PORT} 떴다 — {URL}')
    if dev_before and not dev_after:
        print('⛔ **dev :3177 이 내려갔다** — 내 탓이다. 멈추고 보고하라')
        return 1
    print(f'   dev :3177 — {"살아 있다" if dev_after else "쓰기 전부터 꺼져 있었다"}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
