"""캘린더 parquet → `public/data/calendar.json`.

    python scripts/dump_calendar.py            # 찍어만 본다
    python scripts/dump_calendar.py --write    # public/data/calendar.json 을 쓴다

**왜 있는가.** Next 는 parquet 을 못 읽는다(pyarrow 가 node 에 없다). 그래서 화면이 읽을 수
있는 모양으로 한 번 떨어뜨린다. 자료를 «만들지» 않는다 — 원천의 행을 옮겨 적고, 옮기지
못한 것은 `absent` 에 까닭을 적는다.

── 실측해서 알게 된 것 셋 (2026-11-02) ─────────────────────────────────────────
① **`bok_schedule.parquet` 에는 금통위가 없고 «미래»도 없다.**
   53종 2,274행이 전부 한은 «통계 공표» 일정이다(생산자물가지수·국제수지·국민계정 …).
   최대 날짜가 2026-10-29 로 **오늘보다 과거**다. ⇒ 「다음 금통위 D-n」은 이 원천으로
   지을 수 없다. 비슷한 이름에 속아 「금통위 D-n」을 그리면 화면이 거짓말을 한다.
   ⇒ 쓰지 않고 `absent` 에 적는다.

② **`fed_calendar.parquet` 의 `date` 는 «그 달 1일»이다.** 실제 날짜는
   `month`(YYYY-MM) + `days`("9" · "2, 9, 16, 23, 30") 를 펼쳐야 나온다.
   `date` 를 그대로 믿으면 12월 FOMC 가 **12-01** 로 찍힌다(실제 12-09).
   ⇒ 여기서 펼친다. 2,468행 중 `month` 가 없는 1행은 세어서 적는다.

③ **시각은 ET 그대로 둔다.** 원천이 "2:00 p.m."(Fed)·"20261106T083000"(BLS) 둘 다 ET 다.
   KST 로 바꾸려면 미 일광절약시간 경계를 알아야 하고(2026-11-01 에 끝난다) 그걸 여기서
   지어내면 한 해에 두 번 한 시간 틀린 시각이 나간다. **원천 시각 + `tz` 라벨**로 넘기고
   화면이 ET 라고 말한다.

규율: 「0」과 「아직 못 잰다」를 섞지 않는다. 빈 결과는 빈 배열이 아니라 `absent` 한 줄이다.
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
COLLECT = ROOT / "03_data" / "collect"
ECON = COLLECT / "out" / "econ_calendar.csv"
HIST = COLLECT / "out" / "econ_calendar_history.csv"
FEED_PY = COLLECT / "econ_feed.py"
OUT = WEB / "public" / "data" / "calendar.json"

#   ★ 「컨센서스가 없다」가 **틀렸다** (2026-11-03 실측). `econ_calendar.csv` 68행 ×
#   24열에 네 열이 다 있다: `importance` 68/68 · `previous` 59/68 · `consensus` 48/68 ·
#   `actual` 33/68. 앞 판이 「이 덤프에는 일정만 있고 컨센서스가 없어요」라고 적은 것은
#   **parquet 셋(fed_calendar·bls_schedule·bok_schedule)만 보고** 적은 말이고, 그 셋에
#   없는 것이 맞다 — 그러나 이 CSV 에 있다. 「없다」를 적기 전에 창고를 다 본다(CLAUDE.md).
#
#   ⚠ 글자와 숫자를 **둘 다** 넘긴다. 원천의 `actual` 은 `"2.9%"`·`"63K"`·`"7.13M"` 처럼
#     **단위가 붙은 글자**이고 `actual_num` 이 그 숫자다. 글자만 넘기면 화면이 비교를 못
#     하고, 숫자만 넘기면 `676K` 가 `676.0` 으로 찍혀 백만 배 틀린 수가 된다.
#   ⚠ 원천이 둘(`te` · `investing`)이고 **같은 지표를 각각** 들고 온다 — 중복이 아니라
#     컨센서스가 둘이다. 합치지 않고 `source` 를 적어 둘 다 보인다.
ECON_COLS = ("importance", "consensus", "previous", "actual")


# ══ 과거 회차 — 뜨는 창이 띄울 계열 ══════════════════════════════════════════
#
# [OWNER 2026-11-04] 「누르면 그 **과거 이력**들이 쭉 나오는 거야 — 창 하나가 위에 새로
# 떠서」. 부품은 `components/Sheet.tsx` 로 이미 섰고 여기가 **띄울 자료**다.
#
# ★★★ **`eventId` 로는 못 묶는다 — 인계문의 전제가 틀렸다(2026-11-04 실측).**
#   `event_id` 는 계열 번호가 아니라 **회차 번호**다. 미 실업수당 청구(investing):
#     2026-10-15 → 558719 · 10-22 → 559167 · 10-29 → 559749 · 11-05 → 560228
#   TE 쪽도 같다(미 CPI 전년: 10-14 회차 399075 · 11-10 회차 398206).
#   ⇒ `eventId` 로 묶으면 **모든 묶음이 한 회차짜리**가 되고 뜨는 창이 늘 빈다.
#     화면에서 그 결함은 「자료가 아직 안 쌓였다」와 구별이 안 된다.
#
# ★ 묶는 열쇠는 **`source | cc | 접미 뗀 사건 이름`** 셋이다.
#   · `source` 를 뺄 수 없다 — 두 원천의 컨센서스가 서로 다른 수다(합치지 않는 규약).
#   · 접미(`(Sep)`·`(Q3)`)는 **참조 기간**이라 회차마다 바뀐다. 떼지 않으면 열쇠가
#     회차마다 갈려서 `eventId` 로 묶은 것과 같은 결과가 된다.
#   · `(YoY)`·`(MoM)` 은 **안 뗀다** — 그건 지표의 정의이고, 떼면 미 CPI 전년과 전월이
#     한 계열로 합쳐진다.
_MONTHS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec"
#   ⚠ 이 정규식은 `econ_feed.py::_SUFFIX` 와 **같은 글자여야 한다.** 거기서 번역 표를
#     찾을 때 떼는 접미와 여기서 열쇠를 지을 때 떼는 접미가 갈리면, 같은 사건이 번역은
#     되는데 계열은 안 묶이는 자리가 생긴다. 아래 `check_suffix_contract()` 가 저 파일을
#     **글자로 읽어 대사**한다 — import 하지 않는 까닭은 `econ_feed` 가 `scrape_web`
#     (requests·bs4·Cloudflare 프로필)을 끌고 오기 때문이다. 덤프에 네트워크 모듈을
#     들이지 않는다.
SUFFIX = re.compile(r"\s*\((Q[1-4]|" + _MONTHS + r")\)\s*$")
SUFFIX_LITERAL = r'_SUFFIX = re.compile(r"\s*\((Q[1-4]|' + _MONTHS + r')\)\s*$")'

#   한 계열에 싣는 **회차 수**. 재서 고른 수다(2026-11-04):
#     ±7일 창의 열쇠가 64개이고 이력에 쌓인 회차가 그 64개 합계 **1,404회**다
#     (중위 22 · 최대 97 = 주간으로 나오는 미 원유재고·실업수당).
#     48 로 끊으면 월간 지표는 **4년**이 다 들어오고 주간 지표는 **1년**이 들어온다.
#     안 끊으면 주간 둘이 파일의 7%를 먹고, 뜨는 창은 48줄도 다 안 읽힌다.
#   ⇒ 끊은 수와 **원래 수를 둘 다** 싣는다(`shown`·`rounds`). 화면이 코이핀처럼
#     「97개 중 48」을 적을 수 있어야 끊은 사실이 숨지 않는다.
SERIES_ROUNDS = 48

#   ★ 이력 전체(열쇠 134개)를 싣지 않고 **±7일 창에 선 열쇠만** 싣는다.
#     뜨는 창은 카드를 눌러서만 열리고 카드는 `econ.events` 에서 온다 — 창에 없는 열쇠의
#     계열은 **아무도 열 수 없는 자료**다. 창이 바뀌면 다음 덤프가 따라 바뀐다.
#   ⚠ 「이력에 있는데 창에 없어서 안 실은 열쇠」 수를 같이 센다. 「없다」와 「안 싣는다」는
#     다르다(캐논).

#   Fed 캘린더의 `type` 중 **매일·매주 나오는 통계 배포**다. 「다음 이벤트」에 넣으면
#   H.15(선택 금리)가 매 영업일 한 줄씩 차지해 금통위·FOMC 를 밀어낸다.
#   ⇒ 빼되 **몇 줄을 뺐는지 적는다**(조용히 버리지 않는다).
FED_NOISE = {"Stat"}

TAG = re.compile(r"<[^>]+>")


def clean(s: object) -> str:
    """원천에 HTML 이 섞여 있다(`&lt;sup&gt;5)&lt;/sup&gt;` · `&middot;`).
    엔티티를 풀고 **태그 표시만** 지운다 — 글자는 하나도 버리지 않는다."""
    if s is None:
        return ""
    t = str(s)
    if t in ("nan", "<NA>", "None"):
        return ""
    return TAG.sub("", html.unescape(t)).strip()


def fed(today: str) -> tuple[list[dict], dict]:
    """`month` + `days` 를 펼쳐 실제 날짜를 만든다. (②)"""
    import pandas as pd

    f = STORE / "fed_calendar.parquet"
    if not f.is_file():
        return [], {"id": "fed_calendar", "rows": 0, "why": f"{f.name} 이 없다"}
    d = pd.read_parquet(f)
    events: list[dict] = []
    no_month = no_days = dropped = 0
    for r in d.itertuples(index=False):
        month = clean(getattr(r, "month", ""))
        if not re.fullmatch(r"\d{4}-\d{2}", month):
            no_month += 1
            continue
        kind = clean(getattr(r, "type", "")) or "?"
        if kind in FED_NOISE:
            dropped += 1
            continue
        days = [x for x in re.split(r"[,\s]+", clean(getattr(r, "days", ""))) if x.isdigit()]
        if not days:
            no_days += 1
            continue
        title = clean(getattr(r, "title", ""))
        time_ = clean(getattr(r, "time", ""))
        for day in days:
            try:
                iso = dt.date(int(month[:4]), int(month[5:]), int(day)).isoformat()
            except ValueError:
                no_days += 1
                continue
            if iso < today:
                continue
            events.append({"date": iso, "time": time_, "tz": "ET",
                           "who": "Fed", "kind": kind, "title": title})
    meta = {"id": "fed_calendar", "file": f.name, "rows": int(len(d)),
            "future": len(events), "max_date": clean(d["date"].max()),
            "note": f"month+days 를 펼쳤다 · type {sorted(FED_NOISE)} {dropped}행 제외 "
                    f"· month 없음 {no_month} · days 없음 {no_days}"}
    return events, meta


def bls(today: str) -> tuple[list[dict], dict]:
    """BLS 는 날짜가 그대로 있다. `DTSTART`(20261106T083000)에서 시각만 뽑는다."""
    import pandas as pd

    f = STORE / "bls_schedule.parquet"
    if not f.is_file():
        return [], {"id": "bls_schedule", "rows": 0, "why": f"{f.name} 이 없다"}
    d = pd.read_parquet(f)
    events = []
    for r in d.itertuples(index=False):
        iso = clean(getattr(r, "date", ""))
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", iso) or iso < today:
            continue
        start = clean(getattr(r, "DTSTART", ""))
        m = re.search(r"T(\d{2})(\d{2})", start)
        events.append({"date": iso, "time": f"{m.group(1)}:{m.group(2)}" if m else "",
                       "tz": "ET", "who": "BLS", "kind": "지표",
                       "title": clean(getattr(r, "SUMMARY", ""))})
    return events, {"id": "bls_schedule", "file": f.name, "rows": int(len(d)),
                    "future": len(events), "max_date": clean(d["date"].max()),
                    "note": "날짜가 원천에 그대로 있다"}


def bok(today: str) -> tuple[list[dict], dict, dict | None]:
    """한은 공표 일정. **미래 행이 없고 금통위가 없다**(①) — 그 사실을 적는다."""
    import pandas as pd

    f = STORE / "bok_schedule.parquet"
    if not f.is_file():
        return [], {"id": "bok_schedule", "rows": 0, "why": f"{f.name} 이 없다"}, {
            "id": "bok_schedule", "label": "한은 공표 일정 · 금통위",
            "reason": f"{f.name} 이 없어요."}
    d = pd.read_parquet(f)
    kinds = sorted({clean(x) for x in d["cdNm"].dropna().unique()})
    fut = d[d["date"] > today] if "date" in d else d.iloc[:0]
    events = []
    for r in fut.itertuples(index=False):
        events.append({"date": clean(getattr(r, "date", "")),
                       "time": clean(getattr(r, "publictTm_hhmm", "")), "tz": "KST",
                       "who": "한은", "kind": "공표", "title": clean(getattr(r, "cdNm", ""))})
    mpc = [k for k in kinds if "금통위" in k or "통화정책" in k or "기준금리" in k]
    meta = {"id": "bok_schedule", "file": f.name, "rows": int(len(d)),
            "future": len(events), "max_date": clean(d["date"].max()),
            "note": f"통계 공표 일정 {len(kinds)}종 · 금통위 항목 {len(mpc)}개"}
    absent = None
    if not events or not mpc:
        absent = {"id": "bok_schedule", "label": "금통위 일정",
                  "reason": f"{f.name} 은 한은 «통계 공표» 일정 {len(kinds)}종이고 "
                            f"금통위 항목이 {len(mpc)}개예요. 최대 날짜도 "
                            f"{clean(d['date'].max())} 로 과거라 다음 일정이 없어요."}
    return events, meta, absent


def numof(x: object) -> float | None:
    """빈 칸은 **0 이 아니라 못 잰 것**이다."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    return None if f != f else f          # NaN


