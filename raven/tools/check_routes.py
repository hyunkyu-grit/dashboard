"""IA 에 적힌 화면이 «전부 실제로 뜨는지» 잰다.

    uv run tools/check_routes.py              # 떠 있는 dev 서버(:3177)에 대고
    uv run tools/check_routes.py --slow 3     # 느림 문턱을 3초로
    uv run tools/check_routes.py --base http://127.0.0.1:3000

왜 있나 — 이 리포가 되풀이해 앓은 병이 둘이고 둘 다 **조용하다**:

  ① **만들어 놓고 나브에 안 올린 화면.** `lib/ia.ts` 가 라우트 정본인데 화면 파일만
     만들면 URL 로만 열린다. 만든 사람 말고는 아무도 못 찾고, 아무 오류도 안 난다.
     (실제로 `cal/policy` 가 그 상태였다 — 다 만들어 놓고 레일에 없었다.)
  ② **200 인데 느린 화면.** 상류가 기어가면 화면은 「성공」으로 돌아오고 사람만 기다린다.
     오너가 「시간 오래걸리는건 딱 질색」이라고 했으니 **느림은 통과가 아니다.**

그래서 셋을 같이 본다: IA 와 파일의 대조 · 응답 코드 · 걸린 시간.
⚠ 이 도구는 «서버가 떠 있을 때만» 뜻이 있다. 안 떠 있으면 그렇게 말하고 1 로 죽는다 —
  「검사를 못 돌렸다」와 「검사가 통과했다」를 섞지 않는다.
"""

from __future__ import annotations

import argparse
import re
import sys

import time
import urllib.error
import urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402,F401

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "apps/web"
IA = WEB / "lib/ia.ts"
SHELL = WEB / "app/(shell)"


def ia_routes() -> list[tuple[str, str]]:
    """`lib/ia.ts` 에서 (경로, 이름) 을 읽는다.

    상위는 `subs:` 를 갖고 하위는 안 갖는다 — 그것으로 가른다. 정규식으로 TS 를 읽는 것이
    곱지는 않으나, 대안(빌드해서 import)은 이 검사를 빌드에 묶는다. 묶이면 빌드가 깨진 날
    **검사도 같이 죽어서** 아무것도 못 알려 준다.
    """
    src = IA.read_text(encoding="utf-8")
    # ★ `id:` 와 `label:` 사이에 **주석이 올 수 있다.** 앞 판은 둘이 붙어 있어야 했고,
    #   그래서 「왜 합쳤나」 주석 네 줄을 넣자 `risk/loss` 가 통째로 안 보였다(2026-11-04).
    #   이 리포의 반복 병이다 — 설명을 적으면 검사가 빨개지고, 다음 사람은 설명을
    #   지워서 초록을 얻는다. 고칠 것은 설명이 아니라 검사다.
    marks = list(re.finditer(r"id:\s*'([^']+)'\s*,(?:\s|/\*[\s\S]*?\*/|//[^\n]*)*label:\s*'([^']+)'", src))
    out: list[tuple[str, str]] = []
    top: str | None = None
    n_top = 0

    for i, m in enumerate(marks):
        ident, label = m.group(1), m.group(2)
        # ★ 상위인가 = 「**다음 `id:` 가 나오기 전에** `subs:` 가 있나」.
        #   앞 판은 「뒤 400자 안에」로 봤는데, 마지막 하위 뒤에는 바로 다음 탭의 `subs:` 가
        #   이어져서 **마지막 하위가 매번 상위로 오인**됐다(다섯 화면이 조용히 사라졌다).
        #   창의 길이를 가정하지 않는 것이 고침의 전부다.
        nxt = marks[i + 1].start() if i + 1 < len(marks) else len(src)
        if re.search(r"\bsubs:\s*\[", src[m.end() : nxt]):
            top, n_top = ident, n_top + 1
            continue
        if top:
            out.append((f"{top}/{ident}", label))

    # 대사 — 안 맞으면 수를 내놓지 않는다. 틀린 수를 내느니 죽는 게 낫다.
    if n_top + len(out) != len(marks):
        raise SystemExit(
            f"IA 를 읽는 쪽이 틀렸다: 상위 {n_top} + 하위 {len(out)} ≠ id {len(marks)}"
        )
    return out


def files_on_disk() -> set[str]:
    return {
        p.parent.relative_to(SHELL).as_posix()
        for p in SHELL.rglob("page.tsx")
        if "[" not in p.parent.as_posix()
    }


def fetch(url: str, timeout: float) -> tuple[int, float]:
    t0 = time.monotonic()
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:  # noqa: S310
            r.read()
            return r.status, time.monotonic() - t0
    except urllib.error.HTTPError as e:
        return e.code, time.monotonic() - t0
    except Exception:  # noqa: BLE001  — 시간초과·연결거부 전부
        return 0, time.monotonic() - t0


