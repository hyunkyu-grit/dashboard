"""`lib/ia.ts` 의 `status` 를 **화면이 실제로 하는 일**에서 읽어 고친다.

    uv run tools/sync_status.py           # 무엇을 고칠지 보여만 준다
    uv run tools/sync_status.py --write   # 고친다

`check_status.py` 가 어긋남을 **찾고**, 이것이 **고친다**. 둘을 가른 까닭:
검사기가 스스로 고치면 **틀린 쪽으로 맞출 수 있다** — 재는 쪽이 틀렸을 때 코드를 거기
맞춰 버리면 결함이 영구히 초록이 된다. 실제로 이 검사기는 **첫 판이 틀렸다**(「못 그리는
것」을 적어 둔 화면을 전부 partial 로 셌다). 그때 자동으로 고쳤으면 22화면의 배지가
한꺼번에 틀어졌을 것이다.

⇒ 규율: **고치기 전에 사람이 목록을 본다.** `--write` 없이 돌면 보여만 준다.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」
import check_status as cs  # noqa: E402
from check_routes import files_on_disk, ia_routes  # noqa: E402

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402,F401

IA = HERE.parent / "apps/web/lib/ia.ts"


def measure(base: str) -> dict[str, str]:
    from playwright.sync_api import sync_playwright

    out: dict[str, str] = {}
    routes = [(r, t) for r, t in ia_routes() if r in files_on_disk()]
    #   ★ **훑을 것이 0 이면 통과가 아니다** — 실측(2026-11-05)에서 이 검사는
    #     화면 0 에 rc 0 을 돌려줬다. 아래 고리는 비면 조용히 지나간다.
    require(len(routes), '잴 화면')
    with sync_playwright() as p:
        br = p.chromium.launch(channel="chrome", headless=True)
        ctx = br.new_context(viewport={"width": 1280, "height": 900})
        for route, _ in routes:
            pg = ctx.new_page()
            try:
                pg.goto(f"{base}/{route}", wait_until="domcontentloaded", timeout=120_000)
                pg.wait_for_timeout(2500)
                i = pg.evaluate(cs.PROBE)
            except Exception:  # noqa: BLE001
                pg.close()
                continue
            pg.close()
            if i["soon"]:
                out[route] = "soon"
            elif i["num"] == 0:
                out[route] = "empty"
            elif i["notBuilt"] or i["broken"]:
                out[route] = "partial"
            else:
                out[route] = "live"
        br.close()
    return out


@guard
def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3177")
    ap.add_argument("--write", action="store_true")
    a = ap.parse_args(argv)

    real = measure(a.base)
    if not real:
        print("✗ 한 화면도 못 쟀다 — dev 서버가 떠 있나")
        return 1
    said = cs.declared()
    src = IA.read_text(encoding="utf-8")

    # 하위 항목의 블록 범위를 잡아 그 안의 status 만 바꾼다 — 상위탭의 것을 건드리지 않게
    marks = list(re.finditer(r"id:\s*'([^']+)'\s*,\s*\n\s*label:\s*'([^']+)'", src))
    edits: list[tuple[int, int, str, str, str]] = []
    top: str | None = None
    for i, m in enumerate(marks):
        nxt = marks[i + 1].start() if i + 1 < len(marks) else len(src)
        body = src[m.end() : nxt]
        if re.search(r"\bsubs:\s*\[", body):
            top = m.group(1)
            continue
        if not top:
            continue
        route = f"{top}/{m.group(1)}"
        want = real.get(route)
        if not want or want == said.get(route):
            continue
        st = re.search(r"status:\s*'([a-z]+)'", body)
        if not st:
            print(f"  ⬜ {route} — status 줄이 없다(기본 live). 손으로 넣어라")
            continue
        edits.append((m.end() + st.start(1), m.end() + st.end(1), route, st.group(1), want))

    if not edits:
        print("고칠 것 없음 — status 가 전부 화면과 맞는다")
        return 0

    print(f"고칠 것 {len(edits)}:")
    for _, _, route, was, want in edits:
        print(f"    {route:24} '{was}' → '{want}'")

    if not a.write:
        print("\n(`--write` 를 주면 고친다. 목록을 먼저 눈으로 보라 — 재는 쪽이 틀린 적이 있다)")
        return 1

    for lo, hi, _, _, want in sorted(edits, reverse=True):  # 뒤에서부터 — 자리가 안 밀린다
        src = src[:lo] + want + src[hi:]
    IA.write_text(src, encoding="utf-8")
    print(f"\n{len(edits)}곳 고쳤다")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
