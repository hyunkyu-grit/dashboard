# -*- coding: utf-8 -*-
"""서체 파일 옆에 **라이선스 원문이 있나** — [OWNER 2026-11-23].

    python tools/check_font_license.py

왜 있나 — 2026-11-23 에 영문(Figtree)과 한자(Noto KR/SC)를 **자급으로 돌리면서** 서체
파일을 리포에 들였다. 그때 세어 보니 **서체 14 파일 가운데 라이선스가 옆에 있는 것은
`landing/` 넷뿐**이었고 나머지 열은 아무 글도 없이 들어와 있었다. OFL 1.1 은 「이 고지가
파일과 함께 다녀야 한다」를 요구한다 — 지키는 자가 없으면 다음 사람이 **또 맨몸으로**
들인다(이 리포의 되풀이되는 모양: 규칙이 글로만 있으면 안 지켜진다).

무엇을 보나 — 서체 파일이 있는 **폴더마다** 라이선스 글이 하나라도 있나. 파일마다가
아니라 폴더마다인 까닭은 OFL 이 「함께 배포되는 고지」를 말하기 때문이고, 한자 조각처럼
**한 집안이 127 파일**인 자리에서 파일마다 두면 쓸모보다 소음이 크다.

⚠ 이 자는 **글자를 안 읽는다** — 「OFL 이라고 적혀 있나」까지만 본다. 어느 라이선스가
  맞는지는 사람이 정한다(그 판단을 코드가 흉내 내면 틀린 날 조용하다).
"""
from __future__ import annotations

import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT_EXT = {'.woff2', '.woff', '.otf', '.ttf', '.ttc'}
SKIP = {'node_modules', '.next', '.next-prod', '.next-base', '.next-audit', '.git', '.scratch'}
#   라이선스로 쳐 주는 이름 — 글자를 안 읽고 **이름**으로 가른다.
LIC_HINTS = ('ofl', 'licen', 'copying', 'notice')


def is_license(p: pathlib.Path) -> bool:
    n = p.name.lower()
    return p.is_file() and any(h in n for h in LIC_HINTS)


def main() -> int:
    homes: dict[pathlib.Path, list[pathlib.Path]] = {}
    for p in ROOT.rglob('*'):
        if p.suffix.lower() not in FONT_EXT or not p.is_file():
            continue
        if any(part in SKIP for part in p.parts):
            continue
        homes.setdefault(p.parent, []).append(p)

    if not homes:
        print('STOP 서체 파일을 하나도 못 찾았다 — 자가 눈이 멀었다')
        return 2

    bad: list[tuple[pathlib.Path, int]] = []
    print(f'서체가 있는 폴더 {len(homes)}')
    for d in sorted(homes):
        fonts = homes[d]
        lic = [x for x in d.iterdir() if is_license(x)]
        rel = d.relative_to(ROOT).as_posix()
        if lic:
            print(f'  OK   {rel}  서체 {len(fonts):>3} · {", ".join(sorted(x.name for x in lic))}')
        else:
            print(f'  ⛔   {rel}  서체 {len(fonts):>3} · **라이선스 글이 없다**')
            bad.append((d, len(fonts)))

    if bad:
        print()
        print('⛔ 라이선스 글 없이 들어온 서체가 있다. OFL 1.1 은 고지가 파일과 **함께**')
        print('   다니기를 요구한다 — 그 집안의 원문을 같은 폴더에 두어라(옮겨 적지 말고 받아서).')
        for d, n in bad:
            print(f'   · {d.relative_to(ROOT).as_posix()} ({n} 파일)')
        return 1
    print('\n✓ 모든 서체 폴더에 라이선스 글이 있다')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
