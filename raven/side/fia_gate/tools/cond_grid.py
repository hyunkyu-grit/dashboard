"""C01 the way the desk asked for it -- a grid, same rule in every cell.

House research standard [OWNER 2026-10-14, re-affirmed 2026-10-22]: JPM
"Sweating the small stuff" level. Define a grid, run every cell under the same
rule, report net bp / hit ratio / annualised IR / quantiles per cell, show the
WHOLE grid, name the best cell. No pre-registration gate, no MDE veto, no
out-of-sample split in front of the numbers. Things not deducted go in one line
under the table, not in a gate.

So: conditioner quintiles x structure group, one table, nothing withheld.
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

CONDS = {
    "d_ust10y_bp": ("UST10Y 63d change, bp", -1),
    "base_rate": ("BOK base rate, %", +1),
    "credit_bp": ("credit spread, bp", 0),
    "exports_yoy": ("exports YoY", 0),
    "cpi_accel": ("CPI accel", 0),
    "d_usdkrw_pct": ("USDKRW 63d change, %", 0),
}
NQ = 5

pd.set_option("display.width", 240)
pd.set_option("display.max_rows", 400)


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = [s for s in LN.all_lanes(panel) if s.exec_mode != "eval_only"]
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")

    recs = []
    for s in specs:
        sp = s.spread.dropna()
        if sp.size < 200:
            continue
        q = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        hl = float(q.iloc[0]) if len(q) else float("nan")
        for model in ("per_position", "leg_sum"):
            res = econ.run_rule(
                sp, s.legs, COST, RULE, half_life_days=hl, mask=None,
                label=f"{s.name}|ALL|{model}", cost_multiplier=1.0,
                n_trials_for_dsr=1, cost_model=model,
                allowed_pos=s.allowed_pos, pnl_spread=s.spread_pnl)
            for t in res.trades:
                recs.append({"lane": s.lane, "name": s.name,
                             "cost_model": model, "entry": pd.Timestamp(t.entry),
                             "days": t.days, "net_bp": t.net_bp})
    tr = pd.DataFrame(recs)
    tr = tr.join(pr[list(CONDS)], on="entry")

    for model in ("per_position", "leg_sum"):
        sub = tr[tr.cost_model == model]
        print()
        print("=" * 112)
        print(f"CONDITIONER QUINTILES  --  cost model {model}, 1x, all "
              f"{sub.name.nunique()} executable structures, {len(sub)} trades")
        print("=" * 112)
        print(f"  whole sample: net/trade {sub.net_bp.mean():+.2f}bp   "
              f"hit {(sub.net_bp > 0).mean():.2f}   "
              f"median {sub.net_bp.median():+.2f}   "
              f"avg hold {sub.days.mean():.0f}d")
        print()
        for col, (desc, favour) in CONDS.items():
            m = sub[sub[col].notna()].copy()
            if len(m) < 100:
                continue
            m["q"] = pd.qcut(m[col], NQ, labels=False, duplicates="drop") + 1
            g = m.groupby("q").agg(
                n=("net_bp", "size"),
                net=("net_bp", "mean"),
                med=("net_bp", "median"),
                hit=("net_bp", lambda x: (x > 0).mean()),
                p10=("net_bp", lambda x: x.quantile(0.10)),
                p90=("net_bp", lambda x: x.quantile(0.90)),
                hold=("days", "mean"),
            )
            # annualised IR per cell: mean/sd of trade pnl x sqrt(trades per year)
            yrs = (m.entry.max() - m.entry.min()).days / 365.25
            per_yr = g.n / yrs
            sd = m.groupby("q").net_bp.std(ddof=1)
            g["IR"] = (g.net / sd) * np.sqrt(per_yr)
            arrow = {1: "lowest", NQ: "highest"}
            tag = ("  <- favourable end: Q1" if favour < 0 else
                   f"  <- favourable end: Q{NQ}" if favour > 0 else "")
            print(f"  {desc}  (Q1 = {arrow[1]}, Q{NQ} = {arrow[NQ]}){tag}")
            print(g.to_string(float_format=lambda x: f"{x:7.2f}"))
            best = g.net.idxmax()
            print(f"     best cell Q{best}: net {g.net.loc[best]:+.2f}bp  "
                  f"hit {g.hit.loc[best]:.2f}  IR {g.IR.loc[best]:.2f}  "
                  f"n {int(g.n.loc[best])}   |   "
                  f"spread Q{NQ}-Q1 {g.net.loc[NQ] - g.net.loc[1]:+.2f}bp")
            print()

    print("=" * 112)
    print("not deducted / not done, one line: no out-of-sample split, no multiple")
    print("testing adjustment, no sizing, financing proxied by CD91, credit")
    print("bid-offer at the 2.0bp placeholder (desk LCS measured 0.70bp).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
