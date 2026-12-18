"""C01-ML -- several macro conditions at once, on OUR target, walk-forward.

Prior art first (the lane rule that has changed the answer twice):
  01_research/krw-macro-operate  XGB v1..v3 + GRU + k-NN, 2026-10-14
      selection-window SR up to 1.49, out-of-sample 2017..24 negative in
      essentially every cell; +22 cross-asset features lift it to ~0, never
      positive; date flags unused by the learner (gain 0.000); the
      high-confidence gate FLIPS out of sample.  GRU beat linear (+0.1424) but
      not k-NN (+0.2686), and k-NN itself sits at the 80th percentile of
      circular-shift placebos (standard is 95th).  49 RANDOM feature sets were
      all positive -- that was the "robustness".  Random 4 axes beat the chosen 4.
  01_research/curve-ml-lit/JUDGMENT_2026-09-28.md
      729 papers screened.  The RFS 2021 headline was leakage (RF R2oos 26.6%
      -> -5.9% corrected).  Real-time macro data removes 2/3 of the increment.
      Linear beats ML across every maturity and setting.  Feature ceiling at
      ~250 monthly observations is 5-10 active features.
      KR10Y 12m variance: Korean curve L/S/C 74.3%, US 25.0%,
      Korean domestic macro 0.7%.

Those lanes targeted KRW DIRECTION and the curve.  Ours is spread mean
reversion, so the transfer is not automatic -- hence this script, which asks
the question on our own 598 trades with the same accounting as everything else.

Protocol, fixed before looking:
  * target   = trade net bp (per_position, 1x), within-structure demeaned
  * features = the 6 point-in-time regime axes, standardised on PAST data only
  * walk-forward: train on everything before year Y, predict year Y, step
  * models   = mean (baseline), ridge, random forest, gradient boosting
  * sizing   = w = 1 + clip(prediction / train sd, -1, +1), so w in [0, 2],
               the same shape as the single-conditioner SCALE rule
  * compared against: ungated, and the single-variable Q1 rule
  * placebo  = circular shift of the feature block by +-1..5 years, 10 draws
"""

from __future__ import annotations

import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import yaml  # noqa: E402

import econ  # noqa: E402
import lanes as LN  # noqa: E402

warnings.filterwarnings("ignore")

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)
FEATS = ["d_ust10y_bp", "base_rate", "credit_bp", "exports_yoy",
         "cpi_accel", "d_usdkrw_pct"]
FIRST_TEST_YEAR = 2016          # needs a few years of training first

pd.set_option("display.width", 200)


def build_trades() -> pd.DataFrame:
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
        res = econ.run_rule(
            sp, s.legs, COST, RULE, half_life_days=hl, mask=None,
            label=f"{s.name}|ALL|per_position", cost_multiplier=1.0,
            n_trials_for_dsr=1, cost_model="per_position",
            allowed_pos=s.allowed_pos, pnl_spread=s.spread_pnl)
        for t in res.trades:
            recs.append({"name": s.name, "entry": pd.Timestamp(t.entry),
                         "net_bp": t.net_bp})
    tr = pd.DataFrame(recs).sort_values("entry").reset_index(drop=True)
    tr = tr.join(pr[FEATS], on="entry")
    tr["y"] = tr.net_bp - tr.groupby("name").net_bp.transform("mean")
    tr["year"] = tr.entry.dt.year
    return tr.dropna(subset=FEATS).reset_index(drop=True)


def models():
    from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
    from sklearn.linear_model import Ridge
    return {
        "mean (baseline)": None,
        "ridge": Ridge(alpha=10.0),
        "random forest": RandomForestRegressor(
            n_estimators=200, max_depth=3, min_samples_leaf=20, random_state=0),
        "grad boosting": GradientBoostingRegressor(
            n_estimators=100, max_depth=2, learning_rate=0.05, random_state=0),
    }


