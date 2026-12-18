"""「오늘」 › 장전 브리핑의 **야간 큰 수** → `public/data/today_snapshot.json`.

    python scripts/dump_today.py            # 찍어만 본다
    python scripts/dump_today.py --write    # public/data/today_snapshot.json 을 쓴다

왜 또 하나인가 — 「오늘」 탭은 **국고(레거시 :8200)** 와 **해외(bbg 창고)** 를 한 화면에
세운다. 레거시는 요청마다 묻고(0.06초) 해외는 원격 MariaDB 라 요청에 달면 화면이 DB 에
묶인다. `dump_macro_bbg.py` 가 같은 창고를 읽지만 그 파일은 **매크로 탭의 모양**(커브 축
11테너 · FF 경로 · 지표 패널)이고, 장전 브리핑이 필요한 것은 **계열 열두 개의 전일 대비**
하나다. 남의 탭 덤프 모양을 늘리면 그 탭이 내 사정에 따라 바뀐다 ⇒ 파일을 따로 둔다.

── ★★★ 시각 체계 — 이 파일의 전부다 ───────────────────────────────────────────
`bbg_data.timeseries.inserted_at` 은 **UTC** 다. `trade_date = d` 행은 **d 의 종가**이고
UTC d 22:20(= KST d+1 07:20)에 들어온다. 즉 **어젯밤 미국장 종가가 아침 07:20 에 있다.**

⚠ 이 사실을 두 자리가 다르게 적고 있었다(실측 2026-11-03):
  · `tools/census_bbg.py` 머리 — "inserted_at 은 UTC" ✅
  · `scripts/dump_macro_bbg.py` 머리 — "수집 시각이 22:20 KST" ❌
  KST 로 읽으면 미 종가 **전**에 수집한 값이 되어, 장전 화면이 「어젯밤은 아직 없다」고
  거짓을 말하게 된다. 그래서 **추측하지 않고 대사해서** 확정했다:

    bbg trade_date 10-30 · SPX 7,580.07 · USGG10YR 4.9289
    imx-brief 20261102/brief_final.txt(11-02 아침 작성, 10-30 미장 다룸)
      — "S&P500이 7,580로 -1.82%" · "10년 금리가 4.929%로 -5.9bp"

  두 수가 맞는다 ⇒ trade_date 는 **그 미 거래일의 종가**다. (KST 로 읽었다면 10-30 행이
  10-29 종가여야 하고, 그러면 브리프와 하루 어긋난다.)

★ 그러므로 `asof` 는 **거래일**로 적고 수집 시각은 UTC·KST 를 **둘 다** 적는다. 한쪽만
  적으면 다음 사람이 또 같은 자리에서 틀린다.

── 원천이 둘이면 수가 다르다 ────────────────────────────────────────────────────
같은 10Y 라도 브리프 글(인포맥스 단말)은 4.895% · 이 창고(bbg generic)는 4.9125% 다
(실측 2026-11-02, 1.75bp 차). **어느 쪽도 틀린 게 아니라 호가 시각·계열 정의가 다르다.**
⇒ 화면은 두 수를 **나란히** 두고 칸마다 원천을 적는다. 섞어서 하나로 만들지 않는다
(`DESIGN_onedesk` §2 의 「RV 두 줄」과 같은 자리다).

── 색(`good`) — 지어내지 않는다 ─────────────────────────────────────────────────
`lib/format.ts` 의 `Good` 규약: 금리는 `down`, 가격은 `up`, 좋/나쁨이 없는 양은 `none`.
해외 계열에 그걸 그대로 쓸 수 없어서 **칸마다 까닭(`goodWhy`)을 같이 싣는다**:
  · 미 2Y·10Y → `down`. 원화 책에 전이가 **우리 자료로 측정돼 있다**(krw-transmission-path:
    미 10Y 1bp → 원화 10Y +0.499bp). 내리면 우리에게 좋다.
  · 그 밖 해외 국채(일·독) → `none`. 전이를 안 재 봤다. 재지 않은 것에 색을 입히면 거짓이다.
  · 주가·유가·금·달러지수·달러원·BEI → `none`. 우리 포지션이 아니다.
⚠ 「가격이면 up」을 주가지수에 쓰지 않는 까닭: 그 가격이 **우리 손익이 아니다**. 캐논이
  `none` 을 둔 이유가 바로 이것이다 — 좋은지는 포지션을 알아야 말할 수 있다.
"""
from __future__ import annotations

