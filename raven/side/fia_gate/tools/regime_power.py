"""R1 -- macro-regime conditional re-test, with power attached to every cell.

Why this exists
---------------
`verdicts.py` answers "does this structure clear the gate" and reports a regime
list as a by-product.  It does NOT say, for a regime where the structure looks
dead, whether the sample could have detected anything at all.  Reading those
cells without a detectable-effect floor is how a null gets read as a negative.

So every cell here carries three numbers, in the lane's canonical convention
(`mde.py`, mirrored from `01_research/krw-transmission-path/src/mde.py`):

    est          mean net bp per trade, after cost and carry
    crit  = 1.645 * SE    one-sided 5%, power 50%   -> "is it significant"
    MDE   = 2.802 * SE    two-sided 5%, power 80%   -> "could we have seen it"

SE is reported BOTH by trade and clustered by regime EPISODE, and the verdict
uses `max` of the two.

Why the max and not just the clustered one.  Clustering is the right discipline
-- trades inside one episode share a macro state and a spread excursion, which
is what `verdicts.py` says about its own sign test.  But clustering only widens
SE when the within-episode correlation is POSITIVE.  Measured here it is often
negative (a mean-reverting book wins then loses inside one episode), and the
clustered SE came out SMALLER than the trade-level SE in 94 of 286 measured
cells -- median ratio 1.07, but down to 0.03.  A smaller SE makes a cell easier
to call significant, so taking the clustered number on its own would make this
tool more permissive than the naive one in a third of the cells, which is the
opposite of its job.  `max` is a deliberate conservative bound, not an
estimator: it guarantees the re-read is never looser than the trade-level read.
(Found by `tests/test_regime_power_contract.py`, which was written asserting
clustering could only widen SE -- the assumption was wrong, and the test fired.)

Scope note
----------
This re-reads the MEAN-REVERSION lanes (L1..L7), whose verdicts are already
published in `FIA0_feasibility_report.md`.  It does NOT touch the T01 trend
pre-registration -- that one is frozen and forward-scored, and opening its P&L
would void it.  Nothing here changes a rule: same frozen RULE, same costs, same
ALL-sample half-life for the exit, same regime labels.

Output
------
    out/R1_regime_power.csv     one row per structure x regime x cost model
    stdout                      the readable table + the recount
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
import mde as MDE  # noqa: E402
import regime as R  # noqa: E402

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))

#: frozen rule -- copied from run_gate.py; the contract test below pins them equal
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)

MIN_TRADES = 5          # verdicts.py's own floor for "countable"
MIN_EPISODES = 3        # below this, a clustered SE is not meaningful

pd.set_option("display.width", 250)
pd.set_option("display.max_columns", 40)
pd.set_option("display.max_rows", 400)


def episode_id(entry_dates: pd.DatetimeIndex, eps: pd.DataFrame) -> np.ndarray:
    """Which regime episode each trade was entered in (-1 if none)."""
    out = np.full(len(entry_dates), -1, dtype=int)
    starts = pd.to_datetime(eps["start"]).to_numpy()
    ends = pd.to_datetime(eps["end"]).to_numpy()
    d = pd.to_datetime(entry_dates).to_numpy()
    for k in range(len(eps)):
        out[(d >= starts[k]) & (d <= ends[k])] = k
    return out


def classify(est: float, se: float, n: int, n_ep: int) -> str:
    """Four outcomes, and "cannot measure" is NOT the same as "no".

    THIN        too few trades/episodes to say anything
    POSITIVE    significant and the effect is at/above what we could detect
    MARGINAL    clears crit but is below MDE -- significant, under-powered
    NEGATIVE    significantly against
    UNMEASURED  |est| < MDE and not significant: the sample cannot see it
    """
    if n < MIN_TRADES or n_ep < MIN_EPISODES or not np.isfinite(se) or se <= 0:
        return "THIN"
    crit = MDE.crit(se)
    mde_v = MDE.mde(se)
    if est > crit:
        return "POSITIVE" if est >= mde_v else "MARGINAL"
    if est < -crit:
        return "NEGATIVE"
    return "UNMEASURED" if abs(est) < mde_v else "FLAT"


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = LN.all_lanes(panel)
    panel_r = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    masks = R.regime_masks(panel_r)
    lab = panel_r["label"].dropna()
    eps_all = R.episodes(lab)

    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    n_trials = len(specs) * 7 * 2 * 2

    rows = []
    for s in specs:
        sp = s.spread.dropna()
        if sp.size < 200:
            continue
        hl_q = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        hl = float(hl_q.iloc[0]) if len(hl_q) else float("nan")

        for rname in ["ALL"] + list(R.REGIME_ORDER):
            mask = None if rname == "ALL" else masks[rname]
            eps = (eps_all if rname == "ALL"
                   else eps_all[eps_all["label"] == rname].reset_index(drop=True))
            for model in ("per_position", "leg_sum"):
                res = econ.run_rule(
                    sp, s.legs, COST, RULE, half_life_days=hl,
                    label=f"{s.name}|{rname}|{model}", mask=mask,
                    cost_multiplier=1.0, n_trials_for_dsr=n_trials,
                    cost_model=model, allowed_pos=s.allowed_pos,
                    pnl_spread=s.spread_pnl)

                nets = np.array([t.net_bp for t in res.trades], dtype=float)
                n = len(nets)
                if n:
                    ids = episode_id(
                        pd.DatetimeIndex([t.entry for t in res.trades]), eps)
                    ser = pd.Series(nets).groupby(ids).mean()
                    ep_means = ser[ser.index >= 0].to_numpy()
                else:
                    ep_means = np.array([])
                n_ep = len(ep_means)

                est = float(nets.mean()) if n else float("nan")
                se_tr = (float(nets.std(ddof=1) / np.sqrt(n))
                         if n > 1 else float("nan"))
                se_cl = (float(ep_means.std(ddof=1) / np.sqrt(n_ep))
                         if n_ep > 1 else float("nan"))
                # conservative bound -- see module docstring
                se_use = float(np.nanmax([se_tr, se_cl])) if (
                    np.isfinite(se_tr) or np.isfinite(se_cl)) else float("nan")

                rows.append({
                    "lane": s.lane, "name": s.name, "exec_mode": s.exec_mode,
                    "regime": rname, "cost_model": model,
                    "n_trades": n, "n_episodes": n_ep,
                    "est_net_bp": est,
                    "se_trade": se_tr, "se_episode": se_cl, "se_used": se_use,
                    "crit_1645": MDE.crit(se_use) if np.isfinite(se_use) else np.nan,
                    "mde_2802": MDE.mde(se_use) if np.isfinite(se_use) else np.nan,
                    "se_inflation": (se_cl / se_tr
                                     if np.isfinite(se_cl) and np.isfinite(se_tr)
                                     and se_tr > 0 else np.nan),
                    "verdict": classify(est, se_use, n, n_ep),
                })

    df = pd.DataFrame(rows)
    df.to_csv(LANE / "out" / "R1_regime_power.csv", index=False)

    exe = df[df.exec_mode != "eval_only"]
    cells = exe[(exe.regime != "ALL") & (exe.cost_model == "per_position")]

    print("=" * 94)
    print("RECOUNT -- how many macro cells can be counted at all")
    print("=" * 94)
    print(f"  executable structures          {exe.name.nunique()}"
          f"   (of {df.name.nunique()} registered)")
    print(f"  structure x regime cells       {len(cells)}")
    print(f"  cells with >= {MIN_TRADES} trades        "
          f"{int((cells.n_trades >= MIN_TRADES).sum())}")
    print(f"  cells with >= {MIN_EPISODES} episodes      "
          f"{int((cells.n_episodes >= MIN_EPISODES).sum())}")
    print(f"  cells countable (both)         "
          f"{int(((cells.n_trades >= MIN_TRADES) & (cells.n_episodes >= MIN_EPISODES)).sum())}")
    print(f"  total trades in all cells      {int(cells.n_trades.sum())}")
    print()
    print("  verdict mix (per_position, 1x cost):")
    for k, v in cells.verdict.value_counts().items():
        print(f"     {k:11s} {v:3d}")

    print()
    print("=" * 94)
    print("SE inflation from clustering by episode instead of by trade")
    print("=" * 94)
    ok = cells[np.isfinite(cells.se_inflation)]
    print(f"  cells measured {len(ok)}   median x{ok.se_inflation.median():.2f}"
          f"   max x{ok.se_inflation.max():.2f}")

    print()
    print("=" * 94)
    print("THE TWO STRUCTURES THAT CARRIED A VERDICT")
    print("=" * 94)
    for nm in ("L3_bss_cash_5y", "L1_irs_fly_3s5s10s_5050"):
        sub = df[(df.name == nm) & (df.cost_model == "per_position")]
        print()
        print(f"--- {nm} ---")
        print(sub[["regime", "n_trades", "n_episodes", "est_net_bp",
                   "se_used", "crit_1645", "mde_2802", "verdict"]]
              .to_string(index=False, float_format=lambda x: f"{x:8.3f}"))

    print()
    print("=" * 94)
    print("EVERY COUNTABLE CELL, BOTH COST MODELS")
    print("=" * 94)
    good = exe[(exe.regime != "ALL") & (exe.n_trades >= MIN_TRADES)
               & (exe.n_episodes >= MIN_EPISODES)]
    print(good[["name", "regime", "cost_model", "n_trades", "n_episodes",
                "est_net_bp", "mde_2802", "verdict"]]
          .sort_values(["name", "regime", "cost_model"])
          .to_string(index=False, float_format=lambda x: f"{x:8.3f}"))

    print()
    print(f"wrote out/R1_regime_power.csv  ({len(df)} rows)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
