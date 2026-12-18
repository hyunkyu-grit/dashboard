"""평균회귀 검정 — 비조건부 + 레짐별. 자료에 무관한 순수 계산층.

## 이 파일이 조심하는 것 하나

레짐별 검정은 **연속하지 않은 날들**을 본다. 어떤 레짐의 날만 골라 놓고 그
벡터를 그냥 `adfuller` 에 넣으면 레짐이 끊긴 자리에서 「어제」가 몇 달 전이
된다 — 그 이음매가 가짜 회귀(또는 가짜 추세)를 만든다.

그래서 이 모듈의 모든 검정은 **쌍(pair)** 으로 센다. 회귀에 들어가는 관측은
`t-1` 과 `t` 가 **둘 다 그 레짐이고 원계열에서 서로 이웃인** 경우뿐이다.
분산비는 한 걸음 더 나아가 길이 `q+1` 이상의 **끊기지 않은 토막** 안에서만
`q` 걸음 차분을 만들고, 토막들의 합을 모은다.

표본이 쪼개지므로 레짐별 수는 늘 비조건부보다 약하다 — 그래서 모든 반환값에
`n` 과 `SE` 가 같이 붙는다. 음성을 읽을 자는 `mde.py` 의 MDE 다.

## 규약

- 입력은 bp 단위 수준 계열(`pd.Series`, DatetimeIndex, 영업일, NaN 허용).
- ADF 는 상수항만(no trend). 시차 0 이면 OU 회귀와 **같은 회귀**다.
- 반감기는 `ln2 / kappa`, `kappa = -phi` (phi 는 `dx ~ x_lag` 의 기울기).
  phi >= 0 이면 회귀가 없으므로 반감기는 `inf` 로 둔다 (0 이나 음수로 적지 않는다).
"""

from __future__ import annotations

import math
from dataclasses import dataclass, asdict, field

import numpy as np
import pandas as pd

from statsmodels.tsa.adfvalues import mackinnonp, mackinnoncrit

from mde import mde as mde_of, crit as crit_of

LN2 = math.log(2.0)


# ---------------------------------------------------------------- 쌍 만들기

def contiguous_runs(s: pd.Series, mask: pd.Series | None = None) -> list[np.ndarray]:
    """원계열에서 **이웃이고** 마스크가 참인 관측들의 끊기지 않은 토막들.

    반환은 값 배열의 리스트. 토막 안에서 i 와 i+1 은 원계열의 이웃이다.
    """
    v = s.to_numpy(dtype=float)
    ok = np.isfinite(v)
    if mask is not None:
        m = mask.reindex(s.index).fillna(False).to_numpy(dtype=bool)
        ok = ok & m
    runs: list[np.ndarray] = []
    start = None
    for i, flag in enumerate(ok):
        if flag and start is None:
            start = i
        elif not flag and start is not None:
            runs.append(v[start:i])
            start = None
    if start is not None:
        runs.append(v[start:])
    return [r for r in runs if r.size >= 2]


def pairs(s: pd.Series, mask: pd.Series | None = None) -> tuple[np.ndarray, np.ndarray]:
    """(x_lag, dx) — 이웃하고 둘 다 마스크 안인 관측쌍만."""
    xl, dx = [], []
    for r in contiguous_runs(s, mask):
        xl.append(r[:-1])
        dx.append(np.diff(r))
    if not xl:
        return np.array([]), np.array([])
    return np.concatenate(xl), np.concatenate(dx)


# ---------------------------------------------------------------- OLS

def _ols(y: np.ndarray, X: np.ndarray) -> tuple[np.ndarray, np.ndarray, float]:
    """계수, 계수 SE, 잔차 자유도. X 에 상수항은 호출자가 넣는다."""
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    resid = y - X @ beta
    dof = len(y) - X.shape[1]
    if dof <= 0:
        return beta, np.full(beta.shape, np.nan), 0.0
    s2 = float(resid @ resid) / dof
    xtx_inv = np.linalg.pinv(X.T @ X)
    se = np.sqrt(np.maximum(np.diag(xtx_inv) * s2, 0.0))
    return beta, se, float(dof)


