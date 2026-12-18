"""화면마다 **무엇이 안 되는지**를 긁어 모은다.

    uv run tools/check_gaps.py           # 요약
    uv run tools/check_gaps.py --full    # 항목 전부

왜 있나 — 「뭐가 안 되지?」를 물을 때마다 사람이 기억으로 세고 있었고 **셀 때마다 수가
달랐다.** 그래서 기계가 센다.

세는 것 넷:
  ① **빈 상태** — `EmptyState` 가 뜬 자리. 종류마다 뜻이 다르다
       아직 짓지 않은 화면 / 자료가 모이면 / 원천에 닿지 못함 / 해당 자료 없음 / 아직 판정 전
  ② **빠진 항목** — 덤프가 싣는 `absent[]`. **화면이 아니라 파일에서 읽는다**
  ③ **닿을 수 없는 자리** — 패널은 있는데 여는 길이 없는 것(예: 종목을 못 고르면 호가 사다리가 영영 빔)
  ④ **낡은 자료** — 「자료가 낡았습니다」 또는 기준일이 오래된 것

★★★ **②의 원천이 2026-11-09 에 화면에서 덤프로 바뀌었다.** [OWNER 2026-11-09] 「할 일
  목록은 **화면에서 빼고 문서로만**」으로 접기 패널이 UI 에서 전부 나갔다 — 그 전까지 ②는
  DOM 에서 패널 제목을 찾아 `<li>` 를 셌으므로, 패널이 나가는 순간 **조용히 0** 을 셌을
  자리다. 이 리포에서 가장 비싼 결함의 모양(「아무것도 실패조차 안 하는 고장」)이다.
  ⇒ 이제 `apps/web/public/data/*.json` 의 `absent[]` 를 직접 읽는다. 화면이 안 그려도 센다.

⚠ ②는 **결함이 아니다.** 빠진 것을 적어 두는 것은 잘한 일이다 — 다만 **모아 놓고 보면
  할 일 목록**이 된다. 그래서 ①③과 따로 센다. 글은 `docs/GAPS.md` 가 가리킨다.
⚠ 「0」과 「아직 못 잰다」를 섞지 않는다 — 읽었는데 빈 덤프(0)와 **못 읽은 덤프**(모름)를
  따로 센다.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」
from check_routes import files_on_disk, ia_routes  # noqa: E402

import pathlib
#   ★ [R1] 관문 세션 — 로그인 뒤를 긁고, **로그인 화면에 닿으면 터진다.**
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_session  # noqa: E402,F401

#  ★★★ 2026-11-04 — **글자가 아니라 «종류»로 센다.**
#
#  앞 판은 화면에 뜨는 제목 문장(「자료가 모이면 엽니다」…)을 열쇠로 썼다. 그 문구는
#  `.claude/rules/frontend.md` 가 ⛔ 보기로 못 박은 말투라 고쳐야 했는데, 고치는 순간
#  **이 도구가 조용히 0 을 세게 된다** — 이 리포가 되풀이해 앓은 「재는 쪽이 틀렸다」다.
#  ⇒ `components/EmptyState.tsx` 가 상자에 `data-empty-kind` 를 붙인다. 그건 **식별자**라
#    말투가 바뀌어도 안 바뀐다. 제목 글자는 사람이 읽는 것이고 도구는 안 본다.
EMPTY_KINDS = {
    "not-built": "안 지음",
    "soon": "자료 대기",
    "source-down": "원천 끊김",
    "no-data": "자료 없음",
    "not-computed": "판정 전",
    "stale": "낡음",
}

PROBE = """() => {
  // ★ innerText 가 아니라 textContent — 접힌 <details> 안은 innerText 가 빈 글자다.
  //   계보 패널 56곳을 접어 놓고 innerText 로 재면 「못 그리는 것 0」이 나온다(실제로 그랬다).
  const txt = (e) => (e.textContent || '').trim().replace(/\\s+/g, ' ');
  const KINDS = %s;

  // ① 빈 상태 — `EmptyState` 상자가 **스스로 종류를 말한다**(`data-empty-kind`).
  //    제목 글자로 찾던 앞 판은 말투를 고치는 순간 0 을 세게 돼 있었다.
  const empties = [];
  for (const el of document.querySelectorAll('[data-empty-kind]')) {
    const kind = el.getAttribute('data-empty-kind');
    if (!KINDS.includes(kind)) continue;          // 모르는 종류는 지어내지 않는다
    const head = el.querySelector('.text-strong');
    const title = head ? txt(head) : '';
    const detail = txt(el).replace(title, '').trim().slice(0, 160);
    // 접힌 계보 안의 빈 상태는 따로 센다 — 보이는 것과 접힌 것은 무게가 다르다
    const folded = !!el.closest('details:not([open])');
    empties.push({ kind, title, detail, folded });
  }

  // ② 는 **여기서 안 센다** — 덤프 파일에서 읽는다(파이썬 쪽 `read_absent`).
  //    화면에서 세던 앞 판은 패널이 UI 에서 나가는 순간 조용히 0 을 셌다.

  // ③ 패널은 있는데 수도 행도 0 이고 빈 상태만 든 자리
  const hollow = [];
  for (const el of document.querySelectorAll('section, details')) {
    const head = el.querySelector('summary, header, h2');
    if (!head) continue;
    const nums = [...el.querySelectorAll('.sr-num, .sr-tnum')].filter((e) => /[0-9]/.test(e.textContent || '')).length;
    const rows = el.querySelectorAll('tbody tr').length;
    const hasEmpty = !!el.querySelector('[data-empty-kind]');
    if (nums === 0 && rows === 0 && hasEmpty) hollow.push(txt(head).slice(0, 60));
  }

  return { empties, hollow,
           panels: document.querySelectorAll('section, details').length };
}""" % json.dumps(list(EMPTY_KINDS), ensure_ascii=False)

#  ── ② 빠진 항목은 **덤프에서** 읽는다 ────────────────────────────────────────
#  파일 → 화면 주인의 정본은 `apps/web/lib/today.ts::GAP_OWNERS` 다. 여기서 그 표를
#  베끼면 같은 사실이 두 자리에 서고 한 자리는 반드시 낡는다 ⇒ **파일 이름으로 보고**하고
#  화면 짝은 그 표가 말한다(`guards/gap-owners.test.ts` 가 라우트와 대사한다).
DUMP_DIR = HERE.parent / "apps" / "web" / "public" / "data"


def read_absent(dump_dir: Path) -> tuple[dict[str, list[str]], list[str], list[str]]:
    """`absent[]` 를 덤프에서 긁는다 → (파일별 항목, 빈 덤프, 못 읽은 덤프).

    「빈 덤프」는 **0** 이고 「못 읽은 덤프」는 **모름**이다 — 섞지 않는다.
    """
    rows: dict[str, list[str]] = {}
    clean: list[str] = []
    unread: list[str] = []
    for path in sorted(dump_dir.glob("*.json")):
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            unread.append(path.name)
            continue
        if not isinstance(doc, dict) or "absent" not in doc:
            continue  # 이 덤프는 그 칸을 애초에 안 싣는다 — 0 도 모름도 아니다
        ab = doc.get("absent")
        if not isinstance(ab, list) or len(ab) == 0:
            clean.append(path.name)
            continue
        items: list[str] = []
        for g in ab:
            if isinstance(g, dict) and isinstance(g.get("label"), str):
                why = g.get("reason") if isinstance(g.get("reason"), str) else ""
                items.append(f"{g['label']}{' — ' + why if why else ''}")
        if items:
            rows[path.name] = items
        else:
            clean.append(path.name)
    return rows, clean, unread


@guard
def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3177")
    ap.add_argument("--full", action="store_true")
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
    out: dict[str, dict] = {}

    with sync_playwright() as p:
        br = p.chromium.launch(channel="chrome", headless=True)
        ctx = br.new_context(viewport={"width": 1440, "height": 1000})
        for route, title in routes:
            pg = ctx.new_page()
            try:
                pg.goto(f"{a.base}/{route}", wait_until="domcontentloaded", timeout=120_000)
                pg.wait_for_timeout(3000)
                out[route] = {"title": title, **pg.evaluate(PROBE)}
            except Exception as e:  # noqa: BLE001
                out[route] = {"title": title, "error": str(e)[:70]}
            pg.close()
        br.close()

    # ── 종류별 집계 ────────────────────────────────────────────────────────
    kinds: dict[str, list[str]] = {v: [] for v in EMPTY_KINDS.values()}
    n_hollow = 0
    print(f"{'=' * 72}\n화면 {len(routes)}개 전수\n{'=' * 72}")
    for route, r in out.items():
        if "error" in r:
            print(f"  ✗ {route:24} 못 열었다 — {r['error']}")
            continue
        for e in r["empties"]:
            tag = " (접힘)" if e.get("folded") else ""
            kinds[EMPTY_KINDS[e["kind"]]].append(f"{route}{tag} — {e['detail'][:70]}")
        n_hollow += len(r["hollow"])
        if a.full and (r["empties"] or r["hollow"]):
            print(f"\n[{route}] {r['title']}")
            for e in r["empties"]:
                print(f"    ✗ {EMPTY_KINDS[e['kind']]:8} {e['detail'][:90]}")
            for h in r["hollow"]:
                print(f"    ⬜ 빈 패널  {h}")

    print("\n── 빈 상태 종류별 ──")
    for k, items in kinds.items():
        if not items:
            continue
        print(f"  {k:8} {len(items):>3}곳")
        for it in items[: (99 if a.full else 4)]:
            print(f"      {it}")
        if not a.full and len(items) > 4:
            print(f"      … 그 밖 {len(items) - 4}곳 (`--full` 로 전부)")

    # ── ② 덤프가 싣는 빠진 항목 ──────────────────────────────────────────────
    absent, clean, unread = read_absent(DUMP_DIR)
    n_gaps = sum(len(v) for v in absent.values())
    print(f"\n── 덤프가 싣는 빠진 항목 {n_gaps}항목 / 덤프 {len(absent)}개 ──")
    print("   (결함이 아니라 **할 일 목록**이다 — 글은 `docs/GAPS.md` · `--full` 로 전부)")
    print(f"   빠진 것 없는 덤프 {len(clean)}개 · 못 읽은 덤프 {len(unread)}개", end="")
    print(f" — {' · '.join(unread)}" if unread else "")
    if a.full:
        for file, items in absent.items():
            print(f"\n  [{file}]")
            for g in items:
                print(f"      · {g[:110]}")

    (HERE.parent / "gaps.json").write_text(
        json.dumps(
            {"screens": out, "absent": absent, "absent_clean": clean, "absent_unread": unread},
            ensure_ascii=False,
            indent=1,
        ),
        encoding="utf-8",
    )

    print(f"\n내용이 0 인 패널 {n_hollow}곳 · 자세한 것은 `argus/gaps.json`")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
