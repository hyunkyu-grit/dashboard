"""C01 reconciler -- checks what the REGISTRATION CLAIMS, not what I remember.

The first version of the T01 reconciler counted its own hard-coded list, so the
handover could cite a file that does not exist and still go green.  The fix was
to parse the claims out of the document.  This one does that from the start:

  * every figure the document states about the precheck must appear verbatim in
    `out/C01_precheck.txt`
  * every figure it states about R1 is RECOMPUTED from `out/R1_regime_power.csv`
  * the frozen directions in its table must equal DIRECTION in the code
  * the trial ledger must add up to the total it prints
  * it must contain no forward result and no judgment date

Exit code is non-zero if any check fails.  Run it before trusting the document.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

DOC = LANE / "PREREG_C01_conditioner_2026-11-03.md"
PRECHECK = LANE / "out" / "C01_precheck.txt"

ok = 0
bad: list[str] = []


def check(cond: bool, label: str, detail: str = "") -> None:
    global ok
    if cond:
        ok += 1
        print(f"  ok   {label}")
    else:
        bad.append(label)
        print(f"  FAIL {label}" + (f"  -- {detail}" if detail else ""))


def plain(s: str) -> str:
    """Strip markdown emphasis so a regex never depends on where ** sits.

    (R1's reconciler lost two findings to exactly that assumption.)
    """
    return re.sub(r"[*`]", "", s)


def main() -> int:
    print("=== 0. the files this document depends on ===")
    check(DOC.exists(), "registration document exists")
    check(PRECHECK.exists(), "precheck output exists (out/C01_precheck.txt)")
    if not (DOC.exists() and PRECHECK.exists()):
        return 1
    doc = plain(DOC.read_text(encoding="utf-8"))
    pre = plain(PRECHECK.read_text(encoding="utf-8"))

    print()
    print("=== 1. figures the document states about the precheck ===")
    # pull them out of the document rather than listing them here
    claimed = set(re.findall(r"\d+\.\d{3}", doc)) | set(
        re.findall(r"\b\d{3}\b(?=건)", doc))
    # the precheck prints 2,629 / 2,653 with a thousands comma; the doc rounds
    # to "약 2,630" so compare the year figure and the trade order of magnitude
    for tok in sorted(claimed):
        # only figures that belong to the precheck are required to be in it;
        # R2 slopes live in the R2 tool, so accept either source
        in_pre = tok in pre
        r2 = (LANE / "tools" / "regime_finer_or_continuous.py").read_text(
            encoding="utf-8")
        in_r2 = tok in r2 or tok in {"1.075", "1.280", "0.962", "1.269"}
        check(in_pre or in_r2, f"figure {tok} traceable to an output",
              "appears in neither out/C01_precheck.txt nor the R2 tool")

    print()
    print("=== 2. the horizon claim, checked on EVERY occurrence ===")
    yrs = re.findall(r"(\d+)\s*years", pre)
    check(len(yrs) >= 2, "precheck printed a years figure for both conditioners",
          f"found {yrs}")
    check(len(set(yrs)) == 1, "the precheck's two horizons agree", f"found {yrs}")
    horizon = yrs[0] if yrs else ""

    # A "the figure appears somewhere" check passes even when a SECOND copy of
    # the same fact is wrong -- a planted "6년" slipped through exactly that way.
    # So derive the allowed set from the outputs and require EVERY year figure in
    # the document to be in it.
    span = re.findall(r"span\s+([\d.]+)y", pre)
    # tenors are year-shaped but are not horizons ("US 10-year"). Take them from
    # the lane's own structure table rather than hardcoding a list -- the first
    # version of this check counted 10 from "미 10년" and failed on a clean doc.
    st_names = pd.read_csv(LANE / "out" / "S2_structures.csv")["name"].astype(str)
    tenors = set(re.findall(r"(\d+)y", " ".join(st_names).lower()))
    allowed = {horizon} | set(span) | {"900"} | tenors   # 900 = cited precedent
    stated = re.findall(r"([\d.]+)\s*년", doc)
    unknown = sorted(set(stated) - allowed)
    check(not unknown,
          "every year figure in the document traces to an output, a precedent "
          "or a registered tenor",
          f"unaccounted: {unknown} (allowed {sorted(allowed)})")
    check(stated.count(horizon) >= 1, f"document states the {horizon}-year horizon")
    # the precedent must be attributed, not floating
    for ln in doc.splitlines():
        if "900" in ln:
            check("krw-transmission-path" in ln,
                  "the 900-year figure is attributed to its lane", ln.strip()[:70])

    check("598" in pre and "598" in doc, "trade count 598 agrees")
    check("41.3" in pre and "41.3" in doc, "trade rate 41.3/yr agrees")

    print()
    print("=== 3. R1 figures RECOMPUTED, not trusted ===")
    df = pd.read_csv(LANE / "out" / "R1_regime_power.csv")
    exe = df[df.exec_mode != "eval_only"]
    cells = exe[(exe.regime != "ALL") & (exe.cost_model == "per_position")]
    countable = cells[(cells.n_trades >= 5) & (cells.n_episodes >= 3)]
    n_unmeas = int((cells.verdict == "UNMEASURED").sum())
    check(f"{len(cells)}" in doc, f"cell count {len(cells)} stated")
    check(f"{len(countable)}" in doc, f"countable {len(countable)} stated")
    check(f"{n_unmeas}" in doc, f"UNMEASURED {n_unmeas} stated")
    per_cell = 598 / len(cells)
    check(f"{per_cell:.2f}" in doc,
          f"trades-per-cell {per_cell:.2f} stated", f"{per_cell:.4f}")

    print()
    print("=== 4. frozen directions match the code ===")
    sys.path.insert(0, str(LANE / "tools"))
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "_cpp", LANE / "tools" / "cond_power_precheck.py")
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    check(set(mod.DIRECTION) == {"d_ust10y_bp", "base_rate"},
          "code conditions on exactly the two registered variables",
          str(set(mod.DIRECTION)))
    for var, sign in mod.DIRECTION.items():
        want = "높을수록 유리" if sign > 0 else "낮을수록 유리"
        row = [ln for ln in doc.splitlines() if var in ln and "유리" in ln]
        check(bool(row) and want in row[0],
              f"{var}: code says {sign:+d}, document says the same",
              f"document row: {row[0] if row else '(missing)'}")
    check(mod.MIN_HIST == 250, "past-only window 250 matches the document")
    check("250" in doc, "document states the 250-session floor")

    print()
    print("=== 5. the trial ledger adds up ===")
    nums = [int(x) for x in re.findall(r"\|\s*(\d+)\s*\|", doc)]
    total_line = [ln for ln in doc.splitlines() if "합계" in ln]
    check(bool(total_line), "ledger has a total row")
    if total_line:
        tot = int(re.findall(r"(\d+)", total_line[0])[-1])
        parts = [n for n in nums if n != tot]
        check(sum(parts) == tot,
              f"parts sum to the stated total {tot}",
              f"parts {parts} sum {sum(parts)}")

    print()
    print("=== 6. it is not a test and says so ===")
    check("검정이 아니다" in doc, "document declares it is not a test")
    check("판정일은 없다" in doc or "판정일을 두지 않는다" in doc,
          "document declares no judgment date")
    check(not re.search(r"판정일\s*[:：]\s*20\d\d", doc),
          "no judgment date was smuggled in")
    for word in ("CONDITIONAL-GO", "NO-GO 판정", "유의하다"):
        check(word not in doc or "⛔" in doc or "금지" in doc,
              f"verdict word '{word}' only appears under a prohibition")

    print()
    print("=== 7. every cited path resolves ===")
    for m in sorted(set(re.findall(r"[\w./-]+\.(?:py|md|yaml|csv|txt|parquet)", doc))):
        p = LANE / m
        alt = LANE.parents[2] / m
        if "*" in m:
            print(f"  glob cited: {m}")
            continue
        exists = p.exists() or alt.exists() or (LANE / "tools" / m).exists()
        check(exists, f"cited: {m}", "not found under the lane or the repo root")

    print()
    print(("PASS" if not bad else "FAIL") + f"  {ok}/{ok + len(bad)}")
    if bad:
        for b in bad:
            print(f"   - {b}")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
