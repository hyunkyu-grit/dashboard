# -*- coding: utf-8 -*-
"""심은 결함에 **빨개지나** — 자동으로 심고, 세고, 되돌린다. [OWNER 2026-12-03]

    .venv/Scripts/python.exe tests/prove_zero_guard_plants.py

이 리포의 규칙이 「새 검사는 심은 결함에 빨개지는지 먼저 본다 · 초록은 아무것도
증명하지 않는다」다. 2026-12-02 에 손으로 한 번 쟀는데 **③·④가 각각 시험 하나**에만
걸렸다 — 한 줄만 지우면 아무도 안 보는 자리다. 까닭은 덮개가 아니라 **같은 이름 짝이
네 곳에 손으로 적혀 있던 것**이었고(`huginn/refusal.py` 머리에 실측), 그것을 한 곳으로
모은 뒤 **다시 재는 자**가 이 파일이다.

⚠ 이 자는 **소스를 고쳐 가며** 돈다. 끝에서 `git checkout -- <파일>` 로 되돌리고,
  되돌린 뒤 **작업본이 깨끗한지**까지 확인한다. 도중에 죽어도 마지막에 복구를 돈다.
⚠ pytest 안에 두지 않았다 — 시험이 제 소스를 고치면 다른 시험과 섞인다.
"""
from __future__ import annotations

import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
SERVER = HERE.parent
WT = SERVER.parent
PKG = SERVER / "huginn"
SUITE = "tests/test_credit_zero_guard.py"
TOUCHED = ("huginn-server/huginn/tools.py", "huginn-server/huginn/validate.py",
           "huginn-server/huginn/refusal.py", "apps/web/lib/sources.json")


def _run_suite() -> tuple[int, int]:
    """(빨강, 초록). 못 읽으면 **터진다** — `-1` 을 자료처럼 적지 않는다.

    ⚠ `-q` 를 **주지 않는다.** `pytest.ini` 의 `addopts` 가 이미 `-q` 라 한 번 더 주면
      `-qq` 가 되어 **요약 줄이 아예 안 찍힌다**(전부 초록일 때 점만 남는다). 첫 판이
      그래서 다섯 줄 전부 `0 빨강 / -1 초록` 을 적었다 — 수를 못 읽은 것을 수로 적었다.
    """
    r = subprocess.run([sys.executable, "-m", "pytest", SUITE],
                       cwd=str(SERVER), capture_output=True, text=True,
                       encoding="utf-8", errors="replace")
    blob = (r.stdout or "") + (r.stderr or "")
    m = re.search(r"(\d+) failed,? (\d+) passed", blob)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = re.search(r"(\d+) passed", blob)
    if m:
        return 0, int(m.group(1))
    raise SystemExit("pytest 요약을 못 읽었다 — 수를 지어내지 않는다:" + chr(10)
                     + blob[-1500:])


#: 심기 전 **바이트 사본**. git 이 아니라 이것으로 되돌린다 —
#: 첫 판은 `git checkout --` 로 되돌렸고, 그래서 **git 이 모르는 새 파일**
#: (`huginn/refusal.py`)에 심은 결함이 **안 되돌아갔다**(레지스트리에서 칸 하나가
#: 지워진 채 남았고, 같은 명령이 추적되는 두 파일의 미커밋 배선까지 날렸다).
_SNAP: dict[pathlib.Path, bytes] = {}


def _snapshot() -> None:
    _SNAP.clear()
    for rel in TOUCHED:
        p = WT / rel
        if p.exists():
            _SNAP[p] = p.read_bytes()


def _revert() -> None:
    for p, b in _SNAP.items():
        if p.read_bytes() != b:
            p.write_bytes(b)


def _sub(path: pathlib.Path, old: str, new: str) -> None:
    s = path.read_text(encoding="utf-8")
    assert s.count(old) == 1, f"{path.name}: {s.count(old)} matches for the plant"
    path.write_text(s.replace(old, new), encoding="utf-8")


