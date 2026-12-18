# -*- coding: utf-8 -*-
"""작업 트리에 **CRLF 가 섞인 글자 파일**이 있나 — 줄끝 결함 부류를 잡는 자.

    uv run tools/check_eol.py
    uv run tools/check_eol.py --fix     # LF 로 되돌린다(바이트로)

★★★ **`.gitattributes` 로는 안 잡힌다.** 그 파일은 **커밋할 때** 눕혀 주므로 git 쪽 이력은
  무사하다. 그런데 **작업 트리의 바이트**는 그대로 CRLF 로 남고, **파일을 글자로 찾는 자**가
  거기서 깨진다:
    · `guards/plant.py` 의 앵커 — 여러 줄 앵커가 **조용히 SKIP** 된다(「심을 자리를 못 찾음」).
      「안 걸린다」보다 나쁜 「심지도 못했다」이고, 요약 줄에서 둘이 똑같이 보인다.
    · 가드의 정규식 — `^[ \\t]*--row-body` 같은 줄머리 규칙이 `\\r` 때문에 어긋난다.

  두 번 났다(둘 다 조용했다):
    · 2026-11-04 `plant.py` 가 `read_text`/`write_text` 로 숙주를 되돌려 **아홉 파일**을
      LF → CRLF 로 바꿨다. 되돌리기 점검도 `read_text` 였으므로 **번역한 뒤 비교해서 통과**했다.
    · 2026-11-05 레지스트리 JSON 생성기가 `write_text` 로 **CRLF JSON** 을 썼다 ⇒ 플랜트 SKIP.

⇒ **원인은 `write_text`/`read_text` 다**(파이썬이 `newline=None` 에서 줄끝을 번역한다).
  고침은 둘: ① 쓰는 쪽은 `newline='\\n'` 이나 `write_bytes` ② **이 자가 뒤에서 센다.**

★★★ **판정은 «커밋된 내용»으로 한다 — 작업 트리 바이트가 아니다** [5.4 S5a · 실측 2026-11-30].
  본 체크아웃에서 이 자가 **빨강 둘**을 내고 있었다(`apps/web/lib/ia.ts` 760줄 ·
  `apps/web/components/charts/series.ts` 144줄). 둘 다 `git ls-files --eol` 로 보면
  **`i/lf w/crlf`** 다 — **리포가 든 내용은 LF 이고 CRLF 는 체크아웃이 만든 것**이다
  (그래서 `git diff` 가 비고 `git status` 는 ` M` 조차 아니다).
  ⇒ 그 둘은 **이 자가 잡으려는 결함이 아니다.** 결함은 「쓰는 자가 CRLF 를 **커밋에**
    넣었다」이고, 그 상태는 `i/crlf` 또는 `i/mixed` 로 보인다.
  ⚠ 5.3 이 그 빨강을 `--fix` 로 지우려다 **더티 경로를 61 → 63 으로 늘렸다**(바이트를
    바꾸면 `git status` 가 ` M` 을 내고, 남의 세션 작업 트리를 건드린다) ⇒ 손으로
    바이트를 되돌려야 했다. **고칠 자리가 애초에 그 파일이 아니었다.**

★★★ **그러면 「작업 트리의 CRLF 가 앵커를 SKIP 시킨다」는 누가 보나 — `plant.py` 가 본다.**
  그 자의 머리에 **「앵커 부재는 SKIP 이 아니라 실패다(rc 4)」**가 못으로 박혀 있고,
  이 병의 네 번째 사고(2026-11-09 `macro_econ.json` CRLF)를 겪은 뒤로 앵커를 **숙주의
  줄끝에 맞춰** 찾는다. ⇒ 경보를 옮기는 것이 아니라, **원래 임자에게 돌려주는 것**이다.
  이 자가 남는 몫은 **「커밋에 CRLF 가 들어갔나」** 하나다.

⚠ `.ps1`·`.bat`·`.cmd` 는 **CRLF 가 맞다**(`.gitattributes` 가 그렇게 둔다 — PowerShell 5.1 이
  BOM 없는 `.ps1` 을 CP949 로 읽어 깨진 한글 주석이 개행을 삼킨다). 건너뛴다.

★★ **범위를 좁혔다 — 까닭이 있다.** 작업 트리에는 CRLF 글자 파일이 **161개** 있고 거의 다
  **체크아웃 때부터**다(git 은 `.gitattributes` 로 눕혀서 보므로 `git status` 가 깨끗하다).
  그 161개를 다 실패로 두면 이 자는 **첫날부터 빨갛고**, 빨간 자는 다음 사람이 끈다 —
  이 리포가 되풀이하는 병이다.
  ⇒ **실패로 세는 것은 「기계가 글자로 읽는 파일」뿐이다**: `guards/plant.py` 의 숙주와
    `lib/*.json`. 거기서만 CRLF 가 **조용한 오답**을 만든다(앵커 SKIP · 정규식 어긋남).
    나머지는 **수만 적는다** — 고치라고 하지 않는다(증상이지 결함이 아니다).
"""

