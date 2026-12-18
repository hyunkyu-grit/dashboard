# -*- coding: utf-8 -*-
"""호가판의 **지표/직전**이 KRX 가 말하는 것과 같나 — 값 자.

왜 있나 (실측 2026-11-26)
────────────────────────────────────────────────────────────────────────────────
`orderbook_core.bench_pairs` 가 `infomax.ontherun_schedule` 을 읽었고 그 표는
**2026-09-10 에서 멈춰 있었다**. 그 뒤 KRX 는 10-01·10-15·**11-19** 에 지표를 지정했다.
⇒ 화면이 **3Y·10Y 에서 «직전»을 «지표»라고 적었다**(3Y 26-5↔참 26-12 · 10Y 26-6↔참 26-13).

★★★ **아무것도 실패하지 않는 고장**이었다 — 표는 200 OK, 줄도 다 섰고, 수도 멀쩡했다.
  틀린 것은 **이름표** 하나다. 그래서 자가 필요하다.
★ 이 자는 「묵었나」를 날짜로 묻지 않는다 — 지표지정은 **이벤트**라 조용한 것이 정상이다.
  묻는 것은 **「우리가 적는 지표가 KRX 의 지표와 같나」** 하나다. 그 물음은 늘 답이 있다.
"""
from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "apps" / "web" / "scripts"))
sys.path.insert(0, str(pathlib.Path.home() / "Desktop" / "Assistant" / "Project"
                       / "03_data" / "collect"))


def plant() -> int:
    """심기 — **옛 원천**(`infomax.ontherun_schedule`)으로 증인을 돌리면 빨개져야 한다.

    지어낸 결함이 아니라 **2026-11-26 아침까지의 실제 상태**다. 그 표는 2026-09-10 에
    멈췄고 그 뒤 입찰에 나온 `26-12`·`26-13` 을 모른다.
    """
    import dbro  # noqa: PLC0415

    day = "2026-11-26"
    old_seen = set(
        dbro.query("SELECT DISTINCT 종목명 FROM infomax.ontherun_schedule")["종목명"]
        .astype(str).str.extract(r"[(](\d{2}-\d{1,2})[)]")[0].dropna().str.strip())
    auc = dbro.query(
        "SELECT DISTINCT 종목명 FROM infomax.`국채_입찰` "
        "WHERE 입찰일 > DATE_SUB(:d, INTERVAL 120 DAY) AND 입찰일 <= :d", {"d": day})
    codes = set(auc["종목명"].astype(str).str.extract(r"[(](\d{2}-\d{1,2})[)]")[0]
                .dropna().str.strip())
    unknown = sorted(codes - old_seen)
    ok = bool(unknown)
    print(f"심기 — 옛 원천으로 증인을 돌렸다: 모르는 코드 {len(unknown)} {unknown[:6]}")
    print("  " + ("✓ 빨개진다 — 그 고장을 잡는다" if ok else "✗ **안 빨개진다**"))
    return 0 if ok else 1


def main(argv: list[str]) -> int:
    if "--plant" in argv:
        return plant()
    import dbro  # noqa: PLC0415
    import orderbook_core as ob  # noqa: PLC0415

    day = argv[0] if argv else str(__import__("datetime").date.today())
    ours = {r["tenorLabel"]: (r["bm"], r["prev"])
            for r in ob.bench_pairs(day) if r["group"] == "KTB"}

    #   KRX 가 말하는 것 — `main_yn='Y'` 로 거른 뒤 **지정 이력의 마지막**이 지표다.
    #   ★ Y 는 테너마다 **딱 둘**(지금 지표 + 직전)이고, N 은 2024-12-10 에서 멈춘
    #     옛 라벨(1Y·4Y·6Y·7Y·8Y·15Y)이다 — 안 거르면 테너가 7 → 13 이 된다(실측).
    d = dbro.query(
        "SELECT `date`, sec, itm_nm FROM kbond.krx_main_bond "
        "WHERE main_yn = 'Y' AND itm_nm IS NOT NULL AND sec IS NOT NULL "
        "AND `date` <= :d ORDER BY sec, `date`", {"d": day})
    d = d[d["sec"].astype(str).str.match(r"^\d+(?:\.\d+)?Y$", na=False)]
    truth = {}
    for sec, g in d.groupby("sec"):
        g = g.sort_values("date")
        lab = f"{float(str(sec).rstrip('Y')):g}Y"
        truth[lab] = (str(g["itm_nm"].iloc[-1]).strip(),
                      str(g["itm_nm"].iloc[-2]).strip() if len(g) >= 2 else None)

    bad = []
    print(f"{'테너':<8}{'우리 BM':<10}{'KRX BM':<10}{'우리 직전':<10}{'KRX 직전':<10}")
    for lab in sorted(truth, key=lambda x: float(x.rstrip("Y"))):
        ob_bm, ob_pv = ours.get(lab, (None, None))
        kr_bm, kr_pv = truth[lab]
        ok = ob_bm == kr_bm and (ob_pv or None) == (kr_pv or None)
        if not ok:
            bad.append(lab)
        print(f"{lab:<8}{str(ob_bm):<10}{kr_bm:<10}{str(ob_pv):<10}{str(kr_pv):<10}"
              f"{'' if ok else '  ✗'}")
    missing = sorted(set(truth) - set(ours))
    if missing:
        print("  KRX 에는 있는데 우리가 안 세우는 테너:", ", ".join(missing))
        bad += missing
    #   ── 독립 증인: 입찰에 나오는데 **지정 이력이 모르는** 국고 코드 ──────────────
    #   위 비교는 「우리 코드 ↔ 우리가 읽는 그 표」라 그 표가 통째로 멈추면 둘이 사이좋게
    #   틀린다 — **바로 그 고장이었다**(옛 표가 2026-09-10 에 멈췄고 아무도 몰랐다).
    #   입찰은 **다른 원천**이라 같이 안 멈춘다. 새 지표는 반드시 먼저 입찰에 나온다.
    seen = set(dbro.query("SELECT DISTINCT itm_nm FROM kbond.krx_main_bond "
                          "WHERE itm_nm IS NOT NULL")["itm_nm"].astype(str).str.strip())
    auc = dbro.query(
        "SELECT DISTINCT 종목명 FROM infomax.`국채_입찰` "
        "WHERE 입찰일 > DATE_SUB(:d, INTERVAL 120 DAY) AND 입찰일 <= :d", {"d": day})
    codes = (auc["종목명"].astype(str).str.extract(r"[(](\d{2}-\d{1,2})[)]")[0]
             .dropna().str.strip())
    unknown = sorted(set(codes) - seen)
    if unknown:
        print(f"\n✗ 최근 120일 입찰에 나왔는데 **지정 이력이 모르는 코드** {len(unknown)}: "
              f"{', '.join(unknown[:10])}")
        print("   ⇒ 지정 원천(`kbond.krx_main_bond`)이 뒤처졌을 수 있다.")
        bad.append("unknown-auction-code")
    else:
        print(f"\n   독립 증인 ✓ 최근 120일 입찰 코드 {len(set(codes))}개를 지정 이력이 다 안다")

    if bad:
        print(f"✗ 어긋남 {len(set(bad))} — {', '.join(sorted(set(bad)))}")
        return 1
    print(f"✓ 지표·직전이 KRX 와 같다 (테너 {len(truth)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
