"""이 리포가 «책임지는 사실»을 기계가 대사한다.

왜 있나: 설계문서와 토큰 파일이 같은 것을 말하는데, 둘 중 하나가 낡으면 다음 사람이
낡은 쪽을 믿고 되돌린다. 손으로 적은 사실은 반드시 낡으므로 기계에 넘긴다.

무엇을 대사하지 «않는가»: 남이 책임지는 사실(sauron-v2 의 테스트 수, 예약작업 33개의 상태)은
안 본다. 남이 고치면 여기가 빨개지는 검사는 쓸모가 없다 — 대사 대상은 이 리포의 것으로 좁힌다.

이 대사기는 **문서를 고치지 않는다.** 기계가 고치면 틀린 쪽으로 맞출 수 있다.

    python tools/verify_plan.py              # 대사
    python tools/verify_plan.py --selftest   # 검사마다 결함을 심어 빨개지는지 먼저 본다
"""

from __future__ import annotations

import json

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# 대사가 읽는 파일 — 없으면 그 자체가 실패다
FILES = {
    "direction": "apps/web/theme/direction.css",
    "motion": "apps/web/theme/motion.css",
    "globals": "apps/web/app/globals.css",
    "design": "DESIGN.md",
    "claude": "CLAUDE.md",
    "gitattributes": ".gitattributes",
    "mcp": ".mcp.json",
}

# `contrast_grid.py` 가 고른 값. 여기 적고, 아래 ②가 **다시 계산해서** 맞는지 본다.
# (적어 두기만 하면 그 수가 낡는다 — 그래서 수를 믿지 않고 다시 잰다.)
# [OWNER 2026-11-02] 「좋은 건 초록, 나쁜 건 빨강」 ⇒ 관례 스위치가 사라져 8값이 4값이 됐다.
CHOSEN = {
    "light": {"good": "#07663d", "bad": "#ab1a28"},
    "dark": {"good": "#3cc085", "bad": "#f68d95"},
}
SPACING = ["0px", "2px", "4px", "6px", "8px", "12px", "16px"]
#   [OWNER 2026-11-05 명세 §7] 고정 부품 치수 — 표머리 40 · 카드머리 36 · 단추 32 ·
#   표 한 줄 32 · 목록 한 줄 30 · 순위 타일 26. **파일 순서대로** 센다.
#   ⚠ 앞 판은 `40·32·26·22·20·18` 이었고 `globals.css` 는 **첫 커밋부터**
#     `28·32·22·20·20·18` 이었다 — 검사기와 CSS 가 **같은 커밋에서 어긋나게 태어나**
#     이 검사가 **한 번도 초록이 아니었다**. 둘을 같이 고친 날이 2026-11-05 이다.
#   ★★★ **일곱째가 2026-11-12 에 생겼다 — `--row-chip: 28px`.**
#   [OWNER 2026-11-12] 「height: 28px … if a shared size token is the cause, **add a
#   compact variant instead of changing the token globally**」. 그림 머리의 기간 탭과
#   계열 칩이 `--row-colhead`(표 머리 **40px**)를 높이로 쓰고 있었고, 그 토큰은 표 머리라
#   못 내린다(`guards/curve-section.test.ts` 가 40 을 단언한다) ⇒ 작은 변종을 따로 뒀다.
#   ⚠ 램프가 여섯에서 **일곱**이 된다. 명세 §7 을 **오너 지시가 덮은 것**이고
#     `docs/RULE_CHANGES.md` 2026-11-12 에 등록돼 있다 — 등록 없이 늘리면 안 된다.
ROWS = ["40px", "36px", "32px", "32px", "30px", "26px", "28px"]
# [OWNER 2026-11-03] 6/10 → 4/6. app.koyfin.com 을 직접 열어 재니 라운드가 **2~4px** 이었다
# — 터미널은 각지다. Valley(6·12·16 + 알약)는 개인투자자용 랜딩이라 둥글다.
#   [OWNER 2026-11-05] 패널 2 · 컨트롤 4. 앞 판은 `4·6` 을 기대했고 CSS 는 `4·4` 였다
#   (같은 값 둘이라 「둘」의 뜻도 없었다) — 역시 첫 커밋부터 어긋났다.
RADII = ["2px", "4px"]

World = dict[str, str]


def load() -> World:
    w: World = {}
    for key, rel in FILES.items():
        p = ROOT / rel
        w[key] = p.read_text(encoding="utf-8") if p.exists() else ""
    return w


