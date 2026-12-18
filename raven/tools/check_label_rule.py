# -*- coding: utf-8 -*-
"""**이름표 규칙을 «센다»** — 화면에 서는 영어 낱말이 `docs/LABEL_RULE.md` 에 다 적혀 있나.

    python tools/check_label_rule.py              # FICC · GLOBAL · ORDERBOOK
    python tools/check_label_rule.py --all        # 열한 탭 전부
    python tools/check_label_rule.py --prove      # 심은 결함에 빨개지나

★★★ **왜 글이 아니라 자가 필요한가.** [OWNER 2026-11-30] 「FICC, GLOBAL and ORDERBOOK use
  Korean to the same degree as the other tabs」는 **화면 스물여섯 군데**를 고치는 일이고,
  글로만 적어 두면 **한 낱말이 빠진 채 초록**이 된다. 이 리포가 되풀이해 앓는 「울리지
  않는 자」의 모양이다. ⇒ 규칙을 **셀 수 있게** 만든다.

판정: 사용자에게 보이는 글자 리터럴을 모아 가른다.
  ① 한글이 들었다 — **통과**(옮겨졌다)
  ② §3 의 **영어로 남는 낱말**(테너·상품·단위·티커…) — 통과
  ③ §4 **용어집에 있다** — ⛔ **빨강**이고 쓸 한글을 같이 적는다. 용어집에 있다는 것은
     **「이 낱말은 한글이 되어야 한다」**는 뜻이다.
  ④ 어디에도 없다 — ⛔ **빨강**. 옮기거나, 영어로 남길 까닭을 §3 에 적는다(오너 결정).

★★★ **첫 판은 ③을 «통과»로 셌고 그것이 틀렸다.** 그러면 용어집이 완성되는 순간
  초록이 되는데 **화면은 한 글자도 안 옮겨져 있다** — 이 리포가 「울리지 않는 자」라
  부르는 바로 그 모양이다. 자가 재야 하는 것은 **규칙이 적혀 있나**가 아니라
  **화면이 그 규칙대로인가**다.

⚠ **빵가루는 세지 않는다** — `FICC › FX` 는 상단 탭 이름과 하위 탭 이름을 **이어 붙여**
  저절로 서는 글자이고 따로 적힌 글자가 아니다(그 둘의 정본은 `layout.tsx` 다).
⚠ **`aria-label`·`data-*`·부품 내부 이름은 안 센다** — 화면에 서는 글자가 아니다.
⚠ 이 자는 **아직 관문에 없다.** S4c 가 세 탭을 옮긴 뒤에 문다 — 첫날부터 빨간 검사는
  아무도 안 읽는다(이 리포가 `pnpm lint` 로 그 일을 겪었다).
"""

from __future__ import annotations

import argparse
import pathlib
import re


HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
APP = ROOT / 'apps' / 'web-astryx' / 'app' / '(shell)'
RULE = ROOT / 'docs' / 'LABEL_RULE.md'

#   [OWNER 2026-11-30] 이 가리킨 세 탭. `--all` 은 열한 탭을 다 센다.
TABS = {'FICC': 'fx', 'GLOBAL': 'macro', 'ORDERBOOK': 'orderbook'}
ALL_TABS = {**TABS, 'CURVE': 'curve', 'FLOW': 'flow', 'CALENDAR': 'cal', 'SCAN': 'scan',
            'HOME': 'home', 'TODAY': 'today', 'SCENARIO': 'risk', 'FIX': 'admin'}

HANGUL = re.compile(r'[가-힣]')
#   사용자에게 보이는 글자가 앉는 **프롭과 칸 이름**.
#   ★★★ **`aria-label` 을 잡지 않는다 — 앞 판은 잡았다.** 머리말이 「`aria`·`data` 는
#     일부러 없다」라 적었는데 고르개가 `label` 을 맨몸으로 찾아 **`aria-label=` 도
#     걸렸다**(실측 2026-11-30: ORDERBOOK 의 그림 `aria-label` 하나가 「옮길 것」으로
#     섰고 S4c 일꾼이 **규칙을 읽고** 옳게 거절했다). **글이 맞고 자가 틀렸다** ⇒
#     이름씨 앞에 `-`·낱말글자가 오면 안 걸리게 못 박는다(`(?<![\w-])`).
FIELD = re.compile(
    r"""(?<![\w-])(?:head|header|label|title|name|tip|info|source)\s*[:=]\s*["']([^"']{2,40})["']""")