def series_key(source: object, cc: object, event: object) -> str:
    """`source|cc|접미 뗀 이름`. 열쇠를 **한 곳**에서 짓는다 — 창과 이력이 각자 지으면
    한쪽만 접미를 떼고 둘이 영영 안 만난다."""
    return f"{clean(source)}|{clean(cc)}|{SUFFIX.sub('', clean(event))}"


def check_suffix_contract() -> str:
    """`econ_feed.py` 의 접미 정규식과 **글자로 대사한다.** 갈리면 멈춘다.

    ★ 초록은 아무것도 증명하지 않으므로 **없는 파일도 실패**로 본다. 「대사 못 했다」를
      「같다」로 읽으면 이 대사는 있으나 마나다.
    """
    if not FEED_PY.is_file():
        raise SystemExit(f"대사 불가: {FEED_PY} 가 없다. 접미 규칙이 갈렸는지 확인할 길이 없다.")
    txt = FEED_PY.read_text(encoding="utf-8")
    if SUFFIX_LITERAL not in txt:
        raise SystemExit(
            "접미 규칙이 갈렸다. `econ_feed.py::_SUFFIX` 와 `dump_calendar.py::SUFFIX` 가 "
            "같은 글자가 아니다 — 한쪽만 고치면 같은 사건이 번역은 되는데 계열은 안 묶인다.\n"
            f"  찾던 글자: {SUFFIX_LITERAL}")
    return "econ_feed._SUFFIX 와 글자까지 같다"


