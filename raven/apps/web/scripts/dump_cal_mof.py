"""CALENDAR 기재부 — 테너별 지표·선매출 수급 · 앞날 입찰 · 종목별 상장잔액
→ `public/data/cal_mof.json`.

    python scripts/dump_cal_mof.py            # 찍어만 본다
    python scripts/dump_cal_mof.py --write    # 파일을 쓴다

[OWNER 2026-11-26 D4] 「Auction demand by tenor (입찰수급 2Y-50Y), forward auction schedule
(국채_입찰), issuance info and outstanding by issue -> CALENDAR MOF」.

── ★★★ 「입찰수급」은 **입찰 표가 아니다** (실측 2026-11-26) ────────────────────
과제문은 이것을 「auction demand by tenor」라 적었는데, 열어 보니 **매일 두 줄**이 서는
일별 표다: 테너마다 그날의 **지표 종목**과 **선매출 종목**에 대해 투자자 열 열이 찬다
(금융투자·보험·자산운용·은행·기타금융·기금공제·국가지자체·기타법인·개인·외국인).
입찰 결과 열(응찰율·부분낙찰율·낙찰금리)은 **입찰이 있는 날만** 찬다 — 보통 날은 빈다.
  실측 `입찰수급_3년`: 일자당 2줄 · 2020-01-07~2026-11-25 · 2,205행 ·
  2026-11-25 의 응찰율·부분낙찰율·낙찰금리 **전부 빈 칸**.
⇒ ① 박자는 **daily** 다(등록부의 `event` 는 내가 손으로 잘못 적은 것이고 이 판에서 고쳤다).
  ② 빈 입찰 열을 0 으로 메우면 **「응찰률 0배」** 같은 거짓이 생긴다(`dump_issuance` 머리말의
     그 함정). 이 덤프는 **입찰이 있는 날의 줄만** `auctions` 에 담고 나머지는 `flow` 에 담는다.
  ③ 그래서 이 표의 값은 **「지표물에 누가 들어왔나」**다 — `flow_daily`(주체별 전체)와
     달리 **그날의 지표·선매출 두 종목**에 좁혀진 수급이다. 겹치지 않는다.

── 앞날 입찰은 **이틀치뿐**이다 ────────────────────────────────────────────────
실측 2026-11-26: `국채_입찰` 에서 `입찰일 >= 오늘` 인 줄이 **4줄(이틀)**이고 전부 비경쟁이다.
경쟁입찰 공고는 들어오는 날에만 붙으므로 **「다음 달 일정표」로 쓸 수 없다** — 달력 화면은
이 블록을 「확정된 앞날」로만 세우고, 월 단위 계획은 기재부 발행계획(원천 없음)이 필요하다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "cal_mof.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

#   테너별 표. 열 이름에 테너가 박혀 있다(`지표_3년`).
TENORS = ["2년", "3년", "5년", "10년", "20년", "30년", "50년"]
INVESTORS = ["금융투자", "보험", "자산운용", "은행", "기타금융", "기금공제",
             "국가지자체", "기타법인", "개인", "외국인"]
#   입찰 결과 열 — **있는 날만** 찬다.
RESULT = ["발행예정액", "낙찰금액", "낙찰금리", "응찰금액", "응찰율", "부분낙찰율",
          "응찰금리하", "응찰금리상"]

#   정부예금(TGA 유사) — ECOS **103Y002**(한국은행 대차대조표) / **BCAA213** 「중앙정부예금」.
#   ★★★ **왜 여기인가** [OWNER_RULES CALENDAR · lane-d S-1]. 승인 목업의 「Government
#     Deposits at BOK」 판이 못 지어진 까닭은 그 계열이 거시 스냅샷이 읽는 ECOS 경로
#     (`store_clean/ecos.parquet`)에 **없기** 때문이다(실측 2026-12-02: 그 parquet 의
#     `STAT_CODE` 는 여섯 — `901Y009`·`301Y013`·`817Y002`·`802Y001`·`191Y001`·`102Y001`).
#     있는 자리는 **MySQL `ecos.series`** 하나이고, 그 자리를 읽는 덤프가 이 파일이다.
#   ⛔⛔ **월간을 주간으로 보간하지 않는다.** 원천은 **월말잔**이다(실측 2026-12-02:
#     `cycle='M'` · 201행 · 201001~202609 · 십억원 · 빈 값 0 · 최신 3,123.2십억원 =
#     3.12조). 목업은 「weekly, about 2 years」를 그렸지만 **없는 점을 지어내면 「그 주에
#     그만큼이었다」로 읽힌다** — 일별 수급에서 캔들을 포기한 것과 같은 까닭이다
#     (CLAUDE.md 「차팅 자리는 장중만이 아니다」). ⇒ 월말 점만 담고 **박자를 적어서** 넘긴다.
#   ⚠ 단위를 **적어서** 넘긴다 — 명세 §0.3 의 ⚠(「이 덤프는 `forward`·`recent`·`auctions`
#     에 단위를 안 적는다」)가 이 자리의 교훈이다. 환산은 읽는 쪽이 한다.
GOV_STAT, GOV_ITEM = "103Y002", "BCAA213"
GOV_MONTHS = 180   # 15년치 월말 점. 원천이 201점이라 거의 전부다.

WIN = 40        # 수급 창(거래일) — `dump_flow_lending.WIN_DATE` 와 같은 수
AUCTIONS = 12   # 테너마다 최근 입찰 몇 회
RECENT = 24     # 발행정보 몇 줄


def num(x, nd: int = 1):
    if x is None:
        return None
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    if v != v:
        return None
    return round(v, nd)


def s_or_none(x):
    if x is None:
        return None
    s = str(x).strip()
    return s or None


def tenor_block(dbro, t: str) -> dict:
    tbl = f"`infomax`.`입찰수급_{t}`"
    inv = ", ".join(f"`{c}`" for c in INVESTORS)
    res = ", ".join(f"`{c}`" for c in RESULT)
    days = [str(x)[:10] for x in dbro.query(
        f"SELECT DISTINCT 일자 d FROM {tbl} ORDER BY d DESC LIMIT :k",  # noqa: S608
        {"k": WIN})["d"]]
    lo = days[-1] if days else None
    df = dbro.query(
        f"SELECT 일자 d, 종목코드 c, 종목구분 k, 종목명 nm, {inv}, {res} "  # noqa: S608
        f"FROM {tbl} WHERE 일자 >= :lo ORDER BY 일자, 종목구분", {"lo": lo})

    flow, auctions = [], []
    for _, r in df.iterrows():
        row = {"date": str(r["d"])[:10], "code": s_or_none(r["c"]),
               "kind": s_or_none(r["k"]), "name": s_or_none(r["nm"]),
               "net": [num(r[c], 0) for c in INVESTORS]}
        flow.append(row)
        #   입찰 결과가 **하나라도** 든 줄만 입찰로 센다. 전부 빈 줄은 보통 날이다.
        if any(num(r[c], 3) is not None for c in RESULT):
            auctions.append({**{"date": row["date"], "code": row["code"],
                                "name": row["name"]},
                             **{c: num(r[c], 3) for c in RESULT}})

    meta = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT 일자) nd, MIN(일자) mn, MAX(일자) mx FROM {tbl}"  # noqa: S608
    ).iloc[0]
    return {
        "tenor": t,
        "table": f"infomax.입찰수급_{t}",
        "asof": days[0] if days else None,
        "from": lo,
        "rows": int(meta["n"]), "dates": int(meta["nd"]),
        "min": str(meta["mn"])[:10], "max": str(meta["mx"])[:10],
        "flow": flow,
        "auctions": auctions[-AUCTIONS:],
    }


def gov_deposit(dbro) -> dict | None:
    """ECOS 103Y002/BCAA213 중앙정부예금 — **월간 말잔**. 못 받으면 `None`.

    ★★★ **`None` 이 답이다 — 0 이 아니다.** 화면은 `None` 을 받으면 **표준 빈 상태**로
      서고(`cal.moef.tga` 의 `Absent`), 0 을 그리면 「정부예금이 0 이다」라는 거짓이 된다.
      이 리포의 「0 과 «아직 못 잰다» 를 섞지 않는다」가 그것이다.
    ⚠ **질의가 터져도 이 블록만 비운다.** 바퀴째 죽이면 `cal_mof.json` 이 아예 안 쓰이고
      **판 넷이 다 묵은 값으로** 선다 — 한 판을 비우는 것보다 나쁘다. 예약 덤프가
      22:45·08:45 에 **본 체크아웃에서** 돌므로 그 차이가 오너에게 그대로 보인다.
    """
    try:
        df = dbro.query(
            "SELECT time t, value v, unit_name u FROM `ecos`.`series` "
            "WHERE stat_code = :s AND item_code1 = :i AND cycle = 'M' "
            "AND value IS NOT NULL ORDER BY time DESC LIMIT :n",
            {"s": GOV_STAT, "i": GOV_ITEM, "n": GOV_MONTHS})
    except Exception as exc:  # noqa: BLE001 — 한 블록의 실패는 바퀴의 실패가 아니다
        print(f"  [!] 정부예금 질의 실패 — 이 블록만 비운다: {exc.__class__.__name__}")
        return None
    rows = [{"ym": str(r["t"])[:6], "bn": num(r["v"], 1)} for _, r in df.iterrows()]
    rows = [r for r in rows if r["bn"] is not None and len(r["ym"]) == 6][::-1]
    if not rows:
        return None
    #   단위를 **읽어서** 넘긴다. 원천이 단위를 바꾸면 읽는 쪽이 그것을 보고 환산을
    #   멈춘다(`lib/calendar.ts::mofExtras` 가 「십억원」이 아니면 블록을 버린다) —
    #   조용히 1,000배 틀린 수를 그리는 것보다 **빈 판**이 낫다.
    units = sorted({s_or_none(r["u"]) for _, r in df.iterrows()} - {None})
    return {
        "table": f"ecos.series {GOV_STAT}/{GOV_ITEM} 중앙정부예금",
        "cadence": "monthly",
        "unit": units[0] if len(units) == 1 else None,
        "asof": f"{rows[-1]['ym'][:4]}-{rows[-1]['ym'][4:]}",
        "monthly": rows,
    }


def build() -> dict:
    import dbro  # type: ignore

    tenors = [tenor_block(dbro, t) for t in TENORS]

    #   앞날 입찰 — **확정된 것만**. 머리말 참고(이틀치뿐이다).
    fwd = dbro.query(
        "SELECT 입찰일 d, 표준코드 c, 종목명 nm, 만기 t, 구분 k, 발행예정액 amt "
        "FROM `infomax`.`국채_입찰` WHERE 입찰일 >= CURDATE() ORDER BY 입찰일, 구분")
    forward = [{"date": str(r["d"])[:10], "code": s_or_none(r["c"]),
                "name": s_or_none(r["nm"]), "tenor": s_or_none(r["t"]),
                "kind": s_or_none(r["k"]), "planned": num(r["amt"], 0)}
               for _, r in fwd.iterrows()]

    #   최근 입찰(결과 있는 것) — `issuance.json` 은 `ktb_auction_result` 를 보고 이쪽은
    #   `국채_입찰` 을 본다. **다른 표**이고 상장잔액·회차가 이쪽에만 있다.
    rec = dbro.query(
        "SELECT 입찰일 d, 표준코드 c, 종목명 nm, 만기 t, 구분 k, 회차 r, 발행예정액 plan, "
        "낙찰금액 won, 상장잔액 bal, 낙찰금리 y, 응찰율 btc, 부분낙찰율 part "
        "FROM `infomax`.`국채_입찰` WHERE 입찰일 < CURDATE() AND 낙찰금액 IS NOT NULL "
        "ORDER BY 입찰일 DESC LIMIT :n", {"n": RECENT})
    recent = [{"date": str(r["d"])[:10], "code": s_or_none(r["c"]),
               "name": s_or_none(r["nm"]), "tenor": s_or_none(r["t"]),
               "kind": s_or_none(r["k"]), "round": s_or_none(r["r"]),
               "planned": num(r["plan"], 0), "won": num(r["won"], 0),
               "outstanding": num(r["bal"], 0), "stopYield": num(r["y"], 3),
               "bidToCover": num(r["btc"], 1), "partial": num(r["part"], 1)}
              for _, r in rec.iterrows()]

    #   발행정보 — 종목의 **제원**(표면이율·이자지급기간). 날짜로 재는 표가 아니다.
    ii = dbro.query(
        "SELECT 표준코드 c, 종목명 nm, 발행일 d, 만기일 m, 표면이율 cpn, 선매출일 pre, "
        "이자지급기간 per, 인포맥스소분류 sub FROM `infomax`.`국채_발행정보` "
        "ORDER BY 발행일 DESC LIMIT :n", {"n": RECENT})
    issue_info = [{"code": s_or_none(r["c"]), "name": s_or_none(r["nm"]),
                   "issued": str(r["d"])[:10], "maturity": str(r["m"])[:10],
                   "coupon": num(r["cpn"], 3), "preSale": str(r["pre"])[:10],
                   "period": s_or_none(r["per"]), "sub": s_or_none(r["sub"])}
                  for _, r in ii.iterrows()]

    #   종목별 상장잔액 — `ktb_redemption.json` 은 **테너별 만기 상환**을 보고 이쪽은
    #   **종목별 잔액**을 본다. 같은 표에서 다른 축을 보는 것이라 겹치지 않는다.
    ob_asof = str(dbro.query(
        "SELECT MAX(일자) d FROM `infomax`.`국고통_상장잔액`").iloc[0]["d"])[:10]
    ob = dbro.query(
        "SELECT 종목코드 c, 상장잔액 v FROM `infomax`.`국고통_상장잔액` WHERE 일자 = :a "
        "ORDER BY 상장잔액 DESC", {"a": ob_asof})
    outstanding = {"asof": ob_asof, "unit": "원천 단위 그대로(만원)",
                   "codes": len(ob),
                   "rows": [{"code": s_or_none(r["c"]), "outstanding": num(r["v"], 0)}
                            for _, r in ob.iterrows()]}

    gov = gov_deposit(dbro)

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        #   ★ 블록마다 제 기준일. 묶지 않는다.
        "asof": {"flow": max((t["asof"] or "") for t in tenors),
                 "outstanding": ob_asof,
                 "auction": recent[0]["date"] if recent else None},
        "investors": INVESTORS,
        "tenors": tenors,
        "forward": forward,
        "recent": recent,
        "issueInfo": issue_info,
        "outstanding": outstanding,
        #   ★ `None` 이면 화면이 **빈 상태**로 선다(위 머리말). 열쇠는 늘 있다.
        "govDeposit": gov,
        "absent": [
            {"id": "cal_mof.forward.month",
             "label": "다음 달 발행계획",
             "reason": "`국채_입찰` 의 앞날 줄은 **이틀치**예요(실측 2026-11-26: 4줄, 전부 "
                       "비경쟁). 경쟁입찰은 공고가 붙는 날 들어와요 — 월 단위 계획표는 "
                       "원천에 **없어요**."},
            {"id": "cal_mof.ipchal.result",
             "label": "보통 날의 입찰 결과 열",
             "reason": "`입찰수급_*` 의 응찰율·부분낙찰율·낙찰금리는 **입찰이 있는 날만** "
                       "차요. 보통 날은 비어 있고, 0 으로 메우면 「응찰률 0배」 같은 거짓이 "
                       "생겨요 — 그래서 결과가 든 줄만 `auctions` 에 담아요."},
        ],
    }


def main(argv: list[str]) -> int:
    d = build()
    print(f"  기준일 — 수급 {d['asof']['flow']} · 상장잔액 {d['asof']['outstanding']} · "
          f"최근 입찰 {d['asof']['auction']}")
    print("\n  테너별 입찰수급:")
    for t in d["tenors"]:
        print(f"    {t['tenor']:>4s}  행 {t['rows']:>6,} · 날짜 {t['dates']:>5,} · "
              f"{t['min']} ~ {t['max']} · 창 {len(t['flow']):>3}줄 · 입찰 {len(t['auctions'])}회")
    print(f"\n  앞날 입찰 {len(d['forward'])}줄:")
    for f in d["forward"]:
        print(f"    {f['date']}  {f['tenor']:>3s}년  {f['name']:<24s} {f['kind']}")
    print(f"\n  최근 입찰 넷 ({len(d['recent'])}줄 중):")
    for r in d["recent"][:4]:
        print(f"    {r['date']}  {str(r['tenor']):>3s}년 {str(r['name'])[:24]:<24s} "
              f"낙찰 {r['won']:>9,.0f} · 금리 {r['stopYield']} · 응찰 {r['bidToCover']}")
    o = d["outstanding"]
    print(f"\n  종목별 상장잔액 {o['asof']} · 종목 {o['codes']} · "
          f"상위 {o['rows'][0]['code']} {o['rows'][0]['outstanding']:,.0f}")
    print(f"  발행정보 {len(d['issueInfo'])}줄 · 최근 {d['issueInfo'][0]['name']}")
    g = d["govDeposit"]
    if g is None:
        print("  정부예금 — **못 받았다**(블록 None · 화면은 빈 상태로 선다)")
    else:
        print(f"  정부예금 {g['cadence']} · 단위 {g['unit']} · {len(g['monthly'])}점 · "
              f"{g['monthly'][0]['ym']}~{g['monthly'][-1]['ym']} · 최신 {g['asof']} "
              f"{g['monthly'][-1]['bn']:,.1f}")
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
