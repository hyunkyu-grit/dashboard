# -*- coding: utf-8 -*-
"""`dump_all.py::check()` 의 **무게 가름** — U2 [OWNER 2026-11-26].

왜 이 시험이 있나: 2026-11-24 16:10 ~ 11-26 08:45 에 예약 덤프 **여섯 번**이 통째로 죽었다.
까닭이 「디스크에 있는데 목록에 없는 덤프 하나」(`dump_orderbook.py`)이고 `check()` 가
**rc 2** 로 한 바퀴 전체를 세웠다. 예약작업 결과는 `conhost` 의 0 이라 아무도 몰랐다.

이 시험이 잡는 것 둘:
  ① 등록 안 된 파일 **하나만** 있으면 → **경고**이고 죽지 않는다(그 뒤 단계가 돈다).
  ② 배선이 끊긴 둘(`gone`·`dup`)은 → **그대로 rc 2**.
그리고 `OWN_TASK` 에 적힌 덤프는 ①에도 안 걸린다(경고가 0 이다).
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
DUMP_ALL = ROOT / "apps" / "web" / "scripts" / "dump_all.py"


def load(tmp_path: Path):
    """`dump_all.py` 를 **임시 폴더를 `HERE` 로** 들여온다 — 본 리포의 파일을 안 건드린다."""
    spec = importlib.util.spec_from_file_location("dump_all_under_test", DUMP_ALL)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules["dump_all_under_test"] = mod
    spec.loader.exec_module(mod)
    #   ★ `HERE` 를 갈아 끼운다 — `check()` 가 `HERE.glob('dump_*.py')` 로 디스크를 센다.
    mod.HERE = tmp_path
    return mod


def plant(tmp: Path, names: list[str]) -> None:
    for n in names:
        (tmp / f"dump_{n}.py").write_text("# plant\n", encoding="utf-8")


def test_모든_단계가_적혀_있으면_경고가_없다(tmp_path):
    mod = load(tmp_path)
    plant(tmp_path, [s.name for s in mod.STEPS] + sorted(mod.LIBS) + sorted(mod.OWN_TASK))
    assert mod.check() == []


def test_제_작업으로_도는_덤프는_경고가_아니다(tmp_path):
    """`OWN_TASK` 에 적힌 것은 `STEPS` 에 없어도 조용하다 — 그게 그 갈래의 뜻이다."""
    mod = load(tmp_path)
    assert mod.OWN_TASK, "OWN_TASK 가 비었다 — 이 시험이 아무것도 안 센다"
    plant(tmp_path, [s.name for s in mod.STEPS] + sorted(mod.LIBS) + sorted(mod.OWN_TASK))
    warn = mod.check()
    for name in mod.OWN_TASK:
        assert not any(name in w for w in warn), f"{name} 이 경고로 나왔다"


def test_등록_안_된_덤프는_경고이고_죽지_않는다(tmp_path, capsys):
    """★ 이것이 2026-11-24 의 사고다 — 하나 때문에 한 바퀴가 죽었다."""
    mod = load(tmp_path)
    plant(tmp_path, [s.name for s in mod.STEPS] + sorted(mod.LIBS) + sorted(mod.OWN_TASK)
          + ["아무도_안_적은_새_덤프"])
    warn = mod.check()                      # ← 죽지 않는다
    assert len(warn) == 1, warn
    assert "아무도_안_적은_새_덤프" in warn[0]
    #   사람이 읽는 줄에도 **경고 표시**로 선다(✗ 가 아니다).
    out = capsys.readouterr().out
    assert "⚠" in out and "✗" not in out


def test_목록에_있는데_디스크에_없으면_rc2(tmp_path):
    """배선이 끊긴 꼴 — 돌릴 스크립트가 없다. 그 바퀴는 뜻이 없으므로 죽는다."""
    mod = load(tmp_path)
    names = [s.name for s in mod.STEPS]
    plant(tmp_path, names[1:] + sorted(mod.LIBS) + sorted(mod.OWN_TASK))   # 하나를 뺀다
    with pytest.raises(SystemExit) as e:
        mod.check()
    assert e.value.code == 2


def test_두_번_적히면_rc2(tmp_path):
    """같은 산출물을 두 번 쓴다 — 어느 쪽이 남는지 아무도 모른다."""
    mod = load(tmp_path)
    plant(tmp_path, [s.name for s in mod.STEPS] + sorted(mod.LIBS) + sorted(mod.OWN_TASK))
    mod.STEPS = list(mod.STEPS) + [mod.STEPS[0]]
    with pytest.raises(SystemExit) as e:
        mod.check()
    assert e.value.code == 2
