"""아침 판을 **남긴다** → `public/data/today_cards/<YYYYMMDD>.json`.

    python scripts/dump_today_card.py                 # 찍어만 본다
    python scripts/dump_today_card.py --write         # 09:00 전에만 쓴다
    python scripts/dump_today_card.py --write --allow-late   # 늦게 쓴다(판정 보류로 남는다)

★★★ **이 파일이 「장전 복기」의 전부다.** 저녁 화면이 아침 전망을 채점하려면 아침에 적은
것이 **파일로 남아 있어야** 한다. 남기지 않고 저녁에 「아침엔 이랬다」를 만들어 내면 그것은
복기가 아니라 **사후에 쓴 이야기**다(캐논: 사전등록 → 판정).

── 규율 넷 ──────────────────────────────────────────────────────────────────────
① **한 번 쓰면 안 고친다.** 이미 그 날 카드가 있으면 아무것도 안 하고 끝난다.
   고칠 수 있는 사전등록은 사전등록이 아니다. (`--force` 는 **두지 않았다.**)
② **창이 있다.** 09:00(KST) 개장 전에 쓴 것만 `prereg: true` 다. 늦게 쓰면 `late: true`
   로 남고 **저녁에 채점되지 않는다**(「판정 보류 — 개장 뒤에 적힌 판」). 늦은 카드를
   조용히 채점하면 그날의 적중이 거짓이 된다.
③ **판정 규칙이 카드와 함께 간다.** 문턱(2bp)·판정식·입력값을 카드 안에 적는다. 규칙을
   나중에 고쳐도 **옛 카드는 옛 규칙으로** 채점된다 — 규칙을 고쳐 과거 점수를 바꾸는 길을
   아예 막는다.
④ **전망은 「부호」 하나다.** 수를 예측하지 않는다. 야간 미 10Y 의 부호에서 원화 10Y 의
   부호를 말하는 것이고, 그 전이는 **우리 자료로 측정된 것**이다
   (krw-transmission-path: 미 10Y 1bp → 원화 10Y +0.499bp · 2015~2026 구조 불변).
   ⚠ 측정된 것은 **평균 전이**이고 하루의 적중이 아니다. 그래서 화면은 적중률을 쉽게
     적지 않는다(`lib/today.ts::cardTally` 가 표본 문턱을 든다).

── 왜 「미 10Y 부호」인가 ────────────────────────────────────────────────────────
장전에 **가지고 있는 것**이라서다. 아침 07:20 에 들어오는 것은 어젯밤 미 종가뿐이고
(국내 장중 자료는 아직 0), 그 하나로 말할 수 있는 가장 작은 주장이 부호다. 더 큰 주장은
입력이 없어서 못 한다 — 못 하는 것을 하는 척하지 않는다.
"""
from __future__ import annotations
import os

import argparse
import datetime as dt
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

from dump_macro_common import OUTDIR, num, stamp

CARDS = OUTDIR / "today_cards"

#   ── 규칙 — 카드에 **베껴 실린다**(id 로 버전을 박는다) ─────────────────────────
RULE_ID = "us10y-sign-v1"
THRESHOLD_BP = 2.0
RULE_SAYS = (
    "어젯밤 미 10Y 가 2bp 넘게 내렸으면 오늘 원화 금리에 우호, 2bp 넘게 올랐으면 비우호, "
    "그 사이면 중립이라고 적는다."
)
RULE_JUDGE = (
    "오늘 국고 10Y 종가의 전일 대비(bp)를 같은 문턱으로 셋으로 가른다 — "
    "내림(2bp 넘게 하락) · 보합(2bp 이내) · 오름(2bp 넘게 상승). "
    "아침에 적은 칸과 저녁 칸이 같으면 적중, 다르면 빗나감이다."
)
RULE_WHY = (
    "미 10Y 1bp 가 원화 10Y 를 평균 0.499bp 움직인다는 것을 우리 자료로 쟀어요"
    "(krw-transmission-path 레인 · 2015~2022 와 2023~2026 에서 구조가 안 바뀌었어요). "
    "평균 전이지 하루의 적중이 아니에요."
)

#   개장. 이 시각 전에 적은 것만 사전등록이다.
OPEN_HH, OPEN_MM = 9, 0

V2 = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/universe"


def band(delta_bp: float | None, threshold: float = THRESHOLD_BP) -> str | None:
    """bp 변화 → 세 칸 중 하나. 못 잰 값은 **보합이 아니다**(`None`)."""
    if delta_bp is None:
        return None
    if delta_bp <= -threshold:
        return "down"
    if delta_bp >= threshold:
        return "up"
    return "flat"


#   아침 칸 → 사람이 읽는 말. 화면이 제 손으로 적지 않게 글자로 넘긴다.
STANCE = {"down": "우호", "flat": "중립", "up": "비우호"}


def read_snapshot() -> dict:
    f = OUTDIR / "today_snapshot.json"
    if not f.is_file():
        raise SystemExit(
            f"{f} 가 없다. 먼저 `python scripts/dump_today.py --write` 를 돌려라.\n"
            "  (야간 입력이 없으면 아침 판은 지어낸 판이 된다)"
        )
    return json.loads(f.read_text(encoding="utf-8"))


