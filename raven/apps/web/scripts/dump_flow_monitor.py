# -*- coding: utf-8 -*-
"""FLOW 모니터가 더 받아야 하는 셋 → `public/data/flow_monitor.json`.

    python scripts/dump_flow_monitor.py            # 찍어만 본다
    python scripts/dump_flow_monitor.py --write    # 쓴다

**새 파일이다 — 기존 `flow_*.json` 을 한 바이트도 안 고친다.** 저 파일들을 읽는 자리가
이 레인 밖에도 있다(실측 2026-11-23: `today/_Snapshot`·`today/_brief`·`today/_parts` 가
`flow_futures`·`flow_daily` 를, `admin/data-status` 가 `flow_lending` 을 읽는다. 가드도 다섯).
⇒ 더하기만 한다.

담는 것 셋 — 전부 지금 화면이 **못 받던** 것이다:

① `lending` — **종목별 «대차 비율» 의 일별 이력.** `flow_lending.json` 은 오늘 상위 열둘의
   스칼라뿐이라 1주·1개월·3개월 변화 점수도, 1년 범위 띠도 원리상 못 그렸다.
   비율 = `당일대차잔량(백만원)/100 ÷ 발행액(억원)`. 종목은 **오늘 비율 순**으로 고른다
   (앞 판은 «잔량 절대액» 순이라 상위 열둘이 전부 20·30년물이었다).

② `maturity` — 국고·통안 현물 순매수를 **잔존만기 칸**으로([OWNER 2026-11-23] 결정 ③).
   `flow_daily.byTenor` 는 지표물 테너(`소분류명`)이고 **잔존만기가 아니다.** 자는 같은 표의
   `만기일` 열이고 칸은 `lib/flowmonitor.ts::maturityBucket` 과 **같은 경계**(1·3·5·10년)다.
   ⚠ 상위/하위 5 는 창 합만 쓰므로 **일별 계열을 안 싣는다** — 5일·20일 합 둘이면 된다.

③ `frgn` — **진짜 외국인 보유 비중**([OWNER 2026-11-23] 결정 ④).
   분자 `ktb_lending_balance.frgn_balance`(억원) · 분모 `infomax.국고통_상장잔액`(만원÷10,000).
   ★★★ 분모에서 **STRIPS(`원금이자분리채권`)를 뺀다** — 원채권에서 쪼갠 것이라 이중계상이다.
     실측 2026-11-19: 넣으면 22.92% · 빼면 **25.46%** 이고 공표되는 외국인 국고채 보유 비중이
     뒤쪽이다.
   ⚠ 통안 분모 커버리지가 얕다(2026-11-19 **12종 32.8조** · 1년 전 20종 94.4조 · 살아 있는
     통안은 32종) ⇒ 종목 수를 같이 실어 화면이 들고 말하게 한다.
   ⚠ `frgn_balance` 는 **2026-01-02 부터**라 1년 창이 안 찬다 — 백분위·띠는 화면이 `n/a`.

★ 「잔고수량」은 여기 **안 쓴다.** 그건 상장 이후 누적 순매수이고(은행 음수 행 50.9%)
  상장잔액으로 나누면 음수 비중이 나온다. 2026-11-23 에 스키마 열여덟을 훑어 진짜 보유
  계열을 찾았고, 후보 `Mirae_DB_통합.종목별 {주체} 보유잔고` 아홉은 **같은 자료의 다른
  이름**이었다(열 `{주체}_잔고수량` · 은행 음수 50.92%). 까닭은 `docs/RULE_CHANGES.md`.
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "flow_monitor.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

HOLIDAY = "`DB_FI(by ky)`.`휴장일`"
DAILY = "`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`"
DAILY_LABEL = "DB_FI(by ky).국고통안_주체별순매수(daily)"
DBFI = "`DB_FI(by ky)`.`ktb_lending_balance`"
LEND = "`infomax`.`국고통_당일대차잔량`"
LISTED = "`infomax`.`국고통_상장잔액`"
#   A.5 — 외국인 **종목별 잔고**와 그 종목의 **만기일**.
FRGN_QTY = "`infomax`.`국고통_외국인_잔고수량`"
KTB_INFO = "`infomax_API`.`ktb_issue_info`"
MSB_INFO = "`infomax_API`.`msb_issue_info`"

#   백만원 → 억원(대차) · 만원 → 억원(상장잔액). 둘이 **다르다** — 두 덤프가 각각 실측해 뒀다.
MILWON_PER_EOK = 100
MANWON_PER_EOK = 10_000

#   비율 이력 창. 1년 띠(250)에 더해 3개월 변화를 재려면 60 이 더 있어야 한다.
LEND_DAYS = 320
#   종목은 **비율 순** 상위 N 을 묶음마다. 화면은 일곱을 세우고 나머지는 여분이다.
LEND_TOP = 12
#   상위/하위 5 의 창 둘.
PICK_WINS = (5, 20)
#   11분류 — `dump_flow_daily.py` 와 **같은 목록·같은 순서**.
INVESTORS = ["외국인", "은행", "보험+기금", "자산운용(공모)", "자산운용(사모)",
             "종금/상호", "정부", "기타법인", "개인", "선물", "증권사"]
#   담는 두 묶음. 국민주택채권은 범위 밖이다(결정 ③ 「국고·통안」).
MIDS = ["국고채권", "통안증권"]
TYPE_OF = {"국고채권": "국고", "통안증권": "통안"}
#   원채권에서 쪼갠 것 — 분모에 넣으면 이중계상이다.
STRIP_SUB = "원금이자분리채권"
#   `lib/flowmonitor.ts::maturityBucket` 과 **같은 경계**. 둘이 갈리면 화면과 덤프가 다른 칸을 센다.
BUCKETS = ["1Y 미만", "1-3Y", "3-5Y", "5-10Y", "10Y 초과"]


def bucket_of(years: float | None) -> str | None:
    if years is None or years != years:
        return None
    if years < 1:
        return "1Y 미만"
    if years < 3:
        return "1-3Y"
    if years < 5:
        return "3-5Y"
    if years < 10:
        return "5-10Y"
    return "10Y 초과"


def _num(x: object, nd: int = 2) -> float | None:
    """NULL·NaN 은 **0 이 아니다.**"""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    if f != f:
        return None
    return round(f, nd)


def _d(x: object) -> str | None:
    return None if x is None else str(x)[:10]


def business_days_between(dbro, after: str, before: str) -> int:
    """KR 영업일로 센 나이 — 옆 덤프 둘과 **같은 정의**다."""
    hol = {str(x) for x in dbro.query(
        f"SELECT 기준일 FROM {HOLIDAY} WHERE 기준일 > :a AND 기준일 < :b",
        {"a": after, "b": before})["기준일"]}
    a = dt.date.fromisoformat(after)
    b = dt.date.fromisoformat(before)
    n = 0
    while a < b:
        a += dt.timedelta(days=1)
        if a.weekday() < 5 and a.isoformat() not in hol:
            n += 1
    return n


def master(dbro):
    """표준코드 → 이름·분류·만기일. **종목마다 마지막으로 본 줄**을 쓴다."""
    m = dbro.query(f"""
        SELECT a.표준코드 code, a.채권명 nm, a.중분류명 mid, a.소분류명 sub, a.만기일 mat
        FROM {DAILY} a
        JOIN (SELECT 표준코드 c, MAX(기준일) d FROM {DAILY} GROUP BY 표준코드) b
          ON b.c = a.표준코드 AND b.d = a.기준일
    """)
    return m.drop_duplicates("code").set_index("code")


def lending_block(dbro, mst, asof: str) -> tuple[dict, list[dict]]:
    """① 종목별 비율 이력 — 오늘 비율 순 상위 N 을 묶음마다."""
    absent: list[dict] = []
    dates = [str(x)[:10] for x in dbro.query(
        f"SELECT DISTINCT DATE(일자) d FROM {LEND} ORDER BY d DESC LIMIT :k",
        {"k": LEND_DAYS})["d"]][::-1]
    if not dates:
        return {}, [{"id": "lending", "label": "종목별 대차 비율 이력", "reason": "대차잔량 표가 비었다"}]
    first = dates[0]

    bal = dbro.query(
        f"SELECT DATE(일자) d, 종목코드 code, 당일대차잔량 v FROM {LEND} "
        "WHERE DATE(일자) BETWEEN :a AND :b", {"a": first, "b": asof})
    iss = dbro.query(
        f"SELECT 기준일 d, 표준코드 code, 발행액 v FROM {DAILY} "
        "WHERE 기준일 BETWEEN :a AND :b", {"a": first, "b": asof})
    bal["d"] = bal["d"].astype(str).str[:10]
    iss["d"] = iss["d"].astype(str).str[:10]
    #   ★★★ **발행액을 앞으로 채운다.** `주체별순매수` 는 그 종목이 **거래된 날만** 줄이
    #   있어서 발행액이 뚝뚝 끊긴다(실측 2026-11-23: `KR103502G4C9` 가 대차 322일 중
    #   발행액 **148일**). 그냥 조인하면 비율 계열에 구멍이 나고 ① 관측이 250 밑으로
    #   떨어져 1년 띠가 영영 `n/a` 이고 ② **통안이 통째로 빠진다**(오늘 안 거래된 종목이
    #   `today` 에서 사라진다 — 첫 판에서 통안 0종이었다).
    #   발행잔액은 **거래가 없다고 사라지는 양이 아니다** ⇒ 앞으로 채우는 것이 맞다.
    #   ⚠ 뒤로는 안 채운다 — 발행 전에 잔액을 지어내는 것이다.
    iss_w = iss.pivot_table(index="d", columns="code", values="v", aggfunc="last")
    iss_w = iss_w.reindex(sorted(set(iss_w.index) | set(dates))).ffill().reindex(dates)
    iss_f = iss_w.stack().rename("v_iss").reset_index()
    iss_f.columns = ["d", "code", "v_iss"]
    #   비율 = 대차잔량(억원) ÷ 발행액(억원) × 100.
    j = bal.rename(columns={"v": "v_bal"}).merge(iss_f, on=["d", "code"])
    j = j[j["v_iss"] > 0]
    #   ★★★ **STRIPS 를 뺀다.** 쪼갠 조각의 `발행액` 과 대차잔량이 같은 자가 아니라서
    #   비율이 **121.7%** 로 나온다(실측 2026-11-23 `KRC035LP5695`) — 빌려줄 수 있는 양이
    #   있는 양보다 많다는 뜻이니 그 수는 측정이 아니다. 분모 쪽(③)에서 빼는 까닭과 같다.
    strips = {c for c, s in mst["sub"].items() if s == STRIP_SUB}
    j = j[~j["code"].isin(strips)]
    j["ratio"] = j["v_bal"] / MILWON_PER_EOK / j["v_iss"] * 100.0
    #   ⚠ 100% 를 넘는 비율은 **버린다**(0 이 아니라 못 잰 것). 남아 있으면 자 밖으로 나가고,
    #   무엇보다 「빌려준 양 > 있는 양」은 자료가 틀렸다는 신호지 신호가 아니다.
    over = int((j["ratio"] > 100).sum())
    j = j[j["ratio"] <= 100]

    today = j[j["d"] == asof].set_index("code")
    if today.empty:
        return {}, [{"id": "lending", "label": "종목별 대차 비율 이력",
                     "reason": f"{asof} 에 대차잔량 × 발행액 이 겹치는 종목이 없다"}]

    picked: list[str] = []
    by_type: dict[str, list[str]] = {}
    for mid in MIDS:
        codes = [c for c in today.index if mst["mid"].get(c) == mid]
        rank = today.loc[codes].sort_values("ratio", ascending=False)
        take = list(rank.index[:LEND_TOP])
        by_type[TYPE_OF[mid]] = take
        picked += [c for c in take if c not in picked]
    #   「전체」는 둘을 한 자에 놓고 다시 매긴다 — 묶음 안 순위와 다를 수 있다.
    by_type["전체"] = list(
        today.loc[picked].sort_values("ratio", ascending=False).index[:LEND_TOP])

    wide = j[j["code"].isin(picked)].pivot_table(
        index="d", columns="code", values="ratio", aggfunc="last").reindex(dates)
    issues = []
    for c in picked:
        col = wide[c] if c in wide.columns else None
        row = today.loc[c]
        issues.append({
            "code": c,
            "name": str(mst["nm"].get(c) or ""),
            "sub": str(mst["sub"].get(c) or ""),
            "type": TYPE_OF.get(str(mst["mid"].get(c) or ""), "기타"),
            "ratios": [None if col is None or v != v else round(float(v), 4)
                       for v in (col if col is not None else [])] or [None] * len(dates),
            "balance": _num(float(row["v_bal"]) / MILWON_PER_EOK, 1),
            "issue": _num(float(row["v_iss"]), 0),
        })
    if over or strips:
        absent.append({
            "id": "lending-unmeasurable",
            "label": "비율을 못 재는 종목",
            "reason": f"STRIPS {len(strips)}종(쪼갠 조각이라 발행액과 대차잔량이 같은 자가 아니다) + "
                      f"비율 100% 초과 {over}칸을 뺐다 — 0 이 아니라 못 잰 것이다",
        })
    short = [i["code"] for i in issues if sum(x is not None for x in i["ratios"]) < 250]
    if short:
        absent.append({
            "id": "lending-young",
            "label": "1년을 못 채운 종목",
            "reason": f"{len(short)}종목이 관측 250일 미만이라 범위 띠·점수가 n/a 다 "
                      f"({' · '.join(short[:4])})",
        })
    return {
        "unit": "%",
        "days": len(dates),
        "dates": dates,
        "byType": by_type,
        "issues": issues,
        "pctMax": _num(float(today["ratio"].max()), 1),
    }, absent


def maturity_block(dbro, pd, asof: str) -> tuple[dict, list[dict]]:
    """② 잔존만기 칸 × 주체 — 상위/하위 5 가 쓰는 창 합 둘."""
    days = [str(x)[:10] for x in dbro.query(
        f"SELECT DISTINCT 기준일 d FROM {DAILY} ORDER BY d DESC LIMIT :k",
        {"k": max(PICK_WINS)})["d"]]
    cols = ", ".join(f"`{c}`" for c in INVESTORS)
    raw = dbro.query(
        f"SELECT 기준일 d, 표준코드 code, 만기일 mat, 중분류명 mid, {cols} FROM {DAILY} "
        "WHERE 기준일 BETWEEN :a AND :b AND 중분류명 IN :mids",
        {"a": days[-1], "b": asof, "mids": tuple(MIDS)})
    raw["d"] = raw["d"].astype(str).str[:10]
    yrs = (pd.to_datetime(raw["mat"]) - pd.to_datetime(raw["d"])).dt.days / 365.0
    raw["bucket"] = [bucket_of(y) for y in yrs]
    #   통안은 전부 2년 안쪽이라 만기 칸으로 가르면 칸 둘에 몰린다 ⇒ **한 칸**으로 둔다.
    raw["cell"] = [
        "통안" if m == "통안증권" else f"국고 {b}"
        for m, b in zip(raw["mid"], raw["bucket"])
    ]
    out: dict[str, dict[str, dict[str, float | None]]] = {}
    for win in PICK_WINS:
        keep = raw[raw["d"].isin(days[:win])]
        g = keep.groupby("cell")[INVESTORS].sum(min_count=1)
        out[f"d{win}"] = {
            cell: {inv: _num(v, 0) for inv, v in row.items() if _num(v, 0) is not None}
            for cell, row in g.iterrows()
        }
    absent = [{
        "id": "maturity-nhf",
        "label": "국민주택채권",
        "reason": "결정 ③ 의 범위가 「국고·통안」이라 안 담는다. 원천에는 있다(오늘 35종목)",
    }]
    return {
        "unit": "억원",
        "asof": asof,
        "from": days[-1],
        "buckets": [f"국고 {b}" for b in BUCKETS] + ["통안"],
        "investors": INVESTORS,
        "wins": list(PICK_WINS),
        "sums": out,
    }, absent


def frgn_block(dbro, mst) -> tuple[dict, list[dict]]:
    """③ 외국인 보유 비중 — 합계 / 국고 / 통안. 분모에서 STRIPS 를 뺀다."""
    span = dbro.query(
        f"SELECT MIN(deal_date) a, MAX(deal_date) b, COUNT(DISTINCT deal_date) n "
        f"FROM {DBFI} WHERE frgn_balance IS NOT NULL").iloc[0]
    if span["n"] is None or int(span["n"]) == 0:
        return {}, [{"id": "frgn", "label": "외국인 보유 비중",
                     "reason": f"{DBFI} 의 frgn_balance 가 비었다"}]
    lo, hi = str(span["a"])[:8], str(span["b"])[:8]

    fr = dbro.query(
        f"SELECT deal_date d, isin code, frgn_balance v FROM {DBFI} "
        "WHERE frgn_balance IS NOT NULL AND deal_date BETWEEN :a AND :b",
        {"a": lo, "b": hi})
    fr["d"] = fr["d"].astype(str).str[:4] + "-" + fr["d"].astype(str).str[4:6] + "-" + \
        fr["d"].astype(str).str[6:8]
    ls = dbro.query(
        f"SELECT DATE(일자) d, 종목코드 code, 상장잔액 v FROM {LISTED} "
        "WHERE DATE(일자) BETWEEN :a AND :b",
        {"a": f"{lo[:4]}-{lo[4:6]}-{lo[6:]}", "b": f"{hi[:4]}-{hi[4:6]}-{hi[6:]}"})
    ls["d"] = ls["d"].astype(str).str[:10]
    ls["eok"] = ls["v"] / MANWON_PER_EOK

    mid = mst["mid"].to_dict()
    sub = mst["sub"].to_dict()
    ls["type"] = [TYPE_OF.get(str(mid.get(c) or ""), "기타") for c in ls["code"]]
    ls["strip"] = [sub.get(c) == STRIP_SUB for c in ls["code"]]
    ls = ls[~ls["strip"]]                     # ★ 이중계상 제거
    fr = fr[fr["code"].isin(set(ls["code"]))]
    fr = fr.merge(ls[["d", "code", "type"]], on=["d", "code"], how="inner")

    dates = sorted(set(ls["d"]) & set(fr["d"]))
    rows: dict[str, dict] = {}
    for key, sel_l, sel_f in (
        ("합계", ls["type"].isin(["국고", "통안"]), fr["type"].isin(["국고", "통안"])),
        ("국고", ls["type"] == "국고", fr["type"] == "국고"),
        ("통안", ls["type"] == "통안", fr["type"] == "통안"),
    ):
        den = ls[sel_l].groupby("d")["eok"].sum().reindex(dates)
        num = fr[sel_f].groupby("d")["v"].sum().reindex(dates).fillna(0.0)
        codes = ls[sel_l].groupby("d")["code"].nunique().reindex(dates)
        share = (num / den * 100.0).where(den > 0)
        rows[key] = {
            "share": [None if v != v else round(float(v), 3) for v in share],
            "codes": None if codes.empty else int(codes.iloc[-1]),
            "listedEok": _num(float(den.iloc[-1]), 0) if len(den) else None,
            "frgnEok": _num(float(num.iloc[-1]), 0) if len(num) else None,
        }
    absent = [
        {"id": "frgn-short", "label": "외국인 보유 비중의 1년 창",
         "reason": f"frgn_balance 가 {dates[0] if dates else '?'} 부터라 관측 {len(dates)}일 — "
                   "250 을 못 채워 백분위·범위 띠가 n/a 다. 「없어서」가 아니라 「얕아서」다"},
        {"id": "frgn-msb-coverage", "label": "통안 상장잔액 커버리지",
         "reason": f"{LISTED} 의 통안이 오늘 {rows.get('통안', {}).get('codes')}종목이다 "
                   "(1년 전 20종 94.4조 · 살아 있는 통안은 32종) — 수는 적되 종목 수를 같이 싣는다"},
        {"id": "frgn-other", "label": "특수채·은행채 외국인 보유",
         "reason": "원천이 국고·통안만 담는다(국고통_* · ktb_*). 다른 표를 못 찾았다"},
    ]
    return {"unit": "%", "dates": dates, "rows": rows,
            "stripExcluded": True, "stripNote": f"분모에서 {STRIP_SUB} 를 뺀다 — 이중계상"}, absent


#   ── A.5 외국인 **만기 구성** ────────────────────────────────────────────────
#
#   [OWNER 2026-12-02 A.5] 「build it from `infomax.국고통_외국인_잔고수량` joined to issue
#   maturity (from the issue master already in MySQL), bucketed by remaining maturity, in
#   the dump builder; wire the panel; tooltip with the bucket definition and data date.」
#
#   ★★★ **그 칸은 「창고에 없다」로 닫혀 있었다 — 틀렸다.** `flow/holdings` 의 오른쪽
#     아래가 「만기 구간별 외국인 보유 구성비 — 창고에 그 축이 없다」였고, 가장 가까운
#     것으로 `flow_monitor.maturity`(구간별 **순매수 흐름**)를 들었다. 실측 2026-12-02:
#       · `infomax.국고통_외국인_잔고수량` — 345,502행 · 종목 439 · 2005-09-20~2026-12-01
#       · 마지막 날 **153종목**, `ktb_issue_info`(493) ∪ `msb_issue_info`(186) 과
#         **153/153 이 붙는다**(못 붙은 수량 0).
#     ⇒ 「축이 없다」가 아니라 **두 표를 안 이었던 것**이다. 「없다」를 적기 전에 창고를
#       다 보라는 그 규칙의 자리다.
#
#   ⚠ **잔존만기는 기준일에서 센다**(발행일이 아니다) — 「만기 구간별」은 오늘 기준의 물음이다.
#   ⚠ 구간은 **수급 쪽과 같은 글자**다(`maturity_block` 의 그것) — 한 화면에서 같은 축이
#     두 이름으로 서면 트레이더가 둘을 다른 것으로 읽는다. 다만 이쪽은 **국고·통안을
#     가르지 않는다**(구성비의 분모가 「외국인이 가진 전부」라서) ⇒ 꼬리말이 다르다.
MIX_EDGES = ((1.0, "1Y 미만"), (3.0, "1-3Y"), (5.0, "3-5Y"), (10.0, "5-10Y"))
MIX_LAST = "10Y 초과"


def frgn_mix_block(dbro, pd) -> tuple[dict, list[dict]]:
    """④ 외국인 **만기 구성** — 종목별 잔고 × 그 종목의 잔존만기."""
    asof = _d(dbro.query(f"SELECT MAX(일자) d FROM {FRGN_QTY}").iloc[0]["d"])  # noqa: S608
    if asof is None:
        return {}, [{"id": "frgn-mix", "label": "외국인 만기 구성",
                     "reason": f"{FRGN_QTY} 가 비었다"}]
    df = dbro.query(
        f"SELECT f.종목코드 code, f.외국인_잔고수량 qty, "  # noqa: S608
        f"COALESCE(k.만기일, m.만기일) mat, "
        f"CASE WHEN k.표준코드 IS NOT NULL THEN '국고' "
        f"     WHEN m.표준코드 IS NOT NULL THEN '통안' ELSE NULL END grp "
        f"FROM {FRGN_QTY} f "
        f"LEFT JOIN {KTB_INFO} k ON k.표준코드 = f.종목코드 "
        f"LEFT JOIN {MSB_INFO} m ON m.표준코드 = f.종목코드 "
        f"WHERE f.일자 = :d AND f.외국인_잔고수량 > 0",
        {"d": asof})
    if len(df) == 0:
        return {}, [{"id": "frgn-mix", "label": "외국인 만기 구성",
                     "reason": f"{FRGN_QTY} 의 {asof} 줄이 0 이다"}]

    base = pd.Timestamp(asof)
    df["years"] = (pd.to_datetime(df["mat"]) - base).dt.days / 365.25
    #   ⚠ 만기를 **못 찾은 줄은 버리지 않는다** — 제 칸(`못 이음`)에 세우고 수를 적는다.
    #     버리면 구성비의 분모가 조용히 줄어 「100% 가 아닌 100%」가 된다.
    unmatched = df["mat"].isna()

    def bucket(y) -> str:
        for edge, name in MIX_EDGES:
            if y < edge:
                return name
        return MIX_LAST

    df["bucket"] = [None if u else bucket(y) for u, y in zip(unmatched, df["years"])]
    names = [n for _, n in MIX_EDGES] + [MIX_LAST]
    total = float(df["qty"].sum())
    rows = []
    for n in names:
        sel = df["bucket"] == n
        q = float(df.loc[sel, "qty"].sum())
        rows.append({"id": n, "label": n, "qty": _num(q, 0),
                     "pct": _num(q / total * 100.0, 1) if total > 0 else None,
                     "codes": int(sel.sum())})
    miss_q = float(df.loc[unmatched, "qty"].sum())
    absent: list[dict] = []
    if unmatched.any():
        rows.append({"id": "못 이음", "label": "못 이음", "qty": _num(miss_q, 0),
                     "pct": _num(miss_q / total * 100.0, 1) if total > 0 else None,
                     "codes": int(unmatched.sum())})
        absent.append(
            {"id": "frgn-mix-unmatched", "label": "만기를 못 이은 외국인 보유 종목",
             "reason": f"{int(unmatched.sum())}종목 · 수량의 "
                       f"{miss_q / total * 100.0:.1f}% 가 {KTB_INFO}·{MSB_INFO} 에 없다. "
                       "버리지 않고 제 칸에 세운다 — 버리면 분모가 조용히 줄어든다"})
    return {
        "unit": "수량(원)",
        "asof": asof,
        "codes": int(len(df)),
        "total": _num(total, 0),
        #   구간의 **정의**를 글로 싣는다 — 말풍선이 이 글자를 그대로 쓴다(두 자리에 안 적는다).
        "bucketDef": f"잔존만기 = 만기일 − {asof}. 1Y 미만 · 1-3Y · 3-5Y · 5-10Y · 10Y 초과 "
                     "다섯 칸이고 경계는 왼쪽이 닫힌 구간이다(1Y 는 1-3Y 에 든다)",
        "source": f"{FRGN_QTY} × ({KTB_INFO} ∪ {MSB_INFO})",
        "rows": rows,
    }, absent


def build() -> dict:
    import dbro
    import pandas as pd

    asof = _d(dbro.query(f"SELECT MAX(기준일) d FROM {DAILY}").iloc[0]["d"])
    assert asof is not None
    today = dt.date.today().isoformat()
    age = business_days_between(dbro, asof, today) if asof < today else 0
    mst = master(dbro)

    lending, a1 = lending_block(dbro, mst, asof)
    maturity, a2 = maturity_block(dbro, pd, asof)
    frgn, a3 = frgn_block(dbro, mst)
    frgnMix, a4 = frgn_mix_block(dbro, pd)

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today,
        "asof": asof,
        #   나이는 `level` 한 칸으로만 넘긴다 — 영업일 수를 따로 실으면 읽는 자가 없고
        #   `check_dump_consumers` 가 그걸 잡는다(실측 2026-11-23). 화면은 `asof` 를 적는다.
        "level": "current" if age == 0 else "stale",
        "sources": [
            {"id": "lending", "table": "infomax.국고통_당일대차잔량 × " + DAILY_LABEL + ".발행액"},
            {"id": "maturity", "table": DAILY_LABEL + ".만기일"},
            {"id": "frgnMix", "table": "infomax.국고통_외국인_잔고수량 × "
                                      "infomax_API.{ktb,msb}_issue_info"},
            {"id": "frgn", "table": "DB_FI(by ky).ktb_lending_balance.frgn_balance × "
                                    "infomax.국고통_상장잔액"},
        ],
        "lending": lending,
        "maturity": maturity,
        "frgn": frgn,
        "frgnMix": frgnMix,
        "absent": a1 + a2 + a3 + a4,
    }


def main() -> None:
    d = build()
    print(f"  기준일 {d['asof']} ({d['level']})")
    lg = d["lending"]
    if lg:
        print(f"  ① 대차 비율 이력 — {lg['days']}일 · 종목 {len(lg['issues'])} "
              f"· 오늘 최대 {lg['pctMax']}%")
        for k, v in lg["byType"].items():
            print(f"       {k:4s} {len(v)}종")
        for i in lg["issues"][:5]:
            obs = sum(x is not None for x in i["ratios"])
            print(f"       {i['code']:<14} {i['name'][:22]:<24} {i['sub']:<5} "
                  f"{i['ratios'][-1]!s:>8}% · 관측 {obs}")
    mt = d["maturity"]
    if mt:
        print(f"  ② 잔존만기 칸 — {mt['from']} ~ {mt['asof']} · 칸 {len(mt['buckets'])}")
        s20 = mt["sums"]["d20"]
        pairs = sorted(((v, f"{inv} / {cell}") for cell, r in s20.items()
                        for inv, v in r.items()), reverse=True)
        for v, lab in pairs[:3]:
            print(f"       상위 {lab:<28} {v:>+12,.0f} 억원")
        for v, lab in pairs[-3:]:
            print(f"       하위 {lab:<28} {v:>+12,.0f} 억원")
    fg = d["frgn"]
    if fg:
        print(f"  ③ 외국인 보유 비중 — {fg['dates'][0]} ~ {fg['dates'][-1]} "
              f"· 관측 {len(fg['dates'])}일 · STRIPS 제외")
        for k, r in fg["rows"].items():
            last = next((x for x in reversed(r["share"]) if x is not None), None)
            print(f"       {k:4s} {last!s:>7}%  상장 {r['listedEok']!s:>12} 억원 "
                  f"· 종목 {r['codes']}")
    mx = d.get("frgnMix") or {}
    if mx.get("rows"):
        print(f"  ④ 외국인 만기 구성 — {mx['asof']} · 종목 {mx['codes']} · 수량 합 {mx['total']}")
        for r in mx["rows"]:
            print(f"       {r['label']:<8s} {r['pct']!s:>6}%  종목 {r['codes']:>3}  수량 {r['qty']}")
    for a in d["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:72]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 종목 {len(back['lending']['issues'])} "
          f"· 칸 {len(back['maturity']['buckets'])} · 비중 줄 {len(back['frgn']['rows'])} "
          f"· 못 쓴 것 {len(back['absent'])}")


if __name__ == "__main__":
    main()
