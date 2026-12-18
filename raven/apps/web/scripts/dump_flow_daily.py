"""일별 수급(11분류 주체별 순매수) → `public/data/flow_daily.json`.

    python scripts/dump_flow_daily.py            # 찍어만 본다
    python scripts/dump_flow_daily.py --write    # public/data/flow_daily.json 을 쓴다

**왜 있는가.** 수급 탭의 자료는 전부 MariaDB 에 있고 Next 는 SQL 에 닿지 못한다(파이썬
백엔드가 아직 없다). 그래서 이 한 화면만 **배관 증명**으로 미리 떨어뜨린다. `scripts/
dump_calendar.py` 가 먼저 낸 길을 그대로 따른다 — `--write` 없으면 안 쓰고, 쓴 뒤 되읽고,
옮기지 못한 것은 `absent` 에 까닭을 적는다.

자료를 **만들지 않는다.** 집계(날짜·테너·연도로 합)는 여기서 하고 화면은 서식만 입힌다
(프런트 규약 「화면은 셈하지 않는다」). 합이 NULL 뿐이면 0 이 아니라 **null** 로 넘긴다.

── `dbro` 로 실측해서 알게 된 것 (2026-11-02) ─────────────────────────────────
원천 `DB_FI(by ky)`.`국고통안_주체별순매수(daily)` — **623,362행** · 기준일
**2001-01-02 → 2026-10-29**(6,388일) · 표준코드 4,323종. 열 23개:
    기준일(date) 표준코드 채권명 만기일 요일 총거래
    증권사 외국인 은행 `보험+기금` `자산운용(공모)` `자산운용(사모)` `종금/상호`
    정부 기타법인 개인 선물                       ← 이 11 이 「11분류」다
    발행일 발행액 대분류명 중분류명 소분류명 수집시각

① **단위는 억원.** `infomax.국고통_발행액`(만원) 과 이 표의 `발행액` 이 같은 ISIN 에서
   정확히 10,000 배 차이다(`01_research/macrosynergy-kb/kb/DATA_LAYER_KRW.md` §13.3).
   143,647억 = 14.36조 — 10년 지표물로 읽히는 수다.

② ★★ **`증권사` 열은 2006-12-15 뒤로 한 번도 안 채워졌다.** 623,362행 중 값이 있는 건
   4,278행이고 전부 2006-12-15 이전이다(최근 1년 29,907행에서는 **0행**). 그래서 최근
   자료의 11분류는 사실상 10 이다. 이걸 0 으로 그리면 「증권사가 안 샀다」는 거짓말이 되고,
   조용히 빼면 11분류가 10 으로 줄어든 걸 아무도 모른다. ⇒ **분류는 11 로 두고 값은 null**,
   까닭은 `absent` 에 적는다.

③ **`총거래` 는 11분류의 합과 «정확히» 같지 않다.** 2026-10-29 전체에서 총거래 7,825 대
   11분류 합 7,820(0.06%). 원천의 반올림 차다. 발산 스택의 삼각 마커는 **쌓은 막대와 맞아야**
   하므로 `total`(= 11분류 합)을 쓰고, 원천의 `총거래` 는 `sourceTotal` 로 따로 넘겨 표에서
   나란히 보인다 — 대사가 가능해야 수가 이상한 날 어디를 볼지 안다.

④ **소분류명이 테너다.** 다만 `2Y`(국고)와 `2.0Y`(통안)처럼 **대분류가 다르면 같은 만기를
   다르게 적는다.** 소분류만 x축에 세우면 둘이 다른 칸인지 같은 칸인지 못 읽는다 ⇒ 중분류
   약칭을 붙여 `국고 2Y` · `통안 2.0Y` 로 라벨을 만든다.
   실측 소분류(중분류별):
     국고채권   10Y 5Y 3Y 2Y 20Y 30Y 50Y 물가연동국채 원금이자분리채권
     통안증권   0.5Y 1Y 1.5Y(~2012-11) 2.0Y 3.0Y(2021-09~)
     국민주택채권 1종 2종(~2023-04) 3종(~2015-12)
     국채기타   재정증권 원화 외평채 기타 국채(~2004-12)

⑤ **이 JSON 에는 「좋/나쁨」이 없다.** 넘기는 것은 분류별 **수량**이고, 그게 우리에게 좋은지는
   우리 북을 알아야 말할 수 있다([OWNER 2026-11-02] 규약의 `good='none'` 과 같은 자리).
   덤프가 색을 정하지 않고 화면이 계열색으로 분류만 가른다 — 자세한 까닭은 화면의 주석에.
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent          # apps/web/scripts
WEB = HERE.parent                               # apps/web
ROOT = HERE.parents[4]                          # …/Project
OUT = WEB / "public" / "data" / "flow_daily.json"

#   `dbro.query(sql)` 가 이 레인의 읽기 전용 클라이언트다. 환경변수 `BW_MYSQL_*` 로만
#   붙고 SELECT/SHOW/DESCRIBE/EXPLAIN/WITH 아닌 문장은 거부한다. **읽기만 한다.**
sys.path.insert(0, str(ROOT / "03_data" / "collect"))

TABLE = "`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`"
TABLE_LABEL = "DB_FI(by ky).국고통안_주체별순매수(daily)"
HOLIDAY = "`DB_FI(by ky)`.`휴장일`"

#   11분류 — 원천의 열 이름 그대로. 순서는 데스크가 읽는 순서(크게 보는 주체 먼저)이고
#   죽은 `증권사`(②)를 맨 끝에 둔다. 이 순서가 계열색 번호가 되므로 바꾸면 색이 바뀐다.
INVESTORS = [
    "외국인", "은행", "보험+기금", "자산운용(공모)", "자산운용(사모)",
    "종금/상호", "정부", "기타법인", "개인", "선물", "증권사",
]

#   중분류 약칭 — x축 라벨 앞에 붙인다(④). 앞의 수가 x축 순서다.
MID = {"국고채권": (0, "국고"), "통안증권": (1, "통안"),
       "국민주택채권": (2, "주택"), "국채기타": (3, "기타")}

#   소분류 순서 — 만기 사다리. 여기 없는 값은 뒤로 보내고 **이름순**으로 둔다
#   (모르는 것을 중간에 끼우면 사다리가 거짓이 된다).
SUB_ORDER = ["0.5Y", "1Y", "1.5Y", "2Y", "2.0Y", "3Y", "3.0Y", "5Y", "7Y", "10Y",
             "20Y", "30Y", "50Y", "물가연동국채", "원금이자분리채권",
             "국민주택 1종", "국민주택 2종", "국민주택 3종",
             "재정증권", "원화 외평채", "기타 국채"]

#   x축 라벨용 축약. **중복을 지우는 것뿐이고 뜻을 바꾸지 않는다** — 「주택 국민주택 1종」은
#   「주택」을 두 번 말하고 90px 을 먹어서 16칸을 세우면 ECharts 가 라벨을 솎아 낸다
#   (솎인 칸은 이름이 아예 안 보인다). 말줄임이 아니라 **다른 이름**으로 짧게 적는다.
#   원래 이름은 표가 그대로 들고 있다 — 그림은 모양이고 표가 기록이다.
SUB_SHORT = {"국민주택 1종": "1종", "국민주택 2종": "2종", "국민주택 3종": "3종",
             "물가연동국채": "물가", "원금이자분리채권": "스트립", "원화 외평채": "외평채",
             "기타 국채": "기타"}

#   발산 스택 창 — 최근 N 영업일. 원천이 가진 기준일이 곧 영업일이라 달력을 안 쓴다.
#   ⚠ `tenorWindow` 를 뗀 뒤에도 **이 수는 남는다** — 아래 `max(...)` 가 자료를 몇 일치
#     받아올지 정하는 데 같이 쓴다(2026-11-23). 지우면 받는 창이 조용히 줄어든다.
WIN_TENOR = 20
WIN_DATE = 60
CUM_WINDOWS = [1, 5, 20, 60]

#   ── 주체 추이 창 — 250거래일 ──────────────────────────────────────────────────
#   [OWNER 2026-11-10] 「자리는 flow/intraday 말고도 **그냥 일별 외국인 매수세** 이런거
#   (이런거 할 때는 어쩔 수 없이 **OHLC를 포기**해야겠지..)」 ⇒ 한 주체를 **길게** 보는
#   계열이 따로 필요하다. 발산 스택(`byDate` 60일)은 「누가 사고 팔았나」를 답하고,
#   이 계열은 「**이 주체의 흐름이 바뀌었나**」를 답한다 — 같은 자료의 다른 질문이다.
#
#   ★ 250 은 **결정 #3 과 같은 수다**(`dump_flow_intraday.OHLC_DAYS` · 선물 일봉
#     `WINDOW_1Y`). 창이 다르면 두 화면을 나란히 놓고 겹쳐 읽다가 틀린다 —
#     `docs/DECISIONS.md` #3 이 그 까닭을 적어 뒀고 여기도 그 수를 따른다.
#   ⚠ 하루는 **한 수**다(순매수 억원). 시·고·저·종이 없으므로 캔들이 아니다 — 오너가
#     「OHLC 를 포기」라 적은 자리가 이것이고, 그래서 **일별은 막대 · 누적은 선**이다.
WIN_SERIES = 250

#   [OWNER 2026-11-12 추가 · FIX_SPEC §3.5] 국고 현물 테너 칩 — 국고 7테너 + 통안 한 덩이.
#   `_sub` 의 `2.0Y`·`3.0Y` 는 `2Y`·`3Y` 와 같은 칸이다(원천이 두 표기를 섞는다).
TENOR_CHIPS = ["2Y", "3Y", "5Y", "10Y", "20Y", "30Y", "50Y", "통안"]

BT = "`{}`"


def _cols_sql(prefix: str = "") -> str:
    return ", ".join(f"{prefix}{BT.format(c)}" for c in INVESTORS)


def _sum_sql() -> str:
    return ", ".join(f"SUM({BT.format(c)}) AS {BT.format(c)}" for c in INVESTORS)


def _num(x: object) -> float | None:
    """NaN·NULL 은 **0 이 아니다.** 못 잰 것은 null 로 넘긴다."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    if f != f:                                   # NaN
        return None
    return round(f, 1)


