# -*- coding: utf-8 -*-
"""`tools/check_commit_scope.py` 가 **울 수 있나** — 심은 결함 셋.

    uv run tools/prove_commit_scope.py

순수 코드·순수 데이터는 초록이어야 하고, 둘을 섞으면 **반드시** 빨개져야 한다.
되돌리기는 **스테이지를 되돌리고(git reset) 임시 파일을 지운다** — 바이트를 고치는
`guards/plant.py`·`tools/prove_gate.py` 와 달리 이 자는 **git 인덱스 상태**가 결함이다.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHECK = ROOT / 'tools' / 'check_commit_scope.py'

TMP_CODE = ROOT / 'apps' / 'web' / 'lib' / '_prove_commit_scope_tmp.ts'
TMP_DATA = ROOT / 'apps' / 'web' / 'public' / 'data' / '_prove_commit_scope_tmp.json'


def git(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(['git', *args], cwd=str(ROOT), capture_output=True, text=True)


def staged() -> list[str]:
    """지금 스테이지에 든 경로. **심었는지 세는** 자다."""
    out = git('diff', '--cached', '--name-only').stdout
    return [ln.strip() for ln in out.splitlines() if ln.strip()]


def run_check() -> tuple[int, str]:
    r = subprocess.run([sys.executable, str(CHECK)], cwd=str(ROOT), capture_output=True,
                       text=True, encoding='utf-8', errors='replace')
    return r.returncode, (r.stdout or '') + (r.stderr or '')


def main() -> int:
    #   ★ 「깨끗함」은 **이 플랜트가 건드리는 두 파일 말고는 아무것도 안 바뀌었다**는
    #     뜻이다 — 이 자 자신을 짓는 커밋 전에 증명해야 하므로 리포 전체가 비어 있을
    #     필요는 없다. 시작 전 상태를 적어 두고 끝에 **그 상태로 돌아왔는지**를 본다.
    baseline = git('status', '--porcelain').stdout

    ok = 0
    TMP_CODE.write_text('export const _x = 1\n', encoding='utf-8')
    TMP_DATA.write_text('{}\n', encoding='utf-8')
    try:
        # ① 순수 코드만 스테이지 — 통과해야 한다.
        git('add', str(TMP_CODE))
        rc, out = run_check()
        good = rc == 0
        print(f'  {"OK  " if good else "FAIL"} 순수 코드 — 통과해야 한다 (rc {rc})')
        ok += good
        git('reset', '--', str(TMP_CODE))

        # ② 순수 데이터만 스테이지 — 통과해야 한다.
        #   ★★★ **`-f` 다.** 세 「데이터」 접두사가 전부 `.gitignore` 에 들어 있어서
        #     맨 `git add` 는 **조용히 아무것도 안 한다** — 2026-11-26 까지 ②·③ 이
        #     그렇게 「아무것도 안 심고」 돌았고 ②는 통과로, ③은 FAIL 로 찍혔다.
        #     무시되는 것을 일부러 담는 것이 이 검사가 막으려는 바로 그 사고다(`1cff484`).
        git('add', '-f', str(TMP_DATA))
        rc, out = run_check()
        planted = staged()
        good = rc == 0 and any('_prove_commit_scope_tmp.json' in p for p in planted)
        if not good and not planted:
            print('       ⚠ 아무것도 스테이지되지 않았다 — **심지 못했다**(통과가 아니다)')
        print(f'  {"OK  " if good else "FAIL"} 순수 데이터 — 통과해야 한다 (rc {rc})')
        ok += good
        git('reset', '--', str(TMP_DATA))

        # ③ 섞으면 — **빨개져야** 한다. 이것이 이 검사의 본업이다.
        git('add', str(TMP_CODE))
        git('add', '-f', str(TMP_DATA))
        rc, out = run_check()
        #   ★ **둘 다 심겼나**를 먼저 센다 — 하나만 심기면 검사가 「안 섞였다」로 rc 0 을
        #     내는 것이 **맞고**, 그걸 「검사가 눈이 멀었다」로 읽으면 엉뚱한 곳을 고친다.
        planted = staged()
        both = (any('_prove_commit_scope_tmp.ts' in p for p in planted)
                and any('_prove_commit_scope_tmp.json' in p for p in planted))
        good = (both and rc == 1 and '섞는다' in out
                and str(TMP_CODE.relative_to(ROOT)).replace('\\', '/') in out)
        if not both:
            print(f'       ⚠ 둘을 다 못 심었다 — 스테이지: {planted}')
        print(f'  {"OK  " if good else "FAIL"} 섞은 커밋 — 빨개져야 한다 (rc {rc})')
        if not good:
            for ln in out.splitlines()[-8:]:
                print(f'       {ln[:110]}')
        ok += good
        git('reset', '--', str(TMP_CODE), str(TMP_DATA))
    finally:
        TMP_CODE.unlink(missing_ok=True)
        TMP_DATA.unlink(missing_ok=True)
        git('reset', '--', str(TMP_CODE), str(TMP_DATA))

    post = git('status', '--porcelain')
    clean = post.stdout == baseline
    if not clean:
        print(f'⛔ 되돌리기 실패 — 시작 때와 다르다:\n--- 시작 ---\n{baseline}\n--- 지금 ---\n{post.stdout}')

    print(f'\n{ok}/3 잡혔다 · 복구 후: {"시작 상태로 돌아왔다" if clean else "⛔ 안 돌아왔다"}')
    return 0 if ok == 3 and clean else 1


if __name__ == '__main__':
    sys.exit(main())
