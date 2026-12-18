"""R1 must re-read the lane with the SAME rule the gate used -- not its own.

`regime_power.py` copies RULE out of `run_gate.py`.  A copy drifts, and a
drifted copy would quietly produce a different backtest while claiming to be a
re-read of the published verdict.  These tests pin the copy to the original and
pin the power convention to the lane's canon.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import mde as MDE  # noqa: E402


def _load(name: str):
    path = LANE / "tools" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"_t_{name}", path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_rule_is_identical_to_the_gate():
    """The re-read must not change entry, exit, lag or holding cap."""
    gate = _load("run_gate")
    power = _load("regime_power")
    assert power.RULE == gate.RULE, (
        "regime_power.RULE drifted from run_gate.RULE: "
        f"{power.RULE} != {gate.RULE}"
    )


def test_cost_config_is_the_same_object_on_disk():
    gate = _load("run_gate")
    power = _load("regime_power")
    assert power.COST == gate.COST


def test_continuous_conditioner_tool_uses_the_same_rule_and_costs():
    """R2 is a re-read too -- it must not quietly use a different backtest."""
    gate = _load("run_gate")
    cont = _load("regime_finer_or_continuous")
    assert cont.RULE == gate.RULE, (
        f"regime_finer_or_continuous.RULE drifted: {cont.RULE} != {gate.RULE}")
    assert cont.COST == gate.COST


def test_conditioners_are_all_point_in_time_axes_of_the_frozen_config():
    """Every continuous conditioner must be a column regime.py actually builds.

    A conditioner invented here would not carry the vintage lag, and would put
    look-ahead back into a lane whose whole regime design exists to stop it.
    """
    import pandas as pd

    cont = _load("regime_finer_or_continuous")
    p = LANE / "data" / "regime_panel.parquet"
    if not p.exists():
        import pytest
        pytest.skip("run tools/build_regimes.py first")
    cols = set(pd.read_parquet(p).columns)
    missing = [c for c in cont.CONDITIONERS if c not in cols]
    assert not missing, f"conditioners not produced by regime.py: {missing}"


def test_power_uses_the_canonical_coefficients():
    """MDE is 80% power, crit is the one-sided 5% threshold. Both, not either."""
    power = _load("regime_power")
    assert power.MDE is MDE
    assert abs(MDE.K_MDE - 2.8016) < 1e-3
    assert abs(MDE.K_CRIT - 1.645) < 1e-9
    assert MDE.mde(1.0) > MDE.crit(1.0)


def test_classify_separates_unmeasured_from_negative():
    """The whole point: "cannot measure" must never be reported as "no"."""
    power = _load("regime_power")
    c = power.classify

    # an effect smaller than what the sample can detect, and not significant
    assert c(est=0.5, se=1.0, n=20, n_ep=8) == "UNMEASURED"
    # a clearly adverse effect
    assert c(est=-5.0, se=1.0, n=20, n_ep=8) == "NEGATIVE"
    # significant but under-powered -- its own label, not POSITIVE
    assert c(est=2.0, se=1.0, n=20, n_ep=8) == "MARGINAL"
    # significant and at/above the detectable floor
    assert c(est=3.0, se=1.0, n=20, n_ep=8) == "POSITIVE"
    # too little data says nothing at all
    assert c(est=99.0, se=0.1, n=2, n_ep=1) == "THIN"


def test_thin_floor_matches_the_published_gate():
    """verdicts.py refuses to count a regime under 5 trades; so must this."""
    power = _load("regime_power")
    verd = _load("verdicts")
    assert power.MIN_TRADES == verd.MIN_TRADES_PER_REGIME


def test_episode_clustering_does_shrink_se_sometimes():
    """Pins the fact that broke the first version of this test.

    The first version asserted clustering could only widen SE.  That is only
    true under POSITIVE within-cluster correlation; a mean-reverting book has
    negative within-episode correlation, and the clustered SE came out smaller
    in a third of the cells.  The assumption was wrong, not the code.  This
    test now pins the real behaviour so nobody "fixes" it back.
    """
    import pandas as pd

    p = LANE / "out" / "R1_regime_power.csv"
    if not p.exists():
        import pytest
        pytest.skip("run tools/regime_power.py first")
    d = pd.read_csv(p)
    d = d[d.se_trade.notna() & d.se_episode.notna() & (d.n_episodes > 1)]
    assert len(d) > 20, "not enough measured cells to check"
    shrunk = int((d.se_episode < d.se_trade - 1e-9).sum())
    assert shrunk > 0, (
        "clustering never shrank SE -- if that is now true the conservative "
        "max() is dead weight and the docstring is wrong"
    )


def test_the_verdict_se_is_never_looser_than_trade_level():
    """The conservatism guarantee: se_used = max(trade, episode).

    This is what makes the re-read trustworthy as a skeptical tool -- it can
    never call a cell significant that the naive trade-level SE would not.
    """
    import numpy as np
    import pandas as pd

    p = LANE / "out" / "R1_regime_power.csv"
    if not p.exists():
        import pytest
        pytest.skip("run tools/regime_power.py first")
    d = pd.read_csv(p)
    m = d[d.se_used.notna() & d.se_trade.notna()]
    assert len(m) > 20
    assert (m.se_used >= m.se_trade - 1e-9).all(), (
        f"se_used fell below trade-level SE in "
        f"{int((m.se_used < m.se_trade - 1e-9).sum())} cells"
    )
    both = d[d.se_used.notna() & d.se_trade.notna() & d.se_episode.notna()]
    assert np.allclose(both.se_used,
                       np.maximum(both.se_trade, both.se_episode)), \
        "se_used is not the max of the two"