def read_universe() -> dict | None:
    """레거시 국고 커브. 아침에 **기준선**(전 영업일 종가)을 카드에 박아 두려고 읽는다.
    저녁에 「무엇 대비 움직였나」가 카드 안에 있어야 대사가 된다."""
    try:
        with urllib.request.urlopen(V2, timeout=30) as r:  # noqa: S310
            return json.loads(r.read())
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None


def tenor_of(label: str) -> str:
    return label.split(" ", 1)[1] if " " in label else label


def pick(u: dict | None, tenor: str) -> dict | None:
    if not u:
        return None
    for r in u.get("rows", []):
        if r.get("kind") == "govt" and tenor_of(str(r.get("label", ""))) == tenor:
            return r
    return None


def build(now: dt.datetime) -> dict:
    snap = read_snapshot()
    u = read_universe()

    us10 = next((r for r in snap["overnight"]["rows"] if r["id"] == "us10y"), None)
    us2 = next((r for r in snap["overnight"]["rows"] if r["id"] == "us2y"), None)
    d_us10 = num(us10["delta"], 2) if us10 else None
    side = band(d_us10)

    g10 = pick(u, "10Y")
    g3 = pick(u, "3Y")
    late = (now.hour, now.minute) >= (OPEN_HH, OPEN_MM)

    return {
        "date": now.date().isoformat(),
        "writtenAt": now.isoformat(timespec="seconds"),
        #   ★ 둘을 **따로** 적는다. `prereg` 는 판정 자격이고 `late` 는 사실이다.
        #     하나로 뭉치면 「왜 보류인가」를 화면이 말할 수 없다.
        "late": late,
        "prereg": not late,
        "openAt": f"{OPEN_HH:02d}:{OPEN_MM:02d}",
        "rule": {
            "id": RULE_ID,
            "thresholdBp": THRESHOLD_BP,
            "says": RULE_SAYS,
            "judge": RULE_JUDGE,
            "why": RULE_WHY,
            "inputId": "us10y",
            "judgeId": "govt10y",
        },
        #   아침 칸 — 이것이 전망이다.
        "stance": STANCE.get(side or "", ""),
        "stanceBand": side,
        #   무엇을 보고 적었나.
        "input": {
            "us10yDeltaBp": d_us10,
            "us2yDeltaBp": num(us2["delta"], 2) if us2 else None,
            "asof": snap["overnight"]["asof"],
            "collectedKst": snap["store"]["collectedKst"],
            "source": snap["store"]["table"],
        },
        #   저녁에 「무엇 대비」를 따질 기준선. 레거시가 안 서면 `null` 로 남는다.
        "base": {
            "asof": (u or {}).get("asof"),
            "govt10y": num((g10 or {}).get("now"), 4),
            "govt3y": num((g3 or {}).get("now"), 4),
            "source": "sauron-v2 :8200 /api/universe",
            "why": None if u else "아침에 레거시(:8200)가 응답하지 않아서 기준선을 못 박았어요.",
        },
    }


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--allow-late", action="store_true",
                    help="개장 뒤에도 쓴다. 그 카드는 저녁에 «판정 보류» 로 남는다")
    a = ap.parse_args(argv)

    now = dt.datetime.now().astimezone()
    card = build(now)
    f = CARDS / f"{card['date'].replace('-', '')}.json"

    print(f"  날짜 {card['date']} · 적은 시각 {card['writtenAt']}")
    print(f"  야간 미 10Y Δ {card['input']['us10yDeltaBp']} bp ({card['input']['asof']} 종가 기준)")
    print(f"  아침 칸 → {card['stance'] or '(못 적음)'} [{card['stanceBand']}]")
    print(f"  사전등록 {'예' if card['prereg'] else f'아니오 — {card['openAt']} 뒤에 적었다'}")
    print(f"  기준선 국고 10Y {card['base']['govt10y']} ({card['base']['asof']})")

    if not a.write:
        print("\n  (쓰려면 --write)")
        return 0

    if f.is_file():
        #   ① 한 번 쓰면 안 고친다. 실패가 아니라 **정상**이다 — 아침 작업이 두 번 돌 수 있다.
        print(f"\n  이미 있어요: {f.name} — 고치지 않고 끝냅니다(사전등록은 다시 쓰지 않아요).")
        return 0
    if card["late"] and not a.allow_late:
        print(f"\n  ✗ {card['openAt']} 을 지나서 안 썼어요. 늦게라도 남기려면 --allow-late 예요.")
        print("    (늦은 카드는 파일에 late: true 로 남고 저녁에 채점되지 않아요)")
        return 1
    if card["stanceBand"] is None:
        print("\n  ✗ 야간 미 10Y 변화를 못 읽어서 아침 칸을 못 적어요. 카드를 쓰지 않습니다.")
        print("    (「0」 으로 적으면 중립이라는 전망을 지어내는 셈이에요)")
        return 1

    CARDS.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(card, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(f.read_text(encoding="utf-8"))  # 쓴 뒤 되읽는다
    print(f"\n[쓴 뒤 되읽음] public/data/today_cards/{f.name} "
          f"· 칸 {back['stance']} · 사전등록 {back['prereg']} · 규칙 {back['rule']['id']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
