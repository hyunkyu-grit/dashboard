# -*- coding: utf-8 -*-
"""**빌드 캐시를 걷는다 — 서빙하지 않는 워크트리의 것만.**

    python tools/clean_caches.py            # 적기만 한다 (무엇을 얼마나)
    python tools/clean_caches.py --apply    # 지운다

★★★ **왜 생겼나 (실측 2026-11-30 16:44).** C: 의 빈자리가 **0 GB** 가 됐다. 범인은
  워크트리 열두 벌의 `.next`·Turbopack 캐시 **약 27 GB** 였다 — 레인이 끝나도 그 폴더는
  남고, 「다 끝났다」와 「폴더가 비었다」는 아무 관계가 없다. 디스크가 차면 빌드가
  **엉뚱한 자리에서** 죽으므로(그날 그랬다) 그 고장은 **원인을 안 말한다.**

★★★ **절대 안 건드리는 둘** — 본 체크아웃의 `apps/web-astryx/.next` 와 `landing/.next` 다.
  랜 서비스(`:3380`·`:3381`)가 **그 두 폴더를 지금 읽고 있다.** 지우면 다시 지을 때까지
  데스크가 화면을 못 본다(그리고 지금 `next build` 는 몇 분이다).
★ **지금 서빙하는 워크트리**도 건너뛴다 — 포트를 쥔 프로세스의 명령줄에 그 경로가 있나로
  센다. 도는 서버의 `.next` 를 지우면 그 서버가 **조용히 500 을 내기 시작한다**(그 고장도
  원인을 안 말한다).
⚠ 「무엇을 얼마나」를 **먼저 적는다**(기본값). 지우는 것은 `--apply` 를 쓴 사람의 결정이다.
"""

from __future__ import annotations

import argparse
import pathlib
import re
import shutil
import subprocess

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
#   본 체크아웃에서 **랜 서비스가 읽고 있는** 자리. 경로는 뿌리에 대한 상대다.
LIVE = ('apps/web-astryx/.next', 'landing/.next')
PATTERNS = ('.next', '.turbo')

_SEP = chr(92)

#   ★★★ **덤프는 캐시가 아니다 — 이 자가 거기 닿으면 안 된다** [OWNER 2026-12-02].
#   `apps/web/public/data` 가 덤프의 **정본**이고(예약작업 `Argus-dump-*` 가 거기 쓴다),
#   그 안의 `gdp.json`·`econ_gmd.json` 은 **산출 스크립트가 없다** — 세션이 손으로 심었다.
#   지우면 되살릴 길이 없다. 그리고 `apps/web-astryx/public/data` 는 그 자리를 가리키는
#   **정션**이라 `shutil.rmtree` 가 따라가면 **원본**을 지운다.
#   ⚠ 지금 이 자는 `.next*`·`.turbo` **이름만** 지우므로 그 자리에 닿지 않는다. 이 가드가
#     막는 것은 **범위를 넓히는 다음 사람**이다 — `PATTERNS` 에 한 줄을 더하거나
#     `dirs_of` 가 훑는 자리를 늘리면 조용히 닿는다. 그때 이 자는 **건너뛰고 적는다.**
PROTECTED = ('apps/web/public/data', 'apps/web-astryx/public/data')

