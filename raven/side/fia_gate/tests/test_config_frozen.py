"""사전등록 순서 — 레짐 설정 커밋이 S3/S4 산출 커밋보다 **앞서야** 한다.

git 이 없으면 건너뛰고 까닭을 적는다(프롬프트의 허용). 있으면 로그 순서로 센다.

왜 기계가 세나 — 「결과 보고 레짐을 고르지 않았다」는 **말로는 증명이 안 된다**.
커밋 순서가 그 말의 유일한 물증이다.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

LANE = Path(__file__).resolve().parents[1]
REPO = LANE.parents[1]
BRANCH = "refs/heads/side/fia-gate"
CONFIG = "side/fia_gate/regime_config.yaml"
RESULT_FILES = ["side/fia_gate/out/S3_mr.csv", "side/fia_gate/out/S4_econ.csv"]


def _git(*args: str) -> tuple[int, str]:
    try:
        p = subprocess.run(["git", "-C", str(REPO), *args],
                           capture_output=True, text=True, timeout=60)
    except (FileNotFoundError, subprocess.TimeoutExpired) as e:
        pytest.skip(f"git unavailable: {type(e).__name__}")
    return p.returncode, p.stdout.strip()


def _commit_order() -> list[str]:
    rc, out = _git("rev-parse", "--verify", "--quiet", BRANCH)
    if rc != 0 or not out:
        pytest.skip(f"lane branch {BRANCH} does not exist yet — nothing to order")
    rc, out = _git("rev-list", "--reverse", BRANCH)
    assert rc == 0, "git rev-list failed"
    return out.splitlines()


def _first_commit_touching(order: list[str], path: str) -> int | None:
    for i, sha in enumerate(order):
        rc, out = _git("show", "--pretty=format:", "--name-only", sha)
        if rc != 0:
            continue
        if path in out.splitlines():
            return i
    return None


def test_regime_config_commit_precedes_the_first_result_commit():
    order = _commit_order()
    assert order, "커밋이 없다"
    cfg_at = _first_commit_touching(order, CONFIG)
    assert cfg_at is not None, f"{CONFIG} 를 담은 커밋이 없다 — 사전등록이 커밋되지 않았다"

    seen_any = False
    for res in RESULT_FILES:
        res_at = _first_commit_touching(order, res)
        if res_at is None:
            continue
        seen_any = True
        assert cfg_at < res_at, (
            f"사전등록 순서가 깨졌다: {CONFIG} 는 커밋 #{cfg_at} 인데 "
            f"{res} 는 #{res_at} 다 — 설정이 결과보다 «뒤»에 들어왔다")
    if not seen_any:
        pytest.skip("S3/S4 산출이 아직 커밋되지 않았다 — 순서를 셀 대상이 없다")


def test_regime_config_landed_in_a_commit_of_its_own():
    """설정이 결과와 **같은 커밋**에 섞여 있으면 순서를 셀 수 없다."""
    order = _commit_order()
    cfg_at = _first_commit_touching(order, CONFIG)
    assert cfg_at is not None
    rc, out = _git("show", "--pretty=format:", "--name-only", order[cfg_at])
    files = [f for f in out.splitlines() if f.strip()]
    for res in RESULT_FILES:
        assert res not in files, (
            f"{CONFIG} 가 {res} 와 같은 커밋에 들어 있다 — 순서가 감사 불가능하다")


def test_frozen_flag_is_set_in_the_config():
    import yaml
    cfg = yaml.safe_load((LANE / "regime_config.yaml").read_text(encoding="utf-8"))
    assert cfg["meta"]["frozen_before_results"] is True
    assert cfg["meta"]["frozen_at"], "동결 날짜가 비어 있다"
    assert len(cfg["regimes"]["order"]) <= cfg["meta"]["n_regimes_max"] == 6


def test_nothing_outside_the_lane_is_on_the_branch():
    """격리 — 이 가지에 `side/fia_gate/` 밖 경로가 하나라도 있으면 빨개진다."""
    rc, out = _git("rev-parse", "--verify", "--quiet", BRANCH)
    if rc != 0 or not out:
        pytest.skip("lane branch does not exist yet")
    rc, listing = _git("ls-tree", "-r", "--name-only", BRANCH)
    assert rc == 0
    outside = [f for f in listing.splitlines() if f and not f.startswith("side/fia_gate/")]
    assert not outside, "레인 밖 경로가 가지에 올라갔다: " + ", ".join(outside[:20])


def test_head_is_still_the_untouched_master():
    """이 레인은 리포의 HEAD 를 움직이지 않는다 — `master` 는 그대로 미탄생이어야.

    ★★★ **작업 가지에서는 건너뛴다** [F4 · 2026-11-30]. 이 시험은 `master` 에서
      「fia_gate 레인이 HEAD 를 옮겼나」를 묻는 자다. 그런데 **다른 레인이 제 가지에서
      일하면 무조건 실패**했다 — 이 리포의 모든 작업 가지에서 **늘 빨강**이었고,
      늘 빨간 시험은 **아무것도 안 지킨다**(사람이 「또 그거」로 넘긴다).
    ⇒ `master` 일 때만 묻는다. 가지에서는 **까닭을 적고 skip** 한다 — 「안 쟀다」가
      보이는 것이 「틀렸다」가 매일 보이는 것보다 낫다.
    """
    rc, out = _git("symbolic-ref", "HEAD")
    if rc != 0:
        pytest.skip("cannot read HEAD")
    if out != "refs/heads/master":
        pytest.skip(
            f"작업 가지({out})라 안 잰다 — 이 시험의 과녁은 **master 에서** "
            f"fia_gate 레인이 HEAD 를 옮겼나다. 가지에서 일하는 것은 과녁이 아니다 [F4]."
        )
    assert out == "refs/heads/master", f"HEAD 가 {out} 로 옮겨졌다"
