# -*- coding: utf-8 -*-
"""**`@guard` 를 달았으면 `require()` 를 불러야 한다** — 꾸밈만 하고 안 세는 일을 막는다.

    uv run tools/check_scope_wiring.py

★★★ 왜 있나 [OWNER 2026-11-05 ②]. 2026-11-05 에 내가 `@guard` 를 셋에 달고 그중
  **둘에 `require()` 를 안 불렀다**. 그래서 `series` 를 통째로 비웠을 때:

      check_registry_invariants.py   rc **0**   ← 게이트 안
      check_registry_parity.py       rc **0**   ← 게이트 안
      check_registry_coverage.py     rc 2

  레지스트리를 지키라고 둔 두 검사가 **레지스트리가 비면 아무 말도 안 했다.**
  꾸밈은 「이 검사는 빈 범위를 안다」고 **보이게** 하고, 그 보임이 틀렸다는 것이
  더 나쁘다 — 다음 사람은 꾸밈을 보고 「이미 됐다」고 믿는다.

  [OWNER] 「사람이 또 빠뜨릴 종류다. 메타 검사를 둬라.」

무엇을 세나 — 두 가지:
  ① `@guard` 가 달린 함수가 **제 몸 안에서** `require(` 를 부르나. (부르는 다른 함수에
    숨겨 두는 것도 통과시킨다 — 같은 파일 안이면 센다.)
  ② `require(` 를 부르는데 **`@guard` 가 없는** 파일이 있나. 그러면 `EmptyScope` 가
    아무도 안 받아서 **추적만 찍고 rc 1 로 죽는다** — rc 2 와 구별이 안 된다.

⚠ 이 검사 자체가 **훑는 자**다. 그러니 제 범위가 0 이면 rc 2 다(제 규칙을 제가 지킨다).
"""

from __future__ import annotations

import ast
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS = ROOT / 'tools'
MEASURE = ROOT / 'apps' / 'web' / 'measure'

sys.path.insert(0, str(TOOLS))
from scope import guard, require  # noqa: E402


def _calls_require(fn: ast.FunctionDef, module: ast.Module) -> bool:
    """그 함수가 — 또는 그 함수가 부르는 **같은 파일의** 함수가 — `require` 를 부르나."""
    local = {n.name: n for n in ast.walk(module) if isinstance(n, ast.FunctionDef)}
    seen: set[str] = set()

    def walk(f: ast.FunctionDef) -> bool:
        if f.name in seen:
            return False
        seen.add(f.name)
        for node in ast.walk(f):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                if node.func.id == 'require':
                    return True
                nxt = local.get(node.func.id)
                if nxt is not None and walk(nxt):
                    return True
        return False

    return walk(fn)


def main() -> int:
    files = sorted([*TOOLS.glob('*.py'), *MEASURE.glob('*.py')])
    #   제 규칙을 제가 지킨다 — 훑을 파일이 0 이면 판정이 아니다.
    require(len(files), '훑을 파이썬 검사 파일')

    decorated_no_require: list[str] = []
    require_no_guard: list[str] = []
    ok = 0
    for p in files:
        if p.name in {'scope.py', 'check_scope_wiring.py'}:
            continue
        try:
            mod = ast.parse(p.read_text(encoding='utf-8'))
        except SyntaxError as e:
            print(f'  ⛔ 못 읽음 {p.name}: {e}')
            return 2
        rel = str(p.relative_to(ROOT)).replace('\\', '/')
        guarded = [
            n for n in ast.walk(mod)
            if isinstance(n, ast.FunctionDef)
            and any(isinstance(d, ast.Name) and d.id == 'guard' for d in n.decorator_list)
        ]
        has_req = any(
            isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == 'require'
            for n in ast.walk(mod)
        )
        for fn in guarded:
            if _calls_require(fn, mod):
                ok += 1
            else:
                decorated_no_require.append(f'{rel}::{fn.name}')
        if has_req and not guarded:
            require_no_guard.append(rel)

    print('=' * 70)
    print(f'`@guard` 달고 `require()` 도 부르는 함수 {ok}개')
    bad = False
    for x in decorated_no_require:
        print(f'  ⛔ {x} — `@guard` 만 달고 **`require()` 를 안 부른다**(빈 범위에 rc 0)')
        bad = True
    for x in require_no_guard:
        print(f'  ⛔ {x} — `require()` 를 부르는데 **`@guard` 가 없다**(EmptyScope 가 rc 1 로 샌다)')
        bad = True
    if bad:
        print('\n꾸밈만 하고 안 세면 **「이 검사는 빈 범위를 안다」가 거짓말**이 된다.')
        return 1
    #   ★ 「0 을 통과로 읽지 않는다」 — 꾸민 함수가 하나도 없으면 이 검사가 헛돈 것이다.
    require(ok, '`@guard` 가 달린 함수', '아무도 안 꾸몄나, 아니면 이 검사가 꾸밈을 못 보나')
    print('초록 — 꾸민 자리는 전부 센다')
    return 0


if __name__ == '__main__':
    sys.exit(guard(main)())
