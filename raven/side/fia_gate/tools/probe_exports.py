"""OECD `EX`(한국 수출, 원화) 가 믿을 만한가 — 독립 원천과 대조한다.

왜 — 최신 판에서 전년동월비 **+69.5%** 가 나왔다. 2026-08 수준 141조원/월은
연 1,692조원(약 1.25조달러)이고 한국은 그만큼 수출하지 않는다. 즉 **그럴 수 없는
수**다. 코드가 아니라 계열을 의심해야 한다.

대조 상대: ECOS 301Y013 상품수출(백만달러). 단위가 달라 수준은 못 맞추지만
**증감률은 맞아야 한다**. 어긋나면 성장축의 원천을 바꾼다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path("C:/Users/<user>/Desktop/Assistant/Project")
LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

P_VINT = ROOT / "03_data/collect/store_clean/oecd_vintage.parquet"
P_ECOS = ROOT / "03_data/collect/store_clean/ecos.parquet"
P_PANEL = ROOT / "01_research/ecos-macro-hf/data/panel_daily.parquet"


def main() -> int:
    raw = pd.read_parquet(P_VINT)
    m = (raw["REF_AREA"] == "KOR") & (raw["MEASURE"] == "EX") & (raw["FREQ"] == "M")
    ex = raw.loc[m].copy()
    led = sorted(ex["EDITION"].unique())[-1]
    cur = ex.loc[ex["EDITION"] == led].copy()
    cur["per"] = pd.PeriodIndex(cur["TIME_PERIOD"], freq="M")
    lv = cur.sort_values("per").set_index("per")["OBS_VALUE"].astype(float)

    print("=== OECD EX, 최신 판의 연평균 수준 (조원/월) ===")
    ann = lv.groupby(lv.index.year).mean() / 1e12
    print(ann.round(1).to_string())

    print("\n=== 같은 판의 전년동월비 분포 (%) ===")
    yoy = (lv / lv.shift(12) - 1.0) * 100.0
    print(yoy.describe().round(2).to_string())
    print("\n최근 24개월:")
    print(yoy.dropna().tail(24).round(1).to_string())

    print("\n=== 대조: ECOS 301Y013 상품수출 (백만달러) ===")
    try:
        e = pd.read_parquet(P_ECOS)
        sub = e.loc[(e["STAT_CODE"] == "301Y013") & (e["ITEM_CODE1"] == "110000"),
                    ["TIME", "DATA_VALUE", "UNIT_NAME"]].copy()
        print(f"  rows {len(sub)}  {sub['TIME'].min()}..{sub['TIME'].max()}  "
              f"unit {sub['UNIT_NAME'].dropna().unique()[:2]}")
        sub["per"] = pd.PeriodIndex(sub["TIME"].astype(str), freq="M")
        es = sub.sort_values("per").set_index("per")["DATA_VALUE"].astype(float)
        eyoy = (es / es.shift(12) - 1.0) * 100.0
        print("  최근 18개월 YoY(%):")
        print(eyoy.dropna().tail(18).round(1).to_string())
        common = yoy.dropna().index.intersection(eyoy.dropna().index)
        if len(common) > 12:
            a, b = yoy.loc[common], eyoy.loc[common]
            print(f"\n  겹치는 {len(common)}개월  corr = {np.corrcoef(a, b)[0, 1]:.3f}")
            print(f"  평균 OECD {a.mean():.1f}%  대  ECOS {b.mean():.1f}%")
    except Exception as exc:
        print(f"  FAIL ecos: {type(exc).__name__}: {exc}")

    print("\n=== 대조: panel_daily 에 수출/활동 계열이 있나 ===")
    try:
        pn = pd.read_parquet(P_PANEL)
        cand = [c for c in pn.columns
                if any(k in c.lower() for k in ("exp", "ip", "prod", "trade", "ex_"))]
        print(f"  columns {len(pn.columns)}; 후보: {cand}")
    except Exception as exc:
        print(f"  FAIL panel: {type(exc).__name__}: {exc}")

    print("\n=== 대조: OECD PRVM(산업생산) 은 멀쩡한가 ===")
    mp = (raw["REF_AREA"] == "KOR") & (raw["MEASURE"] == "PRVM") & (raw["FREQ"] == "M")
    pv = raw.loc[mp].copy()
    if not pv.empty:
        ledp = sorted(pv["EDITION"].unique())[-1]
        c2 = pv.loc[pv["EDITION"] == ledp].copy()
        c2["per"] = pd.PeriodIndex(c2["TIME_PERIOD"], freq="M")
        l2 = c2.sort_values("per").set_index("per")["OBS_VALUE"].astype(float)
        y2 = (l2 / l2.shift(12) - 1.0) * 100.0
        print(f"  EDITION {ledp}  수준 최근: {l2.tail(3).round(2).to_dict()}")
        print(f"  YoY(%) 요약: {y2.describe()[['mean','std','min','max']].round(2).to_dict()}")
        print(f"  UNIT_MEASURE {sorted(pv['UNIT_MEASURE'].astype(str).unique())[:4]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
