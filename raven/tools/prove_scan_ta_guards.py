# -*- coding: utf-8 -*-
"""`dump_scan_ta.py` 의 정의역 가드가 **심은 결함에 빨개지나** — 그리고 «제 말»을 하나.

── 왜 이 증명기가 생겼나 (2026-11-09) ──────────────────────────────────────────
★★★ **`class GuardFailed` 가 엿새 동안 «없었다».** 칩 체계를 철거하는 정규식이
  (절 머리말에 「칩」이 있어서) **머리말과 클래스 정의를 같이** 지웠다. `raise
  GuardFailed(...)` 는 열 곳에 그대로 남았으므로 — 가드가 울리는 순간 `NameError` 로
  터진다. 못 지킨 게 아니라 **지킬 때 틀린 말을 한다.**
  그리고 그 엿새 동안 **한 번도 안 울렸기 때문에** 아무도 몰랐다. 고저를 읽는 종 18개를
  되살리다 처음 울렸고 그때 드러났다.

⇒ ★★★ **「검사가 초록인가」와 「검사가 울려 본 적 있나」는 다른 물음이다.**
  이 증명기가 뒤의 물음을 센다. 심은 결함마다 ① 덤프가 **멈추는가** ② 멈추면서
  **가드의 말**을 하는가(= `NameError` 가 아닌가) 둘을 본다. ②가 이번 사고의 과녁이다.

돌리기: `python tools/prove_scan_ta_guards.py`   (rc 0 = 심은 결함 전부 빨강 + 제 말)
       `python tools/prove_scan_ta_guards.py --keep` 로 고친 파일을 남겨 들여다본다.
"""
from __future__ import annotations

import argparse
import pathlib
import subprocess
import sys

NL = chr(10)
CRLF = chr(13) + chr(10)
ROOT = pathlib.Path(__file__).resolve().parents[1]
DUMP = ROOT / "apps" / "web" / "scripts" / "dump_scan_ta.py"

#   심은 결함: (이름, 바꿀 글자, 바뀐 글자, 가드 말에 있어야 할 조각)
#   ⚠ 과녁 글자가 없으면 **조용히 통과**하므로 먼저 `assert` 한다 — 이 증명기 자신이
#     「0 으로 통과」하는 자리를 만들지 않는다.
PLANTS: list[tuple[str, str, str, str]] = [
    (
        "CCI 를 라이브러리 판으로 되돌린다 (괄호 결함 · 평균 −70,911)",
        'm("cci", "CCI", RI.cci(F, 20), "", 2, [-600.0, 600.0])',
        'm("cci", "CCI", pta.cci(F.H, F.L, C, length=20), "", 2, [-600.0, 600.0])',
        "cci.cci 가 정의역을 벗어난",
    ),
    (
        "ATR 의 부호를 뒤집는다 (범위의 평균이 음수가 된다)",
        'm("atr", "ATR", a14, "", 4, [0.0, 20.0])',
        'm("atr", "ATR", -a14, "", 4, [0.0, 20.0])',
        "atr.atr 가 정의역을 벗어난",
    ),
    (
        "스토캐스틱 %K 를 두 배 한다 (100 을 넘는다)",
        'm("k", "%K", k, "", 2, [0.0, 100.0])',
        'm("k", "%K", k * 2, "", 2, [0.0, 100.0])',
        "stoch.k 가 정의역을 벗어난",
    ),
    (
        "MFI 를 비율(0~1)로 바꾼다 — 눈에 안 띄는 100배 오류",
        'm("mfi", "MFI", RI.mfi(F, 14), "", 2, [0.0, 100.0])',
        'm("mfi", "MFI", RI.mfi(F, 14) / 100.0, "", 2, [0.0, 100.0])',
        "",  # ⚠ 아래 주석 — 이 하나는 **안 잡힌다**. 그 사실을 적는다.
    ),
]

#   ⚠ 네 번째는 **잡히지 않는다** — 0~1 은 [0,100] 안이다. 정의역 가드가 못 보는 결함의
#     모양을 일부러 하나 넣어 둔다: 「무엇을 못 잡나」를 적지 않는 증명기는 자기가 다
#     잡는다고 말한다. 이 자리는 `guard_identities`(식 대사)의 몫이고 MFI 에는 아직 없다.
EXPECTED_MISS = 1


def run_dump() -> tuple[int, str]:
    r = subprocess.run(
        [sys.executable, str(DUMP)],
        cwd=str(DUMP.parent), capture_output=True, text=True, timeout=1800,
    )
    return r.returncode, (r.stdout or "") + (r.stderr or "")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--keep", action="store_true", help="고친 파일을 남긴다")
    args = ap.parse_args()

    orig = DUMP.read_bytes()
    src = orig.decode("utf-8").replace(CRLF, NL)

    for _, find, _, _ in PLANTS:
        if find not in src:
            print("⛔ 과녁 글자를 못 찾았다 — 이 증명기가 낡았다:" + NL + "   " + find)
            return 2

    print("기준선 — 안 고친 덤프가 초록인가")
    rc, out = run_dump()
    if rc != 0:
        print("⛔ 기준선이 이미 빨갛다. 심기 전에 고쳐라." + NL + out[-1500:])
        return 2
    print("  초록" + NL)

    caught = 0
    missed: list[str] = []
    try:
        for name, find, put, want in PLANTS:
            DUMP.write_bytes(src.replace(find, put, 1).encode("utf-8"))
            rc, out = run_dump()
            if not want:
                #   잡히지 **않아야** 아는 것이 있는 자리(머리 ⚠).
                if rc == 0:
                    print("  (못 잡음 · 알려진 자리)  " + name)
                    missed.append(name)
                else:
                    print("  ⛔예상 밖 빨강        " + name
                          + " — 가드가 늘었으면 이 증명기를 고쳐라")
                continue
            if rc == 0:
                print("  ⛔초록                " + name)
                continue
            if "NameError" in out:
                #   ★ 이번 사고의 과녁. 멈추기는 하지만 **가드의 말이 아니다.**
                print("  ⛔NameError           " + name
                      + " — 가드가 울렸는데 제 말을 못 했다(`GuardFailed` 가 없나 보라)")
                continue
            if want not in out:
                print("  ⛔다른 말             " + name + " — 기대한 조각이 없다: " + want)
                continue
            print("  빨강 + 제 말          " + name)
            caught += 1
    finally:
        if args.keep:
            print(NL + "--keep — 고친 파일을 남겼다: " + str(DUMP))
        else:
            DUMP.write_bytes(orig)

    want_caught = len(PLANTS) - EXPECTED_MISS
    print(NL + "심은 결함 " + str(caught) + "/" + str(want_caught) + " 빨강"
          + (" · 알려진 사각 " + str(len(missed)) + "건" if missed else ""))
    ok = caught == want_caught and len(missed) == EXPECTED_MISS
    print("초록" if ok else "⛔ 증명 실패")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
