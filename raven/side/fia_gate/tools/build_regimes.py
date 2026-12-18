"""레짐 패널을 지어 `data/` 와 `out/` 에 떨어뜨린다."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import regime as R  # noqa: E402


def main() -> int:
    cfg = R.load_cfg()
    panel = R.build(cfg)
    (LANE / "data").mkdir(exist_ok=True)
    (LANE / "out").mkdir(exist_ok=True)
    panel.to_parquet(LANE / "data" / "regime_panel.parquet")

    lab = panel["label"].dropna()
    print(f"sessions {len(panel)}  labelled {len(lab)}  "
          f"{panel.index.min().date()}..{panel.index.max().date()}")
    print(f"fx source: {panel.attrs.get('fx_source')}")

    print("\n=== 레짐별 일수 ===")
    cnt = lab.value_counts().reindex(R.REGIME_ORDER).fillna(0).astype(int)
    tot = int(cnt.sum())
    for k, v in cnt.items():
        print(f"  {k:12s} {v:5d}  {100.0 * v / tot:5.1f}%")

    ep = R.episodes(lab)
    ep.to_csv(LANE / "out" / "regime_episodes.csv", index=False)
    print(f"\n=== 에피소드 {len(ep)}개 ===")
    print(ep.to_string(index=False))

    print("\n=== 에피소드 길이 요약 (영업일) ===")
    print(ep.groupby("label")["days"].describe()[["count", "min", "50%", "max"]].to_string())

    print("\n=== 축 요약 ===")
    for c in ("growth_up", "infl_up", "fincond_up", "global_up"):
        s = panel.loc[lab.index, c]
        print(f"  {c:12s} True {100.0 * s.mean():5.1f}%")
    print("  policy_state:",
          panel.loc[lab.index, "policy_state"].value_counts().to_dict())

    print("\n=== HMM (진단 전용) — 필터 확률 ===")
    dx = panel["credit_bp"].diff()
    p = R.hmm_filtered(dx, cfg)
    p.to_frame().to_parquet(LANE / "data" / "hmm_filtered.parquet")
    print(f"  non-null {int(p.notna().sum())}  mean {p.mean():.3f}  "
          f"corr(|dcredit|) = {p.corr(dx.abs()):.3f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
