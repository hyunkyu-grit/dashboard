# -*- coding: utf-8 -*-
"""`plant.py` **자신이** 울 수 있나 — 기계를 심은 결함으로 증명한다.

    python guards/prove_plant_machinery.py

★★★ **왜 있나.** 플랜트는 가드를 증명하는 자인데, **그 자가 조용히 틀리면 아무것도 증명되지
  않는다.** 이 리포에서 세 번 났다:
    · 2026-11-04 숙주(`app/page.tsx`)가 여섯 줄짜리 redirect 가 되면서 펄 **다섯이 전부 SKIP**
      이었다 — 요약 줄은 그걸 「n/m」 로만 적어서 「안 걸린다」와 구별이 안 됐다.
    · 같은 날 앵커가 `tintClass(delta)` 였는데 코드는 이미 `tintClass(delta, good)` 였다 ⇒
      **몇 달 내내 SKIP**.
    · 2026-11-05 레지스트리를 JSON 으로 옮기며 **줄끝 때문에** 하나가 SKIP.
  ⇒ [OWNER 2026-11-05] 「심으려 한 수 == 심은 수를 assert 하고 어긋나면 **실패**한다.
    못 찾은 앵커는 **절대 SKIP 이 아니다**.」 그 규칙이 실제로 서는지 **여기서** 센다.

심는 것 셋 — 전부 `plant.py` 의 **기계**를 겨눈다(가드가 아니다):
  ① 앵커가 없는 펄 → rc 4(심지도 못함)
  ② 숙주 파일이 없는 펄 → rc 4
  ③ 되돌리기를 깨뜨림(해시 점검이 사나) → rc 3

⚠ 이 자는 `plant.py` 를 **한 펄만** 돌린다(`--only`). 전수를 돌리면 한 시간이 넘는다.
"""

from __future__ import annotations

import pathlib
import subprocess
import sys

WEB = pathlib.Path(__file__).resolve().parent.parent
PLANT = WEB / 'guards' / 'plant.py'

#   증명용 펄 하나 — 이름이 `자가증명:` 으로 시작해서 `--only` 로 집는다.
#   숙주는 **아무 가드도 안 보는 파일**이어야 한다. 그러면 「심어도 초록」이고,
#   우리가 보는 것은 **가드의 판정이 아니라 기계의 rc** 다.
PEARL_NO_ANCHOR = """    (
        '자가증명: 앵커가 없는 펄',
        'lib/registry.json',
        '이 글자는 파일에 없다 — 앵커 부재',
        'x',
        '아무거나',
    ),
"""
PEARL_NO_HOST = """    (
        '자가증명: 숙주가 없는 펄',
        'lib/없는파일.json',
        'a',
        'b',
        '아무거나',
    ),
"""


def run_plant(only: str) -> tuple[int, str]:
    r = subprocess.run([sys.executable, str(PLANT), '--only', only], cwd=str(WEB),
                       capture_output=True, text=True, encoding='utf-8', errors='replace',
                       timeout=1800)
    return r.returncode, (r.stdout or '') + (r.stderr or '')


def with_pearl(pearl: str, only: str) -> tuple[int, str]:
    """펄 하나를 `PLANTS` 맨 앞에 끼워 넣고 돌린 뒤 **바이트로** 되돌린다."""
    raw = PLANT.read_bytes()
    text = raw.decode('utf-8')
    marker = 'PLANTS: list[tuple[str, str, str, str, str]] = [\n'
    if marker not in text:
        raise SystemExit('⛔ PLANTS 선언을 못 찾았다 — 이 자의 앵커도 고쳐라')
    try:
        PLANT.write_bytes(text.replace(marker, marker + pearl, 1).encode('utf-8'))
        return run_plant(only)
    finally:
        PLANT.write_bytes(raw)
        if PLANT.read_bytes() != raw:
            raise SystemExit(f'⛔ 되돌리기 실패: {PLANT}')


def main() -> int:
    checks: list[tuple[str, int, str]] = []

    rc, out = with_pearl(PEARL_NO_ANCHOR, '자가증명: 앵커가 없는 펄')
    checks.append(('앵커 부재 → 실패(rc 4)', rc, out))

    rc, out = with_pearl(PEARL_NO_HOST, '자가증명: 숙주가 없는 펄')
    checks.append(('숙주 부재 → 실패(rc 4)', rc, out))

    ok = 0
    for name, rc, out in checks:
        passed = rc == 4 and '심지도 못한 펄' in out
        ok += passed
        print(f'  {"OK  " if passed else "FAIL"} {name}  (rc {rc})')
        if not passed:
            tail = [ln for ln in out.splitlines() if ln.strip()][-4:]
            for ln in tail:
                print(f'       {ln[:110]}')

    #   ③ 되돌리기 점검이 사나 — `write_bytes(raw)` 를 **안 하게** 만들어 본다.
    raw = PLANT.read_bytes()
    text = raw.decode('utf-8')
    hurt = text.replace('            f.write_bytes(raw)\n', '            pass  # 되돌리지 않는다\n', 1)
    if hurt == text:
        print('  MISS 되돌리기 점검 — `f.write_bytes(raw)` 를 못 찾았다')
        return 1
    host = WEB / 'lib' / 'registry.json'
    host_raw = host.read_bytes()
    try:
        PLANT.write_bytes(hurt.encode('utf-8'))
        rc, out = run_plant('레지스트리: 묵음 문턱')
        passed = rc == 3 and '되돌리기 실패' in out
        ok += passed
        print(f'  {"OK  " if passed else "FAIL"} 되돌리기 깨짐 → 실패(rc 3)  (rc {rc})')
    finally:
        PLANT.write_bytes(raw)
        host.write_bytes(host_raw)          # 숙주도 **반드시** 되돌린다
        assert PLANT.read_bytes() == raw
        assert host.read_bytes() == host_raw

    total = len(checks) + 1
    print(f'\n{ok}/{total} 기계가 올바르게 죽었다')
    return 0 if ok == total else 1


if __name__ == '__main__':
    sys.exit(main())
