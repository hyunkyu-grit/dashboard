"""CURVE 가 아직 안 쓰던 **원천 넷** → `public/data/curve_src.json`.

    python scripts/dump_curve_src.py            # 찍어만 본다
    python scripts/dump_curve_src.py --write    # 파일을 쓴다

[OWNER 2026-11-26 D4] 「every available-but-unused source that fits a KRW rates and credit
desk will be used. Prepare them now so the tab rebuilds can consume them; **do not change
any screen in this part**」 ⇒ 이 판은 **새 파일만** 쓴다. 기존 `credit_curve.json`·
`curve_hist.json` 은 한 바이트도 안 고친다 — 화면은 다음 판에서 이 파일로 옮겨 온다.

── 원천 넷과 그것이 새로 주는 것 ───────────────────────────────────────────────
① `infomax_API.kofia_siga_matrix` — **등급 축**이 있다. 260,239행 · 2002-01-02~ (실측
   2026-11-26). 지금 화면의 `DB_FI(by ky).시가평가(daily)` 는 우리가 고른 **코드 여덟 줄**
   만 들고, 이 표는 그날의 **민평 전체 격자**(최신일 43줄 × 섹터·종류·등급)를 든다.
   ★ 테너는 **16개**다(`y_3m`~`y_50y`). 과제문의 「21 tenors」는 **표에 없다** — 세어서
     적는다(이 리포에서 손으로 적은 수는 늘 낡은 쪽에 선다).
   ★ 그중 **4Y · 15Y · 50Y** 는 지금 어느 덤프에도 없다(`credit_curve.json` 의 테너 열셋에
     그 셋이 없다). 3M 은 이미 있다 — 과제문이 넷으로 묶었지만 **새것은 셋**이다.
   ⚠ 국고채권 줄의 `credit_nm` 이 **「양곡,외평,재정」**이다. 금투협의 묶음 이름이고 등급이
     아니다 — 화면에 등급으로 적으면 거짓이 된다.
② `DB_FI(by ky).크레딧스프레드(daily)` — **원천이 적어 주는 스프레드**. 36,078행 ·
   2001-01-02~ · 종류 여섯(공사채·시은채·특은채·카드채·캐피탈채·회사채)이 우리 크레딧
   여덟 중 **여섯과 정확히 짝**이다(국고·통안은 기준선이다).
   ⚠ **거울을 쓴다.** 이 표는 `DB_FI(by ky)` 에만 있다 — `infomax`·`infomax_API`·`kbond`
     어디에도 「크레딧」이 든 표가 없다(실측: 전 스키마 표 이름 검색 1건). 원본이 없어서
     쓰는 것이고, 원본이 생기면 그쪽으로 옮긴다.
   ★ 지금 화면은 이 수를 **직접 센다**(`credit_curve.json` 의 `vsBaseBp` = 섹터 − 국고).
     그래서 이 덤프는 **대사표**(`spreads.compare`)를 같이 적는다 — 「바꿔도 되나」는
     수를 견주기 전에는 못 답한다.
③ `infomax_API.irs_infomax` — **11Y·12Y·25Y·30Y 와 장중**. 73,528행 · 거래일 204 ·
   2025-05-19~ (실측). 지금 IRS 는 `swap_hist`(일별 종가)만 보고 10Y 에서 끊긴다.
   ⚠ 거래일이 **204일뿐**이다(18개월 구간에 영업일은 약 370). 긴 창의 백분위는 이 표로
     못 만든다 — **「없어서」가 아니라 「얕아서」**다(`flow_credit` 머리말의 그 규율).
④ `infomax.daily_data_pool_v3` — **OIS 1W~10Y 와 KOFR**. 4,408행 · 2010-01-04~.
   ★ **원본이 있다.** 이 줄들이 `Mirae_DB_통합` 에도 있어서 2026-11-26 인벤토리는
     「거울에만 있다」고 적었는데 **틀렸다** — 열 이름으로 다시 찾으니 `infomax` 에
     같은 표가 있다. ⇒ 거울을 안 쓴다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "curve_src.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

KOFIA = "`infomax_API`.`kofia_siga_matrix`"
SPREAD = "`DB_FI(by ky)`.`크레딧스프레드(daily)`"
IRS = "`infomax_API`.`irs_infomax`"
POOL = "`infomax`.`daily_data_pool_v3`"
SWAP_HIST = "`infomax_API`.`swap_hist`"

#   ★★★ **IRS 의 «긴 이력» — 이 파일이 제 `absent[]` 에 적어 둔 그 구멍**
#     (`curve_src.irs.depth`: 「`irs_infomax` 는 거래일이 204일 … 깊이가 없어요」).
#
#   실측 2026-12-02 (창고 전수 · `dbro` 로 직접):
#     | 원천                                  | 테너 | 테너 전부 있는 날 | 구간        |
#     | `sim_portfolio.mkt_irs_close`(:8200) | 13   | 2,699            | 2016-01-04~ |
#     | `infomax_API.irs_infomax`            | 19   | **208**(1년에 92)| 2025-05-19~ |
#     | `swap_hist` `01SKU*`                 | 19   | 12Y·15Y·20Y 는 **351** | 2002-05-02~ |
#     | `swap_hist` **`PB@KRWIRSA5Q03C*`**   | 19   | **2,317**        | 2019-05-11~ |
#
#   ★★★ **PB@ 는 `mkt_irs_close` 와 «같은 커브»다 — 지어낸 짝이 아니라 잰 것이다.**
#     같은 날(2026-12-01)로 빼 보니 겹치는 테너 **열에서 전부 0.00bp** 였다(CK@ 0.18 ·
#     KM@ 0.15 · TD@ 0.18 은 갈린다). 그리고 `:8200 /api/surface3d` 는 `mkt_irs_close` 를
#     **그대로 흘린다**(여덟 테너 0.0000bp) ⇒ 화면이 이미 보던 커브에 **테너만 더 붙는다.**
#     ⚠ 이 대사를 안 돌리고 중개사를 고르면 **「한 줄에 원천이 둘」**이 된다(CLAUDE.md
#       「커브는 한 줄에 한 원천」). 고른 까닭이 취향이 아니라 **0.00bp** 다.
#
#   ⛔ **3M 과 50Y 는 창고에 없다.** KRW IRS 로 `%03M`·`%50Y` 를 거래일 50 초과로 거르면
#     `swap_hist` 가 **빈 답**을 준다(`irs_infomax` 에도 그 열이 없다) ⇒ 지어내지 않는다.
#   ⬜ 창고에 **있으나 명세에 없는** 다섯: 6Y · 8Y · 9Y · 11Y · 25Y. 더하려면 오너 결정이다
#     (「자료에 있으니까」는 까닭이 아니다).
#
#   ⚠ 이름표는 **이 리포의 글자**를 쓴다 — 오너 목록의 「18M」을 `1.5Y` 로 적는다.
#     `risk.json::swap`·`KOFIA_TENORS`·`OIS_TENORS` 가 다 `1.5Y` 이고, 한 화면에 두 글자가
#     서면 트레이더가 **다른 테너로 읽는다**. 보고에 올렸다.
IRS_HIST_SRC = "PB@KRWIRSA5Q03C"
IRS_HIST_TENORS: list[tuple[str, str, float]] = [
    ("06M", "6M", 0.5), ("09M", "9M", 0.75), ("01Y", "1Y", 1.0),
    ("18M", "1.5Y", 1.5), ("02Y", "2Y", 2.0), ("03Y", "3Y", 3.0),
    ("04Y", "4Y", 4.0), ("05Y", "5Y", 5.0), ("07Y", "7Y", 7.0),
    ("10Y", "10Y", 10.0), ("12Y", "12Y", 12.0), ("15Y", "15Y", 15.0),
    ("20Y", "20Y", 20.0), ("30Y", "30Y", 30.0),
]
#: 명세에 있으나 **창고에 없는** 테너. 화면이 글자로 적는다.
IRS_HIST_ABSENT = ("3M", "50Y")

#   금투협 격자의 테너 열 → 라벨·년수. **열 선언 순서가 만기 순서**다(`credit_curve` 와 같은 규율).
KOFIA_TENORS: list[tuple[str, str, float]] = [
    ("y_3m", "3M", 0.25), ("y_6m", "6M", 0.5), ("y_9m", "9M", 0.75),
    ("y_1y", "1Y", 1.0), ("y_18m", "1.5Y", 1.5), ("y_2y", "2Y", 2.0),
    ("y_30m", "2.5Y", 2.5), ("y_3y", "3Y", 3.0), ("y_4y", "4Y", 4.0),
    ("y_5y", "5Y", 5.0), ("y_7y", "7Y", 7.0), ("y_10y", "10Y", 10.0),
    ("y_15y", "15Y", 15.0), ("y_20y", "20Y", 20.0), ("y_30y", "30Y", 30.0),
    ("y_50y", "50Y", 50.0),
]

#   ★ `credit_curve.json` 의 테너 열셋에 **없는** 것. 이 덤프가 새로 여는 자리다.
NEW_TENORS = ("4Y", "15Y", "50Y")

#   스프레드 표의 `종류` → 우리 코드. `dump_credit_curve.SIGA` 의 코드와 **같은 글자**를 쓴다.
SPREAD_CODE: dict[str, str] = {
    "공사채": "SPB", "시은채": "BD", "특은채": "KDB",
    "카드채": "CARD", "캐피탈채": "OFB", "회사채": "CB1",
}

#   ★★★ **「회사채」는 우리 CB1 과 등급이 다르다 — 그래서 대사에서 뺀다.**
#     실측 2026-11-25(금투협 격자와 칸끼리 맞춰서 찾았다):
#       원천 회사채  1Y 62.6 · 3Y **66.3** · 10Y **148.3**
#       회사채 I(공모사채) 무보증 **AA**(siga_cd 7010123)  1Y 58.3 · 3Y **66.3** · 10Y **148.3**
#       회사채 I(공모사채) 무보증 **AAA**(7010110)        1Y 41.0 · 3Y 48.0 · 10Y 49.7  ← 우리 CB1
#     ⇒ 20Y 에서 **151.4bp** 가 벌어진 것은 자료 오류가 아니라 **등급이 다른 것**이다.
#       [OWNER 2026-11-03] 「우리가 보는 크레딧」은 **회사채 AAA** 이므로 이 줄로 바꾸면
#       화면이 **다른 물건**을 세운다. ⇒ **안 바꾼다**(과제문의 「after checking they agree」
#       에 대한 답이 이것이다). 등급 축이 필요하면 `credit` 블록의 금투협 격자를 쓴다.
GRADE_MISMATCH: dict[str, str] = {
    "CB1": "원천의 「회사채」는 공모 무보증 **AA** 다(3Y 66.3 · 10Y 148.3 이 그 줄과 같다). "
           "우리 CB1 은 **AAA** 라 같은 칸이 아니다 — 대사에서 뺀다.",
}
SPREAD_TENORS = ["3M", "6M", "9M", "1Y", "1.5Y", "2Y", "2.5Y", "3Y", "4Y",
                 "5Y", "7Y", "10Y", "15Y", "20Y", "30Y", "50Y"]

IRS_TENORS: list[tuple[str, str, float]] = [
    ("irs_6m", "6M", 0.5), ("irs_9m", "9M", 0.75), ("irs_1y", "1Y", 1.0),
    ("irs_18m", "1.5Y", 1.5), ("irs_2y", "2Y", 2.0), ("irs_3y", "3Y", 3.0),
    ("irs_4y", "4Y", 4.0), ("irs_5y", "5Y", 5.0), ("irs_6y", "6Y", 6.0),
    ("irs_7y", "7Y", 7.0), ("irs_8y", "8Y", 8.0), ("irs_9y", "9Y", 9.0),
    ("irs_10y", "10Y", 10.0), ("irs_11y", "11Y", 11.0), ("irs_12y", "12Y", 12.0),
    ("irs_15y", "15Y", 15.0), ("irs_20y", "20Y", 20.0), ("irs_25y", "25Y", 25.0),
    ("irs_30y", "30Y", 30.0),
]
#   ★ `swap_hist`(지금 쓰는 일별 종가)가 10Y 에서 끊긴다 — 이 넷이 새로 열리는 자리다.
IRS_NEW = ("11Y", "12Y", "25Y", "30Y")

OIS_TENORS: list[tuple[str, str, float]] = [
    ("OIS_1W", "1W", 7 / 365), ("OIS_2W", "2W", 14 / 365), ("OIS_3W", "3W", 21 / 365),
    ("OIS_1M", "1M", 1 / 12), ("OIS_2M", "2M", 2 / 12), ("OIS_3M", "3M", 0.25),
    ("OIS_6M", "6M", 0.5), ("OIS_9M", "9M", 0.75), ("OIS_1Y", "1Y", 1.0),
    ("OIS_1.5Y", "1.5Y", 1.5), ("OIS_2Y", "2Y", 2.0), ("OIS_3Y", "3Y", 3.0),
    ("OIS_4Y", "4Y", 4.0), ("OIS_5Y", "5Y", 5.0), ("OIS_6Y", "6Y", 6.0),
    ("OIS_7Y", "7Y", 7.0), ("OIS_10Y", "10Y", 10.0),
]

#   대사 문턱(bp). `dump_credit_curve.RECON_BP` 는 0.01 인데 여기는 **다른 두 원천**을
#   견주므로 그만큼 좁힐 수 없다. 1bp 는 「같은 커브를 말하고 있나」를 가르는 폭이다.
RECON_BP = 1.0


def num(x, digits: int = 3):
    """NULL·NaN 은 **0 이 아니다** — `None` 으로 남긴다."""
    if x is None:
        return None
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    if v != v:
        return None
    return round(v, digits)


def bp(a, b):
    if a is None or b is None:
        return None
    return round((a - b) * 100, 1)


def _two_dates(dbro, table: str, col: str) -> tuple[str, str | None]:
    d = dbro.query(f"SELECT DISTINCT {col} d FROM {table} ORDER BY d DESC LIMIT 2")  # noqa: S608
    if d.empty:
        raise RuntimeError(f"{table} 에 날짜가 없다")
    s = [str(x)[:10] for x in d["d"]]
    return s[0], (s[1] if len(s) > 1 else None)


def d1(a, b):
    """하루 변화 — 둘 중 하나라도 없으면 `None`(0 이 아니다)."""
    if a is None or b is None:
        return None
    return round(a - b, 1)


def credit_block(dbro) -> dict:
    asof, prev = _two_dates(dbro, KOFIA, "bas_dt")
    cols = ", ".join(k for k, _, _ in KOFIA_TENORS)
    q = (f"SELECT bas_dt, siga_cd, large_nm, type_nm, credit_nm, n_comp, {cols} "  # noqa: S608
         f"FROM {KOFIA} WHERE bas_dt IN (:a, :p) ORDER BY siga_cd")
    df = dbro.query(q, {"a": asof, "p": prev or asof})
    now = df[df["bas_dt"].astype(str).str[:10] == asof]
    old = df[df["bas_dt"].astype(str).str[:10] == (prev or asof)]
    oldmap = {str(r["siga_cd"]): r for _, r in old.iterrows()}

    rows = []
    for _, r in now.iterrows():
        cd = str(r["siga_cd"])
        o = oldmap.get(cd)
        lv = [num(r[k]) for k, _, _ in KOFIA_TENORS]
        d1 = [None if o is None else bp(num(r[k]), num(o[k])) for k, _, _ in KOFIA_TENORS]
        rows.append({
            "secCd": cd,
            "large": None if r["large_nm"] is None else str(r["large_nm"]),
            "type": None if r["type_nm"] is None else str(r["type_nm"]),
            #   ⚠ 금투협의 묶음 이름이 들어오는 자리다 — 「양곡,외평,재정」은 등급이 아니다.
            "grade": None if r["credit_nm"] is None else str(r["credit_nm"]) or None,
            "nComp": None if r["n_comp"] is None else int(r["n_comp"]),
            "levels": lv,
            "d1Bp": d1,
        })
    govt = next((x for x in rows if x["type"] == "국고채권"), None)
    return {
        "asof": asof, "prev": prev,
        "tenors": [{"tenor": t, "years": y} for _, t, y in KOFIA_TENORS],
        "newTenors": list(NEW_TENORS),
        "rows": rows,
        "govt": govt,
    }


def spread_block(dbro, ours: dict | None) -> dict:
    asof, prev = _two_dates(dbro, SPREAD, "기준일")
    cols = ", ".join(f"`{t}`" for t in SPREAD_TENORS)
    df = dbro.query(
        f"SELECT 기준일, 종류, {cols} FROM {SPREAD} WHERE 기준일 IN (:a, :p) ORDER BY 종류",  # noqa: S608
        {"a": asof, "p": prev or asof})
    now = df[df["기준일"].astype(str).str[:10] == asof]
    old = {str(r["종류"]): r for _, r in
           df[df["기준일"].astype(str).str[:10] == (prev or asof)].iterrows()}

    rows = []
    for _, r in now.iterrows():
        kind = str(r["종류"])
        o = old.get(kind)
        rows.append({
            "kind": kind,
            "code": SPREAD_CODE.get(kind),
            "bp": [num(r[t], 1) for t in SPREAD_TENORS],
            "d1Bp": [None if o is None else d1(num(r[t], 1), num(o[t], 1))
                     for t in SPREAD_TENORS],
        })

    return {
        "asof": asof, "prev": prev,
        "source": "DB_FI(by ky).크레딧스프레드(daily)",
        "mirror": "원본이 없다 — 「크레딧」이 든 표가 다른 스키마에 0개(실측 2026-11-26)",
        "tenors": SPREAD_TENORS,
        "rows": rows,
        "compare": compare_spreads(dbro, ours),
    }


def _source_at(dbro, day: str) -> list[dict]:
    """그 날짜의 원천 스프레드 줄들. **대사는 반드시 같은 날로** 한다(아래 ★★★)."""
    cols = ", ".join(f"`{t}`" for t in SPREAD_TENORS)
    df = dbro.query(
        f"SELECT 종류, {cols} FROM {SPREAD} WHERE 기준일 = :a ORDER BY 종류",  # noqa: S608
        {"a": day})
    return [{"kind": str(r["종류"]), "code": SPREAD_CODE.get(str(r["종류"])),
             "bp": [num(r[t], 1) for t in SPREAD_TENORS]}
            for _, r in df.iterrows()]


def compare_spreads(dbro, ours: dict | None) -> dict:
    """원천 스프레드 ↔ **지금 화면이 셈한 것**(`credit_curve.json::vsBaseBp`).

    ★★★ 과제문 「replace spreads the screen computes today, **after checking they
      agree**; report any difference」 — 이 블록이 그 답이다. 수를 견주기 전에는
      「바꿔도 되나」를 못 답한다.
    """
    if not ours:
        return {"ok": False, "why": "credit_curve.json 을 못 읽었다 — 덤프를 먼저 돌려라"}

    #   ★★★ **같은 날로 뺀다.** 첫 판은 원천의 최신일(`spreads.asof`)과 우리 쪽
    #     `credit_curve.json` 의 기준일을 그냥 맞댔는데, 둘이 하루라도 다르면 **전 섹터가
    #     벌어진다**(실측: 우리 11-25 · 원천 11-27 에서 2.5Y+ 가 0.0 → 최대 2.1bp).
    #     이 리포가 2026-11-04 에 이미 밟은 덫이고 CLAUDE.md 에 「원천이 다르다고 적기 전에
    #     **같은 날로** 빼 봐라 … 수준 차는 원천 차와 날짜 차의 합이다」로 적혀 있다.
    #   ⇒ 대사는 **우리 쪽 기준일로 원천을 다시 읽어** 짝짓는다. `spreads.rows`(화면이
    #     그릴 것)는 그대로 원천의 최신일이다 — 두 블록의 기준일이 다른 것이 **설계**다.
    day = ours.get("asof")
    if not day:
        return {"ok": False, "why": "credit_curve.json 에 기준일이 없다"}
    rows = _source_at(dbro, day)
    if not rows:
        return {"ok": False, "why": f"원천에 {day} 줄이 없다 — 그날로는 못 댄다",
                "asofOurs": day}

    mine: dict[tuple[str, str], float] = {}
    for t in ours.get("types", []):
        for p in t.get("pts", []):
            v = p.get("vsBaseBp")
            if v is not None:
                mine[(t["code"], p["tenor"])] = float(v)

    cells, worst, n_same = [], None, 0
    for r in rows:
        code = r["code"]
        if code is None or code in GRADE_MISMATCH:
            continue
        for t, v in zip(SPREAD_TENORS, r["bp"], strict=True):
            o = mine.get((code, t))
            if o is None or v is None:
                continue
            d = round(v - o, 1)
            cells.append({"code": code, "kind": r["kind"], "tenor": t,
                          "source": v, "ours": o, "diffBp": d})
            n_same += abs(d) <= RECON_BP
            if worst is None or abs(d) > abs(worst["diffBp"]):
                worst = cells[-1]
    return {
        "ok": True,
        #   대사가 선 날 — **양쪽 다** 이 날짜다(위 ★★★).
        "asofOurs": day,
        "asofSource": day,
        "thresholdBp": RECON_BP,
        "n": len(cells),
        "nWithin": n_same,
        "worst": worst,
        "byTenor": by_tenor_verdict(cells),
        "excluded": GRADE_MISMATCH,
        #   실측 2026-11-25 — 자세한 근거는 `by_tenor_verdict` 머리말.
        "baseSwitch": "원천은 **2Y 까지 통안**, **2.5Y 부터 국고**를 기준선으로 쓴다. "
                      "우리는 전 구간 국고다 ⇒ 짧은 구간을 원천으로 갈면 전 섹터가 바뀐다",
        "verdict": "**안 바꾼다.** 2.5Y 이상 일곱 테너 × 섹터 다섯은 0.0bp 로 같으므로 "
                   "원천을 쓸 까닭이 없고, 2Y 아래는 기준선이 달라 바꾸면 뜻이 바뀐다. "
                   "회사채는 등급이 다르다(위 `excluded`). ⇒ 이 표는 **증인**으로만 쓴다",
        "cells": cells,
        #   ⚠ 짝이 안 지어지는 칸은 **적지 않는다** — 원천에 4Y·15Y·50Y 가 있고 우리 쪽에
        #     그 테너가 없어서 생기는 빈자리다(위 `credit.newTenors` 가 그 셋이다).
        "note": "짝은 code × tenor 로만 짓는다. 우리 쪽에 없는 테너는 칸을 안 만든다",
    }


def by_tenor_verdict(cells: list[dict]) -> list[dict]:
    """테너마다 「섹터가 갈렸나 **기준선이 갈렸나**」를 가른다.

    ★★★ 왜 이 가름이 필요한가 (실측 2026-11-25). 섹터 다섯이 **테너마다 똑같은 수**로
      벌어졌다(3M −6.4 · 6M +3.5 · 9M +9.5 · 1Y +4.3 · 1.5Y +4.9 · 2Y −2.3bp). 섹터가
      달라도 차가 같다면 갈린 것은 섹터가 아니라 **빼는 기준선**이다. 「국고 − 차」를
      금투협 격자와 맞춰 보니 **여섯 테너가 소수 넷째 자리까지 통안과 같았다**:
        3M 3.3250 · 6M 3.4150 · 9M 3.5400 · 1Y 3.6130 · 1.5Y 3.6270 · 2Y 3.6480
      그리고 2.5Y·3Y 이상은 **국고와 같다**(차 0.0bp).
      ⇒ 원천은 **2Y 까지 통안 기준**, **2.5Y 부터 국고 기준**으로 스프레드를 적는다.
        우리는 전 구간 국고 기준이다(`credit_curve.base = KTB`). 자료 오류가 **아니고**,
        그 사실을 모르고 짧은 구간을 원천으로 갈면 전 섹터의 단기 스프레드가 조용히 바뀐다.
    """
    out = []
    for t in SPREAD_TENORS:
        ds = [c["diffBp"] for c in cells if c["tenor"] == t]
        if not ds:
            continue
        spread = max(ds) - min(ds)
        out.append({
            "tenor": t, "n": len(ds), "min": min(ds), "max": max(ds),
            #   섹터끼리 0.2bp 안으로 같은 차 ⇒ **기준선**이 갈린 것이다.
            "kind": "same" if max(abs(x) for x in ds) <= RECON_BP
                    else ("base" if spread <= 0.2 else "sector"),
        })
    return out


def irs_block(dbro) -> dict:
    asof, prev = _two_dates(dbro, IRS, "irs_date")
    cols = ", ".join(k for k, _, _ in IRS_TENORS)
    #   하루의 **마지막** 줄이 그날 종가다(장중 줄이 여러 개다).
    last = dbro.query(
        f"SELECT irs_date, irs_time, {cols} FROM {IRS} "  # noqa: S608
        f"WHERE irs_date IN (:a, :p) ORDER BY irs_date, irs_time",
        {"a": asof, "p": prev or asof})
    if last.empty:
        raise RuntimeError("irs_infomax 가 빈 답을 줬다")
    last["d"] = last["irs_date"].astype(str).str[:10]
    close = last.groupby("d").tail(1).set_index("d")
    now = close.loc[asof]
    old = close.loc[prev] if prev in close.index else None

    #   장중 경로 — 그날 들어온 줄 전부. 원천이 **값이 바뀔 때만** 줄을 남긴다(465줄/일).
    path = last[last["d"] == asof]
    return {
        "asof": asof, "prev": prev,
        "tenors": [{"tenor": t, "years": y} for _, t, y in IRS_TENORS],
        "newTenors": list(IRS_NEW),
        "levels": [num(now[k]) for k, _, _ in IRS_TENORS],
        "d1Bp": [None if old is None else bp(num(now[k]), num(old[k]))
                 for k, _, _ in IRS_TENORS],
        "intraday": {
            "date": asof,
            "ticks": len(path),
            "times": [str(x)[-8:] for x in path["irs_time"]],
            "series": {t: [num(v) for v in path[k]] for k, t, _ in IRS_TENORS},
        },
        "shallow": "거래일 204 (2025-05-19~) — 1년·3년 백분위는 **원리상** 못 만든다",
    }


def irs_hist_block(dbro) -> dict:
    """IRS **일별 종가의 긴 이력** — `[테너][날짜]` 수준(%). 모양은 `risk.json::swap` 과 같다.

    ★ **테너가 전부 있는 날만** 남긴다. 한 칸이 빈 날을 끼우면 PCA 가 그 날에서 **가짜
      요인**을 만든다(`curvePcaModel.completeRows` 가 어차피 거르지만, 거기까지 흘려 보내면
      「날짜 2,317 인데 적합은 1,900」처럼 **두 수가 한 화면에 선다**).
    ⚠ 날짜축을 **한 벌** 준다 — 테너마다 제 날짜를 주면 부르는 쪽이 짝을 다시 맞춰야 하고,
      그 짝 맞추기가 틀리면 **하루 밀린 잔차**가 조용히 선다.
    """
    codes = [IRS_HIST_SRC + k for k, _, _ in IRS_HIST_TENORS]
    marks = ", ".join(f":c{i}" for i in range(len(codes)))
    df = dbro.query(
        f"SELECT trade_date, jcode, rate FROM {SWAP_HIST} "  # noqa: S608
        f"WHERE jcode IN ({marks}) AND rate IS NOT NULL ORDER BY trade_date",
        {f"c{i}": c for i, c in enumerate(codes)})
    if df.empty:
        raise RuntimeError(f"swap_hist 가 {IRS_HIST_SRC}* 로 빈 답을 줬다")

    #   `trade_date` 는 `char(8)` 이다(`20261201`) — ISO 로 적는다.
    by_day: dict[str, dict[str, float]] = {}
    for r in df.itertuples():
        s = str(r.trade_date)
        iso = f"{s[:4]}-{s[4:6]}-{s[6:8]}" if len(s) == 8 else s[:10]
        by_day.setdefault(iso, {})[str(r.jcode)[-3:]] = float(r.rate)

    keys = [k for k, _, _ in IRS_HIST_TENORS]
    dates = sorted(d for d, row in by_day.items() if all(k in row for k in keys))
    if not dates:
        raise RuntimeError(f"{IRS_HIST_SRC}* 에 테너 {len(keys)} 가 «다» 있는 날이 없다")
    levels = [[num(by_day[d][k]) for d in dates] for k in keys]

    #   창고에 있으나 **명세에 없는** 테너도 세어 둔다 — 「없다」와 「안 넣었다」는 다르다.
    extra = dbro.query(
        f"SELECT jcode, COUNT(DISTINCT trade_date) days FROM {SWAP_HIST} "  # noqa: S608
        f"WHERE jcode LIKE :p AND rate IS NOT NULL GROUP BY jcode ORDER BY jcode",
        {"p": IRS_HIST_SRC + "%"})
    spare = {str(r.jcode)[-3:]: int(r.days) for r in extra.itertuples()
             if str(r.jcode)[-3:] not in keys}

    return {
        "label": "KRW IRS (CD 3M) 일별 종가",
        "table": f"infomax_API.swap_hist ({IRS_HIST_SRC}*)",
        "unit": "%",
        "asof": dates[-1],
        "from": dates[0],
        "obs": len(dates),
        "tenors": [t for _, t, _ in IRS_HIST_TENORS],
        "years": [y for _, _, y in IRS_HIST_TENORS],
        "dates": dates,
        "levels": levels,
        #   명세에 있으나 창고에 **없는** 것 · 창고에 있으나 명세에 **없는** 것.
        "absentTenors": list(IRS_HIST_ABSENT),
        "spareTenors": spare,
        "sameCurveAs": "sim_portfolio.mkt_irs_close — 2026-12-01 겹치는 테너 열에서 0.00bp",
    }


def ois_block(dbro) -> dict:
    asof, prev = _two_dates(dbro, POOL, "`index`")
    cols = ", ".join(f"`{k}`" for k, _, _ in OIS_TENORS)
    df = dbro.query(
        f"SELECT `index` d, {cols}, KOFR FROM {POOL} "  # noqa: S608
        f"WHERE DATE(`index`) IN (:a, :p) ORDER BY `index`",
        {"a": asof, "p": prev or asof})
    df["k"] = df["d"].astype(str).str[:10]
    g = df.set_index("k")
    now, old = g.loc[asof], (g.loc[prev] if prev in g.index else None)
    return {
        "asof": asof, "prev": prev,
        "tenors": [{"tenor": t, "years": round(y, 4)} for _, t, y in OIS_TENORS],
        "levels": [num(now[k]) for k, _, _ in OIS_TENORS],
        "d1Bp": [None if old is None else bp(num(now[k]), num(old[k]))
                 for k, _, _ in OIS_TENORS],
        "kofr": {"now": num(now["KOFR"]),
                 "d1Bp": None if old is None else bp(num(now["KOFR"]), num(old["KOFR"]))},
    }


def build() -> dict:
    import dbro  # type: ignore

    ours = None
    p = WEB / "public" / "data" / "credit_curve.json"
    if p.exists():
        ours = json.loads(p.read_text(encoding="utf-8"))

    credit = credit_block(dbro)
    spreads = spread_block(dbro, ours)
    irs = irs_block(dbro)
    irs_hist = irs_hist_block(dbro)
    ois = ois_block(dbro)

    meta = []
    for label, table, col in (
        ("등급별 민평 격자", "infomax_API.kofia_siga_matrix", "bas_dt"),
        ("원천 크레딧 스프레드", "DB_FI(by ky).크레딧스프레드(daily)", "기준일"),
        ("IRS(장중 포함)", "infomax_API.irs_infomax", "irs_date"),
        ("IRS 일별 종가(긴 이력)", "infomax_API.swap_hist", "trade_date"),
        ("OIS · KOFR", "infomax.daily_data_pool_v3", "index"),
    ):
        sch, tb = table.split(".", 1)
        r = dbro.query(
            f"SELECT COUNT(*) n, COUNT(DISTINCT `{col}`) d, MIN(`{col}`) mn, MAX(`{col}`) mx "  # noqa: S608
            f"FROM `{sch}`.`{tb}`").iloc[0]
        meta.append({"label": label, "table": table, "datecol": col,
                     "rows": int(r["n"]), "dates": int(r["d"]),
                     "min": str(r["mn"])[:10], "max": str(r["mx"])[:10]})

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        #   ★ **패널마다 제 기준일**이다(CLAUDE.md 「덤프는 같은 날이 아니다」). 한 날짜로
        #     묶으면 나머지가 거짓이 된다.
        "asof": {"credit": credit["asof"], "spreads": spreads["asof"],
                 "irs": irs["asof"], "irsHist": irs_hist["asof"], "ois": ois["asof"]},
        "credit": credit,
        "spreads": spreads,
        "irs": irs,
        "irsHist": irs_hist,
        "ois": ois,
        "source": meta,
        "absent": [
            {"id": "curve_src.kofia.tenors21",
             "label": "금투협 격자의 「21 테너」",
             "reason": "표에는 테너 열이 **16개**예요(`y_3m`~`y_50y`). 21은 과제문의 수이고 "
                       "원천에 없어요 — 세어서 적어요."},
            #   ★ 2026-12-02 에 **닫혔다** — `irsHist` 가 `swap_hist` PB@ 로 2,317일을 든다.
            #     남은 구멍은 **테너 둘**이고 그것은 창고에 아예 없다.
            {"id": "curve_src.irsHist.tenors",
             "label": "IRS 3M 과 50Y",
             "reason": "KRW IRS 로 창고를 다 봤는데 **3M 과 50Y 는 어느 표에도 없어요** "
                       "(`swap_hist` 는 빈 답 · `irs_infomax` 에는 그 열이 없어요). "
                       "지어내지 않고 비워 둬요 — 11Y·25Y·30Y 는 이제 들어와요."},
            {"id": "curve_src.spreads.mirror",
             "label": "원천 스프레드의 원본 표",
             "reason": "`DB_FI(by ky)` 에만 있어요. 「크레딧」이 든 표를 전 스키마에서 찾으면 "
                       "**이 한 장**이에요 — 거울을 쓰는 까닭을 여기 적어 둬요."},
        ],
    }


def main(argv: list[str]) -> int:
    d = build()
    for m in d["source"]:
        print(f"  {m['label']:<18s} {m['table']:<42s} 행 {m['rows']:>9,} · "
              f"날짜 {m['dates']:>6,} · {m['min']} ~ {m['max']}")

    c = d["credit"]
    print(f"\n  등급 격자 {c['asof']} (직전 {c['prev']}) · 줄 {len(c['rows'])} · "
          f"테너 {len(c['tenors'])} · 새로 여는 테너 {', '.join(c['newTenors'])}")
    g = c["govt"]
    if g:
        tn = [t["tenor"] for t in c["tenors"]]
        pick = [(t, g["levels"][tn.index(t)]) for t in ("3M", "3Y", "4Y", "15Y", "50Y")]
        print("  국고채권: " + " · ".join(f"{t} {v}" for t, v in pick))

    ih = d["irsHist"]
    print(f"\n  IRS 일별 이력 {ih['from']} ~ {ih['asof']} · 거래일 {ih['obs']:,} · "
          f"테너 {len(ih['tenors'])} ({' '.join(ih['tenors'])})")
    print(f"    창고에 없는 테너 {', '.join(ih['absentTenors'])} · "
          f"명세 밖 여분 {', '.join(sorted(ih['spareTenors'])) or '-'}")

    s = d["spreads"]
    cm = s["compare"]
    print(f"\n  원천 스프레드 {s['asof']} · 종류 {len(s['rows'])}")
    if cm.get("ok"):
        print(f"  대사: 짝 {cm['n']} · {cm['thresholdBp']}bp 안 {cm['nWithin']}")
        for b in cm["byTenor"]:
            mark = {"same": "같다", "base": "**기준선이 갈렸다**", "sector": "섹터가 갈렸다"}[b["kind"]]
            print(f"    {b['tenor']:>5s} 섹터 {b['n']} · 차 {b['min']:+.1f}~{b['max']:+.1f}bp  {mark}")
        for code, why in cm["excluded"].items():
            print(f"    ⛔ {code} 는 대사에서 뺐다 — {why}")
    else:
        print(f"  ⛔ 대사 못 함 — {cm['why']}")

    i = d["irs"]
    tn = [t["tenor"] for t in i["tenors"]]
    print(f"\n  IRS {i['asof']} · 장중 {i['intraday']['ticks']}줄 · "
          f"새로 여는 테너 {', '.join(i['newTenors'])}")
    print("  " + " · ".join(f"{t} {i['levels'][tn.index(t)]}"
                            for t in ("3Y", "10Y", "11Y", "20Y", "30Y")))

    o = d["ois"]
    on = [t["tenor"] for t in o["tenors"]]
    print(f"\n  OIS {o['asof']} · KOFR {o['kofr']['now']}")
    print("  " + " · ".join(f"{t} {o['levels'][on.index(t)]}"
                            for t in ("1W", "3M", "1Y", "3Y", "10Y")))
    for a in d["absent"]:
        print(f"  ⛔ {a['id']}")

    if "--write" in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_bytes(json.dumps(d, ensure_ascii=False, indent=1).encode("utf-8"))
        print(f"\n[썼다] {OUT.relative_to(WEB)} · {OUT.stat().st_size / 1024:.0f}KB")
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
