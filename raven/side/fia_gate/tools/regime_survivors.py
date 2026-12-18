"""R1b -- which macro cells survive BOTH cost models, with power attached.

`verdicts.py` builds its CONDITIONAL-GO regime list (`good_regimes`) from
per_position only:

    in_band(hl) and net(pp,1x) > 0 and net(pp,2x) > 0 and n_trades >= 5

while its GO branch requires `cost_ok_both` (per_position AND leg_sum, 1x and
2x).  So a named regime is held to a weaker cost test than a GO.  In this lane
that matters more than usual, because the open owner question is exactly which
cost convention is right, and L1's whole-sample verdict flips on it
(+1.46 per_position vs -1.54 leg_sum).

This script asks the stricter question of every macro cell: is the edge there
under BOTH conventions, and is it big enough that this sample could see it.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

OK = {"POSITIVE", "MARGINAL"}

pd.set_option("display.width", 220)
pd.set_option("display.max_rows", 300)


def main() -> int:
    df = pd.read_csv(LANE / "out" / "R1_regime_power.csv")
    df = df[(df.exec_mode != "eval_only") & (df.regime != "ALL")]

    w = df.pivot_table(index=["lane", "name", "regime", "n_trades", "n_episodes"],
                       columns="cost_model",
                       values=["est_net_bp", "mde_2802", "verdict", "se_used"],
                       aggfunc="first")
    w.columns = [f"{a}_{b}" for a, b in w.columns]
    w = w.reset_index()

    w["both_ok"] = (w.verdict_per_position.isin(OK)
                    & w.verdict_leg_sum.isin(OK))
    w["pp_only"] = (w.verdict_per_position.isin(OK)
                    & ~w.verdict_leg_sum.isin(OK))

    cols = ["name", "regime", "n_trades", "n_episodes",
            "est_net_bp_per_position", "est_net_bp_leg_sum",
            "mde_2802_leg_sum", "verdict_per_position", "verdict_leg_sum"]

    print("=" * 112)
    print("A. cells that survive BOTH cost conventions with the effect at/above detectable")
    print("=" * 112)
    a = w[w.both_ok]
    print(a[cols].to_string(index=False, float_format=lambda x: f"{x:7.3f}")
          if len(a) else "   (none)")

    print()
    print("=" * 112)
    print("B. cells that survive per_position ONLY -- these are what a named regime rests on")
    print("=" * 112)
    b = w[w.pp_only]
    print(b[cols].to_string(index=False, float_format=lambda x: f"{x:7.3f}")
          if len(b) else "   (none)")

    print()
    print("=" * 112)
    print("C. by regime: how many cells are even countable, and how many survive")
    print("=" * 112)
    g = w.groupby("regime").agg(
        cells=("name", "size"),
        countable=("verdict_per_position",
                   lambda s: int((s != "THIN").sum())),
        pp_ok=("verdict_per_position", lambda s: int(s.isin(OK).sum())),
        both_ok=("both_ok", "sum"),
        trades=("n_trades", "sum"),
    )
    print(g.to_string())

    print()
    print("=" * 112)
    print("D. the regimes the published L1 verdict named -- held to the stricter test")
    print("=" * 112)
    nm = "L1_irs_fly_3s5s10s_5050"
    named = ["STRESS", "REFLATION", "STAGFLATION"]
    d = w[(w.name == nm) & (w.regime.isin(named))]
    print(d[cols].to_string(index=False, float_format=lambda x: f"{x:7.3f}"))
    print()
    print(f"   survive both conventions: {int(d.both_ok.sum())} of {len(d)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
