"""S2~S4 — 스프레드 구성 · 평균회귀 검정 · 비용·캐리 차감 경제성.

산출:
  data/panel.parquet          원천 조립
  data/spreads.parquet        레인별 스프레드 (bp)
  out/S0_load_reports.csv     적재 영수증
  out/S2_structures.csv       구조 등록표 (DV01 중립 선언 대 측정)
  out/S3_mr.csv               평균회귀 검정 (비조건부 + 레짐별)
  out/S4_econ.csv             경제성 (1배·2배 비용 × 두 비용모형 × 레짐)

규율: 숫자는 전부 여기서 한 번 만들고 보고서는 **이 CSV 를 읽어서** 쓴다.
손으로 옮겨 적지 않는다 — 같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다.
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
import mrtests as MR  # noqa: E402
import regime as R  # noqa: E402

COST = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))

#: 사전고정 규칙 — 조정 없음.
RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0,
            max_hold_days=250)

#: 거래가능 반감기 띠 (영업일)
BAND = (3.0, 60.0)

VR_LAGS = (5, 10, 20)


def main() -> int:
    (LANE / "data").mkdir(exist_ok=True)
    (LANE / "out").mkdir(exist_ok=True)

    print("=== S2: 패널 + 구조 ===")
    panel, reports = LN.build_panel()
    panel.to_parquet(LANE / "data" / "panel.parquet")
    pd.DataFrame([{
        "name": r.name, "source": r.source, "units": r.units, "start": r.start,
        "end": r.end, "rows": r.rows, "sessions_in_span": r.n_sessions_in_span,
        "missing_frac": r.missing_frac,
        "cut_non_session": len(r.dropped_non_session),
        "cut_copy_rows": len(r.dropped_copy_rows),
        "copy_row_dates": ";".join(r.dropped_copy_rows[:12]),
        "cut_pre_calendar": r.dropped_outside_calendar,
        "pre_calendar_span": r.outside_calendar_span,
        "zeros_to_nan": r.zeros_to_nan, "note": r.note,
    } for r in reports]).to_csv(LANE / "out" / "S0_load_reports.csv", index=False)
    print(f"  panel {panel.index.min().date()}..{panel.index.max().date()} "
          f"rows {len(panel)} cols {len(panel.columns)}")

    specs = LN.all_lanes(panel)
    n_structures = len(specs)
    # DSR 의 시행 수 — **구조 수가 아니라 실제로 돌린 백테스트 수**다.
    # 30 구조 x (ALL + 레짐 6) x 비용모형 2 x 비용배수 2 = 840.
    # (DSR 은 참고용이지만 시행 수를 작게 적으면 참고값조차 거짓이 된다.)
    n_trials = n_structures * 7 * 2 * 2
    print(f"  structures {n_structures}  -> DSR n_trials {n_trials}")

    sp_df = pd.DataFrame({s.name: s.spread for s in specs})
    sp_df.to_parquet(LANE / "data" / "spreads.parquet")

    struct_rows = []
    for s in specs:
        struct_rows.append({
            "lane": s.lane, "name": s.name, "exec_mode": s.exec_mode,
            "allowed_pos": s.allowed_pos, "n_legs": len(s.legs),
            "legs": ";".join(f"{l.name}:{l.kind}:w={l.w:+.4f}:D={l.mod_dur:.3f}"
                             for l in s.legs),
            "net_dv01": s.net_dv01(), "dv01_residual_frac": s.dv01_residual_frac(),
            "dv01_neutral_declared": s.dv01_neutral_declared,
            "n_obs": int(s.spread.notna().sum()),
            "spread_uses_futures": s.spread_uses_futures,
            "roll_days_in_span": s.diag.get("roll_days_in_span", 0),
            "start": str(s.spread.dropna().index.min().date()) if s.spread.notna().any() else "",
            "end": str(s.spread.dropna().index.max().date()) if s.spread.notna().any() else "",
            "mean_bp": float(s.spread.mean()), "sd_bp": float(s.spread.std()),
            "cost_per_position_bp": econ.roundtrip_cost_bp(s.legs, COST, 1.0, "per_position"),
            "cost_leg_sum_bp": econ.roundtrip_cost_bp(s.legs, COST, 1.0, "leg_sum"),
            "definition": s.definition, "reused_from": s.reused_from,
            "constraint": s.constraint, "diag": str(s.diag),
        })
    pd.DataFrame(struct_rows).to_csv(LANE / "out" / "S2_structures.csv", index=False)

    print("\n=== S1: 레짐 ===")
    panel_r = pd.read_parquet(LANE / "data" / "regime_panel.parquet")
    masks = R.regime_masks(panel_r)
    for k, m in masks.items():
        print(f"  {k:12s} {int(m.sum()):5d}")

    print("\n=== S3: 평균회귀 ===")
    mr_rows = []
    for s in specs:
        # 평균회귀 검정은 **롤 마스크** 계열로 — 계단은 dx 의 이상치라 반감기를 왜곡한다.
        # ⚠⚠ `.dropna()` 를 걸면 **마스크가 무력화된다**. NaN 을 지우면 교체일의
        #    앞뒤가 다시 «이웃»이 되어 `contiguous_runs` 가 계단을 넘는 쌍을 만든다.
        #    초판이 그랬고 L3 선물 3Y 반감기가 16.7일로 나왔다. NaN 을 **남겨서**
        #    보내면 토막이 거기서 끊긴다 — `mrtests` 는 NaN 으로 끊도록 지어져 있다.
        #    (대심 감사가 같은 자리를 독립으로 잡았다: 마스크 적용 시 59.4일.)
        sp = (s.spread_mr if s.spread_mr is not None else s.spread)
        if int(sp.notna().sum()) < 200:
            print(f"  {s.name:28s} SKIP (n={sp.size})")
            continue
        combos = [("ALL", None)] + [(k, masks[k]) for k in R.REGIME_ORDER]
        for rname, mask in combos:
            res = MR.test_spread(sp, f"{s.name}|{rname}", mask=mask, vr_lags=VR_LAGS)
            if res is None:
                mr_rows.append({"lane": s.lane, "name": s.name, "regime": rname,
                                "n_obs": 0, "note": "insufficient"})
                continue
            row = res.as_row()
            row.update({"lane": s.lane, "name": s.name, "regime": rname,
                        "in_band": MR.in_band(res.half_life, *BAND),
                        "band_lo": BAND[0], "band_hi": BAND[1]})
            mr_rows.append(row)
        hl = next((r["half_life"] for r in mr_rows
                   if r.get("name") == s.name and r.get("regime") == "ALL"), float("nan"))
        print(f"  {s.name:28s} HL(ALL) {hl:8.2f}  band {MR.in_band(hl, *BAND)}")
    mr = pd.DataFrame(mr_rows)
    mr.to_csv(LANE / "out" / "S3_mr.csv", index=False)

    print("\n=== S4: 경제성 (비용·캐리 차감) ===")
    econ_rows = []
    for s in specs:
        sp = s.spread.dropna()                       # 신호(z)는 생 계열
        pnl = s.spread_pnl                           # 손익은 롤 보정 계열
        if sp.size < 200:
            continue
        hl_all = mr.loc[(mr["name"] == s.name) & (mr["regime"] == "ALL"), "half_life"]
        hl = float(hl_all.iloc[0]) if len(hl_all) else float("nan")
        combos = [("ALL", None)] + [(k, masks[k]) for k in R.REGIME_ORDER]
        for rname, mask in combos:
            # 보유상한은 **ALL 반감기**로 고정한다. 레짐별 반감기를 쓰면 그 레짐
            # 표본에서 적합한 수로 그 레짐의 청산규칙을 정하는 것이 되어, 선언하지
            # 않은 자유도가 된다(대심 감사 지적: GOLDILOCKS 가 99.6일 -> 상한 250일,
            # ALL 은 49일이었다). 상한은 하나다.
            hl_use = hl
            for model in ("per_position", "leg_sum"):
                for mult in COST["stress"]["multipliers"]:
                    res = econ.run_rule(
                        sp, s.legs, COST, RULE, half_life_days=hl_use,
                        label=f"{s.name}|{rname}|{model}|x{mult}", mask=mask,
                        cost_multiplier=float(mult), n_trials_for_dsr=n_trials,
                        cost_model=model, allowed_pos=s.allowed_pos,
                        pnl_spread=pnl)
                    econ_rows.append({
                        "lane": s.lane, "name": s.name, "regime": rname,
                        "cost_model": model, "cost_mult": float(mult),
                        "exec_mode": s.exec_mode, "allowed_pos": s.allowed_pos,
                        "half_life_used": hl_use,
                        "cost_bp": res.cost_bp_roundtrip, "n_trades": res.n_trades,
                        "hit_ratio": res.hit_ratio, "avg_net_bp": res.avg_net_bp,
                        "med_net_bp": res.med_net_bp, "total_net_bp": res.total_net_bp,
                        "avg_gross_bp": res.avg_gross_bp, "avg_carry_bp": res.avg_carry_bp,
                        "avg_days": res.avg_days, "max_dd_bp": res.max_dd_bp,
                        "sharpe_per_trade": res.sharpe_per_trade, "dsr": res.dsr,
                        "n_trials_declared": n_trials,
                    })
        base = [r for r in econ_rows if r["name"] == s.name and r["regime"] == "ALL"
                and r["cost_model"] == "per_position" and r["cost_mult"] == 1.0]
        if base:
            b = base[0]
            print(f"  {s.name:28s} trades {b['n_trades']:4d}  "
                  f"net/trade {b['avg_net_bp']:8.2f}bp  hit {b['hit_ratio']:.2f}  "
                  f"cost {b['cost_bp']:.3f}bp")
    pd.DataFrame(econ_rows).to_csv(LANE / "out" / "S4_econ.csv", index=False)
    print(f"\nwrote out/S0_load_reports.csv out/S2_structures.csv "
          f"out/S3_mr.csv out/S4_econ.csv")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
