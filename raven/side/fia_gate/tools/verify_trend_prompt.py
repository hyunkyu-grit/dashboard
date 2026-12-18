"""인계문 대사기 — `PROMPT_next_2026-11-03-fia-trend.md` 가 책임지는 사실만 센다.

왜 — 2026-10-30 에 이 리포의 인계문에서 **사실 셋이 틀려 있었다**(「git 리포가 아니다」·
없는 pid·통과 수). 손으로 적은 사실은 낡는다. 그래서 기계에 넘긴다.

★ **대사 대상을 「이 문서가 책임지는 사실」로 좁힌다.** 남이 커밋하면 바뀌는 수
(미커밋 총계 같은 것)는 세지 않는다 — 첫 판에서 그렇게 설계해 틀렸던 선례가 있다.
★ **대사기는 문서를 고치지 않는다.** 기계가 고치면 틀린 쪽으로 맞출 수 있다.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

LANE = Path(__file__).resolve().parents[1]
REPO = LANE.parents[1]
PROMPT = LANE / "PROMPT_next_2026-11-03-fia-trend.md"
PREREG = LANE / "PREREG_T01_trend_2026-11-03.md"
BRANCH = "refs/heads/side/fia-gate"

ok_n = 0
fail: list[str] = []


def check(name: str, cond: bool, detail: str = "") -> None:
    global ok_n
    if cond:
        ok_n += 1
        print(f"  ok   {name}")
    else:
        fail.append(f"{name}: {detail}")
        print(f"  FAIL {name}  {detail}")


def plain(s: str) -> str:
    """강조·코드 서식을 지운 판. 숫자는 여기서 찾는다 — `**` 자리를 가정한 정규식이
    이 리포에서 두 번 빗나갔다."""
    return s.replace("**", "").replace("`", "")


def git(*a: str) -> tuple[int, str]:
    try:
        p = subprocess.run(["git", "-C", str(REPO), *a], capture_output=True,
                           text=True, timeout=120)
    except Exception as e:
        return 1, f"{type(e).__name__}: {e}"
    return p.returncode, p.stdout.strip()


def main() -> int:
    for p in (PROMPT, PREREG):
        if not p.exists():
            print(f"FATAL: {p.name} 이 없다")
            return 1
    txt = plain(PROMPT.read_text(encoding="utf-8"))
    pre = plain(PREREG.read_text(encoding="utf-8"))

    print("=== ① 인계문 구조 ===")
    for sec in ["§0 먼저 할 것", "§1 이 레인이 무엇인가", "§2 왜 FIA-Gate",
                "§3 지을 것", "§4 판정일", "§5 이미 답이 난 것",
                "§6 레인을 열 때 0번", "§7 레인 상태", "§8 남은 오너 결정"]:
        check(f"section: {sec}", sec in txt)

    print("\n=== ② 사전등록이 «결과를 담지 않았는가» ===")
    # 동결 문서에 성과 수가 들어가면 그 순간 사전등록이 아니다.
    banned = ["net_bp", "bp/거래", "적중 0.", "하회", "Sharpe", "샤프",
              "총손익", "순평균"]
    hits = [b for b in banned if b in pre]
    check("PREREG carries no performance numbers", not hits, f"발견: {hits}")
    check("PREREG declares frozen date", "동결 2026-11-03" in pre)
    check("PREREG declares the trial ledger", "856" in pre)
    check("PREREG has 7 gates G1..G7", all(f"G{i}" in pre for i in range(1, 8)))
    check("PREREG names the beta-separation gate as decisive",
          "G6" in pre and ("베타" in pre or "beta" in pre))
    check("PREREG forbids grid search", "격자탐색" in pre or "격자 탐색" in pre)
    check("PREREG sets a forward judgement condition",
          "500" in pre and "방향전환" in pre)

    print("\n=== ③ 인계문이 PREREG 를 «옮겨 적지 않았는가» ===")
    # 규칙을 두 자리에 적으면 한 자리는 반드시 낡는다. 인계문은 가리키기만 해야 한다.
    check("prompt points at PREREG by filename", PREREG.name in txt)
    check("prompt does NOT restate the lookbacks as the rule source",
          txt.count("21") + txt.count("252") <= 4,
          "룩백이 인계문에 여러 번 적혀 있다 — PREREG 를 가리키게 하라")
    check("prompt says not to copy the registration",
          "옮겨 적지 않는다" in txt)

    print("\n=== ④ 인계문이 주장하는 커밋이 실재하고 «그 내용»인가 ===")
    claimed = re.findall(r"\b([0-9a-f]{7})\b", txt)
    check("prompt claims at least 2 commits", len(set(claimed)) >= 2, str(claimed))
    for sha in sorted(set(claimed)):
        rc, _ = git("rev-parse", "--verify", "--quiet", sha)
        check(f"commit {sha} exists", rc == 0, "없는 해시")
    # PREREG 커밋은 자기 커밋이어야 한다 (산출물과 섞이면 순서를 셀 수 없다)
    rc, order = git("rev-list", "--reverse", BRANCH)
    shas = order.splitlines() if rc == 0 else []
    pre_at = None
    for i, s in enumerate(shas):
        _, names = git("show", "--pretty=format:", "--name-only", s)
        if f"side/fia_gate/{PREREG.name}" in names.splitlines():
            pre_at = i
            files = [f for f in names.splitlines() if f.strip()]
            check("PREREG landed alone in its commit", len(files) == 1, str(files))
            break
    check("PREREG is committed", pre_at is not None)
    # T01 산출이 있으면 PREREG 보다 뒤여야 한다
    t01_at = None
    for i, s in enumerate(shas):
        _, names = git("show", "--pretty=format:", "--name-only", s)
        if any(n.startswith("side/fia_gate/out/T01_") for n in names.splitlines()):
            t01_at = i
            break
    if t01_at is None:
        print("  --   T01 산출이 아직 없다 (판정일 전이므로 정상)")
    else:
        check("PREREG precedes the first T01 output", (pre_at or 0) < t01_at,
              f"PREREG #{pre_at} vs T01 #{t01_at}")

    print("\n=== ⑤ 격리 — 인계문 §7 이 주장하는 것 ===")
    rc, head = git("symbolic-ref", "HEAD")
    check("HEAD is still refs/heads/master (unborn)",
          rc == 0 and head == "refs/heads/master", head)
    rc, _h = git("rev-parse", "--verify", "--quiet", "HEAD")
    check("master is still unborn", rc != 0, "master 에 커밋이 생겼다")
    rc, tree = git("ls-tree", "-r", "--name-only", BRANCH)
    outside = [f for f in tree.splitlines() if f and not f.startswith("side/fia_gate/")]
    check("branch carries nothing outside side/fia_gate/", not outside, str(outside[:5]))
    check("prompt warns about the .gitignore out/ trap", "gitignore" in txt.lower())
    check("prompt tells the reader to use lane_commit.sh", "lane_commit.sh" in txt)

    print("\n=== ⑥ 인계문이 가리키는 파일·도구가 실재하나 ===")
    for rel in ["loaders.py", "spreads.py", "econ.py", "regime.py",
                "regime_config.yaml", "mde.py", "lanes.py",
                "tools/lane_commit.sh", "tools/verify_report.py",
                "FIA0_feasibility_report.md", "out/DIAG_trend_direction.txt"]:
        check(f"exists: {rel}", (LANE / rel).exists())
    # 「재사용할 것」 표가 가리키는 함수가 실제로 있나 — 이름표를 믿지 않는다
    import io
    sp = io.open(LANE / "spreads.py", encoding="utf-8").read()
    ec = io.open(LANE / "econ.py", encoding="utf-8").read()
    check("spreads.roll_adjust exists", "def roll_adjust(" in sp)
    check("spreads.mask_roll_days exists", "def mask_roll_days(" in sp)
    check("econ.run_rule takes direction=", 'direction: str = "reversion"' in ec)
    check("econ.run_rule supports momentum", '"momentum"' in ec)

    print("\n=== ⑦ 인계문이 «인용한» 경로가 전부 실재하나 ===")
    # ⚠ 첫 판은 여기서 **대사기 자신의 목록**을 셌다. 그래서 인계문이
    #   `bollinger-mr/REPORT4.md` 를 `REPORT9.md` 로 잘못 적어도 초록이었다
    #   (심은 결함 C 가 안 빨개졌다). ★ **대사기는 자기가 기억한 것이 아니라
    #   «그 문서가 주장하는 것»을 세야 한다.** 그래서 본문에서 경로를 긁는다.
    PROJECT = REPO.parents[1]          # ...\Desktop\Assistant\Project
    raw = PROMPT.read_text(encoding="utf-8")
    cited = sorted({m for m in re.findall(r"`([^`\s]+)`", raw)
                    if "/" in m and re.search(r"\.(md|py|ya?ml|csv|parquet|txt|sh)$", m)})
    # 인용이 통째로 사라지는 것을 막는 바닥값. 「지금 몇 개인가」를 세는 수가 아니다
    # (현재 수를 박으면 문서를 늘릴 때마다 낡는다).
    check("prompt still cites its sources", len(cited) >= 8, f"{len(cited)}개")

    roots = [LANE, PROJECT, PROJECT / "01_research", PROJECT / "03_data"]
    #: T01 이 «앞으로» 만들 산출물 — 판정일 전에는 없는 것이 정상이다.
    PLANNED = re.compile(r"^out/T01_|^tools/run_trend\.py$|^tools/t01_gates\.py$"
                         r"|^tests/test_t01_rules\.py$")
    missing, planned, globs = [], [], []
    for rel in cited:
        c = rel.lstrip("./")
        if PLANNED.match(c):
            planned.append(rel)
            continue
        if "*" in c:                      # 글롭은 부모 디렉터리의 존재로 센다
            parent = c.rsplit("/", 1)[0]
            (globs if any((r / parent).is_dir() for r in roots) else missing).append(rel)
            continue
        if not any((r / c).exists() for r in roots):
            missing.append(rel)
    check("every cited existing path resolves", not missing, f"없는 경로: {missing}")
    for rel in sorted(cited):
        c = rel.lstrip("./")
        if rel in planned:
            tag = "todo"
        elif rel in globs:
            tag = "glob"
        elif rel in missing:
            tag = "MISS"
        else:
            tag = "ok  "
        print(f"  {tag} cited: {rel}")
    if planned:
        print(f"  ({len(planned)} 개는 T01 이 앞으로 만들 산출물 — 지금 없는 것이 정상)")

    print(f"\n{'PASS' if not fail else 'FAIL'}  {ok_n}/{ok_n + len(fail)}")
    for f in fail:
        print(f"  - {f}")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