# ── 색 계산 (contrast_grid 와 같은 식. 수를 옮겨 적지 않고 다시 잰다) ──────────
def _rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _mix(fg: str, pct: float, bg: str) -> str:
    f, b, p = _rgb(fg), _rgb(bg), pct / 100
    return "#%02x%02x%02x" % tuple(round(f[i] * p + b[i] * (1 - p)) for i in range(3))


def _lum(h: str) -> float:
    def ch(v: int) -> float:
        c = v / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = _rgb(h)
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def _ratio(a: str, b: str) -> float:
    la, lb = _lum(a), _lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


NEWLINE = chr(10)


def _strip_css_comments(text: str) -> str:
    """주석을 **줄 수를 지키며** 비운다.

    ★ 왜: 2026-11-03 에 검사 03 이 「표면 변수를 못 찾음」으로 빨개졌는데 변수는 멀쩡히 있었다.
    `@theme` 블록의 주석에 `span={2}` 가 들어오면서 블록 본문이 그 중괄호에서 잘렸다.
    설명을 코드로 읽은 것이고, 이 리포가 되풀이한 결함이다. **재기 전에 주석을 걷는다.**
    """
    out, i, n = [], 0, len(text)
    while i < n:
        j = text.find("/*", i)
        if j < 0:
            out.append(text[i:])
            break
        out.append(text[i:j])
        k = text.find("*/", j + 2)
        if k < 0:
            out.append(NEWLINE * text.count(NEWLINE, j))
            break
        out.append(NEWLINE * text.count(NEWLINE, j, k))  # 줄 번호는 살린다
        i = k + 2
    return "".join(out)


def _css_block(text: str, scope: str) -> str | None:
    """선택자 뒤의 블록 본문을 **괄호를 세어** 집는다 (`[^}]*` 는 중첩에서 틀린다)."""
    m = re.search(re.escape(scope) + r"\s*\{", text)
    if not m:
        return None
    depth, start = 1, m.end()
    for i in range(start, len(text)):
        c = text[i]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return text[start:i]
    return None


def _css_var(text: str, name: str, scope: str | None = None) -> str | None:
    """선택자 블록 안에서 변수 값을 꺼낸다. scope=None 이면 파일 전체 첫 등장."""
    text = _strip_css_comments(text)
    body = text
    if scope is not None:
        body = _css_block(text, scope)
        if body is None:
            return None
    m = re.search(rf"{re.escape(name)}\s*:\s*([^;]+);", body)
    return m.group(1).strip() if m else None


# ── 검사 ────────────────────────────────────────────────────────────────────
def c01_files(w: World) -> tuple[bool, str]:
    missing = [rel for key, rel in FILES.items() if not w[key]]
    return (not missing), ("없음: " + ", ".join(missing) if missing else f"{len(FILES)}개 다 있음")


def c02_direction_values(w: World) -> tuple[bool, str]:
    """direction.css 의 값이 채택안과 같은가."""
    got = {
        "light": {
            "good": _css_var(w["direction"], "--sr-good", ":root"),
            "bad": _css_var(w["direction"], "--sr-bad", ":root"),
        },
        "dark": {
            "good": _css_var(w["direction"], "--sr-good", "[data-scheme='dark']"),
            "bad": _css_var(w["direction"], "--sr-bad", "[data-scheme='dark']"),
        },
    }
    bad = [
        f"{k}/{d} {got[k][d]}≠{CHOSEN[k][d]}"
        for k in CHOSEN
        for d in ("good", "bad")
        if (got[k][d] or "").lower() != CHOSEN[k][d]
    ]
    return (not bad), ("; ".join(bad) if bad else "4값 일치")


