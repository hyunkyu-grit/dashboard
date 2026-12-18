"""S5 — 판정을 «코드로» 내린다. 산출: out/S5_verdicts.csv · out/S5_lane_verdicts.csv

왜 코드로 — 판정을 산문으로만 내리면 다음 사람이 「이 수가 왜 GO 인가」를 되짚을 수
없고, 기준이 레인마다 슬쩍 달라진다. 기준을 함수로 박아 두면 **같은 자로 일곱 레인을
잰 것**이 증거로 남는다.

오너 입장을 그대로 반영한다:
 - p 값으로 문을 닫지 않는다. 그래서 ADF p·DSR 은 **판정에 안 들어간다**(참고로만 찍는다).
 - 대신 오너가 말한 기준을 그대로 조작화한다 —
   「되돌림이 그 국면의 **대부분 에피소드**에서 방향이 일관되나」
   ⇒ `에피소드 중 양수 비율 > 0.5` **그리고** `부호검정 p < 0.25`.
   0.25 는 유의수준이 아니라 **「동전던지기와 구별되나」** 의 느슨한 자다.
   (에피소드로 세는 까닭: 같은 에피소드 안의 거래는 서로 독립이 아니다. 거래 단위
    부호검정은 그 군집을 무시해 p 를 부풀린다 — 선례가 반복해서 잡힌 자리다.)
 - 비용은 **둘 다** 본다. 오너 규약(`per_position`)이 정본이지만 다리합(`leg_sum`)에서
   죽는 구조는 GO 를 못 받는다 — 그 차이가 데스크 확인 항목이기 때문이다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

BAND = (3.0, 60.0)
REG = ["STRESS", "EASING", "REFLATION", "GOLDILOCKS", "STAGFLATION", "SLOWDOWN"]
EP_P_MAX = 0.25
MIN_REGIMES_IN_BAND = 4
MIN_TRADES_PER_REGIME = 5       # 이 미만이면 그 레짐은 「못 셈」으로 둔다

#: 레인 단위로 **자료가 없어서** 막힌 것.
#
# ⛔ **L6 을 여기서 뺐다 — 내 DATA-BLOCKED 판정이 사실로 틀렸다.**
#    초판은 「2026-06-30 이후 CRS 원천이 하나도 없다」고 적었다. 실측하면
#      `03_data/krw-crs/out/crs_long.parquet`      2016-01-04..**2026-09-07**
#      `03_data/krw-crs/out/crs_irs_basis.parquet` 2016-01-04..**2026-09-02**
#    이고, 그 레인의 README 가 구속조건을 **명시**해 뒀다 —
#    「베이시스는 2026-09-02 에서 끝난다. CRS 는 09-07 까지 있는데 IRS 원천이
#     09-02 까지다. **자료 부족이 아니라 IRS 쪽이 사흘 낡았다.**」
#    내가 본 2026-06-30 은 **정제 사본 하나의** 끝이었다. 그걸 「원천 소멸」로
#    옮겨 적었다 ⇒ ★ **「내가 쓰는 파일의 끝」과 「그 자료의 끝」은 다른 말이다.**
#    L6 의 진짜 막는 것은 자료가 아니라 **체결**(CRS·FX스왑 접근 없음)이고,
#    그건 `eval_only` 로 이미 등록돼 있어 NO-GO 로 내려간다.
LANE_BLOCKED: dict[str, str] = {}

pd.set_option("display.width", 250)
pd.set_option("display.max_columns", 40)
pd.set_option("display.max_rows", 200)


def in_band(x) -> bool:
    return bool(np.isfinite(x) and BAND[0] <= x <= BAND[1])


def main() -> int:
    mr = pd.read_csv(LANE / "out" / "S3_mr.csv")
    ec = pd.read_csv(LANE / "out" / "S4_econ.csv")
    rb = pd.read_csv(LANE / "out" / "S4_robust.csv").set_index("name")
    st = pd.read_csv(LANE / "out" / "S2_structures.csv").set_index("name")

    rows = []
    for name, s in st.iterrows():
        m = mr[mr.name == name]
        e = ec[ec.name == name]
        if m.empty or e.empty:
            continue
        hl_all = float(m.loc[m.regime == "ALL", "half_life"].iloc[0])
        hl_by = {r: float(m.loc[m.regime == r, "half_life"].iloc[0])
                 for r in REG if (m.regime == r).any()}
        n_band = sum(in_band(v) for v in hl_by.values())

        def net(regime, model, mult):
            q = e[(e.regime == regime) & (e.cost_model == model) & (e.cost_mult == mult)]
            return float(q["avg_net_bp"].iloc[0]) if len(q) else float("nan")

        def ntr(regime):
            q = e[(e.regime == regime) & (e.cost_model == "per_position") & (e.cost_mult == 1.0)]
            return int(q["n_trades"].iloc[0]) if len(q) else 0

        pp1, pp2 = net("ALL", "per_position", 1.0), net("ALL", "per_position", 2.0)
        ls1, ls2 = net("ALL", "leg_sum", 1.0), net("ALL", "leg_sum", 2.0)
        cost_ok_primary = bool(pp1 > 0 and pp2 > 0)
        cost_ok_both = bool(cost_ok_primary and ls1 > 0 and ls2 > 0)

        r = rb.loc[name] if name in rb.index else None
        n_ep = int(r["n_episodes"]) if r is not None else 0
        ep_pos = int(r["episodes_positive"]) if r is not None else 0
        p_ep = float(r["p_sign_episodes"]) if r is not None else float("nan")
        episode_ok = bool(n_ep >= 5 and ep_pos / max(n_ep, 1) > 0.5 and p_ep < EP_P_MAX)

        executable = s["exec_mode"] != "eval_only"

        # 어느 레짐에서 「띠 안 + 1배·2배 모두 양수 + 거래 수 충분」인가
        good_regimes = [
            rg for rg in REG
            if in_band(hl_by.get(rg, np.nan))
            and net(rg, "per_position", 1.0) > 0 and net(rg, "per_position", 2.0) > 0
            and ntr(rg) >= MIN_TRADES_PER_REGIME
        ]
        thin_regimes = [rg for rg in REG if 0 < ntr(rg) < MIN_TRADES_PER_REGIME]

        if not executable:
            verdict = "EVAL-ONLY"
        elif (in_band(hl_all) or n_band >= MIN_REGIMES_IN_BAND) and cost_ok_both and episode_ok:
            verdict = "GO"
        elif good_regimes:
            verdict = "CONDITIONAL-GO"
        else:
            verdict = "NO-GO"

        rows.append({
            "lane": s["lane"], "name": name, "exec_mode": s["exec_mode"],
            "allowed_pos": s["allowed_pos"], "verdict": verdict,
            "half_life_all": hl_all, "in_band_all": in_band(hl_all),
            "n_regimes_in_band": n_band,
            "net_pp_1x": pp1, "net_pp_2x": pp2, "net_ls_1x": ls1, "net_ls_2x": ls2,
            "cost_ok_primary": cost_ok_primary, "cost_ok_both": cost_ok_both,
            "n_trades": ntr("ALL"), "hit_ratio": float(r["hit_ratio"]) if r is not None else np.nan,
            "n_episodes": n_ep, "episodes_positive": ep_pos, "p_sign_episodes": p_ep,
            "episode_ok": episode_ok,
            "share_best_trade": float(r["share_best_trade"]) if r is not None else np.nan,
            "share_best_year": float(r["share_best_year"]) if r is not None else np.nan,
            "good_regimes": ",".join(good_regimes),
            "thin_regimes": ",".join(thin_regimes),
            "adf_p": float(m.loc[m.regime == "ALL", "adf_p"].iloc[0]),
            "vr_20": float(m.loc[m.regime == "ALL", "vr_20"].iloc[0]),
            "vr_z_20": float(m.loc[m.regime == "ALL", "vr_z_20"].iloc[0]),
            "cost_pp_bp": s["cost_per_position_bp"], "cost_ls_bp": s["cost_leg_sum_bp"],
            "constraint": s["constraint"],
        })

    v = pd.DataFrame(rows)
    v.to_csv(LANE / "out" / "S5_verdicts.csv", index=False)

    # ── 레인 판정 — 구조 중 «가장 좋은 것»이 레인을 대표한다. 자료 차단이 최우선.
    rank = {"GO": 4, "CONDITIONAL-GO": 3, "NO-GO": 1, "EVAL-ONLY": 0}
    lane_rows = []
    for lane in ["L1", "L2", "L3", "L4", "L5", "L6", "L7"]:
        sub = v[v.lane == lane]
        if lane in LANE_BLOCKED:
            lane_rows.append({"lane": lane, "verdict": "DATA-BLOCKED",
                              "driver": "-", "why": LANE_BLOCKED[lane],
                              "n_structures": len(sub)})
            continue
        if sub.empty:
            lane_rows.append({"lane": lane, "verdict": "DATA-BLOCKED",
                              "driver": "-", "why": "no structure could be built",
                              "n_structures": 0})
            continue
        # 같은 판정 안에서 대표를 고르는 순서:
        #   ① 체결 가능성 (tradable > one_sided > eval_only)
        #   ② 띠 안 레짐 수   ③ 거래 수   ④ 1배 순손익(정본 비용모형)
        # ①이 먼저인 까닭: 레인의 대표는 **실제로 칠 수 있는 것**이어야 한다.
        #   ①을 안 넣었을 때 L3 이 거래 14건의 현물(한쪽만 체결)로 대표됐는데,
        #   같은 레인에 거래 46건의 «완전 거래 가능» 선물 구조가 있었다.
        # (등수만으로 고르면 첫 행이 뽑혀 레인이 가장 약한 구조로 대표된다 —
        #  L1 이 실제로 그렇게 나왔다.)
        exec_pref = {"tradable": 2, "one_sided": 1, "eval_only": 0}
        srt = sub.assign(_r=sub["verdict"].map(rank),
                         _x=sub["exec_mode"].map(exec_pref)).sort_values(
            ["_r", "_x", "n_regimes_in_band", "n_trades", "net_pp_1x"],
            ascending=[False, False, False, False, False])
        best = srt.iloc[0]
        if best["verdict"] == "EVAL-ONLY":
            lane_rows.append({
                "lane": lane, "verdict": "NO-GO", "driver": best["name"],
                "why": "only non-executable structures survive: " + str(best["constraint"]),
                "n_structures": len(sub)})
        else:
            lane_rows.append({
                "lane": lane, "verdict": best["verdict"], "driver": best["name"],
                "why": (f"HL(ALL) {best['half_life_all']:.1f}d, band {best['in_band_all']}, "
                        f"{best['n_regimes_in_band']}/6 regimes in band; net/trade "
                        f"pp {best['net_pp_1x']:.2f}/{best['net_pp_2x']:.2f} "
                        f"ls {best['net_ls_1x']:.2f}/{best['net_ls_2x']:.2f}; "
                        f"episodes {int(best['episodes_positive'])}/{int(best['n_episodes'])} "
                        f"p {best['p_sign_episodes']:.3f}"
                        + (f"; regimes: {best['good_regimes']}"
                           if best["verdict"] == "CONDITIONAL-GO" else "")),
                "n_structures": len(sub)})
    lv = pd.DataFrame(lane_rows)
    lv.to_csv(LANE / "out" / "S5_lane_verdicts.csv", index=False)

    print("=== 구조별 판정 ===")
    print(v[["lane", "name", "exec_mode", "verdict", "half_life_all", "n_regimes_in_band",
             "net_pp_1x", "net_pp_2x", "net_ls_1x", "net_ls_2x", "n_trades",
             "episodes_positive", "n_episodes", "p_sign_episodes", "good_regimes"]]
          .to_string(index=False, float_format=lambda x: f"{x:8.2f}"))
    print("\n=== 레인 판정 ===")
    for _, r in lv.iterrows():
        print(f"  {r['lane']}  {r['verdict']:16s} {r['driver']}")
        print(f"      {r['why']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
