"""⚠ **진단 전용 — 판정이 아니다.**

오너 질문: 「평균회귀가 아닌 것들(추세)도 가능하지 않나」.
묻는 것 둘:
  ① 추세가 **어느 방향**인가 — 매수 전용 데스크가 탈 수 있는 쪽인가?
  ② 레짐을 걸면 셀 수 있나 — 레짐별 거래 수가 몇인가?

★ 이 스크립트가 내는 수를 **GO 근거로 쓸 수 없다**. 나는 이미 이 자료를 봤고,
  본 뒤에 만든 추세 규칙은 사전등록이 아니다. 「방향을 확인하는 것」까지만 한다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
import yaml

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import econ  # noqa: E402
import lanes as LN  # noqa: E402
import regime as R  # noqa: E402

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)
WATCH = ["L5_BD_3y", "L5_KDB_3y", "L5_SPB_3y", "L5_CB4_3y", "L5_BD_10y",
         "L4_carry_3y", "L4_carry_5y", "L7_ktb10_ust10"]


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = {s.name: s for s in LN.all_lanes(panel)}
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    panel_r = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    masks = R.regime_masks(panel_r)

    print("=== ① 추세의 방향 — 스프레드가 넓어졌나 좁아졌나 ===")
    print("   (매수 전용 데스크는 «좁아지는» 추세만 탈 수 있다: 크레딧을 산다)")
    rows = []
    for nm in WATCH:
        s = specs[nm]
        v = s.spread.dropna()
        pv = (s.spread_pnl if s.spread_pnl is not None else s.spread).dropna()
        # 전구간 드리프트와, 1년 단위 변화의 부호 일관성
        yr = v.resample("YE").last().dropna()
        dy = yr.diff().dropna()
        rows.append({
            "name": nm,
            "first": round(float(v.iloc[0]), 1), "last": round(float(v.iloc[-1]), 1),
            "drift_bp": round(float(v.iloc[-1] - v.iloc[0]), 1),
            "pnl_drift_bp": round(float(pv.iloc[-1] - pv.iloc[0]), 1),
            "yrs_wider": int((dy > 0).sum()), "yrs_tighter": int((dy < 0).sum()),
            "mean_bp": round(float(v.mean()), 1), "sd_bp": round(float(v.std()), 1),
        })
    print(pd.DataFrame(rows).to_string(index=False))

    print("\n=== ② 같은 규칙을 «추세 방향»으로 — 진단일 뿐이다 ===")
    print("   회귀판: |z|>=2 에서 되돌림에 건다 (내 게이트)")
    print("   추세판: |z|>=2 에서 «같은 방향»에 건다 (부호만 뒤집은 것)")
    out = []
    for nm in WATCH:
        s = specs[nm]
        sp = s.spread.dropna()
        q = mr[(mr.name == nm) & (mr.regime == "ALL")]
        hl = float(q["half_life"].iloc[0]) if len(q) else float("nan")
        hl_use = hl if np.isfinite(hl) else 60.0

        def run(direction: str):
            return econ.run_rule(sp, s.legs, COST, RULE, hl_use, nm,
                                 cost_multiplier=1.0, cost_model="per_position",
                                 allowed_pos=s.allowed_pos, pnl_spread=s.spread_pnl,
                                 direction=direction)

        rev = run("reversion")
        trd = run("momentum")   # 체결 제약(`allowed_pos`)은 그대로 — 데스크는 그대로다
        out.append({
            "name": nm,
            "rev_n": rev.n_trades, "rev_net": round(rev.avg_net_bp, 2),
            "trd_n": trd.n_trades, "trd_net": round(trd.avg_net_bp, 2),
            "trd_hit": round(trd.hit_ratio, 2) if trd.n_trades else np.nan,
            "trd_mae": round(float(np.mean([t.mae_bp for t in trd.trades])), 1)
            if trd.trades else np.nan,
        })
    print(pd.DataFrame(out).to_string(index=False))

    print("\n=== ③ 레짐을 걸면 셀 수 있나 — 레짐별 거래 수 (회귀판) ===")
    ec = pd.read_csv(LANE / "out" / "S4_econ.csv")
    r = ec[(ec.cost_model == "per_position") & (ec.cost_mult == 1.0)
           & (ec.name.isin(WATCH))]
    cnt = r.pivot_table(index="name", columns="regime", values="n_trades")
    cols = ["ALL"] + R.REGIME_ORDER
    print(cnt[[c for c in cols if c in cnt.columns]].fillna(0).astype(int).to_string())
    print("\n   레짐 칸 중 거래 5건 이상인 것의 비율:")
    sub = cnt[[c for c in R.REGIME_ORDER if c in cnt.columns]].fillna(0)
    print(f"   {int((sub >= 5).sum().sum())} / {int(sub.size)} 칸")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
