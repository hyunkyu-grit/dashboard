"""경제성 — 비용·캐리 차감 후 손익. 자료에 무관한 순수 계산층.

## 단위 규약 (한 번만 적는다)

- 스프레드는 **bp**. 포지션은 **스프레드 DV01 1단위**. 손익도 **bp**.
  「bp per DV01」은 곧 「DV01 1원/bp 를 들었을 때 몇 원」과 같은 수다 — 명목은
  레인 밖(사이징)의 일이고, 여기서는 **위험 한 단위당 bp** 로만 센다.
- `pos = +1` 은 **스프레드가 벌어지면 버는** 포지션이다. 손익 = `pos × Δs`.
  그래서 다리의 DV01 가중 `w_i` 도 **「벌어지면 버는」 쪽** 기준으로 적는다.
  `spread = y_A - y_B` 라면 `w_A = -1`(A 숏 듀레이션), `w_B = +1`.
- 수익률(%)은 **퍼센트**, 스프레드와 손익은 **bp**. 섞지 않는다.
  (`macro-lens` 레인의 교훈: 전부 bp 로 통일하면 명세 예제가 100배 틀어진다.)

## 비용

설정은 **다리의 native 단위로 왕복** 비용을 적는다 — 선물은 틱, 스왑·현물은
bid-offer bp. 코드가 다리마다 bp 로 환산하고 `|w_i|` 로 가중해 더한다.
선물 1틱이 몇 bp 인지는 **듀레이션에 달려 있다**: 틱 0.01 포인트는 3년 선물에서
약 0.36bp 지만 10년 선물에서는 약 0.12bp 다. 설정에 「1틱 = x bp」를 적어 두면
만기마다 틀린다 — 그래서 포인트로 적고 코드가 나눈다.

## 캐리

현물 롱 한 다리의 캐리는 `(y - funding)` 를 h/365 만큼 번 것이다. 이걸 **수익률
bp 등가**로 바꿔야 Δs 와 더할 수 있다:

    가격수익(%) ≈ (y - f) · h/365                 (y, f 는 %)
    수익률 Δy bp 의 가격수익(%) ≈ -ModDur · Δy/100
    ⇒ 하루치 캐리의 bp 등가 = (y - f) · 100 / (365 · ModDur)

선물 다리는 자금을 조달하지 않는다(현금결제·증거금). 선물의 캐리는 **베이시스에
이미 들어 있다** — 그래서 `kind="futures"` 는 캐리 0 으로 두고, 그 사실을
보고서에 적는다. L4(캐리·롤다운)에서는 캐리가 신호 자체이므로 현물 다리의
캐리를 그대로 쓴다.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
import pandas as pd
from scipy.stats import norm


# ---------------------------------------------------------------- 다리

@dataclass
class Leg:
    """스프레드 한 다리. `w` 는 「스프레드가 벌어지면 버는」 포트폴리오의 DV01 가중."""
    name: str
    kind: str                     # futures | irs | crs | cash_govt | cash_credit
    w: float                      # DV01 가중 (부호 있음)
    mod_dur: float                # 수정듀레이션 (년). 선물은 기초물 듀레이션.
    yield_pct: pd.Series | None = None    # 다리의 수익률 (%) — 캐리용
    funding_pct: pd.Series | None = None  # 조달금리 (%) — 현물/스왑 플로팅
    roll_bp_per_day: pd.Series | None = None  # 롤다운 (bp/일, 양수 = 버는 쪽)
    note: str = ""


def net_dv01(legs: list[Leg]) -> float:
    return float(sum(l.w for l in legs))


# ---------------------------------------------------------------- 비용

def tick_bp(mod_dur: float, tick_points: float, price_points: float = 100.0) -> float:
    """선물 1틱이 수익률 몇 bp 인가.

    1bp 의 가격변화(포인트) = ModDur × price / 10000.  따라서
    1틱(포인트) = tick_points / (ModDur × price / 10000) bp.
    """
    per_bp_points = mod_dur * price_points / 10000.0
    if per_bp_points <= 0:
        return float("nan")
    return tick_points / per_bp_points


def leg_roundtrip_bp(leg: Leg, cost_cfg: dict) -> float:
    """다리 하나의 **왕복** 비용을 bp 로."""
    c = cost_cfg["legs"]
    if leg.kind == "futures":
        f = c["futures"]
        return tick_bp(leg.mod_dur, float(f["tick_points"])) * float(f["round_trip_ticks"])
    if leg.kind in ("irs", "crs"):
        return float(c[leg.kind]["bid_offer_bp"])
    if leg.kind == "cash_govt":
        return float(c["cash_govt"]["bid_offer_bp"])
    if leg.kind == "cash_credit":
        return float(c["cash_credit"]["bid_offer_bp"])
    raise KeyError(f"unknown leg kind: {leg.kind}")


def effective_mod_dur(legs: list[Leg]) -> float:
    """스프레드의 |DV01| 가중 평균 듀레이션 — 「한 포지션」 비용을 환산할 때 쓴다."""
    tot = sum(abs(l.w) for l in legs)
    if tot <= 0:
        return float("nan")
    return float(sum(abs(l.w) * l.mod_dur for l in legs) / tot)


def leg_sum_cost_bp(legs: list[Leg], cost_cfg: dict) -> float:
    """다리합 모형 — `Σ|w_i| · c_i`. 보수적인 쪽."""
    return float(sum(abs(l.w) * leg_roundtrip_bp(l, cost_cfg) for l in legs))


def per_position_cost_bp(legs: list[Leg], cost_cfg: dict) -> float:
    """오너 규약 — 「한 포지션에 한 왕복. 다리 수로 곱하지 않는다.」

    선물만으로 짜인 포지션이면 1틱을 **스프레드의 유효 듀레이션**으로 환산한다.
    (만기가 섞인 플라이에서 어느 다리의 틱을 쓸지 정해야 하는데, |DV01| 가중
    평균이 「한 포지션」이라는 말에 가장 가깝다.)
    현물·IRS·크레딧·CRS 가 섞이면 그 종류의 rate bp 를 그대로 쓴다 —
    가장 비싼 종류가 포지션 값을 정한다.
    """
    p = cost_cfg["per_position"]
    kinds = {l.kind for l in legs}
    if "crs" in kinds:
        return float(p["crs_round_trip_bp"])
    if "cash_credit" in kinds:
        return float(p["credit_round_trip_bp"])
    if kinds & {"irs", "cash_govt"}:
        return float(p["rate_round_trip_bp"])
    if kinds == {"futures"}:
        return tick_bp(effective_mod_dur(legs), float(cost_cfg["legs"]["futures"]["tick_points"])) \
            * float(p["futures_only_round_trip_ticks"])
    raise KeyError(f"cannot price a position of kinds {kinds}")


def roundtrip_cost_bp(legs: list[Leg], cost_cfg: dict, multiplier: float = 1.0,
                      model: str | None = None) -> float:
    """스프레드 1 DV01 단위를 왕복하는 데 드는 bp. `multiplier` 는 2배 스트레스용.

    `model` 기본은 설정의 `model.primary` — 오너 규약인 `per_position`.
    """
    m = model or cost_cfg.get("model", {}).get("primary", "per_position")
    if m == "per_position":
        base = per_position_cost_bp(legs, cost_cfg)
    elif m == "leg_sum":
        base = leg_sum_cost_bp(legs, cost_cfg)
    else:
        raise KeyError(f"unknown cost model: {m}")
    return multiplier * base


# ---------------------------------------------------------------- 캐리

def leg_carry_bp_per_day(leg: Leg, idx: pd.Index, day_count: float = 365.0) -> pd.Series:
    """다리 하나의 하루치 캐리 + 롤, bp 등가. 양수 = 버는 쪽(수익률 하락 등가).

    선물은 0 (조달 없음 · 캐리는 베이시스에 들어 있다).
    """
    zero = pd.Series(0.0, index=idx)
    if leg.kind == "futures":
        carry = zero.copy()
    elif leg.yield_pct is None or leg.funding_pct is None:
        carry = zero.copy()
    else:
        y = leg.yield_pct.reindex(idx).astype(float)
        f = leg.funding_pct.reindex(idx).astype(float)
        if leg.mod_dur <= 0:
            carry = zero.copy()
        else:
            carry = (y - f) * 100.0 / (day_count * leg.mod_dur)
    if leg.roll_bp_per_day is not None:
        carry = carry.add(leg.roll_bp_per_day.reindex(idx).astype(float), fill_value=0.0)
    return carry.fillna(0.0)


def spread_carry_bp_per_day(legs: list[Leg], idx: pd.Index,
                            day_count: float = 365.0) -> pd.Series:
    """`pos=+1` 포트폴리오의 하루치 캐리 합 (bp).

    주의: 캐리는 「수익률이 내려가면 버는」 쪽으로 부호를 맞췄고, `w` 는
    「스프레드가 벌어지면(수익률 차가 커지면) 버는」 쪽이다. 롱 듀레이션 다리
    (`w>0`) 는 캐리를 **받고**, 숏 듀레이션 다리(`w<0`) 는 캐리를 **지급한다** —
    그래서 그냥 `w × carry` 로 더하면 맞다.
    """
    out = pd.Series(0.0, index=idx)
    for leg in legs:
        out = out.add(leg.w * leg_carry_bp_per_day(leg, idx, day_count), fill_value=0.0)
    return out


# ---------------------------------------------------------------- 과거만 보는 z

def rolling_z(s: pd.Series, window: int, min_periods: int | None = None) -> pd.Series:
    """t 까지의 자료만 쓰는 z. `t` 자신은 포함한다(종가로 판단 → 그 종가는 안다).

    `min_periods` 기본은 window — 덜 찬 창에서 z 를 만들지 않는다.
    """
    mp = window if min_periods is None else min_periods
    mu = s.rolling(window, min_periods=mp).mean()
    sd = s.rolling(window, min_periods=mp).std(ddof=1)
    z = (s - mu) / sd.replace(0.0, np.nan)
    return z


# ---------------------------------------------------------------- 체결 규칙

@dataclass
class Trade:
    entry: object
    exit: object
    pos: int
    s_entry: float
    s_exit: float
    days: int
    gross_bp: float
    carry_bp: float
    cost_bp: float
    net_bp: float
    reason: str
    mae_bp: float = float("nan")    # 보유 중 최악의 평가손 (max adverse excursion)
    mfe_bp: float = float("nan")    # 보유 중 최고의 평가익


@dataclass
class BacktestResult:
    label: str
    trades: list[Trade] = field(default_factory=list)
    equity: pd.Series = field(default_factory=lambda: pd.Series(dtype=float))
    cost_bp_roundtrip: float = float("nan")
    n_trades: int = 0
    hit_ratio: float = float("nan")
    avg_net_bp: float = float("nan")
    med_net_bp: float = float("nan")
    total_net_bp: float = float("nan")
    avg_gross_bp: float = float("nan")
    avg_carry_bp: float = float("nan")
    avg_days: float = float("nan")
    max_dd_bp: float = float("nan")
    sharpe_per_trade: float = float("nan")
    dsr: float = float("nan")


def run_rule(spread: pd.Series, legs: list[Leg], cost_cfg: dict, rule_cfg: dict,
             half_life_days: float, label: str, mask: pd.Series | None = None,
             cost_multiplier: float = 1.0, n_trials_for_dsr: int = 1,
             cost_model: str | None = None, allowed_pos: int = 0,
             pnl_spread: pd.Series | None = None,
             direction: str = "reversion") -> BacktestResult:
    """사전고정 규칙 — 조정 없음.

    |z| >= z_entry 에서 들어가고, z 가 0 을 지나거나 `3 × 반감기` 가 지나면 나온다.
    한 번에 한 포지션. 체결은 `exec_lag` 영업일 뒤 종가(기본 1 — 종가로 판단하고
    같은 종가에 체결한다고 두면 낙관적이다).
    """
    s = spread.dropna().astype(float)
    if s.empty:
        return BacktestResult(label=label)
    idx = s.index
    z = rolling_z(s, int(rule_cfg["z_window"]))
    carry = spread_carry_bp_per_day(legs, idx)
    cost = roundtrip_cost_bp(legs, cost_cfg, cost_multiplier, model=cost_model)

    z_entry = float(rule_cfg["z_entry"])
    exec_lag = int(rule_cfg.get("exec_lag_days", 1))
    max_hold = rule_cfg.get("max_hold_days")
    hl_mult = float(rule_cfg.get("exit_half_life_mult", 3.0))
    if np.isfinite(half_life_days) and half_life_days > 0:
        hold_cap = int(math.ceil(hl_mult * half_life_days))
    else:
        hold_cap = int(max_hold) if max_hold else len(idx)
    if max_hold:
        hold_cap = min(hold_cap, int(max_hold))

    in_regime = (mask.reindex(idx).fillna(False).to_numpy(dtype=bool)
                 if mask is not None else np.ones(len(idx), dtype=bool))
    zv, sv = z.to_numpy(), s.to_numpy()
    # 손익 계열 — 선물 다리가 있는 구조는 **롤 보정 계열**을 받는다.
    # 신호(z)는 `s`(생 계열)로, 손익은 `pv` 로 센다. 둘을 바꿔 쓰지 않는다.
    pv = (pnl_spread.reindex(idx).to_numpy(dtype=float)
          if pnl_spread is not None else sv)
    # 캐리는 **달력일**로 쌓는다 — 설정이 `ACT/365 달력일` 이라고 선언했고
    # 「영업일로 세면 금요일 매수가 이틀 공짜가 된다」고 적어 뒀다.
    # 초판은 세션 하나당 하루씩 쌓아 금~월을 하루로 셌고, 실측 1.46~1.63배 과소였다.
    # 하루치 캐리율 × 그 세션이 «덮는» 달력일수 로 바꾼다.
    cal_days = np.diff(idx.to_numpy().astype("datetime64[D]").astype(int), prepend=0)
    cal_days[0] = 1
    cal_days = np.clip(cal_days, 1, 10)      # 긴 휴장(설·추석)도 실제 일수만큼
    cv = carry.reindex(idx).to_numpy() * cal_days

    trades: list[Trade] = []
    i = 0
    n = len(idx)
    while i < n:
        if (not in_regime[i]) or not np.isfinite(zv[i]) or abs(zv[i]) < z_entry:
            i += 1
            continue
        e = i + exec_lag                       # 체결 시점
        if e >= n:
            break
        # `reversion`: 되돌림에 건다 (이 게이트의 사전고정 규칙)
        # `momentum`:  이탈이 이어지는 쪽에 건다 — **진단용**.
        #   ⚠ 부호를 계열에 걸어 뒤집으면 안 된다: 스프레드를 음수화하면 z 도 뒤집혀
        #     결국 **같은 포지션**이 나온다(스프레드의 부호는 이름표일 뿐이다).
        #     방향은 규칙의 모수여야 한다.
        if direction == "reversion":
            pos = -1 if zv[i] > 0 else 1
        elif direction == "momentum":
            pos = 1 if zv[i] > 0 else -1
        else:
            raise KeyError(f"unknown direction: {direction}")
        if allowed_pos and pos != allowed_pos:
            # 데스크 제약: 한쪽만 체결할 수 있다(현물은 **매수 전용**).
            # 신호가 반대쪽이면 **거래하지 않는다** — 부호를 뒤집어 억지로 태우면
            # 「못 하는 거래」로 번 돈을 세게 된다.
            i += 1
            continue
        s_in = sv[e]
        p_in = pv[e]
        j = e + 1
        reason = "end-of-sample"
        while j < n:
            held = j - e
            if np.isfinite(zv[j]) and (zv[j] * zv[i] <= 0):
                reason = "z-cross-0"
                break
            if held >= hold_cap:
                reason = "time-stop"
                break
            j += 1
        j = min(j, n - 1)
        # 청산도 같은 지연을 받는다
        x = min(j + exec_lag, n - 1)
        held = x - e
        carry_bp = float(pos * np.nansum(cv[e + 1: x + 1])) if x > e else 0.0
        gross = float(pos * (pv[x] - p_in))
        # 보유 중 평가손익의 극값 — 실현손익만 보면 「z 가 0 을 지날 때까지 기다린다」가
        # 공짜처럼 보인다. 기다리는 동안의 평가손이 진짜 위험이다.
        path = pos * (pv[e: x + 1] - p_in)
        mae = float(np.nanmin(path)) if path.size else float("nan")
        mfe = float(np.nanmax(path)) if path.size else float("nan")
        trades.append(Trade(
            entry=idx[e], exit=idx[x], pos=pos, s_entry=float(s_in), s_exit=float(sv[x]),
            days=int(held), gross_bp=gross, carry_bp=carry_bp, cost_bp=cost,
            net_bp=gross + carry_bp - cost, reason=reason, mae_bp=mae, mfe_bp=mfe))
        i = x + 1                               # 겹치지 않는다

    return _summarize(label, trades, idx, cost, n_trials_for_dsr)


def _summarize(label: str, trades: list[Trade], idx: pd.Index,
               cost: float, n_trials: int) -> BacktestResult:
    res = BacktestResult(label=label, trades=trades, cost_bp_roundtrip=cost,
                         n_trades=len(trades))
    if not trades:
        res.equity = pd.Series(0.0, index=idx)
        return res
    nets = np.array([t.net_bp for t in trades], dtype=float)
    eq = pd.Series(0.0, index=idx)
    for t in trades:
        eq.loc[t.exit] += t.net_bp
    eq = eq.cumsum()
    res.equity = eq
    res.hit_ratio = float((nets > 0).mean())
    res.avg_net_bp = float(nets.mean())
    res.med_net_bp = float(np.median(nets))
    res.total_net_bp = float(nets.sum())
    res.avg_gross_bp = float(np.mean([t.gross_bp for t in trades]))
    res.avg_carry_bp = float(np.mean([t.carry_bp for t in trades]))
    res.avg_days = float(np.mean([t.days for t in trades]))
    res.max_dd_bp = float((eq.cummax() - eq).max())
    sd = nets.std(ddof=1) if len(nets) > 1 else float("nan")
    res.sharpe_per_trade = float(nets.mean() / sd) if sd and np.isfinite(sd) and sd > 0 else float("nan")
    res.dsr = deflated_sharpe(nets, n_trials=n_trials)
    return res


# ---------------------------------------------------------------- DSR (참고용)

def deflated_sharpe(x: np.ndarray, n_trials: int = 1) -> float:
    """Bailey & Lopez de Prado DSR. **참고용**으로만 적는다 — 이 레인은 p 값으로
    문을 닫지 않는다(오너 입장). 시도 수가 1 이면 PSR 과 같아진다."""
    x = np.asarray(x, dtype=float)
    x = x[np.isfinite(x)]
    n = x.size
    if n < 4:
        return float("nan")
    sd = x.std(ddof=1)
    if sd <= 0:
        return float("nan")
    sr = x.mean() / sd
    g3 = float(((x - x.mean()) ** 3).mean() / sd ** 3)
    g4 = float(((x - x.mean()) ** 4).mean() / sd ** 4)
    if n_trials <= 1:
        sr0 = 0.0
    else:
        e = math.e
        gamma = 0.5772156649
        sr0 = math.sqrt(1.0 / (n - 1)) * (
            (1 - gamma) * norm.ppf(1 - 1.0 / n_trials)
            + gamma * norm.ppf(1 - 1.0 / (n_trials * e)))
    denom = 1.0 - g3 * sr + ((g4 - 1.0) / 4.0) * sr ** 2
    if denom <= 0:
        return float("nan")
    zstat = (sr - sr0) * math.sqrt(n - 1) / math.sqrt(denom)
    return float(norm.cdf(zstat))
