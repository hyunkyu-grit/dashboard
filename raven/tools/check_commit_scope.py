# -*- coding: utf-8 -*-
"""**커밋이 덤프 자료와 코드를 섞지 않는다** — pre-commit 훅.

    uv run tools/check_commit_scope.py        # 지금 스테이지된 것을 본다
    uv run tools/check_commit_scope.py --install   # .git/hooks/pre-commit 에 건다

★★★ 왜 있나 — 이 세션에서 **같은 실수가 두 번** 났다. 코드 넷을 커밋하며 예약 덤프가
  고쳐 둔 `public/data/*.json` 21개와 `diag/devserver.log` 를 같이 담았다(`1cff484`).
  `git reset --soft HEAD~1` 로 되돌리고 다시 쪼갰는데, 그 중간에 돌린 `git restore --staged`
  가 **exit 1 로 실패**했고 그걸 확인하지 않은 채 다음 커밋을 만들어 **똑같은 사고를
  한 번 더** 냈다. ⇒ 사람이 「스테이지를 눈으로 확인」하는 단계에 기계를 하나 끼운다.

★ **왜 git worktree 가 아니라 이 길인가.** 예약 덤프(`register_dump_tasks.ps1`)와
  프로덕션 서버(`register_prod_task.ps1 -Serve`)가 **둘 다** `apps/web` 를 작업 디렉터리로
  쓰고 `process.cwd()/public/data` 를 그 자리에서 읽는다(`lib/fx.ts`·`lib/macro.ts`,
  `register_prod_task.ps1:14`). 덤프가 쓰는 자리와 :3177/:3178 이 읽는 자리가 **물리적으로
  한 디렉터리**다 — 덤프를 다른 워크트리에서 돌리면 그 결과가 **라이브 화면에 닿지 않거나**,
  닿게 하려면 결국 같은 경로를 공유해야 해서 "작업 트리에 안 쓴다"는 목표 자체가 무너진다.
  ⇒ **쓰는 것 자체**를 막을 수는 없고(그러면 데스크가 낡은 자료를 본다), 대신 **쓰기와
  코드 커밋이 한 커밋으로 섞이는 것**만 막는다 — 실제로 두 번 난 사고가 이 모양이었다.
  (예약 덤프를 아예 멈추고 싶은 세션은 `tools/dumps.py::paused()` 가 이미 있다 — 그건
  "그 세션이 기억하고 불러야" 하는 수동 길이고, 이 검사는 **잊어도 걸리는** 자동 길이다.)

⚠ 「훑을 것이 0 이면 rc 2」(`tools/scope.py`) 규칙을 **여기는 안 따른다** — 스테이지가
  비는 것은 「검사를 못 돌렸다」가 아니라 「섞을 거리가 없다」이고, git 자신이 빈 커밋을
  이미 막는다. 순수 코드 커밋·순수 데이터 커밋 둘 다 **정상 초록**이다. 이 자는 **둘이
  섞였을 때만** 말한다.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

#   예약 덤프·개발 서버 로그가 쓰는 자리. 이 아래 경로는 "데이터" 다.
DATA_PREFIXES = (
    'apps/web/public/data/',
    'apps/web/scripts/logs/',
    'diag/',
)

HOOK_BODY = """#!/bin/sh
# tools/check_commit_scope.py 가 설치한 훅 — 지우지 말고 install_hooks 를 다시 돌려라.
exec python "$(git rev-parse --show-toplevel)/tools/check_commit_scope.py"
"""


def staged_files() -> list[str]:
    r = subprocess.run(
        ['git', 'diff', '--cached', '--name-only', '--diff-filter=ACMRTUXB'],
        cwd=str(ROOT), capture_output=True, text=True, check=True,
    )
    return [ln for ln in r.stdout.splitlines() if ln.strip()]


def classify(paths: list[str]) -> tuple[list[str], list[str]]:
    data = [p for p in paths if any(p.startswith(pre) for pre in DATA_PREFIXES)]
    code = [p for p in paths if p not in data]
    return data, code


def install() -> int:
    hooks_dir = ROOT / '.git' / 'hooks'
    if not hooks_dir.exists():
        print(f'⛔ {hooks_dir} 가 없다 — 리포 루트에서 다시 돌려라')
        return 1
    hook = hooks_dir / 'pre-commit'
    hook.write_text(HOOK_BODY, encoding='utf-8', newline='\n')
    hook.chmod(0o755)
    print(f'설치: {hook}')
    return 0


def main(argv: list[str]) -> int:
    if '--install' in argv:
        return install()

    paths = staged_files()
    if not paths:
        return 0  # 섞을 거리가 없다 — 빈 커밋은 git 이 이미 막는다

    data, code = classify(paths)
    if data and code:
        print('⛔ 이 커밋이 덤프 자료와 코드를 섞는다 — 둘로 쪼개라.')
        print(f'\n  데이터 {len(data)}개:')
        for p in data:
            print(f'    {p}')
        print(f'\n  코드 {len(code)}개:')
        for p in code:
            print(f'    {p}')
        print(
            '\n  고치는 법:\n'
            '    git reset <데이터 경로…>                         # 데이터를 먼저 빼고\n'
            '    git commit -m "<코드 커밋 메시지>"\n'
            '    git add <데이터 경로…>\n'
            '    git commit -m "덤프 — 예약 Argus-dump-<이름> 이 <시각> 에 돌았다"'
        )
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
