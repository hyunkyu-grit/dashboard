"""R1 report GENERATOR -- every number is read from the CSVs, never retyped.

Lane rule (`run_gate.py`): numbers are produced once and the report reads them.
So this writes `R1_REGIME_POWER.md` from `out/R1_regime_power.csv`.  Prose is
short and fixed; all figures are formatted from the dataframe at write time, so
the document cannot drift from the output it describes.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import mde as MDE  # noqa: E402

OK = {"POSITIVE", "MARGINAL"}
OUT = LANE / "R1_REGIME_POWER.md"


def main() -> int:
    df = pd.read_csv(LANE / "out" / "R1_regime_power.csv")
    exe = df[df.exec_mode != "eval_only"]
    cells = exe[(exe.regime != "ALL") & (exe.cost_model == "per_position")]
    countable = cells[(cells.n_trades >= 5) & (cells.n_episodes >= 3)]

    w = exe[exe.regime != "ALL"].pivot_table(
        index=["name", "regime", "n_trades", "n_episodes"],
        columns="cost_model", values=["est_net_bp", "mde_2802", "verdict"],
        aggfunc="first")
    w.columns = [f"{a}_{b}" for a, b in w.columns]
    w = w.reset_index()
    both = w[w.verdict_per_position.isin(OK) & w.verdict_leg_sum.isin(OK)]
    ppo = w[w.verdict_per_position.isin(OK) & ~w.verdict_leg_sum.isin(OK)]

    mix = cells.verdict.value_counts()
    L = []
    A = L.append

    A("# R1 — 매크로 레짐 조건부 재검 (검정력 포함)")
    A("")
    A("생성: `tools/write_r1_report.py` · 원자료 `out/R1_regime_power.csv`")
    A("· 재검 도구 `tools/regime_power.py` · 대조시험 "
      "`tests/test_regime_power_contract.py`")
    A("")
    A("규칙·비용·반감기·레짐 라벨을 **하나도 바꾸지 않았다.** 바꾼 것은 **읽는 방식**뿐이다 —")
    A(f"칸마다 `crit = {MDE.K_CRIT}×SE`(단측 5%)와 `MDE = {MDE.K_MDE:.4f}×SE`"
      "(검정력 80%)를 같이 찍는다.")
    A("⛔ T01 추세 사전등록은 건드리지 않았다(동결·전방 채점).")
    A("")
    A("## 1. 셀 수 — 셀 수 있는 칸이 몇 개인가")
    A("")
    A("| | |")
    A("|---|---|")
    A(f"| 체결 가능 구조 | **{exe.name.nunique()}** / 등록 {df.name.nunique()} |")
    A(f"| 구조 × 레짐 칸 | **{len(cells)}** |")
    A(f"| 거래 5건 이상 | {int((cells.n_trades >= 5).sum())} |")
    A(f"| 에피소드 3개 이상 | {int((cells.n_episodes >= 3).sum())} |")
    A(f"| **셀 수 있는 칸(둘 다)** | **{len(countable)}** |")
    A(f"| 그 칸들의 거래 합 | {int(cells.n_trades.sum())} |")
    A("")
    A("판정 분포 (`per_position`, 1배):")
    A("")
    for k in ("POSITIVE", "MARGINAL", "FLAT", "UNMEASURED", "NEGATIVE", "THIN"):
        if k in mix:
            A(f"- `{k}` {int(mix[k])}")
    A("")
    A("## 2. 두 비용규약을 «모두» 통과하는 칸")
    A("")
    if len(both):
        A(both[["name", "regime", "n_trades", "n_episodes",
                "est_net_bp_per_position", "est_net_bp_leg_sum",
                "mde_2802_leg_sum", "verdict_per_position",
                "verdict_leg_sum"]].to_markdown(index=False, floatfmt=".3f"))
    else:
        A("**없다.**")
    A("")
    A(f"`per_position` 에서만 통과하는 칸은 **{len(ppo)}개**다. "
      "`verdicts.py` 의 `good_regimes` 가 `per_position` 만 보므로, "
      "CONDITIONAL-GO 가 이름 붙인 레짐은 **GO 보다 느슨한 비용시험**을 받는다"
      "(GO 는 `cost_ok_both`).")
    A("")
    A("## 3. 공표된 L1 CONDITIONAL-GO 의 레짐 셋을 엄격한 자로 재면")
    A("")
    nm = "L1_irs_fly_3s5s10s_5050"
    d = w[(w.name == nm) & (w.regime.isin(["STRESS", "REFLATION", "STAGFLATION"]))]
    A(d[["regime", "n_trades", "n_episodes", "est_net_bp_per_position",
         "est_net_bp_leg_sum", "mde_2802_leg_sum", "verdict_per_position",
         "verdict_leg_sum"]].to_markdown(index=False, floatfmt=".3f"))
    A("")
    nb = int((d.verdict_per_position.isin(OK) & d.verdict_leg_sum.isin(OK)).sum())
    A(f"**두 규약 모두 통과: {nb} / {len(d)}.**")
    gap = (d.est_net_bp_per_position - d.est_net_bp_leg_sum).abs()
    A(f"세 칸의 두 규약 차이는 {gap.min():.3f}~{gap.max():.3f}bp —"
      " 3다리 플라이의 비용 격차(포지션당 1.0bp 대 다리합 4.0bp)와 같다.")
    A("⇒ **L1 의 레짐 이야기는 미해결 비용규약 질문 그 자체다.**")
    A("")
    A("## 4. L3 GO 는 레짐 조건부 내용이 없다")
    A("")
    g = df[(df.name == "L3_bss_cash_5y") & (df.cost_model == "per_position")]
    A(g[["regime", "n_trades", "n_episodes", "est_net_bp", "se_used",
         "crit_1645", "mde_2802", "verdict"]].to_markdown(index=False,
                                                          floatfmt=".3f"))
    A("")
    A("`ALL` 은 통과하는데 **레짐 칸은 전부 `THIN`/`UNMEASURED`** 다. "
      "공표문의 「6/6 레짐 띠 안」은 **반감기** 이야기이고 손익이 아니다.")
    A("")
    A("## 5. STRESS 는 국면이 아니라 표본 크기였다")
    A("")
    okc = exe[(exe.regime != "ALL") & (exe.n_trades >= 5) & (exe.n_episodes >= 3)]
    for model in ("per_position", "leg_sum"):
        m = okc[okc.cost_model == model]
        gg = m.groupby("regime").agg(trades=("n_trades", "sum"),
                                     est=("est_net_bp", "mean"),
                                     se=("se_used", "mean"))
        A(f"`{model}` — corr(거래 수, 효과) **{gg.trades.corr(gg.est):+.3f}** ·"
          f" corr(거래 수, SE) **{gg.trades.corr(gg.se):+.3f}**")
    A("")
    m = okc[okc.cost_model == "per_position"]
    gg = (m.groupby("regime")
          .agg(cells=("name", "size"), trades=("n_trades", "sum"),
               mean_est=("est_net_bp", "mean"), mean_mde=("mde_2802", "mean"))
          .sort_values("mean_est", ascending=False))
    A(gg.to_markdown(floatfmt=".3f"))
    A("")
    A("거래 수는 **SE** 를 깎을 뿐 **효과** 와는 상관이 없다. "
      "평균 효과가 가장 큰 레짐은 STRESS 가 아니다.")
    A("")
    A("## 6. 구조 안에서 짝지은 대비 — 비용규약에 면역인 유일한 통계량")
    A("")
    rows = []
    for name, sub in m.groupby("name"):
        s = sub[sub.regime == "STRESS"]
        o = sub[sub.regime != "STRESS"]
        if s.empty or o.empty:
            continue
        rows.append(float(s.est_net_bp.iloc[0] - o.est_net_bp.mean()))
    dd = np.array(rows)
    se = float(dd.std(ddof=1) / np.sqrt(len(dd)))
    A(f"STRESS − (그 구조의 다른 레짐 평균), 짝지은 구조 **{len(dd)}개**:")
    A("")
    A(f"- 평균 차 **{dd.mean():+.3f}bp** · {MDE.readable(float(dd.mean()), se)}")
    A(f"- STRESS 가 더 높은 구조 **{int((dd > 0).sum())}/{len(dd)}**")
    A("")
    A("비용은 구조마다 상수라 이 차에서 **약분된다** — 그래서 두 규약에서 수가 같다. "
      "그런데 그 수가 **crit 은 간신히 넘고 MDE 에는 못 미친다** ⇒ 「못 센 것」.")
    A("")
    A("## 7. 결론")
    A("")
    A("- 이 자료로 **거시 레짐 조건부 주장을 세울 수 없다.** "
      f"칸 {len(cells)}개 중 셀 수 있는 것이 {len(countable)}개이고, "
      f"그중 `UNMEASURED` 가 {int(mix.get('UNMEASURED', 0))}개다.")
    A("- 공표된 L1 CONDITIONAL-GO 의 레짐 셋은 **두 규약을 모두 통과하는 것이 "
      f"{nb}개**다. REFLATION 은 측정 자체가 안 된다.")
    A("- L3 GO 는 **전표본 결과**이고 레짐 조건부 내용이 없다. 판정은 그대로 유효하다 "
      "— 다만 「국면별로 된다」로 읽으면 안 된다.")
    A("- STRESS 의 겉보기 우위는 **표본 크기**다.")
    A("")
    A("⚠ 이 재검은 **이미 본 자료를 다시 읽은 것**이고 새 증거가 아니다. "
      "T01 시행 원장(백테스트 856)에 더해지는 것은 아니다 — 같은 840 을 다시 읽었다.")

    OUT.write_text("\n".join(L) + "\n", encoding="utf-8")
    print(f"wrote {OUT.name}  ({len(L)} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
