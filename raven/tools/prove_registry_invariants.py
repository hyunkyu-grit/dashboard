# -*- coding: utf-8 -*-
"""불변식 자(`check_registry_invariants.py`)가 **울 수 있나** — JSON **값**을 깨서 센다.

    uv run tools/prove_registry_invariants.py

★★★ **플랜트 겨눔 규칙** [OWNER 2026-11-05 ④] — 이 파일이 그 규칙의 본보기다.

  | 자의 종류 | 플랜트가 깨야 하는 것 |
  |---|---|
  | **두 원천 대사**(패리티 · 덤프↔화면 · 웹↔브리프) | **한쪽만** 깬다. 양쪽을 같이 바꾸면 둘이 같이 틀려서 **원리상 조용하다** |
  | **값↔결정 대조**(이 자) | **값 자체**를 깬다. 읽는 쪽을 깨면 패리티가 잡고 이 자는 조용하다 |

  실제로 한 번 헛디뎠다: `prove_registry_parity.py` 의 첫 판이 JSON 값을 바꿨고
  **두 로더가 같이 바뀌어** 안 걸렸다. 「심었는데 초록」일 때 **가드 구멍인지 플랜트
  오류인지 먼저 가른다** — 그 규율이 그 자리를 벌었다.

★★★ **구조가 있으면 글자에 매이지 않는다** [OWNER 2026-11-05 ③].
  앞 판은 앵커를 **글자**로 집었고, override 를 다시 쓰자 **셋 중 둘이 MISS·하나가 FAIL**
  이었다. 같은 교훈을 한 번 더 겪었다 — `verify_plan.py` 의 **사람 요약**을 파싱하다 세 번
  헛디뎠고, 기계가 읽는 JSON 줄을 **계약**으로 만들자 한 번에 풀렸다.
  ⇒ 지금은 JSON 을 **파싱해서 경로로** 고친다: `series.ust-10y.override.decimals = 3`.
    레지스트리를 다시 써도 **앵커가 낡지 않는다.** 경로가 사라지면 그것은 `SKIP` 이 아니라
    **구조가 바뀐 것**이고, 이 자가 그 사실을 이름으로 말한다(rc 4).

심는 것 **열** — 전부 **JSON 값**을 깬다(읽는 코드는 안 건드린다):
  ① 소수가 단위 규칙과 어긋남        ② 방향이 선언된 넷 밖
  ③ 박자가 넷 밖                      ④ 없는 갈래를 가리킴
  ⑤ 전역 칸을 뺌                      ⑥ 한 물건이 두 이름(중복 id)
  ⑦ override 에 **까닭이 없다**         ⑧ 수익률 계열을 **선언 없이** 2 로 내림
  ⑨ 계열이 **원천보다 고운** 소수 선언   ⑩ 원천에 **정밀도를 안 적었다**

되돌리기는 **바이트 + sha256** 이다 — `write_text` 는 줄끝을 번역하고, 그 번역이 이 리포에서
두 번 조용한 결함을 냈다.
"""

from __future__ import annotations

import copy
import hashlib
import json
import pathlib
import subprocess
import sys
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOL = ROOT / 'tools' / 'check_registry_invariants.py'
JSONF = ROOT / 'apps' / 'web' / 'lib' / 'registry.json'

#   ── 경로로 고치는 연산 셋 ────────────────────────────────────────────────
#   `set`    그 경로에 값을 넣는다(없으면 만든다)
#   `rename` 그 경로의 **열쇠 이름**을 바꾼다(= 그 칸을 없앤 것과 같다)
#   `copy`   그 경로를 다른 이름으로 **복사한다**(중복 id 를 만들 때)
Plant = tuple[str, str, list[str], Any]

