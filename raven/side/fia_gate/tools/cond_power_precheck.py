"""C01 PRECHECK -- before registering a conditional rule, can it ever be judged?

The lane's own rule, learned the expensive way in `krw-transmission-path`:
compute the MDE BEFORE registering, not after.  A pre-registration that needs
900 years of data is not a pre-registration, it is a way of never being wrong.

So this answers three questions with numbers, using only the whole-sample data
already seen (it produces no new verdict):

  1. How big is the gated-minus-ungated effect, historically?
  2. What standard error would a forward sample of N trades give, and how many
     trades does 80% power on THAT effect need?
  3. At the historical trade rate, how many years is that?

If the answer to (3) is decades, the honest output is a sizing prior with no
claim of significance -- and the registration has to say so in its own text.

Two candidate rules, both zero-parameter beyond a frozen sign:
  GATE   trade only when the conditioner is on the favourable side of its own
         PAST-ONLY median (expanding, min 250 sessions). One bit, no threshold
         search.
  SCALE  size the trade by the conditioner's past-only percentile rank, mapped
         to [0, 2] in the favourable direction. Keeps every trade, so it throws
         away less sample than GATE -- which matters when sample is the binding
         constraint.
"""

from __future__ import annotations

import io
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

#: frozen directions, read off R2 (regime_finer_or_continuous.py).
#: +1 means "higher value of this conditioner is FAVOURABLE for the book".
DIRECTION = {
    "d_ust10y_bp": -1,     # R2 slope -1.075 per 1sd  -> lower is better
    "base_rate": +1,       # R2 slope +1.280 per 1sd  -> higher is better
}
MIN_HIST = 250             # sessions before a past-only median is allowed


def past_only_median(s: pd.Series, min_periods: int = MIN_HIST) -> pd.Series:
    return s.expanding(min_periods=min_periods).median().shift(1)


def past_only_rank(s: pd.Series, min_periods: int = MIN_HIST) -> pd.Series:
    """Percentile rank of today's value within everything BEFORE today."""
    v = s.to_numpy(dtype=float)
    out = np.full(len(v), np.nan)
    for i in range(min_periods, len(v)):
        hist = v[:i]
        hist = hist[np.isfinite(hist)]
        if hist.size >= min_periods and np.isfinite(v[i]):
            out[i] = float((hist < v[i]).mean())
    return pd.Series(out, index=s.index)


def cluster_se(y: np.ndarray, groups: np.ndarray) -> float:
    """SE of a mean, clustered: SE of the cluster means."""
    s = pd.Series(y).groupby(groups).mean().to_numpy()
    return float(s.std(ddof=1) / np.sqrt(len(s))) if len(s) > 1 else float("nan")


class Tee:
    """Print to stdout AND to out/C01_precheck.txt, so the registration can
    point at a file instead of copying the numbers into its own prose."""

    def __init__(self, path):
        self.f = io.open(path, "w", encoding="utf-8", newline="")

    def write(self, s):
        sys.__stdout__.write(s)
        self.f.write(s)

    def flush(self):
        sys.__stdout__.flush()
        self.f.flush()


