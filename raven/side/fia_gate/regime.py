"""매크로 레짐 — `regime_config.yaml` 이 전부 몰고 간다. 이 파일에 판단은 없다.

## 미리 보기를 막는 세 자리

1. **월자료는 「발표 달 + 1」의 1일부터.** 빈티지 큐브의 `EDITION` 이 발표 달이고,
   리포 선례(`03_data/krw-macro-vintage/src/pull_oecd.py:26-31`)가 그 판을 다음 달
   1일부터 쓸 수 있다고 못박았다. 거기에 영업일 +1 을 더 민다.
   ⇒ `asof` 조인이고, **t 보다 뒤의 판은 절대 보지 않는다**.
2. **미 계열은 뉴욕 날짜로 받고 한국 세션에 붙일 때 하루 민다.**
   (`krw-transmission-path` §0 ①: KST 달력일로 붙여 ISM 이 하루 밀렸고 최대 20bp
   틀어졌다. 「거의 맞는 숫자가 가장 위험하다」.)
   또 **계열마다 자기 날짜에서 차분한다** — 전부 한 프레임에 피벗해서 `diff()` 하면
   일부 계열에만 있는 날짜가 구멍을 만들어 관측을 조용히 없앤다(§0 ②).
3. **최소 에피소드 규칙도 과거만 본다.** 새 라벨이 20영업일을 버텨야 전환인데,
   그걸 「뒤를 보고」 판정하면 그 자체가 미리보기다. 그래서 이 구현은
   **후보 라벨이 연속 20일 유지된 그 20번째 날에 전환**한다 — 즉 전환이
   20일 «늦게» 찍힌다. 늦는 것이 맞다.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
import yaml

import loaders as L

LANE = Path(__file__).resolve().parent
CFG_PATH = LANE / "regime_config.yaml"

REGIME_ORDER = ["STRESS", "EASING", "REFLATION", "GOLDILOCKS", "STAGFLATION", "SLOWDOWN"]


def load_cfg(path: Path | None = None) -> dict:
    return yaml.safe_load((path or CFG_PATH).read_text(encoding="utf-8"))


# ──────────────────────────────────────────────────────────── 축 만들기

def _asof_step(values: pd.Series, available_from: pd.Series,
               sessions: pd.DatetimeIndex, extra_bdays: int) -> pd.Series:
    """「알게 된 날」 기준 계단 계열.

    `available_from` 에 `extra_bdays` 만큼 **세션을 더 민 뒤**, 각 세션에서
    그 시점까지 쓸 수 있던 **마지막** 값을 집는다.
    """
    av = pd.DatetimeIndex(pd.to_datetime(available_from)).normalize()
    # 각 available_from 을 「그 날 이후의 첫 세션」으로 올리고, 거기서 extra_bdays 더 민다
    pos = sessions.searchsorted(av, side="left") + extra_bdays
    ok = pos < len(sessions)
    eff = pd.DatetimeIndex([sessions[p] for p in pos[ok]])
    vals = pd.Series(np.asarray(values)[ok], index=eff).sort_index()
    vals = vals[~vals.index.duplicated(keep="last")]
    return vals.reindex(sessions).ffill()      # 계단 — 다음 발표까지 그 값이 유지된다


def growth_axis(cfg: dict, sessions: pd.DatetimeIndex) -> tuple[pd.Series, pd.Series]:
    """수출 전년동월비(PIT). 반환 (yoy 계단, up 불린)."""
    lag = int(cfg["lookahead"]["monthly_vintage"]["edition_lag_months"])
    extra = int(cfg["lookahead"]["extra_business_day_lag"])
    pit = L.pit_yoy_from_vintage("EX", edition_lag_months=lag)
    yoy = _asof_step(pit["yoy"], pit["available_from"], sessions, extra)
    return yoy, (yoy > 0)


def inflation_axis(cfg: dict, sessions: pd.DatetimeIndex) -> tuple[pd.Series, pd.Series]:
    """CPI 전년동월비의 **방향**(3개월 변화의 부호), PIT.

    「3개월」은 **판(EDITION) 세 개 전**과 비교한다 — 그 시점에 알던 네 개의 숫자만
    쓰는 것이 PIT 다. 달력으로 3개월을 세면 아직 발표 안 된 판을 요구하게 된다.
    """
    lag = int(cfg["lookahead"]["monthly_vintage"]["edition_lag_months"])
    extra = int(cfg["lookahead"]["extra_business_day_lag"])
    k = int(cfg["axes"]["inflation"]["score"]["window_months"])
    pit = L.pit_yoy_from_vintage("CP", edition_lag_months=lag).copy()
    pit["accel"] = pit["yoy"] - pit["yoy"].shift(k)
    sub = pit.dropna(subset=["accel"])
    accel = _asof_step(sub["accel"], sub["available_from"], sessions, extra)
    return accel, (accel > 0)


def policy_axis(cfg: dict, sessions: pd.DatetimeIndex) -> tuple[pd.Series, pd.Series]:
    """BOK 사이클 상태. 결정일이 곧 공표일이라 **결정일부터** 바뀐다."""
    months = int(cfg["axes"]["policy"]["score"]["lookback_months"])
    mpc = L.load_mpc()
    mpc = mpc.loc[mpc["rate_change"].notna()].copy()
    moves = mpc.loc[mpc["rate_change"] != 0, ["date", "rate_change"]].reset_index(drop=True)
    state, rate = [], []
    rates = mpc.set_index("date")["rate"]
    for d in sessions:
        past = moves.loc[moves["date"] <= d]
        if past.empty:
            state.append("hold")
        else:
            last = past.iloc[-1]
            # 직전 12개월 안의 움직임만 사이클로 센다
            if (d - last["date"]).days > months * 30.4375:
                state.append("hold")
            else:
                state.append("hiking" if last["rate_change"] > 0 else "cutting")
        rr = rates.loc[rates.index <= d]
        rate.append(float(rr.iloc[-1]) if len(rr) else np.nan)
    return pd.Series(rate, index=sessions, name="base_rate"), \
        pd.Series(state, index=sessions, name="policy_state")


def fincond_axis(cfg: dict, sessions: pd.DatetimeIndex) -> tuple[pd.Series, pd.Series]:
    """신용스프레드(bp) 와 과거만 보는 롤링 중위수 대비 판정."""
    sc = cfg["axes"]["fincond"]["score"]
    w, mp = int(sc["window_days"]), int(sc["min_periods"])
    fc, _rep = L.load_fincond()
    sp = fc["credit_aa3y_bp"].reindex(sessions)
    med = sp.rolling(w, min_periods=mp).median()
    return sp, (sp > med)


def global_axis(cfg: dict, sessions: pd.DatetimeIndex) -> tuple[pd.DataFrame, pd.Series]:
    """미 10년 63영업일 변화(bp) + 원달러 63영업일 변화(%). 다수결, 동률은 UST.

    ⚠ UST 는 **자기 날짜에서** 차분한 뒤 한국 세션에 붙이고 **하루 민다**.
    """
    w = int(cfg["axes"]["global"]["score"]["window_days"])
    ust, _ = L.load_fred("DGS10", "ust10y")
    d_ust_bp = (ust["ust10y"].diff(w) * 100.0).dropna()          # 자기 날짜에서 차분
    # 미 날짜 D 의 값을 한국 세션 D+1 에 붙인다
    pos = sessions.searchsorted(pd.DatetimeIndex(d_ust_bp.index), side="right")
    ok = pos < len(sessions)
    eff = pd.DatetimeIndex([sessions[p] for p in pos[ok]])
    du = pd.Series(d_ust_bp.to_numpy()[ok], index=eff).sort_index()
    du = du[~du.index.duplicated(keep="last")].reindex(sessions).ffill()

    fc, _ = L.load_fincond()
    if "usdkrw" in fc.columns:
        fx = fc["usdkrw"].reindex(sessions)
        fx_src = "ecos_panel_daily.usdkrw"
    else:
        f2, _ = L.load_fred("DEXKOUS", "usdkrw")
        fx = f2["usdkrw"].reindex(sessions).ffill()
        fx_src = "fred.DEXKOUS"
    d_fx = (fx / fx.shift(w) - 1.0) * 100.0

    s_ust, s_fx = np.sign(du), np.sign(d_fx)
    votes = s_ust.fillna(0) + s_fx.fillna(0)
    up = votes > 0
    tie = votes == 0
    up = up | (tie & (s_ust > 0))                                 # 동률은 UST 를 따른다
    out = pd.DataFrame({"d_ust10y_bp": du, "d_usdkrw_pct": d_fx,
                        "sign_ust": s_ust, "sign_fx": s_fx}, index=sessions)
    out.attrs["fx_source"] = fx_src
    return out, up.astype(bool)


# ──────────────────────────────────────────────────────────── 라벨

def raw_label(growth_up: pd.Series, infl_up: pd.Series, policy: pd.Series,
              fincond_up: pd.Series, global_up: pd.Series) -> pd.Series:
    """설정의 우선순위를 그대로 코드로. 다른 판단은 없다."""
    n = len(growth_up)
    lab = np.full(n, "", dtype=object)
    g = growth_up.to_numpy(dtype=bool)
    i = infl_up.to_numpy(dtype=bool)
    p = policy.to_numpy(dtype=object)
    f = fincond_up.to_numpy(dtype=bool)
    gl = global_up.to_numpy(dtype=bool)
    for k in range(n):
        if f[k] and gl[k]:
            lab[k] = "STRESS"
        elif p[k] == "cutting" and not f[k]:
            lab[k] = "EASING"
        elif g[k] and i[k]:
            lab[k] = "REFLATION"
        elif g[k] and not i[k]:
            lab[k] = "GOLDILOCKS"
        elif (not g[k]) and i[k]:
            lab[k] = "STAGFLATION"
        else:
            lab[k] = "SLOWDOWN"
    return pd.Series(lab, index=growth_up.index, name="raw_label")


def apply_min_episode(raw: pd.Series, min_days: int) -> pd.Series:
    """이력현상(hysteresis) — **과거만** 본다.

    후보 라벨이 연속 `min_days` 유지된 **그 날** 전환한다. 그래서 전환은
    `min_days - 1` 영업일 늦게 찍힌다. 뒤를 보고 「이때 이미 바뀌었다」고
    당겨 쓰면 그것이 미리보기다.
    """
    v = raw.to_numpy(dtype=object)
    out = np.full(len(v), "", dtype=object)
    if len(v) == 0:
        return pd.Series(out, index=raw.index, name="label")
    cur = v[0]
    cand, run = cur, 0
    for k in range(len(v)):
        if v[k] == cur:
            cand, run = cur, 0
        elif v[k] == cand:
            run += 1
        else:
            cand, run = v[k], 1
        if cand != cur and run >= min_days:
            cur = cand
            cand, run = cur, 0
        out[k] = cur
    return pd.Series(out, index=raw.index, name="label")


def episodes(labels: pd.Series) -> pd.DataFrame:
    """에피소드 표 — 라벨이 바뀌는 자리에서 끊는다."""
    if labels.empty:
        return pd.DataFrame(columns=["label", "start", "end", "days"])
    chg = labels != labels.shift(1)
    gid = chg.cumsum()
    rows = []
    for _, g in labels.groupby(gid):
        rows.append({"label": g.iloc[0], "start": str(g.index[0].date()),
                     "end": str(g.index[-1].date()), "days": int(len(g))})
    return pd.DataFrame(rows)


# ──────────────────────────────────────────────────────────── HMM (진단 전용)

@dataclass
class HMM2:
    """2상태 가우스 HMM. **전진 필터만** 쓴다.

    왜 평활을 안 쓰나 — 평활 확률 P(s_t | x_1..x_T) 는 t 이후를 쓴다. 그걸로
    레짐을 라벨하면 「그때 이미 알았다」가 되어 전부 가짜가 된다. 필터 확률
    P(s_t | x_1..x_t) 만이 그 시점에 알 수 있는 수다.

    학습(EM)은 **확장창의 과거 자료**로만 하고 `refit_every` 마다 다시 한다.
    재적합 시점이 처음부터 고정된 격자(0, k, 2k, ...)라 **자료를 t 에서 잘라도
    t 이전의 재적합 일정이 바뀌지 않는다** — 그래서 `test_filtered_not_smoothed`
    가 통과할 수 있다.
    """
    mu: np.ndarray
    sd: np.ndarray
    A: np.ndarray
    pi: np.ndarray


def _em_2state(x: np.ndarray, n_iter: int = 60, seed: int = 20261103) -> HMM2:
    rng = np.random.default_rng(seed)
    x = np.asarray(x, dtype=float)
    x = x[np.isfinite(x)]
    if x.size < 20:
        raise ValueError("too few observations for EM")
    s = x.std(ddof=1) or 1.0
    mu = np.array([x.mean() - 0.5 * s, x.mean() + 0.5 * s])
    sd = np.array([s, s])
    A = np.array([[0.95, 0.05], [0.05, 0.95]])
    pi = np.array([0.5, 0.5])
    for _ in range(n_iter):
        B = _gauss(x, mu, sd)
        a, c = _forward(B, A, pi)
        b = _backward(B, A, c)
        g = a * b
        g /= np.maximum(g.sum(axis=1, keepdims=True), 1e-300)
        xi = np.zeros((2, 2))
        for t in range(len(x) - 1):
            num = (a[t][:, None] * A) * (B[t + 1] * b[t + 1])[None, :]
            tot = num.sum()
            if tot > 0:
                xi += num / tot
        A_new = xi / np.maximum(xi.sum(axis=1, keepdims=True), 1e-300)
        w = g / np.maximum(g.sum(axis=0, keepdims=True), 1e-300)
        mu_new = (w * x[:, None]).sum(axis=0)
        sd_new = np.sqrt(np.maximum((w * (x[:, None] - mu_new) ** 2).sum(axis=0), 1e-12))
        if (np.max(np.abs(mu_new - mu)) < 1e-10 and np.max(np.abs(sd_new - sd)) < 1e-10
                and np.max(np.abs(A_new - A)) < 1e-10):
            mu, sd, A = mu_new, sd_new, A_new
            break
        mu, sd, A = mu_new, sd_new, A_new
        pi = g[0] / max(g[0].sum(), 1e-300)
        if not np.all(np.isfinite(mu)):
            mu = np.array([x.mean() - 0.5 * s, x.mean() + 0.5 * s]) + rng.normal(0, 1e-6, 2)
    order = np.argsort(sd)                  # 상태 0 = 조용, 상태 1 = 시끄러움 (식별 고정)
    return HMM2(mu=mu[order], sd=sd[order], A=A[np.ix_(order, order)], pi=pi[order])


def _gauss(x: np.ndarray, mu: np.ndarray, sd: np.ndarray) -> np.ndarray:
    sd = np.maximum(sd, 1e-12)
    z = (x[:, None] - mu[None, :]) / sd[None, :]
    return np.exp(-0.5 * z ** 2) / (sd[None, :] * np.sqrt(2 * np.pi))


def _forward(B: np.ndarray, A: np.ndarray, pi: np.ndarray):
    T = B.shape[0]
    a = np.zeros((T, 2))
    c = np.zeros(T)
    v = pi * B[0]
    c[0] = max(v.sum(), 1e-300)
    a[0] = v / c[0]
    for t in range(1, T):
        v = (a[t - 1] @ A) * B[t]
        c[t] = max(v.sum(), 1e-300)
        a[t] = v / c[t]
    return a, c


def _backward(B: np.ndarray, A: np.ndarray, c: np.ndarray) -> np.ndarray:
    T = B.shape[0]
    b = np.ones((T, 2))
    for t in range(T - 2, -1, -1):
        b[t] = (A @ (B[t + 1] * b[t + 1])) / c[t + 1]
    return b


def hmm_filtered(x: pd.Series, cfg: dict) -> pd.Series:
    """상태 1(시끄러움)의 **필터** 확률. 확장창 재적합, 전진 필터만."""
    h = cfg["hmm"]
    k = int(h["refit_every_business_days"])
    min_train = int(h["min_train_days"])
    v = x.to_numpy(dtype=float)
    n = len(v)
    out = np.full(n, np.nan)
    model: HMM2 | None = None
    a_prev: np.ndarray | None = None
    for t in range(n):
        if t >= min_train and (t - min_train) % k == 0:
            try:
                model = _em_2state(v[:t + 1])      # 과거만
                a_prev = None                      # 모형이 바뀌면 필터를 처음부터 다시 돈다
            except ValueError:
                model = None
        if model is None or not np.isfinite(v[t]):
            continue
        if a_prev is None:
            seg = v[:t + 1]
            seg = np.where(np.isfinite(seg), seg, model.mu[0])
            B = _gauss(seg, model.mu, model.sd)
            a, _ = _forward(B, model.A, model.pi)
            a_prev = a[-1]
        else:
            B1 = _gauss(np.array([v[t]]), model.mu, model.sd)[0]
            nv = (a_prev @ model.A) * B1
            a_prev = nv / max(nv.sum(), 1e-300)
        out[t] = a_prev[1]
    return pd.Series(out, index=x.index, name="hmm_p_noisy")


# ──────────────────────────────────────────────────────────── 묶음

def build(cfg: dict | None = None, end: str | None = None) -> pd.DataFrame:
    """레짐 패널 하나. 열: 축 값 · 축 불린 · raw_label · label."""
    cfg = cfg or load_cfg()
    start = cfg["sample"]["start"]
    if end is None:
        fc, _ = L.load_fincond()
        end = str(pd.DatetimeIndex(fc.index).max().date())
    sess = L.sessions(start, end)

    g_val, g_up = growth_axis(cfg, sess)
    i_val, i_up = inflation_axis(cfg, sess)
    base, p_state = policy_axis(cfg, sess)
    f_val, f_up = fincond_axis(cfg, sess)
    gl_df, gl_up = global_axis(cfg, sess)

    df = pd.DataFrame(index=sess)
    df["exports_yoy"] = g_val
    df["cpi_accel"] = i_val
    df["base_rate"] = base
    df["policy_state"] = p_state
    df["credit_bp"] = f_val
    df["d_ust10y_bp"] = gl_df["d_ust10y_bp"]
    df["d_usdkrw_pct"] = gl_df["d_usdkrw_pct"]
    df["growth_up"] = g_up
    df["infl_up"] = i_up
    df["fincond_up"] = f_up
    df["global_up"] = gl_up

    need = ["growth_up", "infl_up", "fincond_up", "global_up"]
    ready = df[need].notna().all(axis=1) & df["credit_bp"].notna()
    df["raw_label"] = raw_label(df["growth_up"].fillna(False), df["infl_up"].fillna(False),
                                df["policy_state"], df["fincond_up"].fillna(False),
                                df["global_up"].fillna(False))
    df.loc[~ready, "raw_label"] = np.nan
    lab = apply_min_episode(df["raw_label"].ffill().fillna(""),
                            int(cfg["min_episode"]["business_days"]))
    df["label"] = lab.where(ready)
    df.attrs["fx_source"] = gl_df.attrs.get("fx_source", "")
    return df


def regime_masks(panel: pd.DataFrame) -> dict[str, pd.Series]:
    """레짐 이름 -> 불린 마스크. `mrtests` 와 `econ` 이 그대로 받는다."""
    return {r: (panel["label"] == r) for r in REGIME_ORDER}