#: (이름, 심는 함수) — 각자 **한 자리만** 부러뜨린다.
def plant_refusal_never_fires() -> None:
    _sub(PKG / "tools.py",
         "    fn = _AGG_OPEN.search(clean)\n    if not fn:\n        return None",
         "    fn = _AGG_OPEN.search(clean)\n    if not fn:\n        return None"
         "\n    return None  # PLANT")


def plant_cells_not_nulled() -> None:
    _sub(PKG / "tools.py",
         "                    row[col] = None\n"
         "                    nulled[col] = nulled.get(col, 0) + 1",
         "                    nulled[col] = nulled.get(col, 0) + 1")


def plant_trap_line_deleted() -> None:
    p = WT / "apps" / "web" / "lib" / "sources.json"
    raw = p.read_text(encoding="utf-8")
    line = [l for l in raw.splitlines() if "credit_matrix rt_" in l]
    assert len(line) == 1
    p.write_text(raw.replace("," + "\n" + line[0], ""), encoding="utf-8")


def plant_key_dropped_from_registry() -> None:
    """옛 ④의 자리 — 이제 **소비자에서 한 칸만 떼는 길이 없다.**

    옛 판은 `validate.py` 의 **글자 짝**에서 `'zeroFillRefused'` 하나를 지웠다.
    지금 그 짝이 없으므로(소비자 셋이 다 `REFUSAL_KEYS` 를 훑는다) 떼려면
    **레지스트리**를 고쳐야 하고, 그러면 셋이 **같이** 눈이 멀어 수가 커진다.
    """
    _sub(PKG / "refusal.py", "    'zeroFillRefused',\n", "")


def plant_fake_key_without_registry() -> None:
    """생산자가 **목록 밖의** 칸을 올린다 — 2026-12-03 에 새로 더한 다섯째 결함."""
    _sub(PKG / "tools.py", "            table=CREDIT_TABLE,",
         "            table=CREDIT_TABLE, madeUpRefusal={'what': 'x'},")


PLANTS = [
    ("① 거절이 안 뜬다 (unguarded_rate_aggregate → None)", plant_refusal_never_fires),
    ("② 칸을 세고 안 비운다", plant_cells_not_nulled),
    ("③ 덫 한 줄 삭제 (sources.json)", plant_trap_line_deleted),
    ("④ 레지스트리에서 칸 하나 삭제 (옛 「validate 가 안 읽는다」의 자리)",
     plant_key_dropped_from_registry),
    ("⑤ 목록 밖의 칸을 생산자가 올린다 (신설)", plant_fake_key_without_registry),
]


def main() -> int:
    _snapshot()
    _revert()
    base_f, base_p = _run_suite()
    if base_f:
        print(f"⛔ 심기 전부터 빨갛다 — {base_f} 실패. 먼저 그것을 고쳐라.")
        return 1
    print(f"기준: {base_p} 통과 · 0 실패\n")
    print(f"{'심은 결함':62s} {'빨강':>5s} {'초록':>5s}")
    worst = None
    rows = []
    try:
        for name, fn in PLANTS:
            _revert()
            fn()
            f, p = _run_suite()
            rows.append((name, f, p))
            print(f"{name:62s} {f:>5d} {p:>5d}")
            if f < 2 and worst is None:
                worst = (name, f)
    finally:
        _revert()
    after_f, after_p = _run_suite()
    #   사본과 **바이트로** 견준다 — git 은 새 파일을 모른다(위 `_SNAP` 주석).
    changed = [p.name for p, b in _SNAP.items() if p.read_bytes() != b]
    dirty = ", ".join(changed)
    print(f"\n되돌린 뒤: {after_p} 통과 · {after_f} 실패 · 작업본 "
          f"{'깨끗' if not dirty else '더럽다 ⛔ ' + dirty}")
    if worst:
        print(f"\n⚠ **한 시험에만 걸리는 자리가 남았다**: {worst[0]} → {worst[1]} 빨강.\n"
              "  한 줄만 지우면 아무도 안 보는 자리다 — 까닭을 없애라(덮개를 늘리지 말고).")
    ok = all(f >= 2 for _n, f, _p in rows) and not after_f and not dirty
    print("\n" + ("전부 둘 이상에 걸린다 ✓" if ok else "위 경고를 보라"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