from __future__ import annotations

import argparse
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」
import devserver  # noqa: E402  — 트리를 다시 쓰는 자는 마지막에 :3177 을 본다

ROOT = pathlib.Path(__file__).resolve().parent.parent
TAB = chr(9)
#   색인이 **CRLF 를 들고 있다**는 꼴. `none` 은 이진이라 묻지 않는다.
BAD_INDEX = ('crlf', 'mixed')

#   `.gitattributes` 가 LF 로 못박는 글자 파일들.
LF_EXT = {'.json', '.ts', '.tsx', '.js', '.mjs', '.py', '.md', '.css', '.yaml', '.yml', '.html'}
#   CRLF 가 맞는 것 — 건너뛴다.
CRLF_EXT = {'.ps1', '.bat', '.cmd'}
SKIP_DIR = {'node_modules', '.next', '.next-prod', '.git', '__pycache__', '.turbo', 'out', 'diag'}


def plant_hosts() -> set[str]:
    """`guards/plant.py` 가 숙주로 쓰는 파일 목록 — **그 파일에서 읽는다**(손으로 안 적는다)."""
    p = ROOT / 'apps' / 'web' / 'guards' / 'plant.py'
    if not p.exists():
        return set()
    src = p.read_text(encoding='utf-8')
    #   펄은 `(이름, 상대경로, 찾을, 바꿀, 기대)` 다섯 줄이고 둘째가 경로다.
    return {m.group(1) for m in re.finditer(r"^\s*'([\w./()\[\]\- ]+\.(?:tsx?|css|py|json))',\s*$", src, re.M)}


def index_eol() -> dict[pathlib.Path, tuple[str, str]]:
    """`{경로: (색인 줄끝, 작업트리 줄끝)}` — `git ls-files --eol` 한 번으로.

    꼴: ``i/lf    w/crlf  attr/text=auto eol=lf <TAB>path``.
    ★ `i/` 가 **리포가 든 내용**이고 `w/` 가 체크아웃된 바이트다. 이 자가 묻는 것은
      앞쪽이다(머리말 ★★★).
    ⚠ git 이 없거나 리포가 아니면 **빈손이 아니라 터진다** — 조용히 작업 트리로
      떨어지면 고친 판정이 **아무 말 없이 되돌아간다.**
    """
    r = subprocess.run(['git', 'ls-files', '--eol'], cwd=str(ROOT),
                       capture_output=True, text=True, encoding='utf-8',
                       errors='replace')
    if r.returncode != 0:
        raise SystemExit(f'`git ls-files --eol` 이 실패했다(rc {r.returncode}) — '
                         f'커밋된 줄끝을 못 읽으면 판정할 것이 없다: '
                         f'{(r.stderr or "").strip()[:200]}')
    out: dict[pathlib.Path, tuple[str, str]] = {}
    for line in (r.stdout or '').splitlines():
        if TAB not in line:
            continue
        head, rel = line.split(TAB, 1)
        fields = head.split()
        i = next((f[2:] for f in fields if f.startswith('i/')), '?')
        w = next((f[2:] for f in fields if f.startswith('w/')), '?')
        out[(ROOT / rel.strip()).resolve()] = (i, w)
    return out


def walk() -> list[pathlib.Path]:
    out: list[pathlib.Path] = []
    for p in ROOT.rglob('*'):
        if not p.is_file():
            continue
        if any(part in SKIP_DIR for part in p.parts):
            continue
        if p.suffix.lower() in LF_EXT:
            out.append(p)
    return out