def _sub_rank(sub: str) -> tuple[int, str]:
    return (SUB_ORDER.index(sub), "") if sub in SUB_ORDER else (len(SUB_ORDER), sub)


def _row(label: str, series: object, extra: dict | None = None) -> dict:
    """한 막대. `values` 는 11분류 순서 그대로, `total` 은 그 11 의 합(③)."""
    import pandas as pd

    s = series if isinstance(series, pd.Series) else pd.Series(series)
    values = [_num(s.get(c)) for c in INVESTORS]
    live = [v for v in values if v is not None]
    out = {"label": label,
           "values": values,
           "total": round(sum(live), 1) if live else None,
           "sourceTotal": _num(s.get("총거래"))}
    if extra:
        out.update(extra)
    return out


def business_days_between(dbro, after: str, before: str) -> int:
    """KR 영업일로 센 나이. **정의**: `after` 보다 뒤이고 `before` 보다 앞인 영업일 수 =
    「이미 다 끝났는데 아직 안 들어온 장」의 수. 오늘 장은 세지 않는다(원천이 21시께 적재).
    주말과 `휴장일` 표(350행)를 뺀다 — 달력을 손으로 지어내지 않는다."""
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

    meta = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT 기준일) nd, COUNT(DISTINCT 표준코드) nc, "
        f"MIN(기준일) mn, MAX(기준일) mx FROM {TABLE}").iloc[0]
    asof = str(meta["mx"])
    age = business_days_between(dbro, asof, today)
    level = "current" if age == 0 else ("behind" if age == 1 else "stale")

    #   ② 증권사 생사 — 「없다」와 「0」을 가르는 줄이라 수로 적는다.
    dead = dbro.query(
        f"SELECT COUNT(*) n, MAX(기준일) mx FROM {TABLE} WHERE `증권사` IS NOT NULL").iloc[0]
    recent = dbro.query(
        f"SELECT SUM(CASE WHEN `증권사` IS NOT NULL THEN 1 ELSE 0 END) n, COUNT(*) t "
        f"FROM {TABLE} WHERE 기준일 >= DATE_SUB(:mx, INTERVAL 1 YEAR)", {"mx": asof}).iloc[0]

    #   원천이 가진 기준일 = 영업일. 달력 대신 이걸 센다.
    dates = [str(x) for x in dbro.query(
        f"SELECT DISTINCT 기준일 FROM {TABLE} ORDER BY 기준일 DESC LIMIT :k",
        {"k": max(WIN_SERIES, WIN_DATE, WIN_TENOR, max(CUM_WINDOWS))})["기준일"].astype(str)]
    if not dates:
        raise RuntimeError("기준일이 하나도 없다")

    raw = dbro.query(
        f"SELECT 기준일, 표준코드, 중분류명, 소분류명, 총거래, {_cols_sql()} "
        f"FROM {TABLE} WHERE 기준일 >= :lo", {"lo": dates[-1]})
    raw["기준일"] = raw["기준일"].astype(str)

    #   테너 축 — 중분류 약칭 + 소분류(④). 라벨을 만들며 순서 열도 같이 만든다.
    raw["_mid_rank"] = raw["중분류명"].map(lambda m: MID.get(str(m), (9, str(m)))[0])
    raw["_mid_short"] = raw["중분류명"].map(lambda m: MID.get(str(m), (9, str(m)))[1])
    raw["_sub"] = raw["소분류명"].astype(str)
    raw["_tenor"] = raw["_mid_short"] + " " + raw["_sub"].map(lambda s: SUB_SHORT.get(s, s))
    #   표가 들고 있을 원래 이름. 그림의 짧은 라벨과 **같은 줄에** 둬서 둘이 갈릴 수 없게 한다.
    raw["_full"] = raw["중분류명"].astype(str) + " " + raw["_sub"]

    def tenor_stack(days: int) -> dict:
        win = dates[:days]
        d = raw[raw["기준일"].isin(win)]
        g = d.groupby("_tenor", dropna=False)
        agg = g[INVESTORS + ["총거래"]].sum(min_count=1)
        bonds = g["표준코드"].nunique()
        #   ★ 순서는 **원래** 소분류명으로 매긴다. 축약한 라벨(「물가」·「스트립」)로 매기면
        #   사다리에 없는 이름이 되어 만기순이 조용히 이름순으로 바뀐다.
        side = g[["_mid_rank", "_sub", "_full"]].first()
        order = sorted(agg.index,
                       key=lambda t: (int(side.loc[t, "_mid_rank"]),
                                      _sub_rank(str(side.loc[t, "_sub"]))))
        rows = [_row(t, agg.loc[t], {"bonds": int(bonds.loc[t]),
                                     "full": str(side.loc[t, "_full"])})
                for t in order]
        return {"from": win[-1], "to": win[0], "days": len(win), "rows": rows}

    def date_stack(days: int) -> dict:
        win = dates[:days]
        d = raw[raw["기준일"].isin(win)]
        g = d.groupby("기준일", dropna=False)[INVESTORS + ["총거래"]].sum(min_count=1)
        rows = [_row(k[5:], g.loc[k], {"date": k}) for k in sorted(g.index)]
        return {"from": win[-1], "to": win[0], "days": len(win), "rows": rows}

    def investor_series(days: int) -> dict:
        """주체마다 **일별 순매수 + 창 안 누적** 한 벌. 축이 시간이고 한 주체가 한 계열이다.

        ⚠ **누적은 여기서 센다** — 화면은 셈하지 않는다(CLAUDE.md §항상). 창 첫날부터
          더해 가므로 「250거래일 누적」이고, 다른 창을 보여 주려면 덤프가 그 창을 보낸다.
        ⚠ **`None` 을 0 으로 채우지 않는다.** `증권사` 는 2006-12-15 뒤로 원천이 한 번도
          안 채웠다 — 0 으로 그리면 「안 샀다」가 되고 그건 거짓이다. 누적도 그 날을
          **건너뛴다**(이전 누적을 들고 간다). 그래서 `values[i] is None` 인 날은
          `cum[i]` 도 **그 전 값 그대로**이고, 계열이 통째로 빈 주체는 `live=0` 으로 적는다.
        """
        win = sorted(dates[:days])          # 오름차순 — 그림이 읽는 순서
        d = raw[raw["기준일"].isin(win)]
        g = d.groupby("기준일", dropna=False)[INVESTORS].sum(min_count=1)
        rows = []
        for c in INVESTORS:
            vals = [_num(g.loc[k, c]) if k in g.index else None for k in win]
            run = 0.0
            cum: list[float | None] = []
            seen = False
            for v in vals:
                if v is not None:
                    run += v
                    seen = True
                cum.append(round(run, 1) if seen else None)
            live = sum(1 for v in vals if v is not None)
            rows.append({"investor": c, "values": vals, "cum": cum, "live": live})
        return {"from": win[0], "to": win[-1], "days": len(win), "dates": win, "rows": rows}

    def tenor_series(days: int) -> dict:
        """테너(칩)마다 주체별 **일별 순매수**. 축·날짜는 `investor_series` 와 같다."""
        win = sorted(dates[:days])
        d = raw[raw["기준일"].isin(win)].copy()

        def chip(mid: str, sub: str) -> str | None:
            if mid == "통안":
                return "통안"
            if mid != "국고":
                return None
            t = sub.replace(".0Y", "Y")
            return t if t in TENOR_CHIPS else None

        d["_chip"] = [chip(m, s_) for m, s_ in zip(d["_mid_short"], d["_sub"])]
        d = d[d["_chip"].notna()]
        g = d.groupby(["_chip", "기준일"], dropna=False)[INVESTORS].sum(min_count=1)
        rows: dict[str, dict[str, list]] = {}
        for t in TENOR_CHIPS:
            if t not in g.index.get_level_values(0):
                continue
            gt = g.loc[t]
            rows[t] = {c: [_num(gt.loc[k, c]) if k in gt.index else None for k in win]
                       for c in INVESTORS}
        assert all(len(v) == len(win) for r in rows.values() for v in r.values())
        return {"dates": win, "tenors": [t for t in TENOR_CHIPS if t in rows], "rows": rows}

    #   ★ `itertuples` 를 쓰지 않는다 — `보험+기금`·`자산운용(공모)` 는 파이썬 식별자가
    #   아니라서 `_asdict()` 가 열 이름을 `_5` 꼴로 **조용히 바꿔** 버린다. 라벨로 집는다.
    year = dbro.query(
        f"SELECT YEAR(기준일) y, COUNT(DISTINCT 기준일) nd, SUM(총거래) 총거래, {_sum_sql()} "
        f"FROM {TABLE} GROUP BY YEAR(기준일) ORDER BY y").set_index("y")
    by_year = {"from": str(int(min(year.index))), "to": str(int(max(year.index))),
               "days": int(year["nd"].sum()),
               "rows": [_row(str(int(y)), year.loc[y],
                             {"tradingDays": int(year.loc[y, "nd"])})
                        for y in year.index]}

    #   주체별 누적 표 — 열이 창(1·5·20·60영업일·연초이후), 행이 11분류.
    cols: list[dict] = []
    frames: list[object] = []
    for k in CUM_WINDOWS:
        win = dates[:k]
        d = raw[raw["기준일"].isin(win)]
        cols.append({"id": f"d{k}", "label": "최근일" if k == 1 else f"{k}영업일",
                     "from": win[-1], "to": win[0], "days": len(win)})
        frames.append(d[INVESTORS + ["총거래"]].sum(min_count=1))
    ytd = dbro.query(
        f"SELECT COUNT(DISTINCT 기준일) nd, MIN(기준일) mn, SUM(총거래) 총거래, {_sum_sql()} "
        f"FROM {TABLE} WHERE YEAR(기준일) = YEAR(:mx)", {"mx": asof}).iloc[0]
    cols.append({"id": "ytd", "label": "연초이후", "from": str(ytd["mn"]), "to": asof,
                 "days": int(ytd["nd"])})
    frames.append(ytd)

    cum_rows = [{"investor": c, "values": [_num(f.get(c)) for f in frames]}
                for c in INVESTORS]
    cum_total: list[float | None] = []
    for f in frames:
        live = [v for v in (_num(f.get(c)) for c in INVESTORS) if v is not None]
        cum_total.append(round(sum(live), 1) if live else None)

    absent = [{
        "id": "증권사",
        "label": "증권사 순매수",
        "reason": f"원천이 {dead['mx']} 뒤로 이 열을 한 번도 채우지 않았어요 "
                  f"(전체 {int(meta['n']):,}행 중 값이 있는 건 {int(dead['n']):,}행 "
                  f"· 최근 1년 {int(recent['t']):,}행 중 {int(recent['n'] or 0):,}행). "
                  f"0 이 아니라 못 잰 것이라 빈 칸으로 둬요.",
    }]

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today,
        "unit": "억원",
        "source": {
            "table": TABLE_LABEL,
            "rows": int(meta["n"]), "dates": int(meta["nd"]), "codes": int(meta["nc"]),
            "min": str(meta["mn"]), "max": asof,
            "ageBusinessDays": age, "level": level,
        },
        "investors": INVESTORS,
        "absent": absent,
        "asof": asof,
        "tenor": tenor_stack(1),
        #   ⛔ `tenorWindow` 를 **안 캔다** — 2026-11-23. 20일 테너 발산 스택이었고
        #     그걸 그리던 `flow/period` 가 `/flow/recap` 으로 가는 **리다이렉트**가 되면서
        #     읽는 코드가 0 이 됐는데 밤마다 계속 캤다(`flow_offshore` 와 같은 모양 ·
        #     그쪽도 2026-11-11 에 같은 까닭으로 거뒀다). 합쳐진 화면은 `byTenor` 를 쓴다.
        #     되살리려면 이 줄 하나다: `"tenorWindow": tenor_stack(WIN_TENOR),`
        "byDate": date_stack(WIN_DATE),
        "series": investor_series(WIN_SERIES),
        "byTenor": tenor_series(WIN_SERIES),
        "byYear": by_year,
        "cum": {"cols": cols, "rows": cum_rows, "total": cum_total},
    }


