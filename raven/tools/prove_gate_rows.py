# -*- coding: utf-8 -*-
"""관문의 **줄 자리 등록**이 진짜로 도는가 — 심은 결함에 울리나.

    python tools/prove_gate_rows.py

왜 있나 — `reports/gate_allowance.json` 의 `rows` 를 **아무도 안 읽던 때**가 있었다
(2026-11-23 에 찾았다). 「등록했다」가 사람만 읽는 산문이었고 관문은 그대로 rc 1 이었다.
그래서 이 자는 「초록인가」가 아니라 **「가려야 할 것을 가리고, 가리면 안 되는 것은
안 가리나」**를 센다.

★★★ 가장 중요한 시험은 **③ 순위가 돈 날**이다. 종목 열두 줄은 「대차잔량 상위 12」라
  덤프마다 다른 ISIN 이 들어온다 — 글자로 박아 둔 열쇠는 그날 전부 썩는다.
"""
from __future__ import annotations

import importlib.util
import pathlib
import sys

GATE = pathlib.Path(__file__).resolve().parent.parent / 'scripts' / 'gate_tab.py'
spec = importlib.util.spec_from_file_location('gate_tab', GATE)
gate = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(gate)

P = 'flow.holdings'
RULE = [{
    'kind': 'topN_by_balance', 'panel': P, 'n': 12,
    'idPattern': 'KR[0-9A-Z]{10}', 'why': '시험용',
}]

#   옛 판: 열쇠가 ISIN · 값 여섯. 새 판: 열쇠가 채권명+ISIN · 값 셋(열 셋이 말풍선으로 갔다).
def make(isins: list[str]) -> tuple[dict, dict, list, list]:
    o, n = {}, {}
    gone, diff = [], []
    for i, code in enumerate(isins):
        ov = [f'{10000 + i}.0', f'{i}.0', '170.0', '1,054.0', '177,395', '24.5%']
        o[(P, code)] = ov
        n[(P, f'국고0{i}000-5003(2{i}-2) {code} · 30Y')] = [ov[0], ov[1], ov[5]]
        gone.append((P, code))
    return o, n, gone, diff


def check(name: str, got: bool, want: bool) -> bool:
    ok = got is want
    print(f'  {"OK  " if ok else "FAIL"} {name}')
    return ok


def main() -> int:
    ok = True
    base = [f'KR10350{i:02d}G{i:02d}3' for i in range(12)]

    print('① 열두 줄이 이름으로 옮긴 날 — 전부 가려야 한다')
    o, n, gone, diff = make(base)
    out = gate.rule_rows(RULE, diff, gone, o, n)
    ok &= check(f'가린 줄 {len(out)}/12', len(out) == 12, True)

    print('② 신원이 새 쪽에 **없는** 줄 — 가리면 안 된다(진짜로 사라진 것이다)')
    o2, n2, gone2, diff2 = make(base)
    dead = (P, 'KR9999999999')
    o2[dead] = ['1.0']
    gone2.append(dead)
    out2 = gate.rule_rows(RULE, diff2, gone2, o2, n2)
    ok &= check('죽은 줄을 안 가렸다', dead in out2, False)

    print('③ ★★★ 순위가 **돈** 날 — 두 줄이 다른 ISIN 으로 갈렸는데도 가려야 한다')
    rotated = base[:10] + ['KR10350ZZG991', 'KR10350YYG882']
    o3, n3, gone3, diff3 = make(rotated)
    out3 = gate.rule_rows(RULE, diff3, gone3, o3, n3)
    ok &= check(f'돈 뒤에도 가린 줄 {len(out3)}/12', len(out3) == 12, True)
    ok &= check('글자 열쇠를 하나도 안 썼다(규칙만으로 됐다)',
                all(k[1] in [c for c in rotated] for k in out3), True)

    print('④ 값이 **바뀐** 줄 — 열이 빠진 것이 아니라 수가 달라졌으면 가리면 안 된다')
    o4, n4, gone4, diff4 = {}, {}, [], []
    code = base[0]
    #   ★ `다르다` 는 **열쇠가 양쪽에 같은** 줄이다(이름 없는 종목이 그렇다 — ISIN 이 이름이 된다).
    o4[(P, code)] = ['100.0', '1.0', '170.0']
    n4[(P, code)] = ['999.0', '1.0']     # 열은 줄었지만 **첫 값이 달라졌다**
    diff4.append((P, code))
    out4 = gate.rule_rows(RULE, diff4, gone4, o4, n4)
    ok &= check('수가 바뀐 줄을 안 가렸다', (P, code) in out4, False)

    print('④b 열만 빠진 줄 — 이것은 가려야 한다(같은 수가 부분 수열로 남았다)')
    o4b, n4b = {(P, code): ['100.0', '1.0', '170.0']}, {(P, code): ['100.0', '1.0']}
    out4b = gate.rule_rows(RULE, [(P, code)], [], o4b, n4b)
    ok &= check('열이 빠진 줄을 가렸다', (P, code) in out4b, True)

    print('④c 값을 **전부** 잃은 줄 — 가리면 안 된다(`all()` 은 빈 것에 참이다)')
    o4c, n4c = {(P, code): ['100.0', '1.0']}, {(P, code): []}
    out4c = gate.rule_rows(RULE, [(P, code)], [], o4c, n4c)
    ok &= check('값을 다 잃은 줄을 안 가렸다', (P, code) in out4c, False)

    print('⑤ 천장(`n`) — 열셋째부터는 가리지 않는다')
    thirteen = [f'KR10350{i:02d}G{i:02d}3' for i in range(13)]
    o5, n5, gone5, diff5 = make(thirteen)
    out5 = gate.rule_rows(RULE, diff5, gone5, o5, n5)
    ok &= check(f'가린 줄이 천장 12 를 안 넘었다 ({len(out5)})', len(out5) == 12, True)

    print('⑥ 규칙이 **없으면** 아무것도 안 가린다')
    o6, n6, gone6, diff6 = make(base)
    ok &= check('규칙 0개 → 가린 줄 0', len(gate.rule_rows([], diff6, gone6, o6, n6)) == 0, True)

    print('\n' + ('통과 — 아홉 다' if ok else '실패'))
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main())
