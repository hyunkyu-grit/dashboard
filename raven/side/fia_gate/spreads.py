"""스프레드 구성 — 수익률 가중, 과거만 보는 PCA, DV01 중립.

## 두 공간을 한 번만 정리한다

**수익률 가중 공간**: `s = Σ a_i · y_i` (y 는 %, s 는 bp 이므로 ×100).
**돈(DV01) 공간**: 그 스프레드 1 단위를 드는 포지션의 다리별 DV01 은 `w_i = -a_i` 다.

왜 부호가 뒤집히나 — 손익은 `-Σ w_i · dy_i` 다(롱 듀레이션은 수익률이 오르면
잃는다). 그 손익이 `pos × ds` 와 같아야 하므로

    -Σ w_i dy_i = Σ a_i dy_i   ⇒   w_i = -a_i

**따라서 「순 DV01 = 0」은 「수익률 가중의 합 = 0」과 같은 말이다.** 이 한 줄이
`test_dv01_neutral` 이 재는 불변식이다. 가중을 만드는 모든 자리가 이 식을
만족해야 한다.

## PCA 플라이에서 내린 결정 하나 (중요)

PCA 플라이의 고유벡터는 **수준·기울기 요인에 직교**하도록 만든 것이고,
그 성분 합은 0 에 «가깝지만» 정확히 0 이 아니다 — PC1 이 `(1,1,1)` 이 아니라
장기물에 더 실리기 때문이다. 즉 **PCA 중립과 DV01 중립은 같은 것이 아니다**
(`01_research/ktb5y-rv` 보고서 Appendix C 가 둘을 나란히 적어 두었다:
「DV01 중립은 벨리 DV01 을 두 날개에 반으로 쪼개고, PCA 중립은 날개 DV01 을
PC 중립 수익률 가중에 비례시킨다 — 뒤가 수준·기울기 둘에 면역이고 앞은
듀레이션만 평평하다」).

이 레인은 **날개 사이의 비율은 PCA 에서 받고, 합은 0 으로 못박는다**:

    r = a_w1 / a_w2            (PCA 가 말하는 「어느 날개를 더 무겁게」)
    a_w1 = -2r/(1+r) ,  a_w2 = -2/(1+r)      (벨리 +2 · 합 정확히 0)

까닭: 이 레인은 **거래 가능성**을 재는 자리이고, 순 DV01 이 0 이 아닌 구조는
플라이가 아니라 「플라이 + 작은 아웃라이트」다. 그 아웃라이트가 수준 추세를
끌고 들어와 평균회귀 검정을 오염시킨다. 대신 날것의 PCA 합에서 얼마나
벗어났는지를 `pca_sum_residual` 로 **같이 적는다** — 숨기지 않는다.

## 과거만 본다

`rolling_pca_fly_weights` 는 t 의 가중을 `t` 에서 끝나는 창의 **일간 변화**로만
만든다. `t` 자신의 변화는 `y_t - y_{t-1}` 이라 t 에 알 수 있다. 창이 덜 차면
가중을 만들지 않는다(NaN) — 「덜 찬 창으로 만든 수」와 「0」을 섞지 않는다.
가중은 **전부 정밀도로 들고 다니고 인쇄할 때만 자른다** (`ktb5y-rv` §4:
4자리로 저장했더니 PC1/PC2 직교성 점검이 «반올림» 때문에 깨졌다).
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

BP = 100.0          # % -> bp


# ---------------------------------------------------------------- 구조 등록

@dataclass
class Structure:
    """한 거래구조. `a` 는 수익률 가중(열 이름 -> 가중), 합이 0 이어야 한다."""
    name: str
    lane: str                      # L1..L7
    a: dict[str, float]            # 수익률 가중 (합 0)
    kinds: dict[str, str]          # 열 이름 -> 다리 종류 (futures/irs/cash_govt/...)
    mod_dur: dict[str, float]      # 열 이름 -> 수정듀레이션
    dv01_neutral: bool = True      # 선언. 시험이 이 선언을 «측정»과 대조한다.
    note: str = ""
    diag: dict = field(default_factory=dict)

    def sum_a(self) -> float:
        return float(sum(self.a.values()))

    def gross_a(self) -> float:
        return float(sum(abs(v) for v in self.a.values()))

    def dv01_residual_frac(self) -> float:
        """|Σa| / Σ|a| — 0 이면 완전 중립. 시험은 1% 를 본다."""
        g = self.gross_a()
        return float("nan") if g == 0 else abs(self.sum_a()) / g

    def dv01_weights(self) -> dict[str, float]:
        """돈 공간 가중 `w_i = -a_i`."""
        return {k: -v for k, v in self.a.items()}


# ---------------------------------------------------------------- 가중 만들기

def slope_a(short: str, long: str) -> dict[str, float]:
    """기울기 = long − short (bp). 부호 규약: `long_tenor - short_tenor`.

    출처: `01_research/krw-bss-r0/data/schema.md`, `01_research/ktb5y-rv`.
    """
    return {long: 1.0, short: -1.0}


def fly_a_5050(w1: str, belly: str, w2: str) -> dict[str, float]:
    """50/50 플라이 = +2·벨리 − 날개 − 날개. **양수 = 벨리 싸다**.

    출처: `01_research/krw-curve-rv/src/monitor/flies.py`, `ktb5y-rv/README.md`
    (「버터플라이 용어 동결」).
    """
    return {w1: -1.0, belly: 2.0, w2: -1.0}


def fly_a_from_pca(vec: np.ndarray, names: tuple[str, str, str]) -> tuple[dict, dict]:
    """PCA 고유벡터 → 합이 정확히 0 인 플라이 가중 + 진단.

    `vec` 는 (날개1, 벨리, 날개2) 순서의 고유벡터(최소 고유값).
    """
    v = np.asarray(vec, dtype=float)
    if v[1] == 0:
        return {}, {"error": "belly loading is zero"}
    v = v / v[1] * 2.0                      # 벨리 = +2
    if v[0] > 0 or v[2] > 0:                # 날개가 양수면 곡률축이 아니다
        return {}, {"error": f"wings not negative after scaling: {v.tolist()}"}
    raw_sum = float(v.sum())
    r = v[0] / v[2]
    a_w1 = -2.0 * r / (1.0 + r)
    a_w2 = -2.0 / (1.0 + r)
    a = {names[0]: a_w1, names[1]: 2.0, names[2]: a_w2}
    diag = {
        "pca_raw": v.tolist(),
        "pca_sum_residual": raw_sum,        # 날것의 합 — 0 에서 얼마나 떨어져 있었나
        "wing_ratio": float(r),
    }
    return a, diag


def rolling_pca_fly_weights(df: pd.DataFrame, names: tuple[str, str, str],
                            window: int, min_periods: int | None = None
                            ) -> tuple[pd.DataFrame, pd.DataFrame]:
    """t 마다 과거 `window` 영업일의 «일간 변화» 공분산에서 곡률축 가중.

    반환: (가중 DataFrame[names], 진단 DataFrame[pca_sum_residual, wing_ratio])
    t 의 가중은 t 를 포함하는 창에서 나온다 — `y_t - y_{t-1}` 은 t 에 안다.
    """
    cols = list(names)
    sub = df[cols].astype(float)
    dy = sub.diff()
    mp = window if min_periods is None else min_periods
    W = pd.DataFrame(index=sub.index, columns=cols, dtype=float)
    D = pd.DataFrame(index=sub.index, columns=["pca_sum_residual", "wing_ratio"],
                     dtype=float)
    vals = dy.to_numpy()
    n = len(sub)
    for t in range(n):
        lo = max(0, t - window + 1)
        blk = vals[lo:t + 1]
        blk = blk[np.isfinite(blk).all(axis=1)]
        if blk.shape[0] < mp:
            continue
        c = np.cov(blk.T)
        ev, vec = np.linalg.eigh(c)         # 오름차순
        a, diag = fly_a_from_pca(vec[:, 0], names)
        if not a:
            continue
        for k, v in a.items():
            W.iat[t, cols.index(k)] = v
        D.iat[t, 0] = diag["pca_sum_residual"]
        D.iat[t, 1] = diag["wing_ratio"]
    return W, D


# ---------------------------------------------------------------- 스프레드 값

def spread_from_a(df: pd.DataFrame, a: dict[str, float], in_percent: bool = True) -> pd.Series:
    """고정 가중 스프레드, bp."""
    cols = list(a)
    missing = [c for c in cols if c not in df.columns]
    if missing:
        raise KeyError(f"missing columns: {missing}")
    v = df[cols].astype(float)
    s = sum(a[c] * v[c] for c in cols)
    return (s * BP) if in_percent else s


def spread_from_rolling_a(df: pd.DataFrame, W: pd.DataFrame,
                          in_percent: bool = True) -> pd.Series:
    """시점마다 가중이 바뀌는 스프레드, bp.

    ⚠ 가중이 바뀌면 그 날의 **수준 점프**가 생긴다. 평균회귀 검정은 수준을 보므로
    이 계열은 그대로 쓰고, 손익은 「가중을 고정한 채 보유」로 센다 —
    그래서 `econ.run_rule` 은 진입일의 가중으로 보유 내내 셈한다(`hold_weights`).
    """
    cols = [c for c in W.columns if c in df.columns]
    v = df[cols].astype(float)
    s = (v * W[cols]).sum(axis=1, min_count=len(cols))
    return (s * BP) if in_percent else s


# ---------------------------------------------------------------- 검사 도구

def roll_adjust(s: pd.Series, roll_days) -> pd.Series:
    """롤 보정 계열 — **손익에만** 쓴다. 수준·z 는 생 계열로 판단한다.

    월물 교체일의 «변화»를 0 으로 두고 다시 누적한다. 시작 수준은 생 계열과 맞춘다.
    그러면 캘린더 스프레드 계단이 손익에서 빠지고, 다른 날의 손익은 한 bp 도
    바뀌지 않는다.

    규율 출처: `01_research/krw-bss-r0`·`bss-xgb` —
    「수준 판단(z)은 생 `bss`, 손익은 롤 보정 `bss_pnl`. 절대 바꿔 쓰지 않는다.」
    실측 근거: `01_research/bollinger-mr/REPORT4.md`(롤일 22일이 +206.5bp, 나머지
    750 보유일이 −0.5bp).
    """
    v = s.astype(float)
    d = v.diff()
    rd = pd.DatetimeIndex([pd.Timestamp(x).normalize() for x in roll_days])
    hit = pd.DatetimeIndex(v.index).normalize().isin(set(rd))
    d = d.where(~hit, 0.0)
    out = d.fillna(0.0).cumsum()
    first = v.dropna()
    base = float(first.iloc[0]) if len(first) else 0.0
    return (out - out.loc[first.index[0]] + base) if len(first) else out


def mask_roll_days(s: pd.Series, roll_days) -> pd.Series:
    """평균회귀 검정용 — 교체일을 NaN 으로. 그 날을 끼는 **쌍이 만들어지지 않는다**.

    계단은 `dx` 에 이상치로 들어가 반감기를 왜곡한다. 날짜를 지우면 `mrtests` 의
    `contiguous_runs` 가 그 자리에서 토막을 끊으므로 계단을 넘는 쌍이 안 생긴다.
    """
    rd = set(pd.Timestamp(x).normalize() for x in roll_days)
    hit = pd.DatetimeIndex(s.index).normalize().isin(rd)
    return s.where(~hit)


def check_structure(st: Structure, tol_frac: float = 0.01) -> dict:
    """선언과 측정을 대조한다. 시험이 이 결과를 읽는다."""
    resid = st.dv01_residual_frac()
    ok = bool(np.isfinite(resid) and resid <= tol_frac)
    return {
        "name": st.name, "lane": st.lane,
        "sum_a": st.sum_a(), "gross_a": st.gross_a(),
        "dv01_residual_frac": resid,
        "declared_neutral": st.dv01_neutral,
        "measured_neutral": ok,
        "agrees": st.dv01_neutral == ok,
    }
