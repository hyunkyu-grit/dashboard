"""대차(숏) — 잔량·거래·상환 → `public/data/flow_lending.json`.

    python scripts/dump_flow_lending.py            # 찍어만 본다
    python scripts/dump_flow_lending.py --write    # public/data/flow_lending.json 을 쓴다

`scripts/dump_flow_daily.py` 와 같은 모양이다. 집계는 전부 여기서 하고 화면은 서식만 입힌다.

이 화면이 답하는 한 질문: **「국고채에 숏이 얼마나 쌓였고, 어느 종목에 몰려 있나」.**

── ★★★ 정본을 골랐다 — 그리고 «고르는 근거로 적혀 있던 사실이 틀렸다» ────────────────
원장(`app/(shell)/flow/_schema.tsx`)과 인계문이 「**외국인 잔량은 `DB_FI(by ky).
ktb_lending_balance` 에만 있다**」를 정본 선택의 가름돌로 적어 뒀다. 2026-11-03 실측:

    `ktb_lending_balance.frgn_balance` ÷ `infomax.국고통_외국인_잔고수량` = **10,000.000**
    (같은 날 겹치는 ISIN **150종 전부** · 표준편차 0.083)

⇒ `frgn_balance` 는 **대차의 외국인 몫이 아니라 외국인 «보유» 잔량**이고, 같은 수가
`infomax.국고통_외국인_잔고수량` 에 이미 있다. 뒷받침 둘:
  · 같은 날 합이 `frgn_balance` 3,366,240 대 `balance` 1,659,489 — **외국인 몫이 전체 대차의
    두 배**다. 부분이 전체보다 클 수는 없다.
  · 종목 단위로도 `KR103502GF39` 가 `balance` 20,465 인데 `frgn_balance` 151,284 이다.
⇒ **가름돌이 사라졌으므로 정본은 긴 쪽**이다 — `infomax` 네 표(5,229거래일 · 2005-09-23~ ·
종목 526)를 정본으로, `ktb_lending_balance`(4,454거래일 · 2008-11-03~ · ISIN 499)는
**단위 앵커와 대사**로만 읽는다. `frgn_balance` 는 2026-01-02 부터 201일만 있다.

── ★★★ 단위가 **만원이 아니라 백만원**이다 (원장의 「만원으로 추정한다」를 고쳤다) ──────
같은 날·같은 ISIN 에서

    `infomax.국고통_당일대차잔량` ÷ `ktb_lending_balance.balance` = **100.0000**
      (겹치는 85행 전부 · 표준편차 4e-15)
    `infomax.국고통_당일대차거래` ÷ `ktb_lending_balance.trade_amt` = **100.0000** (37행)

그리고 `balance` 가 억원이라는 **독립 앵커 둘**:
  · `balance` ÷ `발행액`(억원, `DB_FI(by ky).국고통안_주체별순매수(daily)`) 중위 **약 9%**
    (DB_FI 쪽 76종목에서 9.2% · infomax 쪽 269종목에서 8.7% · 최대 46.6%) — 장기 국고채
    대차잔량으로 읽히는 수다. 이 덤프가 **돌 때마다 다시 센다**(`day.pctIssueMedian`).
  · 같은 표의 `frgn_balance` ÷ 발행액 중위 **26.7%** — 외국인 보유 비중으로 읽히는 수다.
⇒ `balance` **억원** ⇒ `infomax` 쪽은 **백만원**(억원 × 100). 억원은 ÷100.

⚠ `01_research/macrosynergy-kb/kb/DATA_LAYER_KRW.md` §13.3 의 「잔량 ÷ 상장잔액 0.2~0.5%」는
   **만원 가정에서 나온 수**다(그 가정에서 재면 우리 9% 가 0.09% 로 찍힌다). 같은 `infomax` 스키마인데
   `잔고수량` 은 만원이고 `대차잔량` 은 백만원이다 — **한 스키마 안에서 단위가 갈린다.**

── ★★★ 「잔량 변화 = 거래 − 상환」 대사를 «했다» (원장은 「아직 안 했다」로 열어 뒀다) ───
2026-10-01~2026-11-02 · (일자 × 종목) 5,647행에서 `당일대차잔량 − 전일대차잔량` 대
`당일대차거래 − 당일대차상환` 을 견주면 **5,252행(93.0%)이 정확히 일치**한다.
어긋나는 쪽은 잡음이 아니라 **한 종목이 매일 같은 만큼** 벌린다 —
`KRC035LP5232`(원금이자분리채권)가 `당일대차잔량` 0 인데 `전일대차잔량` 70,000 을 매일
들고 있고 거래·상환이 0 이다. ⇒ 원천의 `전일대차잔량` 이 **0 으로 안 내려간 행**이고 우리
셈이 틀린 게 아니다. 그리고 `전일대차잔량(d)` 대 `당일대차잔량(직전 거래일)` 은 5,732 같고
450 다르다 — 「전일」이 늘 직전 거래일인 것도 아니다.
이 덤프는 그 일치율과 가장 크게 벌리는 종목을 **수로 넘긴다**(`recon`).

── 색 ─────────────────────────────────────────────────────────────────────
**대차잔량은 `good='none'` 이다.** 숏이 쌓인 것이 우리에게 좋은지는 우리 북을 알아야 하고
우리는 모른다. 글리프(↗↘)와 수는 그대로 서고 색만 안 입힌다. 이 JSON 에는 색이 없다 —
화면이 열 정의에 `good` 을 적는다(`app/(shell)/flow/_grid.tsx` 가 타입으로 강제한다).
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "flow_lending.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

HOLIDAY = "`DB_FI(by ky)`.`휴장일`"
DBFI = "`DB_FI(by ky)`.`ktb_lending_balance`"
DBFI_LABEL = "DB_FI(by ky).ktb_lending_balance"
DAILY = "`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`"

#   정본 네 표. 값 열 이름이 표 이름을 따른다.
ITEMS = ["당일대차잔량", "전일대차잔량", "당일대차거래", "당일대차상환"]

#   백만원 → 억원. 위 「단위가 백만원이다」가 근거다.
MILWON_PER_EOK = 100
EOK_PER_JO = 10_000

WIN_DATE = 40          # 발산 스택 창(거래일) — 축은 일자
TOP_N = 12             # 상위 종목 표
RECON_FROM_DAYS = 21   # 대사 창(거래일)


def _tbl(s: str) -> str:
    return f"`infomax`.`국고통_{s}`"


def _num(x: object, nd: int = 1) -> float | None:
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


def _eok(x: object) -> float | None:
    v = _num(x, 6)
    return None if v is None else round(v / MILWON_PER_EOK, 1)


def business_days_between(dbro, after: str, before: str) -> int:
    """KR 영업일로 센 나이 — `dump_flow_daily.py` 와 **같은 정의**다."""
    hol = {str(x) for x in dbro.query(
        f"SELECT 기준일 FROM {HOLIDAY} WHERE 기준일 > :a AND 기준일 < :b",
        {"a": after, "b": before})["기준일"].astype(str)}
    d0 = dt.date.fromisoformat(after) + dt.timedelta(days=1)
    d1 = dt.date.fromisoformat(before)
    n = 0
    while d0 < d1:
        if d0.weekday() < 5 and d0.isoformat() not in hol:
            n += 1
        d0 += dt.timedelta(days=1)
    return n


def build() -> dict:
    import dbro
    import pandas as pd

    today = dt.date.today().isoformat()

    meta: dict[str, dict] = {}
    for s in ITEMS:
        r = dbro.query(
            f"SELECT COUNT(*) n, COUNT(DISTINCT 일자) nd, COUNT(DISTINCT 종목코드) nc, "
            f"DATE(MIN(일자)) mn, DATE(MAX(일자)) mx, MAX(`{s}`) mxv, "
            f"SUM(CASE WHEN `{s}` < 0 THEN 1 ELSE 0 END) neg FROM {_tbl(s)}").iloc[0]
        meta[s] = {"item": s, "table": f"infomax.국고통_{s}",
                   "rows": int(r["n"]), "dates": int(r["nd"]), "codes": int(r["nc"]),
                   "min": str(r["mn"]), "max": str(r["mx"]),
                   "maxValue": _eok(r["mxv"]), "negatives": int(r["neg"])}

    asof = meta["당일대차잔량"]["max"]
    age = business_days_between(dbro, asof, today)
    level = "current" if age == 0 else ("behind" if age == 1 else "stale")

    dates = [str(x) for x in dbro.query(
        f"SELECT DISTINCT DATE(일자) d FROM {_tbl('당일대차잔량')} ORDER BY d DESC LIMIT :k",
        {"k": max(WIN_DATE, RECON_FROM_DAYS) + 1})["d"].astype(str)]
    if len(dates) < 2:
        raise RuntimeError("기준일이 둘도 안 된다")
    lo = dates[-1]

    #   네 표를 (일자 × 종목) 으로 붙인다. LEFT JOIN 이라 없는 칸은 NaN 으로 남고,
    #   **NaN 을 0 으로 메우지 않는다** — 「안 빌렸다」와 「행이 없다」는 다르다.
    panel = dbro.query(
        f"SELECT DATE(a.일자) d, a.종목코드 c, a.당일대차잔량 bal, b.전일대차잔량 prev, "
        f"       t.당일대차거래 tr, r.당일대차상환 rp "
        f"FROM {_tbl('당일대차잔량')} a "
        f"LEFT JOIN {_tbl('전일대차잔량')} b ON a.일자=b.일자 AND a.종목코드=b.종목코드 "
        f"LEFT JOIN {_tbl('당일대차거래')} t ON a.일자=t.일자 AND a.종목코드=t.종목코드 "
        f"LEFT JOIN {_tbl('당일대차상환')} r ON a.일자=r.일자 AND a.종목코드=r.종목코드 "
        f"WHERE a.일자 >= :lo", {"lo": lo})
    panel["d"] = panel["d"].astype(str)

    #   일자별 합 — 발산 스택의 축이 **일자**다.
    g = panel.groupby("d")[["bal", "prev", "tr", "rp"]].sum(min_count=1)
    win = [x for x in dates[:WIN_DATE] if x in g.index]
    bars = []
    for k in sorted(win):
        tr, rp = g.loc[k, "tr"], g.loc[k, "rp"]
        #   거래는 0 위, 상환은 0 아래. 합계 마커가 그날 순증이다.
        a, b = _eok(tr), (None if rp is None or rp != rp else _eok(-float(rp)))
        tot = None if (a is None or b is None) else round(a + b, 1)
        bars.append({"label": k[5:], "date": k, "values": [a, b], "total": tot,
                     #   원천이 제 손으로 적은 잔량 변화 — **대사 칸**이다.
                     "sourceTotal": (None if (g.loc[k, "bal"] is None
                                              or g.loc[k, "prev"] is None)
                                     else _eok(float(g.loc[k, "bal"])
                                               - float(g.loc[k, "prev"])))})
    by_date = {"from": min(win) if win else asof, "to": max(win) if win else asof,
               "days": len(bars), "rows": bars}

    #   ★ 대사 — 「잔량 변화 = 거래 − 상환」. 일치율과 가장 크게 벌리는 종목을 수로.
    rec = panel[panel["d"].isin(dates[:RECON_FROM_DAYS])].copy()
    for col in ("bal", "prev", "tr", "rp"):
        rec[col] = pd.to_numeric(rec[col], errors="coerce").fillna(0.0)
    rec["lhs"] = rec["bal"] - rec["prev"]
    rec["rhs"] = rec["tr"] - rec["rp"]
    rec["gap"] = rec["lhs"] - rec["rhs"]
    ok = int((rec["gap"].abs() < 1e-6).sum())
    worst = (rec.assign(a=rec["gap"].abs()).sort_values("a", ascending=False)
             .groupby("c", sort=False).head(1).head(5))
    recon = {
        "from": min(rec["d"]) if len(rec) else asof,
        "to": max(rec["d"]) if len(rec) else asof,
        "cells": int(len(rec)),
        "match": ok,
        "share": round(100.0 * ok / len(rec), 1) if len(rec) else None,
        "worst": [{"code": str(r.c), "date": str(r.d),
                   "bal": _eok(r.bal), "prev": _eok(r.prev),
                   "trade": _eok(r.tr), "repay": _eok(r.rp), "gap": _eok(r.gap)}
                  for r in worst.itertuples()],
    }

    #   최근일 상위 종목 — 축은 **종목**. 같은 부품(FlowTable)이 일자축 표에도 선다.
    cur = panel[panel["d"] == asof].copy()
    for col in ("bal", "prev", "tr", "rp"):
        cur[col] = pd.to_numeric(cur[col], errors="coerce")
    cur["chg"] = cur["bal"] - cur["prev"]

    #   발행액·외국인 보유를 붙인다 — **분포 안의 자리**를 말하려면 분모가 있어야 한다.
    iss = dbro.query(
        f"SELECT 표준코드 c, MAX(발행액) issue, MAX(채권명) nm, MAX(소분류명) sub "
        f"FROM {DAILY} WHERE 기준일 = (SELECT MAX(기준일) FROM {DAILY}) GROUP BY 표준코드")
    frg = dbro.query(
        f"SELECT isin c, MAX(frgn_balance) frgn, MAX(balance) dbfi "
        f"FROM {DBFI} WHERE deal_date = (SELECT MAX(deal_date) FROM {DBFI}) GROUP BY isin")
    cur = cur.merge(iss, on="c", how="left").merge(frg, on="c", how="left")
    cur["balEok"] = cur["bal"] / MILWON_PER_EOK
    cur["pctIssue"] = (cur["balEok"] / cur["issue"] * 100.0).where(cur["issue"] > 0)

    top = cur.sort_values("bal", ascending=False).head(TOP_N)
    top_rows = [{
        "code": str(r.c),
        "name": "" if (r.nm is None or r.nm != r.nm) else str(r.nm),
        "sub": "" if (r.sub is None or r.sub != r.sub) else str(r.sub),
        "balance": _eok(r.bal),
        "chg": _eok(r.chg),
        "trade": _eok(r.tr),
        "repay": _eok(r.rp),
        "issue": _num(r.issue, 0),
        "pctIssue": _num(r.pctIssue, 1),
        "frgn": _num(r.frgn, 0),
        #   DB_FI 쪽 같은 날 잔량 — **단위 대사 칸**이다(우리 억원 환산과 맞아야 한다).
        "dbfi": _num(r.dbfi, 1),
    } for r in top.itertuples()]

    day = {
        "date": asof,
        "codes": int(cur["c"].nunique()),
        "balance": _eok(cur["bal"].sum(min_count=1)),
        "prev": _eok(cur["prev"].sum(min_count=1)),
        "trade": _eok(cur["tr"].sum(min_count=1)),
        "repay": _eok(cur["rp"].sum(min_count=1)),
        "pctIssueMedian": _num(cur["pctIssue"].median(), 1),
        "pctIssueMax": _num(cur["pctIssue"].max(), 1),
    }
    day["chg"] = (None if (day["balance"] is None or day["prev"] is None)
                  else round(day["balance"] - day["prev"], 1))
    day["net"] = (None if (day["trade"] is None or day["repay"] is None)
                  else round(day["trade"] - day["repay"], 1))

    #   단위 앵커를 **돌 때마다 다시 잰다** — 문서에 적어 두면 낡는다.
    probe = cur.dropna(subset=["dbfi"])
    probe = probe[probe["dbfi"] > 0]
    ratio = (probe["bal"] / probe["dbfi"])
    unit_ratio = _num(ratio.median(), 4)
    unit_rows = int(len(probe))
    unit_spread = _num(float(ratio.max() - ratio.min()) if unit_rows else None, 6)

    m30 = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT deal_date) nd, COUNT(DISTINCT isin) nc, "
        f"MIN(deal_date) mn, MAX(deal_date) mx, "
        f"SUM(CASE WHEN frgn_balance IS NOT NULL THEN 1 ELSE 0 END) nf, "
        f"MIN(CASE WHEN frgn_balance IS NOT NULL THEN deal_date END) fmn "
        f"FROM {DBFI}").iloc[0]

    def _d(x: object) -> str:
        s = str(x)
        return f"{s[:4]}-{s[4:6]}-{s[6:]}" if len(s) == 8 else s

    headline = [
        {"key": "bal", "eyebrow": "대차잔량", "unit": "조원",
         "level": (None if day["balance"] is None
                   else round(day["balance"] / EOK_PER_JO, 2)),
         "d1": (None if day["chg"] is None else round(day["chg"] / EOK_PER_JO, 2)),
         #   숏이 쌓인 게 우리에게 좋은지는 우리 북을 알아야 한다 ⇒ 색 없음.
         "good": "none", "digits": 1},
        {"key": "trade", "eyebrow": "당일 대차거래", "unit": "조원",
         "level": (None if day["trade"] is None
                   else round(day["trade"] / EOK_PER_JO, 2)),
         "d1": None, "good": "none", "digits": 2},
        {"key": "repay", "eyebrow": "당일 대차상환", "unit": "조원",
         "level": (None if day["repay"] is None
                   else round(day["repay"] / EOK_PER_JO, 2)),
         "d1": None, "good": "none", "digits": 2},
        {"key": "pct", "eyebrow": "잔량 ÷ 발행액 중위", "unit": "%",
         "level": day["pctIssueMedian"], "d1": None, "good": "none", "digits": 1},
    ]

    absent = [
        {"id": "borrower",
         "label": "누가 빌렸나",
         "reason": "네 표 전부 열이 (일자 · 종목코드 · 값) 셋이라 주체가 없어요. "
                   "ktb_lending_balance 의 frgn_balance 도 실측해 보니 대차의 외국인 몫이 "
                   "아니라 외국인 보유잔량이었어요(외국인_잔고수량과 비 10,000.000). "
                   "⇒ 이 화면은 「얼마나」만 말하고 「누가」는 못 말해요."},
        {"id": "rate",
         "label": "대차 수수료율",
         "reason": "원천에 요율 열이 없어요. 숏이 비싸졌나는 이 자료로 못 봐요."},
        {"id": "unit-doc",
         "label": "원천 명세로 확정한 단위",
         "reason": "단위는 두 원천의 비(100.0000)와 발행액 대비 비율(중위 약 9%)로 "
                   "«유추»한 것이고 원천이 적어 준 것은 아니에요. 앵커가 둘이라 "
                   "앞 판의 「만원 추정」보다는 세지만, 명세로 확정하면 더 좋아요."},
    ]

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today,
        "asof": asof,
        "prev": dates[1],
        "unit": "억원",
        "unitHead": "조원",
        "source": {
            "table": "infomax.국고통_{당일,전일}대차잔량 · 당일대차거래 · 당일대차상환",
            "tables": len(ITEMS),
            "rows": sum(m["rows"] for m in meta.values()),
            "dates": meta["당일대차잔량"]["dates"],
            "codes": meta["당일대차잔량"]["codes"],
            "min": min(m["min"] for m in meta.values()),
            "max": asof,
            "ageBusinessDays": age, "level": level,
            "unitRatio": unit_ratio, "unitRows": unit_rows, "unitSpread": unit_spread,
        },
        "cross": {
            "table": DBFI_LABEL,
            "rows": int(m30["n"]), "dates": int(m30["nd"]), "codes": int(m30["nc"]),
            "min": _d(m30["mn"]), "max": _d(m30["mx"]),
            "frgnRows": int(m30["nf"]), "frgnFrom": _d(m30["fmn"]),
        },
        "headline": headline,
        "day": day,
        "top": top_rows,
        "byDate": by_date,
        "recon": recon,
        "meta": [meta[s] for s in ITEMS],
        "absent": absent,
    }


def main() -> None:
    data = build()
    s, d, r = data["source"], data["day"], data["recon"]
    print(f"  원천 {s['table']}")
    print(f"       행 {s['rows']:,} · 기준일 {s['dates']:,}일 · 종목 {s['codes']} "
          f"· {s['min']} → {s['max']}")
    print(f"       나이 {s['ageBusinessDays']} 영업일 ({s['level']}) · 오늘 {data['today']}")
    print(f"       단위 비(백만원÷억원) 중위 {s['unitRatio']} · {s['unitRows']}행 "
          f"· 퍼짐 {s['unitSpread']}")
    c = data["cross"]
    print(f"  대사 {c['table']} · {c['min']} → {c['max']} · {c['dates']:,}일 "
          f"· ISIN {c['codes']} · frgn {c['frgnRows']:,}행 ({c['frgnFrom']}~)")
    print(f"  {d['date']} 잔량 {d['balance']:,} 억원 (전일 {d['prev']:,} · 변화 {d['chg']:,}) "
          f"· 거래 {d['trade']:,} · 상환 {d['repay']:,} · 순 {d['net']:,}")
    print(f"       잔량÷발행액 중위 {d['pctIssueMedian']}% · 최대 {d['pctIssueMax']}%")
    print(f"  대사 {r['from']} ~ {r['to']} · {r['cells']:,}칸 중 일치 {r['match']:,} "
          f"({r['share']}%)")
    for w in r["worst"]:
        print(f"     {w['code']:<14} {w['date']} 잔량 {w['bal']!s:>10} 전일 {w['prev']!s:>10} "
              f"거래 {w['trade']!s:>8} 상환 {w['repay']!s:>8} 차 {w['gap']!s:>10}")
    print(f"  상위 {len(data['top'])}종목 · 일별 {data['byDate']['days']}일")
    for t in data["top"][:5]:
        print(f"     {t['code']:<14} {t['name']:<22} {t['balance']!s:>10} 억원 "
              f"({t['pctIssue']}% of 발행액) DB_FI {t['dbfi']!s:>10}")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:66]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 상위 {len(back['top'])} "
          f"· 일별 {len(back['byDate']['rows'])} · 대사 {back['recon']['share']}% "
          f"· 원장 {len(back['meta'])} · 못 쓴 것 {len(back['absent'])}")


if __name__ == "__main__":
    main()
