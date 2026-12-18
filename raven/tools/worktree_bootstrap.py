# -*- coding: utf-8 -*-
"""워크트리를 **게이트가 뜻을 갖는 상태**로 세운다.

    python tools/worktree_bootstrap.py           # 세운다 (이미 섰으면 아무것도 안 한다)
    python tools/worktree_bootstrap.py --check    # 섰나만 본다 (rc 1 = 안 섰다)
    python tools/worktree_bootstrap.py --force    # 덤프를 다시 복사한다

★★★ **왜 생겼나 (2026-11-25).** 새 워크트리에서 `pnpm test` 가 **64개 실패**하고
  `pnpm verify` 가 빨강 둘을 냈는데, 전부 **「자료가 없어서」** 였다 —
  `apps/web/public/data/*.json`(33개)은 git 이 무시하므로 워크트리에 **안 따라온다.**
  그 실패는 「내 코드가 틀렸다」가 아니라 **「그 시험이 안 돌았다」**다. 둘을 가리지 못하면
  워크트리에서 게이트를 읽는 일 자체가 뜻이 없고, 이 데스크는 그걸 「울리지 않는 자」라 부른다.

★ **정션이 아니라 «복사»다.** `apps/web-astryx/tools/link_data.py` 는 같은 리포 안의 두 앱을
  한 파일로 묶는 자라 정션이 맞다. 그러나 **본 체크아웃 → 워크토리**는 복사여야 한다:
  정션이면 워크트리에서 돈 덤프·시험이 **살아 있는 화면의 덤프를 덮는다.** 예약 덤프와
  :3177 이 그 파일을 읽고 쓰므로(`CLAUDE.md` 의 그 절) 사고의 모양이 이미 두 번 났다.
  복사는 그 시각에 **얼어서** 게이트를 재현 가능하게 만든다 — 그게 기준선의 조건이다.

⚠ **덤프를 다시 만들지 않는다.** `dump_all.py` 를 워크트리에서 돌리면 DB 를 때리고
  예약 덤프와 경쟁한다. 이 자는 **있는 것을 가져오기만** 한다.

## 세우는 것 넷

    ① apps/web/public/data        본 체크아웃에서 **복사** (33파일 · git 무시)
    ② apps/web-astryx/public/data ①을 가리키는 **정션** (link_data.py 와 같은 자)
    ③ huginn-server/.env          본 체크아웃에서 복사 — 없으면 huginn 시험이 **수집조차 못 된다**
      apps/web-astryx/.env.local  같이 복사 — 없으면 **모든 화면이 307** 이고
                                  화면을 재는 자 넷이 로그인 화면을 잰다 [5.4 S4]
    ④ node_modules · huginn-server/.venv   없으면 **알려만 준다**(받는 일은 사람이 결정한다)
                                  ★ `.venv` 는 **만들지도 복사하지도 않는다** — 본
                                    체크아웃의 자를 부르는 명령을 찍는다(아래 그 자리)

## 스크롤 검사 둘은 **제 dev 서버가 필요하다 — 그리고 둘 다 제품을 잰다**

`check_scroll.py` 와 `check_home_scroll.py` 는 떠 있는 서버를 잰다. 기본값이 공용
`:3179` 인데 그건 **본 체크아웃**을 서빙하므로, 워크트리에서 그대로 돌리면 **제 코드가
없는 서버를 재서** 「통과」도 「실패」도 아닌 수가 나온다.
⇒ **포트는 경로에서 센다**(`tools/target.py`) — 빈 포트를 사람이 고르지 않는다. 띄우는 자는
`tools/devstart.py` 이고 재는 자들의 **기본값이 같은 수**라 환경변수를 적을 일이 없다.
⚠ 그래도 적고 싶으면 `RAVEN_SCROLL_BASE` 가 이긴다 — 그러면 **과녁 가드**가 그 주소가 이
  트리를 서빙하는지 대사하고, 아니면 rc 2 로 죽는다(`/api/gate-target`).

★★★ **과녁이 둘 다 `apps/web-astryx` 다** [OWNER 2026-11-25 · `ba32487`]. 앞 판의 이
  자리는 레거시 dev 서버(`@argus/web`)를 띄우고 `ARGUS_SCROLL_BASE` 로 가리키라 찍었는데,
  `check_scroll.py` 의 과녁이 제품으로 돌아간 뒤로 그 명령은 **제품 주소를 레거시 서버에
  물어보게** 만든다 — 없는 주소라 404 가 작은 높이로 찍히고 **조용히 통과**한다. 이 리포가
  2026-11-09 에 한 번 밟은 「404 를 104px 로 적은」 바로 그 모양이다.
  ⇒ 띄울 dev 서버는 **하나**(web-astryx)이고 환경변수 둘이 **같은 주소**를 본다.
  ⚠ `check_scroll.py` 는 주소 **목록**만 레거시 `apps/web/lib/ia.ts` 에서 읽는다(파일이고
    서버가 아니다) — 그래서 레거시 dev 서버는 이제 **어느 게이트 검사도 안 쓴다.**
"""