#   수·기호만인 글자는 언어가 없다.
NUMERIC = re.compile(r'^[\d\s.,%+\-/()·×xX]+$')
#   빵가루 — 상단 탭 이름 + `›` + 하위 탭 이름.
CRUMB = re.compile(r'^[A-Z]{3,10}\s*›\s*')


def rule_sets() -> tuple[set[str], dict[str, str]]:
    """(영어로 남는 낱말, **영어 → 쓸 한글** 지도).

    ★ 지도여야 한다 — 빨강 줄에 **쓸 한글을 같이** 적어야 옮기는 사람이 글을
      다시 찾아 읽지 않는다(그러면 사람마다 다른 낱말을 고른다).
    """
    txt = RULE.read_text(encoding='utf-8')
    stays = set(re.findall(r'`([^`]{1,24})`', txt))
    gloss: dict[str, str] = {}
    for line in txt.splitlines():
        if not line.startswith('|'):
            continue
        cells = [c.strip() for c in line.strip('|').split('|')]
        #   표가 2칸(영-한)일 때도 4칸(영-한-영-한)일 때도 **칸 짝마다** 본다.
        for k in range(len(cells) - 1):
            a, b = cells[k], cells[k + 1]
            if a and not HANGUL.search(a) and HANGUL.search(b):
                gloss.setdefault(a.strip('`* '), b)
                #   「Bids / Offers」·「Dealer · Dlr」처럼 한 칸에 둘을 적은 자리를 쪼갠다.
                #   ⚠ 쪼갠 토막의 한글은 **짝이 안 맞을 수 있다**(「매수호가 / 매도호가」)
                #     ⇒ 그 줄의 한글을 **통째로** 적어 사람이 고르게 둔다.
                for part in re.split(r'\s*(?:·|/|,)\s*', a):
                    if part.strip('`* '):
                        gloss.setdefault(part.strip('`* '), b)
    return stays, gloss


def strings_of(tab_dir: pathlib.Path) -> set[str]:
    out: set[str] = set()
    for f in sorted(tab_dir.rglob('*.ts*')):
        try:
            s = f.read_text(encoding='utf-8')
        except OSError:
            continue
        for m in FIELD.finditer(s):
            out.add(m.group(1).strip())
    return out


#   ★★★ **글자가 «이름표»가 아닌 자리** — 이름과 까닭을 적는다(까닭 없는 줄은 항목이
#     아니다, 이 리포의 면제 규율).
#   ⚠ 이것은 「옮기기 싫다」가 아니라 **「옮기면 깨진다」**다 — 그것이 면제의 조건이다.
NOT_A_LABEL: dict[str, str] = {
    #   `Room['source']` 의 합집합 타입 판별자다 — 덤프의 `r.source === 'log'` 와
    #   **비교**하는 글자이고, 옮기면 이름표가 아니라 **그 비교가 깨진다**.
    #   내 고르개가 `source:` 를 「출처 줄」로 본 거짓 양성이다(실측 2026-11-30).
    'log': "Room['source'] 의 타입 판별자 — 옮기면 비교가 깨진다 (ORDERBOOK)",
}


