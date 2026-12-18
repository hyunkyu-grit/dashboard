# -*- coding: utf-8 -*-
"""심은 결함 — ① 묵은 기준선을 **차이가 아니라 묵음으로** 거부하나 ② 레지스트리에서
계열 하나를 지우면 **화면과 id 를 집어 주나**.

    uv run tools/prove_baseline_and_coverage.py

겨눔 규칙(`apps/web/guards/plant.py` 머리말):
  · 덤프 묶기 — 기준선과 지금 덤프를 **대조**하는 자다. 깰 것은 **한쪽**(기준선의 꼬리표).
    자료를 바꾸면 양쪽이 같이 움직여 **원리상 조용하다**.
  · 레지스트리 적용 범위 — **한 원천을 결정과 대조**하는 자다. 깰 것은 **값 자체**
    (레지스트리에서 계열을 지운다). 그리고 **경로로** 지운다, 글자 찾기가 아니라.

★★★ 이 자리의 핵심은 **rc 를 가르는 것**이다. 묵은 기준선을 「차이 n건」으로 보고하면
  사람이 그 n건을 손으로 읽어 가려야 하고, 2026-11-05 에 그 n 이 **10화면**이었다.
  그래서 아래 ①은 「빨개졌나」가 아니라 **「묵음(rc 2)으로 죽었나 · 차이(rc 1)가
  아니었나」**를 센다.
"""

from __future__ import annotations

import hashlib
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'apps' / 'web'
DIAG = ROOT / 'diag'
PY = sys.executable


def run(args: list[str]) -> tuple[int, str]:
    r = subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace', cwd=ROOT)
    return r.returncode, (r.stdout or '') + (r.stderr or '')


def _swap(path: pathlib.Path, edit) -> tuple[bytes, str]:
    """바이트로 읽고 바이트로 쓴다 — `read_text` 는 줄끝을 번역하고, 그 번역이
    2026-11-04 에 숙주 아홉을 조용히 CRLF 로 바꿔 놓고도 점검을 통과했다."""
    raw = path.read_bytes()
    before = hashlib.sha256(raw).hexdigest()
    d = json.loads(raw.decode('utf-8'))
    edit(d)
    path.write_bytes((json.dumps(d, ensure_ascii=False, indent=1) + '\n').encode('utf-8'))
    return raw, before


def _restore(path: pathlib.Path, raw: bytes, before: str) -> bool:
    path.write_bytes(raw)
    return hashlib.sha256(path.read_bytes()).hexdigest() == before


def prove_stale() -> int:
    """① 기준선의 덤프 꼬리표를 **딴 것으로 바꾼다** → 대사가 묵음으로 죽어야 한다."""
    base = DIAG / 'numbers_base.json'
    if not base.exists():
        print('  MISS 기준선이 없다 — 먼저 `measure/numbers.py --tag base`')
        return 4
    #   ★ 기준선 자체가 묵었으면 **심을 수가 없다**. 그건 가드 구멍이 아니라
    #     「심지도 못함」이고, 하네스가 둘을 가르는 것과 같은 까닭으로 rc 4 다.
    rc0, out0 = run([PY, str(WEB / 'measure' / 'numbers.py'), '--diff', 'base', 'base'])
    if rc0 != 0:
        print('  MISS 기준선이 **지금 덤프·코드와 안 맞는다** — 먼저 다시 떠라')
        print('      ', out0.strip().splitlines()[-1][:100] if out0.strip() else '')
        return 4

    ok = 0
    #   (가) 꼬리표가 **다른 덤프**다.
    raw, before = _swap(base, lambda d: d['_dump'].update({'dumpId': 'deadbeefdeadbeef'}))
    try:
        rc, out = run([PY, str(WEB / 'measure' / 'numbers.py'), '--diff', 'base', 'base'])
        stale = rc == 2 and '묵은 기준선' in out
        print(f'  {"OK  " if stale else "FAIL"} 다른 덤프 id → rc {rc} ({"묵음" if stale else "차이/통과로 샜다"})')
        ok += stale
    finally:
        if not _restore(base, raw, before):
            print('  ⛔ 되돌리기 실패 — 손으로 확인할 것')
            return 3

    #   (나) 꼬리표가 **아예 없다**(꼬리표 붙기 전에 뜬 옛 파일).
    raw, before = _swap(base, lambda d: d.pop('_dump', None))
    try:
        rc, out = run([PY, str(WEB / 'measure' / 'numbers.py'), '--diff', 'base', 'base'])
        stale = rc == 2 and '꼬리표가 **없다**' in out
        print(f'  {"OK  " if stale else "FAIL"} 꼬리표 없음 → rc {rc} ({"거부" if stale else "봐주고 샜다"})')
        ok += stale
    finally:
        if not _restore(base, raw, before):
            print('  ⛔ 되돌리기 실패 — 손으로 확인할 것')
            return 3

    #   (다) **같은 덤프면 돈다** — 거부가 늘 거부면 그것도 고장이다.
    rc, out = run([PY, str(WEB / 'measure' / 'numbers.py'), '--diff', 'base', 'base'])
    runs = rc == 0 and '비었다' in out
    print(f'  {"OK  " if runs else "FAIL"} 같은 덤프 → rc {rc} ({"대사가 돌았다" if runs else "늘 거부한다"})')
    ok += runs
    return 3 - ok