def econ_history(window_keys: set[str], labels: dict[str, dict]) -> tuple[dict, dict, dict | None]:
    """`econ_calendar_history.csv` → **열쇠별 과거 회차**.

    ── 같은 회차가 여러 줄인 것을 어떻게 접나 ────────────────────────────────────
    이력은 append-only 라 한 회차(열쇠 + 날짜)가 `fetched_at` 만 다르게 여러 줄 있다.
    그게 빈티지이고 **버리는 게 아니다** — 다만 뜨는 창이 묻는 것은 「그 회차가 어떻게
    나왔나」이므로 **가장 늦게 받은 줄 하나**를 고른다(개정이 반영된 판).
    ⚠ 회차 수(`vintages`)는 같이 적는다. 접은 사실을 숨기면 그 창이 「개정이 없었다」로
      읽힌다.

    ── 끊은 수와 원래 수를 둘 다 싣는다 ──────────────────────────────────────────
    `shown` ≤ `rounds` 다. 화면이 코이핀처럼 「97개 중 48」을 적을 수 있어야 한다.
    """
    import pandas as pd

    empty = {"keys": 0, "rounds": 0, "shown": 0, "cap": SERIES_ROUNDS, "series": {},
             "unlinkedKeys": 0, "minDate": None, "maxDate": None, "rows": 0}
    if not HIST.is_file():
        return (empty,
                {"id": "econ_calendar_history", "file": HIST.name, "rows": 0,
                 "why": f"{HIST.name} 이 없다"},
                {"id": "econ_history", "label": "지표 과거 회차",
                 "reason": f"`{HIST.name}` 이 없어요. 수집기가 아직 한 번도 안 돌았거나 "
                           "경로가 바뀌었어요."})
    d = pd.read_csv(HIST, encoding="utf-8-sig", dtype=str, keep_default_na=False)
    d["_k"] = [series_key(s, c, e) for s, c, e in zip(d["source"], d["cc"], d["event"])]
    all_keys = set(d["_k"])
    inwin = d[d["_k"].isin(window_keys)]

    series: dict[str, dict] = {}
    rounds_total = shown_total = 0
    for k, g in inwin.groupby("_k", sort=True):
        #   회차 = 날짜. 날짜마다 가장 늦게 받은 줄을 고른다.
        picked: dict[str, tuple[str, object]] = {}
        vint: dict[str, int] = {}
        for r in g.itertuples(index=False):
            day = clean(getattr(r, "date_kst", ""))
            if not day:
                continue
            fa = clean(getattr(r, "fetched_at", ""))
            vint[day] = vint.get(day, 0) + 1
            if day not in picked or fa > picked[day][0]:
                picked[day] = (fa, r)
        days = sorted(picked)
        rounds_total += len(days)
        pts = []
        for day in days[-SERIES_ROUNDS:]:
            r = picked[day][1]
            #   ── 한 회차에 **여덟 칸**이다. 재서 줄였다(2026-11-04).
            #     코이핀 `ecal` 카드가 적는 것이 **Actual / Consensus / Previous** 셋이고
            #     이 리포의 `lib/calendar.ts::EconCard` 도 그 셋만 드러낸다. 뜨는 창은
            #     같은 카드의 과거판이므로 같은 셋이다.
            #   ⛔ `forecast`(TE 자체 모형)를 **안 싣는다** — `EconCard` 에 그 칸이 아예
            #     없어서 어느 화면도 안 읽는데, 1,300회차 × 두 칸이면 약 140KB 다.
            #     살려야 하면 `EconCard` 에 칸을 먼저 만들어라(원천의 `forecast` 열은
            #     ±7일 창의 `events` 쪽에 그대로 실려 있다).
            #   ⛔ `time_kst`·`prev_revised`·`fetched_at` 도 뺐다 — 셋 다 회차마다 30바이트
            #     쯤이고(합 ~110KB) 뜨는 창이 묻는 「그때 얼마였나」에 답하지 않는다.
            #     공표 시각은 카드에, 개정 흔적은 `vintages` 에 남는다.
            pts.append({
                "date": day,
                "actual": clean(getattr(r, "actual", "")) or None,
                "actualNum": numof(getattr(r, "actual_num", None)),
                "consensus": clean(getattr(r, "consensus", "")) or None,
                "consensusNum": numof(getattr(r, "consensus_num", None)),
                "previous": clean(getattr(r, "previous", "")) or None,
                "previousNum": numof(getattr(r, "previous_num", None)),
                #   이 회차를 몇 번 다시 받았나. 1 이면 개정을 **못 본** 것이고 0 이 아니다.
                "vintages": vint.get(day, 1),
            })
        shown_total += len(pts)
        lab = labels.get(k) or {}
        series[k] = {
            "key": k,
            "source": clean(g["source"].iloc[0]),
            "cc": clean(g["cc"].iloc[0]),
            "country": clean(g["country_ko"].iloc[0]),
            #   창에 선 이름을 **그대로** 쓴다(접미 포함). 열쇠는 접미를 뗀 것이지만
            #   사람이 읽는 이름은 카드와 같아야 같은 물건으로 읽힌다.
            "event": lab.get("event") or k.split("|", 2)[2],
            "eventKo": lab.get("eventKo"),
            "rounds": len(days),
            "shown": len(pts),
            #   ★ `minDate`·`maxDate` 는 **이력에 있는 전부**의 폭이다 — 실은 회차의 폭이
            #     아니다. 끊었으면 `minDate < points[0].date` 가 된다. 그 어긋남이 「97개
            #     중 48」을 말할 수 있게 하는 자리이고, 실은 쪽으로 맞춰 적으면 끊은 사실이
            #     **두 번째로** 숨는다(`rounds` 를 안 싣는 것이 첫 번째).
            "minDate": days[0] if days else None,
            "maxDate": days[-1] if days else None,
            #   실은 회차의 폭. 화면이 `points[0]` 을 더듬지 않게 같이 적는다.
            "shownFrom": pts[0]["date"] if pts else None,
            "shownTo": pts[-1]["date"] if pts else None,
            "points": pts,
        }

    dates = [x for x in d["date_kst"] if x]
    block = {
        "keys": len(series), "rounds": rounds_total, "shown": shown_total,
        "cap": SERIES_ROUNDS, "rows": int(len(d)),
        "minDate": min(dates) if dates else None,
        "maxDate": max(dates) if dates else None,
        #   이력에만 있고 창에 없어서 **안 실은** 열쇠. 「없다」와 다르다.
        "unlinkedKeys": len(all_keys - window_keys),
        "series": series,
    }
    meta = {"id": "econ_calendar_history", "file": HIST.name, "rows": int(len(d)),
            "future": 0, "max_date": block["maxDate"],
            "note": (f"이력 열쇠 {len(all_keys)}개 중 ±7일 창에 선 {len(series)}개만 실어요"
                     f"(나머지 {len(all_keys) - len(window_keys)}개는 눌러서 열 카드가 "
                     f"없어요). 회차 {rounds_total}회 중 {shown_total}회를 싣고 열쇠마다 "
                     f"{SERIES_ROUNDS}회로 끊어요. 열쇠는 source|cc|접미 뗀 이름이에요 — "
                     "event_id 는 회차마다 바뀌어서 못 묶어요(실측).")}
    absent = None
    thin = [k for k, v in series.items() if v["rounds"] < 2]
    if not series:
        absent = {"id": "econ_history", "label": "지표 과거 회차",
                  "reason": f"`{HIST.name}` {len(d)}행에 ±7일 창의 열쇠가 하나도 "
                            "없어요. 열쇠를 짓는 규칙이 두 파일에서 갈렸을 수 있어요."}
    elif thin:
        absent = {"id": "econ_history_thin", "label": "과거 회차가 한 번뿐인 지표",
                  "reason": f"열쇠 {len(thin)}개는 회차가 1회예요 — 그 창은 점 하나만 "
                            f"띄워요. 더 쌓으려면 `03_data/collect/"
                            f"backfill_econ_history.py --since <날짜>` 예요."}
    return block, meta, absent


