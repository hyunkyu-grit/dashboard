"""R2 -- "can we just split the macro regimes more finely?"

The intuition behind the question is right: the economy is composite, and
"growth is up" hides whether it is exports or domestic demand.  But splitting
is the wrong lever, and this script shows why with the lane's own numbers and
then measures the alternative.

PART 1 -- the arithmetic of splitting.
   Trades are a fixed budget.  Cutting time into more boxes does not create
   trades, it divides the ones we have.  Cells grow multiplicatively while
   trades per cell shrink, and the standard error of a cell goes as
   1/sqrt(trades in that cell).  So finer regimes make the exact problem R1
   found strictly worse.  Printed for the real trade count.

PART 2 -- the alternative that uses the SAME intuition without boxes.
   Instead of partitioning time and estimating a separate mean per box, put
   the macro variable in as a CONTINUOUS conditioner on every trade at once:

       net_bp(trade) = structure effect + beta * z(macro at entry) + e

   One number per macro variable, estimated on all trades.  Power then scales
   with the TOTAL trade count, not with trades-per-box.  That is the whole
   difference: boxes divide the sample, a slope shares it.

   Every conditioner is the point-in-time axis already built by `regime.py`
   (vintage-lagged, past-only), so this adds no look-ahead.  SE is clustered
   by regime episode AND by calendar month; the wider of the two is used.

Scope: re-reads the already-published mean-reversion lanes.  Any POSITIVE here
would be a hypothesis to pre-register, not a result -- this lane already has
856 backtests on its contamination ledger.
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
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)

#: the point-in-time axes regime.py already produces
CONDITIONERS = {
    "exports_yoy": "exports YoY (the growth axis)",
    "cpi_accel": "CPI YoY acceleration (inflation axis)",
    "credit_bp": "credit spread level, bp (financial conditions axis)",
    "d_ust10y_bp": "UST10Y 63d change, bp (global axis)",
    "d_usdkrw_pct": "USDKRW 63d change, % (global axis)",
    "base_rate": "BOK base rate, % (policy axis)",
}

pd.set_option("display.width", 220)
pd.set_option("display.max_rows", 200)


def cluster_se(y: np.ndarray, x: np.ndarray, groups: np.ndarray) -> float:
    """Cluster-robust SE of the slope in y ~ a + b x, clustered on groups."""
    x = x - x.mean()
    sxx = float((x ** 2).sum())
    if sxx <= 0:
        return float("nan")
    b = float((x * y).sum() / sxx)
    a = float(y.mean() - b * x.mean())
    e = y - a - b * x
    meat = 0.0
    for g in np.unique(groups):
        m = groups == g
        meat += float((x[m] * e[m]).sum()) ** 2
    n, k = len(y), 2
    ng = len(np.unique(groups))
    if ng <= 1 or n <= k:
        return float("nan")
    corr = (ng / (ng - 1.0)) * ((n - 1.0) / (n - k))
    return float(np.sqrt(corr * meat / (sxx ** 2)))


def slope(y: np.ndarray, x: np.ndarray) -> float:
    xc = x - x.mean()
    sxx = float((xc ** 2).sum())
    return float((xc * y).sum() / sxx) if sxx > 0 else float("nan")


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = [s for s in LN.all_lanes(panel) if s.exec_mode != "eval_only"]
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    lab = pr["label"].dropna()
    eps = R.episodes(lab)
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")

    # ---------------------------------------------------------- collect trades
    recs = []
    for s in specs:
        sp = s.spread.dropna()
        if sp.size < 200:
            continue
        q = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        hl = float(q.iloc[0]) if len(q) else float("nan")
        for model in ("per_position", "leg_sum"):
            res = econ.run_rule(
                sp, s.legs, COST, RULE, half_life_days=hl,
                label=f"{s.name}|ALL|{model}", mask=None, cost_multiplier=1.0,
                n_trials_for_dsr=1, cost_model=model,
                allowed_pos=s.allowed_pos, pnl_spread=s.spread_pnl)
            for t in res.trades:
                recs.append({"name": s.name, "cost_model": model,
                             "entry": pd.Timestamp(t.entry), "net_bp": t.net_bp})
    tr = pd.DataFrame(recs)

    # attach the point-in-time macro axes at entry
    tr = tr.join(pr[list(CONDITIONERS) + ["label"]], on="entry")
    tr["month"] = tr.entry.dt.to_period("M").astype(str)
    ep_id = np.full(len(tr), -1, dtype=int)
    st = pd.to_datetime(eps["start"]).to_numpy()
    en = pd.to_datetime(eps["end"]).to_numpy()
    d = tr.entry.to_numpy()
    for k in range(len(eps)):
        ep_id[(d >= st[k]) & (d <= en[k])] = k
    tr["episode"] = ep_id

    n_all = int((tr.cost_model == "per_position").sum())

    print("=" * 100)
    print("PART 1 -- what splitting costs. Trades are a fixed budget.")
    print("=" * 100)
    print(f"  executable structures {tr.name.nunique()}"
          f"   trades available (per_position, whole sample) {n_all}")
    print()
    print("  if we partition time into K macro boxes, each structure x box cell holds:")
    print()
    print(f"    {'axes':46s} {'boxes':>6s} {'cells':>7s} {'trades/cell':>12s} {'countable?':>11s}")
    designs = [
        ("today: growth x inflation, 6 by priority", 6),
        ("+ consumption up/down", 12),
        ("+ consumption, + exports separated from growth", 24),
        ("full cross of the 5 axes already built", 48),
        ("+ consumption on the full cross", 96),
    ]
    n_struct = tr.name.nunique()
    for lbl, k in designs:
        cells = n_struct * k
        per = n_all / cells
        print(f"    {lbl:46s} {k:6d} {cells:7d} {per:12.2f} "
              f"{'yes' if per >= 5 else 'NO':>11s}")
    print()
    print("  R1 measured the K=6 column for real: of 150 cells, 48 were countable")
    print("  and 38 of those were UNMEASURED. Doubling K halves trades per cell,")
    print("  so every finer design is strictly worse. Splitting cannot be the fix.")

    # ------------------------------------------------- PART 2: continuous slopes
    print()
    print("=" * 100)
    print("PART 2 -- the same intuition without boxes: one slope per macro variable,")
    print("          estimated on every trade at once (structure effect removed).")
    print("=" * 100)
    for model in ("per_position", "leg_sum"):
        sub = tr[tr.cost_model == model].copy()
        # remove the structure effect so this is within-structure variation
        sub["y"] = sub.net_bp - sub.groupby("name").net_bp.transform("mean")
        print()
        print(f"--- {model}  (n = {len(sub)} trades, "
              f"{sub.name.nunique()} structures, "
              f"{sub.episode.nunique()} episodes, {sub.month.nunique()} months) ---")
        print(f"    {'conditioner':34s} {'slope/1sd':>10s} {'SE':>8s} "
              f"{'crit':>8s} {'MDE':>8s}  verdict")
        for col, desc in CONDITIONERS.items():
            m = sub[sub[col].notna()]
            if len(m) < 50:
                print(f"    {desc:34s} {'--':>10s} too few observations")
                continue
            x = m[col].to_numpy(dtype=float)
            sd = x.std(ddof=1)
            if not np.isfinite(sd) or sd == 0:
                continue
            z = (x - x.mean()) / sd
            y = m.y.to_numpy(dtype=float)
            b = slope(y, z)
            se_ep = cluster_se(y, z, m.episode.to_numpy())
            se_mo = cluster_se(y, z, m.month.to_numpy())
            se = float(np.nanmax([se_ep, se_mo]))
            v = ("POSITIVE" if abs(b) >= MDE.mde(se)
                 else "MARGINAL" if abs(b) > MDE.crit(se) else "UNMEASURED")
            print(f"    {desc:34s} {b:+10.3f} {se:8.3f} "
                  f"{MDE.crit(se):8.3f} {MDE.mde(se):8.3f}  {v}")

    print()
    print("  slope is bp per 1 standard deviation of the conditioner, so it is")
    print("  directly comparable to the ~1bp round-trip cost. SE is the wider of")
    print("  episode- and month-clustered. Scaling uses full-sample sd (affects the")
    print("  units, not the test).")
    print("  NOTE the two cost models give IDENTICAL slopes. Cost is a constant per")
    print("  structure, so removing the structure mean removes it -- this design is")
    print("  immune to the open per_position-vs-leg_sum question that decides L1.")

    # ------------------------------------------- PART 3: the domestic-demand ask
    print()
    print("=" * 100)
    print("PART 3 -- the composition question directly: is it exports, or domestic?")
    print("=" * 100)
    print("  Consumption spending is NOT in the vintage cube on this machine.")
    print("  What has real vintages for KOR: EX, IM, CP, PRVM (manufacturing")
    print("  production), UNEMP, LI_TR. So domestic demand is proxied by")
    print("  production and the labour market, built with the SAME point-in-time")
    print("  rule as the registered axes (edition + 1 month, then +1 business day).")
    print()
    cfg = R.load_cfg()
    lag = int(cfg["lookahead"]["monthly_vintage"]["edition_lag_months"])
    extra = int(cfg["lookahead"]["extra_business_day_lag"])
    sessions = pr.index

    extra_cond = {}
    for meas, desc in (("PRVM", "manufacturing production YoY (domestic)"),
                       ("UNEMP", "unemployment YoY ratio (labour market)"),
                       ("IM", "imports YoY (domestic absorption)"),
                       ("LI_TR", "OECD leading indicator YoY")):
        try:
            pit = LN.L.pit_yoy_from_vintage(meas, edition_lag_months=lag)
            s = R._asof_step(pit["yoy"], pit["available_from"], sessions, extra)
            extra_cond[meas] = (desc, s)
            print(f"  built {meas:6s} editions {len(pit):4d}  "
                  f"first usable {pit['available_from'].min().date()}")
        except Exception as exc:                      # noqa: BLE001
            print(f"  {meas:6s} UNAVAILABLE -- {type(exc).__name__}: {exc}")
    print()

    sub = tr[tr.cost_model == "per_position"].copy()
    sub["y"] = sub.net_bp - sub.groupby("name").net_bp.transform("mean")
    print(f"    {'conditioner':38s} {'n':>5s} {'slope/1sd':>10s} {'SE':>8s} "
          f"{'crit':>8s} {'MDE':>8s}  verdict")
    for meas, (desc, s) in extra_cond.items():
        v = s.reindex(sub.entry).to_numpy(dtype=float)
        m = np.isfinite(v)
        if m.sum() < 50:
            print(f"    {desc:38s} {int(m.sum()):5d}  too few observations")
            continue
        x = v[m]
        z = (x - x.mean()) / x.std(ddof=1)
        y = sub.y.to_numpy(dtype=float)[m]
        b = slope(y, z)
        se = float(np.nanmax([
            cluster_se(y, z, sub.episode.to_numpy()[m]),
            cluster_se(y, z, sub.month.to_numpy()[m])]))
        vd = ("POSITIVE" if abs(b) >= MDE.mde(se)
              else "MARGINAL" if abs(b) > MDE.crit(se) else "UNMEASURED")
        print(f"    {desc:38s} {int(m.sum()):5d} {b:+10.3f} {se:8.3f} "
              f"{MDE.crit(se):8.3f} {MDE.mde(se):8.3f}  {vd}")
    print()
    print("  These four were NOT in the pre-registered axis set. Running them adds")
    print("  to the contamination ledger -- read the MDE column, not the slope.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
