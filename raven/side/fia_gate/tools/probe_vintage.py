"""수출 전년동월비가 50~65% 로 나왔다. 그럴 수 없는 수다 — 어디서 틀어졌나.

「그럴듯한 출력」이 아니라 **그럴 수 없는 출력**이라서 잡혔다. 들여다본다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

ROOT = Path("C:/Users/<user>/Desktop/Assistant/Project")
LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

P = ROOT / "03_data/collect/store_clean/oecd_vintage.parquet"


def main() -> int:
    raw = pd.read_parquet(P)
    print("columns:", list(raw.columns))
    m = (raw["REF_AREA"] == "KOR") & (raw["MEASURE"] == "EX") & (raw["FREQ"] == "M")
    ex = raw.loc[m].copy()
    print(f"\nKOR/EX/M rows: {len(ex)}")
    for c in ("UNIT_MEASURE", "UNIT_MULT", "ADJUSTMENT", "TRANSFORMATION",
              "PRICE_BASE", "BASE_PER", "TABLE_IDENTIFIER", "ACTIVITY"):
        if c in ex.columns:
            print(f"  {c}: {sorted(ex[c].astype(str).unique())[:8]}")

    print("\n=== 최신 EDITION 의 마지막 15개월 ===")
    last_ed = sorted(ex["EDITION"].unique())[-1]
    g = ex.loc[ex["EDITION"] == last_ed, ["TIME_PERIOD", "OBS_VALUE"]].copy()
    g["per"] = pd.PeriodIndex(g["TIME_PERIOD"], freq="M")
    g = g.sort_values("per").tail(15)
    print(f"EDITION = {last_ed}")
    print(g.to_string(index=False))

    print("\n=== 같은 판에서 전년동월비 직접 계산 ===")
    lv = g.set_index("per")["OBS_VALUE"].astype(float)
    full = ex.loc[ex["EDITION"] == last_ed].copy()
    full["per"] = pd.PeriodIndex(full["TIME_PERIOD"], freq="M")
    lvf = full.sort_values("per").set_index("per")["OBS_VALUE"].astype(float)
    last = lvf.index.max()
    for k in (1, 12):
        prev = last - k
        if prev in lvf.index:
            print(f"  {last} / {prev}: {lvf.loc[last]:.4g} / {lvf.loc[prev]:.4g} "
                  f"= {lvf.loc[last] / lvf.loc[prev]:.4f}")

    print("\n=== 한 판 안에 (EDITION, TIME_PERIOD) 중복이 있나 ===")
    d = ex.groupby(["EDITION", "TIME_PERIOD"]).size()
    print(f"  max rows per (EDITION, TIME_PERIOD) = {int(d.max())}")
    if int(d.max()) > 1:
        print(d[d > 1].head(10).to_string())

    print("\n=== 마지막 관측이 «미완성 달»인가 — 판마다 마지막 달의 수준 ===")
    rows = []
    for ed, gg in ex.groupby("EDITION", sort=True):
        gg = gg.copy()
        gg["per"] = pd.PeriodIndex(gg["TIME_PERIOD"], freq="M")
        gg = gg.sort_values("per")
        rows.append({"edition": ed, "latest_period": str(gg["per"].iloc[-1]),
                     "latest": float(gg["OBS_VALUE"].iloc[-1]),
                     "prev_month": float(gg["OBS_VALUE"].iloc[-2]) if len(gg) > 1 else float("nan"),
                     "n": len(gg)})
    t = pd.DataFrame(rows).tail(8)
    t["latest/prev"] = t["latest"] / t["prev_month"]
    print(t.to_string(index=False))

    print("\n=== CP 는 어떤가 (대조) ===")
    mc = (raw["REF_AREA"] == "KOR") & (raw["MEASURE"] == "CP") & (raw["FREQ"] == "M")
    cp = raw.loc[mc].copy()
    cp["per"] = pd.PeriodIndex(cp["TIME_PERIOD"], freq="M")
    led = sorted(cp["EDITION"].unique())[-1]
    cl = cp.loc[cp["EDITION"] == led].sort_values("per").set_index("per")["OBS_VALUE"].astype(float)
    lastc = cl.index.max()
    print(f"  EDITION {led}: {lastc} = {cl.loc[lastc]:.4f}, "
          f"{lastc - 12} = {cl.loc[lastc - 12]:.4f}, ratio {cl.loc[lastc] / cl.loc[lastc - 12]:.4f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
