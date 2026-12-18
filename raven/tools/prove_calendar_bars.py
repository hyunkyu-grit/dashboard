# -*- coding: utf-8 -*-
"""**울려 보기** — `lib/calendar.bars.test.ts` 가 심은 결함 여섯에 빨개지나.

초록은 아무것도 증명하지 않는다(CLAUDE.md 「새 검사는 심은 결함에 빨개지는지 먼저 본다」).
여섯 결함은 전부 **이 레인이 실제로 밟았거나 밟기 쉬운 모양**이다.
"""
import io
import subprocess
import sys

WEB = r'C:\Users\<user>\Desktop\Assistant\Project\02_apps\argus\apps\web'
#   ⚠ 결함을 심는 자리가 **둘**이다 — 순수한 자(막대 자·서식·색)는 2026-11-23 에
#     `lib/calfmt.ts` 로 옮겼다(`node:fs` 없는 모듈 · 클라이언트가 쓴다).
CAL = WEB + r'\lib\calendar.ts'
FMT = WEB + r'\lib\calfmt.ts'

DEFECTS = [
    #   ① 막대가 **제 값**을 자로 쓴다 — 2026-11-23 에 화면에 실제로 섰던 결함.
    (FMT, '막대가 제 값을 자로 쓴다',
     'return Math.min(Math.abs(value) / scale, 1) * 100',
     'return 100'),
    #   ② 순흡수가 **총액**이다 — 만기와 중도환매를 안 뺀다.
    (CAL, '순흡수에서 만기·중도환매를 안 뺀다',
     'netEok: v.award - v.matured - v.redeemed,',
     'netEok: v.award,'),
    #   ③ 0 에 부호가 붙는다(`+0`).
    (FMT, "0 이 `+0` 으로 찍힌다",
     "  if (v === 0) return `0${suffix}`",
     '  //   (심은 결함)'),
    #   ④ 공급도 흡수와 **같은 자**로 칠한다 — 색이 거꾸로 선다.
    (FMT, '공급의 색 자를 안 뒤집는다',
     "  return isSupply ? 'up' : 'down'",
     "  return 'down'"),
    #   ⑤ 4주 창이 1주와 같다.
    (CAL, '4주 순변화 창이 7일이다',
     'const w4 = addDays(todayIso, -28)',
     'const w4 = addDays(todayIso, -7)'),
    #   ⑥ 테일의 좋은 방향이 뒤집혔다.
    (FMT, '테일의 좋은 방향이 뒤집혔다',
     "AUCTION_GOOD = { cover: 'up', tail: 'down', supply: 'down' }",
     "AUCTION_GOOD = { cover: 'up', tail: 'up', supply: 'down' }"),
]


def run() -> int:
    r = subprocess.run(
        ['npx', 'vitest', 'run', 'lib/calendar.bars.test.ts', '--reporter=dot'],
        cwd=WEB, capture_output=True, shell=True, timeout=600,
    )
    return r.returncode


rc = run()
print(('초록 (결함 없음)' if rc == 0 else '⛔ 결함 없이도 빨갛다 — 멈춘다'), rc)
if rc != 0:
    sys.exit(2)

rang = 0
for path, name, a, b in DEFECTS:
    orig = io.open(path, encoding='utf-8', newline='').read()
    assert orig.count(a) == 1, (name, orig.count(a))
    io.open(path, 'w', encoding='utf-8', newline='').write(orig.replace(a, b, 1))
    rc = run()
    io.open(path, 'w', encoding='utf-8', newline='').write(orig)
    ok = rc != 0
    rang += 1 if ok else 0
    print(('울렸다  ' if ok else '⛔ 조용함'), name)

print('%d/%d' % (rang, len(DEFECTS)))
sys.exit(0 if rang == len(DEFECTS) else 1)
