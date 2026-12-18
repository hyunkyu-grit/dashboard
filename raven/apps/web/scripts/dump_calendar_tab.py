"""캘린더 탭의 parquet 원천 → `public/data/calendar_tab.json`.

    python scripts/dump_calendar_tab.py            # 재어만 본다
    python scripts/dump_calendar_tab.py --write    # public/data/calendar_tab.json 을 쓴다

**왜 있는가.** Next 는 parquet 을 못 읽는다(pyarrow 가 node 에 없다). CSV 는 라우트에서
`fs.readFile` 로 읽으므로 여기 오지 않는다 — 이 파일은 **parquet 셋만** 옮겨 적는다.

⚠ `scripts/dump_calendar.py`(오늘 탭) 와 **다른 파일**이다. 그 쪽은 「다음 이벤트 몇 줄」을
   `calendar.json` 에 떨구고, 이 쪽은 캘린더 탭 세 화면이 쓰는 `calendar_tab.json` 을 쓴다.
   같은 parquet 을 둘이 읽지만 추리는 것이 달라 합치면 둘 중 하나가 남의 모양을 받는다.

── 실측 (2026-11-02, 이 스크립트가 세어서 적는다) ─────────────────────────────
① **`bok_schedule.parquet` 은 한은 «통계 공표» 일정이고 금통위가 없다.**
   2,274행 · 2010-01-10~2026-10-29 · 53종. 「금통위·통화정책·기준금리·금융통화」가
   `cdNm` 에 **0건**이고 **미래 행도 0건**이다. ⇒ 이 원천으로 금통위 D-n 을 지으면 거짓말이다.
   ★ 다만 `publict_at_kst`(= `publictTm_hhmm`)는 **분 단위**다 — 27종의 시각 중
   `:00` 이 아닌 행이 **25행**(08:02 · 09:51 · 11:59 · 12:46 · 13:34 …). 국내 공표시각을
   분까지 들고 있는 자리는 여기뿐이라 **값은 시각 그 자체**다. 그래서 과거 창을 그대로 넘긴다.

② **`fed_calendar.parquet` 의 `date` 는 «그 달 1일»이다.** 실제 날짜는
   `month`(YYYY-MM) + `days`("9" · "2, 9, 16, 23, 30") 를 펼쳐야 나온다. `date` 를 믿으면
   12월 FOMC 가 12-01 로 찍힌다(실제 12-09). 여기서 펼치고, 정책 화면이 쓰는 `type == 'FOMC'`
   만 추린다(2,468행 중 135행). `month` 가 없는 1행은 세어서 적는다.

③ **`treasury_announced.parquet` 의 `auctionDate` 는 66행 중 11행만 찼다.**
   그럴듯한 이름에 속아 그걸 키로 잡으면 83%가 사라진다. `date`(= 발행일)와
   `announcementDate` 는 66/66 이라 그 둘로 세운다. 금액은 **달러**(9.0e10 = 900억달러).
   낙찰금리는 Bill 이 `highRate`(할인율)·Note/Bond 가 `highYield` 로 **열이 갈린다**.

④ **시각은 ET 그대로 둔다.** Fed 는 "2:00 p.m." 로 준다. KST 로 바꾸려면 미 일광절약시간
   경계를 알아야 하고(2026-11-01 에 끝났다) 여기서 지어내면 한 해에 두 번 한 시간 틀린다.
   **원천 시각 + `tz` 라벨**로 넘기고 화면이 ET 라고 말한다.

규율: 「0」과 「아직 못 잰다」를 섞지 않는다. 빈 결과는 빈 배열이 아니라 `absent` 한 줄이다.
수는 **여기서 세어서** 적는다 — 손으로 적은 수는 다음 수집에서 낡는다.
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent          # apps/web/scripts
WEB = HERE.parent                               # apps/web
ROOT = HERE.parents[4]                          # …/Project
STORE = ROOT / "03_data" / "collect" / "store_clean"
OUT = WEB / "public" / "data" / "calendar_tab.json"

#   한은 공표 일정에서 「금통위」를 찾는 낱말. 하나라도 걸리면 금통위 행이 있다는 뜻이고,
#   0 이면 이 원천으로 정책 D-n 을 못 짓는다는 뜻이다. 둘을 가르는 것이 이 목록의 일이다.
MPC_WORDS = ("금통위", "통화정책", "기준금리", "금융통화")

#   화면에 넘길 한은 공표 창 — 최근 몇 줄. 「±7일」이 아니라 **행 수**로 끊는다:
#   원천이 과거에서 멈춰 있어 날짜로 끊으면 어떤 날은 0 줄이 된다(그러면 화면이 「없다」로 읽힌다).
BOK_RECENT = 24

#   ★ 「분 단위」라고 적어 두고 **보이는 줄이 전부 :00 이면 그 말은 화면에 없는 말이다.**
#   최근 창 24줄에는 마침 분 단위 행이 안 들어온다(25행이 2,274행에 흩어져 있다). 그래서
#   그 행들을 따로 집어 같이 넘긴다 — 골라낸 것임을 이름(`minuteRows`)이 말한다.
BOK_MINUTE_SHOW = 10

TAG = re.compile(r"<[^>]+>")


def clean(s: object) -> str:
    """원천에 HTML 이 섞여 있다. 엔티티를 풀고 **태그 표시만** 지운다 —
    글자는 하나도 버리지 않는다(캐논 「말줄임 금지」)."""
    if s is None:
        return ""
    t = str(s)
    if t in ("nan", "<NA>", "None", "NaT"):
        return ""
    return TAG.sub("", html.unescape(t)).strip()


def num(x: object) -> float | None:
    """못 잰 것은 **0 이 아니라 `None`**. 화면이 그걸 그대로 말한다."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    return None if f != f else f          # NaN