def main() -> int:
    (LANE / "out").mkdir(exist_ok=True)
    sys.stdout = Tee(LANE / "out" / "C01_precheck.txt")
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = [s for s in LN.all_lanes(panel) if s.exec_mode != "eval_only"]
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    eps = R.episodes(pr["label"].dropna())
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")

    cond = {}
    for col, d in DIRECTION.items():
        s = pr[col].astype(float)
        cond[col] = {
            "fav": (s > past_only_median(s)) if d > 0 else (s < past_only_median(s)),
            "rank": past_only_rank(s) if d > 0 else (1.0 - past_only_rank(s)),
        }

    recs = []
    for sp_spec in specs:
        sp = sp_spec.spread.dropna()
        if sp.size < 200:
            continue
        q = mr.loc[(mr["name"] == sp_spec.name) & (mr["regime"] == "ALL"),
                   "half_life"]
        hl = float(q.iloc[0]) if len(q) else float("nan")
        res = econ.run_rule(
            sp, sp_spec.legs, COST, RULE, half_life_days=hl, mask=None,
            label=f"{sp_spec.name}|ALL|per_position", cost_multiplier=1.0,
            n_trials_for_dsr=1, cost_model="per_position",
            allowed_pos=sp_spec.allowed_pos, pnl_spread=sp_spec.spread_pnl)
        for t in res.trades:
            recs.append({"name": sp_spec.name, "entry": pd.Timestamp(t.entry),
                         "net_bp": t.net_bp})
    tr = pd.DataFrame(recs).sort_values("entry").reset_index(drop=True)

    ep_id = np.full(len(tr), -1, dtype=int)
    st, en = pd.to_datetime(eps["start"]).to_numpy(), pd.to_datetime(eps["end"]).to_numpy()
    d = tr.entry.to_numpy()
    for k in range(len(eps)):
        ep_id[(d >= st[k]) & (d <= en[k])] = k
    tr["episode"] = ep_id
    tr["y"] = tr.net_bp - tr.groupby("name").net_bp.transform("mean")

    span_years = (tr.entry.max() - tr.entry.min()).days / 365.25
    rate = len(tr) / span_years

    print("=" * 100)
    print("C01 PRECHECK -- is a conditional rule judgeable at all?")
    print("=" * 100)
    print(f"  trades {len(tr)}   span {span_years:.1f}y   "
          f"rate {rate:.1f} trades/year (all {tr.name.nunique()} executable structures)")
    print(f"  ungated mean net {tr.net_bp.mean():+.3f}bp  "
          f"(within-structure demeaned: {tr.y.mean():+.3f} by construction)")
    print()

    for col in DIRECTION:
        fav = cond[col]["fav"].reindex(tr.entry).to_numpy()
        rk = cond[col]["rank"].reindex(tr.entry).to_numpy(dtype=float)
        have = np.isfinite(rk) & pd.notna(fav)
        y = tr.y.to_numpy(dtype=float)
        g = tr.episode.to_numpy()
        f = np.asarray(fav == True)  # noqa: E712

        print("-" * 100)
        print(f"  conditioner {col}   (favourable = "
              f"{'above' if DIRECTION[col] > 0 else 'below'} past-only median)")
        print(f"    usable trades {int(have.sum())} of {len(tr)}  "
              f"(first {MIN_HIST} sessions have no past-only median)")

        m = have & f
        u = have & ~f
        if m.sum() < 10 or u.sum() < 10:
            print("    too few on one side to compare")
            continue

        eff = float(y[m].mean() - y[u].mean())
        se = float(np.sqrt(cluster_se(y[m], g[m]) ** 2
                           + cluster_se(y[u], g[u]) ** 2))
        print(f"    GATE   favourable n {int(m.sum()):4d} mean {y[m].mean():+.3f}bp"
              f"   adverse n {int(u.sum()):4d} mean {y[u].mean():+.3f}bp")
        print(f"           effect {eff:+.3f}bp   {MDE.readable(eff, se)}")

        # how many trades would 80% power on THIS effect need?
        if abs(eff) > 1e-9 and np.isfinite(se):
            n_now = int(m.sum() + u.sum())
            se_target = abs(eff) / MDE.K_MDE
            n_need = n_now * (se / se_target) ** 2
            yrs = n_need / rate
            print(f"           for 80% power on {abs(eff):.3f}bp: need SE <= "
                  f"{se_target:.3f} => n ~ {n_need:,.0f} trades = "
                  f"**{yrs:,.0f} years** at {rate:.1f}/yr")

        # SCALE version: keeps all trades, weight 0..2 by past-only rank
        w = 2.0 * rk[have]
        ys = y[have]
        wm = float(np.average(ys, weights=w)) if w.sum() > 0 else float("nan")
        se_s = cluster_se(ys * w / w.mean(), g[have])
        print(f"    SCALE  weighted mean {wm:+.3f}bp vs unweighted "
              f"{ys.mean():+.3f}bp   diff {wm - ys.mean():+.3f}bp"
              f"   {MDE.readable(wm - ys.mean(), se_s)}")

    print()
    print("=" * 100)
    print("  Read the years column. If it is decades, a forward-scored gate cannot")
    print("  be judged, and the registration must say it is a sizing prior.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
