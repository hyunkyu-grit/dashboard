"""The thing actually asked for: macro state -> which INSTRUMENT FAMILY is best.

[OWNER] "어떠한 매크로 상황에서는 BSS, FSW, 아웃라이트, 커브, 플라이가 좋다를
연결해주는 것"

This is a different question from the one I had been measuring, and a much more
answerable one.  R1 asked, per structure and per regime, "is this cell's P&L
level different from zero" -- which splits 598 trades into 150 boxes and dies.
This asks, per regime, "which family RANKS first" -- every family trades in
every regime at the same time, so the comparison is cross-sectional and uses
all the trades at once.  Cross-sectional breadth is exactly what the ML
literature says is the only thing that ever worked (curve-ml-lit JUDGMENT, the
"폭" row): breadth here is the number of families, not 1.

Families (from the registered definitions, plus one addition):
    BSS       (ktb_n - irs_n)            L3_bss_cash_*      one-sided
    FSW       (fut_n_implied - irs_n)    L3_bss_fut_*       two-way
    BASIS     (fut_n_implied - ktb_n)    L2_basis_*         one-sided
    CARRY     (ktb_n - cd91)             L4_carry_*         one-sided
    CREDIT    (credit_n - ktb_n)         L5_*               one-sided
    SLOPE     irs/fut slopes             L1_*slope*         two-way
    FLY       +2*belly - wings           L1_*fly*           two-way
    OUTRIGHT  the futures yield itself   NEW                two-way

OUTRIGHT is added here because the owner has now said a directional book is
acceptable; the registered lane is DV01-neutral by construction (all 25
structures have net DV01 = 0 to 1e-16), so duration had no family at all.
Same rule, same costs, same roll-adjusted P&L series, one futures leg, and
therefore net DV01 != 0 on purpose.

What is tested, in this order:
  1. the map itself -- mean net bp per (regime x family), the whole grid
  2. is the ranking STABLE?  build the map on the first half, read it on the
     second, and compare against (a) always the single best family, (b) equal
     weight across families
  3. rank correlation of the family ordering between halves, per regime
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
import regime as R  # noqa: E402
import spreads as S  # noqa: E402

warnings.filterwarnings("ignore")

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)

FAMILY = [
    ("OUTRIGHT", lambda n: n.startswith("OUT_")),
    ("SLOPE", lambda n: "slope" in n),
    ("FLY", lambda n: "fly" in n),
    ("BASIS", lambda n: n.startswith("L2_basis")),
    ("FSW", lambda n: n.startswith("L3_bss_fut")),
    ("BSS", lambda n: n.startswith("L3_bss_cash")),
    ("CARRY", lambda n: n.startswith("L4_carry")),
    ("CREDIT", lambda n: n.startswith("L5_")),
]


def family_of(name: str) -> str:
    for fam, test in FAMILY:
        if test(name):
            return fam
    return "OTHER"


def outright_structures(panel: pd.DataFrame) -> list:
    """The duration family the registered lane does not have.

    Spread = the futures-implied yield itself, in bp.  A single futures leg, so
    net DV01 is NOT zero -- that is the point.  `spread_uses_futures=True` so
    the lane's roll-step correction is applied to the P&L series exactly as it
    is for FSW and BASIS (the contract-switch step was the single most
    expensive defect in this lane; it is not re-derived here).
    """
    out = []
    for tenor in ("3y", "10y"):
        col = f"fut{tenor}_y"
        if col not in panel.columns:
            continue
        a = {col: 1.0}
        out.append(LN.LaneSpread(
            lane="L0", name=f"OUT_fut_{tenor}",
            spread=S.spread_from_a(panel, a), a_signal=a, a_pnl=a,
            legs=[econ.Leg(f"fut{tenor}", "futures", w=-1.0,
                           mod_dur=LN._fut_dur(panel, tenor))],
            exec_mode="tradable", allowed_pos=0,
            dv01_neutral_declared=False, spread_uses_futures=True,
            definition=f"fut{tenor}_implied yield * 100, bp (outright duration)",
            constraint="single futures leg -- net DV01 is intentionally non-zero",
            reused_from="new in family_map.py (owner allowed a directional book)"))
    return out


def all_with_outright(panel: pd.DataFrame) -> list:
    specs = [s for s in LN.all_lanes(panel) if s.exec_mode != "eval_only"]
    extra = LN.attach_roll_adjustment(outright_structures(panel), panel)
    return specs + extra


def trades(panel: pd.DataFrame, pr: pd.DataFrame) -> pd.DataFrame:
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    recs = []
    for s in all_with_outright(panel):
        sp = (s.spread_mr if s.spread_mr is not None else s.spread).dropna()
        if sp.size < 200:
            continue
        q = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        if len(q):
            hl = float(q.iloc[0])
        else:                      # OUTRIGHT has no S3 row -- measure it here
            hl = float(__import__("mrtests").test_spread(sp, s.name).half_life)
        res = econ.run_rule(
            sp, s.legs, COST, RULE, half_life_days=hl, mask=None,
            label=f"{s.name}|ALL|per_position", cost_multiplier=1.0,
            n_trials_for_dsr=1, cost_model="per_position",
            allowed_pos=s.allowed_pos, pnl_spread=s.spread_pnl)
        for t in res.trades:
            recs.append({"family": family_of(s.name), "name": s.name,
                         "entry": pd.Timestamp(t.entry), "net_bp": t.net_bp,
                         "half_life": hl})
    tr = pd.DataFrame(recs)
    tr["regime"] = pr["label"].reindex(tr.entry).to_numpy()
    tr["year"] = tr.entry.dt.year
    return tr.dropna(subset=["regime"])


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    pr = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    tr = trades(panel, pr)
    tr.to_csv(LANE / "out" / "F1_family_trades.csv", index=False)

    print("=" * 104)
    print("0. the families, and how many trades each has")
    print("=" * 104)
    g = tr.groupby("family").agg(
        structures=("name", "nunique"), trades=("net_bp", "size"),
        net=("net_bp", "mean"), hit=("net_bp", lambda x: (x > 0).mean()),
        hl=("half_life", "mean"))
    print(g.sort_values("net", ascending=False)
          .to_string(float_format=lambda x: f"{x:8.2f}"))

    print()
    print("=" * 104)
    print("1. THE MAP -- mean net bp per trade, macro regime x family")
    print("=" * 104)
    piv = tr.pivot_table(index="regime", columns="family", values="net_bp",
                         aggfunc="mean")
    cnt = tr.pivot_table(index="regime", columns="family", values="net_bp",
                         aggfunc="size")
    order = [f for f, _ in FAMILY if f in piv.columns]
    piv = piv.reindex(R.REGIME_ORDER)[order]
    cnt = cnt.reindex(R.REGIME_ORDER)[order]
    print(piv.to_string(float_format=lambda x: f"{x:8.2f}"))
    print()
    print("   trade counts behind each cell:")
    print(cnt.fillna(0).astype(int).to_string())
    print()
    print("   best family per regime (cells with >= 5 trades only):")
    for rg in R.REGIME_ORDER:
        if rg not in piv.index:
            continue
        row = piv.loc[rg].where(cnt.loc[rg] >= 5)
        if row.notna().any():
            print(f"     {rg:12s} -> {row.idxmax():9s} {row.max():+7.2f}bp"
                  f"   (worst {row.idxmin():9s} {row.min():+7.2f})")
        else:
            print(f"     {rg:12s} -> no cell with 5+ trades")

    print()
    print("=" * 104)
    print("2. IS THE MAP STABLE?  built on the first half, read on the second")
    print("=" * 104)
    mid = int(tr.entry.quantile(0.5).year)
    trn, tst = tr[tr.year < mid], tr[tr.year >= mid]
    print(f"   build {trn.entry.min().date()}..{trn.entry.max().date()} "
          f"({len(trn)} trades)   test {tst.entry.min().date()}.."
          f"{tst.entry.max().date()} ({len(tst)} trades)")

    built = (trn.groupby(["regime", "family"]).net_bp
             .agg(["mean", "size"]).reset_index())
    built = built[built["size"] >= 5]
    pick = built.loc[built.groupby("regime")["mean"].idxmax()][
        ["regime", "family"]].set_index("regime")["family"].to_dict()
    print(f"   map learned: {pick}")

    rows = []
    sel = tst[[fam == pick.get(rg) for rg, fam in
               zip(tst.regime, tst.family)]]
    best_overall = trn.groupby("family").net_bp.mean().idxmax()
    fixed = tst[tst.family == best_overall]
    rows.append(("map (state -> family)", len(sel), sel.net_bp.mean()))
    rows.append((f"fixed best family ({best_overall})", len(fixed),
                 fixed.net_bp.mean()))
    rows.append(("equal weight, all families", len(tst), tst.net_bp.mean()))
    print()
    for lbl, n, v in rows:
        print(f"     {lbl:34s} n {n:4d}   {v:+7.3f}bp")

    print()
    print("=" * 104)
    print("3. does the ORDERING of families survive, regime by regime?")
    print("=" * 104)
    from scipy.stats import spearmanr
    print(f"   {'regime':12s} {'n fam':>6s} {'rank corr':>10s}  first-half best"
          f" -> second-half best")
    for rg in R.REGIME_ORDER:
        a = trn[trn.regime == rg].groupby("family").net_bp.agg(["mean", "size"])
        b = tst[tst.regime == rg].groupby("family").net_bp.agg(["mean", "size"])
        a, b = a[a["size"] >= 5], b[b["size"] >= 5]
        both = a.index.intersection(b.index)
        if len(both) < 3:
            print(f"   {rg:12s} {len(both):6d}         --   too few shared families")
            continue
        rc = spearmanr(a.loc[both, "mean"], b.loc[both, "mean"]).statistic
        print(f"   {rg:12s} {len(both):6d} {rc:10.2f}  "
              f"{a.loc[both, 'mean'].idxmax():9s} -> {b.loc[both, 'mean'].idxmax()}")

    print()
    print("=" * 104)
    print("4. WHERE does the out-of-sample win come from, and is it luck?")
    print("=" * 104)
    print("   the +bp above is one number; part 3 says the orderings do NOT")
    print("   persist, so it is probably one regime. decompose it:")
    print()
    print(f"   {'regime':12s} {'picked':9s} {'n':>4s} {'oos bp':>8s} "
          f"{'share of total':>15s}")
    tot = float(sel.net_bp.sum())
    for rg in R.REGIME_ORDER:
        s = sel[sel.regime == rg]
        if s.empty:
            continue
        print(f"   {rg:12s} {pick.get(rg, '-'):9s} {len(s):4d} "
              f"{s.net_bp.mean():+8.2f} {s.net_bp.sum() / tot:15.0%}")

    # placebo 1: give every regime a RANDOM family (from those it actually
    # traded with >= 5 trades in the build window), 500 draws
    rng = np.random.default_rng(0)
    avail = {rg: sorted(built[built.regime == rg].family) for rg in pick}
    draws = []
    for _ in range(500):
        fake = {rg: rng.choice(v) for rg, v in avail.items() if len(v)}
        m = tst[[fam == fake.get(rg) for rg, fam in zip(tst.regime, tst.family)]]
        if len(m) >= 10:
            draws.append(float(m.net_bp.mean()))
    draws = np.array(draws)
    real = float(sel.net_bp.mean())
    print()
    print(f"   placebo A -- random family per regime, {len(draws)} draws")
    print(f"     real {real:+.3f}bp   placebo median {np.median(draws):+.3f}"
          f"   p90 {np.quantile(draws, 0.9):+.3f}"
          f"   percentile {float((draws < real).mean()):.0%}")

    # placebo 2: keep the map, break the regime timing by rotating the labels
    draws2 = []
    for k in range(1, 11):
        sh = tst.copy()
        roll = int(k * len(sh) / 11)
        sh["regime"] = np.roll(sh.regime.to_numpy(), roll)
        m = sh[[fam == pick.get(rg) for rg, fam in zip(sh.regime, sh.family)]]
        if len(m) >= 10:
            draws2.append(float(m.net_bp.mean()))
    draws2 = np.array(draws2)
    print(f"   placebo B -- same map, regime labels rotated, {len(draws2)} draws")
    print(f"     real {real:+.3f}bp   placebo median {np.median(draws2):+.3f}"
          f"   percentile {float((draws2 < real).mean()):.0%}")

    print()
    print("=" * 104)
    print("5. THE OTHER SIDE OF THE MAP -- veto the worst, instead of picking the best")
    print("=" * 104)
    print("   The picks do not survive placebo. But the map's big numbers are on")
    print("   the AVOID side (CREDIT in STRESS, OUTRIGHT in REFLATION/GOLDILOCKS),")
    print("   and krw-macro-operate independently concluded the macro gate's value")
    print("   is 'avoiding bad regimes', not 'calling good ones'. So test that.")
    print()
    worst = built.loc[built.groupby("regime")["mean"].idxmin()][
        ["regime", "family"]].set_index("regime")["family"].to_dict()
    print(f"   veto list learned on the build half: {worst}")

    banned = [(fam == worst.get(rg)) for rg, fam in zip(tst.regime, tst.family)]
    kept = tst[[not b for b in banned]]
    dropped = tst[banned]
    print()
    print(f"     {'equal weight, everything':34s} n {len(tst):4d}   "
          f"{tst.net_bp.mean():+7.3f}bp")
    print(f"     {'veto applied (what is left)':34s} n {len(kept):4d}   "
          f"{kept.net_bp.mean():+7.3f}bp")
    print(f"     {'what the veto threw away':34s} n {len(dropped):4d}   "
          f"{dropped.net_bp.mean():+7.3f}bp")
    gain = kept.net_bp.mean() - tst.net_bp.mean()
    print(f"     gain from vetoing: {gain:+.3f}bp per surviving trade")

    # placebo: ban a RANDOM family per regime
    rngv = np.random.default_rng(1)
    dv = []
    for _ in range(500):
        fake = {rg: rngv.choice(v) for rg, v in avail.items() if len(v)}
        bl = [(fam == fake.get(rg)) for rg, fam in zip(tst.regime, tst.family)]
        k = tst[[not b for b in bl]]
        if len(k) >= 50:
            dv.append(float(k.net_bp.mean() - tst.net_bp.mean()))
    dv = np.array(dv)
    print()
    print(f"   placebo -- ban a random family per regime, {len(dv)} draws")
    print(f"     real {gain:+.3f}bp   placebo median {np.median(dv):+.3f}"
          f"   p95 {np.quantile(dv, 0.95):+.3f}"
          f"   percentile {float((dv < gain).mean()):.0%}")

    print()
    print("   per-regime: what the veto removed in the test window")
    print(f"   {'regime':12s} {'vetoed':9s} {'n':>4s} {'oos bp of the vetoed':>21s}")
    for rg in R.REGIME_ORDER:
        d = dropped[dropped.regime == rg]
        if d.empty:
            continue
        print(f"   {rg:12s} {worst.get(rg, '-'):9s} {len(d):4d} "
              f"{d.net_bp.mean():21.2f}")

    print()
    print("not deducted: no sizing, no multiple testing across families,")
    print("OUTRIGHT carry is zero by the futures convention (a cash outright")
    print("would earn carry), and the map is picked on in-sample means in part 1.")
    print("wrote out/F1_family_trades.csv")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