import argparse
import datetime as dt
import sys
import time
from pathlib import Path

from dump_macro_common import ROOT, bp, diff, iso, num, pct_change, stamp, write

NAME = "today_snapshot"
TABLE = "bbg_data.timeseries"

#   읽기 전용 리더 — 이 레인 밖의 모듈이다(경로를 심고 리포를 엮지 않는다).
COLLECT = ROOT / "03_data" / "collect"

#   CBOE VIX — bbg 창고에 **없다**(247계열 전수 확인). `store_clean` 쪽에 있다.
CBOE = ROOT / "03_data" / "collect" / "store_clean" / "cboe.parquet"
CBOE_LABEL = "03_data/collect/store_clean/cboe.parquet"

#   수집 시각 — UTC 로 들어온 값에 이걸 더하면 KST 다.
KST_OFFSET_H = 9


#   ── 계열표 ──────────────────────────────────────────────────────────────────
#   (id, 라벨, ticker, 단위, 변화 단위, good, goodWhy, 한 줄 설명, 큰 수인가)
#
#   ★ **큰 수는 여섯뿐이다.** 본보기(장전 판)가 여섯 칸이고, 늘리면 「답」이 아니라 목록이
#     된다. 나머지는 상세 표에 선다 — 버리는 게 아니라 층을 내린다.
SERIES: list[tuple[str, str, str, str, str, str, str, str, bool]] = [
    ("us10y", "미 10Y", "USGG10YR Index", "%", "bp", "down",
     "원화 10Y 로의 전이를 우리 자료로 쟀어요(미 10Y 1bp → 원화 10Y 0.499bp). 내리면 우리 책에 좋아요.",
     "미 국채 10년 · 전 거래일 종가 대비 bp", True),
    ("us2y", "미 2Y", "USGG2YR Index", "%", "bp", "down",
     "같은 까닭이에요. 2년은 정책 기대를 더 많이 실어요.",
     "미 국채 2년 · 전 거래일 종가 대비 bp", True),
    ("usdkrw", "달러원", "USDKRW Curncy", "원", "원", "none",
     "환율은 좋/나쁨이 없어요 — 우리 포지션이 아니고, 오르는 게 우리에게 좋은지는 책을 알아야 말할 수 있어요.",
     "달러원 · 전 거래일 대비 원", True),
    ("dxy", "달러지수", "DXY Index", "pt", "%", "none",
     "지수는 우리 포지션이 아니에요.",
     "달러지수(DXY) · 전 거래일 대비 %", True),
    ("wti", "WTI", "CL1 Comdty", "달러", "%", "none",
     "원자재는 우리 포지션이 아니에요. 물가 기대로 가는 경로는 매크로 탭의 일이에요.",
     "WTI 최근월 · 전 거래일 대비 %", True),
    ("spx", "S&P500", "SPX Index", "pt", "%", "none",
     "주가는 우리 포지션이 아니에요. 「가격이면 up」은 우리 손익이 걸린 가격에만 써요.",
     "S&P500 · 전 거래일 대비 %", True),
    #   ── 아래부터는 상세 표 ──
    ("ndx", "나스닥종합", "CCMP Index", "pt", "%", "none",
     "주가는 우리 포지션이 아니에요.",
     "나스닥종합 · 전 거래일 대비 %", False),
    ("us30y", "미 30Y", "USGG30YR Index", "%", "bp", "down",
     "미 금리는 원화로 전이가 측정된 계열이에요.",
     "미 국채 30년 · 전 거래일 종가 대비 bp", False),
    ("bei10", "미 10Y BEI", "USGGBE10 Index", "%", "bp", "none",
     "기대인플레는 좋/나쁨이 없어요 — 오르는 게 우리에게 좋은지는 포지션에 달렸어요.",
     "미 10년 기대인플레(BEI) · 전 거래일 대비 bp", False),
    ("jp10y", "일 10Y", "GJGB10 Index", "%", "bp", "none",
     "일본 금리의 원화 전이는 우리가 재 보지 않았어요. 안 잰 것에 색을 입히지 않아요.",
     "일본 국채 10년 · 전 거래일 대비 bp", False),
    ("de10y", "독 10Y", "GDBR10 Index", "%", "bp", "none",
     "독일 금리의 원화 전이는 우리가 재 보지 않았어요.",
     "독일 국채 10년 · 전 거래일 대비 bp", False),
    ("gold", "금", "GC1 Comdty", "달러", "%", "none",
     "원자재는 우리 포지션이 아니에요.",
     "금 최근월 · 전 거래일 대비 %", False),
]

