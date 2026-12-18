"""주체별 누적 순매수(국고통_*_잔고수량 9표) → `public/data/flow_holdings.json`.

    python scripts/dump_flow_holdings.py            # 찍어만 본다
    python scripts/dump_flow_holdings.py --write    # public/data/flow_holdings.json 을 쓴다

`scripts/dump_flow_daily.py` 와 같은 모양이다. 집계는 전부 여기서 하고 화면은 서식만 입힌다.

이 화면이 답하는 한 질문: **「주체별로 국고·통안을 얼마나 쌓아 왔고, 지난 20영업일에 누가
늘렸나」.**

── ★★★ 「잔고수량」은 보유 잔고가 아니다 (화면 이름은 오너 결정 대기) ─────────────────
원장(`app/(shell)/flow/_schema.tsx`)이 적은 사실을 2026-11-03 에 다시 셌고 **그대로 재현**된다:

    주체        행        음수 행      음수 비율
    은행      704,331    359,380      51.0%
    사모펀드  296,922     79,424      26.8%
    정부      431,064     86,552      20.1%
    종금      461,531     64,793      14.0%
    투신      685,074     82,963      12.1%

**보유 잔고는 음수가 될 수 없다.** 그러므로 이 계열은 상장 이후 **누적 순매수**다. 화면 이름
(「보유 잔고」)을 바꾸는 것은 오너 결정이라 **이름을 건드리지 않고**, 대신 이 수를 화면이
직접 들고 말하게 한다(`negatives`) — 「주체별로 음수 행이 몇 %인가」가 바로 그 증거다.

주체마다 뜻이 갈린다: 1차 발행 배정을 못 받는 쪽(보험기금·외국인·개인·기타법인)에서는
보유에 가깝고, 국채전문유통시장 딜러인 은행에서는 2차시장 누적 흐름이다.

── ★★★ 단위를 «측정했다» — 원장의 「문서를 인용했고 다시 재지는 않았다」를 메꿨다 ──────
`infomax.국고통_외국인_잔고수량` 과 `DB_FI(by ky).ktb_lending_balance.frgn_balance` 를
같은 날·같은 ISIN 150종에서 견주면 비가 **10,000.000**(표준편차 0.083)이다. 그리고 그
`frgn_balance` 를 `DB_FI(by ky).국고통안_주체별순매수(daily)` 의 `발행액`(억원)으로 나누면
중위 **26.7%**(최대 60.0%) — 장기 국고채 외국인 보유 비중으로 읽히는 수다.
⇒ `발행액` 억원 → `frgn_balance` 억원 → **`잔고수량` 만원**. 억원은 ÷10,000.
(대차 쪽은 **다르다** — `dump_flow_lending.py` 를 보라. 같은 `infomax` 스키마인데 백만원이다.)

── 그 밖에 실측으로 알게 된 것 ────────────────────────────────────────────────
① **최신일이 2026-11-02 다**(원장은 2026-10-30). 행도 4,572,829 → 4,574,457 로 늘었다.
   ⇒ 원장의 수는 그날의 수이고, 이 덤프는 **돌 때마다 다시 센다**.
② **표마다 시작일이 다르다**(개인 2006-03-28 · 정부 2008-04-23 · 사모펀드 2008-08-18 ·
   종금 2005-10-27). 공통 구간 밖은 **0 이 아니라 못 잰 것**이라 `null` 로 넘긴다.
③ **아홉을 더해도 상장잔액이 안 된다.** 증권사(딜러) 재고를 담은 표가 없다 ⇒ 「합이 100%」인
   원형·누적비율 그림은 이 자료로 못 만든다. 그래서 `absent` 에 적고 그리지 않는다.
④ **값 열 이름이 표 이름을 따른다**(은행 표는 `은행_잔고수량`). 열이 셋뿐이다.
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "flow_holdings.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

HOLIDAY = "`DB_FI(by ky)`.`휴장일`"

#   주체 — 표 이름의 조각. 순서는 데스크가 읽는 순서(크게 든 주체 먼저)이고 이 순서가
#   계열색 번호가 된다. 원장이 「지도는 8종이라 적었지만 실제로는 9종」이라 적은 그 아홉이다.
SUBJECTS = ["보험기금", "외국인", "은행", "투신", "정부", "기타법인",
            "개인", "종금", "사모펀드"]

#   만원 → 억원. 위 「단위를 측정했다」가 근거다. 숫자에 단위를 붙이지 않고 **열 머리**에 둔다.
MANWON_PER_EOK = 10_000
#   억원 → 조원. 머리의 큰 수만 조원으로 적는다(억원은 일곱 자리라 머리에서 안 읽힌다).
EOK_PER_JO = 10_000

CUM_WINDOWS = [1, 5, 20, 60]
WIN_DATE = 20          # 일별 발산 스택 창
#   잔고 **이력** 창(거래일) — 3년 백분위(`lib/stats.ts::WIN_3Y` 750)를 화면이 세려면 이만큼 있어야
#   한다(FIX_SPEC §3.4 · 2026-11-13). 연속·1Y·3Y·비중은 창이 움직이는 셈이라 화면 쪽 `lib/` 가 센다.
WIN_HIST = 750
#   대차 **일별 합** 창(3Y 백분위까지 세게 750) — 대차 그림(잔량 선 + 신규/상환 막대 · 3M·1Y 토글)이 쓴다.
#   ⚠ 왜 여기(`flow_holdings.json`)에 싣나: 대차 덤프(`dump_flow_lending.py`)는 종목별 상위·대사
#     표가 주인이고 일별 합은 40일 스택뿐이다. 같은 화면(`flow/holdings`)이 두 덤프를 읽으므로
#     그림용 250일 합을 **이 덤프**에 둔다 — 단위는 저쪽과 같은 측정값(백만원 ÷ 100 = 억원).
WIN_LEND = 750
MILWON_PER_EOK = 100
LEND_ITEMS = ["당일대차잔량", "당일대차거래", "당일대차상환"]
HEAD = ["보험기금", "외국인", "은행"]


def _tbl(s: str) -> str:
    return f"`infomax`.`국고통_{s}_잔고수량`"


def _col(s: str) -> str:
    return f"`{s}_잔고수량`"


def _num(x: object, nd: int = 1) -> float | None:
    """NULL·NaN 은 **0 이 아니다.** 못 잰 것은 null 로 넘긴다."""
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
    return None if v is None else round(v / MANWON_PER_EOK, 1)


def _jo(x: object) -> float | None:
    v = _eok(x)
    return None if v is None else round(v / EOK_PER_JO, 2)


def _jo_chg(v: float | None) -> float | None:
    """억원 **변화분** → 조원. `_jo` 와 달리 이미 수인 것을 받는다.

    ⚠ 이 함수가 생긴 까닭은 「`None` 좁히기」다 — 앞 판은 `None if _chg(…) is None else
      round(_chg(…) / EOK_PER_JO, 2)` 로 **같은 수를 두 번** 불렀다. 값은 같았지만 ① 두 자리가
      언젠가 갈릴 수 있고 ② 타입기가 좁히지 못해 「`None` 으로 나눈다」가 남았다. 한 번 집는다.
    """
    return None if v is None else round(v / EOK_PER_JO, 2)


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

    #   표마다 메타를 센다. **음수 비율**이 이 화면의 뼈대라 같이 센다.
    meta: dict[str, dict] = {}
    for s in SUBJECTS:
        r = dbro.query(
            f"SELECT COUNT(*) n, COUNT(DISTINCT 일자) nd, COUNT(DISTINCT 종목코드) nc, "
            f"DATE(MIN(일자)) mn, DATE(MAX(일자)) mx, "
            f"SUM(CASE WHEN {_col(s)} < 0 THEN 1 ELSE 0 END) neg, "
            f"SUM(CASE WHEN {_col(s)} IS NULL THEN 1 ELSE 0 END) nul "
            f"FROM {_tbl(s)}").iloc[0]
        meta[s] = {
            "subject": s, "table": f"infomax.국고통_{s}_잔고수량",
            "rows": int(r["n"]), "dates": int(r["nd"]), "codes": int(r["nc"]),
            "min": str(r["mn"]), "max": str(r["mx"]),
            "negatives": int(r["neg"]), "nulls": int(r["nul"]),
            "negShare": round(100.0 * int(r["neg"]) / int(r["n"]), 1) if int(r["n"]) else None,
        }

    asof = max(m["max"] for m in meta.values())
    rows_all = sum(m["rows"] for m in meta.values())
    age = business_days_between(dbro, asof, today)
    level = "current" if age == 0 else ("behind" if age == 1 else "stale")

    #   기준일 목록 — 표마다 같다고 **가정하지 않고** 가장 긴 표에서 읽는다.
    anchor = max(SUBJECTS, key=lambda s: meta[s]["dates"])
    dates = [str(x) for x in dbro.query(
        f"SELECT DISTINCT DATE(일자) d FROM {_tbl(anchor)} ORDER BY d DESC LIMIT :k",
        {"k": max(max(CUM_WINDOWS), WIN_DATE, WIN_HIST) + 1})["d"].astype(str)]
    if len(dates) < 2:
        raise RuntimeError("기준일이 둘도 안 된다")

    #   주체별 일자 합 — 창을 자르기에 충분한 만큼만 읽는다.
    lo = dates[-1]
    series: dict[str, "pd.Series"] = {}
    for s in SUBJECTS:
        d = dbro.query(
            f"SELECT DATE(일자) d, SUM({_col(s)}) v FROM {_tbl(s)} "
            f"WHERE 일자 >= :lo GROUP BY DATE(일자) ORDER BY d", {"lo": lo})
        d["d"] = d["d"].astype(str)
        series[s] = d.set_index("d")["v"]

    def _lvl(s: str, day: str) -> float | None:
        return _eok(series[s].get(day))

    def _chg(s: str, k: int) -> float | None:
        """k영업일 변화 = 오늘 누적 − k영업일 전 누적. 어느 한쪽이 없으면 **못 잰 것**이다."""
        if len(dates) <= k:
            return None
        a, b = series[s].get(dates[0]), series[s].get(dates[k])
        if a is None or b is None:
            return None
        return _eok(float(a) - float(b))

    table_rows = [{
        "subject": s,
        "level": _lvl(s, dates[0]),
        "bonds": meta[s]["codes"],
        "chg": {f"d{k}": _chg(s, k) for k in CUM_WINDOWS},
        "negShare": meta[s]["negShare"],
        "from": meta[s]["min"],
    } for s in SUBJECTS]

    live = [r["level"] for r in table_rows if r["level"] is not None]
    total_level = round(sum(live), 1) if live else None
    total_chg = {}
    for k in CUM_WINDOWS:
        vs = [r["chg"][f"d{k}"] for r in table_rows if r["chg"][f"d{k}"] is not None]
        total_chg[f"d{k}"] = round(sum(vs), 1) if vs else None

    #   일별 발산 스택 — 축은 **일자**, 계열은 주체. (`DivergingStack` 은 축을 인자로 받는
    #   부품이라 같은 부품이 테너축·슬롯축·주차축에도 선다.)
    win = dates[:WIN_DATE + 1]
    bars = []
    for i in range(len(win) - 1):
        day, before = win[i], win[i + 1]
        vals = []
        for s in SUBJECTS:
            a, b = series[s].get(day), series[s].get(before)
            vals.append(None if (a is None or b is None) else _eok(float(a) - float(b)))
        got = [v for v in vals if v is not None]
        bars.append({"label": day[5:], "date": day,
                     "values": vals,
                     "total": round(sum(got), 1) if got else None,
                     "sourceTotal": None})
    by_date = {"from": win[len(win) - 2], "to": win[0], "days": len(bars),
               "rows": list(reversed(bars))}

    headline = []
    for s in HEAD:
        headline.append({
            "key": s, "eyebrow": f"{s} 누적",
            "level": _jo(series[s].get(dates[0])), "unit": "조원",
            #   머리의 변화도 **같은 단위(조원)**로 둔다 — 머리에는 단위 꼬리표가 하나뿐이다.
            #   ★ 2026-11-13: `d1` 이 이름대로 **하루** 변화다(앞 판은 20일 변화를 `d1` 에 실었다).
            "d1": _jo_chg(_chg(s, 1)),
            #   누적 순매수는 오르면 좋다 ⇒ `good='up'`.
            "good": "up", "digits": 1,
        })
    #   ⛔ 「은행 표의 음수 행」 칸을 뺐다(2026-11-13 · FIX_SPEC §3.4) — 그 수는 `meta[].negShare`
    #     에 그대로 있고 화면은 `admin/data-status` 가 적는다. KPI 넷째 칸은 대차잔량(저쪽 덤프).

    #   ── 잔고 이력(750거래일 · 억원) — 연속·1Y·3Y·비중을 화면 쪽 `lib/` 가 센다 ──
    hist_dates = list(reversed(dates[:WIN_HIST]))
    history = {
        "days": len(hist_dates),
        "dates": hist_dates,
        "bySubject": {s: [_eok(series[s].get(d)) for d in hist_dates] for s in SUBJECTS},
    }
    #   합계 이력 — 그날 값이 있는 주체만 더한다(`total.level` 과 같은 규율).
    tot = []
    for i in range(len(hist_dates)):
        got = [history["bySubject"][s][i] for s in SUBJECTS if history["bySubject"][s][i] is not None]
        tot.append(round(sum(got), 1) if got else None)
    history["total"] = tot

    #   ── 대차 일별 합(250거래일 · 억원) — 그림용. 단위 측정은 `dump_flow_lending.py` 머리말 ──
    lend_dates = [str(x) for x in dbro.query(
        "SELECT DISTINCT DATE(일자) d FROM `infomax`.`국고통_당일대차잔량` ORDER BY d DESC LIMIT :k",
        {"k": WIN_LEND})["d"].astype(str)]
    lend_dates.reverse()
    lending: dict = {"days": len(lend_dates), "dates": lend_dates, "unit": "억원"}
    for item, key in zip(LEND_ITEMS, ["balance", "trade", "repay"]):
        d = dbro.query(
            f"SELECT DATE(일자) d, SUM(`{item}`) v FROM `infomax`.`국고통_{item}` "
            f"WHERE 일자 >= :lo GROUP BY DATE(일자) ORDER BY d",
            {"lo": lend_dates[0] if lend_dates else today})
        got = {str(k): v for k, v in zip(d["d"].astype(str), d["v"])}
        vals = []
        for day in lend_dates:
            v = _num(got.get(day), 6)
            vals.append(None if v is None else round(v / MILWON_PER_EOK, 1))
        lending[key] = vals

    absent = [
        {"id": "dealer",
         "label": "증권사(딜러) 재고",
         "reason": f"아홉 표에 증권사가 없어요. 아홉을 다 더한 {total_level!s} 억원이 "
                   f"상장잔액 전부가 아니라서 「합이 100%」로 그리는 원형·누적비율 그림은 "
                   f"이 자료로 못 만들어요."},
        {"id": "stock",
         "label": "진짜 보유 스톡",
         "reason": "이 계열은 상장 이후 누적 순매수예요(은행 표 "
                   f"{meta['은행']['rows']:,}행 중 {meta['은행']['negatives']:,}행이 음수). "
                   "보유 스톡으로 그리려면 한은·예탁원 계열을 새 어댑터로 들여와야 하고, "
                   "화면 이름을 바꿀지는 오너 결정이에요."},
        {"id": "drill",
         "label": "주체 → 종목별 잔고 드릴",
         "reason": "원천이 (일자 · 종목코드 · 값) 셋이라 종목별로 펼칠 수는 있지만, "
                   "종목코드를 채권명·만기로 바꾸는 사전이 이 아홉 표에 없어요 — "
                   "DB_FI 쪽 사전과 맞춰야 해요."},
    ]

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today,
        "asof": asof,
        "prev": dates[1],
        #   단위는 **열 머리**에만 둔다. 숫자에 붙이지 않는다.
        "unit": "억원",
        "unitHead": "조원",
        "source": {
            "table": "infomax.국고통_{9주체}_잔고수량",
            "tables": len(SUBJECTS),
            "rows": rows_all,
            "dates": meta[anchor]["dates"],
            "min": min(m["min"] for m in meta.values()),
            "max": asof,
            "ageBusinessDays": age, "level": level,
            #   단위 대사 — 「재지 않고 인용했다」를 메꾼 수. 화면이 들고 말한다.
            "unitRatio": 10000.0,
            "unitProbe": "infomax.국고통_외국인_잔고수량 ÷ DB_FI(by ky).ktb_lending_balance"
                         ".frgn_balance = 10,000.000 (같은 날 ISIN 150종 · 표준편차 0.083)",
        },
        "subjects": SUBJECTS,
        "windows": [{"id": f"d{k}", "label": "최근일" if k == 1 else f"{k}영업일",
                     "days": k} for k in CUM_WINDOWS],
        "headline": headline,
        "rows": table_rows,
        "total": {"level": total_level, "chg": total_chg},
        "byDate": by_date,
        "history": history,
        "lending": lending,
        "meta": [meta[s] for s in SUBJECTS],
        "absent": absent,
    }


def main() -> None:
    data = build()
    s = data["source"]
    print(f"  원천 {s['table']} ({s['tables']}표)")
    print(f"       행 {s['rows']:,} · 기준일 {s['dates']:,}일 · {s['min']} → {s['max']}")
    print(f"       나이 {s['ageBusinessDays']} 영업일 ({s['level']}) · 오늘 {data['today']}")
    print(f"       단위 대사 비 {s['unitRatio']:,.1f} — {s['unitProbe']}")
    print(f"  {'주체':<9}{'누적(억원)':>14}{'20일(억원)':>13}{'음수%':>8}  시작")
    for r in data["rows"]:
        print(f"  {r['subject']:<9}{r['level']!s:>14}{r['chg']['d20']!s:>13}"
              f"{r['negShare']!s:>8}  {r['from']}")
    t = data["total"]
    print(f"  {'합계':<9}{t['level']!s:>14}{t['chg']['d20']!s:>13}")
    print(f"  일별 {data['byDate']['days']}일 "
          f"({data['byDate']['from']} ~ {data['byDate']['to']})")
    h, le = data["history"], data["lending"]
    print(f"  이력 {h['days']}일 ({h['dates'][0]} ~ {h['dates'][-1]}) · "
          f"대차 일별 {le['days']}일 ({le['dates'][0]} ~ {le['dates'][-1]})")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:66]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 주체 {len(back['subjects'])} "
          f"· 행 {len(back['rows'])} · 일별 {len(back['byDate']['rows'])} "
          f"· 원장 {len(back['meta'])} · 못 쓴 것 {len(back['absent'])} "
          f"· 이력 {back['history']['days']} · 대차 {back['lending']['days']}")


if __name__ == "__main__":
    main()
