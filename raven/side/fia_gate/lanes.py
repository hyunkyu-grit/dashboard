"""레인 L1~L7 — 거래구조 등록과 패널 조립.

## 거래 가능한 것은 셋뿐이다

[OWNER] 「결국 거래 가능한 자산은 **원화 채권과 스왑, 선물**이라는 사실임」
그리고 데스크 제약: **현물 채권은 매수 전용.** 숏 다리는 국채선물이나 IRS 여야 한다.

그래서 모든 구조에 `exec` 를 붙인다:

    tradable   다리 전부가 선물/IRS — 양방향 체결 가능
    one_sided  현물 롱이 들어가 **한쪽 방향만** 체결 가능 (`allowed_pos`)
    eval_only  이 데스크가 접근할 수 없는 다리가 있다 (CRS·해외선물)

`one_sided` 는 **부호를 뒤집지 않고 그 신호를 버린다**. 못 하는 거래로 번 돈을
세면 그게 가장 흔한 거짓 GO 다.

## 부호 규약 (선례 다수결)

- `bss = (ktb - irs) * 100`  — 3개 레인(`krw-bss-r0`·`ktb5y-rv`·`bss-factor-mr`)이
  이 쪽이고 `krw-curve-rv/src/monitor/swapspread.py` 만 `irs - ktb` 다. **다수결로 전자.**
- 기울기 = `long - short`.  플라이 = `+2·belly - wings` (**양수 = 벨리 싸다**).
- CRS 베이시스 = `(crs - irs) * 100` (**음수 = 달러조달 프리미엄**).
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

import loaders as L
import spreads as S
from econ import Leg

BP = 100.0


# ──────────────────────────────────────────────────────────── 듀레이션

def md_par(tenor_years: float, yield_pct: float, m: int = 2) -> float:
    """par 채권의 수정듀레이션 — 쿠폰 = 수익률, 1/m 년 격자.

    선례와 같은 이상화(`01_research/ktb5y-rv/rv/ktb5y_rv.py:108-140` `md_par`):
    영업일 조정 없음 · 경과이자 분리 없음. 이 레인에서 듀레이션은 ①선물 틱의 bp
    환산 ②캐리의 bp 등가에만 들어가므로 이 정도 정밀도로 충분하다 —
    **그리고 그 사실을 보고서 §5 에 적는다.**
    """
    y = float(yield_pct) / 100.0
    if y <= -0.99 or tenor_years <= 0:
        return float(tenor_years)
    n = max(int(round(tenor_years * m)), 1)
    c = y / m
    # par 채권이므로 가격 = 1. Macaulay = Σ t·cf·df, 그 뒤 (1+y/m) 로 나눈다.
    t = np.arange(1, n + 1) / m
    df = (1.0 + c) ** (-np.arange(1, n + 1))
    cf = np.full(n, c)
    cf[-1] += 1.0
    mac = float((t * cf * df).sum())
    return mac / (1.0 + c)


TENOR_YEARS = {"6m": 0.5, "9m": 0.75, "1y": 1.0, "18m": 1.5, "2y": 2.0, "3y": 3.0,
               "4y": 4.0, "5y": 5.0, "7y": 7.0, "10y": 10.0, "20y": 20.0, "30y": 30.0}


# ──────────────────────────────────────────────────────────── 등록 그릇

@dataclass
class LaneSpread:
    """한 레인의 한 거래구조 + 그 스프레드 계열."""
    lane: str
    name: str
    spread: pd.Series                 # bp
    legs: list[Leg]
    exec_mode: str                    # tradable | one_sided | eval_only
    allowed_pos: int = 0              # one_sided 일 때 +1/-1, 그 밖은 0
    constraint: str = ""
    definition: str = ""
    reused_from: str = ""
    dv01_neutral_declared: bool = True
    diag: dict = field(default_factory=dict)
    #: 손익용 **롤 보정** 계열. 선물 다리가 있는 구조만 채워진다.
    #: 비어 있으면 `spread` 를 그대로 쓴다.
    spread_pnl: pd.Series | None = None
    #: 평균회귀 검정용 — 교체일을 NaN 으로 지운 계열. 같은 조건.
    spread_mr: pd.Series | None = None
    has_futures_leg: bool = False
    #: **스프레드 계열 자체가** 최근월물 선물 계열에서 왔나.
    #: ⚠ 「선물 다리가 있나」와 **다른 질문**이다 — L4·L5 는 선물로 DV01 헤지를
    #:   하지만 스프레드에는 선물 계열이 안 들어간다(각각 `ktb-cd91`, `credit-ktb`).
    #:   그걸 구별하지 않고 롤 보정을 걸었다가 L4 의 스프레드를 33~46bp 틀어뜨렸다.
    #:   다리 종류로 추론하지 않고 **구성하는 자리에서 선언**한다.
    spread_uses_futures: bool = False
    #: **신호**를 정의하는 수익률 가중 (z 를 이것으로 만든다).
    a_signal: dict = field(default_factory=dict)
    #: **손익**을 정의하는 수익률 가중 = 이 포지션이 실제로 마크하는 것.
    #: 대부분 `a_signal` 과 같지만 L4·L5 는 **다르다** —
    #:   L4 신호는 `(국고 − CD91)` 인데 CD91 은 듀레이션 다리가 아니다.
    #:   현물 롱을 국채선물로 DV01 헤지하면 그 책이 마크하는 것은
    #:   `(국고 − 선물내재수익률)` 이다. 초판은 신호 계열로 손익을 셌고,
    #:   실측 상관이 **수준 −0.611 / 일간변화 −0.192**(부호가 반대!)였다.
    #:   ⇒ ★ **「무엇을 보는가」와 「무엇을 드는가」는 다른 계열이다.**
    a_pnl: dict = field(default_factory=dict)

    def net_dv01(self) -> float:
        return float(sum(l.w for l in self.legs))

    def dv01_residual_frac(self) -> float:
        g = float(sum(abs(l.w) for l in self.legs))
        return float("nan") if g == 0 else abs(self.net_dv01()) / g


# ──────────────────────────────────────────────────────────── 패널

def build_panel() -> tuple[pd.DataFrame, list[L.LoadReport]]:
    """모든 원천을 한 프레임으로. **휴일 컷은 각 적재기가 이미 했다.**

    ⚠ 조인은 `join`(합집합 아님, 교집합 아님 — 왼쪽 세션 기준)으로 하고 **채우지
      않는다**. 빠진 날은 NaN 으로 남고 각 검정이 자기 쌍을 만들 때 건너뛴다.
    """
    reports: list[L.LoadReport] = []
    ktb, r = L.load_ktb_cash(); reports.append(r)
    irs, r = L.load_irs(); reports.append(r)
    fun, r = L.load_funding(); reports.append(r)
    f3, r = L.load_futures("3y"); reports.append(r)
    f10, r = L.load_futures("10y"); reports.append(r)
    crs, r = L.load_crs(); reports.append(r)

    panel = ktb.join([irs, fun, f3, f10, crs], how="outer")

    for bt in ("BD", "KDB", "SPB", "CARD", "OFB", "CB1", "CB4"):
        c, r = L.load_credit_curve(bt)
        reports.append(r)
        panel = panel.join(c, how="outer")

    # 미 10년 — 뉴욕 날짜를 한국 세션 **다음** 날에 붙인다.
    ust, r = L.load_fred("DGS10", "ust10y")
    sess = pd.DatetimeIndex(panel.index)
    pos = sess.searchsorted(pd.DatetimeIndex(ust.index), side="right")
    ok = pos < len(sess)
    eff = pd.DatetimeIndex([sess[p] for p in pos[ok]])
    u = pd.Series(ust["ust10y"].to_numpy()[ok], index=eff).sort_index()
    u = u[~u.index.duplicated(keep="last")]
    panel["ust10y"] = u.reindex(sess).ffill()
    reports.append(r)

    panel = panel.sort_index()
    panel = panel.loc[panel.index >= pd.Timestamp("2012-01-02")]
    return panel, reports


# ──────────────────────────────────────────────────────────── 다리 만들기

def _dur(panel: pd.DataFrame, col: str, tenor: str) -> float:
    """구간 평균 수익률로 뽑은 듀레이션 하나(상수). 비용·캐리 환산용."""
    y = panel[col].dropna()
    yy = float(y.mean()) if len(y) else 3.5
    return md_par(TENOR_YEARS[tenor], yy)


def _fut_dur(panel: pd.DataFrame, tenor: str) -> float:
    """선물은 **벤더 수정듀레이션**을 쓴다 (실측 3Y 2.774 · 10Y 7.915)."""
    c = f"fut{tenor}_dur"
    v = panel[c].dropna()
    return float(v.mean()) if len(v) else md_par(TENOR_YEARS[tenor], 3.5)


# ──────────────────────────────────────────────────────────── L1 커브

def lanes_L1(panel: pd.DataFrame) -> list[LaneSpread]:
    out: list[LaneSpread] = []
    cd = panel["cd91"]

    # (a) 선물 기울기 3s10s — 다리 둘 다 선물이라 **완전 거래 가능**
    a = {"fut10y_y": 1.0, "fut3y_y": -1.0}
    out.append(LaneSpread(
        lane="L1", name="L1_fut_slope_3s10s",
        spread=S.spread_from_a(panel, a), a_signal=a,
        legs=[Leg("fut10y", "futures", w=-1.0, mod_dur=_fut_dur(panel, "10y")),
              Leg("fut3y", "futures", w=+1.0, mod_dur=_fut_dur(panel, "3y"))],
        exec_mode="tradable", spread_uses_futures=True,
        definition="(fut10y_implied - fut3y_implied) * 100, bp",
        reused_from="01_research/ktb5y-rv (slope = long - short)"))

    # (b) IRS 기울기·플라이 — IRS 는 양방향
    for nm, aa, legs_t in [
        ("L1_irs_slope_3s10s", {"irs_10y": 1.0, "irs_3y": -1.0}, [("irs_10y", "10y", -1.0), ("irs_3y", "3y", 1.0)]),
        ("L1_irs_slope_2s5s", {"irs_5y": 1.0, "irs_2y": -1.0}, [("irs_5y", "5y", -1.0), ("irs_2y", "2y", 1.0)]),
    ]:
        out.append(LaneSpread(
            lane="L1", name=nm, spread=S.spread_from_a(panel, aa), a_signal=aa,
            legs=[Leg(c, "irs", w=w, mod_dur=_dur(panel, c, t),
                      yield_pct=panel[c], funding_pct=cd) for c, t, w in legs_t],
            exec_mode="tradable",
            definition=f"{aa}, bp", reused_from="01_research/krw-curve-mom (IRS 3s10s/2s5s)"))

    # (c) IRS 플라이 — 50/50 과 PCA 둘 다
    for nm, trip in [("L1_irs_fly_3s5s10s", ("irs_3y", "irs_5y", "irs_10y")),
                     ("L1_irs_fly_2s5s10s", ("irs_2y", "irs_5y", "irs_10y"))]:
        tens = [c.split("_")[1] for c in trip]
        a50 = S.fly_a_5050(*trip)
        legs = [Leg(c, "irs", w=-a50[c], mod_dur=_dur(panel, c, t),
                    yield_pct=panel[c], funding_pct=cd) for c, t in zip(trip, tens)]
        out.append(LaneSpread(
            lane="L1", name=nm + "_5050", spread=S.spread_from_a(panel, a50), a_signal=a50, legs=legs,
            exec_mode="tradable",
            definition="+2*belly - wings (positive = belly cheap), bp",
            reused_from="01_research/krw-curve-rv/src/monitor/flies.py"))

        W, D = S.rolling_pca_fly_weights(panel[list(trip)].dropna(), trip, window=756)
        sp = S.spread_from_rolling_a(panel, W.reindex(panel.index))
        legs_p = [Leg(c, "irs", w=-float(np.nanmean(W[c])), mod_dur=_dur(panel, c, t),
                      yield_pct=panel[c], funding_pct=cd) for c, t in zip(trip, tens)]
        out.append(LaneSpread(
            lane="L1", name=nm + "_pca", spread=sp, legs=legs_p,
            a_signal={},   # 시변 가중 — 고정 가중 집합이 없다(비용·캐리는 평균 가중)
            exec_mode="tradable",
            definition="rolling 756d PCA curvature axis, belly=+2, weights renormalised to sum 0",
            reused_from="01_research/ktb5y-rv/rv/ktb5y_rv.py:283-307 (756d SVD PCA)",
            diag={"pca_sum_residual_mean": float(np.nanmean(D["pca_sum_residual"])),
                  "wing_ratio_mean": float(np.nanmean(D["wing_ratio"]))}))

    # (d) 현물 커브 플라이 — **현물 숏이 필요하다**. 평가만 하고 깃발을 세운다.
    trip = ("ktb_3y", "ktb_5y", "ktb_10y")
    a50 = S.fly_a_5050(*trip)
    out.append(LaneSpread(
        lane="L1", name="L1_cash_fly_3s5s10s_5050",
        spread=S.spread_from_a(panel, a50), a_signal=a50,
        legs=[Leg(c, "cash_govt", w=-a50[c], mod_dur=_dur(panel, c, c.split("_")[1]),
                  yield_pct=panel[c], funding_pct=cd) for c in trip],
        exec_mode="eval_only",
        constraint="both directions need a cash short on one wing or the belly; "
                   "desk is cash buy-only. Express with futures/IRS instead.",
        definition="+2*ktb5y - ktb3y - ktb10y, bp",
        reused_from="01_research/krw-curve-rv/src/monitor/flies.py"))
    return out


# ──────────────────────────────────────────────────────────── L2 선물 베이시스

def lanes_L2(panel: pd.DataFrame) -> list[LaneSpread]:
    """선물 내재수익률 − 만기 맞춘 현물 수익률, bp.

    구조적 사실: KTB 선물은 **KRX 지정 3종목 바스켓에 현금결제**되고 **인도옵션이
    없다** ⇒ CTD·net basis·implied repo 가 **존재하지 않는다**
    (`01_research/ktbf-mft/lit2/D_spread_roll.md:154`).
    그래서 베이시스는 「싼 현물을 사고 선물을 판다」 한 방향만 체결된다.
    """
    out = []
    cd = panel["cd91"]
    for tenor, cash in [("3y", "ktb_3y"), ("10y", "ktb_10y")]:
        a = {f"fut{tenor}_y": 1.0, cash: -1.0}
        sp = S.spread_from_a(panel, a)
        out.append(LaneSpread(
            lane="L2", name=f"L2_basis_{tenor}",
            spread=sp, a_signal=a,
            legs=[Leg(f"fut{tenor}", "futures", w=-1.0, mod_dur=_fut_dur(panel, tenor)),
                  Leg(cash, "cash_govt", w=+1.0, mod_dur=_dur(panel, cash, tenor),
                      yield_pct=panel[cash], funding_pct=cd)],
            # ⚠ 부호 주의 — 초고에서 여기를 **-1 로 잘못 적었다**.
            #   스프레드 s = fut_y - ktb_y 이고 `w` 는 「s 가 벌어지면 버는」 쪽이므로
            #   w_fut=-1 · w_cash=+1 = **현물 롱 + 선물 숏** 포트폴리오다.
            #   그게 바로 데스크가 칠 수 있는 「싼 현물 매수 + 선물 매도」이고,
            #   따라서 체결 가능한 방향은 **pos=+1** 이다(진입은 z<0, 즉 s 가
            #   비정상적으로 «좁을» 때 — 현물이 선물 대비 싼 그 자리다).
            #   다른 레인(L3 현물·L4·L5)은 현물을 w=-1 쪽에 적었으므로 -1 이 맞는데,
            #   그 숫자를 그대로 베껴 와서 L2 만 반대 방향을 재고 있었다.
            #   `tests/test_dv01_neutral.py::test_one_sided_direction_keeps_cash_long`
            #   이 이 부류를 잡는다.
            exec_mode="one_sided", allowed_pos=+1, spread_uses_futures=True,
            constraint="executable only as (buy cheap cash + sell futures) = pos=+1; "
                       "the opposite direction needs a cash short.",
            definition=f"(fut{tenor}_implied - {cash}) * 100, bp",
            reused_from="01_research/krw-bss-r0/src/run.py:613-615"))
    return out


# ──────────────────────────────────────────────────────────── L3 BSS

def lanes_L3(panel: pd.DataFrame) -> list[LaneSpread]:
    out = []
    cd = panel["cd91"]
    # (a) 선물판 — 완전 거래 가능 (선물 + IRS)
    for tenor in ("3y", "10y"):
        a = {f"fut{tenor}_y": 1.0, f"irs_{tenor}": -1.0}
        out.append(LaneSpread(
            lane="L3", name=f"L3_bss_fut_{tenor}",
            spread=S.spread_from_a(panel, a), a_signal=a,
            legs=[Leg(f"fut{tenor}", "futures", w=-1.0, mod_dur=_fut_dur(panel, tenor)),
                  Leg(f"irs_{tenor}", "irs", w=+1.0, mod_dur=_dur(panel, f"irs_{tenor}", tenor),
                      yield_pct=panel[f"irs_{tenor}"], funding_pct=cd)],
            exec_mode="tradable", spread_uses_futures=True,
            definition=f"(fut{tenor}_implied - irs_{tenor}) * 100, bp",
            reused_from="01_research/krw-bss-r0 R0_v7 (bss_3y_futures)"))
    # (b) 현물판 — 한쪽만
    for tenor in ("3y", "5y", "10y"):
        a = {f"ktb_{tenor}": 1.0, f"irs_{tenor}": -1.0}
        out.append(LaneSpread(
            lane="L3", name=f"L3_bss_cash_{tenor}",
            spread=S.spread_from_a(panel, a), a_signal=a,
            legs=[Leg(f"ktb_{tenor}", "cash_govt", w=-1.0, mod_dur=_dur(panel, f"ktb_{tenor}", tenor),
                      yield_pct=panel[f"ktb_{tenor}"], funding_pct=cd),
                  Leg(f"irs_{tenor}", "irs", w=+1.0, mod_dur=_dur(panel, f"irs_{tenor}", tenor),
                      yield_pct=panel[f"irs_{tenor}"], funding_pct=cd)],
            exec_mode="one_sided", allowed_pos=-1,
            constraint="pos=-1 only (buy the bond / pay IRS). pos=+1 needs a cash short.",
            definition=f"(ktb_{tenor} - irs_{tenor}) * 100, bp",
            reused_from="01_research/krw-bss-r0/data/schema.md (bss_<n>y_cash)"))
    return out


# ──────────────────────────────────────────────────────────── L4 캐리·롤

def lanes_L4(panel: pd.DataFrame) -> list[LaneSpread]:
    """자금조달 대비 캐리 — 현물 롱 + 선물 헤지.

    스프레드 = `(ktb_n - cd91) * 100` bp. 이 구조의 캐리는 `econ` 이 자동으로
    맞게 센다: 현물 다리가 `(y - cd91)` 를 벌고 선물 다리는 0 이다.
    ⚠ 선례의 경고를 그대로 안고 간다 — **자산스왑은 아웃라이트의 캐리를 벌지
      않는다**(실측 +18.7bp/3M 대 +3.2bp/3M, `ktb5y-rv`). 여기 캐리는 조달 대비
      순액이고, 「캐리를 원하면 아웃라이트」라는 결론과 모순되지 않는다.
    """
    out = []
    cd = panel["cd91"]
    for tenor in ("3y", "5y", "10y"):
        cash = f"ktb_{tenor}"
        a = {cash: 1.0, "cd91": -1.0}
        hedge = "3y" if tenor in ("3y",) else "10y"
        out.append(LaneSpread(
            lane="L4", name=f"L4_carry_{tenor}",
            spread=S.spread_from_a(panel, a), a_signal=a,
            # 손익은 **드는 것**으로 마크한다: 현물 롱 + 선물 숏 ⇒ (국고 − 선물내재수익률).
            # CD91 은 듀레이션 다리가 아니므로 손익 계열에 들어갈 수 없다.
            a_pnl={cash: 1.0, f"fut{hedge}_y": -1.0},
            legs=[Leg(cash, "cash_govt", w=-1.0, mod_dur=_dur(panel, cash, tenor),
                      yield_pct=panel[cash], funding_pct=cd),
                  Leg(f"fut{hedge}", "futures", w=+1.0, mod_dur=_fut_dur(panel, hedge))],
            exec_mode="one_sided", allowed_pos=-1,
            constraint="pos=-1 only (long cash, sell futures). pos=+1 needs a cash short.",
            definition=f"({cash} - cd91) * 100, bp; funding = CD91, ACT/365 calendar days",
            reused_from="01_research/ktb5y-rv/rv/ktb5y_rv.py:321-337 (CD91 carry)"))
    return out


# ──────────────────────────────────────────────────────────── L5 크레딧

def lanes_L5(panel: pd.DataFrame) -> list[LaneSpread]:
    """크레딧 − 국고, 만기 맞춤. 싼 쪽을 사고 국채선물로 DV01 헤지.

    선례: 분모를 DTS(β=1)로 두는 정규화·통안 제외·KTB 단일 앵커
    (`01_research/credit-rv-dts/RESULT.md`). 선물 헤지 자체는 **미측정**이고
    그것이 그 북의 구조적 한계로 적혀 있다(`krw-credit-port/NEXT_PROMPT.md` §6 A).
    """
    out = []
    cd = panel["cd91"]
    pairs = [("BD", "은행채"), ("KDB", "산금채"), ("SPB", "특수은행채"), ("CB4", "회사채AA-")]
    for bt, label in pairs:
        for tenor in ("3y", "10y"):
            col = f"{bt.lower()}_{tenor}"
            if col not in panel.columns:
                continue
            cash = f"ktb_{tenor}"
            a = {col: 1.0, cash: -1.0}
            hedge = "3y" if tenor == "3y" else "10y"
            out.append(LaneSpread(
                lane="L5", name=f"L5_{bt}_{tenor}",
                spread=S.spread_from_a(panel, a), a_signal=a,
                # 손익은 **드는 것**으로: 크레딧 롱 + 국채선물 숏
                # ⇒ (크레딧 − 선물내재수익률). 신호는 (크레딧 − 국고) 로 둔다.
                a_pnl={col: 1.0, f"fut{hedge}_y": -1.0},
                legs=[Leg(col, "cash_credit", w=-1.0, mod_dur=_dur(panel, col, tenor),
                          yield_pct=panel[col], funding_pct=cd),
                      Leg(f"fut{hedge}", "futures", w=+1.0, mod_dur=_fut_dur(panel, hedge))],
                exec_mode="one_sided", allowed_pos=-1,
                constraint="pos=-1 only (buy the cheap credit bond, DV01-hedge with KTB "
                           "futures). Shorting KRW credit is not possible.",
                definition=f"({label} {tenor} - KTB {tenor}) * 100, bp",
                reused_from="01_research/credit-rv-dts/RESULT.md (KTB single anchor, exclude MSB)"))
    return out


# ──────────────────────────────────────────────────────────── L6 CRS-IRS

CRS_IRS_PAIRS = [("crs_12m", "irs_1y", "1y"), ("crs_36m", "irs_3y", "3y"),
                 ("crs_60m", "irs_5y", "5y")]


def lanes_L6(panel: pd.DataFrame) -> list[LaneSpread]:
    """CRS − IRS 베이시스. **평가만.**

    ⚠ 자기참조 함정: `basis = CRS - IRS` 와 `BSS = KTB - IRS` 는 **IRS 다리를
      공유**하므로 Δ 대 Δ 상관에 `+var(ΔIRS)` 가 통째로 들어간다
      (`03_data/krw-crs/RESULT_basis_conditioner_2026-09-08.md`). 이 레인은 둘의
      상관을 계산하지 않는다.
    ⚠ 수준이 통째로 이동했다 — 3Y 연 중위수 2016 −37.9 → 2020 −82.5 → 2025 −4.0.
      전체표본 백분위는 국면을 재는 것이 된다.
    """
    out = []
    cd = panel["cd91"]
    for ccol, icol, tenor in CRS_IRS_PAIRS:
        if ccol not in panel.columns:
            continue
        a = {ccol: 1.0, icol: -1.0}
        out.append(LaneSpread(
            lane="L6", name=f"L6_crsirs_{tenor}",
            spread=S.spread_from_a(panel, a), a_signal=a,
            legs=[Leg(ccol, "crs", w=-1.0, mod_dur=_dur(panel, ccol, tenor),
                      yield_pct=panel[ccol], funding_pct=cd),
                  Leg(icol, "irs", w=+1.0, mod_dur=_dur(panel, icol, tenor),
                      yield_pct=panel[icol], funding_pct=cd)],
            exec_mode="eval_only",
            constraint="needs FX-swap / CRS access and USD funding lines; not an "
                       "instrument this desk trades. Source also ends 2026-06-30.",
            definition=f"(CRS {tenor} - IRS {tenor}) * 100, bp (negative = USD funding premium)",
            reused_from="03_data/krw-crs/README.md"))
    return out


# ──────────────────────────────────────────────────────────── L7 KTB vs UST

def lanes_L7(panel: pd.DataFrame) -> list[LaneSpread]:
    """국고 10Y − 미 10Y, bp. **평가만** — 미 다리는 해외선물/현물이 필요하다.

    선례: 상수 β 0.477 헤지가 OOS RMSE 를 37% 줄이므로 **전이율 자체는 쓸모가
    있다**. 그러나 **성분조건부 헤지비율 가지는 닫혔다** — 이득 ∝Δβ² / 비용 ∝Δβ
    라 손익분기 Δβ* 0.1310 > 실측 이탈 0.105 (`krw-transmission-path/RESULT_h`).
    """
    cd = panel["cd91"]
    a = {"ktb_10y": 1.0, "ust10y": -1.0}
    return [LaneSpread(
        lane="L7", name="L7_ktb10_ust10",
        spread=S.spread_from_a(panel, a), a_signal=a,
        legs=[Leg("ktb_10y", "cash_govt", w=-1.0, mod_dur=_dur(panel, "ktb_10y", "10y"),
                  yield_pct=panel["ktb_10y"], funding_pct=cd),
              Leg("ust10y", "cash_govt", w=+1.0, mod_dur=_dur(panel, "ust10y", "10y"),
                  yield_pct=panel["ust10y"], funding_pct=cd)],
        exec_mode="eval_only",
        constraint="US leg needs offshore futures/cash access and an FX hedge; "
                   "not available to this desk. Also unhedged for FX here.",
        definition="(ktb_10y - UST10Y) * 100, bp; US value attached to the NEXT KR session",
        reused_from="01_research/ktb5y-rv/rv/ktb5y_rv.py:512-517 + krw-transmission-path")]


def attach_roll_adjustment(specs: list[LaneSpread], panel: pd.DataFrame) -> list[LaneSpread]:
    """선물 다리가 든 구조에 **롤 보정 손익 계열**과 **롤 마스크 검정 계열**을 붙인다.

    ★ 이 레인에서 가장 비싼 교훈. 벤더의 최근월물 내재수익률 계열은 월물 교체일에
    캘린더 스프레드만큼 **수준 계단**이 있고, 그 계단은 **보유자의 손익이 아니다**.
    초판은 이것을 보정하지 않아 L3 선물판에 GO 를 줬다.
    `01_research/bollinger-mr/REPORT4.md` 가 같은 규칙으로 실측해 둔 분해:
    롤일 22일 **+206.5bp** / 나머지 ~750 보유일 **−0.5bp** ⇒ 신호의 전부가 롤일.

    규율(`krw-bss-r0`·`bss-xgb`): **수준·z 는 생 계열, 손익은 롤 보정 계열.**
    """
    roll = L.futures_roll_days()
    for s in specs:
        s.has_futures_leg = any(l.kind == "futures" for l in s.legs)
        if not s.a_pnl:
            s.a_pnl = dict(s.a_signal)
        pnl_uses_fut = any(k.startswith("fut") and k.endswith("_y") for k in s.a_pnl)
        s.diag = {**s.diag, "pnl_differs_from_signal": s.a_pnl != s.a_signal}

        # 손익 계열이 신호 계열과 다르면 **손익 쪽을** 따로 만든다.
        if s.a_pnl != s.a_signal:
            s.spread_pnl = S.spread_from_a(panel, s.a_pnl).reindex(s.spread.index)
        if pnl_uses_fut:
            base = s.spread_pnl if s.spread_pnl is not None else s.spread
            s.spread_pnl = S.roll_adjust(base, roll)
            s.diag["roll_days_in_span"] = int(
                sum(1 for d in roll if s.spread.index.min() <= d <= s.spread.index.max()))
        if s.spread_uses_futures:
            s.spread_mr = S.mask_roll_days(s.spread, roll)
    return specs


def all_lanes(panel: pd.DataFrame) -> list[LaneSpread]:
    out: list[LaneSpread] = []
    for fn in (lanes_L1, lanes_L2, lanes_L3, lanes_L4, lanes_L5, lanes_L6, lanes_L7):
        out.extend(fn(panel))
    return attach_roll_adjustment(out, panel)