#   ★★★ **예약작업이 띄운 서버는 명령줄에 경로가 한 글자도 없다** (실측 pid 19736,
#   2026-12-02). 그래서 `serving_paths()` 가 공개 사이트를 못 보고 `--apply` 가
#   `argus-serve-tunnel/apps/web-astryx/.next`(공개 Funnel 의 빌드)를 **「지울 것」으로
#   찍었다.** 지우면 공개 URL 이 다시 지을 때까지 죽는다 — 그리고 그 고장도 원인을
#   안 말한다. ⇒ **명령줄에 안 기대고** 트리를 직접 짚는다.
#
#   · 가지로 짚는다(런타임) — 공개 터널은 `serve/tunnel` 가지의 워크트리다
#     (`tools/tunnel_up.ps1` 이 그 트리에서만 돈다). 터널이 다른 트리로 가면 그 가지도
#     같이 가므로 이름을 박는 것보다 오래 산다.
#   · 이름으로 짚는다 — `argus-muninn-l2` 는 **게이트 과녁**(:3852)이다. 지금 귀를 열고
#     있지 않아도 관문이 그 빌드를 쓴다. 2.00 GB 가 「지울 것」에 서 있었다.
LIVE_BRANCHES = ('serve/tunnel',)        # 공개 Funnel (:3900)
LIVE_TREE_NAMES = ('argus-muninn-l2',)   # 게이트 과녁 (:3852)

#   ★★★ **가지 하나에만 기대면 그 가지에서 내려오는 날 보호가 사라진다** [실측 2026-12-18].
#   2026-12-17 밤에 `:3900` 워크트리를 내보낼 커밋으로 옮기면서 **분리된 HEAD** 가 됐다
#   (리플로그가 `checkout: moving ... to cd42704a` 로 찍는다). 그 순간
#   `LIVE_BRANCHES` 로는 그 트리를 못 찾고, 이 자가
#   `argus-serve-tunnel/apps/web-astryx/.next` 를 **「지울 것」으로 찍었다.** 지우면 공개
#   Raven 이 말없이 500 을 돌려준다 — 그 고장은 원인을 안 말한다.
#   ⇒ **지금 참인 것**을 하나 더 묻는다: 그 포트를 띄우는 예약작업이 **어느 폴더에서**
#     도는가. 작업 정의의 `-Cwd` 가 그 답이고, 가지와 달리 체크아웃 상태를 안 탄다.
#   ⚠ 작업이 없는 PC(새 클론·CI)에서는 조용히 `None` 이다. 그때는 가지가 유일한 못이다.
LIVE_TASKS = ('Raven-tunnel-web',)       # :3900 을 띄우는 예약작업


