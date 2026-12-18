"""과거만 보는가 — z, PCA 가중, HMM 필터 확률.

요구:
 - `test_rolling_past_only`: t 의 PCA 가중과 z 는 **t 이후 자료를 지워도 같아야** 한다.
 - `test_filtered_not_smoothed`: HMM 의 t 시점 확률은 자료를 t 에서 잘라도 같아야 한다.

왜 「잘라서 비교」인가 — 「rolling 썼으니 괜찮다」는 말로는 증명이 안 된다.
미래를 지우고 같은 수가 나오는지 재는 것만이 증거다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

import econ
import regime as R
import spreads as S


@pytest.fixture
def curve3():
    """세 테너 커브. **곡률이 가장 작은 축이어야 한다.**

    ⚠ 첫 픽스처는 곡률 잡음(σ=2)을 기울기(σ=1.5)보다 크게 줬다. 그러면 최소
    고유값 방향이 곡률이 아니라 «기울기»가 되고, 그 고유벡터는 벨리 적재가
    0 에 가까워 `fly_a_from_pca` 가 (정당하게) 빈 가중을 돌려준다 —
    그래서 가중이 전부 NaN 이 되어 시험 셋이 한꺼번에 빨개졌다.
    **코드가 아니라 픽스처가 틀렸다.** 실제 커브는 PC1 91% / PC2 6.6% /
    PC3 1.3% (`krw-curve-rv/docs/P0/P0_REPORT.md` G2) 이므로 그 서열을 흉내낸다.
    """
    rng = np.random.default_rng(4242)
    idx = pd.bdate_range("2014-01-01", periods=800)
    lvl = np.cumsum(rng.normal(0, 3.0, len(idx)))
    slope = np.cumsum(rng.normal(0, 1.2, len(idx)))
    curv = np.cumsum(rng.normal(0, 0.35, len(idx)))
    return pd.DataFrame({
        "y3": 3.0 + (lvl - 0.8 * slope + 0.3 * curv) / 100.0,
        "y5": 3.2 + (lvl + 0.0 * slope - 0.6 * curv) / 100.0,
        "y10": 3.5 + (lvl + 0.9 * slope + 0.3 * curv) / 100.0,
    }, index=idx)


def test_rolling_z_is_past_only():
    rng = np.random.default_rng(1)
    idx = pd.bdate_range("2015-01-01", periods=600)
    s = pd.Series(np.cumsum(rng.normal(0, 1, len(idx))), index=idx)
    full = econ.rolling_z(s, 60)
    for t in (100, 250, 400, 599):
        z = econ.rolling_z(s.iloc[:t + 1], 60)
        assert z.iloc[t] == pytest.approx(full.iloc[t], rel=0, abs=1e-12), \
            f"t={t}: 뒤를 지우니 z 가 달라진다"


def test_rolling_pca_weights_are_past_only(curve3):
    names = ("y3", "y5", "y10")
    W, D = S.rolling_pca_fly_weights(curve3, names, window=250)
    assert W.dropna().shape[0] > 300, "가중이 거의 안 만들어졌다 — 시험 무력"
    for t in (300, 450, 600, 799):
        Wt, _ = S.rolling_pca_fly_weights(curve3.iloc[:t + 1], names, window=250)
        for c in names:
            a, b = Wt.iloc[t][c], W.iloc[t][c]
            if np.isnan(a) and np.isnan(b):
                continue
            assert a == pytest.approx(b, rel=0, abs=1e-12), \
                f"t={t} {c}: 뒤를 지우니 PCA 가중이 달라진다 ({a} vs {b})"


def test_pca_weights_are_not_constant(curve3):
    """가중이 «진짜 굴러가는지» 본다 — 상수면 past-only 시험이 공짜로 통과한다."""
    W, _ = S.rolling_pca_fly_weights(curve3, ("y3", "y5", "y10"), window=250)
    w = W.dropna()
    assert w["y3"].std() > 1e-6, "PCA 가중이 사실상 상수다 — 시험이 아무것도 안 센다"


def test_pca_fly_weights_sum_to_zero(curve3):
    """레인의 결정: 날개 비율은 PCA 에서, 합은 0 으로 못박는다."""
    W, _ = S.rolling_pca_fly_weights(curve3, ("y3", "y5", "y10"), window=250)
    w = W.dropna()
    assert len(w) > 100
    assert float(w.sum(axis=1).abs().max()) < 1e-9, "플라이 가중 합이 0 이 아니다"
    assert (w["y5"] == 2.0).all(), "벨리가 +2 로 정규화되지 않았다"
    assert (w["y3"] < 0).all() and (w["y10"] < 0).all(), "날개가 음수가 아니다"


def test_hmm_filtered_not_smoothed():
    """자료를 t 에서 자른 뒤의 t 시점 확률 == 전체로 돌린 t 시점 확률."""
    rng = np.random.default_rng(99)
    n = 900
    idx = pd.bdate_range("2015-01-01", periods=n)
    state = np.zeros(n, dtype=int)
    for i in range(1, n):
        state[i] = state[i - 1] if rng.random() > 0.02 else 1 - state[i - 1]
    x = pd.Series(np.where(state == 1, rng.normal(0, 4, n), rng.normal(0, 1, n)), index=idx)

    cfg = R.load_cfg()
    cfg = dict(cfg)
    cfg["hmm"] = dict(cfg["hmm"])
    cfg["hmm"]["min_train_days"] = 300
    cfg["hmm"]["refit_every_business_days"] = 50

    full = R.hmm_filtered(x, cfg)
    assert int(full.notna().sum()) > 400, "확률이 거의 안 나왔다 — 시험 무력"
    for t in (400, 555, 700, 899):
        trunc = R.hmm_filtered(x.iloc[:t + 1], cfg)
        assert trunc.iloc[t] == pytest.approx(full.iloc[t], rel=0, abs=1e-12), (
            f"t={t}: 뒤를 지우니 필터 확률이 달라진다 "
            f"({trunc.iloc[t]} vs {full.iloc[t]}) — 평활이 섞였다")


def test_hmm_is_not_degenerate():
    """확률이 0/1 에 눌러붙거나 상수면 위 시험이 공짜로 통과한다."""
    rng = np.random.default_rng(5)
    n = 900
    idx = pd.bdate_range("2015-01-01", periods=n)
    state = np.zeros(n, dtype=int)
    for i in range(1, n):
        state[i] = state[i - 1] if rng.random() > 0.02 else 1 - state[i - 1]
    x = pd.Series(np.where(state == 1, rng.normal(0, 4, n), rng.normal(0, 1, n)), index=idx)
    cfg = dict(R.load_cfg())
    cfg["hmm"] = {**cfg["hmm"], "min_train_days": 300, "refit_every_business_days": 50}
    p = R.hmm_filtered(x, cfg).dropna()
    assert p.std() > 0.05, "필터 확률이 사실상 상수다"
    # 시끄러운 상태를 실제로 찾아내는가
    s = pd.Series(state, index=idx).reindex(p.index)
    assert p.corr(s.astype(float)) > 0.3, "HMM 이 참 상태와 상관이 없다"