PLANTS: list[Plant] = [
    ('소수가 단위 규칙과 어긋남 (수익률 3 → 2)',
     'set', ['kinds', 'rateLevel', 'decimals'], 2),
    ('방향이 선언된 넷 밖 (magnitude → tint-only)',
     'set', ['direction', 'curve'], 'tint-only'),
    ('박자가 넷 밖 (daily → hourly)',
     'set', ['kinds', 'rateLevel', 'cadence'], 'hourly'),
    ('없는 갈래를 가리킴 (rateLevel → rateLvl)',
     'set', ['series', 'ktb-3y', 'kind'], 'rateLvl'),
    ('전역 칸을 뺌 (staleMultiple)',
     'rename', ['staleMultiple'], 'staleMultipleWas'),
    #   ── [OWNER 2026-11-05 ①] 소수는 계열별이고 까닭이 붙어야 한다 ─────────
    ('override 에 까닭이 없다',
     'rename', ['series', 'ust-10y', 'override', 'reason'], 'reasonWas'),
    (
        #   ★ **조용히 바꾼 꼴** — override 가 **없는** 계열에 소수를 선언 없이 얹는다.
        #     override 가 있는 계열을 겨누면 그 검사가 건너뛴다(앞 판이 그렇게 빗나갔다).
        '수익률 계열을 **선언 없이** 2 로 내림',
        'set', ['series', 'ktb-3y', '_decimals'], 2,
    ),
    #   ── [OWNER 2026-11-05 ①] 원천 정밀도가 상한이다 ───────────────────────
    ('계열이 3 을 선언했는데 원천은 2 까지만 준다',
     'set', ['series', 'ust-10y', 'override', 'decimals'], 3),
    ('원천에 정밀도를 안 적었다',
     'rename', ['sources', 'treasury_cmt', 'precision'], 'precisionWas'),
    ('한 물건이 두 이름 (죽은 중복을 JSON 에 더함)',
     'copy', ['series', 'ktb-fut-10y'], 'fut-10y'),
]


def parent_of(doc: Any, path: list[str]) -> Any:
    """경로의 **부모**를 돌려준다. 중간이 없으면 `None`."""
    cur = doc
    for k in path[:-1]:
        if not isinstance(cur, dict) or k not in cur:
            return None
        cur = cur[k]
    return cur if isinstance(cur, dict) else None


def apply(doc: Any, op: str, path: list[str], arg: Any) -> str | None:
    """심는다. 못 심으면 **왜 못 심었는지**를 돌려준다(그건 SKIP 이 아니라 실패다)."""
    parent = parent_of(doc, path)
    if parent is None:
        return f'경로의 부모가 없다: {".".join(path[:-1])}'
    leaf = path[-1]
    if op == 'set':
        parent[leaf] = arg
        return None
    if op == 'rename':
        if leaf not in parent:
            return f'바꿀 열쇠가 없다: {".".join(path)}'
        parent[arg] = parent.pop(leaf)
        return None
    if op == 'copy':
        if leaf not in parent:
            return f'복사할 열쇠가 없다: {".".join(path)}'
        parent[arg] = copy.deepcopy(parent[leaf])
        return None
    return f'모르는 연산: {op}'


def run() -> int:
    r = subprocess.run([sys.executable, str(TOOL)], cwd=str(ROOT),
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.returncode


def main() -> int:
    if run() != 0:
        print('⛔ 깨끗한 상태에서 이미 빨갛다 — 그것부터 고친다.')
        return 2
    print(f'깨끗한 상태 초록 확인. 결함 {len(PLANTS)}개를 하나씩 심는다 (경로로 겨눈다).\n')

    raw = JSONF.read_bytes()
    before = hashlib.sha256(raw).hexdigest()
    base = json.loads(raw.decode('utf-8'))
    caught = 0
    missing = 0
    try:
        for name, op, path, arg in PLANTS:
            doc = copy.deepcopy(base)
            why = apply(doc, op, path, arg)
            if why:
                print(f'  MISS {name}  ← {why} (레지스트리 구조가 바뀌었다)')
                missing += 1
                continue
            JSONF.write_bytes((json.dumps(doc, ensure_ascii=False, indent=1) + '\n').encode('utf-8'))
            rc = run()
            if rc == 1:
                print(f'  OK   {name}')
                caught += 1
            else:
                print(f'  FAIL {name}  ← rc {rc} (1 이어야 한다) · 경로 {".".join(path)}')
            JSONF.write_bytes(raw)
    finally:
        JSONF.write_bytes(raw)
        after = hashlib.sha256(JSONF.read_bytes()).hexdigest()
        if after != before:
            print(f'  ⛔ 되돌리기 실패 — sha256 {before[:12]} → {after[:12]}')
            return 3

    rc = run()
    print(f'\n{caught}/{len(PLANTS)} 잡혔다 · 복구 후: {"초록" if rc == 0 else f"⛔ 빨강(rc {rc})"}')
    if missing:
        print(f'⛔ 심지도 못한 펄 {missing}개 — 경로를 고쳐라')
        return 4
    return 0 if caught == len(PLANTS) and rc == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
