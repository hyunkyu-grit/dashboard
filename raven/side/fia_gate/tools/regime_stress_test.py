"""R1c -- is STRESS a regime effect, or just the regime with the most trades?

STRESS is the only regime where any cell survives both cost conventions.  It is
also the regime with the most trades (194 vs 72..140).  More trades means a
smaller standard error, which makes a cell easier to call significant WITHOUT
the edge being any larger.  If that is all that happened, the finding is
"we measured STRESS better", not "the strategy works in STRESS".

Two things separate those:

  1. EFFECT SIZE, not significance.  Compare mean net bp per trade across
     regimes on the same structures.  If STRESS's edge is the same size as the
     others and only its SE is smaller, it is a measurement artefact.
  2. A PAIRED test within structure.  For each structure, STRESS minus the
     mean of its other regimes, so structure-level differences cancel.

Both are read on per_position (owner canon) and leg_sum, because the L1 cells
differ by exactly the 3.0bp fly cost gap between the two conventions.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import mde as MDE  # noqa: E402

pd.set_option("display.width", 200)
pd.set_option("display.max_rows", 200)

MIN_TRADES = 5
MIN_EPISODES = 3


def main() -> int:
    df = pd.read_csv(LANE / "out" / "R1_regime_power.csv")
    df = df[(df.exec_mode != "eval_only") & (df.regime != "ALL")].copy()
    ok = df[(df.n_trades >= MIN_TRADES) & (df.n_episodes >= MIN_EPISODES)]

    for model in ("per_position", "leg_sum"):
        m = ok[ok.cost_model == model]
        print("=" * 92)
        print(f"1. EFFECT SIZE BY REGIME  --  {model}  (countable cells only)")
        print("=" * 92)
        g = m.groupby("regime").agg(
            cells=("name", "size"),
            trades=("n_trades", "sum"),
            mean_est=("est_net_bp", "mean"),
            median_est=("est_net_bp", "median"),
            mean_se=("se_used", "mean"),
            mean_mde=("mde_2802", "mean"),
        ).sort_values("mean_est", ascending=False)
        print(g.to_string(float_format=lambda x: f"{x:8.3f}"))
        print()

    print("=" * 92)
    print("2. PAIRED WITHIN STRUCTURE  --  STRESS minus that structure's other regimes")
    print("=" * 92)
    for model in ("per_position", "leg_sum"):
        m = ok[ok.cost_model == model]
        rows = []
        for name, sub in m.groupby("name"):
            s = sub[sub.regime == "STRESS"]
            o = sub[sub.regime != "STRESS"]
            if s.empty or o.empty:
                continue
            rows.append({
                "name": name,
                "stress": float(s.est_net_bp.iloc[0]),
                "others_mean": float(o.est_net_bp.mean()),
                "n_other_regimes": len(o),
                "diff": float(s.est_net_bp.iloc[0] - o.est_net_bp.mean()),
            })
        p = pd.DataFrame(rows)
        if p.empty:
            print(f"  {model}: no paired structures")
            continue
        d = p["diff"].to_numpy()
        n = len(d)
        se = float(d.std(ddof=1) / np.sqrt(n)) if n > 1 else float("nan")
        print(f"--- {model} ---")
        print(p.to_string(index=False, float_format=lambda x: f"{x:8.3f}"))
        print(f"  paired structures {n}   mean diff {d.mean():+.3f}bp   "
              + MDE.readable(float(d.mean()), se))
        print(f"  structures where STRESS is higher: "
              f"{int((d > 0).sum())}/{n}")
        print()

    print("=" * 92)
    print("3. IS IT JUST SAMPLE SIZE?  correlation of regime trade count with")
    print("   (a) mean effect size and (b) mean SE")
    print("=" * 92)
    for model in ("per_position", "leg_sum"):
        m = ok[ok.cost_model == model]
        g = m.groupby("regime").agg(trades=("n_trades", "sum"),
                                    est=("est_net_bp", "mean"),
                                    se=("se_used", "mean"))
        print(f"  {model:13s} corr(trades, effect) {g.trades.corr(g.est):+.3f}"
              f"   corr(trades, SE) {g.trades.corr(g.se):+.3f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