def c03_direction_contrast(w: World) -> tuple[bool, str]:
    """★ 적힌 수를 믿지 않고 **다시 잰다.** 표면이 바뀌면 여기가 먼저 빨개진다."""
    if _ratio("#ffffff", "#000000") < 20.9:  # ⓪ 자기검사
        return False, "자기검사 실패 — 대비 계산을 믿을 수 없다"
    surf = {
        "light": {"bg": _css_var(w["globals"], "--color-bg", "@theme"),
                  "card": _css_var(w["globals"], "--color-card", "@theme"),
                  "fg": _css_var(w["globals"], "--color-fg", "@theme")},
        "dark": {"bg": _css_var(w["globals"], "--color-bg", "[data-scheme='dark']"),
                 "card": _css_var(w["globals"], "--color-card", "[data-scheme='dark']"),
                 "fg": _css_var(w["globals"], "--color-fg", "[data-scheme='dark']")},
    }
    fails = []
    for mode in ("light", "dark"):
        s = surf[mode]
        if not all(s.values()):
            return False, f"{mode} 표면 변수를 globals.css 에서 못 찾음"
        bases = {"bg": s["bg"], "card": s["card"],
                 "bg-pick": _mix(s["fg"], 5, s["bg"]), "card-pick": _mix(s["fg"], 5, s["card"])}
        # 관례 스위치가 사라져 조합이 절반이 됐다(앞 판 32칸 → 16칸).
        for d in ("good", "bad"):
            col = CHOSEN[mode][d]
            for bname, bg in bases.items():
                for kind, bgx in (("민", bg), ("틴트", _mix(col, 11, bg))):
                    r = _ratio(col, bgx)
                    if r < 4.5:
                        fails.append(f"{mode}/{d}/{bname}/{kind}={r:.2f}")
    return (not fails), (f"{len(fails)}칸 미달: " + ", ".join(fails[:3]) if fails else "16칸 전부 AA")


def c04_hex_only_in_direction(w: World) -> tuple[bool, str]:
    """방향 hex 가 direction.css **밖**에 있으면 안 된다."""
    hexes = {v[d] for v in CHOSEN.values() for d in ("good", "bad")}
    bad = []
    for key in ("globals", "motion"):
        for h in hexes:
            if h.lower() in w[key].lower():
                bad.append(f"{FILES[key]}:{h}")
    return (not bad), ("; ".join(bad) if bad else "direction.css 에만 있음")


def c05_banned_color_line(w: World) -> tuple[bool, str]:
    """`--color-line` 은 가드의 금지어다. `--color-line-strong` 은 다른 이름이라 괜찮다."""
    bad = [
        FILES[k] for k in ("globals", "direction", "motion")
        if re.search(r"--color-line\s*:", w[k])
    ]
    return (not bad), ("금지어 사용: " + ", ".join(bad) if bad else "미사용")


def c06_spacing_ramp(w: World) -> tuple[bool, str]:
    got = re.findall(r"--spacing-[\d.\\]+\s*:\s*([^;]+);", w["globals"])
    got = [g.strip() for g in got]
    if "--spacing: initial" not in w["globals"]:
        return False, "`--spacing: initial` 이 없다 — Tailwind 기본 스케일이 살아 있어 램프 밖 유틸이 생긴다"
    return (got == SPACING), (f"{got}" if got != SPACING else f"일곱뿐 {got}")


def _ramp(css: str, prefix: str) -> list[str]:
    """`--<prefix>-이름: 값;` 의 값들을 **파일 순서대로**.

    ★★★ **주석을 먼저 걷는다.** 안 걷으면 **「무엇을 지웠다」고 적은 설명문이 선언으로
      잡힌다** — 2026-11-05 에 램프를 바꾸며 그 일이 났다(지운 토큰 이름을 주석에 적었고
      07·08 이 그걸 세어 여덟·셋을 보고했다). 이 파일에는 `_no_css_comments` 가 **이미
      있었고**(머리말이 바로 그 사고를 적어 뒀다) 이 두 검사만 안 쓰고 있었다.
      ⇒ 이 리포의 되풀이 병: **규칙을 설명할수록 검사가 빨개지고, 다음 사람은 설명을 지워
        초록을 얻는다.** 고칠 것은 설명이 아니라 검사다.
    ⚠ **줄머리에 바로 오는 선언만** 센다 — 주석을 걷어도 `var(--row-body)` 같은 **사용**이
      남는데, 그건 선언이 아니다.
    """
    body = _no_css_comments(css)
    pat = rf"^[ \t]*--{prefix}-[a-z]+\s*:\s*([^;]+);"
    return [g.strip() for g in re.findall(pat, body, re.M)]


def c07_row_ramp(w: World) -> tuple[bool, str]:
    got = _ramp(w["globals"], "row")
    return (got == ROWS), (f"{got}" if got != ROWS else f"일곱뿐 {got}")


def c08_radius_ramp(w: World) -> tuple[bool, str]:
    got = _ramp(w["globals"], "radius")
    return (got == RADII), (f"{got}" if got != RADII else f"둘뿐 {got}")