from __future__ import annotations

import argparse
import pathlib
import shutil
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PROBE = 'curve_hist.json'          # 빈 폴더와 「덤프가 진짜 있다」를 가르는 자
DATA = ROOT / 'apps' / 'web' / 'public' / 'data'
ASTRYX_DATA = ROOT / 'apps' / 'web-astryx' / 'public' / 'data'
ENV = ROOT / 'huginn-server' / '.env'
#   ★★★ **로그인 비밀도 git 이 무시한다**(`.gitignore` 의 `*.local`). 없으면
#     워크트리의 dev 서버가 `AUTH_SECRET` 을 못 읽어 **모든 화면이 307** 이고,
#     `tools/gate_cookie.mjs` 가 쿠키를 못 찍는다 ⇒ 화면을 재는 자 넷이 **로그인
#     화면을 재거나**(앞 판의 「넘침 47」) `GateLoggedOut` 으로 터진다.
ENVLOCAL = ROOT / 'apps' / 'web-astryx' / '.env.local'


def main_checkout() -> pathlib.Path | None:
    """`git worktree list` 의 **첫 줄**이 본 체크아웃이다."""
    r = subprocess.run(['git', 'worktree', 'list', '--porcelain'],
                       cwd=str(ROOT), capture_output=True, text=True, encoding='utf-8')
    if r.returncode != 0:
        return None
    for line in (r.stdout or '').splitlines():
        if line.startswith('worktree '):
            p = pathlib.Path(line.split(' ', 1)[1].strip())
            return p if p.resolve() != ROOT.resolve() else None
    return None


def dumps_ok() -> bool:
    return (DATA / PROBE).exists()


def astryx_ok() -> bool:
    return (ASTRYX_DATA / PROBE).exists()


def copy_dumps(src_root: pathlib.Path, force: bool) -> int:
    src = src_root / 'apps' / 'web' / 'public' / 'data'
    if not (src / PROBE).exists():
        print(f'STOP 본 체크아웃에도 덤프가 없다: {src}')
        return 2
    if dumps_ok() and not force:
        print(f'OK 덤프 이미 있다 ({len(list(DATA.glob("*.json")))}개)')
        return 0
    DATA.mkdir(parents=True, exist_ok=True)
    n = 0
    for f in sorted(src.glob('*.json')):
        shutil.copy2(f, DATA / f.name)
        n += 1
    print(f'OK 덤프 {n}개 복사 — {src} → {DATA}')
    return 0 if dumps_ok() else 2


def link_astryx() -> int:
    """`link_data.py` 를 **부른다** — 같은 일을 두 번 구현하지 않는다."""
    if astryx_ok():
        print('OK astryx 정션 이미 섰다')
        return 0
    script = ROOT / 'apps' / 'web-astryx' / 'tools' / 'link_data.py'
    if not script.exists():
        print(f'SKIP {script} 가 없다')
        return 0
    r = subprocess.run([sys.executable, str(script)],
                       cwd=str(script.parent.parent), capture_output=True, text=True,
                       encoding='utf-8', errors='replace')
    print('   ' + (r.stdout or r.stderr or '').strip().splitlines()[-1][:110])
    return 0 if astryx_ok() else 1


def _copy_secret(dst: pathlib.Path, src: pathlib.Path, label: str, why: str) -> int:
    """자격 파일 하나를 가져온다. **값은 절대 찍지 않는다** — 있다/없다만."""
    if dst.exists():
        print(f'OK {label} 이미 있다')
        return 0
    if not src.exists():
        print(f'SKIP 본 체크아웃에 {label} 가 없다 — {why}')
        return 1
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    print(f'OK {label} 복사 (값은 안 찍는다)')
    return 0