#   어제 한국 — 같은 창고에 KR 계열도 있다. 금리는 레거시(:8200)가 정본이므로 **주가만** 든다.
#   ★ 국고 금리를 여기서 또 내면 한 화면에 10Y 가 두 수로 선다. 그건 합치기가 아니라 섞기다.
KR_SERIES: list[tuple[str, str, str, str, str, str, str, str]] = [
    ("kospi", "KOSPI", "KOSPI Index", "pt", "%", "none",
     "주가는 우리 포지션이 아니에요.", "KOSPI 종가 · 전 거래일 대비 %"),
    ("kosdaq", "KOSDAQ", "KOSDAQ Index", "pt", "%", "none",
     "주가는 우리 포지션이 아니에요.", "KOSDAQ 종가 · 전 거래일 대비 %"),
]


#   ★★★ **도는 동안 찍는다 — 끝에서 찍으면 죽을 때 아무것도 안 남는다.**
#   2026-11-24 아침 08:45 에 이 단계가 **305.4초**에 죽었는데(`today` 제한 300초) 로그에
#   stdout 이 **한 줄도** 없었다. 부모(`dump_all.py`)는 `TimeoutExpired.stdout` 을 받아
#   적고 `PYTHONUNBUFFERED=1` 도 켜 두는데, 이 파일이 **끝에서만** 찍어서 찍을 줄이
#   없었던 것이다 ⇒ 「어디서 멈췄나」를 영영 못 가렸다(같은 단계가 1시간 뒤에는 4.4초).
#   ⇒ 바깥 세상에 손을 뻗는 자리마다 **들어갈 때와 나올 때**를 찍는다. 수(행수·계열수)를
#     같이 찍어야 「느렸다」와 「많았다」를 가를 수 있다.
#   ⚠ `flush=True` 가 핵이다. 죽는 쪽은 버퍼를 비울 기회를 못 받는다.
#   ⚠ 제한(300초)은 **안 건드렸다** — 고칠 것은 「왜 걸렸나를 모르는 것」이었다.
_T0 = time.monotonic()


def trace(msg: str) -> None:
    """경과 초를 앞에 달아 **즉시** 내보낸다."""
    print(f"  [{time.monotonic() - _T0:6.1f}s] {msg}", flush=True)


def tickers() -> list[str]:
    return [s[2] for s in SERIES] + [s[2] for s in KR_SERIES]


def fetch(limit_days: int = 14):
    """계열별 최근 며칠. **공통 날짜로 자르지 않는다** — 달력이 시장마다 달라서
    (미 휴장일에 달러원은 거래된다) 공통 교집합을 쓰면 한 시장의 휴일이 다른 시장의
    변화를 지운다. 계열마다 **자기 마지막 두 행**을 쓴다."""
    sys.path.insert(0, str(COLLECT))
    trace("SQL: dbro 들여오기 시작")
    from dbro import query  # noqa: PLC0415

    trace("SQL: dbro 들여옴")
    names = "', '".join(t.replace("'", "") for t in tickers())
    sql = (
        f"SELECT ticker, trade_date, value, inserted_at FROM {TABLE} "
        f"WHERE ticker IN ('{names}') AND field = 'PX_LAST' "
        f"AND trade_date >= DATE_SUB((SELECT MAX(trade_date) FROM {TABLE}), "
        f"INTERVAL {limit_days} DAY) "
        f"ORDER BY ticker, trade_date"
    )
    want = tickers()
    trace(f"SQL: {TABLE} 질의 시작 — 계열 {len(want)}개 · 최근 {limit_days}일")
    t0 = time.monotonic()
    df = query(sql)
    trace(f"SQL: 질의 끝 {time.monotonic() - t0:.1f}s — 행 {len(df)}개")
    #   ★ **계열마다 몇 행인가.** 한 덩이 행수만 찍으면 「한 계열이 비었다」를 못 본다.
    #     0 행인 계열은 화면의 빈 칸이 되므로 **이름을 찍는다**(조용히 비지 않게).
    got = df["ticker"].value_counts().to_dict() if len(df) else {}
    for tk in want:
        trace(f"SQL:   {tk:<22} 행 {got.get(tk, 0)}")
    empty = [tk for tk in want if not got.get(tk)]
    if empty:
        trace(f"SQL: ⚠ 행이 0 인 계열 {len(empty)}개 — {', '.join(empty)}")
    return df


