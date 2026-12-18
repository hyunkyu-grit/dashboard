# -*- coding: utf-8 -*-
"""참조 SQL 을 **다시 돌려** 기대값이 움직였나 본다. **덮어쓰지 않는다.**

자료는 고쳐진다 — 원천이 어제 줄을 다시 보내고, 민평이 소급 수정되고, 입찰 표에 늦은
줄이 들어온다. 그러면 **골든 셋의 기대값이 조용히 거짓이 되고**, 채점은 모델이 틀렸다고
말한다. 실제로 틀린 것은 **기대값**인데.

★★★ **그래서 덮어쓰지 않는다.** 덮어쓰면 「자료가 바뀌었다」는 사실이 사라지고, 셋은
  늘 초록인데 아무도 왜인지 모른다. 이 자는 **다르다고 말하기만** 한다 — 고치는 것은
  사람이 보고 결정할 일이다(진짜 수정인가, 원천 사고인가).

돌리기:  .venv/Scripts/python.exe ../../evals/golden/recheck.py
         ... --write   (사람이 보고 나서, 일부러 덮어쓸 때만)
"""
from __future__ import annotations

import argparse
import io
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / 'huginn-server'))

from huginn.db import READER  # noqa: E402

SET = HERE / 'golden_v1.jsonl'
#   값이 이만큼 안에서 같으면 「안 움직였다」. 부동소수 꼬리까지 세면 늘 빨갛다.
EPS = 1e-9


def expected_for(sql: str) -> dict:
    res = READER.query(sql)
    rows = [list(r) for r in res.rows]
    flat = [v for r in rows for v in r]
    #   ★★★ `Decimal` 도 수다. `ROUND(AVG(...))` 가 그것을 주는데 `int|float` 만
    #     모았다가 **기대값이 빈 문항 넷**이 생겼고, 모델이 맞게 답한 것을 틀림으로
    #     셌다(2026-11-24 실측). 「수인가」를 좁게 물으면 **채점이 거짓말을 한다.**
    nums = []
    for v in flat:
        if isinstance(v, bool) or v is None:
            continue
        try:
            nums.append(float(v))
        except (TypeError, ValueError):
            continue
    return {'rows': len(rows), 'columns': list(res.columns), 'values': nums,
            'raw': [[str(v) for v in r] for r in rows[:8]]}


def same(a: dict, b: dict) -> bool:
    if a.get('rows') != b.get('rows'):
        return False
    av, bv = a.get('values') or [], b.get('values') or []
    if len(av) != len(bv):
        return False
    return all(abs(x - y) <= EPS * max(1.0, abs(x)) for x, y in zip(av, bv))


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true',
                    help='⚠ 움직인 값을 **덮어쓴다.** 사람이 보고 나서만.')
    a = ap.parse_args(argv)

    items = [json.loads(x) for x in SET.read_text(encoding='utf-8').splitlines()
             if x.strip()]
    moved, broke = [], []
    for it in items:
        try:
            now = expected_for(it['sql'])
        except Exception as exc:  # noqa: BLE001
            broke.append((it['id'], str(exc)[:120]))
            continue
        if 'error' in (it.get('expected') or {}) or not same(it['expected'], now):
            moved.append((it['id'], it['expected'], now))
            if a.write:
                it['expected'] = now

    print(f'골든 {len(items)}문항 · 움직인 것 **{len(moved)}** · SQL 이 깨진 것 {len(broke)}')
    for i, old, new in moved:
        o = (old.get('values') or [None])[:3]
        n = (new.get('values') or [None])[:3]
        print(f'  움직임 {i:26} {o} → {n}')
    for i, why in broke:
        print(f'  ⛔ 깨짐 {i:26} {why}')

    if a.write and moved:
        with io.open(SET, 'w', encoding='utf-8', newline='') as fh:
            for it in items:
                fh.write(json.dumps(it, ensure_ascii=False) + '\n')
        print(f'⚠ **덮어썼다** — {len(moved)}문항. 왜 움직였는지 커밋 글에 적어라.')
    elif moved:
        print('※ 덮어쓰지 않았다. 사람이 보고 `--write` 로 결정한다 —')
        print('  「진짜 소급 수정」과 「원천 사고」는 다르고, 자동으로 못 가른다.')
    return 1 if (moved or broke) else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
