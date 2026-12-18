# -*- coding: utf-8 -*-
"""골든 문항마다 **담당이 그 자료에 닿을 수 있나.** 모델도 DB 도 안 부른다.

★★★ 왜 있나. PASS 4 는 「콜금리를 못 찾는다」를 보고 **도구 설명문**을 고쳤다. 그런데
  그 질문을 받는 담당(`policy`)의 도구 목록에 **그 도구가 없었다** — 설명은 부를 수 있는
  자에게만 닿는다. 그 실수는 눈으로는 안 보인다(설명문은 고쳐졌고, 시험은 초록이었다).
  ⇒ **문항 → 담당 → 참조 SQL 의 표 → 그 표를 드는 도구**를 기계가 잇는다.

⚠ `sql_read` 와 `schema_peek` 은 **닿았다고 세지 않는다.** 둘로는 어떤 표든 읽을 수 있어서
  그걸 인정하면 이 검사가 **영원히 초록**이 된다. 그리고 실측이 그 길의 값을 말해 준다:
  전용 도구가 없어 SQL 로 헤맨 네 문항이 호출 6~7회를 쓰고 전부 틀렸다(2026-11-25).
⚠ `freshness` 도 세지 않는다 — 그 자는 **언제 자료인지**만 주고 값을 주지 않는다.

돌리기:  huginn-server/.venv/Scripts/python.exe evals/reachability.py          # 틈만
         huginn-server/.venv/Scripts/python.exe evals/reachability.py --matrix  # 표까지
"""
from __future__ import annotations

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'huginn-server'))

from huginn import tools  # noqa: E402
from huginn.graph import AGENT_TOOLS  # noqa: E402

SET = HERE / 'golden' / 'golden_v1.jsonl'
#   값을 주지 않거나 아무 표나 읽는 자 — 「닿았다」의 증거가 못 된다(위 까닭).
NOT_PROOF = {'sql_read', 'schema_peek', 'freshness'}


def serving() -> dict[str, list[str]]:
    """표 → 그 표를 드는 **전용** 도구들."""
    out: dict[str, list[str]] = {}
    for name, spec in tools.CATALOG.items():
        if name in NOT_PROOF:
            continue
        for t in spec['tables']:
            if t.startswith('('):
                continue
            out.setdefault(t, []).append(name)
    return out


def tables_in(sql: str) -> list[str]:
    """참조 SQL 이 **실제로 읽는** 표. 이름을 알고 찾는다 — SQL 을 파싱하지 않는다.

    ⚠ 백틱 꼴(``DB_FI(by ky)`.`국고통안…```)도 같은 표다. 백틱을 걷고 비교한다.
    """
    bare = sql.replace('`', '')
    return [t for t in serving() if t.replace('`', '') in bare]


def items() -> list[dict]:
    return [json.loads(x) for x in SET.read_text(encoding='utf-8').splitlines()
            if x.strip()]


def gaps() -> list[dict]:
    """담당이 그 표를 드는 전용 도구를 **하나도** 못 가진 문항."""
    serve = serving()
    out = []
    for it in items():
        tbls = tables_in(it['sql'])
        if not tbls:
            #   어느 전용 도구도 그 표를 들지 않는다 — 설계상 SQL 로만 답하는 문항이다.
            #   그 사실 자체는 틈이 아니지만, **모르고 그렇게 된 것**과 가르기 위해 적는다.
            out.append({'id': it['id'], 'agent': it['analyst'], 'tables': [],
                        'why': 'no_tool_serves_this_table'})
            continue
        mine = set(AGENT_TOOLS[it['analyst']])
        reach = {t for tb in tbls for t in serve[tb]} & mine
        if not reach:
            out.append({'id': it['id'], 'agent': it['analyst'], 'tables': tbls,
                        'wanted': sorted({t for tb in tbls for t in serve[tb]}),
                        'has': sorted(mine - NOT_PROOF),
                        'why': 'agent_cannot_call_the_tool'})
    return out


def main(argv: list[str]) -> int:
    g = gaps()
    hard = [x for x in g if x['why'] == 'agent_cannot_call_the_tool']
    soft = [x for x in g if x['why'] == 'no_tool_serves_this_table']
    if '--matrix' in argv:
        print('담당 × 도구')
        for a in sorted(AGENT_TOOLS):
            print(f'  {a:7}', ' · '.join(t for t in AGENT_TOOLS[a]
                                         if t not in NOT_PROOF))
        print()
        print('표 → 전용 도구')
        for t, names in sorted(serving().items()):
            print(f'  {t:46} {" · ".join(names)}')
        print()
    print(f'골든 {len(items())}문항 · **닿지 못하는 문항 {len(hard)}** · '
          f'전용 도구가 없는 표를 쓰는 문항 {len(soft)}')
    for x in hard:
        print(f'  ⛔ {x["id"]:26} 담당 {x["agent"]:7} 표 {x["tables"]}')
        print(f'       드는 도구 {x["wanted"]} · 담당이 가진 것 {x["has"]}')
    for x in soft:
        print(f'  ·  {x["id"]:26} 담당 {x["agent"]:7} — SQL 로만 답하는 문항')
    return 1 if hard else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main(sys.argv[1:]))
