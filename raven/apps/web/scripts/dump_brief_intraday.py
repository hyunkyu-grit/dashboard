"""브리핑 전시물 전용 계열 → `public/data/brief_intraday.json`.

국채선물 3년·10년 **장중 경로** + 달러원·KOSPI **일별 20영업일**.

    python scripts/dump_brief_intraday.py            # 찍어만 본다
    python scripts/dump_brief_intraday.py --write    # public/data/brief_intraday.json 을 쓴다

`scripts/dump_flow_intraday.py` 와 같은 모양이다 — `--write` 없으면 안 쓰고, 쓴 뒤 되읽고,
옮기지 못한 것은 `absent` 에 까닭을 적는다. 집계는 전부 여기서 하고 화면은 서식만 입힌다.

이 덤프가 답하는 한 질문: **「오늘 장중에 선물이 언제 어디로 움직였나」** — 장마감 판의
첫 그림이다.

── ★★★ 왜 이 덤프가 필요한가 (2026-11-04) ──────────────────────────────────────

[OWNER 2026-11-04 명세] 「KTB futures 3Y and 10Y intraday bp from 09:00 ·
**No new data sources**」. 덤프 19개에는 하루 안 여러 시각을 든 **가격** 계열이 없었다
(`flow_intraday.json` 은 **수급**이고 가격이 아니다). 그래서 「장중 자료가 없다」고 적을
참이었는데 — **창고에 장중 표가 38개 있었다.** CLAUDE.md 첫 규칙(「없다를 적기 전에 창고를
다 본다」)이 또 걸렸다.

⇒ 이 표들은 **새 외부 원천이 아니다.** 이미 창고에 있고, `flow_intraday` 덤프가 이미 같은
  스키마(`infomax*`)를 읽는다. 없던 것은 **덤프**뿐이다.

── ★★★ 두 표의 열 형이 **다르다** (실측 2026-11-04) ──────────────────────────────

같은 이름인데 다른 물건이다. 한 가지로 읽으면 한쪽이 **조용히** 망가진다:

    `intraday_ktb_m_price` (3년)    `일자`=date      `일자시간`=time      `시간`=time(전부 00:00)
    `intraday_lktb_m_price`(10년)   `일자`=datetime  `일자시간`=datetime  `시간`=double(하루 분수)

    10년의 `시간` 0.65625 × 24 = 15.75 = **15:45** 다 — 엑셀식 날짜 분수다.
    3년의 `시간` 은 전부 00:00:00 이라 **쓸 수 없다.**

⇒ 그래서 `시간` 을 **안 쓴다**. `DATE(일자)` · `TIME(일자시간)` 은 date/datetime·time/datetime
  둘 다를 받으므로 **식 하나**로 두 표를 읽는다. 열 형을 믿지 말고 함수로 좁힌다.
⚠ 3년 표의 `일자시간` 은 **time** 이라 `ORDER BY 일자시간` 이 **날짜를 안 본다** — 하루 안에서
  고를 때만 쓴다. 날짜를 가로지르는 정렬은 `DATE(일자)` 로 한다.

── 격자 (실측 2026-11-04 · 최근 5거래일 모두 같다) ─────────────────────────────

    틱 **420개/일** · **1분 격자** · **08:46 ~ 15:45** · 빈 분 없음
    거래량 0 인 분이 많다 = 「값이 안 바뀐 분」이고 결측이 아니다 — 가격은 계단으로 선다.

명세는 「**from 09:00**」이라 **09:00 을 기준점**으로 잡고 08:46~08:59(장전 호가)는 뺀다.
빼는 것을 `absent` 에 적는다 — 몰래 자르지 않는다.

── ★★★ 가격을 bp 로 옮기는 기울기는 **지어내지 않고 «잰다»** ────────────────────

명세는 bp 를 요구하는데 표는 **가격**이고, 가격→내재금리 식은 **레거시에만** 있다
(`dump_curve_hist.py:446`: 「DB 에 내재금리 열이 없다 … 우리는 흡수한 코드의 숫자를 바꾸지
않는다」). 레거시엔 **장중판이 없다**(일별 계열뿐).

⇒ 식을 다시 짓지 않는 길: 레거시의 **일별 내재금리**(`FUT-KTB{3,10}-IY`)와 이 표의
  **일별 종가**로 기울기를 **회귀로 재고**, 그 기울기로 장중 가격 변화를 bp 로 옮긴다.

실측 2026-11-04 (최근 60거래일):
    3년   기울기 **−35.238 bp/가격점** · R² **0.99992** · 최악 잔차 **0.13bp** ⇒ 1bp = 0.0284점
    10년  기울기 **−12.082 bp/가격점** · R² **0.99969** · 최악 잔차 **0.28bp** ⇒ 1bp = 0.0828점

    ★ 이 수가 시장이 쓰는 틱값(3년 0.028 · 10년 0.08)과 맞는다 — **바깥 대조가 된다.**

★ 기울기는 **매번 다시 잰다.** 월물이 갈리고 금리가 움직이면 듀레이션이 바뀐다. 박아 두면
  다음 달에 조용히 틀린다.
★ 원점을 지나는 회귀다. 상수항을 두면 「가격이 안 움직여도 금리가 변한다」가 된다.
⚠ 월물 갈리는 날은 가격이 튄다(표는 최근월물 `M`, 월물 코드 열이 **없다**). 잔차로 집어
  **세어서** 뺀다 — `slope.dropped` 에 적는다. 몰래 빼지 않는다.
⚠ **적합이 나쁘면 bp 로 안 옮긴다.** `R² ≤ 0.98` 또는 최악 잔차 ≥ 2bp 면 `slope=null` 로
  두고 화면이 **가격점**으로 그린다. 「0 과 아직 못 잼을 섞지 않는다」의 짝이다.
⚠ 레거시가 죽어 있으면 역시 `slope=null` — 지어내지 않는다. 다른 것은 그대로 선다.
"""

