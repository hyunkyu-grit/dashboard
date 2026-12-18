"""DV01 중립 — 등록된 **모든** 구조의 순 DV01 이 0 에서 1% 안이어야 한다.

이 레인이 쓰는 불변식 한 줄(`spreads.py` 머리에 유도해 둠):

    순 DV01 = 0  ⟺  수익률 가중의 합 = 0

왜 이게 느슨하지 않은가 — 플라이를 「PCA 중립」으로만 짜면 합이 정확히 0 이
아니고(PC1 이 (1,1,1) 이 아니라 장기물에 더 실린다) 그 잔차가 **작은 아웃라이트**다.
그 아웃라이트가 수준 추세를 끌고 들어와 평균회귀 검정을 오염시킨다. 그래서 이
레인은 날개 비율만 PCA 에서 받고 합은 0 으로 못박았다 — 그 결정을 여기서 센다.

⚠ 이 시험은 `S2_structures.csv` 가 아니라 **코드가 만든 구조 객체**를 센다.
   CSV 를 읽으면 「CSV 가 낡았는가」를 같이 재게 되어 무엇이 틀렸는지 흐려진다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

import lanes as LN

TOL = 0.01          # 1%


@pytest.fixture(scope="module")
def specs():
    panel = LN.build_panel()[0]
    return LN.all_lanes(panel)


def test_there_are_structures_in_every_lane(specs):
    by_lane = {}
    for s in specs:
        by_lane.setdefault(s.lane, []).append(s.name)
    for lane in ("L1", "L2", "L3", "L4", "L5", "L6", "L7"):
        assert lane in by_lane, f"{lane} 에 등록된 구조가 없다"
    assert len(specs) >= 15, f"구조가 {len(specs)}개뿐 — 등록이 빠졌다"


def test_every_structure_is_dv01_neutral(specs):
    bad = []
    for s in specs:
        resid = s.dv01_residual_frac()
        if not (np.isfinite(resid) and resid <= TOL):
            bad.append((s.name, s.net_dv01(), resid))
    assert not bad, "순 DV01 이 0 에서 1% 밖인 구조: " + "; ".join(
        f"{n} net={w:+.6f} resid={r:.4%}" for n, w, r in bad)


def test_declaration_matches_measurement(specs):
    """선언(`dv01_neutral_declared`)과 측정이 어긋나면 빨개진다."""
    for s in specs:
        measured = bool(np.isfinite(s.dv01_residual_frac())
                        and s.dv01_residual_frac() <= TOL)
        assert s.dv01_neutral_declared == measured, (
            f"{s.name}: 선언 {s.dv01_neutral_declared} 대 측정 {measured}")


def test_legs_are_only_the_three_tradable_kinds_or_flagged(specs):
    """[OWNER] 「거래 가능한 자산은 원화 채권과 스왑, 선물」.

    현물 숏이 필요한 구조는 `one_sided` 거나 `eval_only` 여야 한다 —
    `tradable` 로 적혀 있으면서 현물 다리를 들고 있으면 빨개진다.
    """
    for s in specs:
        kinds = {l.kind for l in s.legs}
        assert kinds <= {"futures", "irs", "crs", "cash_govt", "cash_credit"}, \
            f"{s.name}: 모르는 다리 종류 {kinds}"
        has_cash = bool(kinds & {"cash_govt", "cash_credit"})
        if s.exec_mode == "tradable":
            assert not has_cash, (
                f"{s.name} 가 tradable 로 적혀 있는데 현물 다리가 있다 {kinds} — "
                "현물은 매수 전용이라 양방향이 안 된다")
        if has_cash:
            assert s.exec_mode in ("one_sided", "eval_only"), \
                f"{s.name}: 현물 다리가 있는데 exec_mode={s.exec_mode}"
        if s.exec_mode == "one_sided":
            assert s.allowed_pos in (-1, 1), f"{s.name}: one_sided 인데 allowed_pos=0"
            assert s.constraint, f"{s.name}: one_sided 인데 제약 설명이 비어 있다"
        if s.exec_mode == "eval_only":
            assert s.constraint, f"{s.name}: eval_only 인데 까닭이 비어 있다"


def test_legs_and_pnl_weights_name_the_same_instruments(specs):
    """★★ 손익 가중과 다리가 **같은 악기**를 가리키는가, 그리고 `w = -a_pnl` 인가.

    왜 이 시험이 생겼나 — `test_every_structure_is_dv01_neutral` 은 수익률 가중
    집합 `a` 의 «합»을 보고, 다리 집합 `w` 의 «합»을 따로 본다. 둘이 **서로 다른
    악기를 가리켜도 둘 다 통과한다.** 초판의 L4·L5 가 정확히 그랬다:

        L4 신호/손익 = (국고 − CD91)   다리 = (국고 숏, 3년선물 롱)
        ⇒ CD91 은 다리가 없고 선물은 스프레드 항이 없다.
          실측 상관 수준 **−0.611**(부호 반대) · 일간변화 −0.192,
          sd 5.264bp(쓴 것) 대 1.963bp(실제 드는 것).
          제대로 마크하면 L4 3Y 가 +7.04 → **−2.33bp** 다.

    ⇒ **「무엇을 보는가(signal)」와 「무엇을 드는가(pnl)」를 나누고, 뒤쪽만 다리와
      대조한다.** 신호는 CD91 을 봐도 되지만 손익은 들 수 있는 것으로만 센다.
    """
    bad = []
    for s in specs:
        if not s.a_pnl:            # 시변 가중(PCA) — 고정 집합이 없다
            continue
        leg_names = {l.name for l in s.legs}
        # 손익 가중의 열 이름을 다리 이름으로 옮긴다: `fut3y_y` -> `fut3y`
        want = {k[:-2] if k.startswith("fut") and k.endswith("_y") else k
                for k in s.a_pnl}
        if leg_names != want:
            bad.append(f"{s.name}: legs {sorted(leg_names)} vs a_pnl {sorted(want)}")
            continue
        for l in s.legs:
            key = next(k for k in s.a_pnl
                       if (k[:-2] if k.startswith("fut") and k.endswith("_y") else k) == l.name)
            if abs(l.w - (-s.a_pnl[key])) > 1e-12:
                bad.append(f"{s.name}/{l.name}: w={l.w:+.4f} but -a_pnl={-s.a_pnl[key]:+.4f}")
    assert not bad, "손익 가중과 다리가 어긋난다:\n  " + "\n  ".join(bad)


def test_pnl_series_is_present_whenever_it_differs_from_the_signal(specs):
    """손익 가중이 신호와 다르면 **손익 계열이 실제로 만들어져** 있어야 한다.

    선언만 바꾸고 계열을 안 만들면 `run_rule` 이 다시 신호 계열로 셈한다 —
    조용히 옛 결함으로 돌아간다.
    """
    for s in specs:
        if s.a_pnl and s.a_signal and s.a_pnl != s.a_signal:
            assert s.spread_pnl is not None, f"{s.name}: a_pnl 이 다른데 spread_pnl 이 없다"
            assert int(s.spread_pnl.notna().sum()) > 100, f"{s.name}: spread_pnl 이 비었다"


def test_one_sided_direction_keeps_cash_long(specs):
    """★ 데스크 제약을 **불변식 한 줄**로 — 현물은 매수 전용이다.

    `w` 는 `pos=+1` 포트폴리오의 DV01 가중이므로, 실제로 드는 포지션의 가중은
    `allowed_pos × w` 다. 현물 다리는 그 값이 **양수**(롱 듀레이션)여야 한다.

    이 시험이 왜 필요한가 — 초고에서 L2 의 `allowed_pos` 를 다른 레인에서 베껴
    `-1` 로 적었다. L2 는 다리 부호가 반대(현물이 `w=+1` 쪽)라서 그 설정은
    **「현물을 숏 치는」 방향만 거래하는 것**이었고, 그 방향으로 잰 결과에
    GO 를 줄 뻔했다. 제약을 산문으로만 적어 두면 이런 부호는 안 잡힌다.
    """
    bad = []
    for s in specs:
        if s.exec_mode != "one_sided":
            continue
        for l in s.legs:
            if l.kind in ("cash_govt", "cash_credit"):
                eff = s.allowed_pos * l.w
                if eff <= 0:
                    bad.append(f"{s.name}/{l.name}: allowed_pos={s.allowed_pos:+d} "
                               f"× w={l.w:+.2f} = {eff:+.2f} (현물이 숏이다)")
    assert not bad, "현물 매수 전용 제약 위반:\n  " + "\n  ".join(bad)


def test_tradable_structures_have_no_cash_leg_at_all(specs):
    """`tradable` = 양방향이므로 현물 다리가 있으면 안 된다(이미 위에서 보지만,
    이 불변식은 `exec_mode` 를 나중에 손댈 때 가장 먼저 깨질 자리다)."""
    for s in specs:
        if s.exec_mode == "tradable":
            kinds = {l.kind for l in s.legs}
            assert not (kinds & {"cash_govt", "cash_credit"}), f"{s.name}: {kinds}"


def test_every_structure_cites_its_definition_and_source(specs):
    for s in specs:
        assert s.definition, f"{s.name}: 정의가 비어 있다"
        assert s.reused_from, f"{s.name}: 어느 선례를 재사용했는지 비어 있다"


def test_one_sided_rule_actually_blocks_the_other_direction():
    """`allowed_pos` 가 «일을 하는지» 본다 — 한쪽을 막으면 거래 수가 줄어야 한다."""
    import econ
    import yaml
    from pathlib import Path
    cfg = yaml.safe_load(
        (Path(__file__).resolve().parents[1] / "cost_config.yaml").read_text(encoding="utf-8"))
    rng = np.random.default_rng(3)
    idx = pd.bdate_range("2015-01-01", periods=1500)
    s = pd.Series(30 * np.sin(np.arange(len(idx)) / 70.0)
                  + np.cumsum(rng.normal(0, 0.4, len(idx))), index=idx)
    legs = [econ.Leg("f3", "futures", w=-1.0, mod_dur=2.77),
            econ.Leg("f10", "futures", w=+1.0, mod_dur=7.92)]
    rule = dict(z_window=60, z_entry=2.0, exec_lag_days=1, exit_half_life_mult=3.0)
    both = econ.run_rule(s, legs, cfg, rule, 12.0, "both")
    short_only = econ.run_rule(s, legs, cfg, rule, 12.0, "one", allowed_pos=-1)
    long_only = econ.run_rule(s, legs, cfg, rule, 12.0, "one", allowed_pos=+1)
    assert both.n_trades > 4
    assert short_only.n_trades < both.n_trades
    assert all(t.pos == -1 for t in short_only.trades)
    assert all(t.pos == +1 for t in long_only.trades)