@guard
def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--fix', action='store_true', help='실패로 센 것만 LF 로 눕힌다')
    ap.add_argument('--all', action='store_true', help='수만 적던 것까지 다 적는다')
    a = ap.parse_args(argv)

    #   ★★★ **트리를 다시 쓰는 자는 dev 서버를 마지막에 assert 한다**
    #     [OWNER 2026-11-05 ②]. 2026-11-05 에 `--all --fix` 가 159파일을 다시 쓰고
    #     그 대량 재컴파일에 `:3177` 이 **꺼졌다** — 아무것도 그 사실을 말하지 않았고,
    #     뒤이은 `tsc` 가 깨진 생성 타입을 보고해 엉뚱한 자리를 의심하게 만들었다.
    #     ⚠ 쓰기 **전에** 한 번 보고 **뒤에** 또 본다 — 앞이 꺼져 있었으면 내 탓이 아니다.
    watch = devserver.Watch() if a.fix else None

    hosts = plant_hosts()
    WEB = ROOT / 'apps' / 'web'
    gate: set[pathlib.Path] = {WEB / h for h in hosts}
    gate |= set((WEB / 'lib').glob('*.json'))

    files = walk()
    #   훑을 파일이 0 이면 **통과가 아니다** — 경로가 틀렸거나 걸러내기가 과한 것이다.
    require(len(files), '줄끝을 셀 파일', '`SKIP_DIR`·`LF_EXT` 나 `ROOT` 가 틀렸나')
    #   ★★★ 판정은 **색인**으로 — 머리말의 그 까닭. 작업 트리는 **설명으로만** 적는다.
    eol = index_eol()
    hard: list[tuple[pathlib.Path, int]] = []
    softs: list[pathlib.Path] = []
    checkout_crlf: list[pathlib.Path] = []
    for p in files:
        n = p.read_bytes().count(b'\r\n')
        if not n:
            continue
        i_eol = eol.get(p.resolve(), ('?', '?'))[0]
        if p in gate and i_eol in BAD_INDEX:
            #   **커밋에 CRLF 가 들어갔다** — 이 자가 잡으려는 그 결함이다.
            hard.append((p, n))
        elif p in gate:
            #   색인은 LF 다 ⇒ CRLF 는 **체크아웃이 만든 것**이다. 실패가 아니다.
            #   그 바이트가 앵커를 SKIP 시키는 것은 `plant.py` 가 rc 4 로 말한다.
            checkout_crlf.append(p)
        else:
            softs.append(p)
            if a.all and not a.fix:
                print(f'  · {p.relative_to(ROOT)}  CRLF {n}줄 (수만 적는다)')
    soft = len(softs)

    #   `--all --fix` 는 **트리 전체**를 눕힌다. `.gitattributes` 가 `* text=auto eol=lf` 로
    #   선언해 둔 것과 트리를 맞추는 일회성 작업이다 — git 은 눕혀서 보므로 `git diff` 가
    #   비고, 바이트로 읽는 자만 영향을 받는다(그게 이 결함 부류의 전부다).
    if a.all and a.fix and softs:
        for p in softs:
            p.write_bytes(p.read_bytes().replace(b'\r\n', b'\n'))
        print(f'  · 그 밖의 {len(softs)}개도 LF 로 눕혔다(`--all --fix`)')
        soft = 0

    print(f'글자 파일 {len(files)}개 봄 · 기계가 읽는 파일 {len(gate)}개 '
          f'· 판정은 **색인**(`git ls-files --eol` 의 `i/`)으로')
    if checkout_crlf:
        #   ★ 수만 적지 않고 **이름을 적는다** — 이 줄이 5.3 이 손으로 쫓은 바로 그
        #     파일들이고, 다음 사람이 또 `--fix` 를 때리지 않게 하려면 보여야 한다.
        print(f'  ◐ 기계가 읽는 파일 가운데 **색인은 LF 인데 작업 트리가 CRLF** 인 것 '
              f'{len(checkout_crlf)}개 — **실패가 아니다**(체크아웃이 만든 바이트):')
        for p in sorted(checkout_crlf):
            print(f'      {p.relative_to(ROOT)}')
        print('      ⚠ `--fix` 로 눕히지 마라 — 바이트를 바꾸면 `git status` 가 ` M` 을 '
              '내고 남의 세션 작업 트리가 더러워진다(5.3 에서 더티 61→63).')
        print('      ⚠ 그 바이트가 앵커를 SKIP 시키는 것은 '
              '`apps/web/guards/plant.py` 가 **rc 4** 로 말한다.')
    if soft:
        print(f'  · CRLF 섞인 그 밖의 파일 **{soft}개** — 체크아웃 때부터다. 고치라고 하지 않는다'
              + ('' if a.all else ' (`--all` 로 본다)'))

    if not hard:
        print('\n✓ **커밋된 내용에 CRLF 0** (기계가 글자로 읽는 파일)')
        return (watch.verdict(what='트리를 LF 로 다시 썼다') if watch else 0)

    for p, n in sorted(hard, key=lambda x: -x[1]):
        print(f'  ✗ {p.relative_to(ROOT)}  CRLF {n}줄  '
              f'← **색인이 {eol.get(p.resolve(), ("?", "?"))[0]}** 다(커밋에 들어갔다)')
    print(f'\n⛔ {len(hard)}파일. 쓰는 쪽을 고쳐라 — `write_text` 대신 `newline="\\n"` 이나 `write_bytes`.')
    if not a.fix:
        return 1
    for p, _ in hard:
        p.write_bytes(p.read_bytes().replace(b'\r\n', b'\n'))
    print(f'   {len(hard)}파일을 눕혔다. **쓰는 쪽도 고쳐라** — 안 고치면 다시 난다.')
    if watch:
        watch.verdict(what='트리를 LF 로 다시 썼다')
    return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