def walk_forward(tr: pd.DataFrame, feats: list[str]) -> pd.DataFrame:
    out = []
    years = sorted(y for y in tr.year.unique() if y >= FIRST_TEST_YEAR)
    for label, mdl in models().items():
        preds, ys, yrs = [], [], []
        for y in years:
            trn = tr[tr.year < y]
            tst = tr[tr.year == y]
            if len(trn) < 100 or tst.empty:
                continue
            mu = trn[feats].mean()
            sd = trn[feats].std(ddof=1).replace(0, np.nan)
            xtr = ((trn[feats] - mu) / sd).fillna(0.0).to_numpy()
            xts = ((tst[feats] - mu) / sd).fillna(0.0).to_numpy()
            if mdl is None:
                p = np.full(len(tst), float(trn.y.mean()))
            else:
                from sklearn.base import clone
                m = clone(mdl).fit(xtr, trn.y.to_numpy())
                p = m.predict(xts)
            s = float(trn.y.std(ddof=1)) or 1.0
            preds.append(np.clip(p / s, -1, 1))
            ys.append(tst.y.to_numpy())
            yrs.append(tst.year.to_numpy())
        if not preds:
            continue
        pr_, yv, yr = (np.concatenate(preds), np.concatenate(ys),
                       np.concatenate(yrs))
        w = 1.0 + pr_
        wm = float(np.average(yv, weights=w)) if w.sum() > 0 else np.nan
        ir = (float(np.mean(yv * w)) / float(np.std(yv * w, ddof=1))
              * np.sqrt(len(yv) / (yr.max() - yr.min() + 1)))
        out.append({"model": label, "n_oos": len(yv),
                    "equal_wt_bp": float(yv.mean()), "ml_wt_bp": wm,
                    "diff_bp": wm - float(yv.mean()),
                    "corr(pred,real)": float(np.corrcoef(pr_, yv)[0, 1]),
                    "IR": ir})
    return pd.DataFrame(out)


def main() -> int:
    tr = build_trades()
    print("=" * 104)
    print(f"C01-ML  --  {len(tr)} trades with all 6 features, "
          f"{tr.year.min()}..{tr.year.max()}; out-of-sample from {FIRST_TEST_YEAR}")
    print("=" * 104)

    res = walk_forward(tr, FEATS)
    print()
    print("A. all 6 macro features at once, walk-forward (train < Y, predict Y)")
    print(res.to_string(index=False, float_format=lambda x: f"{x:9.3f}"))

    print()
    print("B. the single conditioner, same out-of-sample window, for comparison")
    print("   threshold is PAST-ONLY (expanding 20th percentile, shifted) so the")
    print("   comparison is apples to apples with the walk-forward above.")
    thr = tr.d_ust10y_bp.expanding(min_periods=100).quantile(0.2).shift(1)
    oos = tr[tr.year >= FIRST_TEST_YEAR]
    on = oos[oos.d_ust10y_bp <= thr.loc[oos.index]]
    print(f"   ungated          n {len(oos):4d}   {oos.y.mean():+.3f}bp")
    print(f"   UST10Y bottom Q  n {len(on):4d}   {on.y.mean():+.3f}bp"
          f"   diff {on.y.mean() - oos.y.mean():+.3f}bp")
    # and the SCALE form, which keeps every trade
    rk = tr.d_ust10y_bp.expanding(min_periods=100).apply(
        lambda s: float((s.iloc[:-1] < s.iloc[-1]).mean()), raw=False).shift(1)
    w = 2.0 * (1.0 - rk.loc[oos.index])
    ok = w.notna()
    print(f"   SCALE (all kept) n {int(ok.sum()):4d}   "
          f"{np.average(oos.y[ok], weights=w[ok]):+.3f}bp"
          f"   diff {np.average(oos.y[ok], weights=w[ok]) - oos.y[ok].mean():+.3f}bp")

    print()
    print("C. placebo -- circular shift of the WHOLE feature block, 10 draws")
    rows = []
    for k, shift in enumerate([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]):
        sh = tr.copy()
        n = len(sh)
        roll = int(shift * n / (tr.year.max() - tr.year.min() + 1))
        sh[FEATS] = np.roll(sh[FEATS].to_numpy(), roll, axis=0)
        r = walk_forward(sh, FEATS)
        rows.append(r.set_index("model")["diff_bp"].rename(f"shift{shift:+d}"))
    pl = pd.concat(rows, axis=1)
    print(pl.to_string(float_format=lambda x: f"{x:7.3f}"))
    print()
    real = res.set_index("model")["diff_bp"]
    print("   real vs placebo distribution:")
    for m in pl.index:
        p = pl.loc[m].to_numpy()
        pct = float((p < real[m]).mean())
        print(f"     {m:18s} real {real[m]:+7.3f}  placebo median "
              f"{np.median(p):+7.3f}  percentile {pct:5.0%}"
              f"   {'clears 95%' if pct >= 0.95 else 'does NOT clear 95%'}")

    print()
    print("not deducted: no transaction cost on the size changes, no sizing cap,")
    print("no multiple-testing adjustment across the four models.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