def bok() -> tuple[dict, dict | None]:
    """한은 공표 일정 — 분 단위 공표시각의 유일한 자리. (①)"""
    import pandas as pd

    f = STORE / "bok_schedule.parquet"
    if not f.is_file():
        return ({"rows": 0, "recent": []},
                {"id": "bok_schedule", "label": "한은 공표시각",
                 "reason": f"`{f.name}` 이 없어요."})
    d = pd.read_parquet(f)
    dates = d["date"].astype(str)
    hhmm = d["publictTm_hhmm"].dropna().astype(str)
    minute_rows = int((~hhmm.str.endswith(":00")).sum())
    kinds = sorted({clean(x) for x in d["cdNm"].dropna().unique()} - {""})
    mpc = [k for k in kinds if any(w in k for w in MPC_WORDS)]
    today = dt.date.today().isoformat()
    future = int((dates > today).sum())

    def rows_of(frame) -> list[dict]:
        return [{
            "date": clean(getattr(r, "date", "")),
            "hhmm": clean(getattr(r, "publictTm_hhmm", "")),
            "atKst": clean(getattr(r, "publict_at_kst", "")),
            "kind": clean(getattr(r, "cdNm", "")),
            "target": clean(getattr(r, "trgetStats", "")),
        } for r in frame.itertuples(index=False)]

    ordered = d.sort_values("date")
    recent = rows_of(ordered.tail(BOK_RECENT))
    #   정시가 아닌 행만. `fillna` 로 빈 칸을 「:00 로 끝난다」 쪽에 넣어 떨어뜨린다 —
    #   빈 시각을 「분 단위」로 세면 그 수가 거짓이 된다.
    tm = ordered["publictTm_hhmm"].fillna(":00").astype(str)
    minute_frame = ordered[~tm.str.endswith(":00")]
    minute_only = rows_of(minute_frame.tail(BOK_MINUTE_SHOW))
    #   ★ 실측하니 분 단위 행 25개가 **2013~2018 에만** 있다. 최근 창은 전부 정시다.
    #   「분 단위를 들고 있다」를 적으면서 그 사실을 안 적으면 읽는 사람이 「요즘도 분까지
    #   찍힌다」로 읽는다 — 창을 보이는 것만으로는 그걸 못 막으므로 **범위를 같이** 넘긴다.
    minute_dates = minute_frame["date"].astype(str)
    minute_range = (f"{clean(minute_dates.min())} ~ {clean(minute_dates.max())}"
                    if len(minute_frame) else None)

    block = {
        "rows": int(len(d)),
        "minDate": clean(dates.min()),
        "maxDate": clean(dates.max()),
        "kinds": len(kinds),
        "mpcKinds": len(mpc),
        "futureRows": future,
        "minuteRows": minute_rows,
        "distinctTimes": int(hhmm.nunique()),
        "minuteRange": minute_range,
        "recent": recent,
        "minuteOnly": minute_only,
    }
    #   미래가 0 이거나 금통위가 0 이면 **그 사실을 이름으로** 넘긴다.
    absent = None
    if future == 0 or not mpc:
        absent = {
            "id": "bok_schedule_mpc",
            "label": "금통위 일정 (bok_schedule)",
            "reason": (f"`{f.name}` 은 한은 통계 공표 일정 {len(kinds)}종 {len(d)}행이고 "
                       f"금통위 항목이 {len(mpc)}개예요. 최대 날짜가 {clean(dates.max())} 로 "
                       f"과거라 미래 행이 {future}건이에요 — 이 원천으로는 D-n 을 못 세요. "
                       f"분 단위 공표시각({minute_rows}행이 :00 이 아닌 분)만 씁니다."),
        }
    return block, absent


