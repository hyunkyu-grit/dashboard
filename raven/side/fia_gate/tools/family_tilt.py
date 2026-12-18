"""F2 -- the powered form of "which family in which macro state".

`family_map.py` built the obvious artifact: a 6-regime x 8-family grid of mean
net bp.  Both readings of it fail out-of-sample placebo -- picking the best
family per regime lands at the 84th percentile of random picks, vetoing the
worst at the 74th.  The diagnosis is that I split the sample again: 48 cell
means out of ~680 trades, and then took a max over 8 noisy cells per regime.

The powered form does not estimate 48 means.  It estimates ONE slope per
family:

    net_bp(trade) = family effect + beta[family] * z(conditioner at entry) + e

That is 8 numbers from 680 trades instead of 48, and it answers the same
question in a usable shape -- "when the macro conditioner moves, which families
get better and which get worse" -- which is what a sizing tilt needs.

Conditioner = `d_ust10y_bp` (UST10Y 63-day change), the one axis that showed
anything in the quintile grid and the one that is a market variable rather than
a statistical release.  Point-in-time by construction.

Then the tilt is tested the only way that counts: built on the first half,
applied to the second, against equal weight, with a placebo that keeps the
tilt's shape but breaks which family it belongs to.
"""

from __future__ import annotations

import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import mde as MDE  # noqa: E402

warnings.filterwarnings("ignore")

COND = "d_ust10y_bp"
MIN_TRADES = 25          # per family, to fit a slope at all

pd.set_option("display.width", 200)


def load() -> pd.DataFrame:
    tr = pd.read_csv(LANE / "out" / "F1_family_trades.csv",
                     parse_dates=["entry"])
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    tr[COND] = pr[COND].reindex(tr.entry).to_numpy()
    return tr.dropna(subset=[COND]).reset_index(drop=True)


def slopes(d: pd.DataFrame, mu: float, sd: float) -> pd.DataFrame:
    rows = []
    for fam, g in d.groupby("family"):
        if len(g) < MIN_TRADES:
            continue
        z = ((g[COND] - mu) / sd).to_numpy()
        y = (g.net_bp - g.net_bp.mean()).to_numpy()
        zc = z - z.mean()
        sxx = float((zc ** 2).sum())
        if sxx <= 0:
            continue
        b = float((zc * y).sum() / sxx)
        e = y - b * zc
        # SE clustered by calendar month
        mo = g.entry.dt.to_period("M").astype(str).to_numpy()
        meat = sum(float((zc[mo == m] * e[mo == m]).sum()) ** 2
                   for m in np.unique(mo))
        ng = len(np.unique(mo))
        se = float(np.sqrt(meat / sxx ** 2 * (ng / max(ng - 1, 1)))) if ng > 1 \
            else float("nan")
        rows.append({"family": fam, "n": len(g), "mean_bp": g.net_bp.mean(),
                     "slope": b, "SE": se, "crit": MDE.crit(se),
                     "MDE": MDE.mde(se)})
    return pd.DataFrame(rows).set_index("family")


def main() -> int:
    tr = load()
    mid = int(tr.entry.quantile(0.5).year)
    trn, tst = tr[tr.entry.dt.year < mid], tr[tr.entry.dt.year >= mid]
    mu, sd = float(trn[COND].mean()), float(trn[COND].std(ddof=1))

    print("=" * 100)
    print(f"F2 -- one slope per family on {COND}, not 48 cell means")
    print("=" * 100)
    print(f"  {len(tr)} trades, build {trn.entry.min().date()}.."
          f"{trn.entry.max().date()} ({len(trn)}), test "
          f"{tst.entry.min().date()}..{tst.entry.max().date()} ({len(tst)})")

    print()
    print("A. FULL SAMPLE slopes -- bp per 1sd of the conditioner")
    full = slopes(tr, float(tr[COND].mean()), float(tr[COND].std(ddof=1)))
    print(full.sort_values("slope").to_string(float_format=lambda x: f"{x:8.2f}"))
    print()
    print("   reading: a NEGATIVE slope means the family does worse when US")
    print("   10y has been rising. positive means it does better.")

    print()
    print("B. built on the first half only -- these are the numbers the tilt uses")
    b = slopes(trn, mu, sd)
    print(b.sort_values("slope").to_string(float_format=lambda x: f"{x:8.2f}"))

    print()
    print("C. does the SIGN of each slope hold in the second half?")
    t = slopes(tst, mu, sd)
    both = b.index.intersection(t.index)
    agree = 0
    for fam in both:
        same = np.sign(b.loc[fam, "slope"]) == np.sign(t.loc[fam, "slope"])
        agree += int(same)
        print(f"   {fam:9s} build {b.loc[fam, 'slope']:+7.2f}  "
              f"test {t.loc[fam, 'slope']:+7.2f}   "
              f"{'same sign' if same else 'FLIPPED'}")
    print(f"   signs held: {agree}/{len(both)}")

    print()
    print("D. the tilt, applied out of sample")
    print("   w(trade) = 1 + clip(-slope[family] * z / scale, -1, +1),")
    print("   so a family with a negative slope is sized UP when z is low.")
    zt = ((tst[COND] - mu) / sd).to_numpy()
    sc = float(np.abs(b["slope"]).max()) or 1.0
    w = np.ones(len(tst))
    for i, (fam, z) in enumerate(zip(tst.family, zt)):
        if fam in b.index:
            w[i] = 1.0 + float(np.clip(-b.loc[fam, "slope"] * z / sc, -1, 1))
    y = tst.net_bp.to_numpy()
    eq, tilt = float(y.mean()), float(np.average(y, weights=w))
    print(f"     equal weight   n {len(y):4d}   {eq:+7.3f}bp")
    print(f"     tilted         n {len(y):4d}   {tilt:+7.3f}bp"
          f"   gain {tilt - eq:+7.3f}bp")

    print()
    print("E. placebo -- keep the slopes, shuffle WHICH family each belongs to")
    rng = np.random.default_rng(0)
    fams = list(b.index)
    draws = []
    for _ in range(500):
        perm = dict(zip(fams, rng.permutation(fams)))
        wp = np.ones(len(tst))
        for i, (fam, z) in enumerate(zip(tst.family, zt)):
            src = perm.get(fam)
            if src is not None:
                wp[i] = 1.0 + float(np.clip(-b.loc[src, "slope"] * z / sc, -1, 1))
        draws.append(float(np.average(y, weights=wp)) - eq)
    draws = np.array(draws)
    real = tilt - eq
    print(f"     real {real:+.3f}bp   placebo median {np.median(draws):+.3f}"
          f"   p95 {np.quantile(draws, 0.95):+.3f}"
          f"   percentile {float((draws < real).mean()):.0%}")
    print()
    print("   (the placebo keeps every slope value and the conditioner path; the")
    print("    only thing it breaks is the family each slope is attached to --")
    print("    so it isolates 'does the MAP matter' from 'does tilting matter'.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
