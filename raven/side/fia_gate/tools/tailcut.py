"""T1 -- what the tail cut does to return and max drawdown.

[OWNER] "꼬리 끄기를 도입하면 지난 10년간 수익이랑 mdd가 어떻게 변하는데?"

The cut has to be declared, not fitted.  `regime_config.yaml` -- frozen
2026-11-03 before any strategy result -- already names the tail regime:

    STRESS:
      when: "fincond.up AND global.up"
      economics: 신용스프레드가 자기 추세 위이고 대외가 긴축 쪽. RV 스프레드가
        서로 상관되고 캐리가 깨지는 국면. 이 국면을 먼저 떼어 내지 않으면
        다른 다섯 국면의 평균이 꼬리로 오염된다.

So "cut STRESS" is what the pre-registration says, not what the P&L says.  The
label is point-in-time (vintage-lagged macro, 20-day past-only hysteresis), so
the cut is implementable at entry.

Three declared rules, no grid search:
    BASE      every trade at size 1
    CUT 0.5   half size when the entry day is labelled STRESS
    CUT 0     no entry when the entry day is labelled STRESS

And one FITTED rule for contrast, clearly labelled: cut whichever regime was
worst in the data so far (expanding, past-only).  It is here to show how much
of any improvement needs hindsight.

Books, because the sources have different start dates (the shortest leg sets
the span -- cash govvie only begins 2020):
    ALL       every executable structure
    TEN_YEAR  only structures with data from 2016 or earlier (L1 + L3 futures)
    GO        L3 cash BSS alone, the one structure the gate passed

Equity is the cumulative sum of net bp at exit, i.e. per unit of DV01 risk,
which is this lane's convention everywhere else.  Calmar = total / |MDD|,
the house ranking key.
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
TAIL = "STRESS"          # declared by regime_config.yaml, not by the P&L

BOOKS = {
    "ALL": lambda s, st: True,
    "TEN_YEAR": lambda s, st: str(st.loc[s.name, "start"]) <= "2016-12-31",
    "GO": lambda s, st: s.name.startswith("L3_bss_cash"),
}


def collect() -> pd.DataFrame:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    st = pd.read_csv(LANE / "out" / "S2_structures.csv").set_index("name")
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    recs = []
    for s in LN.all_lanes(panel):
        if s.exec_mode == "eval_only":
            continue
        sp = s.spread.dropna()
        if sp.size < 200:
            continue
        q = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        hl = float(q.iloc[0]) if len(q) else float("nan")
        res = econ.run_rule(
            sp, s.legs, COST, RULE, half_life_days=hl, mask=None,
            label=s.name, cost_multiplier=1.0, n_trials_for_dsr=1,
            cost_model="per_position", allowed_pos=s.allowed_pos,
            pnl_spread=s.spread_pnl)
        for t in res.trades:
            recs.append({
                "name": s.name, "lane": s.lane,
                "entry": pd.Timestamp(t.entry), "exit": pd.Timestamp(t.exit),
                "net_bp": t.net_bp, "mae_bp": t.mae_bp,
                "books": [b for b, f in BOOKS.items() if f(s, st)],
            })
    tr = pd.DataFrame(recs).sort_values("exit").reset_index(drop=True)
    tr["regime"] = pr["label"].reindex(tr.entry).to_numpy()
    return tr.dropna(subset=["regime"])


def curve(tr: pd.DataFrame, w: np.ndarray) -> tuple[float, float, pd.Series]:
    """total bp, max drawdown bp, equity series -- weights applied per trade."""
    pnl = pd.Series(tr.net_bp.to_numpy() * w, index=tr.exit)
    eq = pnl.groupby(level=0).sum().sort_index().cumsum()
    dd = eq - eq.cummax()
    return float(eq.iloc[-1]), float(dd.min()), eq


def stats(tr: pd.DataFrame, w: np.ndarray, label: str) -> dict:
    tot, mdd, eq = curve(tr, w)
    yrs = (tr.exit.max() - tr.exit.min()).days / 365.25
    live = tr[w > 0]
    return {
        "rule": label,
        "trades": int((w > 0).sum()),
        "total_bp": tot,
        "bp_per_yr": tot / yrs if yrs else np.nan,
        "MDD_bp": mdd,
        "Calmar": tot / abs(mdd) if mdd else np.nan,
        "bp_per_trade": float(np.average(tr.net_bp, weights=w))
        if w.sum() else np.nan,
        "worst_MAE": float(live.mae_bp.min()) if len(live) else np.nan,
    }


def main() -> int:
    tr = collect()
    tr.to_csv(LANE / "out" / "T1_tailcut_trades.csv", index=False)

    for book in BOOKS:
        b = tr[[book in x for x in tr.books]].reset_index(drop=True)
        if b.empty:
            continue
        yrs = (b.exit.max() - b.exit.min()).days / 365.25
        in_tail = (b.regime == TAIL).to_numpy()
        print("=" * 100)
        print(f"BOOK {book}   structures {b.name.nunique()}   trades {len(b)}   "
              f"{b.exit.min().date()}..{b.exit.max().date()}  ({yrs:.1f}y)")
        print(f"   trades entered in {TAIL}: {int(in_tail.sum())} "
              f"({in_tail.mean():.0%})")
        print("=" * 100)

        rows = [stats(b, np.ones(len(b)), "BASE (no cut)"),
                stats(b, np.where(in_tail, 0.5, 1.0), f"CUT 0.5 in {TAIL}"),
                stats(b, np.where(in_tail, 0.0, 1.0), f"CUT 0 in {TAIL}")]

        # fitted contrast: cut whichever regime has been worst so far
        w = np.ones(len(b))
        seen: dict[str, list[float]] = {}
        for i, (rg, y) in enumerate(zip(b.regime, b.net_bp)):
            if seen:
                means = {k: float(np.mean(v)) for k, v in seen.items()
                         if len(v) >= 5}
                if means and rg == min(means, key=means.get):
                    w[i] = 0.0
            seen.setdefault(rg, []).append(float(y))
        rows.append(stats(b, w, "CUT worst-so-far (FITTED, for contrast)"))

        out = pd.DataFrame(rows)
        print(out.to_string(index=False, float_format=lambda x: f"{x:9.2f}"))

        base = rows[0]
        print()
        for r in rows[1:]:
            d_tot = r["total_bp"] - base["total_bp"]
            d_mdd = abs(r["MDD_bp"]) - abs(base["MDD_bp"])
            print(f"   {r['rule']:40s} "
                  f"수익 {d_tot:+8.1f}bp ({d_tot / base['total_bp']:+6.0%})  "
                  f"MDD {d_mdd:+8.1f}bp ({d_mdd / abs(base['MDD_bp']):+6.0%})  "
                  f"Calmar {base['Calmar']:.2f} -> {r['Calmar']:.2f}")
        print()

    print("=" * 100)
    print("per unit of DV01 risk, bp. cost per_position 1x, carry ACT/365,")
    print("roll-adjusted P&L series. MDD is on REALISED P&L at exit dates;")
    print("worst_MAE is the worst mark-to-market inside a trade, which a")
    print("realised-only drawdown does not see.")
    print("wrote out/T1_tailcut_trades.csv")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