def _no_css_comments(text: str) -> str:
    """`/* … */` 를 걷는다.

    ★ 이 함수가 없던 판에서 **이 검사와 `guards/no-ellipsis` 가 같은 파일에 다른 답**을
    냈다. 가드는 주석을 걷고(`guards/_source.ts::stripComments`) 여기는 안 걷어서,
    globals.css 주석에 「`truncate` 를 쓰지 마라」라고 적은 **설명**이 결함으로 잡혔다.
    둘이 갈리면 하나는 틀린 것이고, 맞는 쪽은 **설명은 동작이 아니다** 다 — desk 첫
    검증기가 정확히 반대로 해서 같은 자리에서 틀렸다.
    """
    return re.sub(r"/\*[\s\S]*?\*/", " ", text)


def c09_no_ellipsis(w: World) -> tuple[bool, str]:
    pats = [r"text-overflow\s*:", r"\btruncate\b", r"line-clamp"]
    bad = [f"{FILES[k]}:{p}" for k in ("globals", "direction", "motion")
           for p in pats if re.search(p, _no_css_comments(w[k]))]
    return (not bad), ("; ".join(bad) if bad else "말줄임 선언 0")


def c10_keep_all(w: World) -> tuple[bool, str]:
    n = len(re.findall(r"word-break\s*:\s*keep-all", w["globals"]))
    bad = re.findall(r"(?:word-break|overflow-wrap)\s*:\s*(break-all|anywhere)", w["globals"])
    if n != 1:
        return False, f"`word-break: keep-all` 이 {n}곳 — 뿌리에 **한 번**이어야 상속된다"
    return (not bad), (f"낱말 쪼개는 선언 {bad}" if bad else "뿌리 한 곳 + 쪼갬 0")


def c11_table_rules(w: World) -> tuple[bool, str]:
    need = [r"\.sr-table\s+thead\s+tr\s*\{", r"\.sr-table\s+th\s*\{", r"\.sr-table\s+td\s*\{",
            r"\.sr-tnum\s*\{", r"\.sr-num\s*\{", r"\.sr-a11y-only\s*\{"]
    miss = [p for p in need if not re.search(p, w["globals"])]
    return (not miss), (f"없는 규칙 {len(miss)}: {miss}" if miss else "표·숫자·a11y 규칙 전부")


def c12_surface_defined_twice(w: World) -> tuple[bool, str]:
    """`--sr-surface` 는 딱 두 곳 — 기본과 `aria-current`."""
    n = len(re.findall(r"--sr-surface\s*:", w["direction"]))
    has_pick = "[aria-current]" in w["direction"]
    if n != 2:
        return False, f"{n}곳에 정의됨 (둘이어야 한다)"
    return has_pick, ("기본 + aria-current" if has_pick else "`aria-current` 블록이 없다")


#: 싣는 서체. [OWNER 2026-11-02] Pretendard → Paperlogy.
FONT_WEIGHTS = ("4Regular", "5Medium", "6SemiBold", "7Bold")


def c13_font_files(w: World) -> tuple[bool, str]:
    """싣는 서체가 다 있고, 레이아웃이 그걸 «다 부르는가».

    ★ 앞 판은 `PretendardVariable.woff2` 가 **있는지만** 봤다. 서체를 갈고도 그 파일이
    남아 있어서 **틀린 것을 재고 초록을 찍었다** — 그 사이 「15/15 통과」는 서체에 대해
    아무것도 증명하지 않았다. 틀린 자리의 초록은 빨강보다 나쁘다(빨강은 사람을 부른다).

    그래서 셋을 본다:
      ① 파일이 다 있나
      ② `layout.tsx` 가 그 파일들을 다 부르나 — 파일만 있고 안 부르면 폴백으로 렌더되고
         **아무 오류도 안 난다**
      ③ 쓰지 않는 서체가 남아 있지 않나 — 미끼를 두면 반쪽 되돌림이 난다
    """
    d = ROOT / "apps/web/app/fonts"
    layout = (ROOT / "apps/web/app/layout.tsx").read_text(encoding="utf-8")

    missing = [n for n in FONT_WEIGHTS if not (d / f"Paperlogy-{n}.woff2").exists()]
    if missing:
        return False, f"파일 없음: {', '.join(missing)}"
    unused = [n for n in FONT_WEIGHTS if f"Paperlogy-{n}.woff2" not in layout]
    if unused:
        return False, f"파일은 있는데 layout.tsx 가 안 부른다: {', '.join(unused)}"
    stray = [p.name for p in d.glob("*.woff2") if not p.name.startswith("Paperlogy-")]
    if stray:
        return False, f"쓰지 않는 서체가 남아 있다(반쪽 되돌림의 씨앗): {', '.join(stray)}"

    kb = sum((d / f"Paperlogy-{n}.woff2").stat().st_size for n in FONT_WEIGHTS) / 1024
    return True, f"중량 {len(FONT_WEIGHTS)}종 {kb:,.0f}KB · layout 이 넷 다 부름"


