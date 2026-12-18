# -*- coding: utf-8 -*-
"""Stop — **내 변경이 낼 수 있는 빨강에만** 걸린다(rc 2).

RAVEN 인계: 예외 없는 규칙만 훅으로 문다. 「고쳐 놓고 빨간 채로 세션을 닫는다」가 그
부류다 — 이 리포가 `pnpm verify` 로 그 일을 겪었다(`ea101d4` 부터 빨갰고 아무도 안
돌렸다 ⇒ 커밋 여럿이 게이트를 안 지나고 쌓였다).

★★★ **왜 다시 지었나 (2026-12-09).** 앞 판은 `apps/web` 단위시험 **전부**를 물었다. 그런데
  그중 스물몇 개는 **오늘 덤프를 읽는다** ⇒ 예약 덤프가 세션 중에 돌면(08:45·16:10·22:45)
  **내가 한 줄도 안 고쳤는데** 훅이 막는다. 실측 2026-12-09 09:01: 덤프가 반만 굴러
  `lib/briefRows.test.ts`(시장 세 줄의 기준일이 둘)와 `guards/sleeve-blend.test.ts`
  (10Y 이력 끝 0.1018 ↔ 오늘 칸 0.1019)가 빨개졌고, 세션이 **열두 번** 같은 자리에서 막혔다.
  빠져나갈 길이 「검사를 약하게 한다」뿐이면 그 훅은 **잘못 설계된 것**이다.

★★★ **아무것도 안 약해진다 — 자리를 옮길 뿐이다** [OWNER 2026-12-09].
  · 여기서 묻는 것: `tsc --noEmit` + **덤프를 안 읽는** 단위시험.
  · 덤프를 읽는 시험: `pnpm raven:check` 가 그대로 전부 돌린다. 그쪽에는 `data`·
    `freshness` 단계와 `KNOWN.json`(되돌이만 막는 규칙)이 **이미** 있어서 자료발 빨강을
    제대로 다룬다. 훅에는 그 장치가 없다 — 그래서 여기서 물면 안 되는 것이다.
  ⇒ **모든 시험은 여전히 어딘가에서 돈다.** 줄어든 것은 「끝내지 못하게 막는 범위」뿐이다.

덤프를 읽는 시험을 **어떻게 아나** — 목록을 손으로 안 적는다(손 목록은 반드시 낡는다).
  시험 파일에서 출발해 **제 앱 안의 import 를 따라가며**(별칭 `@/…` 포함) 모듈 글을 보고,
  주석을 걷어낸 뒤 `public/data` 꼴이 나오면 그 시험을 「자료 의존」으로 센다.
  ⚠ **주석을 걷는 까닭**: `lib/calendar.ts` 는 주석에서 `public/data` 를 열 번 넘게 말한다.
    안 걷으면 그 모듈을 쓰는 시험이 전부 빠져나가 훅이 텅 빈다(이 리포의 `stripComments` 규약).
  ⚠ **전이로 따라가는 까닭**: `lib/briefRows.test.ts` 는 제 글에 `public/data` 가 **없다** —
    `lib/briefRows.ts` 가 읽는다. 한 겹만 보면 바로 그 시험을 놓친다.

**안 바뀌었으면 아예 안 돈다.** 마지막으로 초록이던 때의 **원천 지문**과 같으면 바로 rc 0 다.
  지문에서 `public/data` 는 **일부러 뺐다** — 덤프만 구른 것은 「내 변경」이 아니다.

★ 브라우저·DB·망은 **안 탄다** — 그것은 `pnpm raven:check` 의 일이다(서버를 요구하므로
  매번 끝낼 때 돌릴 수 없다).
⚠ 빠져나오려면 고치는 것뿐이다. `RAVEN_STOP_HOOK=0` 은 **없다** — 있으면 그것이 기본이 된다.
"""
from __future__ import annotations

import hashlib
import os
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(os.environ.get('CLAUDE_PROJECT_DIR') or pathlib.Path(__file__).resolve().parents[2])
PNPM = 'pnpm.CMD' if os.name == 'nt' else 'pnpm'
WEB = ROOT / 'apps' / 'web'
ASTRYX = ROOT / 'apps' / 'web-astryx'
STATE = ROOT / 'diag' / 'manifest' / 'stop_green.txt'

#   지문에서 빼는 자리 — 산출물과 남의 것. **`public/data` 가 핵심이다**(덤프).
SKIP_DIRS = ('node_modules', '.next', '.next-prod', 'public/data', 'dist', '__pycache__')
SRC_EXT = ('.ts', '.tsx', '.json')