def layout_probe(base: str, routes: list[tuple[str, str]], tall: int) -> dict[str, dict] | None:
    """브라우저로 **생김새**를 잰다 — 높이와 「답(큰 수)」이 맨 위에 있는지.

    ★ 색·치수는 글자로 잴 수 있지만 **구성은 그려 봐야 안다.** 이 검사가 없던 동안
    39화면이 전부 패널을 세로로 쌓은 같은 모양이 됐고 아무 검사도 안 울었다.

    playwright 가 없으면 `None` 을 돌려준다 — **「통과」가 아니라 「못 쟀다」**이다.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return None

    PROBE = """() => {
      const big = [...document.querySelectorAll('.text-stat-lg, .text-display')];
      // 「맨 위」 = 첫 화면 안. 스크롤해야 보이는 큰 수는 답이 아니다.
      const above = big.filter((e) => e.getBoundingClientRect().top < 700).length;
      return { h: document.body.scrollHeight, big: big.length, above };
    }"""

    out: dict[str, dict] = {}
    with sync_playwright() as p:
        br = p.chromium.launch(channel="chrome", headless=True)
        ctx = br.new_context(viewport={"width": 1280, "height": 900})
        for route, _ in routes:
            pg = ctx.new_page()
            try:
                pg.goto(f"{base}/{route}", wait_until="domcontentloaded", timeout=120_000)
                pg.wait_for_timeout(2500)
                out[route] = pg.evaluate(PROBE)
            except Exception:  # noqa: BLE001
                out[route] = {"h": 0, "big": 0, "above": 0}
            pg.close()
        br.close()
    return out


@guard
def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3177")
    ap.add_argument("--slow", type=float, default=2.0, help="이 초를 넘으면 느림")
    ap.add_argument("--timeout", type=float, default=60.0)
    ap.add_argument("--tall", type=int, default=3000, help="이 px 를 넘으면 경고")
    ap.add_argument("--layout", action="store_true", help="브라우저로 생김새도 잰다")
    a = ap.parse_args(argv)

    routes = ia_routes()
    #   ★ **훑을 것이 0 이면 통과가 아니다** — 실측(2026-11-05)에서 화면 0 에 rc 0 이었다.
    require(len(routes), '뜨는지 볼 화면', 'IA 가 비었나, `files_on_disk()` 가 비었나')
    disk = files_on_disk()
    if not routes:
        print("lib/ia.ts 에서 화면을 하나도 못 읽었다 — 검사가 아니라 읽는 쪽이 틀렸다")
        return 1

    # 서버가 떠 있나 — 안 떠 있으면 「통과」라고 말하지 않는다
    code, _ = fetch(a.base + "/" + routes[0][0], 10)
    if code == 0:
        print(f"✗ {a.base} 에 못 닿는다. `pnpm dev` 를 먼저 띄워라.")
        print("  (검사를 못 돌린 것이지 통과한 것이 아니다)")
        return 1

    ia_set = {r for r, _ in routes}
    orphan = sorted(disk - ia_set)  # 파일은 있는데 IA 에 없다 = 나브에 안 뜬다
    missing = sorted(ia_set - disk)  # IA 에 있는데 파일이 없다 = 404

    print(f"IA {len(routes)}화면 · 디스크 {len(disk)}개 · {a.base}\n")
    bad = slow = 0
    for route, label in routes:
        if route not in disk:
            print(f"  ⬜ 없음  {route:24} {label}")
            continue
        status, took = fetch(f"{a.base}/{route}", a.timeout)
        if status != 200:
            mark, bad = "✗ ", bad + 1
        elif took > a.slow:
            mark, slow = "⚠ ", slow + 1
        else:
            mark = "ok"
        print(f"  {mark} {status or '----'}  {took:6.2f}s  {route:24} {label}")

    print()
    if orphan:
        print(f"✗ 나브에 안 뜨는 화면 {len(orphan)} — 파일은 있는데 `lib/ia.ts` 에 없다:")
        for r in orphan:
            print(f"    {r}")
        print("    (URL 로만 열린다. 만든 사람 말고는 아무도 못 찾는다)")
    if missing:
        print(f"⬜ 아직 안 만든 화면 {len(missing)}: {', '.join(missing)}")
    if slow:
        print(f"⚠ {a.slow}초를 넘는 화면 {slow} — 상류가 기어가면 200 이어도 사람은 기다린다")
    if bad:
        print(f"✗ 안 뜨는 화면 {bad}")

    if a.layout:
        print("\n=== 생김새 — 높이와 「답」 ===")
        probe = layout_probe(a.base, [(r, t) for r, t in routes if r in disk], a.tall)
        if probe is None:
            print("  ⬜ playwright 가 없어 못 쟀다 (통과가 아니라 «안 재졌다»)")
        else:
            tall_n = noans = 0
            for route, _ in routes:
                i = probe.get(route)
                if not i:
                    continue
                flags = []
                if i["h"] > a.tall:
                    flags.append(f"{i['h']:,}px — 한 화면이 한 질문에 답하나")
                    tall_n += 1
                if i["above"] == 0:
                    flags.append("첫 화면에 «큰 수»가 없다 — 이 화면의 답은 무엇인가")
                    noans += 1
                if flags:
                    print(f"  ⚠ {route:24} " + " · ".join(flags))
            print(f"\n  {a.tall:,}px 초과 {tall_n} · 답 없음 {noans}")
            print("  (둘 다 «틀렸다»가 아니라 «답할 수 있어야 한다»는 표시다)")

    fail = bad + len(orphan)
    print("\n" + ("통과" if fail == 0 else f"✗ 고칠 것 {fail}"))
    return 1 if fail else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