from __future__ import annotations
import os

import datetime as dt
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent          # apps/web/scripts
WEB = HERE.parent                               # apps/web
ROOT = HERE.parents[4]                          # …/Project
OUT = WEB / "public" / "data" / "brief_intraday.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

#   명세가 말하는 기준점·마감. 국채선물 정규장은 09:00~15:45 다.
ANCHOR = "09:00"
SESSION_CLOSE = "15:45"

#   레거시의 내재금리 계열 — 가격→bp 기울기를 재는 데만 쓴다.
LEGACY = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/universe/series/"

TENORS = [
    ("3Y", "국채선물 3년", "intraday_ktb_m_price", "FUT-KTB3-IY"),
    ("10Y", "국채선물 10년", "intraday_lktb_m_price", "FUT-KTB10-IY"),
]

#   ── 일별 계열 — 장마감 판 셋째 그림 ────────────────────────────────────────────
#   [OWNER 2026-11-04] 원천이 죽은 그림 둘을 「**살아 있는 일별로 갈아탄다**」로 정했다.
#   장중 달러원(`krw_intra` 2026-04-03 멈춤)·KOSPI 장중(창고에 아예 없음) 대신
#   **일별 20영업일**로 그린다.
#
#   ⚠ 왜 여기서 다시 뽑나 — `fx_bbg.json` 에 달러원 250점이 이미 있다. 그런데 그 덤프의
#     기준일은 **11-02** 이고 창고의 KOSPI 는 **11-03** 까지다. 두 파일에서 끌어오면
#     한 그림 안에서 **기준일이 갈린다**(CLAUDE.md 「덤프는 같은 날이 아니다」 ·
#     「커브는 한 줄에 한 원천」). ⇒ 둘을 **같은 질의**로 뽑아 한 날짜축에 세운다.
#   `mode` — 창 안 변화를 **무엇으로** 내나. 명세: 「Yields and spreads in **bp** change from
#   window start (left axis). Prices and FX in **%** change (right axis).」
#   ⚠ 금리를 % 로 내면 「4.00% → 3.96%」가 **−1.0%** 로 찍힌다 — 트레이더가 읽는 수는 −4bp 다.
#     단위를 계열마다 적지 않으면 한 그림에서 둘이 섞이고, 섞이면 축이 거짓말을 한다.
DAILY = [
    ("usdkrw", "달러원", "USDKRW Curncy", "원", 2, "pct"),
    ("kospi", "KOSPI", "KOSPI Index", "pt", 2, "pct"),
    ("kosdaq", "KOSDAQ", "KOSDAQ Index", "pt", 2, "pct"),
    #   장전 판의 그림이 읽는 것 — 미국장이다.
    ("ust-2y", "UST 2Y", "USGG2YR Index", "%", 3, "bp"),
    ("ust-10y", "UST 10Y", "USGG10YR Index", "%", 3, "bp"),
    ("ust-30y", "UST 30Y", "USGG30YR Index", "%", 3, "bp"),
    ("nasdaq", "나스닥", "CCMP Index", "pt", 2, "pct"),
    ("spx", "S&P500", "SPX Index", "pt", 2, "pct"),
    ("brent", "브렌트", "CO1 Comdty", "달러", 2, "pct"),
]
#   ★★★ **점수판의 시장 세 줄도 이 블록을 읽는다.** 그래야 표와 그림이 같은 수를 보인다.
#
#   실측 2026-11-04 — 같은 계열이 두 파일에서 **다른 날**에 멈춰 있었다:
#       `today_snapshot.json`  KOSPI 11-02 = 5859.08  (ageDays 1)
#       `fx_bbg.json`          달러원   11-02 = 1346.10
#       창고                   KOSPI 11-03 = 5648.79 · 달러원 11-03 = 1345.10
#   같은 날(11-02)로 맞대면 창고와 스냅샷이 **정확히 0.00 차**다 — 원천이 갈린 게 아니라
#   **날짜가 갈렸다.** 그런데 표가 11-02 를 보이고 그림이 11-03 까지 그리면 명세의 대사
#   게이트가 터지고, 트레이더는 KOSPI 가 오른 날인지 내린 날인지 못 읽는다(−3.59% 차).
#   ⇒ 표와 그림이 **이 한 블록**을 읽는다. 「같은 수를 두 자리에서 내지 않는다」.
#   몇 영업일을 싣나. 명세가 「20-session」이라 20 이고, 시작점 하나가 더 필요해 21점을 싣는다.
DAILY_SESSIONS = 21

