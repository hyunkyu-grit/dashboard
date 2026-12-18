"""보고서 대사기 — 적힌 수를 산출 CSV 와 다시 맞춘다.

왜 — 이 리포의 선례가 「손으로 적은 사실이 낡았다」로 여러 번 물렸다
(2026-10-30 실측에서 인계문의 사실 셋이 틀렸다: 「git 리포가 아니다」·없는 pid·
통과 수). 그래서 **문서가 책임지는 사실**을 기계에 넘긴다.

★ **대사기는 문서를 고치지 않는다.** 기계가 고치면 틀린 쪽으로 맞출 수 있다.
  빨개지면 사람이 본다.

⚠ 서식을 지운 판에서 숫자를 찾는다 — `**` 자리를 가정한 정규식이 선례에서 두 번
  빗나갔다. 그래서 `_plain()` 으로 강조를 먼저 지운다.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import pandas as pd

LANE = Path(__file__).resolve().parents[1]
REPO = LANE.parents[1]
REPORT = LANE / "FIA0_feasibility_report.md"
BRANCH = "refs/heads/side/fia-gate"
LANES = ["L1", "L2", "L3", "L4", "L5", "L6", "L7"]
VERDICTS = {"GO", "CONDITIONAL-GO", "NO-GO", "DATA-BLOCKED"}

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


def _plain(s: str) -> str:
    """강조·코드 서식을 지운 판. 숫자는 여기서 찾는다."""
    s = s.replace("**", "").replace("`", "")
    return s


def _num(s: str) -> list[float]:
    return [float(x.replace(",", "")) for x in
            re.findall(r"[-+−]?\d+(?:,\d{3})*(?:\.\d+)?", s.replace("−", "-"))]


def main() -> int:
    txt = REPORT.read_text(encoding="utf-8")
    plain = _plain(txt)

    print("=== 구조 ===")
    for sec in ["§1 요약표", "§2 레짐 모듈", "§3 레인별 상세", "§4 범위 밖",
                "§5 데스크에 확인할 가정", "§6 Argus 로 넘기는 것", "§7 검증"]:
        check(f"section present: {sec}", sec in plain)
    check("pytest block filled (placeholder gone)",
          "<!--PYTEST-->" not in txt, "자리표시자가 그대로 남아 있다")

    print("\n=== 레인 판정: 레인마다 «정확히 하나» ===")
    lv = pd.read_csv(LANE / "out" / "S5_lane_verdicts.csv").set_index("lane")
    # ⚠ §1 «만» 본다. 처음엔 「§2 앞 전체」로 잡았는데 §0 의 결함표에도 `| 4 | L2 의
    #   allowed_pos ...` 같은 행이 있어서 **레인마다 행이 둘** 발견됐다.
    #   요약표를 세는 자리이므로 범위를 §1 로 좁힌다.
    assert "## §1" in plain and "## §2" in plain, "§1/§2 머리를 못 찾았다"
    sec1 = plain.split("## §1", 1)[1].split("## §2", 1)[0]
    for ln in LANES:
        rows = [r for r in sec1.splitlines() if re.search(rf"\|\s*{ln}\s", r)]
        check(f"{ln} has exactly one summary row", len(rows) == 1,
              f"{len(rows)} 행 발견")
        if len(rows) != 1:
            continue
        # ⚠ 「NO-GO」와 「CONDITIONAL-GO」가 둘 다 "GO" 를 **부분문자열로 포함**한다.
        #   단순 `in` 으로 세면 한 행에서 토큰 둘이 잡혀 늘 빨개진다 — 첫 판이 그랬다.
        #   그래서 긴 것부터 지워 가며 «정확히 하나»를 센다.
        rest = rows[0]
        found = []
        for cand in ("CONDITIONAL-GO", "DATA-BLOCKED", "NO-GO", "GO"):
            if cand in rest:
                found.append(cand)
                rest = rest.replace(cand, "")
        check(f"{ln} exactly one verdict token", len(found) == 1, f"{found}")
        if len(found) == 1:
            exp = lv.loc[ln, "verdict"]
            check(f"{ln} verdict matches S5_lane_verdicts.csv", found[0] == exp,
                  f"보고서 {found[0]} 대 CSV {exp}")

    print("\n=== 요약표의 수가 S5_verdicts.csv 와 같은가 ===")
    v = pd.read_csv(LANE / "out" / "S5_verdicts.csv").set_index("name")
    for ln in LANES:
        drv = lv.loc[ln, "driver"]
        if drv == "-" or drv not in v.index:
            continue
        row = v.loc[drv]
        rows = [r for r in sec1.splitlines() if re.search(rf"\|\s*{ln}\s", r)]
        if not rows:
            continue
        nums = _num(rows[0])
        # 허용오차는 **보고서가 적은 자릿수**에 맞춘다. 반감기는 1자리로 적었고
        # 순손익은 2자리다 — 더 좁게 잡으면 「의도한 반올림」이 빨개진다(첫 판이 그랬다).
        for field, label, tol in [("half_life_all", "HL", 0.051),
                                  ("net_pp_1x", "pp1x", 0.0051),
                                  ("net_pp_2x", "pp2x", 0.0051),
                                  ("n_trades", "trades", 0.5)]:
            want = float(row[field])
            hit = any(abs(n - want) < tol for n in nums)
            check(f"{ln} {label} {want:.2f} present in summary row", hit,
                  f"행의 수 {nums}")

    print("\n=== 표본 구간이 S2_structures.csv 와 같은가 ===")
    # 초고에서 L2 를 「14년」이라 적었는데 실제는 6.8년이었다(현물 국고가 2020 시작).
    # 구간은 다리 중 «가장 짧은 원천»이 정하므로 구조마다 다르다 — 그걸 기계가 센다.
    st = pd.read_csv(LANE / "out" / "S2_structures.csv").set_index("name")
    for ln in LANES:
        drv = lv.loc[ln, "driver"]
        if drv == "-" or drv not in st.index:
            continue
        rows = [r for r in sec1.splitlines() if re.search(rf"\|\s*{ln}\s", r)]
        if not rows:
            continue
        for want in (str(st.loc[drv, "start"]), str(st.loc[drv, "end"])):
            check(f"{ln} span {want} in summary row", want in rows[0],
                  f"행에 없다: {rows[0][:120]}")

    print("\n=== 에피소드 표가 regime_episodes.csv 와 같은가 ===")
    ep = pd.read_csv(LANE / "out" / "regime_episodes.csv")
    g = ep.groupby("label")["days"].agg(["size", "sum", "min", "median", "max"])
    check("episode total matches", f"{len(ep)} 에피소드" in plain or
          f"{len(ep)} 에피소드 · {int(ep.days.sum()):,} 영업일" in plain,
          f"기대 {len(ep)}")
    check("episode day total matches", f"{int(ep.days.sum()):,}" in plain,
          f"기대 {int(ep.days.sum()):,}")
    for lab, r in g.iterrows():
        line = [x for x in plain.splitlines() if x.strip().startswith(f"| {lab} ")]
        check(f"episode row {lab}", bool(line), "행 없음")
        if line:
            nums = _num(line[0])
            for want in (int(r["size"]), int(r["sum"])):
                check(f"  {lab} {want}", any(abs(n - want) < 0.5 for n in nums),
                      f"{nums}")

    print("\n=== 격리와 사전등록 순서 ===")
    def git(*a):
        p = subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True)
        return p.returncode, p.stdout.strip()

    rc, head = git("symbolic-ref", "HEAD")
    check("HEAD still refs/heads/master", rc == 0 and head == "refs/heads/master", head)
    rc, tree = git("ls-tree", "-r", "--name-only", BRANCH)
    outside = [f for f in tree.splitlines() if f and not f.startswith("side/fia_gate/")]
    check("branch carries nothing outside side/fia_gate/", not outside, str(outside[:5]))
    rc, order = git("rev-list", "--reverse", BRANCH)
    shas = order.splitlines()
    def first_touch(path):
        for i, s in enumerate(shas):
            _, names = git("show", "--pretty=format:", "--name-only", s)
            if path in names.splitlines():
                return i
        return None
    cfg_at = first_touch("side/fia_gate/regime_config.yaml")
    res_at = first_touch("side/fia_gate/out/S3_mr.csv")
    check("regime_config committed", cfg_at is not None, "")
    check("S3 output committed", res_at is not None,
          "out/ 가 .gitignore 에 걸려 빠졌는지 보라")
    if cfg_at is not None and res_at is not None:
        check("config commit precedes first result commit", cfg_at < res_at,
              f"config #{cfg_at} vs result #{res_at}")

    print("\n=== 보고서가 주장하는 커밋이 실재하는가 ===")
    for sha in re.findall(r"\b([0-9a-f]{7})\b", plain):
        rc, _ = git("rev-parse", "--verify", "--quiet", sha)
        check(f"commit {sha} exists", rc == 0, "없는 해시")

    print(f"\n{'PASS' if not fail else 'FAIL'}  {ok_n}/{ok_n + len(fail)}")
    for f in fail:
        print(f"  - {f}")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