# ---------------------------------------------------------------- 결과 그릇

@dataclass
class MRResult:
    label: str
    n_obs: int                 # 수준 관측 수 (마스크 안)
    n_pairs: int               # 회귀에 실제로 들어간 쌍 수
    mean_bp: float
    sd_bp: float
    phi: float                 # dx ~ x_lag 기울기
    phi_se: float
    kappa: float               # -phi
    half_life: float           # 영업일, 회귀 없으면 inf
    hl_lo: float               # phi ± crit 로 만든 반감기 구간 (단측 5% 임계값 기준)
    hl_hi: float
    adf_tau: float
    adf_p: float
    adf_lags: int
    adf_crit_5: float
    vr: dict = field(default_factory=dict)      # lag -> variance ratio
    vr_z: dict = field(default_factory=dict)    # lag -> Lo-MacKinlay robust z
    vr_n: dict = field(default_factory=dict)
    mde_phi: float = float("nan")
    crit_phi: float = float("nan")

    def as_row(self) -> dict:
        d = asdict(self)
        for k in ("vr", "vr_z", "vr_n"):
            for lag, val in d.pop(k).items():
                d[f"{k}_{lag}"] = val
        return d


# ---------------------------------------------------------------- ADF / OU

def adf_ou(s: pd.Series, mask: pd.Series | None = None, lags: int = 0):
    """상수항 ADF = OU 회귀. 쌍으로만 센다.

    lags>0 이면 `dx` 의 시차항을 더한다. 시차항도 **같은 토막 안**에서만 만든다.
    """
    ys, Xs = [], []
    for r in contiguous_runs(s, mask):
        if r.size < lags + 3:
            continue
        d = np.diff(r)
        lvl = r[:-1]
        # 시차항 때문에 앞의 `lags` 개를 버린다
        y = d[lags:]
        cols = [np.ones_like(y), lvl[lags:]]
        for j in range(1, lags + 1):
            cols.append(d[lags - j: len(d) - j])
        ys.append(y)
        Xs.append(np.column_stack(cols))
    if not ys:
        return None
    y = np.concatenate(ys)
    X = np.vstack(Xs)
    beta, se, dof = _ols(y, X)
    phi, phi_se = float(beta[1]), float(se[1])
    tau = phi / phi_se if phi_se > 0 else float("nan")
    try:
        p = float(mackinnonp(tau, regression="c", N=1))
        c5 = float(mackinnoncrit(N=1, regression="c", nobs=len(y))[1])
    except Exception:
        p, c5 = float("nan"), float("nan")
    return dict(phi=phi, phi_se=phi_se, tau=tau, p=p, crit5=c5,
                n_pairs=len(y), lags=lags)


def half_life(phi: float) -> float:
    """AR(1) 반감기 = ln2 / (-ln(1+phi)).

    phi >= 0  → `inf`.  「회귀가 없다」를 작은 수로 위장하지 않는다.
    phi <= -1 → `0.0`.  AR 계수가 0 이하라 한 걸음에 부호가 뒤집힌다 —
                반감기라는 개념이 깨지고, 거래 관점에서는 「하루보다 빠름」이다.
                띠(기본 3~60일) 밖으로 떨어져 걸러지는 것이 맞다.
    """
    if not np.isfinite(phi) or phi >= 0:
        return float("inf")
    if phi <= -1.0:
        return 0.0
    return LN2 / (-math.log1p(phi))


# ---------------------------------------------------------------- 분산비

