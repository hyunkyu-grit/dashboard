"""결과를 «의심하는» 자리. 판정을 적기 전에 묻는 것들.

 ① 캐리가 총수익을 압도하지 않나 — 압도하면 그건 RV 가 아니라 캐리 거래다.
    (`credit-rv-dts` R3 ★★: 캐리만 담은 팔이 총수익에서 이기는데 그 돈은 전부
     캐리이고 스프레드는 실제로 벌어진다 — 「RV 로 분장한 크레딧 베타」.)
 ② 거래 수가 너무 적지 않나 — n<10 이면 t 가 아니라 부호검정이다.
 ③ 한 국면이 손익을 다 만들지 않나.
 ④ 2배 비용에서 죽지 않나. 다리합 비용에서 죽지 않나.
 ⑤ 반감기가 띠 안인가, 레짐별로도 방향이 일관되나.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

pd.set_option("display.width", 220)
pd.set_option("display.max_columns", 40)
pd.set_option("display.max_rows", 300)

REG = ["STRESS", "EASING", "REFLATION", "GOLDILOCKS", "STAGFLATION", "SLOWDOWN"]


def main() -> int:
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    ec = pd.read_csv(LANE / "out" / "S4_econ.csv")
    st = pd.read_csv(LANE / "out" / "S2_structures.csv")

    base = ec[(ec.regime == "ALL") & (ec.cost_model == "per_position") & (ec.cost_mult == 1.0)]

    print("=== ① 캐리가 총수익을 압도하나 (ALL, 1x, per_position) ===")
    t = base[["name", "exec_mode", "n_trades", "avg_gross_bp", "avg_carry_bp",
              "cost_bp", "avg_net_bp", "avg_days"]].copy()
    t["carry_share"] = t.avg_carry_bp / t.avg_net_bp.replace(0, np.nan)
    print(t.to_string(index=False, float_format=lambda x: f"{x:8.2f}"))

    print("\n=== ② 2배 비용 · 다리합 비용에서 살아남나 ===")
    piv = ec[ec.regime == "ALL"].pivot_table(
        index="name", columns=["cost_model", "cost_mult"], values="avg_net_bp")
    print(piv.to_string(float_format=lambda x: f"{x:7.2f}"))

    print("\n=== ③ 레짐별 순손익/거래 (per_position, 1x) — 거래 수가 괄호 ===")
    r = ec[(ec.cost_model == "per_position") & (ec.cost_mult == 1.0)]
    cell = r.pivot_table(index="name", columns="regime", values="avg_net_bp")
    cnt = r.pivot_table(index="name", columns="regime", values="n_trades")
    cols = ["ALL"] + REG
    show = pd.DataFrame(index=cell.index)
    for c in cols:
        if c in cell.columns:
            show[c] = [f"{v:6.1f}({int(n)})" if np.isfinite(v) else f"  -  ({int(n)})"
                       for v, n in zip(cell[c], cnt[c].fillna(0))]
    print(show.to_string())

    print("\n=== ④ 반감기 — ALL 과 레짐별 (영업일) ===")
    hl = mr.pivot_table(index="name", columns="regime", values="half_life")
    hl = hl[[c for c in cols if c in hl.columns]]
    print(hl.to_string(float_format=lambda x: f"{x:8.1f}"))

    print("\n=== ⑤ 반감기 추정의 불확실성 — phi 와 MDE (ALL) ===")
    a = mr[mr.regime == "ALL"][["name", "n_pairs", "phi", "phi_se", "mde_phi",
                                "crit_phi", "half_life", "hl_lo", "hl_hi",
                                "adf_tau", "adf_p", "vr_5", "vr_z_5", "vr_20", "vr_z_20"]]
    print(a.to_string(index=False, float_format=lambda x: f"{x:9.4f}"))

    print("\n=== ⑥ 거래 수가 10 미만인 칸 (부호검정 영역) ===")
    thin = r[(r.n_trades < 10)][["name", "regime", "n_trades", "avg_net_bp", "hit_ratio"]]
    print(f"  {len(thin)} 칸")
    print(thin.to_string(index=False, float_format=lambda x: f"{x:8.2f}"))

    print("\n=== ⑦ 구조 등록: DV01 중립 측정 + 비용 두 모형 ===")
    print(st[["lane", "name", "exec_mode", "allowed_pos", "net_dv01",
              "dv01_residual_frac", "cost_per_position_bp", "cost_leg_sum_bp",
              "n_obs", "start", "end"]].to_string(index=False,
                                                  float_format=lambda x: f"{x:9.4f}"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