def fomc() -> tuple[dict, dict | None]:
    """FOMC — `month` + `days` 를 펼쳐 실제 날짜를 만든다. (②)"""
    import pandas as pd

    f = STORE / "fed_calendar.parquet"
    if not f.is_file():
        return ({"rows": 0, "events": []},
                {"id": "fed_calendar", "label": "FOMC 일정",
                 "reason": f"`{f.name}` 이 없어요."})
    d = pd.read_parquet(f)
    today = dt.date.today().isoformat()
    kinds = d["type"].dropna().astype(str)
    fo = d[kinds.reindex(d.index, fill_value="") == "FOMC"]

    events: list[dict] = []
    no_month = no_days = 0
    for r in fo.itertuples(index=False):
        month = clean(getattr(r, "month", ""))
        if not re.fullmatch(r"\d{4}-\d{2}", month):
            no_month += 1
            continue
        days = [x for x in re.split(r"[,\s]+", clean(getattr(r, "days", ""))) if x.isdigit()]
        if not days:
            no_days += 1
            continue
        for day in days:
            try:
                iso = dt.date(int(month[:4]), int(month[5:]), int(day)).isoformat()
            except ValueError:
                no_days += 1
                continue
            events.append({
                "date": iso,
                "time": clean(getattr(r, "time", "")),
                "tz": "ET",
                "title": clean(getattr(r, "title", "")),
                "link": clean(getattr(r, "link", "")),
            })
    events.sort(key=lambda e: (e["date"], e["title"]))
    future = [e for e in events if e["date"] >= today]
    block = {
        "rows": int(len(d)),
        "fomcRows": int(len(fo)),
        "expanded": len(events),
        "future": len(future),
        "noMonth": no_month,
        "noDays": no_days,
        "events": future,
    }
    absent = None
    if not future:
        absent = {"id": "fed_calendar", "label": "FOMC 일정",
                  "reason": (f"`{f.name}` 의 FOMC {len(fo)}행을 펼쳐 {len(events)}건을 만들었는데 "
                             f"오늘({today}) 이후가 0건이에요.")}
    return block, absent


#   미 재무부 입찰에서 화면이 쓰는 열만. **고르는 까닭을 열 이름 옆에 적는다** —
#   280열 중 무엇을 왜 집었는지가 다음 사람의 첫 질문이다.
UST_PICK = (
    ("date", "발행일 — 66/66 (auctionDate 는 11/66 이라 키로 못 쓴다)"),
    ("announcementDate", "공고일 — 66/66"),
    ("cusip", "CUSIP"),
    ("type", "Bill·Note·Bond·FRN·TIPS·CMB"),
    ("securityTerm", "4-Week·2-Year …"),
    ("offeringAmount", "발행액 (달러)"),
    ("bidToCoverRatio", "응찰배수"),
    ("highRate", "Bill 의 낙찰 할인율 (%)"),
    ("highYield", "Note·Bond 의 낙찰 수익률 (%) — 문자열이고 빈 칸이 섞인다"),
    ("primaryDealersCompetitiveParAwarded", "PD 경쟁입찰 낙찰액 (달러)"),
    ("totalParAwardedInsideOfOfferingAmount", "총 낙찰액 (달러) — PD 비중의 분모"),
    ("reopening", "재발행 Yes/No"),
    ("maturityDate", "만기일"),
)


