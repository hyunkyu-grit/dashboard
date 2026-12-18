"""MDE 규약이 정본과 같은가.

`mde.py` 는 `01_research/krw-transmission-path/src/mde.py` 의 수를 **복사해** 담고
있다(리포가 달라 import 가 안 된다). 같은 수를 두 자리에 적었으므로 **기계가
대조한다** — 정본이 바뀌면 여기가 빨개진다.

정본을 못 찾으면 건너뛰고 까닭을 적는다(리포 밖이라 사라질 수 있다).
"""

from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

import mde


def _load_canon():
    p = Path(mde.CANON_PATH)
    if not p.exists():
        pytest.skip(f"canon not found at {p} — convention cannot be reconciled")
    spec = importlib.util.spec_from_file_location("canon_mde", p)
    assert spec and spec.loader
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_coefficients_match_the_canon():
    canon = _load_canon()
    assert mde.K_MDE == pytest.approx(canon.K_MDE, rel=0, abs=1e-12), \
        f"MDE 계수가 정본과 다르다: {mde.K_MDE} vs {canon.K_MDE}"
    assert mde.K_CRIT == pytest.approx(canon.K_CRIT, rel=0, abs=1e-12), \
        f"임계값 계수가 정본과 다르다: {mde.K_CRIT} vs {canon.K_CRIT}"
    assert mde.RATIO == pytest.approx(canon.RATIO, rel=0, abs=1e-12)


def test_functions_agree_with_the_canon():
    canon = _load_canon()
    for se in (0.001, 0.05, 1.0, 37.5):
        assert mde.mde(se) == pytest.approx(canon.mde(se), rel=0, abs=1e-12)
        assert mde.crit(se) == pytest.approx(canon.crit(se), rel=0, abs=1e-12)


def test_the_two_numbers_are_not_the_same_thing():
    """1.645×SE 와 2.802×SE 를 섞으면 음성이 1.70배 정보력 있어 보인다.

    그 사고가 이 규약의 존재 이유이므로, 둘이 같아지면 빨개져야 한다.
    """
    assert mde.K_MDE > mde.K_CRIT
    assert mde.RATIO == pytest.approx(1.7031, abs=5e-4)


def test_mrtests_reports_both_numbers():
    """검정 결과가 MDE 와 임계값을 **둘 다** 들고 나와야 한다."""
    import numpy as np
    import pandas as pd
    import mrtests as MR

    rng = np.random.default_rng(1)
    idx = pd.bdate_range("2015-01-01", periods=600)
    x = np.zeros(len(idx))
    for i in range(1, len(idx)):
        x[i] = 0.93 * x[i - 1] + rng.normal(0, 1)
    res = MR.test_spread(pd.Series(x, index=idx), "t")
    assert res is not None
    assert np.isfinite(res.mde_phi) and np.isfinite(res.crit_phi)
    assert res.mde_phi > res.crit_phi
    assert res.mde_phi == pytest.approx(mde.K_MDE * res.phi_se, rel=1e-12)
