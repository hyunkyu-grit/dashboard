"""CALENDAR 한국은행·자금 — 통안채 입찰·바이백 · RP · CD · MMF
→ `public/data/cal_bok.json`.

    python scripts/dump_cal_bok.py            # 찍어만 본다
    python scripts/dump_cal_bok.py --write    # 파일을 쓴다

[OWNER 2026-11-26 D4] 「MSB auction schedule, MSB buyback results, MSB issuance info ->
CALENDAR BOK」 · 「RP daily and intraday (check_rp_hist, check_rp_intraday), CD issuance,
MMF balances -> CALENDAR BOK」.

── ★★★ **통안 입찰 — 라이브 표로 갈아탔다** (2026-12-02 · [OWNER A.3]) ──────────
「Switch the 통안 auction source to the live MySQL tables
 `infomax_API.msb_auction_schedule` and `infomax_API.msb_regular_result`
 (and `msb_buyback_result` for buybacks). Print row counts and latest dates first.」

**먼저 세었다**(2026-12-02 실측):

| 표 | 행 | 입찰일 | |
|---|---|---|---|
| `infomax_API.msb_auction_schedule` | **2,016** | 2009-06-29 ~ **2026-12-21** | ✅ 라이브 · **앞날 일정까지** 있다(공고일 ~2026-12-01) |
| `infomax_API.msb_regular_result`   | **42**    | 2025-01-22 ~ **2026-11-25** | ✅ 라이브 · 월 1회 **정례 모집**(2년·3년) |
| `infomax_API.msb_buyback_result`   | **115**   | 2025-01-14 ~ **2026-12-01** | ✅ 라이브(이미 쓰고 있었다) |
| ⛔ `infomax.통안채_입찰`(옛 원천)   | 2,060     | 2015-01-05 ~ **2026-04-27** | **219일 멈춤** |

★★★ **갈아탄 표가 더 많은 것을 준다**: 옛 표는 치러진 회차뿐인데 새 표는 **공고된 앞날
  일정**까지 든다(이번 주 12-02 1년 6,000억 · 다음 12-07 91일 · **12-09 2년 20,000억**).
⚠ **`asof` 를 `MAX(입찰일)` 로 잡으면 안 된다** — 그 수는 **미래**(2026-12-21)라 묵음이
  음수가 된다. 자료의 신선도는 **마지막 «결과»**(낙찰액이 있는 입찰일)이고, 앞날 일정의
  끝은 따로 `scheduleTo` 로 적는다. 둘은 다른 사실이다.
⚠ **`wonRatio` 를 `partialPct` 로 바꿨다** — 옛 표의 `낙찰률`(낙찰/발행예정)과 새 표의
  `부분낙찰율`은 **다른 수**다. 같은 이름에 다른 뜻을 담으면 다음 사람이 안 읽고 쓴다.

── 나머지 멈춘 원천 (실측 2026-11-26) ────────────────────────────────────────
  `infomax.통안채_발행정보`   2026-10-02 에서 멈춤 — 55일(발행이 드물어 이쪽은 이벤트일 수 있다)
  `DB_FI(by ky).CD 발행내역(일별)`  2026-11-13 — **13일** (날짜 간격 중앙값 1일 = 진짜 일별)
  `DB_FI(by ky).MMF 잔고(일별)`     2026-11-13 — **13일** (같다)
  `infomax_API.check_rp_hist`  2026-11-25 ✅ · `check_rp_intraday` 2026-11-26 ✅ ·
  `infomax_API.msb_buyback_result` 2026-11-17 ✅(이벤트)
⇒ 멈춘 넷을 **그려도** 되지만 **화면이 그 사실을 말해야 한다.** 이 덤프는 블록마다
  `stale`(달력일 간격)과 `cadence` 를 적고, 묵은 블록은 `blocked` 에 **까닭과 함께** 센다.
  ⛔ **빈 값으로 덮지 않는다** — 멀쩡한 자료를 「없음」으로 바꾸는 것이 더 나쁜 거짓이다.
  ★ 등록부(`apps/web/lib/tables.json`)에 이 넷이 `readers` 를 얻는 순간 `check_asof` 의
    【표 박자】 절이 **빨개진다** — 그게 설계다([OWNER D2] 「those are bugs」).

── RP 표의 코드는 **재서 풀었다** (원천에 코드표가 없다) ────────────────────────
`check_rp_hist` 는 `inst_cd` · `dwm_type` · `period_type` 세 축이 다 **수**이고 뜻이 적힌
자리가 리포에도 원천에도 없다. 그래서 **산수로** 풀었다(2026-11-25 · inst 0 · dwm 1):
  · `inst_cd` 0 = **전체** — 1+2+3 = 30,583.3 + 50,854.9 + 11,203.6 = **92,641.8** = 0 의 금액
  · `period_type` 0 = **기간 합** — 1·2·6·9·12·15·16 의 금액 합이 0 의 금액과 같다
  · `period_type` 1000 은 `1`(익일물)과 **같은 줄**이다(금리·금액 둘 다)
  · `dwm_type` 1·2·3 의 마지막 날짜가 11-25(일) · 11-20(금) · 10-30(월말) ⇒ **일·주·월** 평균
⚠ `inst_cd` 1·2·3 이 **어느 기관**인지는 못 풀었다 — 합은 맞지만 이름을 짚을 근거가 없다.
  그래서 라벨을 **`null` 로 둔다.** 화면이 「은행/증권/기타」라 적으면 그건 지어낸 것이다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "cal_bok.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

#   ★★★ **2026-12-02 에 라이브 표로 갈아탔다** [OWNER A.3] — 아래 머리말 「통안 입찰」.
MSB_AUC = "`infomax_API`.`msb_auction_schedule`"
MSB_REG = "`infomax_API`.`msb_regular_result`"
#   ⛔ 옛 원천 — 2026-04-27 에서 멈췄다. 되살리지 말 것(까닭은 머리말).
MSB_AUC_DEAD = "`infomax`.`통안채_입찰`"
MSB_INFO = "`infomax`.`통안채_발행정보`"
MSB_BB = "`infomax_API`.`msb_buyback_result`"
RP = "`infomax_API`.`check_rp_hist`"
RP_INTRA = "`infomax_API`.`check_rp_intraday`"
CD = "`DB_FI(by ky)`.`CD 발행내역(일별)`"
MMF = "`DB_FI(by ky)`.`MMF 잔고(일별)`"

#   RP 축의 **센 뜻**(머리말 ★★★). 못 푼 것은 `None` 으로 둔다.
RP_INST_ALL = 0
RP_PERIOD_ALL = 0
RP_DWM = {1: "일", 2: "주", 3: "월"}

WIN = 60        # 일별 창(줄)
RECENT = 20     # 이벤트 표 줄 수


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


def _d(x) -> str:
    """`20261125` 와 `2026-11-25 00:00:00` 을 둘 다 받는다."""
    s = str(x)
    if len(s) == 8 and s.isdigit():
        return f"{s[:4]}-{s[4:6]}-{s[6:]}"
    return s[:10]


def age(asof: str, today: dt.date) -> int | None:
    try:
        return (today - dt.date.fromisoformat(asof)).days
    except ValueError:
        return None


def msb_block(dbro, today: dt.date) -> dict:
    #   ★ 앞날 일정이 섞여 있으므로 **입찰일 내림차순 LIMIT** 이면 미래 줄만 온다 ⇒
    #     오늘까지의 **치러진 회차**와 앞날 일정을 갈라 둘 다 담는다.
    auc = dbro.query(
        f"SELECT 입찰일 d, 만기물 t, 종목명 nm, 발행예정액 plan, 낙찰액 won, "  # noqa: S608
        f"부분낙찰율 part, 낙찰금리 y, 응찰액 bid, 응찰율 btc, 공고일 ann FROM {MSB_AUC} "
        f"WHERE 낙찰액 IS NOT NULL ORDER BY 입찰일 DESC LIMIT :n", {"n": RECENT})
    #   ⚠ 「언제까지 자료가 있나」는 **마지막 결과**다 — `MAX(입찰일)` 은 앞날 일정이라
    #     미래이고, 그걸 asof 로 쓰면 묵음이 음수가 된다(머리말 ⚠).
    a_asof = _d(dbro.query(  # noqa: S608
        f"SELECT MAX(입찰일) d FROM {MSB_AUC} WHERE 낙찰액 IS NOT NULL").iloc[0]["d"])
    #   앞날 일정의 끝 — **다른 사실**이라 제 열쇠에 적는다.
    a_to = _d(dbro.query(f"SELECT MAX(입찰일) d FROM {MSB_AUC}").iloc[0]["d"])  # noqa: S608
    ahead = dbro.query(
        f"SELECT 입찰일 d, 만기물 t, 종목명 nm, 발행예정액 plan, 공고일 ann "  # noqa: S608
        f"FROM {MSB_AUC} WHERE 낙찰액 IS NULL AND 입찰일 >= :t "
        f"ORDER BY 입찰일 LIMIT :n", {"t": today.isoformat(), "n": RECENT})
    #   정례 모집(2년·3년) — 월 1회. 입찰과 **다른 길**이라 제 블록이다.
    reg = dbro.query(
        f"SELECT 입찰일 d, 종목명 nm, isin, 만기물 t, 모집예정액 plan, 응모액 bid, "  # noqa: S608
        f"낙찰액 won, 모집금리 y FROM {MSB_REG} ORDER BY 입찰일 DESC LIMIT :n",
        {"n": RECENT})
    r_asof = _d(dbro.query(f"SELECT MAX(입찰일) d FROM {MSB_REG}").iloc[0]["d"])  # noqa: S608
    info = dbro.query(
        f"SELECT 표준코드 c, 종목명 nm, 발행일 d, 만기일 m, 표면이율 cpn, "  # noqa: S608
        f"인포맥스소분류 sub FROM {MSB_INFO} ORDER BY 발행일 DESC LIMIT :n", {"n": RECENT})
    i_asof = _d(dbro.query(f"SELECT MAX(발행일) d FROM {MSB_INFO}").iloc[0]["d"])  # noqa: S608
    bb = dbro.query(
        f"SELECT 입찰일 d, 종목명 nm, isin, 만기물 t, 매입예정금액 plan, 응찰액 bid, "  # noqa: S608
        f"낙찰액 won, 낙찰금리하 ylo, 낙찰금리상 yhi, 결제일 settle FROM {MSB_BB} "
        f"ORDER BY 입찰일 DESC LIMIT :n", {"n": RECENT})
    b_asof = _d(dbro.query(f"SELECT MAX(입찰일) d FROM {MSB_BB}").iloc[0]["d"])  # noqa: S608

    return {
        "auction": {
            "table": "infomax_API.msb_auction_schedule", "cadence": "event", "asof": a_asof,
            "ageDays": age(a_asof, today),
            #   앞날 공고된 일정의 끝 — `asof`(마지막 결과)와 **다른 사실**이다.
            "scheduleTo": a_to,
            "rows": [{"date": _d(r["d"]), "kind": "입찰",
                      "tenor": s_or_none(r["t"]), "name": s_or_none(r["nm"]),
                      "planned": num(r["plan"], 0), "won": num(r["won"], 0),
                      #   ⚠ 옛 `wonRatio`(낙찰/발행예정)와 **다른 수**다 — 이름을 바꿨다.
                      "partialPct": num(r["part"], 1), "stopYield": num(r["y"], 3),
                      "bid": num(r["bid"], 0), "bidToCover": num(r["btc"], 1),
                      "announced": _d(r["ann"])}
                     for _, r in auc.iterrows()],
            #   아직 안 치러진 회차 — 금액 셋이 비어 있는 것이 **사실**이다(0 이 아니다).
            "ahead": [{"date": _d(r["d"]), "tenor": s_or_none(r["t"]),
                       "name": s_or_none(r["nm"]), "planned": num(r["plan"], 0),
                       "announced": _d(r["ann"])}
                      for _, r in ahead.iterrows()],
        },
        "regular": {
            "table": "infomax_API.msb_regular_result", "cadence": "monthly", "asof": r_asof,
            "ageDays": age(r_asof, today),
            "rows": [{"date": _d(r["d"]), "name": s_or_none(r["nm"]),
                      "isin": s_or_none(r["isin"]), "tenor": s_or_none(r["t"]),
                      "planned": num(r["plan"], 0), "bid": num(r["bid"], 0),
                      "won": num(r["won"], 0), "stopYield": num(r["y"], 3)}
                     for _, r in reg.iterrows()],
        },
        "issueInfo": {
            "table": "infomax.통안채_발행정보", "cadence": "event", "asof": i_asof,
            "ageDays": age(i_asof, today),
            "rows": [{"code": s_or_none(r["c"]), "name": s_or_none(r["nm"]),
                      "issued": _d(r["d"]), "maturity": _d(r["m"]),
                      "coupon": num(r["cpn"], 3), "sub": s_or_none(r["sub"])}
                     for _, r in info.iterrows()],
        },
        "buyback": {
            "table": "infomax_API.msb_buyback_result", "cadence": "event", "asof": b_asof,
            "ageDays": age(b_asof, today),
            "rows": [{"date": _d(r["d"]), "name": s_or_none(r["nm"]),
                      "isin": s_or_none(r["isin"]), "tenor": s_or_none(r["t"]),
                      "planned": num(r["plan"], 0), "bid": num(r["bid"], 0),
                      "won": num(r["won"], 0), "yieldLow": num(r["ylo"], 3),
                      "yieldHigh": num(r["yhi"], 3), "settle": _d(r["settle"])}
                     for _, r in bb.iterrows()],
        },
    }


def rp_block(dbro, today: dt.date) -> dict:
    asof = _d(dbro.query(f"SELECT MAX(trade_date) d FROM {RP}").iloc[0]["d"])  # noqa: S608
    raw = asof.replace("-", "")

    #   ① 일별 — **전체 × 기간 합**. 축의 뜻은 머리말에서 산수로 풀었다.
    hist = dbro.query(
        f"SELECT trade_date d, avg_rate r, amt a FROM {RP} "  # noqa: S608
        f"WHERE inst_cd = :i AND dwm_type = 1 AND period_type = :p "
        f"ORDER BY trade_date DESC LIMIT :n",
        {"i": RP_INST_ALL, "p": RP_PERIOD_ALL, "n": WIN})
    daily = [{"date": _d(r["d"]), "rate": num(r["r"], 3), "amount": num(r["a"], 0)}
             for _, r in hist.iloc[::-1].iterrows()]

    #   ② 그날의 기간별 — `period_type` 이 **일수**다(0 과 1000 은 집계라 뺀다).
    per = dbro.query(
        f"SELECT period_type p, avg_rate r, amt a FROM {RP} "  # noqa: S608
        f"WHERE trade_date = :d AND inst_cd = :i AND dwm_type = 1 "
        f"AND period_type NOT IN (0, 1000) ORDER BY period_type",
        {"d": raw, "i": RP_INST_ALL})
    by_period = [{"days": int(r["p"]), "rate": num(r["r"], 3), "amount": num(r["a"], 0)}
                 for _, r in per.iterrows()]

    #   ③ 기관별 — **이름을 모른다.** 코드만 적고 라벨은 `null` 이다(머리말 ⚠).
    inst = dbro.query(
        f"SELECT inst_cd i, avg_rate r, amt a FROM {RP} "  # noqa: S608
        f"WHERE trade_date = :d AND dwm_type = 1 AND period_type = :p ORDER BY inst_cd",
        {"d": raw, "p": RP_PERIOD_ALL})
    by_inst = [{"code": int(r["i"]), "label": None if int(r["i"]) else "전체",
                "rate": num(r["r"], 3), "amount": num(r["a"], 0)}
               for _, r in inst.iterrows()]

    #   ★ 코드 읽기를 **매번 다시 증명한다.** 숫자가 안 맞으면 축 뜻이 바뀐 것이다.
    tot_inst = next((x["amount"] for x in by_inst if x["code"] == RP_INST_ALL), None)
    parts = sum(x["amount"] for x in by_inst
                if x["code"] != RP_INST_ALL and x["amount"] is not None)
    tot_per = sum(x["amount"] for x in by_period if x["amount"] is not None)
    proof = {
        "instAll": tot_inst,
        "instParts": round(parts, 0),
        "instGap": None if tot_inst is None else round(tot_inst - parts, 0),
        "periodAll": tot_inst,
        "periodParts": round(tot_per, 0),
        "periodGap": None if tot_inst is None else round(tot_inst - tot_per, 0),
        "what": "0 이 전체라는 읽기가 맞으면 두 `Gap` 이 0 이다. 0 이 아니면 축 뜻이 바뀐 것이다",
    }

    #   ④ 장중 — 오늘 줄.
    i_asof = _d(dbro.query(f"SELECT MAX(trade_date) d FROM {RP_INTRA}").iloc[0]["d"])  # noqa: S608
    intra = dbro.query(
        f"SELECT fetched_at t, avg_rate r, amt a FROM {RP_INTRA} "  # noqa: S608
        f"WHERE trade_date = :d AND inst_cd = :i AND period_type = :p ORDER BY fetched_at",
        {"d": i_asof.replace("-", ""), "i": RP_INST_ALL, "p": RP_PERIOD_ALL})

    return {
        "table": "infomax_API.check_rp_hist", "cadence": "daily",
        "asof": asof, "ageDays": age(asof, today),
        "axes": {"instAll": RP_INST_ALL, "periodAll": RP_PERIOD_ALL,
                 "dwm": {str(k): v for k, v in RP_DWM.items()},
                 "periodUnit": "일수", "instLabels": None,
                 "note": "`inst_cd` 1·2·3 의 이름은 **못 풀었다** — 라벨을 지어내지 않는다"},
        "daily": daily,
        "byPeriod": by_period,
        "byInst": by_inst,
        "proof": proof,
        "intraday": {
            "table": "infomax_API.check_rp_intraday", "asof": i_asof,
            "ticks": len(intra),
            "times": [str(x)[-8:] for x in intra["t"]],
            "rate": [num(v, 3) for v in intra["r"]],
            "amount": [num(v, 0) for v in intra["a"]],
        },
    }


def cd_block(dbro, today: dt.date) -> dict:
    asof = _d(dbro.query(f"SELECT MAX(기준일) d FROM {CD}").iloc[0]["d"])  # noqa: S608
    #   일별 — 발행금액 합과 **금액 가중** 금리(단순 평균은 5억과 500억을 같게 센다).
    day = dbro.query(
        f"SELECT 기준일 d, SUM(발행금액) amt, "  # noqa: S608
        f"SUM(발행금액 * 발행금리) / NULLIF(SUM(발행금액), 0) wrate, COUNT(*) n "
        f"FROM {CD} GROUP BY 기준일 ORDER BY 기준일 DESC LIMIT :k", {"k": WIN})
    #   그날의 일물 묶음별.
    bucket = dbro.query(
        f"SELECT 일물 b, 일물코드 bc, SUM(발행금액) amt, "  # noqa: S608
        f"SUM(발행금액 * 발행금리) / NULLIF(SUM(발행금액), 0) wrate, COUNT(*) n "
        f"FROM {CD} WHERE 기준일 = :d GROUP BY 일물, 일물코드 ORDER BY 일물코드",
        {"d": asof})
    return {
        "table": "DB_FI(by ky).CD 발행내역(일별)", "cadence": "daily",
        "asof": asof, "ageDays": age(asof, today),
        "unit": "원",
        "daily": [{"date": _d(r["d"]), "amount": num(r["amt"], 0),
                   "rate": num(r["wrate"], 3), "issues": int(r["n"])}
                  for _, r in day.iloc[::-1].iterrows()],
        "byBucket": [{"code": s_or_none(r["bc"]), "label": s_or_none(r["b"]),
                      "amount": num(r["amt"], 0), "rate": num(r["wrate"], 3),
                      "issues": int(r["n"])} for _, r in bucket.iterrows()],
        "rateNote": "금리는 **금액 가중** 평균이다 — 단순 평균은 50억과 500억을 같게 센다",
    }


def mmf_block(dbro, today: dt.date) -> dict:
    asof = _d(dbro.query(f"SELECT MAX(기준일) d FROM {MMF}").iloc[0]["d"])  # noqa: S608
    df = dbro.query(
        f"SELECT 기준일 d, 설정원본 prin, 설정원본_증감 dprin, 순자산총액 nav, "  # noqa: S608
        f"순자산총액_증감 dnav, 펀드수 funds FROM {MMF} ORDER BY 기준일 DESC LIMIT :k",
        {"k": WIN})
    return {
        "table": "DB_FI(by ky).MMF 잔고(일별)", "cadence": "daily",
        "asof": asof, "ageDays": age(asof, today),
        "unit": "원천 단위 그대로(억원)",
        "daily": [{"date": _d(r["d"]), "principal": num(r["prin"], 0),
                   "principalChg": num(r["dprin"], 0), "nav": num(r["nav"], 0),
                   "navChg": num(r["dnav"], 0), "funds": int(r["funds"])}
                  for _, r in df.iloc[::-1].iterrows()],
    }


def build() -> dict:
    import dbro  # type: ignore

    today = dt.date.today()
    msb = msb_block(dbro, today)
    rp = rp_block(dbro, today)
    cd = cd_block(dbro, today)
    mmf = mmf_block(dbro, today)

    #   ★ 묵은 블록을 **세어서 보인다.** 숨기면 화면이 묵은 수를 오늘 수로 세운다.
    #     문턱은 `tools/tables.py::TOLERANCE_DAYS` 의 `daily` 4일과 같은 수다.
    blocked = []
    for key, b in (("msb.auction", msb["auction"]), ("msb.issueInfo", msb["issueInfo"]),
                   ("msb.regular", msb["regular"]),
                   ("msb.buyback", msb["buyback"]), ("rp", rp), ("cd", cd), ("mmf", mmf)):
        a = b.get("ageDays")
        if b.get("cadence") == "daily" and a is not None and a > 4:
            blocked.append({"id": key, "table": b["table"], "asof": b["asof"],
                            "ageDays": a,
                            "why": "일별 표인데 멈췄다 — 화면이 묵은 수를 오늘 수로 세우면 안 된다"})
        elif b.get("cadence") == "event" and a is not None and a > 120:
            blocked.append({"id": key, "table": b["table"], "asof": b["asof"],
                            "ageDays": a,
                            "why": "이벤트 표인데 넉 달 넘게 조용하다 — 원천이 멈춘 쪽으로 기운다"})

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today.isoformat(),
        #   ★ 블록마다 제 기준일. 다섯이 **진짜로 다른 날**이다.
        "asof": {"msbAuction": msb["auction"]["asof"],
                 "msbRegular": msb["regular"]["asof"],
                 "msbIssueInfo": msb["issueInfo"]["asof"],
                 "msbBuyback": msb["buyback"]["asof"],
                 "rp": rp["asof"], "rpIntraday": rp["intraday"]["asof"],
                 "cd": cd["asof"], "mmf": mmf["asof"]},
        "msb": msb,
        "rp": rp,
        "cd": cd,
        "mmf": mmf,
        "blocked": blocked,
        "absent": [
            {"id": "cal_bok.rp.instLabels",
             "label": "RP 기관 코드 1·2·3 의 이름",
             "reason": "합은 맞아요(1+2+3 = 0). 그런데 **어느 기관인지** 적힌 자리가 원천에도 "
                       "리포에도 없어요 — 라벨을 지어내면 틀린 이름이 화면에 박혀요."},
            #   ✅ **`cal_bok.msb.schedule` 를 지웠다 — 2026-12-02 [OWNER A.3].**
            #     그 항목의 까닭이 「`통안채_입찰` 이 2026-04-27 에서 멈췄고 앞날 일정은
            #     원천에 없다」였는데, **둘 다 틀렸다**: `infomax_API.msb_auction_schedule`
            #     이 공고된 앞날 일정을 든다(실측 2026-12-02: 12-07 91일 · **12-09 2년
            #     20,000억** · 12-14 · 12-16 3년 · 12-21). 「없다」를 적기 전에 창고를 다
            #     보라는 그 규칙의 자리다 — 수집기를 새로 짓는 일이 아니라 **표를 바꾸는
            #     일**이었다. 이제 `msb.auction.ahead` 가 그 줄들이다.
        ],
    }


def main(argv: list[str]) -> int:
    d = build()
    print("  기준일:")
    for k, v in d["asof"].items():
        print(f"    {k:<14s} {v}")
    if d["blocked"]:
        print(f"\n  ⛔ **묵은 블록 {len(d['blocked'])}**:")
        for b in d["blocked"]:
            print(f"    {b['id']:<16s} {b['table']:<40s} {b['asof']} · {b['ageDays']}일")
    else:
        print("\n  묵은 블록 0")

    rp, p = d["rp"], d["rp"]["proof"]
    print(f"\n  RP {rp['asof']} · 일별 {len(rp['daily'])}줄 · 기간 {len(rp['byPeriod'])} · "
          f"기관 {len(rp['byInst'])} · 장중 {rp['intraday']['ticks']}줄")
    print(f"    코드 증명: 기관합 어긋남 {p['instGap']} · 기간합 어긋남 {p['periodGap']}")
    #   단위를 조로 적지 않는다 — 원천의 `amt` 가 원 단위이고 그 수는 926억이다.
    #   조로 적으면 0.1 로 눌려 보여서 「시장 전체」로 읽히는데, 이 표가 무엇의 전체인지는
    #   원천에 적혀 있지 않다(기관 코드도 못 풀었다).
    print(f"    익일물 {rp['daily'][-1]['rate']}% · "
          f"{rp['daily'][-1]['amount'] / 1e8:,.0f}억")

    cd = d["cd"]
    print(f"\n  CD {cd['asof']} · 일별 {len(cd['daily'])}줄 · 묶음 {len(cd['byBucket'])}")
    for b in cd["byBucket"]:
        print(f"    {str(b['label']):<16s} {b['amount'] / 1e8:>10,.0f}억 · {b['rate']}%")
    m = d["mmf"]
    last = m["daily"][-1]
    print(f"\n  MMF {m['asof']} · 순자산 {last['nav']:,.0f} · 펀드 {last['funds']}")
    print(f"\n  통안 입찰 {len(d['msb']['auction']['rows'])}줄"
          f"(앞날 {len(d['msb']['auction']['ahead'])}줄 ~ {d['msb']['auction']['scheduleTo']}) · "
          f"정례 {len(d['msb']['regular']['rows'])}줄 · "
          f"발행정보 {len(d['msb']['issueInfo']['rows'])}줄 · "
          f"바이백 {len(d['msb']['buyback']['rows'])}줄")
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