def econ() -> tuple[dict, dict, dict | None]:
    """`econ_calendar.csv` → 중요도 · 컨센서스 · 이전치 · 실제치.

    이 함수가 **`events` 에 섞이지 않는 까닭**: `events` 는 「오늘」 탭의 타임라인이
    읽는 배열이고(`lib/today.ts::nextEvents`), 거기에 지표 68줄을 부으면 그 화면이
    조용히 바뀐다. 다른 레인의 화면이라 **키를 따로 둔다** — 덤프는 실었고 배선은
    그 레인이 한다.
    """
    import pandas as pd

    if not ECON.is_file():
        return ({"rows": 0, "events": []},
                {"id": "econ_calendar", "file": ECON.name, "rows": 0,
                 "why": f"{ECON.name} 이 없다"},
                {"id": "econ_calendar", "label": "지표 컨센서스 · 중요도",
                 "reason": f"`{ECON.name}` 이 없어요."})
    d = pd.read_csv(ECON)
    #   ★ **채움을 세어서** 적는다. 손으로 적은 수는 다음 수집에서 낡고, 그 수가
    #     「없어요」의 근거로 나가면 문장 전체가 못 믿을 글이 된다.
    filled = {c: int(d[c].notna().sum()) for c in ECON_COLS if c in d.columns}
    missing = [c for c in ECON_COLS if c not in d.columns]

    rows: list[dict] = []
    for r in d.itertuples(index=False):
        imp = numof(getattr(r, "importance", None))
        rows.append({
            "bucket": clean(getattr(r, "bucket", "")),
            "cc": clean(getattr(r, "cc", "")),
            "country": clean(getattr(r, "country_ko", "")),
            "date": clean(getattr(r, "date_kst", "")),
            "time": clean(getattr(r, "time_kst", "")),
            "tz": "KST",                      # 원천이 이미 KST 로 준다(`date_kst`·`time_kst`)
            #   1~3. 없으면 `null` — 우리가 별을 매기면 그건 원천의 사실이 아니라 우리 의견이다.
            "importance": None if imp is None else int(imp),
            "event": clean(getattr(r, "event", "")),
            #   ★ 20행이 비어 있다 — 그 칸은 영문만 선다. 번역을 지어내지 않는다.
            "eventKo": clean(getattr(r, "event_ko", "")) or None,
            #   글자(단위 붙음)와 숫자를 **짝으로**. 둘 다 없으면 둘 다 `null` 이고
            #   화면이 `-` 로 그린다(코이핀 `ecal` 의 모양).
            "actual": clean(getattr(r, "actual", "")) or None,
            "actualNum": numof(getattr(r, "actual_num", None)),
            "consensus": clean(getattr(r, "consensus", "")) or None,
            "consensusNum": numof(getattr(r, "consensus_num", None)),
            "forecast": clean(getattr(r, "forecast", "")) or None,
            "forecastNum": numof(getattr(r, "forecast_num", None)),
            "previous": clean(getattr(r, "previous", "")) or None,
            "previousNum": numof(getattr(r, "previous_num", None)),
            "prevRevised": clean(getattr(r, "prev_revised", "")) or None,
            "prevPrerevision": clean(getattr(r, "prev_prerevision", "")) or None,
            "isHoliday": clean(getattr(r, "is_holiday", "")) == "True",
            "source": clean(getattr(r, "source", "")),
            #   ⚠ `eventId` 는 **회차 번호**다 — 계열 번호가 아니다. 과거를 묶을 때 쓰면
            #     모든 묶음이 한 회차짜리가 된다(머리 ★★★). 원천의 값이라 **싣고**,
            #     묶는 데는 `seriesKey` 를 쓴다.
            "eventId": clean(getattr(r, "event_id", "")),
            #   뜨는 창이 `econ.history.series[seriesKey]` 를 집는 열쇠.
            "seriesKey": series_key(getattr(r, "source", ""), getattr(r, "cc", ""),
                                    getattr(r, "event", "")),
        })
    rows.sort(key=lambda e: (e["date"], e["time"], e["source"], e["event"]))

    dates = [x for x in (r["date"] for r in rows) if x]
    buckets: dict[str, int] = {}
    sources: dict[str, int] = {}
    for r in rows:
        buckets[r["bucket"]] = buckets.get(r["bucket"], 0) + 1
        sources[r["source"]] = sources.get(r["source"], 0) + 1
    block = {
        "rows": len(rows),
        "cols": int(len(d.columns)),
        "minDate": min(dates) if dates else None,
        "maxDate": max(dates) if dates else None,
        "filled": filled,
        "missingCols": missing,
        "buckets": buckets,
        "sources": sources,
        "events": rows,
    }
    meta = {"id": "econ_calendar", "file": ECON.name, "rows": len(rows),
            "future": sum(1 for r in rows if r["bucket"] != "past"),
            "max_date": block["maxDate"],
            "note": (f"중요도 {filled.get('importance', 0)}/{len(rows)} · "
                     f"이전치 {filled.get('previous', 0)}/{len(rows)} · "
                     f"컨센서스 {filled.get('consensus', 0)}/{len(rows)} · "
                     f"실제치 {filled.get('actual', 0)}/{len(rows)}. 원천 둘(te · investing)이 "
                     f"같은 지표를 각각 들고 와서 컨센서스가 둘이에요 — 합치지 않고 "
                     f"source 를 적어 둘 다 보여요. 수집기가 ±7일만 들고 와요.")}
    absent = None
    if not filled.get("consensus") or missing:
        absent = {"id": "econ_calendar_consensus",
                  "label": "지표 컨센서스",
                  "reason": (f"`{ECON.name}` {len(rows)}행 중 컨센서스가 든 행이 "
                             f"{filled.get('consensus', 0)}건이고 없는 열이 "
                             f"{', '.join(missing) or '없음'} 이에요.")}
    return block, meta, absent