def c14_no_local_font(w: World) -> tuple[bool, str]:
    """`local()` 은 금지 — 이 PC 에 없는 서체를 `local()` 로 부르면 전부 미스 나고
    **조용히 Malgun 으로** 렌더된 전력이 있다. Malgun 은 중량이 셋뿐이라 위계가 무너진다.

    ★ 이 검사가 한 번 **제 설명에 걸렸다.** `layout.tsx` 주석의 「`local()` 을 안 쓴다」를
    사용으로 세서 FAIL 을 찍었다. 규칙을 적어 둘수록 빨개지는 검사는, 다음 사람에게
    「설명을 지우면 초록이 된다」를 가르친다 — 정확히 거꾸로다. 같은 날 09 도 같은 병이었다.

    그래서 **쓰일 때의 모양**만 집는다:
      · CSS — 주석을 걷고 본다(`@font-face` 의 `src: local(...)`).
      · TS  — JS 에서 `local()` 은 반드시 «문자열 안»에 있다. 따옴표를 요구하면
        설명문은 안 걸리고 진짜 사용은 걸린다. (TS 주석 파서를 반쪽으로 쓰지 않는 까닭은
        `guards/_source.ts` 머리말에 있다 — 따옴표 하나에 파일 전체가 주석이 된다.)
    """
    layout = (ROOT / "apps/web/app/layout.tsx").read_text(encoding="utf-8")
    bad = [
        FILES[k] for k in ("globals",)
        if re.search(r"src\s*:[^;]*\blocal\(", _no_css_comments(w[k]))
    ]
    # 백틱을 «빼고» 본다 — 이 리포의 주석은 낱말을 백틱으로 인용하므로
    # 「`local()` 을 안 쓴다」가 그대로 걸린다(실제로 걸렸다). JS 의 진짜 사용은 '…' 나 "…" 다.
    if re.search(r"""['"]\s*local\(""", layout):
        bad.append("apps/web/app/layout.tsx")
    return (not bad), ("`local()` 사용: " + ", ".join(bad) if bad else "미사용")


#: 낡은 값을 «부정하는» 줄에는 그 값이 있어도 된다 — 까닭을 남기는 것이 기록의 일이다.
#  그래서 파일 전체가 아니라 **그 줄만** 본다. 이름(hex)이 보인다고 결함이 아니다 —
#  「v3 의 #de2b39 는 미달이다」는 맞는 문장이고, 「방향색은 #de2b39 다」가 틀린 문장이다.
NEGATED = ("⛔", "철회", "미달", "틀렸", "낡은", "아니라", "대체", "앞 판", "물려받", "닫힘")
STALE_HEX = ("#de2b39", "#2171eb", "#7399c6", "#1f4e8c")


def c15_design_points_to_tokens(w: World) -> tuple[bool, str]:
    """설계문서가 낡은 값을 «주장»하지 않고 토큰 파일을 가리키는가."""
    asserting = []
    for i, line in enumerate(w["design"].splitlines(), 1):
        low = line.lower()
        if any(h in low for h in STALE_HEX) and not any(n in line for n in NEGATED):
            asserting.append(f"{i}행")
    points = "theme/direction.css" in w["design"]
    if asserting:
        return False, f"낡은 값을 주장하는 줄 {len(asserting)}: {', '.join(asserting[:4])}"
    return points, ("토큰 파일을 가리킴" if points else "direction.css 를 가리키지 않는다")


CHECKS: list[tuple[str, str, object]] = [
    ("01", "파일 전부 있나", c01_files),
    ("02", "방향색이 채택안과 같나", c02_direction_values),
    ("03", "방향색이 «지금» AA 를 넘나 (재계산)", c03_direction_contrast),
    ("04", "방향 hex 가 direction.css 에만 있나", c04_hex_only_in_direction),
    ("05", "금지어 --color-line 미사용", c05_banned_color_line),
    ("06", "간격 램프 일곱뿐", c06_spacing_ramp),
    ("07", "세로 눈금 일곱뿐", c07_row_ramp),
    ("08", "반지름 둘뿐", c08_radius_ramp),
    ("09", "말줄임 선언 0", c09_no_ellipsis),
    ("10", "keep-all 뿌리 한 곳", c10_keep_all),
    ("11", "표·숫자·a11y 규칙 존재", c11_table_rules),
    ("12", "--sr-surface 딱 두 곳", c12_surface_defined_twice),
    ("13", "싣는 서체 파일·호출", c13_font_files),
    ("14", "local() 미사용", c14_no_local_font),
    ("15", "설계문서가 토큰을 가리킴", c15_design_points_to_tokens),
]

