# -*- coding: utf-8 -*-
"""모든 화면을 **1920×1080** 으로 찍고(전·후), 두 꼬리표를 **픽셀로 대조**한다.

    python tools/shots1920.py --tag before            # 찍는다 → reports/screens1920/before/
    python tools/shots1920.py --tag after
    python tools/shots1920.py --diff before after     # 다른 화면만 적는다

왜 — 래퍼(Panel·DenseTable·Columns)를 바꾼 뒤 「눈에 띄는 변화가 없나」를 사람이 50화면
돌며 보면 스무 번째에서 놓친다. 같은 폭·같은 자료로 찍어 **다른 픽셀 비율**을 센다.
⚠ 자료가 사이에 바뀌면(덤프) 수가 달라져 거짓 양성이 난다 — 전·후를 **한 세션 안에서** 찍는다.
"""
from __future__ import annotations

import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / 'tools'))
from check_screens import routes  # noqa: E402

#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'tools'))
import gate_session  # noqa: E402,F401

#   ★★★ **박아 둔 `:3179` 를 걷었다** [2026-11-30 RAVEN S1]. 그 수는 **본 체크아웃**의
#     서버이고, 워크트리에서 이 자를 부르면 **남의 트리를 찍어** 전·후 비교가 뜻을 잃는다
#     (그 일이 2026-11-30 에 세 번 났다). 주소는 `tools/target.py` 한 자리에서 오고,
#     찍기 **전에** 서버가 제 트리를 서빙하는지 **대사한다** — 틀리면 안 찍는다.
OUT = HERE.parent.parent / 'reports' / 'screens1920'


def fname(route: str) -> str:
    return route.replace('/', '_').replace('?', '_').replace('=', '-') + '.png'


def shoot(tag: str, only: str | None = None, width: int = 1920, height: int = 1080,
          base: str | None = None, out: pathlib.Path | None = None) -> int:
    import target  # noqa: PLC0415 — `sys.path` 가 위에서 깔린다
    BASE = target.resolve_base(base)
    target.require_target(BASE, who='shots1920')
    print(f'  과녁 {BASE} — 이 트리를 서빙한다', flush=True)
    #   `--out` 은 **다른 폴더에 찍을 때**다 — S5 의 전·후는 `docs/rebuild/{before,after}/<탭>/`
    #   에 쌓인다(오너가 탭마다 되돌릴지 고르는 자리이고 `reports/` 가 아니다).
    d = (out or OUT) / tag
    d.mkdir(parents=True, exist_ok=True)
    rs = [r for r in routes() if not r.startswith('docs/')]
    #   한 화면만 고친 판에서 75장을 두 번 찍지 않는다 — 꼬리표 폴더는 그 화면만 담는다.
    if only:
        #   ★ 여럿을 받는다 [OWNER 2026-12-08] — 항목 하나가 화면 둘을 가질 수 있다.
        pres = [only] if isinstance(only, str) else list(only)
        rs = [r for r in rs if any(r.startswith(pr) for pr in pres)]
        if not rs:
            print(f'--only {only} 에 맞는 화면이 없다')
            return 2
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': width, 'height': height})
        for r in rs:
            pg.goto(f'{BASE}/{r}', wait_until='networkidle')
            pg.wait_for_timeout(500)
            pg.screenshot(path=str(d / fname(r)))
        b.close()
    print(f'{len(rs)}장 → {d}')
    return 0


def diff(a: str, b: str) -> int:
    from PIL import Image, ImageChops
    da, db = OUT / a, OUT / b
    rows = []
    for fa in sorted(da.glob('*.png')):
        fb = db / fa.name
        if not fb.exists():
            rows.append((fa.name, 'after 없음'))
            continue
        ia, ib = Image.open(fa).convert('RGB'), Image.open(fb).convert('RGB')
        if ia.size != ib.size:
            rows.append((fa.name, f'크기 다름 {ia.size}→{ib.size}'))
            continue
        bbox = ImageChops.difference(ia, ib).getbbox()
        if bbox is None:
            continue
        #   다른 픽셀의 비율 — 상자 넓이가 아니라 **실제로 다른 점**을 센다.
        hist = ImageChops.difference(ia, ib).convert('L').point(lambda v: 255 if v > 16 else 0).histogram()
        changed = hist[255]
        total = ia.size[0] * ia.size[1]
        rows.append((fa.name, f'{changed / total * 100:.2f}% 다름 · 상자 {bbox}'))
    print(f'화면 {len(list(da.glob("*.png")))} · 다른 화면 {len(rows)}')
    for n, why in rows:
        print(f'  {n:40s} {why}')
    return 0


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--tag')
    ap.add_argument('--diff', nargs=2, metavar=('BEFORE', 'AFTER'))
    ap.add_argument('--only', nargs='*', default=None,
                    help='이 글자들로 시작하는 화면만 찍는다 (여럿 가능 · 항목별 확인용)')
    #   1440×810 도 봐야 한다 — 꼬리표를 따로 주어 두 폭이 안 섞이게 한다.
    ap.add_argument('--width', type=int, default=1920)
    ap.add_argument('--height', type=int, default=1080)
    #   ★ 주소를 **손으로도** 줄 수 있다. 안 주면 `tools/target.py` 가 환경 → 이 트리의
    #     한 수 순으로 고른다. 어느 쪽이든 **찍기 전에 과녁을 대사한다.**
    ap.add_argument('--base', default=None,
                    help='잴 주소. 생략하면 환경변수 → 이 워크트리의 한 포트')
    ap.add_argument('--out', default=None,
                    help='찍을 폴더의 뿌리. 생략하면 reports/screens1920')
    a = ap.parse_args(argv)
    if a.diff:
        return diff(*a.diff)
    if not a.tag:
        ap.error('--tag 또는 --diff')
    return shoot(a.tag, a.only, a.width, a.height, a.base,
                 pathlib.Path(a.out) if a.out else None)


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
