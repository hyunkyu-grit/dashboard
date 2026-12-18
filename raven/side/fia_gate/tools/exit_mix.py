"""청산 사유 구성 — 「적중률 1.00」이 기계적인지 묻는다.

규칙이 `z` 가 0 을 지나면 청산한다. 진입이 `z <= -2` 였으니, **z 가 0 을 지나
나간 거래는 자기 롤링 평균 대비로는 반드시 올라와 있다.** 롤링 평균이 느리게
움직이므로 원계열도 보통 올라와 있다 ⇒ **적중률이 구조적으로 높게 나온다.**

그걸 가르는 것은 ①시간손절로 나간 거래의 비율과 그 손익 ②비용이다.
시간손절 거래가 거의 없으면 적중률은 보이는 만큼의 정보가 아니다.

산출: out/S4_exitmix.csv
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import yaml  # noqa: E402

import econ  # noqa: E402
import lanes as LN  # noqa: E402

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)

pd.set_option("display.width", 220)
pd.set_option("display.max_rows", 200)


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = LN.all_lanes(panel)
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")

    rows = []
    for s in specs:
        sp = s.spread.dropna()
        if sp.size < 200:
            continue
        q = mr[(mr.name == s.name) & (mr.regime == "ALL")]
        hl = float(q["half_life"].iloc[0]) if len(q) else float("nan")
        res = econ.run_rule(sp, s.legs, COST, RULE, half_life_days=hl, label=s.name,
                            cost_multiplier=1.0, cost_model="per_position",
                            allowed_pos=s.allowed_pos, pnl_spread=s.spread_pnl)
        if not res.trades:
            continue
        df = pd.DataFrame([{"reason": t.reason, "net": t.net_bp, "gross": t.gross_bp,
                            "days": t.days, "mae": t.mae_bp, "mfe": t.mfe_bp}
                           for t in res.trades])
        # ⚠ 유효 보유상한은 `min(3×반감기, max_hold_days)` 다. 3×반감기만 찍으면
        #   L5 처럼 반감기가 2,000일인 레인에서 「상한 6,003일」로 보이는데 실제로는
        #   250일에서 잘린다 — 첫 판의 인쇄가 그렇게 오해를 만들었다.
        cap3 = int(np.ceil(3 * hl)) if np.isfinite(hl) else 10**9
        agg = {"name": s.name, "lane": s.lane, "n": len(df),
               "cap_3xHL": cap3, "cap_effective": min(cap3, int(RULE["max_hold_days"])),
               "mae_mean": float(df["mae"].mean()), "mae_worst": float(df["mae"].min()),
               "mfe_mean": float(df["mfe"].mean()),
               "max_days": int(df["days"].max())}
        for r in ("z-cross-0", "time-stop", "end-of-sample"):
            sub = df[df.reason == r]
            agg[f"n_{r}"] = len(sub)
            agg[f"net_{r}"] = float(sub["net"].mean()) if len(sub) else float("nan")
            agg[f"win_{r}"] = float((sub["net"] > 0).mean()) if len(sub) else float("nan")
        agg["share_timestop"] = agg["n_time-stop"] / len(df)
        rows.append(agg)

    out = pd.DataFrame(rows)
    out.to_csv(LANE / "out" / "S4_exitmix.csv", index=False)
    cols = ["name", "n", "cap_3xHL", "cap_effective", "max_days",
            "n_z-cross-0", "win_z-cross-0", "n_time-stop", "net_time-stop",
            "share_timestop", "mae_mean", "mae_worst", "mfe_mean"]
    print(out[cols].to_string(index=False, float_format=lambda x: f"{x:7.2f}"))
    print("\nwrote out/S4_exitmix.csv")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
