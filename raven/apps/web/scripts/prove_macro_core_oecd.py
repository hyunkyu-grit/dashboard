# -*- coding: utf-8 -*-
"""`dump_macro_core.oecd_block` 의 **나라·활동 거르개가 울리나** — 심은 결함으로 증명한다.

    python apps/web/scripts/prove_macro_core_oecd.py
    python apps/web/scripts/prove_macro_core_oecd.py --census   # 거르개 실측표

── 왜 있나 ────────────────────────────────────────────────────────────────────
2026-11-04 에 수집 열쇠가 `KOR.M....` 하나에서 **KOR 전측정 + USA·GBR·DEU 의 생산·실업**
으로 넓어졌다. `oecd_block.cut()` 은 `MEASURE`·`UNIT_MEASURE` 만 걸렀으므로 그날부터
**「한국」이라 적힌 줄에 남의 나라 값이** 들어왔다. 라이브 피해(2026-11-23 실측):

  · 실업률  **4.1** ← `REF_AREA=USA` 2026-10 (한국의 참값은 2.7)
  · 산업생산 **0.1 · 전년동월 −92.96 · 범위 −49.16~97.28** ← KOR/BTE·USA/BTE·USA/C 가
    한 사전에서 덮이고, `tps` 의 중복 때문에 전년동월비가 **12행 전**(≈2.4개월)과 비교됐다

둘 다 **아무 검사도 안 울렸다.** 「수가 이상하다」를 사람이 보고 물어서 찾았다 ⇒ 자를 둔다.

── 무엇을 증명하나 ────────────────────────────────────────────────────────────
초록은 아무것도 증명하지 않으므로, 다섯 다 **심어서** 빨개지는지 본다:

  ① 나라 거르개를 뺀다        → 한국 줄에 남의 나라 값이 선다
  ② 활동 거르개를 뺀다        → 한 기간에 값이 여럿이라 `cut()` 이 터져야 한다
  ③ 회차를 자료 전체에서 고른다 → KOR 전용 측정 셋이 **빈 줄**이 된다
  ④ 전년동월을 목록 12칸 전으로 → LI_TR 처럼 빈 달이 있는 계열에서 값이 달라진다

  ⑤ 환율 환산을 더하기로     → 대사 잔차가 그만큼 틀린다

그리고 **지금 코드**로는 다섯이 다 참이어야 한다(아래 `live_checks`).
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import dump_macro_core as M  # noqa: E402
from dump_macro_common import load  # noqa: E402

AREA = M.OECD_AREA
#   「한국이 아닌 나라의 값」을 가리는 데 쓰는 측정 둘 — 자료에 네 나라가 있는 바로 그 둘이다.
MIXED = [("PRVM", "IX", "BTE"), ("UNEMP", "PT_LF", "_T")]


def census() -> None:
    d = load("oecd_vintage")
    live = d[d["EDITION"].astype(str) <= "999912"]
    print("REF_AREA in parquet:", sorted(str(x) for x in live["REF_AREA"].dropna().unique()))
    for spec in M.OECD_ROWS:
        g = live[(live["MEASURE"] == spec["measure"])
                 & (live["UNIT_MEASURE"] == spec["unit_measure"])]
        k = g[g["REF_AREA"] == AREA]
        k = k[k["ACTIVITY"] == spec["activity"]]
        others = sorted(str(x) for x in g["REF_AREA"].dropna().unique() if str(x) != AREA)
        eds = sorted(str(x) for x in k["EDITION"].dropna().unique())
        print("  %-6s %-6s %-6s %-4s  KOR행 %6d  최신회차 %s  다른 나라 %s"
              % (spec["id"], spec["measure"], spec["unit_measure"], spec["activity"],
                 len(k), eds[-1] if eds else "-", ",".join(others) or "-"))


def cut_live(spec: dict):
    """덤프와 **같은 거르개** — `dump_macro_core.oecd_cut` 을 그대로 부른다."""
    d = load("oecd_vintage")
    live = d[d["EDITION"].astype(str) <= "202611"]
    return M.oecd_cut(live, spec["measure"], spec["unit_measure"], spec["activity"])


def kor_values(measure: str, unit: str, activity: str) -> set[float]:
    """그 (측정·단위·활동) 에서 **한국의** 값 전부 — 회차를 가리지 않는다."""
    d = load("oecd_vintage")
    g = d[(d["REF_AREA"] == AREA) & (d["MEASURE"] == measure)
          & (d["UNIT_MEASURE"] == unit) & (d["ACTIVITY"] == activity)]
    return {round(float(v), 6) for v in g["OBS_VALUE"] if v is not None and v == v}


def alien_values(measure: str, unit: str, activity: str) -> set[float]:
    """그 (측정·단위) 에서 **한국이 아닌** 값 — 한국에도 있는 값은 뺀다(판정 불가라서)."""
    d = load("oecd_vintage")
    g = d[(d["MEASURE"] == measure) & (d["UNIT_MEASURE"] == unit)]
    other = g[g["REF_AREA"] != AREA]
    vals = {round(float(v), 6) for v in other["OBS_VALUE"] if v is not None and v == v}
    return vals - kor_values(measure, unit, activity)


def rows_of(doc: dict) -> dict:
    return {r["id"]: r for r in doc["dash"]["kr"]["rows"]}


def live_checks() -> list[tuple[bool, str]]:
    """**지금 코드**가 만족해야 하는 다섯."""
    out: list[tuple[bool, str]] = []
    doc = M.build()
    rs = rows_of(doc)

    #   ① 어느 줄의 값도 「한국이 아닌 나라만 가진 값」이면 안 된다.
    bad = []
    for spec in M.OECD_ROWS:
        if (spec["measure"], spec["unit_measure"], spec["activity"]) not in MIXED:
            continue
        alien = alien_values(spec["measure"], spec["unit_measure"], spec["activity"])
        r = rs[spec["id"]]
        for p in r["series"]:
            if p["v"] is not None and round(float(p["v"]), 6) in alien:
                bad.append(f"{spec['id']}@{p['t']}={p['v']}")
    out.append((not bad, f"① 남의 나라 값이 한국 줄에 0건 (찾은 것 {bad[:4]})"))

    #   ② 2026-11 회차에 KOR UNEMP 행이 0 인 것이 **사실로 남아 있다** — 그 회차만 보면
    #      빈 칸이어야 하고, 그래서 4.1(미국)을 집어 올 수 있었다. 거르개가 그걸 막는다.
    d = load("oecd_vintage")
    kor_1611 = d[(d["REF_AREA"] == AREA) & (d["MEASURE"] == "UNEMP")
                 & (d["UNIT_MEASURE"] == "PT_LF") & (d["EDITION"].astype(str) == "202611")]
    usa_1611 = d[(d["REF_AREA"] == "USA") & (d["MEASURE"] == "UNEMP")
                 & (d["UNIT_MEASURE"] == "PT_LF") & (d["EDITION"].astype(str) == "202611")]
    out.append((len(kor_1611) == 0 and len(usa_1611) > 0,
                f"② 회차 202611 에 KOR UNEMP {len(kor_1611)}행 · USA {len(usa_1611)}행 "
                f"(그래서 거르개가 없으면 미국 값이 선다)"))

    #   ③ KOR 전용 측정 셋(CP·EX·LI_TR)이 **빈 줄이 아니다** — 회차를 거른 뒤에 고르니까.
    empties = [i for i in ("cp", "ex", "li") if rs[i]["now"] is None]
    out.append((not empties, f"③ cp·ex·li 가 빈 줄이 아니다 (빈 줄 {empties})"))

    #   ④ 전년동월비가 **달력으로** 집힌다: 모든 점의 분모가 정확히 12개월 전이어야 한다.
    #      검사 방법 — 그 줄의 최신 회차 원자료에서 달력 전년동월비를 다시 재서 맞춘다.
    mism = []
    for spec in M.OECD_ROWS:
        if spec["how"] != "yoy":
            continue
        g, cur, ed = cut_live(spec)   # 같은 거르개를 쓴다 — 두 번째 판본을 안 짓는다
        vals = {t: M.num(v, 4) for t, v in zip(cur["_tp"], cur["OBS_VALUE"])}
        for p in rs[spec["id"]]["series"]:
            want = M.pct_change(vals.get(p["t"]), vals.get(f"{int(p['t'][:4]) - 1}-{p['t'][5:7]}"))
            if want != p["v"]:
                mism.append(f"{spec['id']}@{p['t']} {p['v']} != {want}")
    out.append((not mism, f"④ 전년동월비가 달력 12개월 전과 맞는다 (어긋남 {mism[:3]})"))

    #   ⑤ **대사 항등식** — [OWNER 2026-11-24] 가 물은 그 줄이다.
    #      `impliedKrwYoY = ((1+usd)(1+fx) − 1) × 100` · `residual = krwYoY − implied`.
    #      ⚠ 환율 환산은 **곱**이다. 더하기(`usd + fx`)로 적는 것이 이 자리의 단골 실수이고
    #        수가 작을 때는 거의 같아 보여서 안 걸린다 — 82.11% 처럼 클 때만 벌어진다
    #        (곱 83.97 대 합 83.13 = **0.84%p**). 그래서 **심어서** 울려 본다.
    bad5 = []
    for r in doc["dash"]["recon"]["rows"]:
        k, u, f = r["krwYoY"], r["usdYoY"], r["fxYoY"]
        if None in (k, u, f):
            continue
        want_imp = round(((1 + u / 100) * (1 + f / 100) - 1) * 100, 2)
        if abs(want_imp - r["impliedKrwYoY"]) > 0.005:
            bad5.append(f"{r['id']} implied {r['impliedKrwYoY']} != {want_imp}")
        want_res = round(k - r["impliedKrwYoY"], 2)
        if abs(want_res - r["residual"]) > 0.005:
            bad5.append(f"{r['id']} residual {r['residual']} != {want_res}")
    out.append((not bad5, f"⑤ 대사 항등식 implied=(1+usd)(1+fx)−1 · residual=krw−implied "
                          f"(어긋남 {bad5[:3]})"))
    return out


def plant(which: str) -> list[str]:
    """고치기 **전**의 코드를 심고 한국 줄의 값을 돌려준다."""
    d = load("oecd_vintage")
    live = d[d["EDITION"].astype(str) <= "202611"]

    if which == "no-area":
        #   ① 나라를 안 걸렀을 때 — 옛 `cut()` 그대로(활동도 안 걸렀다).
        g = live[(live["MEASURE"] == "UNEMP") & (live["UNIT_MEASURE"] == "PT_LF")]
        ed = max(str(x) for x in g["EDITION"].dropna().unique())
        cur = g[g["EDITION"].astype(str) == ed].copy()
        cur["_tp"] = cur["TIME_PERIOD"].astype(str)
        cur = cur.sort_values("_tp")
        vals = {t: round(float(v), 4) for t, v in zip(cur["_tp"], cur["OBS_VALUE"])}
        alien = alien_values("UNEMP", "PT_LF", "_T")
        hit = [f"{t}={v}" for t, v in vals.items() if round(v, 6) in alien]
        return hit

    if which == "no-activity":
        #   ② 활동을 안 걸렀을 때 — 같은 기간에 값이 여럿.
        g = live[(live["REF_AREA"] == AREA) | (live["REF_AREA"] == "USA")]
        g = g[(g["MEASURE"] == "PRVM") & (g["UNIT_MEASURE"] == "IX")]
        ed = max(str(x) for x in g["EDITION"].dropna().unique())
        cur = g[g["EDITION"].astype(str) == ed]
        tps = [str(x) for x in cur["TIME_PERIOD"]]
        return [f"중복기간 {len(tps) - len(set(tps))}건"] if len(tps) != len(set(tps)) else []

    if which == "global-edition":
        #   ③ 회차를 자료 전체에서 골랐을 때 — KOR 전용 측정이 빈다.
        ed = max(str(x) for x in live["EDITION"].dropna().unique())
        out = []
        for i, meas, unit, act in (("cp", "CP", "IX", "_Z"), ("ex", "EX", "XDC", "_T"),
                                   ("li", "LI_TR", "IX", "_T")):
            g = live[(live["REF_AREA"] == AREA) & (live["MEASURE"] == meas)
                     & (live["UNIT_MEASURE"] == unit) & (live["ACTIVITY"] == act)
                     & (live["EDITION"].astype(str) == ed)]
            if len(g) == 0:
                out.append(f"{i} 빈 줄(회차 {ed})")
        return out

    if which == "recon-additive":
        #   ⑤ 환율 환산을 **더하기**로 했을 때 — 작은 수에서는 안 보이고 큰 수에서 벌어진다.
        out = []
        for r in M.build()["dash"]["recon"]["rows"]:
            k, u, f = r["krwYoY"], r["usdYoY"], r["fxYoY"]
            if None in (k, u, f):
                continue
            mult = round(((1 + u / 100) * (1 + f / 100) - 1) * 100, 2)
            add = round(u + f, 2)
            if abs(mult - add) > 0.005:
                out.append(f"{r['id']} {r['period']}: 곱 {mult} 대 합 {add} "
                           f"(차 {round(mult - add, 2)}%p · 잔차가 그만큼 틀린다)")
        return out

    if which == "position-yoy":
        #   ④ 전년동월을 **목록 12칸 전**으로 집었을 때.
        #   ⚠ **거른 뒤의 KOR 계열에는 빈 달이 없다**(실측: CP 261기간이 2005-01~2026-09
        #     연속) ⇒ 오늘 자료로는 두 자가 **같은 답**을 낸다. 그래서 이 심기는 자료가
        #     아니라 **빈 달 하나를 심는다** — 원천이 한 달을 빼먹는 날(LI_TR 처럼 기간이
        #     짧아지는 일이 실제로 있다) 어느 자가 거짓말하는지를 묻는 것이다.
        #   ★ 「오늘은 안 걸린다」를 「이 결함은 없다」로 읽지 않으려고 이렇게 적는다.
        spec = next(s for s in M.OECD_ROWS if s["id"] == "cp")
        _, cur, _ = cut_live(spec)
        tps = list(cur["_tp"])
        vals = {t: round(float(v), 4) for t, v in zip(tps, cur["OBS_VALUE"])}
        hole = tps[-7]                        # 최근에서 일곱째 달을 심어서 뺀다
        holed = [t for t in tps if t != hole]
        out = []
        for i in range(12, len(holed)):
            cal = f"{int(holed[i][:4]) - 1}-{holed[i][5:7]}"
            if holed[i - 12] == cal:
                continue
            pos = M.pct_change(vals.get(holed[i]), vals.get(holed[i - 12]))
            calv = M.pct_change(vals.get(holed[i]), vals.get(cal))
            out.append(f"{holed[i]}: 12칸전 {holed[i - 12]}({pos}) != 달력 {cal}({calv})")
        return [f"심은 빈 달 {hole}"] + out[:4] if out else []

    raise SystemExit(f"모르는 심기 {which}")


PLANTS = [
    ("no-area", "나라 거르개를 뺀다 → 한국 줄에 남의 나라 값"),
    ("no-activity", "활동 거르개를 뺀다 → 같은 기간이 여럿"),
    ("global-edition", "회차를 자료 전체에서 고른다 → KOR 전용 측정이 빈 줄"),
    ("position-yoy", "전년동월을 목록 12칸 전으로 → 달력과 어긋남"),
    ("recon-additive", "환율 환산을 더하기로 → 잔차가 그만큼 틀린다"),
]


def main(argv: list[str]) -> int:
    if "--census" in argv:
        census()
        return 0

    print("=" * 74)
    print("  심은 결함에 울리나 — 넷")
    print("=" * 74)
    rang = 0
    for key, why in PLANTS:
        hit = plant(key)
        ok = bool(hit)
        rang += ok
        print(f"  {'✓ 운다  ' if ok else '✗ 조용함'} {key:<15} {why}")
        for h in hit[:3]:
            print(f"              {h}")

    print()
    print("=" * 74)
    print("  지금 코드가 참인가 — 넷")
    print("=" * 74)
    live = live_checks()
    for ok, msg in live:
        print(f"  {'✓' if ok else '✗'} {msg}")

    bad = len(PLANTS) - rang + sum(1 for ok, _ in live if not ok)
    print()
    print(f"  심기 {rang}/{len(PLANTS)} 울림 · 참 "
          f"{sum(1 for ok, _ in live if ok)}/{len(live)}")
    if bad:
        print("  ✗ 실패")
        return 1
    print("  ✓ 통과")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
