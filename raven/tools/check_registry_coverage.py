# -*- coding: utf-8 -*-
"""화면이 **부르는 계열 id 가 레지스트리에 다 있나** — 35화면 전수.

    uv run tools/check_registry_coverage.py

★★★ 왜 있나 [OWNER 2026-11-05 ②]. 2026-11-05 에 커브 수직 조각을 꿰다가 **국고
  20·30·50년이 레지스트리에 없는 것**을 찾았다. 찾은 방법이 문제였다 — **눈으로,
  화면 하나에서** 찾았다. 62계열 목록만 보면 다 있는 것처럼 보였고, 나머지 34화면에
  같은 구멍이 몇 개 더 있는지는 **아무도 모르는 상태**였다.
  ⇒ 고침이 아니라 **검사**여야 한다. 한 번 눈으로 찾은 것은 다음에 또 눈이 필요하다.

★ 없는 id 를 부르면 `lib/registry.ts::entry` 가 **던진다** — 그러니 「언젠가 터진다」가
  맞다. 그런데 터지는 때가 **그 코드 경로가 처음 도는 때**다: 탭을 안 열면, 자료가 비면,
  조건이 안 맞으면 **몇 달 조용하다**. 이 리포가 되풀이한 「rc 0 · 200 OK · 빈 자료로
  완벽하게 조용한 고장」이 정확히 그 모양이다. ⇒ **글자로 먼저 센다.**

무엇을 「부른다」로 보나 — 두 모양만. **넓게 잡지 않는다**(넓게 잡으면 CSS 클래스·
파일 이름이 걸리고, 거짓 양성이 몇 건만 나도 다음 사람이 이 검사를 끈다):
  ① `resolve('id', …)` · `entry('id')` · `kindOf('id')` · `decimalsOf('id')` …
    — 레지스트리/자료 입구에 **곧장 넘긴 글자**.
  ② 이름이 `…_TO_ID` · `…ToId` · `…IDS` · `…SERIES` 인 묶음(객체·배열) 안의 **값 글자**.
    커브의 `TENOR_TO_ID` 가 그 모양이고, 테너 글자를 id 로 **지어내지 않으려고** 적어 둔
    표라서 그 자리가 곧 「부르는 목록」이다.
그리고 **레지스트리를 읽는 파일만** 본다(`@/lib/registry` 나 `@/lib/data` 를 import).
화면이 이사해 오는 만큼 검사 범위가 **저절로** 늘어난다.

⚠ **거꾸로는 안 센다.** 레지스트리에 있는데 아무 화면도 안 부르는 id 는 결함이 아니다 —
  브리프가 쓰고 있고(별 트리), 다음 화면이 쓸 것이기도 하다.
"""

from __future__ import annotations

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'apps' / 'web'
REG = WEB / 'lib' / 'registry.json'

#   「훑을 것이 0 이면 rc 2」 — 말과 rc 를 한 곳에서 짓는다(`tools/scope.py`).
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from scope import guard, require  # noqa: E402

#   레지스트리/자료 입구 — 글자를 **곧장** 받는 것들.
ENTRY_FNS = ('resolve', 'entry', 'kindOf', 'decimalsOf', 'changeDecimalsOf', 'coarsestPrecisionOf', 'has')
CALL = re.compile(r'\b(' + '|'.join(ENTRY_FNS) + r")\(\s*'([^']+)'")
#   `const X_TO_ID: … = { 'a': 'ktb-1y', … }` / `const SERIES = ['ktb-1y', …]`
BUNDLE = re.compile(
    r'\b(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*(?:_TO_ID|ToId|_IDS|IDS|_SERIES|SERIES))\b[^=]*=\s*([\[{])',
    re.M,
)
STR = re.compile(r"'([^'\n]+)'")
#   계열 id 의 생김새 — 소문자로 시작하고 하이픈이 적어도 하나(`ktb-10y` · `sp-3s10s`).
LOOKS_LIKE_ID = re.compile(r'^[a-z][a-z0-9.]*(?:-[a-z0-9.]+)+$')
READS_REGISTRY = re.compile(r"from\s+'@/lib/(?:registry|data)'")


def _balanced(text: str, start: int, open_ch: str) -> str:
    """`{`/`[` 가 열린 자리에서 **짝이 맞는 데까지**. 중첩 표를 잘라 먹지 않는다."""
    close = '}' if open_ch == '{' else ']'
    depth = 0
    for i in range(start, len(text)):
        c = text[i]
        if c == open_ch:
            depth += 1
        elif c == close:
            depth -= 1
            if depth == 0:
                return text[start : i + 1]
    return text[start:]


def requested() -> dict[str, set[str]]:
    """화면·부품이 부르는 id → 그것을 부르는 파일들."""
    out: dict[str, set[str]] = {}
    for base in ('app', 'components'):
        for p in sorted((WEB / base).rglob('*')):
            if not p.is_file() or p.suffix not in {'.ts', '.tsx'}:
                continue
            rel = str(p.relative_to(WEB)).replace('\\', '/')
            if rel.endswith('.test.ts') or rel.endswith('.test.tsx'):
                continue
            code = p.read_text(encoding='utf-8')
            if not READS_REGISTRY.search(code):
                continue
            ids: set[str] = set()
            for m in CALL.finditer(code):
                ids.add(m.group(2))
            for m in BUNDLE.finditer(code):
                body = _balanced(code, m.end(2) - 1, m.group(2))
                for s in STR.findall(body):
                    if LOOKS_LIKE_ID.match(s):
                        ids.add(s)
            for i in ids:
                #   입구에 **변수**를 넘긴 자리는 글자가 아니므로 여기 안 잡힌다 —
                #   그래서 표(`…_TO_ID`)를 적게 하는 규약이 이 검사의 범위를 정한다.
                if LOOKS_LIKE_ID.match(i):
                    out.setdefault(i, set()).add(rel)
    return out


@guard
def main() -> int:
    known = set(json.loads(REG.read_text(encoding='utf-8'))['series'])
    asked = requested()
    missing = {i: sorted(w) for i, w in sorted(asked.items()) if i not in known}

    print('=' * 70)
    print(f'레지스트리 계열 {len(known)} · 화면이 부르는 id {len(asked)}')
    #   ★ **0 을 통과로 읽지 않는다** — 말과 rc 를 `tools/scope.py` 한 곳에서 짓는다.
    require(len(asked), '화면이 부르는 계열 id',
            '화면이 레지스트리를 읽기 시작했는데 이 검사가 그 모양을 모르는 것일 수 있다')
    require(len(known), '레지스트리의 계열')
    for i, where in missing.items():
        print(f'  ⛔ {i:16s} ← {" · ".join(where)}')
    if missing:
        print(f'\n{len(missing)}개가 **레지스트리에 없다** — 화면이 부르기 전에 등록하라.')
        print('  (`lib/registry.json` 의 `series`. 갈래·레이블·원천을 같이 적는다.)')
        return 1
    print(f'초록 — 부르는 {len(asked)}개가 모두 레지스트리에 있다')
    return 0


if __name__ == '__main__':
    sys.exit(main())