def pair(df, ticker: str) -> tuple[dict | None, dict | None]:
    """그 계열의 마지막 두 행. 하나뿐이면 전일이 `None` 이고, 그러면 변화는
    **0 이 아니라 못 잰 것**이다."""
    rows = [r for r in df.itertuples(index=False) if str(r.ticker) == ticker]
    if not rows:
        return None, None
    last = rows[-1]
    prev = rows[-2] if len(rows) >= 2 else None
    as_dict = lambda r: {  # noqa: E731
        "date": iso(r.trade_date),
        "value": num(r.value, 6),
        "insertedUtc": str(r.inserted_at)[:19],
    }
    return as_dict(last), (as_dict(prev) if prev is not None else None)


def kst_of(utc_text: str) -> str:
    """UTC 글자(`2026-11-02 22:20:53`) → KST 글자. 이 변환이 이 파일의 핵이라 한 곳에 둔다."""
    try:
        t = dt.datetime.fromisoformat(utc_text)
    except ValueError:
        return ""
    return (t + dt.timedelta(hours=KST_OFFSET_H)).isoformat(sep=" ", timespec="seconds")


def row_of(spec: tuple, df, today: str) -> dict:
    sid, label, ticker, unit, dunit, good, why, what = spec[:8]
    #   큰 수인가 — 장전 판의 여섯 칸. KR 계열표에는 이 칸이 없어서 기본값 False 다.
    big = bool(spec[8]) if len(spec) > 8 else False
    last, prev = pair(df, ticker)
    now = last["value"] if last else None
    before = prev["value"] if prev else None
    delta = bp(now, before) if dunit == "bp" else (
        pct_change(now, before) if dunit == "%" else diff(now, before, 2)
    )
    asof = last["date"] if last else ""
    age = None
    if asof:
        age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(asof)).days
    return {
        "id": sid,
        "label": label,
        "big": big,
        "ticker": ticker,
        "source": TABLE,
        "unit": unit,
        "deltaUnit": dunit,
        "now": now,
        "prev": before,
        "prevDate": prev["date"] if prev else None,
        "delta": delta,
        #   변화율도 같이 — 금리 칸은 bp 가 답이지만 「몇 % 움직였나」를 묻는 사람이 있다.
        #   섞지 않고 **다른 이름**으로 둔다.
        "deltaPct": pct_change(now, before) if dunit != "%" else delta,
        "good": good,
        "goodWhy": why,
        "what": what,
        "asof": asof,
        "ageDays": age,
        "insertedUtc": last["insertedUtc"] if last else None,
        "insertedKst": kst_of(last["insertedUtc"]) if last else None,
    }


