# -*- coding: utf-8 -*-
"""`dump_scan_intraday.py` 의 가드가 **심은 결함에 빨개지나** — 그리고 «제 말»을 하나.

── 왜 이 증명기가 생겼나 ───────────────────────────────────────────────────────
★★★ 짝인 `tools/prove_scan_ta_guards.py` 머리에 적힌 사고가 이 리포에서 실제로 났다:
  `class GuardFailed` 가 **엿새 동안 없었고**(철거 정규식이 머리말과 같이 지웠다)
  `raise GuardFailed(...)` 는 열 곳에 남아 있었다 ⇒ 가드가 울리는 순간 `NameError` 로
  터진다. **못 지킨 게 아니라 지킬 때 틀린 말을 한다.** 그리고 그 엿새 동안 **한 번도
  안 울렸기 때문에** 아무도 몰랐다.
⇒ ★★★ **「검사가 초록인가」와 「검사가 울려 본 적 있나」는 다른 물음이다.**
  심은 결함마다 ① 덤프가 **멈추는가** ② 멈추면서 **가드의 말**을 하는가(`NameError` 가
  아닌가) 둘을 본다.

돌리기: `python tools/prove_scan_intraday_guards.py`   (rc 0 = 심은 결함 전부 빨강 + 제 말)
       `--keep` 으로 고친 파일을 남겨 들여다본다.

⚠ DB 를 때리고 덤프를 여섯 번 돈다 — 커밋 게이트엔 안 넣는다(짝 증명기와 같다).
⚠ 덤프를 **쓰지 않는다**(`--write` 없이 돈다) — `public/data` 를 건드리지 않으므로
  기준선을 죽이지 않는다.
"""
from __future__ import annotations

import argparse
import pathlib
import subprocess
import sys

NL = chr(10)
CRLF = chr(13) + chr(10)
ROOT = pathlib.Path(__file__).resolve().parents[1]
DUMP = ROOT / "apps" / "web" / "scripts" / "dump_scan_intraday.py"

#   심은 결함: (이름, 바꿀 글자, 바뀐 글자, 가드 말에 있어야 할 조각)
#   ⚠ 과녁 글자가 없으면 **조용히 통과**하므로 먼저 `assert` 한다 — 이 증명기 자신이
#     「0 으로 통과」하는 자리를 만들지 않는다.
PLANTS: list[tuple[str, str, str, str]] = [
    (
        "SELECT 에서 고가·저가 별명을 뒤집는다 (표의 열 순서가 시가·저가·고가다)",
        "\"`시가` AS O, `고가` AS H, `저가` AS L, `현재가` AS C, \"",
        "\"`시가` AS O, `저가` AS H, `고가` AS L, `현재가` AS C, \"",
        "고가가 저가보다 낮은 분",
    ),
    (
        "열 하나를 더 집는다 (`체결거래대금`) — 문 한 곳의 대조가 깨진다",
        "\"`체결거래량` AS V, `미결제약정` AS OI \"",
        "\"`체결거래량` AS V, `미결제약정` AS OI, `체결거래대금` AS VAL \"",
        "프레임의 열이 정본과 다르다",
    ),
    (
        "시각을 12시간 밀어 놓는다 (시간대 환산 결함의 모양)",
        'df["t"] = [str(x)[-8:] for x in df["t"]]',
        'df["t"] = [str((pd.to_timedelta(str(x)[-8:]) + pd.Timedelta(hours=12)))[-8:]'
        ' for x in df["t"]]',
        "야간이 들어왔거나 시각이 밀렸다",
    ),
    (
        "창의 분을 열에 하나씩 버린다 (수집이 빠뜨린 분의 모양)",
        "    return df.set_index(\"d\")",
        "    return df.iloc[[i for i in range(len(df)) if i % 10]].set_index(\"d\")",
        "세션 안에 행이 빠진 분이 있다",
    ),
    (
        "고가를 0.1% 올린다 (일봉표와 조용히 갈리는 모양)",
        "        \"`시가` AS O, `고가` AS H, `저가` AS L, `현재가` AS C, \"",
        "        \"`시가` AS O, `고가` * 1.001 AS H, `저가` AS L, `현재가` AS C, \"",
        "일봉표와 다르다",
    ),
    (
        "중복 줄이기를 끈다 (같은 분이 두 번 남는다)",
        "        kept = work.drop(columns=[\"_k\", \"_v\"]).set_index(\"d\")",
        "        kept = F",
        "",  # ⚠ 아래 주석 — 이 하나는 **창에 중복이 없어서** 안 잡힌다.
    ),
]

#   ⚠ 여섯째는 **지금 창에서는** 안 잡힌다 — 최근 다섯 세션에 중복 쌍이 0 이기 때문이다
#     (중복이 난 날: ktb3 2025-12-03·2026-05-29·07-30·08-19·08-20·09-17).
#     「무엇을 못 잡나」를 적지 않는 증명기는 자기가 다 잡는다고 말한다 ⇒ 적어 둔다.
#     ★ 창이 그 날짜를 덮는 때(또는 `SESSIONS` 를 키우면) 이 자리가 **빨강으로 바뀐다** —
#       그때 이 줄을 고쳐라. 중복 **코드 자체**가 도는지는 가드 줄의 `got`(쌍 N · 내용
#       같음 N · 장종료 단일가 N)이 늘 찍으므로 거기서 보인다.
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

    for name, find, _, _ in PLANTS:
        if find not in src:
            print("⛔ 과녁 글자를 못 찾았다 — 이 증명기가 낡았다: " + name + NL + "   " + find)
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
                if rc == 0:
                    print("  (못 잡음 · 알려진 자리)  " + name)
                    missed.append(name)
                else:
                    print("  ⛔예상 밖 빨강        " + name
                          + " — 창이 중복 난 날을 덮었으면 이 증명기를 고쳐라")
                continue
            if rc == 0:
                print("  ⛔초록                " + name)
                continue
            if "NameError" in out:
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