def prove_coverage() -> int:
    """② 계열 하나를 **경로로** 지운다 → 검사가 **화면과 id 를** 집어야 한다."""
    reg = WEB / 'lib' / 'registry.json'
    check = [PY, str(ROOT / 'tools' / 'check_registry_coverage.py')]

    rc, _ = run(check)
    if rc != 0:
        print(f'  깨끗한 상태가 이미 빨갛다 (rc {rc}) — 그것부터 고친다')
        return 2

    ok = 0
    for sid, screen in (('ktb-30y', 'curve/curve'), ('ktb-1y', 'curve/curve')):
        raw, before = _swap(reg, lambda d, k=sid: d['series'].pop(k))
        try:
            rc, out = run(check)
            named = rc == 1 and sid in out and screen in out
            why = 'id 와 화면을 집었다' if named else f'rc {rc} · 못 집었다'
            print(f'  {"OK  " if named else "FAIL"} {sid} 를 지움 → {why}')
            ok += named
        finally:
            if not _restore(reg, raw, before):
                print('  ⛔ 되돌리기 실패 — 손으로 확인할 것')
                return 3

    #   ★ **「0 을 통과로 읽지 않는다」도 센다.** 부르는 자리를 못 찾으면 초록이 아니라
    #     rc 2 여야 한다 — 이 검사가 조용히 아무것도 안 보는 날이 가장 위험하다.
    read = WEB / 'app' / '(shell)' / 'curve' / 'curve' / '_read.ts'
    src = read.read_bytes()
    sb = hashlib.sha256(src).hexdigest()
    read.write_bytes(src.decode('utf-8').replace('TENOR_TO_ID', 'TENOR_MAP').encode('utf-8'))
    try:
        rc, out = run(check)
        blind = rc == 2 and '훑을 것이' in out
        print(f'  {"OK  " if blind else "FAIL"} 부르는 자리를 숨김 → rc {rc} ({"안 본 것을 통과로 안 읽었다" if blind else "0 을 초록으로 읽었다"})')
        ok += blind
    finally:
        read.write_bytes(src)
        if hashlib.sha256(read.read_bytes()).hexdigest() != sb:
            print('  ⛔ 되돌리기 실패 — 손으로 확인할 것')
            return 3
    return 3 - ok


def main() -> int:
    print('① 기준선이 **제 덤프에 묶여 있나**')
    a = prove_stale()
    print('\n② 화면이 부르는 계열이 **레지스트리에 다 있나**')
    b = prove_coverage()
    print()
    if a == 0 and b == 0:
        print('6/6 — 심은 결함이 전부 올바른 쪽으로 죽었다')
        return 0
    print(f'⛔ 못 잡은 것 {a + b}개')
    return 1


if __name__ == '__main__':
    sys.exit(main())
