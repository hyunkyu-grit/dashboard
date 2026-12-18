# -*- coding: utf-8 -*-
"""`manifest.py --diff` 가 **울리나** — 결함을 다섯 심어 본다.

    python apps/web/measure/prove_manifest.py

규약 「새 검사는 심은 결함에 빨개지는지 먼저 본다. **초록은 아무것도 증명하지 않는다**」의
이 자 판이다. `--diff main selfcheck` 가 비는 것은 「자료가 안 움직였다」만 말하고,
**자가 깨져도 똑같이 빈다**(0 == 0).

심는 것 다섯 — 축 A 가 실제로 깨지는 모양들:
  ① 패널 하나를 **없앤다**          (기능이 사라짐 — 가장 나쁜 쪽)
  ② 표 칸의 값 하나를 **바꾼다**     (수가 틀어짐)
  ③ 이름표(줄 이름)를 **바꾼다**     (같은 수를 다른 이름으로)
  ④ 조작부의 고를 것을 **하나 뺀다** (고를 수 있던 것이 없어짐)
  ⑤ 그림 하나를 **없앤다**          (`role="img"` 손잡이가 사라짐)

그리고 **안 심은 판**도 돌린다 — 늘 빨간 자는 자가 아니다.

⚠ 기준선(`docs/rebuild/inventory/`)은 **안 건드린다.** 심은 판은 `diag/manifest/_plant/`
  에 짓고 끝에 지운다 — 다음 사람이 그것을 기준선으로 집지 않게.
"""

from __future__ import annotations

import copy
import io
import json
import pathlib
import shutil
import sys
from typing import Callable

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import manifest  # noqa: E402  — 같은 폴더. pyright 는 못 찾지만 런타임은 찾는다

PLANT = 'ＰＬＡＮＴ'          # 평소 자료에 못 나오는 글자 — 심은 것을 눈으로 가린다
TAG = '_plant'
NL = chr(10)


def _write(tag: str, docs: dict[str, dict]) -> None:
    d = manifest._out_dir(tag)
    if d.exists():
        shutil.rmtree(d)
    d.mkdir(parents=True)
    for name, doc in docs.items():
        io.open(d / name, 'w', encoding='utf-8', newline=NL).write(
            json.dumps(doc, ensure_ascii=False, indent=1))


def _read(tag: str) -> dict[str, dict]:
    d = manifest._out_dir(tag)
    if not d.exists():
        return {}
    return {f.name: json.loads(f.read_text(encoding='utf-8'))
            for f in sorted(d.glob('*.json')) if f.name != 'index.json'}


def _find(docs: dict, pred: Callable) -> dict:
    """조건을 만족하는 첫 패널 — **그 자리를 바로 돌려준다**(자리 셈을 두 번 하지 않는다)."""
    for doc in docs.values():
        for sc in doc['screens']:
            for pa in sc.get('panels', []):
                if pred(pa):
                    return pa
    raise SystemExit('⛔ 심을 자리를 못 찾았다 — 기준선이 비었나')


def _drop_panel(docs: dict) -> tuple[str, str]:
    for doc in docs.values():
        for sc in doc['screens']:
            if sc.get('panels'):
                return '사라진 패널', sc['panels'].pop(0)['title']
    raise SystemExit('⛔ 심을 자리를 못 찾았다')


def _bend_value(docs: dict) -> tuple[str, str]:
    pa = _find(docs, lambda p: any(t['rows'] for t in p['tables']))
    for t in pa['tables']:
        if t['rows']:
            t['rows'][0][-1]['v'] = PLANT
            return '✗ cells', PLANT
    raise SystemExit('⛔ 못 심었다')


def _bend_label(docs: dict) -> tuple[str, str]:
    pa = _find(docs, lambda p: any(t['rows'] for t in p['tables']))
    for t in pa['tables']:
        if t['rows']:
            t['rows'][0][0]['v'] = PLANT
            return '✗ cells', PLANT
    raise SystemExit('⛔ 못 심었다')


def _drop_control(docs: dict) -> tuple[str, str]:
    _find(docs, lambda p: bool(p['controls']))['controls'].pop()
    return '✗ controls', ''


def _drop_chart(docs: dict) -> tuple[str, str]:
    _find(docs, lambda p: bool(p['charts']))['charts'].pop()
    return '✗ charts', ''


PLANTS = (_drop_panel, _bend_value, _bend_label, _drop_control, _drop_chart)


def _diff_quiet(a: str, b: str) -> tuple[int, str]:
    buf = io.StringIO()
    real, sys.stdout = sys.stdout, buf
    try:
        rc = manifest.diff(a, b)
    finally:
        sys.stdout = real
    return rc, buf.getvalue()


def main() -> int:
    base = _read('selfcheck') or _read('main')
    if not base:
        raise SystemExit('⛔ `--tag selfcheck` 나 `--tag main` 을 먼저 떠라')

    ok = 0
    for i, fn in enumerate(PLANTS, 1):
        docs = copy.deepcopy(base)
        want, mark = fn(docs)
        _write(TAG, docs)
        rc, txt = _diff_quiet('main', TAG)
        red = rc != 0 and want in txt and (not mark or mark in txt)
        print(f'  심기 {i}  rc {rc}  {"울렸다" if red else "⛔ 조용했다"}  — {want}')
        if not red:
            print(f'      ⛔ 기대한 글자({want!r}{"" if not mark else ", " + repr(mark)})가 없다:')
            print(''.join(f'      | {ln}{NL}' for ln in txt.splitlines()[:14]))
        ok += 1 if red else 0

    shutil.rmtree(manifest._out_dir(TAG), ignore_errors=True)

    rc0, _ = _diff_quiet('main', 'selfcheck')
    quiet = rc0 == 0
    print(f'  심기 0  rc {rc0}  {"조용했다" if quiet else "⛔ 울렸다"}  — 안 심은 판')
    print(f'{NL}{ok}/5 심은 결함에 울렸고, 안 심은 판은 {"조용했다" if quiet else "**울렸다**"}')
    return 0 if ok == len(PLANTS) and quiet else 1


if __name__ == '__main__':
    sys.exit(main())
