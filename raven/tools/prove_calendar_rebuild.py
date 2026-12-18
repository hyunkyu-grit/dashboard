# -*- coding: utf-8 -*-
"""**울려 보기** — `guards/cal-rebuild.test.ts` 가 심은 결함 넷에 빨개지나.

이 자가 지키는 것은 「두 자리에 적힌 것이 갈리지 않나」다. 갈림은 **값을 안 바꾸고 색과
목록만 바꾸므로** 눈으로도 시험으로도 늦게 들킨다 ⇒ 울려 봐야 믿을 수 있다.
"""
import io
import os
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(REPO, 'apps', 'web')
AX = os.path.join(REPO, 'apps', 'web-astryx')
CAL = os.path.join(AX, 'app', '(shell)', 'cal')

DEFECTS = [
    #   ① 색 토큰이 갈린다 — 수는 그대로인데 **색만 틀린다**.
    ('색 토큰이 갈린다', os.path.join(CAL, '_Tone.tsx'),
     "good: {color: 'var(--color-text-success)'}",
     "good: {color: 'var(--color-text-primary)'}"),
    #   ② 판이 하나 없어진다(또는 이름이 바뀐다) — 측정 손잡이가 끊긴다.
    ('판 손잡이가 바뀐다', os.path.join(CAL, 'bok', '_Panels.tsx'),
     'id="cal.bok.weekly"', 'id="cal.bok.gone"'),
    #   ③ 구르기 허용목록이 **되살아난다** — [OWNER 2026-11-24] 「Empty MAY_SCROLL」.
    #      한 줄이라도 들어오면 「상자 안 스크롤」이 조용히 다시 전부가 된다.
    ('구르기 허용이 되살아난다', os.path.join(AX, 'tools', 'check_cal_tabs.py'),
     'MAY_SCROLL: set[str] = set()',
     'MAY_SCROLL = {' + chr(10) + "    'cal.moef.history'," + chr(10) + '}'),
    #   ④ 옛 판정 어휘가 돌아온다 — 한 화면에 어휘 집합이 둘 선다.
    ('옛 판정 어휘가 돌아온다', os.path.join(WEB, 'lib', 'calreact.ts'),
     "'관계 뚜렷' | '관계 약함' | '표본 부족'",
     "'반응 뚜렷' | '반응 보통' | '관계 약함'"),
]


def run() -> int:
    return subprocess.run(
        ['npx', 'vitest', 'run', 'guards/cal-rebuild.test.ts', '--reporter=dot'],
        cwd=WEB, capture_output=True, shell=True, timeout=600,
    ).returncode


rc = run()
print(('초록 (결함 없음)' if rc == 0 else 'STOP 결함 없이도 빨갛다'), rc)
if rc != 0:
    sys.exit(2)

rang = 0
for name, path, a, b in DEFECTS:
    orig = io.open(path, encoding='utf-8', newline='').read()
    assert orig.count(a) == 1, (name, orig.count(a))
    io.open(path, 'w', encoding='utf-8', newline='').write(orig.replace(a, b, 1))
    r = run()
    io.open(path, 'w', encoding='utf-8', newline='').write(orig)
    ok = r != 0
    rang += 1 if ok else 0
    print(('울렸다  ' if ok else 'STOP 조용함'), name)

print('%d/%d' % (rang, len(DEFECTS)))
sys.exit(0 if rang == len(DEFECTS) else 1)