# 심은 결함 — 검사가 **빨개질 수 있는지** 먼저 본다. 초록은 아무것도 증명하지 않는다.
PLANTS: dict[str, object] = {
    "02": lambda w: {**w, "direction": w["direction"].replace("#a81926", "#de2b39")},
    "03": lambda w: {**w, "globals": w["globals"].replace("--color-bg: #f2f2f2", "--color-bg: #cccccc")},
    "04": lambda w: {**w, "globals": w["globals"] + "\n.x{color:#a81926}\n"},
    "05": lambda w: {**w, "globals": w["globals"] + "\n:root{--color-line:#ddd}\n"},
    "06": lambda w: {**w, "globals": w["globals"].replace("--spacing-3: 12px;", "--spacing-3: 12px;\n  --spacing-5: 20px;")},
    "07": lambda w: {**w, "globals": w["globals"].replace("--row-body: 32px;", "--row-body: 28px;")},
    "08": lambda w: {**w, "globals": w["globals"].replace("--radius-panel: 2px;", "--radius-panel: 8px;")},
    "09": lambda w: {**w, "globals": w["globals"] + "\n.y{text-overflow:ellipsis}\n"},
    "10": lambda w: {**w, "globals": w["globals"] + "\n.z{word-break:break-all}\n"},
    "11": lambda w: {**w, "globals": w["globals"].replace(".sr-tnum {", ".sr-tnum-X {")},
    "12": lambda w: {**w, "direction": w["direction"] + "\n.q{--sr-surface:#fff}\n"},
    "14": lambda w: {**w, "globals": w["globals"] + "\n@font-face{src:local('Pretendard')}\n"},
    "15": lambda w: {**w, "design": w["design"] + "\n방향색은 #de2b39 다.\n"},
}


def main(argv: list[str]) -> int:
    world = load()

    if "--selftest" in argv:
        print("심은 결함 — 검사가 빨개지는가\n")
        red = 0
        for cid, name, fn in CHECKS:
            planter = PLANTS.get(cid)
            if planter is None:
                print(f"  --   {cid} {name}  (심을 결함 없음)")
                continue
            ok_clean, _ = fn(world)
            ok_planted, detail = fn(planter(world))
            good = ok_clean and not ok_planted
            red += good
            mark = "OK  " if good else "FAIL"
            why = "" if good else (
                " ← 깨끗한데도 실패" if not ok_clean else " ← 결함을 심었는데 통과"
            )
            print(f"  {mark} {cid} {name}{why}")
        n = len(PLANTS)
        print(f"\n{red}/{n} 검사가 빨개질 수 있음")
        return 0 if red == n else 1

    print(f"대사 — {ROOT}\n")
    fails = 0
    failed_ids: list[str] = []
    for cid, name, fn in CHECKS:
        ok, detail = fn(world)
        fails += not ok
        if not ok:
            failed_ids.append(cid)
        print(f"  {'ok  ' if ok else 'FAIL'} {cid} {name:34} {detail}")
    print(f"\n{len(CHECKS) - fails}/{len(CHECKS)} 통과")

    #   ★★★ **기계가 읽는 줄** [OWNER 2026-11-05 ③]. 게이트(`tools/gate.py`)는 **이 줄만**
    #     읽는다 — 사람이 읽는 요약을 파싱하던 앞 판은 「요약이 **없을 때**만」 죽었고,
    #     꼴이 **바뀌었는데도 파싱되면** 조용히 통과했다. 그게 게이트의 최악이다.
    #   ⚠ 이 줄의 꼴은 **계약**이다. 바꾸려면 `tools/gate.py` 를 같은 커밋에서 고친다 —
    #     `tools/prove_gate.py` 가 그 둘을 심은 결함으로 묶어 둔다(사람 줄을 바꿔도
    #     통과해야 하고, 이 줄을 바꾸면 반드시 죽어야 한다).
    print("VERIFY_PLAN_JSON " + json.dumps({
        "total": len(CHECKS),
        "passed": len(CHECKS) - fails,
        "failed": failed_ids,
    }, ensure_ascii=False, sort_keys=True))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
