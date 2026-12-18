# -*- coding: utf-8 -*-
"""`dump_all.py` 의 **하루 한 바퀴 깃발** — 반복 방아쇠를 멱등하게 만드는 자. [5.3 S1]

왜 이 시험이 있나: 덤프 작업 셋에 **반복 방아쇠**를 달았다(`End` 로 끊긴 바퀴가 제 발로
돌아오게 — Raven 서버 셋과 같은 양). 그런데 덤프는 서버가 아니라 **하루 한 번** 도는
바퀴라, 멱등이 깨지면 10분마다 일곱 분짜리 바퀴가 상류를 다시 두드린다.
⇒ 멱등을 **글자로 적지 않고 못으로 박는다.** 이 자가 보는 것 셋:
  ① 작업 이름이 아침·SQL·저녁으로 **갈린다**(한 깃발에 셋이 앉으면 하루에 한 바퀴만 돈다)
  ② 깃발의 열쇠는 **작업 × 날짜**다(어제 깃발이 오늘을 막으면 자료가 영영 안 온다)
  ③ **조각 실행은 하루를 가져가지 않는다**(`--only`/`--skip` 이 깃발을 꽂으면 그날의
     진짜 바퀴가 안 돈다 — 조용히 낡은 자료가 「오늘」로 선다)
"""

from __future__ import annotations

import argparse
import datetime as dt
import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DUMP_ALL = ROOT / "apps" / "web" / "scripts" / "dump_all.py"


def load(tmp_path: Path):
    """`dump_all.py` 를 들여오고 `LOGS` 를 임시 폴더로 갈아 끼운다 — 본 리포를 안 건드린다."""
    spec = importlib.util.spec_from_file_location("dump_all_day_flag", DUMP_ALL)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules["dump_all_day_flag"] = mod
    spec.loader.exec_module(mod)
    mod.LOGS = tmp_path
    return mod


def ns(**kw) -> argparse.Namespace:
    """예약작업이 실제로 주는 인자 꼴. 기본은 저녁 바퀴(`--write` 하나)다."""
    base = {"write": True, "morning": False, "kind": None, "only": None, "skip": None,
            "probe": False, "force": False}
    base.update(kw)
    return argparse.Namespace(**base)


def test_작업_이름이_셋으로_갈린다(tmp_path):
    mod = load(tmp_path)
    assert mod.task_name(ns(morning=True)) == "Argus-dump-morning"
    assert mod.task_name(ns(kind="sql")) == "Argus-dump-sql"
    assert mod.task_name(ns()) == "Argus-dump-evening"
    #   ★ 셋이 **서로 다른** 깃발을 본다 — 같은 날 아침이 돌아도 저녁은 돌아야 한다.
    day = dt.date(2026, 11, 30)
    flags = {mod.done_flag(mod.task_name(a), day)
             for a in (ns(morning=True), ns(kind="sql"), ns())}
    assert len(flags) == 3, flags


def test_깃발의_열쇠에_날짜가_든다(tmp_path):
    """어제 깃발이 오늘을 막으면 자료가 **영영** 안 온다 — 가장 비싼 실패다."""
    mod = load(tmp_path)
    a, b = (mod.done_flag("Argus-dump-morning", dt.date(2026, 11, 27)),
            mod.done_flag("Argus-dump-morning", dt.date(2026, 11, 30)))
    assert a != b
    assert "2026-11-30" in b.name


def test_조각_실행은_하루를_가져가지_않는다(tmp_path):
    """`--only`/`--skip` 과 계획·배관 호출은 깃발을 **안 본다**(꽂지도 않는다)."""
    mod = load(tmp_path)
    assert mod.claims_the_day(ns()) is True
    assert mod.claims_the_day(ns(morning=True)) is True
    assert mod.claims_the_day(ns(only="scan_ta")) is False
    assert mod.claims_the_day(ns(skip="scan_ta")) is False
    #   `--write` 가 없으면 아무것도 안 쓴 호출이다.
    assert mod.claims_the_day(ns(write=False)) is False
    assert mod.claims_the_day(ns(write=False, probe=True)) is False


def test_깃발이_있으면_바퀴가_0_으로_끝난다(tmp_path, capsys):
    """★ 멱등의 본문 — 반복 방아쇠가 두 번째로 깨워도 **상류를 안 두드린다**.

    `check()` 보다 **먼저** 보는지도 같이 센다: 디스크에 덤프 파일이 하나도 없는
    임시 폴더에서 `check()` 가 돌면 `SystemExit(2)` 가 난다 ⇒ 0 이 돌아왔다는 것은
    깃발이 그 앞에서 돌려보냈다는 뜻이다.
    """
    mod = load(tmp_path)
    mod.HERE = tmp_path                      # check() 가 보면 바로 죽는 자리
    flag = mod.done_flag("Argus-dump-evening", dt.date.today())
    flag.parent.mkdir(parents=True, exist_ok=True)
    flag.write_text("08:45:00~08:52:31 · 성공 30 · 실패 0\n", encoding="utf-8")

    assert mod.main(["--write"]) == 0
    assert "이미 돌았다" in capsys.readouterr().out
    #   건너뜀도 **흔적을 남긴다** — 「돌았다」와 「안 돌았다」를 가르는 그 파일이다.
    assert "건너뜀" in (tmp_path / "dump_all.launch.log").read_text(encoding="utf-8")


def test_force_는_깃발을_무시한다(tmp_path):
    """손으로 다시 돌리는 길 — 없으면 깃발이 그날의 손 실행을 막는다."""
    mod = load(tmp_path)
    mod.HERE = tmp_path
    flag = mod.done_flag("Argus-dump-evening", dt.date.today())
    flag.parent.mkdir(parents=True, exist_ok=True)
    flag.write_text("돌았다\n", encoding="utf-8")
    #   깃발을 무시하므로 `check()` 까지 간다 ⇒ 빈 폴더에서는 rc 2 로 죽는다.
    #   (「0 이 아니다」가 이 시험이 묻는 것 전부다 — 바퀴를 실제로 돌리지 않는다)
    try:
        rc = mod.main(["--write", "--force"])
    except SystemExit as e:
        rc = e.code
    assert rc != 0