def ust() -> tuple[dict, dict | None]:
    """미 재무부 입찰. `auctionDate` 함정(③)과 낙찰금리 열 갈림(③)을 여기서 흡수한다."""
    import pandas as pd

    f = STORE / "treasury_announced.parquet"
    if not f.is_file():
        return ({"rows": 0, "auctions": []},
                {"id": "treasury_announced", "label": "미 재무부 입찰",
                 "reason": f"`{f.name}` 이 없어요."})
    d = pd.read_parquet(f)
    missing = [c for c, _ in UST_PICK if c not in d.columns]
    auction_date_filled = int(d["auctionDate"].notna().sum()) if "auctionDate" in d else 0

    rows = []
    for r in d.sort_values("date").itertuples(index=False):
        pd_awarded = num(getattr(r, "primaryDealersCompetitiveParAwarded", None))
        total = num(getattr(r, "totalParAwardedInsideOfOfferingAmount", None))
        #   PD 비중 — 분모가 0 이거나 없으면 **0 이 아니라 못 잰 것**이다.
        pd_pct = None
        if pd_awarded is not None and total not in (None, 0):
            pd_pct = pd_awarded / total * 100
        rows.append({
            "date": clean(getattr(r, "date", "")),
            "announced": clean(getattr(r, "announcementDate", ""))[:10],
            "cusip": clean(getattr(r, "cusip", "")),
            "kind": clean(getattr(r, "type", "")),
            "term": clean(getattr(r, "securityTerm", "")),
            "offerUsd": num(getattr(r, "offeringAmount", None)),
            "btc": num(getattr(r, "bidToCoverRatio", None)),
            #   Bill 은 `highRate`, Note·Bond 는 `highYield`. 한 열로 합치지 않고
            #   **어느 쪽에서 왔는지**를 같이 넘긴다 — 합치면 단위가 같은 줄 안다.
            "highRate": num(getattr(r, "highRate", None)),
            "highYield": num(getattr(r, "highYield", None)),
            "pdPct": pd_pct,
            "reopening": clean(getattr(r, "reopening", "")),
            "maturity": clean(getattr(r, "maturityDate", ""))[:10],
        })

    dates = d["date"].astype(str)
    terms = d["securityTerm"].dropna().astype(str).value_counts()
    block = {
        "rows": int(len(d)),
        "cols": int(len(d.columns)),
        "minDate": clean(dates.min()),
        "maxDate": clean(dates.max()),
        "auctionDateFilled": auction_date_filled,
        "btcFilled": int(d["bidToCoverRatio"].notna().sum()) if "bidToCoverRatio" in d else 0,
        "maxPerTerm": int(terms.max()) if len(terms) else 0,
        "missingCols": missing,
        "auctions": rows,
    }
    #   ★ 730일 z 는 테너별 **사전** 8관측이 필요하다. 한 테너 최대 관측이 8 이면
    #     사전 8 이 영영 안 모인다 — 「0」이 아니라 「못 잰다」로 넘긴다.
    absent = None
    if block["maxPerTerm"] <= 8:
        absent = {
            "id": "ust_z",
            "label": "미 입찰 btc_z · dealer_takeup_z",
            "reason": (f"`{f.name}` 이 {len(d)}행({clean(dates.min())}~{clean(dates.max())})뿐이고 "
                       f"한 만기당 최대 {block['maxPerTerm']}건이에요. z 규약이 당일 제외 "
                       f"사전 8관측을 요구하니 한 건도 못 재요 — 응찰배수와 PD 비중은 "
                       f"수준으로만 보여요."),
        }
    return block, absent


def main() -> None:
    blocks: dict[str, dict] = {}
    absent: list[dict] = []
    for key, fn in (("bok", bok), ("fomc", fomc), ("ust", ust)):
        block, ab = fn()
        blocks[key] = block
        if ab:
            absent.append(ab)

    data = {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        **blocks,
        "absent": absent,
    }

    if "--write" in sys.argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        #   ★쓴 뒤 되읽는다. 「썼다」와 「읽힌다」는 다르다(인코딩·권한·경로).
        back = json.loads(OUT.read_text(encoding="utf-8"))
        print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB).as_posix()}")
        print(f"  bok  행 {back['bok']['rows']} · 분행 {back['bok'].get('minuteRows')} "
              f"· 금통위 {back['bok'].get('mpcKinds')} · 미래 {back['bok'].get('futureRows')} "
              f"· 창 {len(back['bok']['recent'])} · 분 단위 보임 {len(back['bok']['minuteOnly'])}")
        print(f"  fomc 행 {back['fomc']['rows']} · FOMC {back['fomc'].get('fomcRows')} "
              f"· 펼침 {back['fomc'].get('expanded')} · 미래 {back['fomc'].get('future')}")
        print(f"  ust  행 {back['ust']['rows']} · 열 {back['ust'].get('cols')} "
              f"· auctionDate {back['ust'].get('auctionDateFilled')} "
              f"· 만기당 최대 {back['ust'].get('maxPerTerm')}")
        print(f"  못 쓴 것 {len(back['absent'])}")
    else:
        for k in ("bok", "fomc", "ust"):
            b = dict(blocks[k])
            for drop in ("recent", "minuteOnly", "events", "auctions"):
                if drop in b:
                    b[drop] = f"<{len(b[drop])}건>"
            print(f"  {k:<5}{b}")
    for a in absent:
        print(f"  ⛔ {a['id']}: {a['reason']}")


if __name__ == "__main__":
    main()
