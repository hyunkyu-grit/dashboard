# -*- coding: utf-8 -*-
"""동적 StyleX 에 **줄임 속성**이 있나 — 있으면 그 선언은 **조용히 사라진다.**

왜 이 자가 있나 (실측 2026-11-26)
────────────────────────────────────────────────────────────────────────────────
계열 색점(`src/ui/chart/swatch.tsx`)이 **재건 내내 한 번도 칠해지지 않았다.** 값은 DOM 에
멀쩡히 갔고(`style="--x-background:var(--color-data-categorical-blue)"`), 토큰도 풀렸고,
클래스도 붙어 있었다. 없던 것은 **그 변수를 쓰는 CSS 규칙** 하나다.

가른 것은 **줄임 속성(shorthand)** 이다. StyleX 는 `background` 를 컴파일 때 낱개로
펼치는데(`background-color`·`background-image`·…) 값이 **런타임**이면 무엇으로 펼칠지
알 수 없어 **그 선언을 버린다**. `@property --x-background` 만 남으므로 겉보기엔 정상이다.
같은 빌드에서 낱개 속성들은 멀쩡했다:

    --x-height          쓰는 규칙 {height:var(--x-height)}             ✓
    --x-transform       쓰는 규칙 {transform:var(--x-transform)}       ✓
    --x-insetBlockStart 쓰는 규칙 {top:var(--x-insetBlockStart)}       ✓
    --x-backgroundColor 쓰는 규칙 {background-color:var(--x-…)}        ✓
    --x-background      쓰는 규칙 **없다**                             ✗

★★★ 이것은 **아무것도 실패하지 않는 고장**이다 — 빌드도 초록, 타입도 초록, 린트도 초록,
  화면도 200. 그래서 자가 필요하다. 「초록은 아무것도 증명하지 않는다」.

둘째 규칙 — **동적 값에 `undefined` 를 받나** (2026-11-30)
────────────────────────────────────────────────────────────────────────────────
같은 과(科)의 고장이고 **한 단 더 시끄럽다**: 동적 스타일에 `undefined` 가 들어가면
styleq 가 **던진다** — `styleq: … undefined is not "string" or "null"`. 틴트 없는
칸마다 한 번씩이라 실측으로 `curve/spreads` **18개** · `scan/rv` **18개**였다
(CURVE 일꾼이 보고했고, 저 탭이 손대지 않은 화면에서도 나왔으므로 부품 쪽이었다).

★ 줄임 쪽이 **조용한** 고장이라면 이쪽은 **콘솔에서 시끄러운** 고장이다. 그런데도
  관문은 23/23 초록이었다 — **콘솔을 읽는 자가 관문에 없다.** 그래서 소스에서 잡는다.
★ 고치는 법은 늘 같다: `null` 을 준다(StyleX 의 「값 없음」). `?? null` 한 자리면 된다.
  타입을 `string | null` 로 못 박으면 **tsc 가 먼저** 막는다.

무엇을 보나
────────────────────────────────────────────────────────────────────────────────
`stylex.create({...})` 안의 **함수 꼴**(동적) 안에서 쓰인 속성 이름을 모아, 그것이 CSS
**줄임**이면 실패로 센다. 소스만 읽으므로 서버도 브라우저도 필요 없다(관문 앞자리).

⚠ 왜 브라우저로 안 재나: 「그 변수의 계산값이 초기값인가」를 화면에서 재려면 동적 스타일이
  **그 순간 화면에 떠 있어야** 한다. 십자선 말풍선처럼 **얹어야 생기는** 것은 안 떠 있고,
  그러면 자가 «못 쟀다»를 «통과»로 읽는다 — 이 리포가 되풀이해 밟은 그 덫이다. 소스는
  늘 거기 있으므로 이쪽이 **빠짐없이** 센다.
"""
from __future__ import annotations

import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
APP = HERE.parent / 'apps' / 'web-astryx'

#   CSS 줄임 속성 — StyleX 가 컴파일 때 펼치는 것들. 런타임 값이면 전부 버려진다.
#   ⚠ 늘릴 때는 **실측으로** 늘려라(지어진 CSS 에 쓰는 규칙이 없는지 보고).
SHORTHANDS = {
    'background', 'border', 'borderBlock', 'borderBlockEnd', 'borderBlockStart',
    'borderBottom', 'borderColor', 'borderInline', 'borderInlineEnd', 'borderInlineStart',
    'borderLeft', 'borderRadius', 'borderRight', 'borderStyle', 'borderTop', 'borderWidth',
    'flex', 'flexFlow', 'font', 'gap', 'grid', 'gridArea', 'gridColumn', 'gridRow',
    'inset', 'insetBlock', 'insetInline', 'listStyle', 'margin', 'marginBlock',
    'marginInline', 'outline', 'overflow', 'padding', 'paddingBlock', 'paddingInline',
    'placeItems', 'textDecoration', 'transition',
}

#   `이름: (인자…) => ({` — stylex.create 안의 동적 스타일이 시작되는 줄.
DYN_OPEN = re.compile(r'^\s*([A-Za-z_$][\w$]*)\s*:\s*\(([^)]*)\)\s*=>\s*\(\{')
PROP = re.compile(r'^\s*([A-Za-z_$][\w$]*)\s*:\s*(.*?),?\s*$')
ALLOW = 'dyn-style-ok:'
#   `(x: number, y: number)` → ['x', 'y'] — 타입은 버리고 이름만.
ARG = re.compile(r'([A-Za-z_$][\w$]*)\s*(?::|,|$)')


def arg_names(head: str) -> list[str]:
    out = []
    for part in head.split(','):
        m = ARG.match(part.strip())
        if m:
            out.append(m.group(1))
    return out


