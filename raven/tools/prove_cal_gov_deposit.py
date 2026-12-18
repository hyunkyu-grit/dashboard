# -*- coding: utf-8 -*-
"""`guards/cal-gov-deposit.test.ts` 가 **울 수 있나**를 심은 결함으로 증명한다.

    python tools/prove_cal_gov_deposit.py

왜 있나 — 그 자가 지키는 거짓 셋(① 보간 ② 0 ③ 단위)은 **되돌아가도 화면이 멀쩡해
보인다.** 월간을 주간으로 펴면 선이 **더 촘촘해서 더 나아 보이고**, 못 잰 달을 0 으로
메우면 **빈 칸이 없어서 더 깨끗해 보인다.** 그래서 초록만으로는 아무것도 모른다.

되돌리기는 **바이트 단위**다(`read_bytes`/`write_bytes`) — `read_text` 로 되돌리면
줄끝이 번역되어 **내용이 같은데 바이트가 다른** 파일이 남는다(이 리포가 2026-11-04 에
밟은 그것).
"""

from __future__ import annotations

import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'apps' / 'web'
ASTX = ROOT / 'apps' / 'web-astryx'
TEST = 'guards/cal-gov-deposit.test.ts'

CAL = WEB / 'lib' / 'calendar.ts'
PANELS = ASTX / 'app' / '(shell)' / 'cal' / 'moef' / '_Panels.tsx'
DUMP = WEB / 'scripts' / 'dump_cal_mof.py'

#  (이름, 파일, 찾을 글자, 바꿀 글자)
PLANTS: list[tuple[str, pathlib.Path, str, str]] = [
    (
        '단위 검사를 지운다 (원천이 억원으로 바뀌어도 1,000 으로 나눈다)',
        CAL,
        "if (g == null || g.unit !== '십억원' || !Array.isArray(g.monthly)) return null",
        'if (g == null || !Array.isArray(g.monthly)) return null',
    ),
    (
        '못 잰 달을 0 으로 메운다',
        CAL,
        'jo: pts.map((m) => (m.bn == null ? null : m.bn / GOV_BN_PER_JO)),',
        'jo: pts.map((m) => (m.bn ?? 0) / GOV_BN_PER_JO),',
    ),
    (
        '빈 블록에 `null` 이 아니라 빈 계열을 준다',
        CAL,
        'if (pts.length === 0) return null',
        'if (pts.length === 0) return {yms: [], jo: [], asof: g.asof, table: g.table}',
    ),
    (
        '화면의 빈 상태 분기를 지운다 (블록이 없어도 그림을 세운다)',
        PANELS,
        '{govDeposit == null ? (',
        '{false ? (',
    ),
    (
        '덤프가 박자를 안 적는다',
        DUMP,
        '"cadence": "monthly",',
        '"cadence": "weekly",',
    ),
    (
        '덤프가 단위를 **글자로 박는다** (원천이 바뀌면 조용히 틀어진다)',
        DUMP,
        '"unit": units[0] if len(units) == 1 else None,',
        '"unit": "십억원",',
    ),
]


def run_test() -> int:
    r = subprocess.run(
        [str(WEB / 'node_modules' / '.bin' / 'vitest.CMD'), 'run', TEST],
        cwd=str(WEB), capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.returncode


def main() -> int:
    rc = run_test()
    if rc != 0:
        print(f'⛔ 깨끗한 상태에서 이미 빨갛다(rc {rc}) — 그것부터 고친다.')
        return 2
    print(f'깨끗한 상태 초록 확인. 결함 {len(PLANTS)}개를 하나씩 심는다.\n')

    caught = 0
    for name, path, find, repl in PLANTS:
        raw = path.read_bytes()
        text = raw.decode('utf-8')
        if find not in text:
            print(f'  SKIP {name}  ← 심을 자리를 못 찾음 ({path.name})')
            continue
        try:
            path.write_bytes(text.replace(find, repl, 1).encode('utf-8'))
            rc = run_test()
            if rc != 0:
                print(f'  OK   {name}')
                caught += 1
            else:
                print(f'  FAIL {name}  ← 결함을 심었는데 초록이다')
        finally:
            path.write_bytes(raw)
            if path.read_bytes() != raw:
                print(f'  ⛔ 되돌리기 실패: {path} — 손으로 확인할 것')
                return 3

    rc = run_test()
    print(f'\n{caught}/{len(PLANTS)} 결함이 잡혔다 · 복구 후 상태: '
          f'{"초록" if rc == 0 else f"⛔ 빨강(rc {rc})"}')
    return 0 if caught == len(PLANTS) and rc == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
