"""국고채 **상환 · 매입 · 순발행** — 테너별 → `public/data/ktb_redemption.json`.

    python scripts/dump_ktb_redemption.py            # 찍어만 본다
    python scripts/dump_ktb_redemption.py --write    # 파일을 쓴다

[OWNER 2026-11-24] 「net issuance must not overstate … If buybacks can be attributed to
tenors for retired issues, do so and say what share stays unattributed … Reconcile
issuance against the auction source」.

── 원천 **둘** ───────────────────────────────────────────────────────────────
`infomax.국고통_상장잔액`   `일자,종목코드,상장잔액` · 910,053행 · 2005-09-20 ~
`infomax.국채_발행정보`      `표준코드,발행일,만기일,인포맥스소분류` · 493행
기존 읽기 전용 `dbro` 로 붙는다(**새 자격 증명 없음**).

★★★ **테너를 추정하지 않는다 — 표에 적혀 있다.** 첫 판(2026-11-24 오전)은 ISIN 에서 못
  읽어 «살아 있던 기간»을 표준 테너로 밀었다. 그 자는 **살아 있는 종목에 안 먹혀**(수명이
  아직 안 끝났다) 매입을 테너에 못 매겼고, 그래서 순발행이 매입만큼 커 보였다.
  ⇒ `국채_발행정보` 의 `인포맥스소분류`(`3Y`·`10Y`·`물가연동국채`)가 **그 값 자체**다.
    실측 2026-11-24: 잔액표의 `KR1035%` **169종목을 169개 다 덮는다**(못 덮는 것 0).

★★★ **단위는 만원이다.** 실측으로 맞췄다: 최근일 `KR1035%` 합이 128,068,918,420 이고
  이것이 **1,280조원**(국고채 잔액의 크기)이다 ⇒ 1 억원 = 10,000. 확인 하나 더 —
  2026-11-17 에 `KR103503GG60` 이 `+110,000,000`(= **11,000억원**) 늘었고 그날이 11-16
  국고 10년 **11,000억** 입찰의 결제일이다.

── 네 수 ────────────────────────────────────────────────────────────────────
  입찰발행  `ktb_auction_result` 의 경쟁 + 비경쟁Ⅱ + 비경쟁Ⅲ (테너는 `만기물`)
  교환발행  같은 표의 `교환발행`. **`만기물` 이 비어 있지만 `isin` 이 있다** ⇒ 테너를
            `국채_발행정보` 로 푼다(실측 2026-11-24: isin 없는 줄 0 · 못 푼 줄 0).
  상환      그 해에 상장잔액에서 **줄이 사라진** 종목의 마지막 잔액
  매입      그 해 상장잔액의 **음의 변화**(바이백 + 교환매입)
  순        입찰발행 + 교환발행 − 상환 − 매입

★★★ **항등식** — 테너 줄을 다 더한 순은 **올해 총잔액의 변화 + 미결제**와 같다.
  미결제는 낙찰은 됐는데 아직 상장잔액에 안 잡힌 양이고, 그것이 두 자(입찰 ↔ 잔액)의
  **유일한 차이**다. 실측 2026-11-24: 983,378 = 974,118 + 9,260 — 어긋남 0.
  ⇒ 안 맞으면 덤프가 **터진다**(파일을 안 쓴다). 조용히 틀린 수를 내보내지 않는다.

★★★ **상환을 「만기일이 그 해」로 세면 안 된다** — 발행과 매입은 **표의 날짜**로 세는데
  상환만 만기일로 세면 셋이 안 맞는다. 실측 2026-11-24: 2025-12-10 만기인 두 종목
  (3Y 126,560 · 10Y 111,960)이 잔액표에 **2026-01-30 까지 남아 있다가** 빠져서
  순발행이 **238,520억 과대**로 나왔다. 만기해가 다른 줄은 `lateDrop` 으로 세어 적는다.
★★★ 그래서 덤프가 **스스로 검산한다**(`tieOut`): 순발행 ≡ 올해 총잔액의 변화.
  어긋나면 어딘가 새는 것이고, 그 수를 파일과 화면이 같이 들고 다닌다.

★ 셋이 **같은 자**에서 나오므로 서로 뺄 수 있다. 입찰 원천(`ktb_auction_result`)과는
  기준이 달라(입찰일 ↔ 결제일 · 교환 포함 여부) **대사만** 하고 섞지 않는다 — 아래 ⑤.

★ **국고채만 센다**(`KR1035%`). `KR31%` 는 통안증권, `KRC0%` 는 국민주택채권·스트립이다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "ktb_redemption.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

BAL = "`infomax`.`국고통_상장잔액`"
INFO = "`infomax`.`국채_발행정보`"
AUC = "`infomax_API`.`ktb_auction_result`"
#: 국고채 ISIN 접두 — 통안(KR31)·국민주택(KRC0)은 안 센다.
KTB = "KR1035"
#: 상장잔액 1 = 1만원 ⇒ 억원으로 바꾸는 나눗수(머리글 ★★★).
PER_EOK = 10_000.0
#: 입찰 원천에서 **공급으로 세는 구분** — `dump_issuance.py::SUPPLY_KINDS` 와 같은 셋.
SUPPLY_KINDS = ("경쟁", "비경쟁Ⅱ", "비경쟁Ⅲ(스트립)")
#: 잔액은 늘리는데 위 셋에 **없는** 구분. 대사에서 이름으로 댄다.
EXCHANGE_KIND = "교환발행"


def tenor_of(cls) -> str | None:
    """`인포맥스소분류` → `issuance.json` 과 **같은 테너 글자**. 모르면 `None`."""
    if cls is None:
        return None
    c = str(cls).strip()
    if c.endswith("Y") and c[:-1].isdigit():
        return c[:-1]
    if c == "물가연동국채":
        return "물가"
    return None


def _kinds_sql() -> str:
    """`구분` 묶음을 SQL 목록으로. 발행에 세는 네 가지다 — 한 곳에서 짓는다."""
    return "(" + ",".join(f"'{k}'" for k in (*SUPPLY_KINDS, EXCHANGE_KIND)) + ")"


def _num(t: str) -> int:
    return int(t) if t.isdigit() else 999


def build() -> dict:
    import dbro

    today = dt.date.today()
    year = str(today.year)

    span = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT 종목코드) nc, "
        f"DATE(MIN(일자)) mn, DATE(MAX(일자)) mx FROM {BAL}").iloc[0]
    asof = str(span["mx"])

    info = dbro.query(f"SELECT 표준코드 code, DATE(만기일) mat, 인포맥스소분류 cls FROM {INFO}")
    ten = {str(r["code"]): tenor_of(r["cls"]) for _, r in info.iterrows()}
    mat = {str(r["code"]): str(r["mat"]) for _, r in info.iterrows()}

    #   한 해 + 그 앞 한 달. 앞 달이 있어야 1월 첫 변화를 **변화로** 센다.
    flow = dbro.query(
        f"SELECT 일자, 종목코드 code, 상장잔액 bal FROM {BAL} "
        f"WHERE 종목코드 LIKE '{KTB}%' AND 일자 >= '{int(year) - 1}-12-01' "
        f"ORDER BY 종목코드, 일자")
    flow["d"] = flow.groupby("code")["bal"].diff()
    cur = flow[flow["일자"] >= f"{year}-01-01"]

    #   종목마다 **마지막으로 보인 날과 그날 잔액** — 만기 상환을 그걸로 센다.
    last = (flow.sort_values("일자").groupby("code").tail(1)
            .set_index("code")[["일자", "bal"]])

    rows: dict[str, dict] = {}
    unknown = {"codes": 0, "gross": 0.0, "redeem": 0.0, "buy": 0.0,
               "auction": 0.0, "exchange": 0.0}

    def bucket(code: str) -> dict:
        t = ten.get(code)
        if t is None:
            return unknown
        return rows.setdefault(t, {"tenor": t, "gross": 0.0, "redeem": 0.0,
                                  "buy": 0.0, "auction": 0.0, "exchange": 0.0})

    def bucket_t(t: str | None) -> dict:
        """테너 글자로 바로 집는다 — 입찰 원천은 종목코드가 아니라 `만기물` 을 준다."""
        if t is None:
            return unknown
        return rows.setdefault(t, {"tenor": t, "gross": 0.0, "redeem": 0.0,
                                  "buy": 0.0, "auction": 0.0, "exchange": 0.0})

    #   종목별 상장증가 — 미결제 내역(⑥)이 이걸 입찰과 견준다.
    gross_by_code: dict[str, float] = {}
    for code, g in cur.groupby("code"):
        b = bucket(str(code))
        up = float(g[g["d"] > 0]["d"].sum()) / PER_EOK
        new = float(g[g["d"].isna()]["bal"].sum()) / PER_EOK
        dn = -float(g[g["d"] < 0]["d"].sum()) / PER_EOK
        gross_by_code[str(code)] = up + new
        b["gross"] += up + new
        b["buy"] += dn
        if b is unknown and (up + new + dn) > 0:
            unknown["codes"] += 1

    #   상환 — **올해 줄이 사라진** 종목(만기해가 아니라 **표의 날짜**다 · 머리글 ★★★).
    late = {"codes": 0, "eok": 0.0}
    for code, r in last.iterrows():
        c = str(code)
        day = str(r["일자"])[:10]
        if day >= asof or day[:4] != year:
            continue  # 아직 살아 있거나 다른 해에 사라졌다
        amount = float(r["bal"] or 0.0) / PER_EOK
        if amount <= 0:
            continue
        bucket(c)["redeem"] += amount
        m = mat.get(c)
        if m is None or not m.startswith(year):
            #   만기는 다른 해인데 표에서는 올해 빠졌다 — 표가 늦게 지운 것이다.
            late["codes"] += 1
            late["eok"] += amount

    #   ⑤ 입찰 원천 — **테너별로** 센다. 교환발행은 `만기물` 이 비어 `isin` 으로 푼다.
    auc = dbro.query(
        f"SELECT 구분 k, 만기물 t, isin, SUM(낙찰금액) s FROM {AUC} "
        f"WHERE YEAR(입찰일) = {year} GROUP BY 구분, 만기물, isin")
    #   종목별 낙찰과 첫 입찰일 — 미결제 내역(⑥)의 한쪽 다리다.
    by_isin = dbro.query(
        f"SELECT isin, SUM(낙찰금액) s, DATE(MIN(입찰일)) d0 FROM {AUC} "
        f"WHERE YEAR(입찰일) = {year} AND 구분 IN {_kinds_sql()} "
        f"AND isin IS NOT NULL AND isin <> '' GROUP BY isin")
    no_isin = dbro.query(
        f"SELECT COALESCE(SUM(낙찰금액), 0) s, COUNT(*) n FROM {AUC} "
        f"WHERE YEAR(입찰일) = {year} AND 구분 IN {_kinds_sql()} "
        f"AND (isin IS NULL OR isin = '')").iloc[0]

    sup = exch = 0.0
    exch_unmapped = 0.0
    for _, r in auc.iterrows():
        k, amt = str(r["k"]), float(r["s"] or 0.0)
        if k in SUPPLY_KINDS:
            t = None if r["t"] is None else str(r["t"])
            bucket_t(t)["auction"] += amt
            sup += amt
        elif k == EXCHANGE_KIND:
            t = ten.get(str(r["isin"])) if r["isin"] is not None else None
            if t is None:
                exch_unmapped += amt
            bucket_t(t)["exchange"] += amt
            exch += amt
    byTenor = []
    for g in sorted(rows.values(), key=lambda x: _num(x["tenor"])):
        issue = g["auction"] + g["exchange"]
        byTenor.append({
            "tenor": g["tenor"],
            "auctionEok": round(g["auction"], 1),
            "exchangeEok": round(g["exchange"], 1),
            "issuanceEok": round(issue, 1),
            "redeemEok": round(g["redeem"], 1),
            "buybackEok": round(g["buy"], 1),
            "netEok": round(issue - g["redeem"] - g["buy"], 1),
            #   잔액으로 되짚은 발행 — 대사용이고 화면은 안 쓴다.
            "balanceGrossEok": round(g["gross"], 1),
        })

    def _sum(key: str) -> float:
        return round(sum(x[key] for x in byTenor), 1)

    total = {
        "auctionEok": _sum("auctionEok"),
        "exchangeEok": _sum("exchangeEok"),
        "issuanceEok": _sum("issuanceEok"),
        "redeemEok": _sum("redeemEok"),
        "buybackEok": _sum("buybackEok"),
        "netEok": _sum("netEok"),
        "balanceGrossEok": round(_sum("balanceGrossEok") + unknown["gross"], 1),
    }
    attributed = _sum("buybackEok")
    whole = attributed + unknown["buy"]
    total["buybackAttributedPct"] = (
        100.0 if whole == 0 else round(attributed / whole * 100.0, 1))
    total["exchangeAttributedPct"] = (
        100.0 if exch == 0 else round((exch - exch_unmapped) / exch * 100.0, 1))

    #   ★★★ **검산** — 순발행은 올해 총잔액의 변화와 **같아야** 한다.
    ends = dbro.query(
        f"SELECT SUM(상장잔액)/{PER_EOK} eok FROM {BAL} "
        f"WHERE 종목코드 LIKE '{KTB}%' AND 일자 = "
        f"(SELECT MAX(일자) FROM {BAL} WHERE 일자 < '{year}-01-01')").iloc[0]
    now = dbro.query(
        f"SELECT SUM(상장잔액)/{PER_EOK} eok FROM {BAL} "
        f"WHERE 종목코드 LIKE '{KTB}%' AND 일자 = '{asof}'").iloc[0]
    tie = round(float(now["eok"]) - float(ends["eok"]), 1)

    unsettled = round(sup + exch - total["balanceGrossEok"], 1)
    #   ⑥ **미결제 내역** — 종목마다 「낙찰 − 상장증가」. 화면이 큰 것 둘을 읽는다.
    #     ★★★ 손으로 적지 마라 — 입찰이 한 번 더 돌면 그 수가 바뀐다(2026-11-24 에
    #       ⓘ 에 +23,000 을 글자로 박았고 다음 회차에 바로 낡았다).
    #     ⚠ 이 목록은 **안 닫힌다** — isin 없이 실린 낙찰이 있어서다. 그 양을
    #       `unattributedEok` 로 **같이 내보내** 화면이 한계를 말할 수 있게 한다.
    items = []
    for _, r in by_isin.iterrows():
        code = str(r["isin"])
        awarded = float(r["s"] or 0.0)
        listed = gross_by_code.get(code, 0.0)
        diff = round(awarded - listed, 1)
        if abs(diff) < 1.0:
            continue
        items.append({
            "code": code,
            "firstAuction": str(r["d0"]),
            "awardedEok": round(awarded, 1),
            "listedEok": round(listed, 1),
            "diffEok": diff,
            "tenor": ten.get(code),
        })
    items.sort(key=lambda x: -abs(x["diffEok"]))

    recon = {
        "auctionSupplyEok": round(sup, 1),
        "auctionExchangeEok": round(exch, 1),
        "balanceGrossEok": total["balanceGrossEok"],
        #   낙찰은 됐는데 아직 상장잔액에 안 잡힌 양. **두 자의 유일한 차이**다.
        "unsettledEok": unsettled,
        #   그 수가 **순액**임을 화면이 말할 수 있게 하는 내역. 부호가 섞여 있다.
        "unsettledItems": items,
        #   종목을 못 매긴 낙찰 — 이것 때문에 위 목록은 미결제와 **안 맞는다**.
        "unattributedEok": round(float(no_isin["s"] or 0.0), 1),
        "unattributedRows": int(no_isin["n"]),
        "asof": asof,
    }


    #   ★★★ **항등식 검산** — 테너 줄의 순 합 ≡ 총잔액 변화 + 미결제.
    #     어긋나면 **터진다**. 조용히 틀린 수를 내보내는 것이 가장 나쁜 실패다.
    gap = round(total["netEok"] - (tie + unsettled), 1)
    recon["identityGapEok"] = gap
    if abs(gap) > 1.0:
        raise ValueError(
            f"항등식이 안 닫힌다 — 테너 순 합 {total['netEok']:,.0f} ≠ "
            f"총잔액 변화 {tie:,.0f} + 미결제 {unsettled:,.0f} "
            f"(차 {gap:,.0f}). 발행·상환·매입 가운데 하나가 자를 바꿨다.")

    absent = []
    if exch_unmapped:
        absent.append({
            "id": "exchange_unmapped",
            "label": f"테너를 못 푼 교환발행 {exch_unmapped:,.0f}억원",
            "reason": "그 줄에 `isin` 이 없거나 `국채_발행정보` 에 그 코드가 없다.",
        })
    if unknown["codes"]:
        absent.append({
            "id": "tenor_unknown",
            "label": f"테너를 못 매긴 종목 {unknown['codes']}개",
            "reason": "`국채_발행정보` 의 `인포맥스소분류` 가 표준 테너가 아니다.",
        })

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today.isoformat(),
        "year": year,
        "unit": "억원",
        "source": {"table": "infomax.국고통_상장잔액 + infomax.국채_발행정보",
                   "rows": int(span["n"]), "codes": int(span["nc"]),
                   "min": str(span["mn"]), "max": asof, "perEok": PER_EOK},
        "byTenor": byTenor,
        "total": total,
        "recon": recon,
        "tieOutEok": tie,
        "lateDropCount": late["codes"],
        "lateDropEok": round(late["eok"], 1),
        "absent": absent,
    }


def main(argv: list[str]) -> int:
    d = build()
    s, t, r = d["source"], d["total"], d["recon"]
    print(f"  원천 {s['table']}")
    print(f"       행 {s['rows']:,} · 종목 {s['codes']:,} · {s['min']} ~ {s['max']}")
    print(f"\n  {d['year']} 테너별 (억원)")
    head = ("테너", "입찰발행", "교환발행", "발행합", "상환", "매입", "순")
    print("    {:<5}{:>12}{:>12}{:>12}{:>12}{:>12}{:>12}".format(*head))
    for g in d["byTenor"]:
        print("    {:<5}{:>12,.0f}{:>12,.0f}{:>12,.0f}{:>12,.0f}{:>12,.0f}{:>12,.0f}".format(
            g["tenor"], g["auctionEok"], g["exchangeEok"], g["issuanceEok"],
            g["redeemEok"], g["buybackEok"], g["netEok"]))
    print("    {:<5}{:>12,.0f}{:>12,.0f}{:>12,.0f}{:>12,.0f}{:>12,.0f}{:>12,.0f}".format(
        "합", t["auctionEok"], t["exchangeEok"], t["issuanceEok"],
        t["redeemEok"], t["buybackEok"], t["netEok"]))
    print(f"    산수 — {t['issuanceEok']:,.0f} − {t['redeemEok']:,.0f} − "
          f"{t['buybackEok']:,.0f} = {t['netEok']:,.0f}")
    print(f"    테너 귀속 — 매입 {t['buybackAttributedPct']}% · "
          f"교환발행 {t['exchangeAttributedPct']}%")
    print(f"\n  검산 ({r['asof']} 기준)")
    print(f"    테너 순 합 {t['netEok']:,.0f} ≡ 총잔액 변화 {d['tieOutEok']:,.0f}"
          f" + 미결제 {r['unsettledEok']:,.0f} · 차 {r['identityGapEok']:,.0f}")
    if d["lateDropCount"]:
        print(f"    ⚠ 만기해가 다른데 올해 빠진 줄 {d['lateDropCount']}개 · "
              f"{d['lateDropEok']:,.0f}억 — 표가 늦게 지운 것이다")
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