#   `(bg: string | undefined)` · `(bg?: string)` — 둘 다 styleq 가 던지는 입구다.
UNDEF_ARG = re.compile(r'[A-Za-z_$][\w$]*\s*\?\s*:|:[^,]*\bundefined\b')


def undef_args(head: str) -> list[str]:
    """그 동적 스타일의 인자 중 **`undefined` 를 받을 수 있는** 것들."""
    out: list[str] = []
    for part in head.split(','):
        part = part.strip()
        if part and UNDEF_ARG.search(part):
            out.append(part)
    return out


def scan_undef(path: pathlib.Path) -> list[tuple[int, str, str]]:
    """그 파일의 (줄번호, 동적스타일이름, 문제의 인자) 목록."""
    text = path.read_text(encoding='utf-8')
    if 'stylex.create' not in text:
        return []
    out: list[tuple[int, str, str]] = []
    for n, line in enumerate(text.splitlines(), 1):
        m = DYN_OPEN.match(line)
        if not m or ALLOW in line:
            continue
        for arg in undef_args(m.group(2)):
            out.append((n, m.group(1), arg))
    return out


def scan(path: pathlib.Path) -> list[tuple[int, str, str]]:
    """그 파일의 (줄번호, 동적스타일이름, 줄임속성) 목록."""
    text = path.read_text(encoding='utf-8')
    if 'stylex.create' not in text:
        return []
    lines = text.splitlines()
    out: list[tuple[int, str, str]] = []
    i = 0
    while i < len(lines):
        m = DYN_OPEN.match(lines[i])
        if not m:
            i += 1
            continue
        name = m.group(1)
        args = arg_names(m.group(2))
        depth = lines[i].count('{') - lines[i].count('}')
        j = i + 1
        while j < len(lines) and depth > 0:
            line = lines[j]
            p = PROP.match(line)
            #   ★ **인자를 쓰는** 줄임만 센다. 값이 상수면 StyleX 가 정적 규칙으로
            #     컴파일하므로 안 사라진다(실측: `borderRadius: 'var(--radius-element)'`).
            if (p and p.group(1) in SHORTHANDS
                    and any(re.search(r'\b' + re.escape(a) + r'\b', p.group(2)) for a in args)
                    and ALLOW not in line and ALLOW not in lines[j - 1]):
                out.append((j + 1, name, p.group(1)))
            depth += line.count('{') - line.count('}')
            j += 1
        i = j
    return out


def main(argv: list[str]) -> int:
    plant = '--plant' in argv
    files = sorted(
        p for d in ('app', 'src') for p in (APP / d).rglob('*.ts*')
        if p.is_file() and 'node_modules' not in p.parts
    )
    bad: list[str] = []
    for p in files:
        for line, name, prop in scan(p):
            rel = p.relative_to(APP.parent.parent).as_posix()
            bad.append(f'{rel}:{line}  `{name}` 안의 **{prop}** — 줄임이라 규칙이 안 찍힌다')
        for line, name, arg in scan_undef(p):
            rel = p.relative_to(APP.parent.parent).as_posix()
            bad.append(f'{rel}:{line}  `{name}` 의 인자 **{arg}** — '
                       f'`undefined` 가 들어가면 styleq 가 던진다 ⇒ `string | null` 로 받고 '
                       f'부르는 쪽에서 `?? null`')

    if plant:
        #   심은 결함에 빨개지나. 초록은 아무것도 증명하지 않는다.
        sample = "  x: (c: string) => ({\n    background: c,\n    borderRadius: '2px',\n  }),\n"
        found = scan_text(sample)
        print('심기 — 줄임 `background` 를 넣었다:',
              '✓ 잡았다' if found else '✗ **못 잡았다**')
        return 0 if found else 1

    if bad:
        #   ★ 규칙이 **둘**이므로 머리글과 조언도 둘이다. 하나로 뭉치면 「줄임이라
        #     사라진다」라고 적힌 자리에 `undefined` 결함이 실려 나가고, 읽는 사람이
        #     **엉뚱한 수리**를 한다 — 낱개 속성으로 쪼개도 styleq 는 여전히 던진다.
        #     맞게 잡고 틀리게 일러 주는 자는 안 잡는 자보다 나쁘다.
        short = [b for b in bad if '줄임이라' in b]
        undef = [b for b in bad if 'styleq' in b]
        if short:
            print('✗ 동적 StyleX 에 줄임 속성 — 그 선언은 **조용히 사라진다**')
            for b in short:
                print('   ', b)
            print('  ⇒ 낱개로 적어라: background → backgroundColor · '
                  'padding → paddingBlock/Inline …')
        if undef:
            print('✗ 동적 StyleX 가 **`undefined` 를 받는다** — styleq 가 던진다')
            for b in undef:
                print('   ', b)
            print('  ⇒ 타입을 `string | null` 로 못 박고 부르는 쪽에서 `?? null` 을 준다.')
        print('  정말 필요하면 그 줄 위에 `dyn-style-ok: <까닭>` 을 적는다.')
        return 1
    print(f'✓ 동적 StyleX — 줄임 속성 0 · `undefined` 인자 0 (파일 {len(files)})')
    return 0


def scan_text(text: str) -> list[tuple[int, str, str]]:
    """`scan` 과 같은 일을 글자에 — 심기 시험용."""
    import tempfile
    with tempfile.NamedTemporaryFile('w', suffix='.tsx', delete=False, encoding='utf-8') as f:
        f.write('stylex.create({\n' + text + '})\n')
        tmp = pathlib.Path(f.name)
    try:
        return scan(tmp)
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