#   주석을 걷는다 — 이 리포의 가드들이 쓰는 그 손(`stripComments`).
_BLOCK = re.compile(r'/\*.*?\*/', re.S)
_LINE = re.compile(r'(?<!:)//[^\n]*')
#   덤프를 읽는 모양. 글자 경로와 `path.join(..., 'public', 'data', ...)` 둘 다 본다.
_DUMP = re.compile(r"public/data|['\"]public['\"]\s*,\s*['\"]data['\"]")
#   ⚠ **경로를 말하는 것과 읽는 것은 다르다.** `lib/ia.ts`·`lib/flow.ts` 는 화면에 적을
#     «출처 이름»으로 덤프 경로를 들고 있을 뿐이고 파일을 안 연다. 그것까지 자료 의존으로
#     세면 `prim`·`panel-head` 같은 순수 부품 시험이 줄줄이 빠져나가 훅이 텅 빈다
#     (실측 2026-12-09: 그 바람에 127개 중 54개가 빠졌다 — 과잉이다).
#   ⇒ **경로 + 읽는 손**이 한 모듈에 같이 있을 때만 센다.
_READ = re.compile(r"readFileSync|readJson|existsSync|readFile|fs\.read")
_IMPORT = re.compile(r"""(?:from|import)\s*\(?\s*['"]([^'"]+)['"]""")


def _rel(p: pathlib.Path) -> str:
    return p.relative_to(ROOT).as_posix()


def _skip(p: pathlib.Path) -> bool:
    r = _rel(p)
    return any(s in r for s in SKIP_DIRS)


def source_fingerprint() -> str:
    """타입·단위시험이 **실제로 보는 글**의 sha256. 덤프는 안 센다."""
    h = hashlib.sha256()
    for base in (ASTRYX, WEB):
        if not base.is_dir():
            continue
        for p in sorted(base.rglob('*')):
            if not p.is_file() or p.suffix not in SRC_EXT or _skip(p):
                continue
            h.update(_rel(p).encode('utf-8'))
            try:
                h.update(p.read_bytes())
            except OSError:
                h.update(b'?')
    return h.hexdigest()


def _strip(text: str) -> str:
    return _LINE.sub('', _BLOCK.sub('', text))


def _resolve(spec: str, src: pathlib.Path) -> pathlib.Path | None:
    """`import` 한 자리를 파일로 푼다 — 상대 경로와 이 리포의 별칭 셋."""
    if spec.startswith('.'):
        base = (src.parent / spec).resolve()
    elif spec.startswith('@/src/ui'):
        base = ASTRYX / 'src' / 'ui' / spec[len('@/src/ui/'):]
    elif spec.startswith('@/src/lib'):
        base = ASTRYX / 'src' / 'lib' / spec[len('@/src/lib/'):]
    elif spec.startswith('@/'):
        base = WEB / spec[2:]
    else:
        return None  # 바깥 꾸러미 — 덤프를 안 읽는다
    for cand in (base, base.with_suffix('.ts'), base.with_suffix('.tsx'),
                 base / 'index.ts', base / 'index.tsx'):
        if cand.is_file():
            return cand
    return None


def reads_dump(test: pathlib.Path, _seen: set[pathlib.Path] | None = None) -> bool:
    """그 시험이 **오늘 덤프**에 기대나 — 제 글과 끌어온 글을 전이로 본다."""
    seen = _seen if _seen is not None else set()
    if test in seen or not test.is_file():
        return False
    seen.add(test)
    try:
        raw = test.read_text(encoding='utf-8', errors='replace')
    except OSError:
        return False
    body = _strip(raw)
    if _DUMP.search(body) and _READ.search(body):
        return True
    return any(
        reads_dump(nxt, seen)
        for spec in _IMPORT.findall(body)
        if (nxt := _resolve(spec, test)) is not None
    )


def dump_tests() -> list[str]:
    """`apps/web` 기준 상대 경로로 — vitest 의 `--exclude` 가 그 꼴을 받는다."""
    out = []
    for p in sorted(WEB.rglob('*.test.ts')):
        if _skip(p):
            continue
        if reads_dump(p):
            out.append(p.relative_to(WEB).as_posix())
    return out


def main() -> int:
    fp = source_fingerprint()
    if STATE.is_file() and STATE.read_text(encoding='utf-8').strip() == fp:
        return 0  # 원천이 한 글자도 안 바뀌었다 — 덤프가 굴렀어도 내 일이 아니다

    skipped = dump_tests()
    unit = [PNPM, '--filter', '@argus/web', 'test', '--run']
    for s in skipped:
        unit += ['--exclude', s]

    bad: list[str] = []
    for name, cmd in (('typecheck', [PNPM, '--filter', '@raven/web-astryx', 'typecheck']),
                      ('unit tests (자료 의존 제외)', unit)):
        r = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True,
                           encoding='utf-8', errors='replace', shell=False)
        if r.returncode != 0:
            tail = '\n'.join((r.stdout or '').splitlines()[-25:])
            bad.append(f'### {name} rc={r.returncode}\n{tail}')

    if not bad:
        STATE.parent.mkdir(parents=True, exist_ok=True)
        STATE.write_text(fp, encoding='utf-8')
        return 0

    print('Stop 훅: 빨간 채로 끝낼 수 없다 — 아래를 고친다.\n'
          f'(자료 의존 시험 {len(skipped)}개는 여기서 안 문다 — `pnpm raven:check` 가 돌린다)\n\n'
          + '\n\n'.join(bad), file=sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main())