def main() -> None:
    today = dt.date.today().isoformat()
    #   ★ 열쇠 규칙 대사를 **먼저** 돌린다. 갈려 있으면 여기서 멈춘다 — 멈추는 쪽이
    #     「뜨는 창이 늘 비는 덤프」를 조용히 써 놓는 쪽보다 낫다.
    suffix_note = check_suffix_contract()
    events: list[dict] = []
    sources: list[dict] = []
    absent: list[dict] = []

    for fn in (fed, bls):
        ev, meta = fn(today)
        events += ev
        sources.append(meta)
        if not ev:
            absent.append({"id": meta["id"], "label": meta["id"],
                           "reason": meta.get("why") or "미래 행이 없어요."})

    ev, meta, ab = bok(today)
    events += ev
    sources.append(meta)
    if ab:
        absent.append(ab)

    #   지표 달력(중요도·컨센서스·이전치·실제치). `events` 에 섞지 않는다 — 까닭은
    #   `econ()` 머리에 있다.
    econ_block, econ_meta, econ_absent = econ()
    sources.append(econ_meta)
    if econ_absent:
        absent.append(econ_absent)

    #   뜨는 창이 띄울 과거 회차. **창에 선 열쇠만** 싣는다(상수 절의 ★).
    win_keys = {r["seriesKey"] for r in econ_block.get("events", []) if r.get("seriesKey")}
    labels = {r["seriesKey"]: r for r in econ_block.get("events", [])}
    hist_block, hist_meta, hist_absent = econ_history(win_keys, labels)
    hist_meta["note"] = f"{hist_meta.get('note', '')} 접미 규칙은 {suffix_note}."
    econ_block["history"] = hist_block
    sources.append(hist_meta)
    if hist_absent:
        absent.append(hist_absent)

    events.sort(key=lambda e: (e["date"], e["who"], e["title"]))
    data = {"generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
            "today": today, "events": events, "econ": econ_block,
            "sources": sources, "absent": absent}

    if "--write" in sys.argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        #   ★쓴 뒤 되읽는다. 「썼다」와 「읽힌다」는 다르다(인코딩·권한·경로).
        back = json.loads(OUT.read_text(encoding="utf-8"))
        print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 이벤트 {len(back['events'])} "
              f"· 지표 {len(back['econ']['events'])} "
              f"· 원천 {len(back['sources'])} · 못 쓴 것 {len(back['absent'])}")
        f = back["econ"]["filled"]
        print(f"   지표 채움 — 중요도 {f.get('importance')} · 이전치 {f.get('previous')} "
              f"· 컨센서스 {f.get('consensus')} · 실제치 {f.get('actual')} "
              f"/ {back['econ']['rows']}행")
        h = back["econ"]["history"]
        print(f"   뜨는 창 — 계열 {h['keys']}개 · 회차 {h['shown']}/{h['rounds']} "
              f"(열쇠마다 {h['cap']} 로 끊음) · 이력 {h['rows']}행 "
              f"{h['minDate']}~{h['maxDate']} · 안 실은 열쇠 {h['unlinkedKeys']}")
    else:
        for s in sources:
            print(f"  {s['id']:<16}행 {s['rows']:>6}  미래 {s.get('future', 0):>4}  "
                  f"최대 {s.get('max_date', '')}  {s.get('note') or s.get('why', '')}")
        for a in absent:
            print(f"  ⛔ {a['id']}: {a['reason']}")
    for e in events[:8]:
        print(f"     {e['date']} {e['time']:>10} {e['tz']} {e['who']:<4} {e['kind']:<8} {e['title']}")


if __name__ == "__main__":
    main()