def variance_ratio(s: pd.Series, q: int, mask: pd.Series | None = None):
    """Lo-MacKinlay(1988) 겹치는 분산비 + 이분산 강건 z.

    끊기지 않은 토막 안에서만 차분을 만들고 토막 간에 합을 모은다.
    VR<1 = 평균회귀, VR>1 = 추세.
    """
    runs = [r for r in contiguous_runs(s, mask) if r.size >= q + 1]
    if not runs:
        return dict(vr=float("nan"), z=float("nan"), n=0)

    all_r = np.concatenate([np.diff(r) for r in runs])
    n = all_r.size
    if n < q + 1:
        return dict(vr=float("nan"), z=float("nan"), n=n)
    mu = all_r.mean()

    # 1기 분산 (불편)
    sa = float(((all_r - mu) ** 2).sum()) / (n - 1)
    if sa <= 0:
        return dict(vr=float("nan"), z=float("nan"), n=n)

    # q기 분산 — 토막별 겹치는 q차분.
    # Lo-MacKinlay 의 정규화는 T+1 개 관측(= 토막 길이 L, T = L-1)에서
    #   m = q (T - q + 1)(1 - q/T) = q (L - q)(1 - q/(L-1))
    num, m = 0.0, 0.0
    for r in runs:
        L = r.size
        if L - q <= 0 or L < 3:
            continue
        dq = r[q:] - r[:-q]                 # L-q 개
        num += float(((dq - q * mu) ** 2).sum())
        m += q * (L - q) * (1.0 - q / (L - 1))
    if m <= 0:
        return dict(vr=float("nan"), z=float("nan"), n=n)
    sc = num / m
    vr = sc / sa

    # 이분산 강건 분산 (delta_j 를 토막별로 모은다)
    e2 = [(np.diff(r) - mu) ** 2 for r in runs]
    denom = float(sum(x.sum() for x in e2)) ** 2
    theta = 0.0
    if denom > 0:
        for j in range(1, q):
            acc = 0.0
            for x in e2:
                if x.size > j:
                    acc += float((x[j:] * x[:-j]).sum())
            delta_j = acc / denom
            theta += ((2.0 * (q - j)) / q) ** 2 * delta_j
    z = (vr - 1.0) / math.sqrt(theta) if theta > 0 else float("nan")
    return dict(vr=vr, z=z, n=n)


# ---------------------------------------------------------------- 묶음

def test_spread(s: pd.Series, label: str, mask: pd.Series | None = None,
                vr_lags=(5, 10, 20), adf_lags: int = 0) -> MRResult | None:
    """한 스프레드(또는 한 레짐 부분집합)의 검정 묶음."""
    v = s.dropna()
    if mask is not None:
        m = mask.reindex(v.index).fillna(False).to_numpy(dtype=bool)
        v_in = v[m]
    else:
        v_in = v
    if v_in.size < 10:
        return None
    a = adf_ou(s, mask=mask, lags=adf_lags)
    if a is None:
        return None
    phi, phi_se = a["phi"], a["phi_se"]
    hl = half_life(phi)
    # 임계값 폭으로 반감기 구간 — 점추정만 적으면 레짐별 표본이 작다는 걸 숨긴다
    lo_phi, hi_phi = phi - crit_of(phi_se), phi + crit_of(phi_se)
    hl_lo, hl_hi = half_life(hi_phi), half_life(lo_phi)   # phi 가 0 에 가까우면 반감기 큼

    res = MRResult(
        label=label,
        n_obs=int(v_in.size),
        n_pairs=int(a["n_pairs"]),
        mean_bp=float(v_in.mean()),
        sd_bp=float(v_in.std(ddof=1)) if v_in.size > 1 else float("nan"),
        phi=phi, phi_se=phi_se, kappa=-phi,
        half_life=hl, hl_lo=hl_lo, hl_hi=hl_hi,
        adf_tau=a["tau"], adf_p=a["p"], adf_lags=int(a["lags"]), adf_crit_5=a["crit5"],
        mde_phi=mde_of(phi_se), crit_phi=crit_of(phi_se),
    )
    for q in vr_lags:
        out = variance_ratio(s, q, mask=mask)
        res.vr[q] = out["vr"]
        res.vr_z[q] = out["z"]
        res.vr_n[q] = out["n"]
    return res


def in_band(hl: float, lo: float, hi: float) -> bool:
    return bool(np.isfinite(hl) and lo <= hl <= hi)