def tree_from_task(task: str) -> pathlib.Path | None:
    """그 예약작업이 **실제로 도는 폴더**. 못 구하면 None — 지어내지 않는다.

    `Get-ScheduledTask` 를 쓴다. `schtasks /tn ... /fo csv` 는 이 PC 에서 **열 이름을
    번역해서** 내므로 글자로 파싱하면 조용히 빈손이 된다(2026-12-18 에 `DELETE.ps1` 이
    그 덫으로 작업 36개를 전부 건너뛰었다).
    """
    ps = (f"$a=(Get-ScheduledTask -TaskName '{task}' -ErrorAction SilentlyContinue)"
          ".Actions; if($a){ $a.Arguments }")
    try:
        r = subprocess.run(['powershell', '-NoProfile', '-Command', ps],
                           capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0 or not r.stdout.strip():
        return None
    m = re.search(r'-Cwd\s+"([^"]+)"', r.stdout)
    if not m:
        return None
    p = pathlib.Path(m.group(1))
    return p.resolve() if p.exists() else None


def worktrees_with_branch() -> list[tuple[pathlib.Path, str]]:
    """`(경로, 가지)` — 가지가 없으면(detached) 빈 글자."""
    out = subprocess.run(['git', 'worktree', 'list', '--porcelain'], cwd=str(ROOT),
                         capture_output=True, text=True)
    rows: list[tuple[pathlib.Path, str]] = []
    cur: pathlib.Path | None = None
    for ln in out.stdout.splitlines():
        if ln.startswith('worktree '):
            if cur is not None:
                rows.append((cur, ''))
            cur = pathlib.Path(ln[9:].strip()).resolve()
        elif ln.startswith('branch ') and cur is not None:
            rows.append((cur, ln[7:].strip().removeprefix('refs/heads/')))
            cur = None
    if cur is not None:
        rows.append((cur, ''))
    return rows


def pinned_trees() -> dict[pathlib.Path, str]:
    """**청소에서 빼는 트리**와 그 까닭. 가지와 예약작업과 이름, 셋으로 짚는다.

    가지와 예약작업 둘 다 공개 Funnel 을 가리킨다. 둘을 **같이** 두는 까닭은 어느
    한쪽이 참이 아닌 날이 실제로 왔기 때문이다(머리말의 2026-12-18 실측).
    """
    trees = worktrees_with_branch()
    out: dict[pathlib.Path, str] = {}

    #   ① 예약작업이 도는 폴더 — 체크아웃 상태를 안 탄다. 먼저 묻는다.
    for task in LIVE_TASKS:
        cwd = tree_from_task(task)
        if cwd is None:
            continue
        #   `-Cwd` 는 워크트리 **안쪽**(apps/web-astryx)이다. 품는 워크트리로 올린다.
        for tree, _branch in trees:
            if tree == cwd or tree in cwd.parents:
                out[tree] = (f'공개 Funnel 이 서빙한다 (예약작업 {task} 가 이 폴더에서 '
                             f'돈다 · 명령줄에는 경로가 없다)')
                break

    #   ② 가지 — 트리를 옮겨도 가지가 따라간다. 작업이 없는 PC 에서는 이쪽이 유일하다.
    for tree, branch in trees:
        if branch in LIVE_BRANCHES and tree not in out:
            out[tree] = f'공개 Funnel 이 서빙한다 (가지 {branch} · 예약작업이라 명령줄에 경로가 없다)'
        elif tree.name in LIVE_TREE_NAMES and tree not in out:
            out[tree] = f'게이트 과녁이다 ({tree.name})'
    return out


def keep_reason(d: pathlib.Path, tree: pathlib.Path,
                live: set[pathlib.Path], cmds: list[str],
                pinned: dict[pathlib.Path, str]) -> str | None:
    """**지우지 않을 까닭**, 없으면 None. 순수 함수다 — 디스크를 재지 않는다.

    판정을 한자리에 모은 까닭: 흩어져 있으면 「지울 것에 섰다」를 시험할 수 없고,
    시험할 수 없는 판정은 언젠가 조용히 참이 된다(이 자가 그걸 두 번 겪었다).
    """
    why = protected_reason(d, tree)
    if why:
        return why
    if tree.resolve() in pinned:
        return pinned[tree.resolve()]
    if d.resolve() in live:
        return '랜 서비스가 읽는다 (본 체크아웃)'
    key = str(tree).replace(_SEP, '/').lower()
    if any(key in c for c in cmds):
        return '이 워크트리가 지금 서빙 중이다'
    return None


def protected_reason(target: pathlib.Path, tree: pathlib.Path) -> str | None:
    """지움 과녁이 **덤프 자리와 겹치면** 까닭을, 아니면 None. 순수 함수다.

    겹침은 두 방향 다 본다 — 과녁이 덤프 **안**이거나, 과녁이 덤프를 **품는다**.
    뒤엣것이 더 위험하다(`apps/web/public` 을 지우면 `data` 가 같이 간다).
    """
    def norm(x) -> pathlib.PurePosixPath:
        return pathlib.PurePosixPath(str(x).replace(_SEP, '/').lower())

    t = norm(target)
    for rel in PROTECTED:
        d = norm(tree / rel)
        if t == d or d in t.parents or t in d.parents:
            return f'덤프 정본이다 — {rel}'
    return None


def worktrees() -> list[pathlib.Path]:
    out = subprocess.run(['git', 'worktree', 'list', '--porcelain'], cwd=str(ROOT),
                         capture_output=True, text=True)
    return [pathlib.Path(ln[9:].strip()).resolve()
            for ln in out.stdout.splitlines() if ln.startswith('worktree ')]


def main_checkout() -> pathlib.Path:
    """`git worktree list` 의 **첫 줄**이 본 체크아웃이다."""
    ws = worktrees()
    return ws[0] if ws else ROOT


#   ★★★ **「서빙 중」은 «귀를 연 것»이다** — 이름이 명령줄에 있는 것이 아니다.
#
#   첫 판은 **아무 프로세스의** 명령줄에서 경로를 찾았고, 그래서 **묻는 자가 스스로를
#   잡았다**: 이 물음을 던지는 파이썬과 그것을 띄운 bash 의 명령줄에 그 경로가 들어 있다.
#   실측 2026-11-30: `argus-s4-b` 의 dev 서버가 **이미 죽고** 포트 3706 이 닫혔는데도
#   일곱 프로세스가 글자로 걸려 `--apply` 가 **1.64 GB 를 「서빙 중」으로 건너뛰었다.**
#   ⇒ 영원히 안 걷히는 캐시가 되고, 그것은 이 자가 막으려던 바로 그 일이다.
#
#   ⇒ **귀를 연 소켓**을 묻는다: 듣고 있는 TCP 마다 **그 소켓의 임자**의 명령줄을 보고
#     거기에 경로가 있으면 그 트리가 서빙 중이다. 경로를 입에 올리기만 한 셸은 못 속인다.
#   ⚠ 한 번의 PowerShell 호출이다 — 프로세스를 전수로 긁지 않는다.
def serving_paths() -> list[str]:
    """**귀를 연 소켓의 임자**들의 명령줄. 그 안에 경로가 있으면 그 트리는 서빙 중이다."""
    ps = subprocess.run(
        ['powershell', '-NoProfile', '-Command',
         "Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | "
         "Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { "
         "  $p = Get-CimInstance Win32_Process -Filter \"ProcessId=$_\" "
         "       -ErrorAction SilentlyContinue; "
         "  if ($p -and $p.CommandLine) { $p.CommandLine } }"],
        capture_output=True, text=True, errors='replace')
    return [ln.replace('\\', '/').lower() for ln in ps.stdout.splitlines() if ln.strip()]


def dirs_of(tree: pathlib.Path) -> list[pathlib.Path]:
    """그 트리의 캐시 폴더들 — `.next` · `.next-*` · `.turbo`."""
    found: list[pathlib.Path] = []
    for sub in ('.', 'apps/web', 'apps/web-astryx', 'landing'):
        d = tree / sub
        if not d.is_dir():
            continue
        for child in d.iterdir():
            if child.is_dir() and (child.name in PATTERNS or child.name.startswith('.next-')):
                found.append(child)
    return found


def size_of(d: pathlib.Path) -> int:
    total = 0
    for p in d.rglob('*'):
        try:
            if p.is_file():
                total += p.stat().st_size
        except OSError:
            pass
    return total


def gb(n: int) -> str:
    return f'{n / 1024 ** 3:.2f} GB'


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true', help='적지 말고 **지운다**')
    a = ap.parse_args()

    main_co = main_checkout()
    live = {(main_co / rel).resolve() for rel in LIVE}
    cmds = serving_paths()
    pinned = pinned_trees()
    freed = kept = 0
    for tree in worktrees():
        for d in dirs_of(tree):
            n = size_of(d)
            why = keep_reason(d, tree, live, cmds, pinned)
            if why:
                kept += n
                print(f'  ·  {gb(n):>9}  {d}  — 건너뛴다: {why}')
                continue
            freed += n
            if a.apply:
                shutil.rmtree(d, ignore_errors=True)
                print(f'  지웠다 {gb(n):>9}  {d}')
            else:
                print(f'  지울 것 {gb(n):>9}  {d}')
    print()
    print(f'{"지웠다" if a.apply else "지울 수 있다"} {gb(freed)} · 건너뛴 것 {gb(kept)}')
    if not a.apply and freed:
        print('지우려면 `--apply`.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