def main() -> None:
    data = build()
    s = data["source"]
    print(f"  원천 {s['table']}")
    print(f"       행 {s['rows']:,} · 기준일 {s['dates']:,}일 · 표준코드 {s['codes']:,}종 "
          f"· {s['min']} → {s['max']}")
    print(f"       나이 {s['ageBusinessDays']} 영업일 ({s['level']}) · 오늘 {data['today']}")
    print(f"  테너 {len(data['tenor']['rows'])}칸 · 일별 {len(data['byDate']['rows'])}일 "
          f"· 연도 {len(data['byYear']['rows'])}년 · 누적 열 {len(data['cum']['cols'])}")
    sr = data["series"]
    #   ★ 「계열 11」만 적으면 **빈 계열이 섞여도 같은 수**다. 값이 실린 날을 같이 적는다 —
    #     `증권사` 가 0 일로 서는 것이 눈에 보여야 「0 과 못 잼」을 안 섞는다.
    print(f"  주체 추이 {sr['days']}거래일 ({sr['from']} ~ {sr['to']}) · 계열 "
          f"{len(sr['rows'])} · 값 실린 날 "
          + " · ".join(f"{r['investor']} {r['live']}" for r in sr["rows"] if r["live"] < sr["days"]))
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason']}")
    for r in data["tenor"]["rows"]:
        print(f"     {r['label']:<22} 합 {r['total']!s:>10}  원천 {r['sourceTotal']!s:>10}"
              f"  종목 {r.get('bonds')}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    #   ★쓴 뒤 되읽는다. 「썼다」와 「읽힌다」는 다르다(인코딩·권한·경로).
    back = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 분류 {len(back['investors'])} "
          f"· 테너 {len(back['tenor']['rows'])} · 일별 {len(back['byDate']['rows'])} "
          f"· 연도 {len(back['byYear']['rows'])} · 못 쓴 것 {len(back['absent'])}")


if __name__ == "__main__":
    main()
