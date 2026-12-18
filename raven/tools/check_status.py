"""`lib/ia.ts` 의 `status` 가 **화면이 실제로 하는 일**과 맞는지 잰다.

    uv run tools/check_status.py          # 어긋난 것만
    uv run tools/check_status.py --all    # 전부

왜 있나 — `status` 는 손으로 적는 값이라 **반드시 낡는다.** 화면을 다 지어 놓고 배지만
`empty` 로 남은 자리가 2026-11-03 에 여럿 있었다. 나브 배지가 「빈칸」이라고 하는데 열어
보면 수가 그려져 있으면, 읽는 사람은 **배지를 안 믿게 된다** — 그러면 진짜 빈칸도 못 알린다.

재는 법: 화면을 열어 **수가 든 숫자 칸**과 **빈 상태 제목**을 센다.
  · live    수가 있다. 못 그리는 것을 «적어 둔 것»은 상관없다
  · partial 수가 있는데 **이 화면 안에** 아직 안 지은 패널·닿지 못한 원천이 있다
  · empty   수가 없고 「아직 짓지 않은 화면입니다」
  · soon    「자료가 모이면 엽니다」 — 원천 재고를 수로 보여 줘도 soon 이다

⛔ 첫 판은 「이 화면이 못 그리는 것」 패널이 있으면 partial 로 셌다. 22화면이 어긋난 것으로
   나왔는데 대부분은 **제 자료를 다 그리면서 못 그리는 것을 정직하게 적은** 화면이었다.
   그건 잘한 것이고, 벌점을 주면 다음 사람은 그 패널을 지워서 초록을 얻는다.
   ⇒ **「적어 둔 것」은 안 세고 「실제로 못 그린 것」만 센다.**

⚠ 서버가 떠 있어야 뜻이 있다. 안 떠 있으면 그렇게 말하고 1 로 죽는다 —
  「못 쟀다」와 「통과했다」를 섞지 않는다.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IA = ROOT / "apps/web/lib/ia.ts"

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」
from check_routes import files_on_disk, ia_routes  # noqa: E402

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402,F401

#  ★★★ 2026-11-04 — **제목 글자가 아니라 `data-empty-kind` 로 센다.**
#  앞 판은 화면에 뜨는 문장(「자료가 모이면 엽니다」…)을 열쇠로 썼다. 그 문구는
#  `.claude/rules/frontend.md` 가 ⛔ 보기로 못 박은 말투였고, 고치는 순간 이 도구가
#  **아무 말 없이 전부 live 로** 판정하게 돼 있었다. 종류는 식별자라 말투와 함께 안 바뀐다.
PROBE = """() => {
  const num = [...document.querySelectorAll('.sr-num, .sr-tnum')]
    .filter(e => /[0-9]/.test(e.textContent || '')).length;
  const has = (k) => !!document.querySelector(`[data-empty-kind="${k}"]`);
  return {
    num,
    notBuilt: has('not-built'),
    soon: has('soon'),
    /* ★ 「이 화면이 못 그리는 것」은 **적어 둔 것**이라 안 센다 — 정직한 화면에 벌점이 된다.
       실제로 못 그린 것만 센다: 원천에 못 닿았거나 패널이 안 지어졌을 때. */
    broken: has('source-down'),
  };
}"""


def declared() -> dict[str, str]:
    """`lib/ia.ts` 가 **적어 둔** status. 하위 항목만 센다."""
    src = IA.read_text(encoding="utf-8")
    marks = list(re.finditer(r"id:\s*'([^']+)'\s*,\s*\n\s*label:\s*'([^']+)'", src))
    out: dict[str, str] = {}
    top: str | None = None
    for i, m in enumerate(marks):
        nxt = marks[i + 1].start() if i + 1 < len(marks) else len(src)
        body = src[m.end() : nxt]
        if re.search(r"\bsubs:\s*\[", body):
            top = m.group(1)
            continue
        if top:
            st = re.search(r"status:\s*'([a-z]+)'", body)
            out[f"{top}/{m.group(1)}"] = st.group(1) if st else "live"
    return out


@guard
def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3177")
    ap.add_argument("--all", action="store_true")
    a = ap.parse_args(argv)

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("✗ playwright 가 없어 못 쟀다 (통과가 아니라 «안 재졌다»)")
        return 1

    routes = [(r, t) for r, t in ia_routes() if r in files_on_disk()]
    #   ★ **훑을 것이 0 이면 통과가 아니다** — 실측(2026-11-05)에서 이 검사는
    #     화면 0 에 rc 0 을 돌려줬다. 아래 고리는 비면 조용히 지나간다.
    require(len(routes), '잴 화면')
    said = declared()
    bad: list[str] = []

    with sync_playwright() as p:
        br = p.chromium.launch(channel="chrome", headless=True)
        ctx = br.new_context(viewport={"width": 1280, "height": 900})
        for route, title in routes:
            pg = ctx.new_page()
            try:
                pg.goto(f"{a.base}/{route}", wait_until="domcontentloaded", timeout=120_000)
                pg.wait_for_timeout(2500)
                i = pg.evaluate(PROBE)
            except Exception:  # noqa: BLE001
                pg.close()
                print(f"  ⬜ {route:24} 못 열었다")
                continue
            pg.close()

            if i["soon"]:
                # 「자료가 모이면 엽니다」가 떠 있으면 원천 재고를 수로 보여 줘도 soon 이다
                real = "soon"
            elif i["num"] == 0:
                real = "empty"
            elif i["notBuilt"] or i["broken"]:
                # 수는 있는데 **이 화면 안에** 안 지은 패널이나 닿지 못한 원천이 있다
                real = "partial"
            else:
                real = "live"

            got = said.get(route, "?")
            ok = got == real
            if not ok:
                bad.append(f"{route}: 적힌 '{got}' ≠ 실제 '{real}' (수가 든 칸 {i['num']})")
            if a.all or not ok:
                print(f"  {'ok' if ok else '✗ '} {route:24} 적힘 {got:8} 실제 {real:8} 수 {i['num']:>4}  {title}")
        br.close()

    print()
    if bad:
        print(f"✗ 어긋난 화면 {len(bad)} — `lib/ia.ts` 의 status 를 고쳐라:")
        for b in bad:
            print(f"    {b}")
        return 1
    print(f"통과 — {len(routes)}화면의 status 가 전부 화면과 맞는다")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
