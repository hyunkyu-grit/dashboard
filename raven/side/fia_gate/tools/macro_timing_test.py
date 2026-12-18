"""Does Korean macro fail to matter, or does it just arrive late?

[OWNER] "so the curve moves by itself and not Korean macro?? that can't be right"

Fair objection, and the number I quoted does not say what I made it say.  The
BOK 2026-15 decomposition (KR10Y 12m variance: curve L/S/C 74.3%, US block
25.0%, Korean macro 0.7%) comes from a 9-variable 2-block GDTSM in which ONLY
the three curve factors are spanned and the other six variables -- Korean
expected inflation, IP, and the US block -- are unspanned BY CONSTRUCTION.
This desk's own close-reading note already warned about it:

    "곡선 3요인만 spanned이므로 거시변수는 원리적으로 횡단면 적합을 못 바꾼다 ...
     읽는 사람이 이걸 성능으로 오독하기 쉽다"
    -- 01_research/krw-macro-regime/docs/LIT_BOK2026-15_한미장기금리동조화.md:84

So part of that split is an architectural assumption, not a measurement.  The
same note also records that domestic shocks enter through the TERM PREMIUM, not
through expectations (line 109) -- i.e. Korean macro does move the curve, it
just does not show up where a policy-expectations model looks.

This script tests the part we can settle with our own data: is our result
("exports / CPI / production conditioners are unmeasurable") about ECONOMICS or
about TIMESTAMPS?  Same macro series, dated two ways:

    TRADABLE   dated at `available_from`  -- the vintage rule we must obey
                                            (edition month + 1, then +1 bday)
    ORACLE     dated at `latest_period`   -- when the economy was actually
                                            doing it. Unusable for trading;
                                            the point is the comparison.

If ORACLE conditions the book and TRADABLE does not, then Korean macro does
move the curve and the release calendar is what stops us using it.  If neither
works, the economics really is thin at our horizon.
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
import loaders as L  # noqa: E402
import regime as R  # noqa: E402

warnings.filterwarnings("ignore")

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)
MEASURES = {"EX": "exports YoY", "CP": "CPI YoY", "PRVM": "production YoY",
            "IM": "imports YoY", "UNEMP": "unemployment YoY"}
NQ = 5


def step(values: pd.Series, dates: pd.Series,
         sessions: pd.DatetimeIndex, extra: int) -> pd.Series:
    """Same asof-step regime.py uses, but the date column is a parameter."""
    return R._asof_step(values, dates, sessions, extra)


def trades() -> pd.DataFrame:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = [s for s in LN.all_lanes(panel) if s.exec_mode != "eval_only"]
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
    tr = pd.DataFrame(recs)
    tr["y"] = tr.net_bp - tr.groupby("name").net_bp.transform("mean")
    return tr


def main() -> int:
    cfg = R.load_cfg()
    lag = int(cfg["lookahead"]["monthly_vintage"]["edition_lag_months"])
    extra = int(cfg["lookahead"]["extra_business_day_lag"])
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    sessions = pr.index
    tr = trades()

    print("=" * 100)
    print("Same macro series, two datings. TRADABLE = when we learn it,")
    print("ORACLE = when the economy did it (not tradable; for comparison only).")
    print("=" * 100)
    print()
    print(f"  {'series':18s} {'dating':9s} {'n':>5s} {'Q1':>8s} {'Q3':>8s} "
          f"{'Q5':>8s} {'Q5-Q1':>8s} {'best':>8s}  lag(months)")

    for meas, desc in MEASURES.items():
        try:
            pit = L.pit_yoy_from_vintage(meas, edition_lag_months=lag)
        except Exception as exc:                            # noqa: BLE001
            print(f"  {desc:18s} UNAVAILABLE ({type(exc).__name__})")
            continue
        # realised publication lag, in months, measured not assumed
        per = pd.PeriodIndex(pit["latest_period"], freq="M").to_timestamp(how="end")
        lag_m = ((pit["available_from"] - per).dt.days / 30.44)
        oracle_date = pd.PeriodIndex(
            pit["latest_period"], freq="M").to_timestamp(how="start")

        for dating, dates in (("TRADABLE", pit["available_from"]),
                              ("ORACLE", pd.Series(oracle_date))):
            s = step(pit["yoy"], dates, sessions, extra if dating == "TRADABLE" else 0)
            v = s.reindex(tr.entry).to_numpy(dtype=float)
            m = np.isfinite(v)
            if m.sum() < 150:
                print(f"  {desc:18s} {dating:9s} {int(m.sum()):5d}  too few")
                continue
            d = pd.DataFrame({"y": tr.y.to_numpy()[m], "x": v[m]})
            d["q"] = pd.qcut(d.x, NQ, labels=False, duplicates="drop") + 1
            g = d.groupby("q").y.mean()
            best = g.idxmax()
            print(f"  {desc:18s} {dating:9s} {int(m.sum()):5d} "
                  f"{g.get(1, np.nan):8.2f} {g.get(3, np.nan):8.2f} "
                  f"{g.get(NQ, np.nan):8.2f} "
                  f"{g.get(NQ, np.nan) - g.get(1, np.nan):8.2f} "
                  f"{'Q' + str(best):>8s}"
                  + (f"  median {lag_m.median():.1f} (p10 {lag_m.quantile(0.1):.1f},"
                     f" p90 {lag_m.quantile(0.9):.1f})" if dating == "TRADABLE" else ""))
        print()

    print("=" * 100)
    print("reading: if ORACLE's Q5-Q1 spread is much wider than TRADABLE's, the")
    print("information is real and the release calendar is what costs us. If both")
    print("are flat, the economics is thin at a 30-day holding period.")
    print("bp per trade, within-structure demeaned, per_position 1x.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