#   기울기를 재는 창과 믿을 문턱. 창이 짧으면 월물 갈림이 안 섞이지만 표본이 준다.
FIT_DAYS = 60
FIT_DROP_BP = 3.0       # 잔차가 이보다 크면 월물 갈림으로 보고 뺀다
FIT_MIN_R2 = 0.98
FIT_MAX_RESID = 2.0


def hhmm(v: object) -> str:
    """`TIME()` 이 돌려주는 것을 `HH:MM` 로. pandas 는 이것을 timedelta 로 싣는다.

    ⚠ `str()` 이 `'0 days 08:46:00'` 을 준다 — 앞의 `'0 days '` 를 안 떼면 시각 비교가
      전부 거짓이 된다(실측으로 `'09:00:00' in ts` 가 False 였다).
    """
    s = str(v)
    if "days" in s:
        s = s.split("days", 1)[1].strip()
    parts = s.split(":")
    if len(parts) < 2:
        return s
    return f"{int(parts[0]):02d}:{int(parts[1]):02d}"


def num(v: object, nd: int) -> float | None:
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if f != f:  # NaN
        return None
    return round(f, nd)


def legacy_yield(sid: str) -> tuple[dict[str, float], str | None]:
    """레거시의 **일별 내재금리**(%). 못 닿으면 까닭을 돌려준다 — 지어내지 않는다."""
    try:
        with urllib.request.urlopen(LEGACY + sid, timeout=180) as r:  # noqa: S310
            body = json.loads(r.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        return {}, f"레거시 {LEGACY}{sid} 에 못 닿음 ({exc})"
    out: dict[str, float] = {}
    for p in body.get("points", []):
        v = p.get("v")
        if v is not None:
            out[str(p["t"])[:10]] = float(v)
    if not out:
        return {}, f"레거시 {sid} 가 빈 계열을 줬다"
    return out, None


def daily_close(dbro, table: str) -> dict[str, float]:
    """날짜 → 그 날 **마지막 틱**의 가격.

    ⚠ 3년 표의 `일자시간` 은 time 이라 날짜를 안 본다 ⇒ 하루 안에서만 `TIME()` 으로 고르고,
      날짜는 `DATE(일자)` 로 묶는다.
    """
    df = dbro.query(
        "SELECT DATE(`일자`) d, MAX(TIME(`일자시간`)) t "
        f"FROM `infomax`.`{table}` "
        f"WHERE DATE(`일자`) >= DATE_SUB(CURDATE(), INTERVAL 400 DAY) "
        "GROUP BY DATE(`일자`) ORDER BY d"  # noqa: S608
    )
    want = {str(r.d)[:10]: r.t for r in df.itertuples(index=False)}
    if not want:
        return {}
    px = dbro.query(
        "SELECT DATE(`일자`) d, TIME(`일자시간`) t, `현재가` p "
        f"FROM `infomax`.`{table}` "
        f"WHERE DATE(`일자`) >= DATE_SUB(CURDATE(), INTERVAL 400 DAY) "
        "ORDER BY DATE(`일자`), TIME(`일자시간`)"  # noqa: S608
    )
    out: dict[str, float] = {}
    for r in px.itertuples(index=False):
        if r.p is None:
            continue
        out[str(r.d)[:10]] = float(r.p)   # 날짜별 마지막 할당 = 그 날 마지막 틱
    return out


def fit_slope(pairs: list[tuple[str, float, float]]) -> tuple[float, float, float]:
    """원점을 지나는 기울기 · R² · 최악 잔차."""
    sxx = sum(dp * dp for _, dp, _ in pairs)
    sxy = sum(dp * dy for _, dp, dy in pairs)
    if sxx == 0 or not pairs:
        return 0.0, 0.0, 0.0
    k = sxy / sxx
    ybar = sum(dy for _, _, dy in pairs) / len(pairs)
    sst = sum((dy - ybar) ** 2 for _, _, dy in pairs)
    sse = sum((dy - k * dp) ** 2 for _, dp, dy in pairs)
    r2 = 1 - sse / sst if sst else 0.0
    worst = max(abs(dy - k * dp) for _, dp, dy in pairs)
    return k, r2, worst


def slope_block(dbro, table: str, sid: str) -> tuple[dict | None, str | None]:
    """가격→bp 기울기를 **재서** 돌려준다. 못 재면 `(None, 까닭)`."""
    yl, why = legacy_yield(sid)
    if why:
        return None, why
    px = daily_close(dbro, table)
    common = sorted(set(yl) & set(px))
    if len(common) < 30:
        return None, f"겹치는 날이 {len(common)}일뿐이라 기울기를 못 잰다(30일 필요)"

    window = common[-(FIT_DAYS + 1):]
    pairs = [
        (b, px[b] - px[a], (yl[b] - yl[a]) * 100.0)
        for a, b in zip(window, window[1:])
        if not (px[b] == px[a] and yl[b] == yl[a])
    ]
    if len(pairs) < 20:
        return None, f"변화쌍이 {len(pairs)}개뿐이라 기울기를 못 잰다"

    k, r2, worst = fit_slope(pairs)
    #   월물 갈림 — 잔차로 집어 **세어서** 뺀다
    dropped = [d for d, dp, dy in pairs if abs(dy - k * dp) > FIT_DROP_BP]
    if dropped:
        kept = [x for x in pairs if abs(x[2] - k * x[1]) <= FIT_DROP_BP]
        if len(kept) < 20:
            return None, f"월물 갈림을 뺀 뒤 쌍이 {len(kept)}개뿐이다"
        k, r2, worst = fit_slope(kept)
        pairs = kept

    if r2 <= FIT_MIN_R2 or worst >= FIT_MAX_RESID:
        return None, (
            f"적합이 나쁘다 — R² {r2:.5f}(문턱 {FIT_MIN_R2}) · "
            f"최악 잔차 {worst:.2f}bp(문턱 {FIT_MAX_RESID}). bp 로 옮기지 않는다"
        )
    return {
        "bpPerPoint": round(k, 4),
        "pointsPerBp": round(abs(1 / k), 5) if k else None,
        "r2": round(r2, 6),
        "worstResidBp": round(worst, 3),
        "pairs": len(pairs),
        "dropped": dropped,
        "window": f"{window[0]}~{window[-1]}",
        "legacy": sid,
        "note": (
            "레거시 일별 내재금리 ↔ 창고 일별 종가 회귀(원점 통과). 매 수행 때 다시 잰다 — "
            "월물이 갈리고 금리가 움직이면 듀레이션이 바뀐다."
        ),
    }, None


def path_block(dbro, table: str) -> tuple[dict | None, str | None, list[str]]:
    """최신 거래일의 09:00~15:45 가격 경로."""
    notes: list[str] = []
    df = dbro.query(
        "SELECT TIME(`일자시간`) t, `현재가` p, `체결거래량` v "
        f"FROM `infomax`.`{table}` WHERE DATE(`일자`) = "
        f"(SELECT MAX(DATE(`일자`)) FROM `infomax`.`{table}`) "
        "ORDER BY TIME(`일자시간`)"  # noqa: S608
    )
    if not len(df):
        return None, "최신일에 틱이 없다", notes
    asof = dbro.query(
        f"SELECT MAX(DATE(`일자`)) d FROM `infomax`.`{table}`"  # noqa: S608
    ).iloc[0, 0]
    rows = [
        (hhmm(r.t), num(r.p, 3), num(r.v, 0))
        for r in df.itertuples(index=False)
        if r.p is not None
    ]
    before = len(rows)
    rows = [r for r in rows if r[0] >= ANCHOR]
    if before != len(rows):
        notes.append(
            f"장전 호가 {before - len(rows)}분을 뺐다(표는 08:46 부터 싣는다). "
            f"명세가 「from {ANCHOR}」라 {ANCHOR} 를 기준점으로 잡는다."
        )
    if not rows:
        return None, f"{ANCHOR} 뒤 틱이 없다", notes
    return {"asof": str(asof)[:10], "rows": rows}, None, notes


#   변화의 단위 — 모드가 정한다. 화면이 짐작하지 않게 덤프가 글자로 싣는다.
CHANGE_UNIT = {"pct": "%", "bp": "bp"}


def win(v: float, base: float, mode: str) -> float | None:
    """창 시작(또는 전일) 대비 변화. 금리는 **bp**, 가격·환율은 **%**."""
    if mode == "bp":
        return round((v - base) * 100, 2)
    if base == 0:
        return None
    return round((v / base - 1) * 100, 3)


def daily_block(dbro) -> tuple[dict | None, str | None]:
    """달러원·KOSPI **일별 20영업일**을 한 날짜축에 세운다.

    시작점 대비 **%** 로 낸다 — 명세의 「Prices and FX in % change」.
    ⚠ 두 계열을 **같은 질의**로 뽑는다. 따로 뽑으면 기준일이 갈린다.
    ⚠ 한쪽만 있는 날은 **그 계열만 `null`** 이다. 0 으로 메우거나 날짜를 버리지 않는다 —
      날짜를 버리면 다른 계열의 멀쩡한 점이 사라진다.
    """
    names = ", ".join(f"'{t}'" for _, _, t, _u, _d, _m in DAILY)
    try:
        df = dbro.query(
            "SELECT trade_date, ticker, value FROM bbg_data.timeseries "
            f"WHERE field = 'PX_LAST' AND ticker IN ({names}) "  # noqa: S608
            "AND trade_date >= DATE_SUB(CURDATE(), INTERVAL 120 DAY) "
            "ORDER BY trade_date"
        )
    except Exception as exc:  # noqa: BLE001
        return None, f"창고 질의 실패 ({str(exc)[:90]})"

    by: dict[str, dict[str, float]] = {t: {} for _, _, t, _u, _d, _m in DAILY}
    for r in df.itertuples(index=False):
        v = num(r.value, 4)
        if v is None:
            continue
        by.setdefault(str(r.ticker), {})[str(r.trade_date)[:10]] = v

    #   날짜축 = **아무 계열에든** 값이 있는 날. 뒤에서 20영업일 + 시작점.
    days = sorted({d for s in by.values() for d in s})[-DAILY_SESSIONS:]
    if len(days) < 2:
        return None, f"날짜가 {len(days)}개뿐이라 그림을 못 그린다"

    series: list[dict] = []
    for sid, label, ticker, unit, digits, mode in DAILY:
        pts = by.get(ticker, {})
        have = [d for d in days if d in pts]
        base = pts[have[0]] if have else None
        if base is None or base == 0:
            series.append({"id": sid, "label": label, "ticker": ticker, "unit": unit,
                           "digits": digits, "mode": mode, "changeUnit": CHANGE_UNIT[mode],
                           "base": None, "values": [None] * len(days),
                           "last": None, "asof": None, "prev": None, "prevAt": None,
                           "chg1d": None, "why": "창 안에 값이 없다"})
            continue
        last_at = have[-1]
        prev_at = have[-2] if len(have) > 1 else None
        last = pts[last_at]
        prev = pts[prev_at] if prev_at else None
        series.append({
            "id": sid,
            "label": label,
            "ticker": ticker,
            "unit": unit,
            "digits": digits,
            "mode": mode,
            "changeUnit": CHANGE_UNIT[mode],
            "base": base,
            #   시작점 대비 — 금리는 **bp**, 가격·환율은 **%**(명세).
            "values": [(win(pts[d], base, mode) if d in pts else None) for d in days],
            #   점수판이 읽는 것 — 수준과 전일 대비. 그림과 **같은 수**다.
            "last": last,
            "asof": last_at,
            "prev": prev,
            "prevAt": prev_at,
            #   전일 대비도 같은 눈금이다 — 금리는 bp, 가격은 %.
            "chg1d": (win(last, prev, mode) if prev else None),
            "why": None,
        })

    return {
        "dates": days,
        "sessions": len(days),
        #   한 그림에 두 눈금이 선다 — 계열마다 `changeUnit` 을 본다. 블록 단위는 안 적는다.
        "basis": "시작점 대비",
        "series": series,
    }, None


def main() -> None:
    import dbro  # type: ignore

    now = dt.datetime.now().astimezone()
    tenors: list[dict] = []
    absent: list[dict] = []
    sources: list[dict] = []

    for tid, label, table, sid in TENORS:
        path, why, notes = path_block(dbro, table)
        if path is None:
            absent.append({"id": f"path-{tid}", "label": f"{label} 장중 경로",
                           "reason": why or "모름"})
            continue

        slope, swhy = slope_block(dbro, table, sid)
        if swhy:
            absent.append({"id": f"slope-{tid}", "label": f"{label} bp 환산",
                           "reason": swhy + " ⇒ 화면은 **가격점**으로 그린다"})

        base = path["rows"][0][1]
        pts = [
            {
                "t": t,
                "px": p,
                "dPx": round(p - base, 3),
                "bp": round((p - base) * slope["bpPerPoint"], 2) if slope else None,
            }
            for t, p, _v in path["rows"]
        ]
        last = pts[-1]
        tenors.append({
            "id": tid,
            "label": label,
            "table": f"infomax.{table}",
            "asof": path["asof"],
            "anchor": ANCHOR,
            "anchorPx": base,
            "sessionClose": SESSION_CLOSE,
            "lastT": last["t"],
            "lastPx": last["px"],
            "lastBp": last["bp"],
            "unit": "bp" if slope else "가격점",
            "slope": slope,
            "points": pts,
            "notes": notes,
        })
        sources.append({
            "id": f"intraday-{tid}",
            "file": f"infomax.{table}",
            "rows": len(path["rows"]),
            "range": f"{path['asof']} {pts[0]['t']}~{last['t']}",
            "note": (
                "읽기 전용 질의(03_data/collect/dbro.py). 1분 격자. `시간` 열은 두 표가 "
                "형이 달라(time/double) 안 쓰고 `TIME(일자시간)` 으로 좁힌다."
            ),
        })

    daily, dwhy = daily_block(dbro)
    if dwhy:
        absent.append({"id": "daily", "label": "달러원·KOSPI 일별",
                       "reason": dwhy + " ⇒ 셋째 그림이 빈다"})
    if daily:
        sources.append({
            "id": "daily",
            "file": "bbg_data.timeseries",
            "rows": len(daily["dates"]) * len(daily["series"]),
            "range": f"{daily['dates'][0]}~{daily['dates'][-1]}",
            "note": (
                "읽기 전용 질의. 달러원·KOSPI 를 **같은 질의**로 뽑아 한 날짜축에 세운다 — "
                "따로 뽑으면 기준일이 갈린다(fx_bbg 11-02 ↔ 창고 11-03)."
            ),
        })

    asofs = sorted({t["asof"] for t in tenors})
    data = {
        "generated": now.isoformat(timespec="seconds"),
        "today": now.date().isoformat(),
        "asof": asofs[-1] if asofs else None,
        "asofAll": asofs,
        "anchor": ANCHOR,
        "sessionClose": SESSION_CLOSE,
        "tenors": tenors,
        "daily": daily,
        "sources": sources,
        "absent": absent,
    }
    if len(asofs) > 1:
        data["absent"].append({
            "id": "asof-split",
            "label": "기준일이 다른 계열",
            "reason": (
                f"선물 두 계열의 기준일이 다르다({' · '.join(asofs)}). 칸마다 제 기준일을 "
                "적어서 같은 날인 척하지 않게 한다."
            ),
        })

    print(f"[brief_intraday] {now:%Y-%m-%d %H:%M} · 기준일 {data['asof']}")
    for t in tenors:
        s = t["slope"]
        fit = (f"기울기 {s['bpPerPoint']:+.3f}bp/점 · R² {s['r2']:.5f} · "
               f"최악 {s['worstResidBp']:.2f}bp · 쌍 {s['pairs']}"
               f"{' · 뺀 날 ' + str(len(s['dropped'])) if s['dropped'] else ''}")
        print(f"  {t['label']:<12} {t['asof']} {t['anchor']}~{t['lastT']} · 틱 {len(t['points'])}")
        print(f"     기준 {t['anchorPx']} → 끝 {t['lastPx']} · "
              f"{t['lastBp']:+.1f}{t['unit']}" if t["lastBp"] is not None
              else f"     기준 {t['anchorPx']} → 끝 {t['lastPx']} (bp 못 옮김)")
        print(f"     {fit}" if s else "     기울기: 못 잼")
        for n in t["notes"]:
            print(f"     · {n}")
    if daily:
        print(f"  일별 {daily['sessions']}영업일 "
              f"({daily['dates'][0]}~{daily['dates'][-1]}) · {daily['basis']}")
        for sr in daily["series"]:
            last = next((v for v in reversed(sr["values"]) if v is not None), None)
            have = sum(1 for v in sr["values"] if v is not None)
            cu = sr["changeUnit"]
            print(f"     {sr['label']:<8} 수준 {sr['last']} {sr['unit']} · 전일 "
                  f"{('%+.2f%s' % (sr['chg1d'], cu)) if sr['chg1d'] is not None else '-'} · 창 "
                  f"{('%+.2f%s' % (last, cu)) if last is not None else '-'}"
                  f" · 점 {have}/{len(sr['values'])} · 기준일 {sr['asof']}")
    for a in absent:
        print(f"  ⛔ {a['id']}: {a['reason'][:90]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 계열 {len(back['tenors'])} · "
          f"기준일 {back['asof']} · 틱 "
          f"{' / '.join(str(len(t['points'])) for t in back['tenors'])} · "
          f"못 쓴 것 {len(back['absent'])}")


if __name__ == "__main__":
    main()
