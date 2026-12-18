"""국고채 **발행 통계** — 「이번 입찰이 셌나 약했나」 → `public/data/issuance.json`.

    python scripts/dump_issuance.py            # 찍어만 본다
    python scripts/dump_issuance.py --write    # 파일을 쓴다

[OWNER 2026-11-10] 「국고채 발행 통계도 **캘린더로** 가야하고」 — 자리는 `cal` 탭이다
(`scan` 이 아니다). 묻는 것이 「오늘 무엇이 있나/있었나」라 달력 쪽이 맞다.

── 원천 한 표 ────────────────────────────────────────────────────────────────
`infomax_API.ktb_auction_result` — 2,191행 · 입찰일 1,021 · 2020-01-06 ~ (실측 2026-11-10)
단위 **억원**. v2 `backend/app/ktb_issuance.py` 와 **같은 표**이고, 거기 적힌 함정을 그대로
물려받는다(만기물이 비는 행은 isin 으로 푼다 · 비경쟁은 행사기간 마지막 날에 귀속).

── ★★★ 구분마다 «실리는 열이 다르다» (실측 최근 1년) ────────────────────────
  경쟁         응찰금액·응찰률·낙찰금리·부분낙찰률 **다 있다** · 기관수 **없다**
  비경쟁Ⅱ·Ⅲ    금액과 **기관수**만 · 응찰률·낙찰금리 **없다**
  매입         입찰금액이 27% 만 · 응찰 쪽 전부 없다
  교환발행·교환매입 거의 빈 칸 · **만기물도 비어 있다**(286/286 · 70/70)
⇒ 한 표에 다 때려 넣고 빈 칸을 0 으로 채우면 **「응찰률 0배」** 같은 거짓이 생긴다.
  그래서 **「응찰 강도」는 경쟁입찰만** 세우고, 나머지는 금액 쪽에서만 센다.
  무엇이 비는지는 `absent` 가 **이름으로** 적는다(`docs/GAPS.md` 의 그 규약).
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "issuance.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

T = "`infomax_API`.`ktb_auction_result`"

#: 응찰 강도를 셀 수 있는 유일한 구분.
COMPETITIVE = "경쟁"
#: 공급 쪽에 세는 구분(= PD 가 받는 것). `dump_flow_pd.PD_KINDS` 와 **같은 셋**이다.
SUPPLY_KINDS = ("경쟁", "비경쟁Ⅱ", "비경쟁Ⅲ(스트립)")

#: 최근 몇 회를 표에 세울까. 한 화면에 드는 수(상자 안에서 구른다).
RECENT = 40


def num(x, digits: int = 2):
    if x is None:
        return None
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    if v != v:  # NaN
        return None
    return round(v, digits)


def build() -> dict:
    import dbro  # type: ignore

    meta = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT 입찰일) d, MIN(입찰일) mn, MAX(입찰일) mx FROM {T}"
    ).iloc[0]
    asof = str(meta["mx"])
    year = asof[:4]

    #   ① 최근 경쟁입찰 — 응찰 강도가 **있는** 줄만.
    rec = dbro.query(
        f"SELECT 입찰일, 만기물, 종목명, 입찰금액, 응찰금액, 응찰률, 낙찰금리, "
        f"       최저낙찰금리, 최고낙찰금리, 부분낙찰률 "
        f"FROM {T} WHERE 구분 = :k ORDER BY 입찰일 DESC, sn DESC LIMIT :n",
        {"k": COMPETITIVE, "n": RECENT},
    )
    recent = [
        {
            "date": str(r["입찰일"]),
            "tenor": None if r["만기물"] is None else str(r["만기물"]),
            "name": str(r["종목명"]),
            "offered": num(r["입찰금액"], 0),
            "bid": num(r["응찰금액"], 0),
            #   응찰률은 저쪽이 **%** 로 준다(303.0 = 3.03배). 배수로 바꾸지 않는다 —
            #   바꾸면 저쪽 화면과 수가 갈린다.
            "bidToCover": num(r["응찰률"], 1),
            "stopYield": num(r["낙찰금리"], 3),
            "lowYield": num(r["최저낙찰금리"], 3),
            "highYield": num(r["최고낙찰금리"], 3),
            #   ★ 부분낙찰률 = **꼬리에서 얼마나 잘렸나**. 100 이면 그 가격에 다 받았다.
            "partial": num(r["부분낙찰률"], 1),
        }
        for _, r in rec.iterrows()
    ]

    #   ② 올해 만기물별 공급(억원) — 경쟁 + 비경쟁Ⅱ·Ⅲ.
    kinds = ", ".join(f"'{k}'" for k in SUPPLY_KINDS)
    by = dbro.query(
        f"SELECT 만기물 t, SUM(낙찰금액) amt, COUNT(*) n FROM {T} "
        f"WHERE 구분 IN ({kinds}) AND LEFT(입찰일, 4) = :y "
        f"GROUP BY 만기물 ORDER BY amt DESC",
        {"y": year},
    )
    by_tenor = [
        {
            "tenor": "(만기물 없음)" if r["t"] is None else str(r["t"]),
            "amount": num(r["amt"], 0),
            "times": int(r["n"]),
        }
        for _, r in by.iterrows()
    ]

    #   ③ 구분별 — 회수와 금액(「무엇이 얼마나 돌았나」).
    kq = dbro.query(
        f"SELECT 구분 k, COUNT(*) n, SUM(낙찰금액) amt FROM {T} "
        f"WHERE LEFT(입찰일, 4) = :y GROUP BY 구분 ORDER BY n DESC",
        {"y": year},
    )
    by_kind = [
        {"kind": str(r["k"]), "times": int(r["n"]), "amount": num(r["amt"], 0)}
        for _, r in kq.iterrows()
    ]

    #   ④ **무엇이 비어 있나** — 구분마다 다르다. 이름으로 적는다(수를 0 으로 안 메운다).
    absent = [
        {
            "id": "issuance.noncomp.strength",
            "label": "비경쟁의 응찰 강도",
            "reason": "비경쟁Ⅱ·Ⅲ 는 응찰금액·응찰률·낙찰금리가 원천에 **없어요**(최근 1년 0%). "
            "금액과 기관수만 와요 — 그래서 응찰 강도 표는 **경쟁입찰만** 세워요.",
        },
        {
            "id": "issuance.exchange.tenor",
            "label": "교환 입찰의 만기물",
            "reason": "교환발행·교환매입은 만기물이 **전부 비어 있어요**(286/286 · 70/70). "
            "종목코드로 풀어야 하는데 이 판은 아직 안 풀어요 — 만기물 표에서 "
            "「(만기물 없음)」으로 서요.",
        },
        {
            "id": "issuance.comp.participants",
            "label": "경쟁입찰의 기관수",
            "reason": "경쟁입찰에는 기관수가 **안 와요**(최근 1년 0%). 비경쟁에는 와요.",
        },
    ]

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        "asof": asof,
        "unit": "억원",
        "year": year,
        "source": {
            "table": "infomax_API.ktb_auction_result",
            "rows": int(meta["n"]),
            "dates": int(meta["d"]),
            "min": str(meta["mn"]),
            "max": asof,
        },
        "recent": recent,
        "byTenor": by_tenor,
        "byKind": by_kind,
        "absent": absent,
    }


def main(argv: list[str]) -> int:
    d = build()
    s = d["source"]
    print(f"  원천 {s['table']} · 행 {s['rows']:,} · 입찰일 {s['dates']:,} · {s['min']} ~ {s['max']}")
    print(f"  올해 {d['year']} · 단위 {d['unit']}")
    print(f"\n  구분별 ({d['year']}):")
    for k in d["byKind"]:
        print(f"    {k['kind']:14s} {k['times']:>4}회 · {k['amount']:>12,.0f}")
    print(f"\n  만기물별 공급 ({d['year']}):")
    for t in d["byTenor"]:
        print(f"    {t['tenor']:14s} {t['times']:>4}회 · {t['amount']:>12,.0f}")
    print(f"\n  최근 경쟁입찰 넷:")
    for r in d["recent"][:4]:
        print(f"    {r['date']}  {str(r['tenor']):>4s}년  {r['name']:<22s} "
              f"입찰 {r['offered']:>7,.0f} · 응찰률 {r['bidToCover']:>6.1f}% · "
              f"낙찰 {r['stopYield']} · 부분 {r['partial']}%")
    for a in d["absent"]:
        print(f"  ⛔ {a['id']}: {a['label']}")

    if "--write" in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_bytes(json.dumps(d, ensure_ascii=False, indent=1).encode("utf-8"))
        print(f"\n[썼다] {OUT.relative_to(WEB)} · {OUT.stat().st_size / 1024:.0f}KB")
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
