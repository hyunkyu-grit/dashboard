"""비용이 «실제로» 차감되는가.

요구: 스프레드가 전혀 움직이지 않은 왕복 거래는 설정된 비용만큼 **정확히 음수**
손익을 내야 한다.

어떻게 「안 움직인 왕복」을 만드나 — 사각파 하나로 결정론적으로 만든다.
60영업일 0 → 10영업일 5. 61번째 날 z 가 폭발해 진입신호가 뜨고, 체결지연 1일로
고원 둘째 날(값 5)에 들어간다. 반감기를 1 로 주면 보유상한이 3일이라 **고원
안에서** 시간손절로 나오므로 청산가도 5 다. 총수익 0, 선물 다리라 캐리 0
⇒ 순손익 = −비용.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest
import yaml

import econ
from econ import Leg

from pathlib import Path

LANE = Path(__file__).resolve().parents[1]
CFG = yaml.safe_load((LANE / "cost_config.yaml").read_text(encoding="utf-8"))

RULE = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0)


def _square_wave(n_flat: int = 60, n_high: int = 10, high: float = 5.0) -> pd.Series:
    idx = pd.bdate_range("2020-01-01", periods=n_flat + n_high)
    v = np.concatenate([np.zeros(n_flat), np.full(n_high, high)])
    return pd.Series(v, index=idx)


def _futures_legs() -> list[Leg]:
    # 캐리 0 인 다리만 — 비용만 남게 한다.
    return [Leg("fut3", "futures", w=-1.0, mod_dur=2.75),
            Leg("fut10", "futures", w=+1.0, mod_dur=8.3)]


@pytest.mark.parametrize("model", ["per_position", "leg_sum"])
@pytest.mark.parametrize("mult", [1.0, 2.0])
def test_zero_move_roundtrip_loses_exactly_the_cost(model, mult):
    s = _square_wave()
    legs = _futures_legs()
    res = econ.run_rule(s, legs, CFG, RULE, half_life_days=1.0, label="t",
                        cost_multiplier=mult, cost_model=model)
    assert res.n_trades >= 1, "진입이 아예 안 났다 — 픽스처가 규칙을 못 깨웠다"
    t = res.trades[0]
    assert t.s_entry == t.s_exit, f"가격이 움직였다: {t.s_entry} -> {t.s_exit}"
    assert t.carry_bp == 0.0
    expected = econ.roundtrip_cost_bp(legs, CFG, mult, model=model)
    assert t.cost_bp == pytest.approx(expected, rel=1e-12)
    assert t.net_bp == pytest.approx(-expected, rel=1e-12), \
        "스프레드가 안 움직였는데 순손익이 −비용이 아니다"
    assert t.net_bp < 0


def test_cost_scales_with_the_multiplier():
    legs = _futures_legs()
    one = econ.roundtrip_cost_bp(legs, CFG, 1.0, model="per_position")
    two = econ.roundtrip_cost_bp(legs, CFG, 2.0, model="per_position")
    assert two == pytest.approx(2.0 * one)
    assert one > 0


def test_pnl_identity_holds_on_every_trade():
    """net = gross + carry − cost. 어떤 거래에서도 깨지지 않아야 한다."""
    rng = np.random.default_rng(20261103)
    idx = pd.bdate_range("2015-01-01", periods=1500)
    s = pd.Series(np.cumsum(rng.normal(0, 1, len(idx))) * 0.3
                  + 40 * np.sin(np.arange(len(idx)) / 90.0), index=idx)
    legs = [Leg("cash3", "cash_govt", w=+1.0, mod_dur=2.8,
                yield_pct=pd.Series(3.4, index=idx),
                funding_pct=pd.Series(3.1, index=idx)),
            Leg("irs3", "irs", w=-1.0, mod_dur=2.8,
                yield_pct=pd.Series(3.3, index=idx),
                funding_pct=pd.Series(3.3, index=idx))]
    res = econ.run_rule(s, legs, CFG, RULE, half_life_days=12.0, label="t")
    assert res.n_trades > 5
    for t in res.trades:
        assert t.net_bp == pytest.approx(t.gross_bp + t.carry_bp - t.cost_bp, abs=1e-10)


def test_per_position_is_cheaper_than_leg_sum_on_a_three_leg_fly():
    """오너 규약(포지션당)과 내 분해(다리합)가 플라이에서 갈린다 — 그 사실을 박는다.

    데스크 확인 항목 §5 가 이 수에 걸려 있으므로, 둘이 «같아지면» 시험이 빨개져야
    한다(설정이 조용히 바뀌어 대조열이 의미를 잃는 것을 막는다).
    """
    fly = [Leg("f3", "futures", w=-1.0, mod_dur=2.75),
           Leg("f5", "futures", w=+2.0, mod_dur=4.5),
           Leg("f10", "futures", w=-1.0, mod_dur=8.3)]
    pp = econ.roundtrip_cost_bp(fly, CFG, 1.0, model="per_position")
    ls = econ.roundtrip_cost_bp(fly, CFG, 1.0, model="leg_sum")
    assert ls > pp * 1.5, f"다리합 {ls:.3f} 이 포지션당 {pp:.3f} 과 충분히 다르지 않다"