def vix(today: str) -> dict | None:
    """VIX — **bbg 창고에 없어서** 다른 원천에서 온다. 그래서 자기 `asof` 를 들고 간다.
    (실측 2026-11-03: 이 파일은 2026-10-30 까지다. 낡음을 숨기지 않고 날짜를 적는다.)"""
    import pandas as pd  # noqa: PLC0415

    if not CBOE.is_file():
        trace(f"parquet: {CBOE_LABEL} 가 없다 — VIX 를 건너뛴다")
        return None
    trace(f"parquet: {CBOE_LABEL} 열기 시작")
    t0 = time.monotonic()
    d = pd.read_parquet(CBOE)
    trace(f"parquet: 열기 끝 {time.monotonic() - t0:.1f}s — 행 {len(d)}개")
    d = d[d["index"] == "VIX"].sort_values("date")
    if d.empty:
        return None
    rows = [(iso(r.date), num(r.close, 4)) for r in d.itertuples(index=False)]
    rows = [r for r in rows if r[1] is not None]
    if not rows:
        return None
    (asof, now) = rows[-1]
    before = rows[-2][1] if len(rows) >= 2 else None
    return {
        "id": "vix",
        "label": "VIX",
        #   큰 수로 올리지 않는다 — 기준일이 다른 칸을 여섯 칸에 섞으면 한 날의 그림이 아니게 된다.
        "big": False,
        "ticker": "VIX",
        "source": CBOE_LABEL,
        "unit": "pt",
        "deltaUnit": "%",
        "now": now,
        "prev": before,
        "prevDate": rows[-2][0] if len(rows) >= 2 else None,
        "delta": pct_change(now, before),
        "deltaPct": pct_change(now, before),
        "good": "none",
        "goodWhy": "변동성 지수는 좋/나쁨이 없어요 — 오르는 게 우리에게 좋은지는 포지션에 달렸어요.",
        "what": "CBOE VIX · 전 거래일 대비 %",
        "asof": asof,
        "ageDays": (dt.date.fromisoformat(today) - dt.date.fromisoformat(asof)).days,
        "insertedUtc": None,
        "insertedKst": None,
    }


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true")
    a = ap.parse_args(argv)

    st = stamp()
    today = st["today"]
    trace("단계 시작")
    df = fetch()
    trace("계열 줄 짓기 시작")

    overnight = [row_of(s, df, today) for s in SERIES]
    v = vix(today)
    if v:
        overnight.append(v)
    kr = [row_of(s, df, today) for s in KR_SERIES]
    trace(f"계열 줄 짓기 끝 — 해외 {len(overnight)} · 한국 {len(kr)}")

    #   블록의 기준일 = 해외 계열이 **공통으로 닿은 가장 늦은 거래일**. 못 세면 빈 글자다.
    dates = [r["asof"] for r in overnight if r["asof"]]
    asof = max(dates) if dates else ""
    collected = next((r["insertedUtc"] for r in overnight if r["insertedUtc"]), None)

    absent: list[dict] = []
    missing = [r["label"] for r in overnight + kr if r["now"] is None]
    if missing:
        absent.append({
            "id": "series-missing",
            "label": " · ".join(missing),
            "reason": "창고에 이 계열의 최근 값이 없어요. 0 이 아니라 못 읽은 것이라 칸을 비워 둬요.",
        })
    behind = sorted({r["asof"] for r in overnight if r["asof"] and r["asof"] < asof})
    if behind:
        absent.append({
            "id": "series-behind",
            "label": "기준일이 다른 계열",
            "reason": (
                f"블록 기준일은 {asof} 인데 {' · '.join(behind)} 까지만 있는 계열이 있어요. "
                "칸마다 자기 기준일을 적어서, 같은 날인 척하지 않게 했어요."
            ),
        })
    absent.append({
        "id": "intraday",
        "label": "장중 야간 호가",
        "reason": (
            "이 창고는 하루 한 번(UTC 22:20 = KST 다음날 07:20) 들어오는 종가예요. "
            "지금 이 순간의 야간 호가는 여기 없어요 — 장중 재료는 K-Bond 호가(호가 탭)뿐이에요."
        ),
    })

    data = {
        **st,
        "store": {
            "table": TABLE,
            "asof": asof,
            "collectedUtc": collected,
            "collectedKst": kst_of(collected) if collected else "",
            "note": (
                "trade_date = 그 거래일의 종가예요. inserted_at 은 UTC 라서 "
                "trade_date 당일 22:20 UTC = 한국 다음날 07:20 에 들어와요 — "
                "그래서 어젯밤 미국 종가가 아침에 이미 있어요. "
                "imx-brief 글과 대사해서 확정한 사실이고 추측이 아니에요."
            ),
        },
        "sources": [
            {
                "id": "bbg_timeseries",
                "file": f"{TABLE} (MariaDB · dbro 읽기 전용)",
                "rows": int(len(df)),
                "min": iso(df["trade_date"].min()) if len(df) else "",
                "max": asof,
                "cadence": "daily",
                "ageDays": (
                    (dt.date.fromisoformat(today) - dt.date.fromisoformat(asof)).days
                    if asof else None
                ),
                "level": "current",
                "note": f"계열 {len(SERIES) + len(KR_SERIES)}개만 집어요(창고에는 247계열이 있어요).",
            },
            {
                "id": "cboe",
                "file": CBOE_LABEL,
                "rows": None,
                "min": "",
                "max": v["asof"] if v else "",
                "cadence": "daily",
                "ageDays": v["ageDays"] if v else None,
                "level": "behind" if (v and (v["ageDays"] or 0) > 2) else "current",
                "note": "VIX 는 bbg 창고 247계열에 없어서 이 파일에서 와요. 기준일이 달라요.",
            },
        ],
        "absent": absent,
        "overnight": {"asof": asof, "rows": overnight},
        "kr": {"rows": kr},
    }

    if a.write:
        write(NAME, data)
    else:
        for r in overnight + kr:
            print(f"  {r['label']:>10} {str(r['now']):>12} {r['unit']:<4} "
                  f"Δ {str(r['delta']):>8} {r['deltaUnit']:<3} {r['asof']}")
        print(f"\n기준일 {asof} · 수집 UTC {collected} = KST {kst_of(collected) if collected else ''}")
        print(f"못 쓴 것 {len(absent)} · (쓰려면 --write)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