def _env_keys(p: pathlib.Path) -> set[str]:
    """그 파일이 든 **열쇠 이름**들. 값은 읽지도 돌려주지도 않는다."""
    if not p.is_file():
        return set()
    out: set[str] = set()
    for ln in p.read_text(encoding='utf-8', errors='replace').splitlines():
        ln = ln.strip()
        if ln and not ln.startswith('#') and '=' in ln:
            out.add(ln.split('=', 1)[0].strip())
    return out


def check_env_keys(src_root: pathlib.Path, fix: bool = False) -> int:
    """`.env.local` 의 **열쇠 집합**이 본 체크아웃과 같은가.

    ★★★ **왜 생겼나 (실측 2026-11-30 밤).** 이 자는 그 파일의 **존재**만 봤고
      「OK apps/web-astryx/.env.local 이미 있다」라 적었다. 그런데 그 워크트리가 들고
      있던 것은 **두 칸짜리 옛 사본**(`AUTH_SECRET`·`RAVEN_LOGIN_PORT`)이고 본 체크아웃은
      넷(`RAVEN_AUTH_BYPASS`·`AUTH_SECRET`·`RAVEN_HUGINN_BASE`·**`RAVEN_OPEN_ACCESS`**)이다
      ⇒ `RAVEN_OPEN_ACCESS` 가 없어 **모든 화면이 307** 로 로그인 앱(`:3080`)으로 튕겼고,
      이 자는 **초록**이었다. 「파일이 있다」와 「그 파일이 맞다」는 다르고, 이 리포가
      되풀이해 앓는 그 병이다(「울리지 않는 자」).
    ⚠ **값은 안 본다** — 비밀이고, 비밀은 틀려도 이 자가 고칠 수 없다. 열쇠가 같은데
      값이 묵었으면 그것은 사람이 볼 일이고 `RUNBOOK` 의 몫이다.
    """
    src = src_root / 'apps' / 'web-astryx' / '.env.local'
    want, have = _env_keys(src), _env_keys(ENVLOCAL)
    if not want:
        print('SKIP 본 체크아웃에 .env.local 이 없다 — 열쇠를 견줄 것이 없다')
        return 1
    missing = sorted(want - have)
    if not missing:
        print(f'OK apps/web-astryx/.env.local 열쇠 {len(want)}개가 본 체크아웃과 같다')
        return 0
    print(f'STOP apps/web-astryx/.env.local 에 열쇠가 **모자란다**: {", ".join(missing)}')
    print('     그대로 띄우면 **모든 화면이 307** 이고 화면을 재는 자가 로그인 화면을 잰다.')
    if not fix:
        print('     `--force-env` 로 본 체크아웃의 것으로 **덮는다**.')
        return 1
    shutil.copy2(src, ENVLOCAL)
    print(f'OK 덮었다 — 열쇠 {len(_env_keys(ENVLOCAL))}개 (값은 안 찍는다)')
    return 0