def judge(text: str, stays: set[str], gloss: dict[str, str]) -> str:
    """`'ko'` · `'stays'` · `'crumb'` · `'skip'` · `'todo'`(용어집에 있다) · `'bad'`.

    ⚠ **차례가 뜻을 정한다.** §3(영어로 남는다)을 §4(용어집)보다 **먼저** 본다 —
      한 낱말이 둘 다에 있으면 「남긴다」가 이긴다(`CRS`·`KOFR OIS 1Y` 처럼 상품
      이름이 용어집의 설명 줄에도 서는 자리가 있다).
    """
    if not text:
        return 'skip'
    if HANGUL.search(text):
        return 'ko'
    if NUMERIC.match(text):
        return 'skip'
    if CRUMB.match(text):
        return 'crumb'
    if text in NOT_A_LABEL:
        return 'notlabel'
    if text in stays:
        return 'stays'
    #   토막이 **전부** 영어로 남는 낱말이면 통과(`USD/KRW`·`MSB 1Y`).
    parts = [p for p in re.split(r'[\s/]+', text) if p]
    if parts and all(p in stays for p in parts):
        return 'stays'
    if text in gloss:
        return 'todo'
    return 'bad'


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--all', action='store_true', help='열한 탭 전부')
    ap.add_argument('--prove', action='store_true', help='심은 결함에 빨개지나')
    a = ap.parse_args()

    if not RULE.exists():
        print(f'⛔ {RULE.relative_to(ROOT).as_posix()} 가 없다 — 규칙이 없으면 셀 수 없다')
        return 2
    stays, gloss = rule_sets()

    if a.prove:
        #   ★★★ **초록은 아무것도 증명하지 않는다.** 규칙에 **없는** 낱말을 심어 빨개지나 본다.
        planted = 'Widget Thickness Ratio'
        v = judge(planted, stays, gloss)
        ok1 = v == 'bad'
        #   그리고 규칙에 **있는** 낱말은 통과해야 한다(눈이 멀어 다 빨갛게 하지 않나).
        #   용어집에 있는 낱말은 **빨강**이어야 한다 — 그것이 이 자의 알맹이다.
        ok2 = judge('Policy Path', stays, gloss) == 'todo'
        ok3 = judge('IRS', stays, gloss) == 'stays'
        ok4 = judge('수준', stays, gloss) == 'ko'
        ok5 = judge('FICC › FX', stays, gloss) == 'crumb'
        for name, ok in [('심은 낱말이 빨강', ok1), ('용어집의 낱말이 **빨강**', ok2),
                         ('영어로 남는 낱말이 통과', ok3), ('한글이 통과', ok4),
                         ('빵가루는 안 셈', ok5)]:
            print(f'  {"OK " if ok else "⛔ "} {name}')
        missed = [x for x in (ok1, ok2, ok3, ok4, ok5) if not x]
        print(f'\n심은 결함 {5 - len(missed)}/5'
              + (' — 자가 운다' if not missed else ' — ⛔ 자가 눈멀었다'))
        return 0 if not missed else 1

    tabs = ALL_TABS if a.all else TABS
    total_bad = 0
    for tab, d in tabs.items():
        base = APP / d
        if not base.is_dir():
            continue
        counts = {'ko': 0, 'stays': 0, 'todo': 0, 'crumb': 0, 'skip': 0, 'bad': 0,
                  'notlabel': 0}
        todo: list[str] = []
        bad: list[str] = []
        for t in sorted(strings_of(base)):
            v = judge(t, stays, gloss)
            counts[v] += 1
            if v == 'todo':
                todo.append(t)
            elif v == 'bad':
                bad.append(t)
        total_bad += len(todo) + len(bad)
        print(f'{tab:10s} 한글 {counts["ko"]:3d} · 영어로 남음 {counts["stays"]:3d} · '
              f'빵가루 {counts["crumb"]:2d} · 이름표 아님 {counts["notlabel"]:2d} · '
              f'**옮길 것 {counts["todo"]:3d}** · '
              f'**규칙에 없음 {counts["bad"]:3d}**')
        for t in todo:
            print(f'    옮긴다  {t}  ->  {gloss[t]}')
        for t in bad:
            print(f'    ⛔ 규칙에 없다  {t}')
    print()
    if total_bad:
        print(f'⛔ 아직 영어로 서 있는 낱말 {total_bad}건.')
        print('   「옮긴다」 줄은 **용어집에 한글이 있는** 것이고 그 글자를 그대로 쓴다.')
        print('   「규칙에 없다」 줄은 `docs/LABEL_RULE.md` 에 한글을 적거나, 영어로')
        print('   남기는 까닭을 §3 에 적어야 한다(오너 결정).')
        return 1
    print('✓ 세 탭의 화면 글자가 이름표 규칙대로다')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
