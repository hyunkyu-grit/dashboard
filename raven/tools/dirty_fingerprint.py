# -*- coding: utf-8 -*-
"""본 체크아웃의 **더티 집합 지문** — 머지가 그것을 건드렸나를 **센다**.

    python tools/dirty_fingerprint.py        # count · bytes · hash
    python tools/dirty_fingerprint.py -v     # 줄마다

★★★ **왜.** 본 체크아웃에는 커밋 안 된 파일이 늘 들어 있다(스크린샷·보고서·실험물 —
  2026-11-30 에 `git status` 61줄 · 펴서 188파일 · 24.7 MB). 머지가 **그 집합을 하나도
  건드리지 않았다**를 말로 하면 다음 사람이 그 말을 믿는다 ⇒ 머지 **전과 후**에 돌려
  셋이 다 같은지 본다.

★ **추적 안 되는 폴더를 펴는 까닭.** `git status` 는 그 폴더를 **한 줄**로 적는다
  (`?? reports/screens1920/final/`). 펴지 않으면 그 안이 바뀌어도 해시가 안 움직여,
  지키려는 바로 그 자리가 빈다.

⚠ 2026-11-27 의 기록에 남은 `116ff73ccc54ebe2` 는 **셈법이 안 적혀 있어** 재현되지 않는다.
  이 자의 셈법이 그날부터의 정본이다 — 수를 비교할 때 **같은 자로 잰 수**끼리 비교한다.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent


def rows_for(repo: pathlib.Path) -> tuple[list[str], int]:
    out = subprocess.run(['git', 'status', '--porcelain', '-z'], cwd=str(repo),
                         capture_output=True, text=True, encoding='utf-8').stdout
    rows: list[str] = []
    total = 0
    for ent in out.split('\0'):
        if not ent:
            continue
        xy, path = ent[:2], ent[3:]
        full = repo / path
        if full.is_dir():
            for root, _dirs, files in os.walk(full):
                for f in sorted(files):
                    p = pathlib.Path(root) / f
                    try:
                        sz = p.stat().st_size
                    except OSError:
                        continue
                    total += sz
                    rel = p.relative_to(repo).as_posix()
                    rows.append(f'{xy} {rel} {sz}')
            continue
        sz = full.stat().st_size if full.is_file() else -1
        total += max(sz, 0)
        rows.append(f'{xy} {path} {sz}')
    rows.sort()
    return rows, total


def fingerprint(repo: pathlib.Path) -> tuple[int, int, str, list[str]]:
    rows, total = rows_for(repo)
    h = hashlib.sha256('\n'.join(rows).encode('utf-8')).hexdigest()[:16]
    return len(rows), total, h, rows


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('repo', nargs='?', default=str(ROOT))
    ap.add_argument('-v', '--verbose', action='store_true')
    ap.add_argument('--expect', help='이 지문과 같아야 한다 — 다르면 rc 1')
    a = ap.parse_args()
    repo = pathlib.Path(a.repo).resolve()
    n, total, h, rows = fingerprint(repo)
    print(f'count={n} bytes={total} hash={h}  ({repo})')
    if a.verbose:
        for r in rows:
            print('  ', r)
    if a.expect and a.expect != h:
        print(f'⛔ 지문이 어긋난다 — 기대 {a.expect} · 잰 것 {h}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