def copy_env(src_root: pathlib.Path, force_env: bool = False) -> int:
    #   ★ 둘을 한 자로 묶었다 [5.4 S4] — 손으로 두 번 적으면 한쪽이 빠진다(실제로
    #     `.env.local` 이 빠져 있었고, 그래서 워크트리에서 화면을 잴 수 없었다).
    #   ★★★ 그리고 **열쇠 집합**을 본다 [S2b] — 존재만 보면 묵은 사본이 통과한다.
    return max(
        check_env_keys(src_root, force_env),
        _copy_secret(ENV, src_root / 'huginn-server' / '.env',
                     'huginn-server/.env',
                     'huginn 시험은 수집 단계에서 죽는다'),
        _copy_secret(ENVLOCAL,
                     src_root / 'apps' / 'web-astryx' / '.env.local',
                     'apps/web-astryx/.env.local',
                     '워크트리의 dev 서버가 모든 화면을 307 로 돌려보내고 '
                     '화면을 재는 자 넷이 과녁을 못 본다'))


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--force', action='store_true')
    #   ⛔ **`--astryx-port` 를 걷었다** [S2a · 2026-11-30]. 포트는 사람이 고르지
    #     않는다 — `tools/target.py::worktree_port()` 가 **워크트리 경로에서 센다**.
    #     손으로 고르는 길을 남겨 두면 이 자의 마지막 네 줄이 그 길을 **가르치고**,
    #     2026-11-30 에 세 번 난 「남의 트리를 쟀다」가 거기서 시작한다.
    #   ★ `.env.local` 의 열쇠가 모자라면 **본 체크아웃의 것으로 덮는다** [S2b].
    ap.add_argument('--force-env', action='store_true',
                    help='.env.local 의 열쇠가 모자라면 본 체크아웃의 것으로 덮는다')
    a = ap.parse_args(argv)

    if a.check:
        bad = []
        if not dumps_ok():
            bad.append(f'덤프 없음 ({DATA})')
        if not astryx_ok():
            bad.append(f'astryx 정션 없음 ({ASTRYX_DATA})')
        if not ENV.exists():
            bad.append('huginn-server/.env 없음')
        if not ENVLOCAL.exists():
            bad.append('apps/web-astryx/.env.local 없음 — 화면을 재는 자가 '
                       '로그인 화면을 잰다')
        else:
            #   ★★★ **있다고 맞는 것이 아니다** [S2b] — 두 칸짜리 옛 사본이
            #     2026-11-30 에 모든 화면을 307 로 만들고도 이 검사를 통과했다.
            mc = main_checkout()
            if mc is not None and check_env_keys(mc) != 0:
                bad.append('apps/web-astryx/.env.local 의 열쇠가 모자란다 — 위 STOP 줄')
        if not (ROOT / 'node_modules').exists():
            bad.append('node_modules 없음')
        for b in bad:
            print('STOP ' + b)
        print('OK 게이트가 뜻을 갖는 상태다' if not bad else
              '⇒ `python tools/worktree_bootstrap.py` 를 돌려라')
        return 1 if bad else 0

    main_co = main_checkout()
    if main_co is None:
        print('여기가 본 체크아웃이다 — 세울 것이 없다')
        return 0
    print(f'본 체크아웃: {main_co}')
    rc = max(copy_dumps(main_co, a.force), link_astryx(),
             copy_env(main_co, a.force_env))
    if not (ROOT / 'node_modules').exists():
        print('TODO node_modules 가 없다 — `pnpm install --prefer-offline`')
        rc = max(rc, 1)
    #   ★★★ **`.venv` 도 안 따라온다**(5.4 실측). `.env` 만 복사하면 huginn 시험이
    #     `ModuleNotFoundError: langgraph` 로 **여덟 모듈이 수집조차 안 된다** —
    #     ③ 이 막으려던 바로 그 꼴인데 가린 쪽이 자격이 아니라 **꾸러미**였다.
    #     ⚠ 복사도 새로 만들지도 **않는다**: venv 는 절대경로를 들고 있어 복사가
    #       조용히 반쪽으로 돌고, 새로 만들면 `pip install` 이 **망을 탄다**
    #       (이 리포의 게이트는 망을 안 탄다 — biome 을 `node_modules/.bin` 으로
    #       부르는 그 까닭). ⇒ **본 체크아웃의 자를 그대로 부른다.** `pytest.ini` 의
    #       `pythonpath = .` 가 있어 **이 워크트리의 `huginn` 이 import 된다**(실측).
    if not (ROOT / 'huginn-server' / '.venv' / 'Scripts' / 'python.exe').exists():
        print('TODO huginn-server/.venv 가 없다 — **만들지 말고** 본 체크아웃의 자를 부른다:')
        print(f'  cd huginn-server && "{main_co / "huginn-server" / ".venv" / "Scripts" / "python.exe"}" -m pytest -q')
        rc = max(rc, 1)

    #   ★★★ **여기가 새 워크트리가 가장 먼저 읽는 글이다** ⇒ 이 네 줄이 곧 규율이다.
    #     앞 판은 `--port 3279` 를 가르쳤는데 그 수는 **어느 트리의 것도 아니고**
    #     아무 환경변수에도 없다. 포트를 사람이 고르는 순간 남의 트리를 잴 길이
    #     열린다(실측 2026-11-30: 세 번 났다) ⇒ **고르는 자를 가리킨다.**
    sys.path.insert(0, str(HERE))
    import target  # noqa: PLC0415
    port = target.worktree_port(ROOT)
    print(f'\n이 워크트리의 **한 포트는 {port}** 다 (경로에서 센다 · tools/target.py):')
    print('  python tools/devstart.py          # 띄운다 — 포트·.next 크기를 찍는다')
    print('  python tools/target.py            # 과녁 대사 — 「맞다」가 나와야 잰다')
    print('  python tools/gate.py              # 환경변수 **없이** 돈다(기본값이 이 수다)')
    print('⚠ 공용 :3179 는 **본 체크아웃**이다 — 거기를 재면 통과도 실패도 아니다.')
    return rc


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
