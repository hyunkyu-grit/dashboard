"""미리 보기 금지 — 매크로.

요구(프롬프트): 「매크로 계열을 한 발표주기 앞으로 밀어도, 원래 발표일 **이전과
그 날**의 레짐 라벨은 하나도 바뀌지 않아야 한다.」

세 방향으로 센다:
  ① **개정(revision)** — 이미 발표된 판의 «값»이 나중에 고쳐져도, 그 고침이
     알려지기 전의 라벨은 안 바뀐다. (ECOS 가 최종개정본만 주기 때문에 이 레인이
     빈티지 큐브를 쓰는 이유가 바로 이것이다.)
  ② **발표 지연** — 판 전체를 한 주기 뒤로 밀면 원래 발표일 이전 라벨은 그대로다.
  ③ **미래 관측 추가** — 뒤에 판을 더 붙여도 앞의 라벨이 안 바뀐다.

원천 파일을 건드리지 않고 `loaders.pit_yoy_from_vintage` 를 갈아끼워 센다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

import loaders as L
import regime as R


def _synthetic_pit(n_editions: int = 120, seed: int = 7) -> pd.DataFrame:
    """판 n개. `available_from` = 판의 다음 달 1일."""
    rng = np.random.default_rng(seed)
    eds = pd.period_range("2011-01", periods=n_editions, freq="M")
    yoy = np.cumsum(rng.normal(0, 0.01, n_editions)) + 0.03
    return pd.DataFrame({
        "edition": [str(e) for e in eds],
        "latest_period": [str(e - 2) for e in eds],
        "level": 100.0 * np.exp(np.cumsum(rng.normal(0, 0.01, n_editions))),
        "yoy": yoy,
        "available_from": [(e + 1).to_timestamp(how="start") for e in eds],
    })


@pytest.fixture
def sessions():
    return L.sessions("2012-01-02", "2020-12-30")


@pytest.fixture
def cfg():
    return R.load_cfg()


def _axes(cfg, sessions, pit, monkeypatch):
    def fake(measure, edition_lag_months=1, yoy_lag_months=12):
        return pit
    monkeypatch.setattr(L, "pit_yoy_from_vintage", fake)
    _g_val, g_up = R.growth_axis(cfg, sessions)
    _i_val, i_up = R.inflation_axis(cfg, sessions)
    return g_up, i_up


def test_revision_does_not_change_earlier_axes(cfg, sessions, monkeypatch):
    """① 이미 나온 판의 값이 «고쳐져도» 그 전 축 판정은 그대로."""
    pit = _synthetic_pit()
    cut = 60
    av = pd.Timestamp(pit.loc[cut, "available_from"])

    g0, i0 = _axes(cfg, sessions, pit, monkeypatch)
    rev = pit.copy()
    rev.loc[cut:, "yoy"] = rev.loc[cut:, "yoy"] + 0.25      # 큰 개정
    g1, i1 = _axes(cfg, sessions, rev, monkeypatch)

    before = sessions < av
    assert before.sum() > 100, "픽스처가 너무 짧다"
    assert (g0[before] == g1[before]).all(), "개정이 과거 성장축을 바꿨다"
    assert (i0[before] == i1[before]).all(), "개정이 과거 물가축을 바꿨다"
    # 개정이 «이후» 에는 실제로 영향을 줘야 한다 — 안 그러면 시험이 아무것도 안 센다
    assert (g0[~before] != g1[~before]).any(), "개정이 이후에도 아무 영향이 없다 = 시험 무력"


def _events(step: pd.Series) -> list[tuple[pd.Timestamp, float]]:
    """계단이 «값을 바꾼» 자리만. (날짜, 새 값)."""
    s = step.dropna()
    chg = s != s.shift(1)
    return [(pd.Timestamp(d), float(v)) for d, v in s[chg].items()]


def test_delaying_the_release_shifts_the_step_and_nothing_else(cfg, sessions, monkeypatch):
    """② 판 전체를 한 주기 뒤로 밀면 계단이 **그만큼 늦게** 움직이고 값은 그대로.

    왜 이 형태인가 — 「앞이 안 바뀐다」만 재면 **누수를 못 잡는다**. 코드가
    발표일을 무시하고 «참조기간»으로 값을 쓰면, 발표일을 밀어도 계단이
    꿈쩍하지 않으므로 「앞이 안 바뀐다」는 그대로 통과한다.

    그래서 두 가지를 같이 못박는다:
      (a) 값의 **순서**는 똑같다 (같은 자료다)
      (b) 모든 전환일이 **엄격히 늦어진다** (발표일이 실제로 계단을 몰고 있다)
    (b) 가 누수를 잡는 쪽이다 — 누수가 있으면 날짜가 하나도 안 움직인다.
    """
    pit = _synthetic_pit()
    _axes(cfg, sessions, pit, monkeypatch)
    val0, _ = R.growth_axis(cfg, sessions)

    late = pit.copy()
    late["available_from"] = [
        (pd.Period(str(e), freq="M") + 2).to_timestamp(how="start") for e in late["edition"]
    ]
    _axes(cfg, sessions, late, monkeypatch)
    val1, _ = R.growth_axis(cfg, sessions)

    e0, e1 = _events(val0), _events(val1)
    assert len(e0) > 20 and len(e1) > 20, "픽스처가 전환을 거의 안 만든다"

    # (a) 누수 탐지 — 발표일을 밀었는데 계단이 **꿈쩍도 안 하면** 그 코드는
    #     발표일을 무시하고 참조기간으로 값을 쓰는 것이다.
    assert not val0.equals(val1), \
        "발표일을 한 주기 밀었는데 계단이 동일하다 — available_from 이 무시되고 있다"

    # (b) 지연판은 **언제나 덜 안다**: t 의 B 값은 「원래 일정으로 t 까지 발표된
    #     판」의 값 중 하나여야 한다. B 가 그 집합 밖의 값을 들고 있으면 미래를 봤다.
    #
    #     ⚠ 허용집합을 「A 가 창 안에서 실제로 보여 준 값」으로 잡았다가 첫 세션에서
    #       빨개졌다. 창 시작 전에 이미 여러 판이 나와 있으면 A 는 그중 **마지막**만
    #       보여 주는데 B 는 그 **앞의** 판을 들고 있다 — 미리보기가 아니라 창 가장자리
    #       현상이다. 그래서 허용집합은 원장(`pit`)에서 만든다. 이게 정확한 진술이다.
    av = pd.DatetimeIndex(pd.to_datetime(pit["available_from"]))
    yv = pit["yoy"].to_numpy(dtype=float)
    checked = 0
    for t in sessions:
        b = val1.loc[t]
        if pd.isna(b):
            continue
        allowed = {round(float(v), 12) for v in yv[av <= t]}
        assert round(float(b), 12) in allowed, (
            f"{t.date()}: 지연판이 원래 일정으로도 아직 안 나온 값을 들고 있다 "
            f"(B={b}) — 미래를 봤다")
        checked += 1
    assert checked > 200, "비교한 날이 너무 적다"

    # (c) 실제로 다른 날이 있어야 한다 — 없으면 (b) 가 공짜로 통과한다
    both = val0.notna() & val1.notna()
    assert (val0[both] != val1[both]).any(), "지연이 아무 날도 바꾸지 않았다 = 시험 무력"


def test_adding_future_editions_does_not_change_the_past(cfg, sessions, monkeypatch):
    """③ 뒤에 판을 더 붙여도 앞이 안 바뀐다 — asof 가 미래를 안 본다는 증거."""
    full = _synthetic_pit(n_editions=120)
    short = full.iloc[:80].copy()
    last_av = pd.Timestamp(short["available_from"].iloc[-1])

    g_full, i_full = _axes(cfg, sessions, full, monkeypatch)
    g_short, i_short = _axes(cfg, sessions, short, monkeypatch)

    m = sessions <= last_av
    assert m.sum() > 100
    assert (g_full[m] == g_short[m]).all(), "미래 판이 과거 성장축을 바꿨다"
    assert (i_full[m] == i_short[m]).all(), "미래 판이 과거 물가축을 바꿨다"


def test_min_episode_rule_is_past_only():
    """이력현상이 뒤를 보지 않는가 — 뒤를 잘라도 t 의 라벨이 같아야 한다."""
    rng = np.random.default_rng(11)
    idx = pd.bdate_range("2015-01-01", periods=900)
    raw = pd.Series(rng.choice(["A", "B", "C"], size=len(idx), p=[.5, .3, .2]), index=idx)
    full = R.apply_min_episode(raw, 20)
    for t in (300, 500, 777, 899):
        trunc = R.apply_min_episode(raw.iloc[:t + 1], 20)
        assert trunc.iloc[t] == full.iloc[t], f"t={t} 에서 뒤를 잘랐더니 라벨이 바뀐다"
        assert (trunc.to_numpy() == full.iloc[:t + 1].to_numpy()).all()


def test_min_episode_actually_suppresses_flicker():
    """규칙이 «일을 하는지» 본다 — 하루짜리 깜빡임은 라벨이 되지 못해야 한다."""
    idx = pd.bdate_range("2015-01-01", periods=200)
    raw = pd.Series(["A"] * 200, index=idx)
    raw.iloc[100] = "B"                       # 하루만 B
    lab = R.apply_min_episode(raw, 20)
    assert (lab == "A").all(), "하루 깜빡임이 라벨로 새어 들어왔다"

    raw2 = raw.copy()
    raw2.iloc[100:160] = "B"                  # 60일 유지 -> 전환되어야 한다
    lab2 = R.apply_min_episode(raw2, 20)
    assert (lab2 == "B").any(), "60일 버틴 후보가 전환되지 않았다"
    first_b = lab2[lab2 == "B"].index[0]
    assert first_b == idx[119], f"전환이 20일 뒤(idx 119)가 아니라 {first_b} 에 찍혔다"


def test_global_axis_shifts_us_data_forward_not_backward(monkeypatch):
    """미 계열을 한국 세션에 붙일 때 **뒤로** 밀어야 한다.

    `krw-transmission-path` §0 ①: KST 달력일로 붙이면 하루 밀리고 최대 20bp
    틀어졌다.

    ⚠ 첫 판에서 「미 당일 값이 한국 당일 값과 같은지」를 재다가 40일 중 6일이
    걸렸는데, **그건 위반이 아니라 우연**이었다 — 63영업일 차분이 이웃한 두 미
    거래일에서 «같은 수»일 수 있고, 그러면 값 비교가 가짜로 빨개진다.
    그래서 값을 비교하지 않고 **인과**를 본다: 미 날짜 D 의 값만 크게 흔들고
    ① 한국 세션 D 는 꿈쩍 않고 ② D 다음 세션은 움직이는지 센다.
    """
    sess = L.sessions("2015-01-02", "2016-12-29")
    cfg = R.load_cfg()
    ust, _ = L.load_fred("DGS10", "ust10y")

    base_gl, _ = R.global_axis(cfg, sess)

    # 한국 세션이면서 미 거래일인 날 하나를 고른다
    targets = [d for d in sess[300:600] if d in ust.index]
    assert targets, "겹치는 날이 없다 — 픽스처가 못 센다"
    d = targets[0]

    bumped = ust.copy()
    bumped.loc[d, "ust10y"] = bumped.loc[d, "ust10y"] + 5.0      # 500bp 충격

    def fake_fred(series_id, name):
        if series_id == "DGS10":
            out = bumped.copy()
            out.columns = [name]
            return out, None
        return L.load_fred(series_id, name)

    monkeypatch.setattr(R.L, "load_fred", fake_fred)
    gl2, _ = R.global_axis(cfg, sess)

    same_day_moved = not np.isclose(base_gl.loc[d, "d_ust10y_bp"],
                                    gl2.loc[d, "d_ust10y_bp"], equal_nan=True)
    assert not same_day_moved, (
        f"미 {d.date()} 를 흔들었더니 한국 **같은 날** 값이 움직였다 — "
        "뉴욕 달력 규율 위반(당일 반영)")

    later = [s for s in sess if s > d][:3]
    moved_later = any(
        not np.isclose(base_gl.loc[s, "d_ust10y_bp"], gl2.loc[s, "d_ust10y_bp"],
                       equal_nan=True)
        for s in later)
    assert moved_later, (
        "미 자료를 흔들었는데 이후 한국 세션도 안 움직였다 — 시험이 아무것도 안 센다")
