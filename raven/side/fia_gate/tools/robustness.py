"""견고성 — 선례가 반복해서 잡아낸 세 가지를 센다.

① **한 거래/한 해가 손익을 다 만들지 않나.** (`ktb-tsmom`: 손익이 한 국면에서
   났다 · `ktbf-mft`: 2022 가 54% · `macrosynergy-kb`: 전표본 결과가 2021~22 한
   사건이었다.)
② **거래 수가 적을 때는 t 가 아니라 부호검정.** (`krw-credit-port` 규율 16: n<10)
③ **에피소드 단위로도 같은 방향인가.** 거래는 이미 겹치지 않지만, 같은
   에피소드 안의 거래들은 서로 독립이 아니다 — 에피소드를 한 표로 세면
   「대부분의 에피소드에서 방향이 일관되나」(오너 기준)를 직접 답한다.

산출: out/S4_robust.csv
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import binomtest

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import yaml  # noqa: E402

import econ  # noqa: E402
import lanes as LN  # noqa: E402
import regime as R  # noqa: E402

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)

pd.set_option("display.width", 220)
pd.set_option("display.max_columns", 40)
pd.set_option("display.max_rows", 300)


def main() -> int:
    panel = pd.read_parquet(LANE / "data" / "panel.parquet")
    specs = LN.all_lanes(panel)
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    panel_r = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    labels = panel_r["label"]
    ep = R.episodes(labels.dropna())
    # 날짜 -> 에피소드 id
    epi = pd.Series(index=labels.dropna().index, dtype=float)
    for i, row in ep.iterrows():
        epi.loc[pd.Timestamp(row["start"]):pd.Timestamp(row["end"])] = i

    rows = []
    for s in specs:
        sp = s.spread.dropna()
        if sp.size < 200:
            continue
        hl_all = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        hl = float(hl_all.iloc[0]) if len(hl_all) else float("nan")
        res = econ.run_rule(sp, s.legs, COST, RULE, half_life_days=hl,
                            label=s.name, cost_multiplier=1.0,
                            cost_model="per_position", allowed_pos=s.allowed_pos,
                            pnl_spread=s.spread_pnl)
        if res.n_trades == 0:
            continue
        nets = np.array([t.net_bp for t in res.trades])
        years = pd.Series([pd.Timestamp(t.exit).year for t in res.trades])
        by_year = pd.Series(nets).groupby(years).sum()
        tot = float(nets.sum())

        # ① 집중도
        top1 = float(np.max(nets)) if tot != 0 else float("nan")
        share_top1 = top1 / tot if tot > 0 else float("nan")
        best_year = float(by_year.max()) if len(by_year) else float("nan")
        share_best_year = best_year / tot if tot > 0 else float("nan")
        # 최고의 해를 빼면 남나
        tot_ex_best_year = tot - best_year
        # 최고 거래를 빼면 남나
        tot_ex_top1 = tot - top1

        # ② 부호검정
        wins = int((nets > 0).sum())
        n = len(nets)
        p_sign = float(binomtest(wins, n, 0.5, alternative="greater").pvalue)

        # ③ 에피소드 단위
        ep_ids = [epi.get(pd.Timestamp(t.entry), np.nan) for t in res.trades]
        epdf = pd.DataFrame({"ep": ep_ids, "net": nets}).dropna()
        ep_sum = epdf.groupby("ep")["net"].sum()
        n_ep = int(len(ep_sum))
        ep_pos = int((ep_sum > 0).sum())
        p_ep = (float(binomtest(ep_pos, n_ep, 0.5, alternative="greater").pvalue)
                if n_ep else float("nan"))

        rows.append({
            "lane": s.lane, "name": s.name, "exec_mode": s.exec_mode,
            "n_trades": n, "total_net_bp": tot, "avg_net_bp": float(nets.mean()),
            "median_net_bp": float(np.median(nets)),
            "wins": wins, "hit_ratio": wins / n, "p_sign_trades": p_sign,
            "share_best_trade": share_top1, "total_ex_best_trade": tot_ex_top1,
            "share_best_year": share_best_year, "total_ex_best_year": tot_ex_best_year,
            "n_years": int(len(by_year)), "years_positive": int((by_year > 0).sum()),
            "n_episodes": n_ep, "episodes_positive": ep_pos,
            "p_sign_episodes": p_ep,
            "worst_trade_bp": float(np.min(nets)),
            "max_dd_bp": res.max_dd_bp,
        })

    out = pd.DataFrame(rows)
    out.to_csv(LANE / "out" / "S4_robust.csv", index=False)
    cols = ["name", "exec_mode", "n_trades", "avg_net_bp", "median_net_bp", "hit_ratio",
            "p_sign_trades", "n_episodes", "episodes_positive", "p_sign_episodes",
            "share_best_trade", "total_ex_best_trade", "share_best_year",
            "total_ex_best_year", "years_positive", "n_years", "worst_trade_bp"]
    print(out[cols].to_string(index=False, float_format=lambda x: f"{x:8.3f}"))
    print("\nwrote out/S4_robust.csv")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
