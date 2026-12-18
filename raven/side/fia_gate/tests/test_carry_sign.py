"""캐리의 부호.

요구: 쿠폰(수익률)이 레포보다 높은 현물 롱은 **양의** 캐리, 낮으면 **음의** 캐리.

덧붙여 박는 것 둘:
 - 다리의 DV01 가중 부호가 뒤집히면 캐리 부호도 뒤집힌다(숏 듀레이션은 캐리를 낸다).
 - 선물 다리는 캐리 0 이다 — 조달을 안 하니까. 이 값이 0 이 아니게 되면
   「베이시스에 이미 들어 있다」는 전제가 깨진 것이므로 시험이 빨개져야 한다.
"""

from __future__ import annotations

import pandas as pd
import pytest

import econ
from econ import Leg

IDX = pd.bdate_range("2024-01-01", periods=250)


def _cash(y: float, f: float, w: float = 1.0, dur: float = 4.5) -> Leg:
    return Leg("cash", "cash_govt", w=w, mod_dur=dur,
               yield_pct=pd.Series(y, index=IDX),
               funding_pct=pd.Series(f, index=IDX))


def test_coupon_above_repo_is_positive_carry():
    leg = _cash(y=3.90, f=3.27)
    c = econ.leg_carry_bp_per_day(leg, IDX)
    assert (c > 0).all()
    # 닫힌 형태로 대사: (y−f)·100 / (365·ModDur)
    assert c.iloc[0] == pytest.approx((3.90 - 3.27) * 100.0 / (365.0 * 4.5), rel=1e-12)


def test_coupon_below_repo_is_negative_carry():
    leg = _cash(y=3.00, f=3.50)
    c = econ.leg_carry_bp_per_day(leg, IDX)
    assert (c < 0).all()


def test_carry_is_zero_when_coupon_equals_repo():
    c = econ.leg_carry_bp_per_day(_cash(y=3.3, f=3.3), IDX)
    assert (c == 0).all()


def test_short_duration_leg_pays_the_carry():
    long_leg = _cash(y=3.90, f=3.27, w=+1.0)
    short_leg = _cash(y=3.90, f=3.27, w=-1.0)
    a = econ.spread_carry_bp_per_day([long_leg], IDX)
    b = econ.spread_carry_bp_per_day([short_leg], IDX)
    assert (a > 0).all() and (b < 0).all()
    assert a.iloc[0] == pytest.approx(-b.iloc[0], rel=1e-12)


def test_futures_leg_has_no_carry():
    leg = Leg("fut", "futures", w=+1.0, mod_dur=8.3,
              yield_pct=pd.Series(4.0, index=IDX),
              funding_pct=pd.Series(3.0, index=IDX))
    c = econ.leg_carry_bp_per_day(leg, IDX)
    assert (c == 0).all(), "선물 다리에 캐리가 붙었다 — 조달하지 않는다는 전제가 깨졌다"


def test_asset_swap_carry_nearly_cancels():
    """ktb5y-rv 가 적어 둔 것: 자산스왑은 아웃라이트의 캐리를 벌지 않는다.

    현물을 CD 로 조달하고 스왑에서 CD 를 받으면 조달이 상쇄되고 스프레드만 남는다
    (`01_research/ktb5y-rv/rv/ktb5y_rv.py:434-439`; 실측 아웃라이트 +18.7bp/3M 대
    자산스왑 +3.2bp/3M). 다리 둘의 듀레이션이 같고 조달이 같으면 이 모형에서
    캐리 합은 수익률 차만 남아야 한다.
    """
    dur = 4.5
    cd = pd.Series(3.27, index=IDX)
    bond = Leg("ktb5", "cash_govt", w=+1.0, mod_dur=dur,
               yield_pct=pd.Series(3.90, index=IDX), funding_pct=cd)
    swap = Leg("irs5", "irs", w=-1.0, mod_dur=dur,
               yield_pct=pd.Series(3.27, index=IDX), funding_pct=cd)
    total = econ.spread_carry_bp_per_day([bond, swap], IDX)
    outright = econ.spread_carry_bp_per_day([bond], IDX)
    assert total.iloc[0] == pytest.approx((3.90 - 3.27) * 100.0 / (365.0 * dur), rel=1e-12)
    # 스왑 고정금리가 CD 와 같을 때만 상쇄가 0 이다 — 여기서는 스프레드가 남는다.
    assert abs(total.iloc[0]) <= abs(outright.iloc[0]) + 1e-12


def test_rolldown_adds_to_carry():
    roll = pd.Series(0.05, index=IDX)
    leg = Leg("cash", "cash_govt", w=+1.0, mod_dur=4.5,
              yield_pct=pd.Series(3.9, index=IDX),
              funding_pct=pd.Series(3.9, index=IDX),
              roll_bp_per_day=roll)
    c = econ.leg_carry_bp_per_day(leg, IDX)
    assert c.iloc[0] == pytest.approx(0.05, rel=1e-12)
