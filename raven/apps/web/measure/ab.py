# -*- coding: utf-8 -*-
"""한 탭의 **전·후**를 같은 자·같은 서버에서 뜬다.

    python apps/web/measure/ab.py --tab curve
    python apps/web/measure/ab.py --tab curve --after-only     # 고친 뒤 다시 재기만

하는 일:
  ① 지금 작업 트리의 **추적되는** 변경을 잠시 치운다(`git stash push -- <경로>`)
  ② 옛 코드로 **프로덕션 빌드** → `:3178` → `--tag <탭>-before`
  ③ 치운 것을 되돌린다(`git stash pop`)
  ④ 새 코드로 빌드 → `--tag <탭>-after`
  ⑤ `--diff <탭>-before <탭>-after`

왜 이렇게까지 하나 — 셋이 같이 맞아야 비교가 뜻을 가진다:
  · **같은 서버**: `:3177` dev 는 스스로 재적재를 되풀이해 효과가 못 돈다
    (`docs/rebuild/KNOWN_ISSUES.md` K1) ⇒ 캔버스가 한 장도 안 서서 「그림이 없다」로 읽힌다.
    프로덕션 미리보기에서는 같은 화면이 캔버스 7장이다.
  · **같은 자**: 탐침을 고친 날은 **양쪽을 다시** 떠야 한다. 안 그러면 자의 변화가
    제품의 변화로 찍힌다.
  · **같은 덤프**: 꼬리표가 다르면 대사기가 rc 2 로 거부한다(`dumpid`).

⚠ **치우는 것은 추적되는 파일뿐**이다. `src/ui/**` 같은 새 파일은 디스크에 남지만 옛 코드가
  **가져가지 않으므로** 빌드에 안 들어온다. 새 파일을 옛 화면이 import 하게 되는 순간
  이 가정이 깨진다 — 그때는 이 자를 고쳐야 한다.
⚠ `git stash pop` 이 깨끗이 안 되면 **멈춘다.** 반쯤 되돌린 트리로 재는 것이 제일 나쁘다.
"""

from __future__ import annotations

import argparse
import os
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
WEB = HERE.parent
REPO = WEB.parent.parent
PREVIEW = WEB / 'scripts' / 'prod_preview.py'
URL = 'http://127.0.0.1:3178'


def run(args: list[str], cwd: pathlib.Path = REPO) -> subprocess.CompletedProcess:
    return subprocess.run(args, cwd=str(cwd), capture_output=True, text=True,
                          encoding='utf-8', errors='replace')


#   ★★★ **`next build` 가 스스로 다시 쓰는 파일들.** 치워 둔 사이에 빌드가 이것들을
#     건드리면 `git stash pop` 이 「local changes would be overwritten」으로 **거부**하고,
#     그러면 작업이 stash 안에 갇힌다(실측 2026-11-16 — 둘 다에 걸렸다).
#   ⇒ 되돌리기 **직전에 버린다.** 생성물이라 잃을 것이 없고 다음 빌드가 다시 쓴다.
GENERATED = ('apps/web/tsconfig.json', 'apps/web/next-env.d.ts')


def changed_tracked() -> list[str]:
    """추적되는 변경 중 **코드**만 — 자료 덤프와 측정 산출물은 건드리지 않는다."""
    r = run(['git', 'diff', '--name-only'])
    out = []
    for line in r.stdout.splitlines():
        f = line.strip()
        if not f:
            continue
        if f.startswith(('apps/web/public/data/', 'diag/', 'docs/')):
            continue
        #   자(measure/)는 **양쪽에 같이** 서야 하므로 치우지 않는다.
        if f.startswith('apps/web/measure/') or f.startswith('apps/web/scripts/'):
            continue
        out.append(f)
    return out


def build_and_shoot(tag: str, tab: str, py: str) -> int:
    r = subprocess.run([py, str(PREVIEW), '--build'], cwd=str(REPO))
    if r.returncode != 0:
        print('⛔ 빌드 실패')
        return r.returncode
    env = {**os.environ, 'ARGUS_URL': URL}
    r = subprocess.run([py, str(HERE / 'manifest.py'), '--tag', tag, '--only', tab],
                       cwd=str(REPO), env=env)
    return r.returncode


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--tab', required=True, help='탭(`curve`) 또는 화면(`curve/rates`)')
    ap.add_argument('--after-only', action='store_true', help='전 스냅샷은 그대로 두고 후만')
    a = ap.parse_args(argv)
    py = sys.executable
    tag = a.tab.replace('/', '_')

    if not a.after_only:
        files = changed_tracked()
        if not files:
            print('⛔ 치울 변경이 없다 — 「전」이 「후」와 같아진다. `--after-only` 를 쓰거나 먼저 고쳐라')
            return 2
        print(f'① 치운다 ({len(files)}): ' + ' · '.join(files[:6]) + (' …' if len(files) > 6 else ''))
        r = run(['git', 'stash', 'push', '-m', f'ab-{tag}', '--', *files])
        if r.returncode != 0:
            print('⛔ stash 실패\n' + r.stdout + r.stderr)
            return 1
        try:
            print('② 옛 코드로 빌드·측정')
            rc = build_and_shoot(f'{tag}-before', a.tab, py)
        finally:
            print('③ 되돌린다')
            run(['git', 'checkout', '--', *GENERATED])
            pop = run(['git', 'stash', 'pop'])
            if pop.returncode != 0:
                print('⛔⛔ **stash pop 이 깨끗하지 않다 — 멈춘다.** 손으로 보라:')
                print(pop.stdout + pop.stderr)
                return 1
        if rc != 0:
            print('⛔ 「전」 측정 실패')
            return rc

    print('④ 새 코드로 빌드·측정')
    rc = build_and_shoot(f'{tag}-after', a.tab, py)
    if rc != 0:
        print('⛔ 「후」 측정 실패')
        return rc

    print('⑤ 대사')
    return subprocess.run([py, str(HERE / 'manifest.py'), '--diff',
                           f'{tag}-before', f'{tag}-after'], cwd=str(REPO)).returncode


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
