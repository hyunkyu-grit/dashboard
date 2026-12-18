# -*- coding: utf-8 -*-
"""FICC › FX 탭의 **단기·자금 줄** → `public/data/fx_funding.json`. 2026-11-23.

    python scripts/dump_fx_funding.py            # 찍어만 본다
    python scripts/dump_fx_funding.py --write    # public/data/fx_funding.json 을 쓴다

── 왜 새 덤프인가 ──────────────────────────────────────────────────────────────
줄 열둘이 **원천 넷**에서 온다(시가평가 SQL · bbg SQL · 인포맥스 스왑 SQL · krw-crs 파케).
`fx_bbg.json` 은 bbg 창고 하나를 보는 덤프이고, 거기 끼우면 그 덤프의 원천 목록과
기준일 줄이 뜻을 잃는다. **원천이 다르면 덤프가 다르다**가 이 리포의 모양이다.

── 캐논 ────────────────────────────────────────────────────────────────────────
★★★ **기준일이 다른 두 다리를 빼지 않는다**(CLAUDE.md). `MSB−UST` 는 두 계열이 **같은 날**
  있는 날만 셈하고, 그 교집합의 마지막 날이 그 줄의 `asof` 다. 한쪽을 끌어와 메우지 않는다.
★★★ **변화는 전부 bp 다.** 이 줄들은 **금리**이고 0 을 지나는 스프레드가 둘 있다
  (`MSB−UST`·`Basis`). 거기에 백분율 변화를 쓰면 **부호가 뒤집힌다** — CLAUDE.md
  「비율 대신 «차» 기반을 기본으로」가 정확히 이 자리다. 그래서 `fx_bbg` 의 `chg*`(%)와
  달리 여기는 `d1`·`d1w`·`d1m`·`d1y` 가 **bp 차**이고 월간 변화도 **bp 차**다.
★ **창과 범위 창을 갈라 둔다** — `fx_bbg.py` 와 같은 수(290 · 250)를 쓴다. 두 탭의 같은
  열(「1Y Range」)이 다른 길이로 재지면 사람이 못 가린다.
★ 낡음은 **`src/ui/finance/stale.ts` 와 같은 자**로 잰다(영업일 · 문턱 2). 덤프가 수를
  넘기고 화면은 읽기만 한다 — 두 자를 두면 한 패널은 「최신」이고 옆은 「낡음」이 된다.

── 원천 (실측 2026-11-23) ──────────────────────────────────────────────────────
| 줄 | 원천 | 끝 |
|---|---|---|
| MSB 3M · 1Y | `DB_FI(by ky).시가평가(daily)` 통안증권/통안증권/이표채 열 `3M`·`1Y` | 2026-11-20 |
| UST 3M · 1Y | `bbg_data.timeseries` `USGG3M Index`·`USGG12M Index` (`PX_LAST`) | 2026-11-20 |
| KOFR OIS 3M · 1Y | `infomax_API.swap_hist` `ISKRQ3R03M_KMB`·`ISKRQ3R01Y_KMB` (`rate`) | 2026-11-20 |
| CRS 1Y · 3Y · Basis 1Y · 3Y | `03_data/krw-crs/out/crs_irs_basis.parquet` | **2026-09-01** |

★★★ **정정 2026-11-25 — 위 문장이 틀렸다.** 여기엔 「`swap_hist` 에서 일별 이력이 있는
  jcode 는 **열넷뿐**이고 전부 KOFR OIS 다」라고 적혀 있었다. 다시 쟀다:

      500일 넘는 jcode  **118개**   (>2,000일 48 · 500~2,000일 70)
      50~500일          86개
      한 점(1일)         2,605개     ← 앞 판이 본 것은 이 2,605 와 KOFR 23 뿐이다

  · IRS 커브 **19테너**가 중개사 다섯에서 매일 온다 — `KM@KRWIRSA5Q03C*`(한국자금,
    1,858일, 2019-05-13~) · `CK@`(체크서울 2,311일) · `PB@`(Prebon 2,311일) ·
    `SM@`(서울외환) · `TD@`(Tradition). 테너는 06M·09M·01Y·18M·02Y~12Y·15Y·20Y·25Y·30Y.
  · 장기 이력은 `01SKU01Y`~`01SKU10Y`(서울외국환) — **2002-05-02 부터 5,642~5,654일**.
  · KOFR OIS 는 `ISKRQ3R*` **23코드**(열넷이 아니다), 중개사 접미 넷(_KMB/_PREB/_SMB/_TRAD).

  ⇒ 틀렸던 것은 **「열넷」과 「전부 KOFR」** 둘이다. 「CRS 쪽은 한 점짜리」는 **맞다** —
    `PB@KRWCRSA5S06L*`·`CK@KRWCRSA5S06L*`·`TD@KRWCRSA5S06L*`·`CSKRQ3R*_SMB` 는
    2026-11-02 스냅샷 한 줄이라 그걸로 세운 줄은 날마다 같은 수를 찍는다. 그 경고는 산다.
  ⚠ `00SKU*`/`01SKU*` 의 이름은 「IRS/CRS USD/KRW」인데 **값은 IRS 쪽**이다(2026-11-24
    에 `01SKU03Y` 3.61 대 `mkt_irs_close.irs_3y` 3.5925). 이름만 보고 CRS 로 쓰지 마라.
  ⚠ [D4] 커브를 세울 때는 **중개사 한 곳만** 쓴다(레지스트리 `irs-curve-km`). 섞으면
    같은 테너가 두 수를 갖는다. 이 덤프의 KOFR 줄도 `_KMB` 하나로 고정돼 있다.
    못은 `tools/check_irs_broker.py` 가 박는다.

⚠ **CRS·Basis 는 수집기가 없다 — 설계다** [OWNER 2026-11-20] 「stays manual · No collector」.
  고치는 길은 `docs/RUNBOOK_crs.md` 세 걸음이고, 그때까지 이 덤프는 **낡았다는 사실을 수로**
  넘긴다. 값을 숨기는 것은 화면이 한다(`stale.ts` · 오너 규칙 3-6).
"""
from __future__ import annotations

import datetime as dt
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from dump_macro_common import (  # noqa: E402
    PERIOD_DAYS, ROOT, iso, num, range_pos, stamp, write,
)

NAME = "fx_funding"
WINDOW = 290          # `dump_fx_bbg.WINDOW` 와 **같은 수**여야 한다(달 끝 13개)
RANGE_WINDOW = 250    # 「1Y Range」 — 이름이 1년이므로 250 에 묶는다
MONTHS = 12

COLLECT = ROOT / "03_data" / "collect"
CRS_PARQUET = ROOT / "03_data" / "krw-crs" / "out" / "crs_irs_basis.parquet"

SIGA = "`DB_FI(by ky)`.`시가평가(daily)`"
SIGA_WHERE = "대분류='통안증권' AND 중분류='통안증권' AND 소분류='이표채'"
#   국고채 — **같은 표의 다른 분류**다(새 원천이 아니다). 실측 2026-11-30:
#   `SELECT DISTINCT 대분류, 중분류, 소분류 … WHERE 대분류 LIKE '%국고%'` 가
#   **한 줄**을 준다 — 국채 / 국고채 / 양곡,외평,재정. 짐작하지 않고 세었다.
KTB_WHERE = "대분류='국채' AND 중분류='국고채' AND 소분류='양곡,외평,재정'"
BBG = "bbg_data.timeseries"
SWAP = "infomax_API.swap_hist"

#   낡음 — `stale.ts` 의 `STALE_PERIODS`. 같은 수를 두 곳에 적는 것이지만 한쪽은 TS 이고
#   한쪽은 파이썬이라 가져올 길이 없다 ⇒ **어긋나면 이 덤프의 게이트가 센다**(아래 `gate`).
STALE_PERIODS = 2


def q(sql: str, params: dict | None = None):
    """읽기 전용 질의. ⚠ `dbro.query` 는 **DataFrame** 을 돌려준다(리스트가 아니다)."""
    if str(COLLECT) not in sys.path:
        sys.path.insert(0, str(COLLECT))
    from dbro import query

    return query(sql, params)


# ── 줄 사전 ─────────────────────────────────────────────────────────────────────

#   (id, 이름, 묶음, 단위, 소수, 좋/나쁨)
#   ★ **좋/나쁨 축** [OWNER 2026-11-23]: 「단기 금리는 내리면 초록」 ⇒ 금리 여섯은 `down`.
#     「스프레드·차·자금은 색 없음」 ⇒ `MSB−UST`·`CRS`·`Basis` 는 `none`.
#     색을 안 입히는 것은 **숨기는 것이 아니다** — 그 수에 좋/나쁨이 없다는 뜻이다.
SPEC: list[tuple[str, str, str, str, int, str]] = [
    ("msb-3m",      "MSB 3M",     "short",   "%",  3, "down"),
    ("msb-1y",      "MSB 1Y",     "short",   "%",  3, "down"),
    ("ust-3m",      "UST 3M",     "short",   "%",  3, "down"),
    ("ust-1y",      "UST 1Y",     "short",   "%",  3, "down"),
    ("kofr-3m",     "KOFR OIS 3M", "short",  "%",  3, "down"),
    ("kofr-1y",     "KOFR OIS 1Y", "short",  "%",  3, "down"),
    ("msb-ust-3m",  "MSB-UST 3M", "short",   "bp", 1, "none"),
    ("msb-ust-1y",  "MSB-UST 1Y", "short",   "bp", 1, "none"),
    #   ★ [OWNER 2026-11-25 #10] 가 물은 줄 — 두 다리와 그 차. 다리는 **금리**라
    #     `down`(내리면 초록)이고 차는 **스프레드라 색이 없다**(`msb-ust-*` 와 같다).
    ("ktb-3y",      "KTB 3Y",     "short",   "%",  3, "down"),
    ("ust-3y",      "UST 3Y",     "short",   "%",  3, "down"),
    ("ktb-ust-3y",  "KTB-UST 3Y", "short",   "bp", 1, "none"),
    ("crs-1y",      "CRS 1Y",     "funding", "%",  3, "none"),
    ("crs-3y",      "CRS 3Y",     "funding", "%",  3, "none"),
    ("basis-1y",    "Basis 1Y",   "funding", "bp", 1, "none"),
    ("basis-3y",    "Basis 3Y",   "funding", "bp", 1, "none"),
]
SPEC_BY_ID = {s[0]: s for s in SPEC}

GROUPS = [
    {"id": "short", "label": "Short-end",
     "note": "MSB 시가평가 · UST bbg · KOFR OIS 인포맥스"},
    {"id": "funding", "label": "Funding",
     "note": "krw-crs 수동 투입 — docs/RUNBOOK_crs.md"},
]


# ── 셈 ──────────────────────────────────────────────────────────────────────────

def business_days(a: str, b: str) -> int:
    """`a` 다음 날부터 `b` 까지의 **영업일**(토·일 제외). `stale.ts::businessDaysBetween`
    과 **같은 셈**이다 — 공휴일은 안 본다(문턱이 2라 하루 차를 안 가른다)."""
    if not a or not b:
        return 0
    d0, d1 = dt.date.fromisoformat(a), dt.date.fromisoformat(b)
    if d1 <= d0:
        return 0
    n, cur = 0, d0 + dt.timedelta(days=1)
    while cur <= d1:
        if cur.weekday() < 5:
            n += 1
        cur += dt.timedelta(days=1)
    return n


def to_bp(a: float | None, b: float | None, unit: str) -> float | None:
    """`a − b` 를 **bp 로**. 수준이 `%` 면 x100, 이미 `bp` 면 그대로.

    ⚠ 둘 중 하나가 없으면 **전체가 없다** — 0 으로 메우면 「안 움직였다」가 된다."""
    x, y = num(a, 10), num(b, 10)
    if x is None or y is None:
        return None
    return round((x - y) * (100.0 if unit == "%" else 1.0), 1)


def shared_calendar(serieses: list[list[dict]]) -> list[str]:
    """줄들이 **다 값을 가진 날**만. 닻은 여기서 고른다.

    ★★★ **2026-11-24 에 터진 자리다.** 닻을 `live[-251]` 처럼 **행 번호**로 잡으면
      줄마다 거래 달력이 달라 같은 「1Y」가 다른 날을 가리킨다. 실측: 251행 전이
      통안(한국 달력) **2025-11-13** · 미 국채(미국 달력) **2025-12-05** ·
      KOFR **2025-12-08**. 1D·1W·1M 은 최근 날짜가 우연히 겹쳐 맞았고 **1Y 만** 틀렸다
      ⇒ `MSB-UST 3M` 의 1Y 가 +50.9 인데 다리의 차는 +32.5 였다(18.4bp 어긋남).
    ⇒ 스프레드와 **두 다리**가 같은 날을 봐야 `스프레드 변화 = 다리 변화의 차` 가 산다.
      CLAUDE.md 의 「기준일 다른 패널끼리 빼지 않는다」를 한 줄 **안**으로 옮긴 것이다.
    """
    sets = [{p["t"] for p in ts if p["v"] is not None} for ts in serieses if ts]
    if not sets:
        return []
    return sorted(set.intersection(*sets))


def month_anchors(ts: list[dict], cal: list[str] | None = None) -> list[dict]:
    """달마다 **그 달의 마지막 관측**. `dump_fx_bbg.month_anchors` 와 같은 자다."""
    days = ts if cal is None else [p for p in ts if p["t"] in set(cal)]
    by: dict[str, dict] = {}
    for p in days:
        if p["v"] is None:
            continue
        by[p["t"][:7]] = p
    return [{"m": m, **by[m]} for m in sorted(by)]


def monthly_bp(ts: list[dict], unit: str, cal: list[str] | None = None) -> list[dict]:
    """달 끝끼리의 **bp 차** 마지막 열둘. 백분율이 아니다(머리 ★★★)."""
    anchors = month_anchors(ts, cal)
    if len(anchors) < 2:
        return []
    last = anchors[-1]["m"]
    out = [{"m": cur["m"], "bp": to_bp(cur["v"], prev["v"], unit), "at": cur["t"],
            "partial": cur["m"] == last}
           for prev, cur in zip(anchors, anchors[1:])]
    return out[-MONTHS:]


def row_of(rid: str, ts: list[dict], source: str, today: str,
           note: str | None = None, legs: list[dict] | None = None,
           cal: list[str] | None = None) -> dict:
    """계열 하나 → 화면 한 줄. **변화는 전부 bp**이고 범위는 250 창이다."""
    _id, label, group, unit, digits, good = SPEC_BY_ID[rid]
    base = {"id": rid, "label": label, "group": group, "unit": unit,
            "digits": digits, "good": good, "source": source}
    if note:
        base["note"] = note
    if legs:
        base["legs"] = legs
    live = [p for p in ts if p["v"] is not None]
    if not live:
        #   **「없다」를 그대로 적는다** — 대체물을 넣지 않는다.
        return {**base, "level": None, "d1": None, "d1w": None, "d1m": None, "d1y": None,
                "range1y": None, "pct": None, "rangeWindow": RANGE_WINDOW, "asof": None, "prevAt": None,
                "anchors": None,
                "obs": 0, "from": "", "stale": False, "staleBusinessDays": 0,
                "staleText": "", "monthly": [], "series": []}
    #   ★★★ **닻은 «날짜»다**(`shared_calendar` 머리말). `cal` 을 안 받는 줄
    #     (낡은 CRS·Basis)은 제 달력의 행 번호로 — 그 둘은 어느 항등식에도 안 든다.
    at = {p["t"]: p["v"] for p in live}
    anchor = [d for d in cal if d in at] if cal else [p["t"] for p in live]

    def back(n: int):
        return at.get(anchor[-n]) if len(anchor) >= n else None

    now = back(1)
    asof = anchor[-1]
    sb = business_days(asof, today)
    _rg = range_pos([p["v"] for p in live[-RANGE_WINDOW:]], now, 1)
    return {
        **base,
        "level": now,
        "d1": to_bp(now, back(2), unit),
        #   1주 = **5영업일 전**(`fx_bbg` 와 같은 셈) · 1달 = 21영업일 · 1년 = 250영업일
        "d1w": to_bp(now, back(6), unit),
        "d1m": to_bp(now, back(22), unit),
        "d1y": to_bp(now, back(251), unit),
        #   ★★★ **`pct` 는 한 칸에 한 번만** [OWNER 2026-11-24] — `range1y` 는 **수준
        #     셋**(min·max·avg)만 담고 **분위는 곁열 `pct`** 다.
        #     까닭: 같은 이름이 덤프마다 꼴이 다르면 한 화면이 둘을 섞어 읽는 날 조용히
        #     빈다. `macro_bbg`·`macro_core` 가 이 꼴이고(그쪽 `r1y` 를 보라) 이 파일만
        #     `pct` 를 안에 품고 있었다 — 2026-11-24 에 맞췄다.
        #   ⚠ 되돌리지 마라: 「범위 띠의 양 끝 글자」는 수준에서 나오고 「막대 길이」는
        #     분위에서 나온다. 둘은 다른 질문이고 한 칸에 겹쳐 두면 다음 사람이 못 가른다.
        "range1y": (None if _rg is None
                    else {"min": _rg["min"], "max": _rg["max"], "avg": _rg["avg"]}),
        "pct": None if _rg is None else _rg["pct"],
        "rangeWindow": RANGE_WINDOW,
        "asof": asof,
        "prevAt": anchor[-2] if len(anchor) >= 2 else None,
        #   ★ 닻 날짜를 싣는다 — 「무엇과 견준 수인가」. 한 덤프 안에서 **모든 살아 있는
        #     줄에 같아야** 스프레드가 다리의 차와 맞는다(게이트가 센다).
        "anchors": {"d1": anchor[-2] if len(anchor) >= 2 else None,
                    "d1w": anchor[-6] if len(anchor) >= 6 else None,
                    "d1m": anchor[-22] if len(anchor) >= 22 else None,
                    "d1y": anchor[-251] if len(anchor) >= 251 else None},
        "obs": len(live),
        "from": live[0]["t"],
        #   ★ 낡음을 **수로** 넘긴다. 값을 지우는 것은 화면의 일이다(오너 규칙 3-6).
        "stale": sb > STALE_PERIODS,
        "staleBusinessDays": sb,
        "staleText": f"기준일 {asof}" if sb > STALE_PERIODS else "",
        "monthly": monthly_bp(live, unit, cal=cal),
        "series": live[-WINDOW:],
    }


def spread_row(rid: str, a: list[dict], b: list[dict], a_unit: str, b_unit: str,
               a_src: str, b_src: str, today: str,
               cal: list[str] | None = None) -> dict:
    """`a − b` 를 bp 로. **날짜 교집합에서만** 셈한다(캐논).

    ⚠ 두 다리의 `asof` 가 다를 수 있다. 교집합의 마지막 날이 이 줄의 `asof` 이고 다리의
      끝 날짜도 같이 적는다 — 화면이 「무엇으로 냈나」를 말할 수 있어야 한다."""
    am = {p["t"]: p["v"] for p in a if p["v"] is not None}
    bm = {p["t"]: p["v"] for p in b if p["v"] is not None}
    both = sorted(set(am) & set(bm))

    def cell(d: str) -> float | None:
        #   ⚠ **마지막에 한 번만 반올림한다.** 두 쪽을 따로 반올림해서 빼면
        #     `-90.40000000000003` 같은 부동소수 꼬리가 수준 칸에 그대로 뜬다(실측).
        x, y = num(am[d], 12), num(bm[d], 12)
        if x is None or y is None:
            return None
        return round(x * (100.0 if a_unit == "%" else 1.0)
                     - y * (100.0 if b_unit == "%" else 1.0), 1)

    #   ★★★ 스프레드도 **공유 달력** 위에 선다 — 다리와 같은 날이어야 항등식이 산다.
    ts = [{"t": d, "v": cell(d)} for d in (cal if cal else both) if d in am and d in bm]
    r = row_of(rid, ts, cal=cal,
               source=f"{a_src} - {b_src} (날짜 교집합)", today=today,
               note=("두 계열이 **같은 날** 있는 날만 셈해요. 한쪽만 있는 날은 버려요 — "
                     "메우면 「어제 미국 금리와 오늘 통안」을 빼게 돼요."),
               legs=[{"src": a_src, "asof": max(am) if am else None, "obs": len(am)},
                     {"src": b_src, "asof": max(bm) if bm else None, "obs": len(bm)}])
    r["overlapDays"] = len(both)
    return r


# ── 읽기 ────────────────────────────────────────────────────────────────────────

def read_msb() -> dict[str, list[dict]]:
    df = q(f"SELECT 기준일, `3M`, `1Y` FROM {SIGA} WHERE {SIGA_WHERE} ORDER BY 기준일")  # noqa: S608
    if df.empty:
        raise RuntimeError(f"{SIGA} 에서 통안증권 줄이 한 행도 안 왔다 — 분류 이름을 확인하라")
    days = [iso(x) for x in df["기준일"]]
    out = {}
    for col, rid in (("3M", "msb-3m"), ("1Y", "msb-1y")):
        #   ⚠ `0.000` 은 값이 아니라 **빈 칸**이다(`dump_credit_curve` 머리말 · MSB 는
        #     장기 테너가 전부 0 이다). 3M·1Y 에도 섞여 있을 수 있으므로 같이 거른다.
        out[rid] = [{"t": d, "v": num(v, 4)} for d, v in zip(days, df[col])
                    if num(v, 4) not in (None, 0.0)]
    return out


def read_ktb() -> dict[str, list[dict]]:
    """국고 3Y — `read_msb` 와 **같은 표·같은 모양**이고 분류만 다르다.

    ⚠ `0.000` 은 값이 아니라 **빈 칸**이다(`read_msb` 의 그 덫 · MSB 는 장기 테너가
      전부 0 이다). 국고 3Y 에도 섞일 수 있으므로 같이 거른다.
    """
    df = q(f"SELECT 기준일, `3Y` FROM {SIGA} WHERE {KTB_WHERE} ORDER BY 기준일")  # noqa: S608
    if df.empty:
        raise RuntimeError(f"{SIGA} 에서 국고채 줄이 한 행도 안 왔다 — 분류 이름을 확인하라")
    days = [iso(x) for x in df["기준일"]]
    return {"ktb-3y": [{"t": d, "v": num(v, 4)} for d, v in zip(days, df["3Y"])
                       if num(v, 4) not in (None, 0.0)]}


def read_ust() -> dict[str, list[dict]]:
    #   ★ 3Y 를 **같은 질의에** 더한다 — 질의를 늘리면 두 번 왕복한다. 실측
    #     2026-11-30: `USGG%` 티커가 14개이고 `USGG3YR Index` 가 그 안에 있다.
    names = {"t0": "USGG3M Index", "t1": "USGG12M Index", "t2": "USGG3YR Index"}
    df = q(f"SELECT trade_date, ticker, value FROM {BBG} "  # noqa: S608
           f"WHERE field='PX_LAST' AND ticker IN (:t0, :t1, :t2) "
           f"ORDER BY ticker, trade_date",
           names)
    out = {}
    for tk, rid in (("USGG3M Index", "ust-3m"), ("USGG12M Index", "ust-1y"),
                    ("USGG3YR Index", "ust-3y")):
        g = df[(df["ticker"] == tk) & df["value"].notna()]
        if g.empty:
            raise RuntimeError(f"{BBG} 에서 {tk} 가 한 행도 안 왔다")
        out[rid] = [{"t": iso(t), "v": num(v, 4)} for t, v in zip(g["trade_date"], g["value"])]
    return out


def read_kofr() -> dict[str, list[dict]]:
    """⚠ `trade_date` 가 **`20261120` 꼴 정수**다 — 날짜형이 아니다(실측)."""
    names = {"j0": "ISKRQ3R03M_KMB", "j1": "ISKRQ3R01Y_KMB"}
    df = q(f"SELECT jcode, trade_date, rate FROM {SWAP} "  # noqa: S608
           f"WHERE jcode IN (:j0, :j1) ORDER BY jcode, trade_date", names)
    out = {}
    for jc, rid in (("ISKRQ3R03M_KMB", "kofr-3m"), ("ISKRQ3R01Y_KMB", "kofr-1y")):
        g = df[(df["jcode"] == jc) & df["rate"].notna()]
        if g.empty:
            raise RuntimeError(f"{SWAP} 에서 {jc} 가 한 행도 안 왔다")
        ds = [str(int(x)) for x in g["trade_date"]]
        out[rid] = [{"t": f"{d[:4]}-{d[4:6]}-{d[6:8]}", "v": num(v, 4)}
                    for d, v in zip(ds, g["rate"])]
    return out


def read_crs() -> tuple[dict[str, list[dict]], dict]:
    """krw-crs 파케 — CRS 수준(%)과 베이시스(bp). **없으면 비운다**(지어내지 않는다)."""
    meta = {"file": str(CRS_PARQUET.relative_to(ROOT)), "exists": CRS_PARQUET.exists(),
            "rows": 0, "min": "", "max": ""}
    if not CRS_PARQUET.exists():
        return {k: [] for k in ("crs-1y", "crs-3y", "basis-1y", "basis-3y")}, meta
    import pandas as pd

    d = pd.read_parquet(CRS_PARQUET)
    d["_d"] = [iso(x) for x in d["date"]]
    meta.update(rows=len(d), min=min(d["_d"]), max=max(d["_d"]))
    out: dict[str, list[dict]] = {}
    for tenor, crs_id, basis_id in (("1년", "crs-1y", "basis-1y"),
                                    ("3년", "crs-3y", "basis-3y")):
        g = d[d["tenor"] == tenor].sort_values("_d")
        out[crs_id] = [{"t": t, "v": num(v, 4)} for t, v in zip(g["_d"], g["crs_pct"])
                       if num(v, 4) is not None]
        out[basis_id] = [{"t": t, "v": num(v, 2)} for t, v in zip(g["_d"], g["basis_bp"])
                         if num(v, 2) is not None]
    return out, meta


# ── 짓기 ────────────────────────────────────────────────────────────────────────

ABSENT = [
    {"id": "ndf-1m", "label": "USD/KRW NDF 1M",
     "unlock": "인포맥스 단말(또는 블룸버그 NDF 호가)의 새 수집기",
     "reason": ("어느 창고에도 없어요. `bbg_data.timeseries` 의 환율 29계열은 현물과 "
                "달러지수뿐이고, SQL 14스키마의 열 이름에 `ndf`·`선물환`·`swap_point` 가 "
                "**0건**입니다(실측 2026-11-23). 이걸 세우려면 단말 export 나 호가 수집기를 "
                "하나 더 들여야 하고 그건 오너 결정이에요.")},
    {"id": "swap-rate", "label": "FX 스왑레이트 3M · 1Y",
     "unlock": "선물환율 또는 스왑포인트 계열 — 인포맥스 RatesPlus 또는 ECOS 외환 통계",
     "reason": ("NDF 와 같은 자리예요. 스왑레이트는 (선물환−현물)/현물 x (360/일수) 라서 "
                "**선물환이나 스왑포인트가 있어야** 나오는데 둘 다 없습니다. "
                "`infomax_API.swap_hist` 에는 IRS·KOFR OIS 만 있고 **선물환·스왑포인트 "
                "계열이 0건**이에요(swap_code 3,874코드 전수, 실측 2026-11-25).")},
    {"id": "arb-incentive", "label": "차익거래 유인 3M · 1Y",
     "unlock": "위 스왑레이트 하나. MSB 와 USD 금리는 **이미 이 덤프에 있다**",
     "reason": ("유인 = MSB − (USD 금리 + 스왑레이트) 인데 **세 다리 중 하나가 없어요**. "
                "MSB 3M·1Y 와 UST 3M·1Y 는 이 덤프의 줄로 서 있으니, 스왑레이트가 들어오는 "
                "날 이 파일에 줄 둘을 더하면 됩니다. 두 다리만으로 반쪽 유인을 세우지 "
                "않아요 — 그 수는 유인이 아니고, 이름이 같으면 읽는 사람이 못 가려요.")},
    {"id": "korea-cds-5y", "label": "한국 CDS 5Y",
     "unlock": "블룸버그 `KOREA CDS USD SR 5Y` 티커를 `bbg_data` 수집 목록에 더하기",
     "reason": ("`bbg_data.timeseries` 의 `CDS-5Y` 범주는 **미국 기업 여섯**"
                "(Amazon·CoreWeave·Alphabet·Meta·Microsoft·Oracle)이고 2026-06-10 부터예요 "
                "— AI 인프라 레인의 자리이고 국가 CDS 가 아닙니다. 14스키마 어느 열에도 "
                "`cds`·`sovereign` 이 없어요(실측).")},
    {"id": "usdkrw-ohlc", "label": "달러원 현물 시 · 고 · 저",
     "unlock": "현물 OHLC 원천. 창고의 `field` 는 `PX_LAST` 하나뿐이라 티커를 더해도 안 나온다",
     "reason": ("셋을 다 봤어요: ① `bbg_data` 는 `PX_LAST`·`OAS_SPREAD_BID`·`YLD_YTM_MID` "
                "세 field 뿐이고 OHLC 가 없어요 ② `krx_fut.parquet` 의 미국달러 선물에는 "
                "OHLC 가 있지만 이력이 30거래일이고 **선물이라 현물이 아니에요** "
                "③ `infomax.krw_intra` 는 1분봉에 시·고·저가 있지만 **2026-04-03 에 "
                "멎었어요**. 선물 값을 현물 칸에 넣지 않아요 — 눈이 현물로 읽어요.")},
]


def build() -> dict:
    st = stamp()
    today = st["today"]

    ts: dict[str, list[dict]] = {}
    ts.update(read_msb())
    ts.update(read_ktb())
    ts.update(read_ust())
    ts.update(read_kofr())
    crs_ts, crs_meta = read_crs()
    ts.update(crs_ts)

    src = {
        "msb": f"{SIGA} 통안증권/이표채",
        "ust-3m": f"bbg {BBG} USGG3M Index",
        "ust-1y": f"bbg {BBG} USGG12M Index",
        "ktb": f"{SIGA} 국채/국고채/양곡,외평,재정",
        "ust-3y": f"bbg {BBG} USGG3YR Index",
        "kofr": f"{SWAP} ISKRQ3R*_KMB",
        "crs": crs_meta["file"],
    }

    #   ★★★ **살아 있는 여섯이 한 달력을 쓴다** — 스프레드와 두 다리가 같은 날을
    #     봐야 항등식이 산다(`shared_calendar` 머리말). 낡은 넷(CRS·Basis)은 뺀다:
    #     2026-09-07 에 멎어 있어 넣으면 달력이 거기서 끊기고, 그 넷은 어느 항등식에도
    #     안 든다(화면도 값을 안 그린다).
    #   ★★★ **새 다리 둘도 공유 달력에 든다** — 스프레드와 두 다리가 **같은 날**을
    #     봐야 항등식이 산다(`shared_calendar` 머리말). 안 넣으면 1D·1W·1M·1Y 의
    #     닻이 줄마다 달라지고, 그러면 ⑤ 검사가 참인 차를 틀렸다고 센다.
    LIVE = ["msb-3m", "msb-1y", "ust-3m", "ust-1y", "kofr-3m", "kofr-1y",
            "ktb-3y", "ust-3y"]
    cal = shared_calendar([ts[k] for k in LIVE])
    print(f"[공유 달력] 살아 있는 {len(LIVE)}줄의 공통 {len(cal)}일 · {cal[0]} ~ {cal[-1]}"
          f" · 1Y 닻 {cal[-251] if len(cal) >= 251 else '(모자람)'}")

    rows = [
        row_of("msb-3m", ts["msb-3m"], src["msb"], today, cal=cal),
        row_of("msb-1y", ts["msb-1y"], src["msb"], today, cal=cal),
        row_of("ust-3m", ts["ust-3m"], src["ust-3m"], today, cal=cal),
        row_of("ust-1y", ts["ust-1y"], src["ust-1y"], today, cal=cal),
        row_of("kofr-3m", ts["kofr-3m"], src["kofr"], today, cal=cal),
        row_of("kofr-1y", ts["kofr-1y"], src["kofr"], today, cal=cal),
        spread_row("msb-ust-3m", ts["msb-3m"], ts["ust-3m"], "%", "%",
                   "MSB 3M", "UST 3M", today, cal=cal),
        spread_row("msb-ust-1y", ts["msb-1y"], ts["ust-1y"], "%", "%",
                   "MSB 1Y", "UST 1Y", today, cal=cal),
        row_of("ktb-3y", ts["ktb-3y"], src["ktb"], today, cal=cal),
        row_of("ust-3y", ts["ust-3y"], src["ust-3y"], today, cal=cal),
        #   ⚠ `spread_row` 가 **날짜 교집합에서만** 셈하고 그 마지막 날을 이 줄의
        #     `asof` 로 박는다 — 두 다리의 `asof` 가 다를 수 있다(국고는 시가평가,
        #     UST 는 bbg 스냅샷이라 서울 시각으로 하루 어긋나는 날이 있다).
        spread_row("ktb-ust-3y", ts["ktb-3y"], ts["ust-3y"], "%", "%",
                   "KTB 3Y", "UST 3Y", today, cal=cal),
        row_of("crs-1y", ts["crs-1y"], src["crs"], today,
               note="수집기가 없어요 — docs/RUNBOOK_crs.md 의 세 걸음이 고치는 길이에요."),
        row_of("crs-3y", ts["crs-3y"], src["crs"], today,
               note="수집기가 없어요 — docs/RUNBOOK_crs.md 의 세 걸음이 고치는 길이에요."),
        row_of("basis-1y", ts["basis-1y"], src["crs"], today,
               note="CRS 1Y − IRS 1Y. 수집기가 없어요 — docs/RUNBOOK_crs.md."),
        row_of("basis-3y", ts["basis-3y"], src["crs"], today,
               note="CRS 3Y − IRS 3Y. 수집기가 없어요 — docs/RUNBOOK_crs.md."),
    ]

    sources = [
        {"id": "siga_daily", "file": SIGA.replace("`", ""), "rows": len(ts["msb-1y"]),
         "min": ts["msb-1y"][0]["t"] if ts["msb-1y"] else "",
         "max": ts["msb-1y"][-1]["t"] if ts["msb-1y"] else "",
         "cadence": "daily", "note": "`credit_curve.json` 의 MSB 와 **같은 표·같은 열**이에요."},
        {"id": "bbg_timeseries", "file": f"{BBG} (MariaDB · dbro 읽기 전용)",
         "rows": len(ts["ust-3m"]) + len(ts["ust-1y"]),
         "min": ts["ust-3m"][0]["t"], "max": ts["ust-3m"][-1]["t"],
         "cadence": "daily", "note": "미 국채 3M·1Y 둘만 집어요(금리-미국 범주의 열 중)."},
        {"id": "swap_hist", "file": f"{SWAP} (ISKRQ3R*_KMB)",
         "rows": len(ts["kofr-3m"]) + len(ts["kofr-1y"]),
         "min": ts["kofr-3m"][0]["t"], "max": ts["kofr-3m"][-1]["t"],
         "cadence": "daily",
         "note": ("이 표에는 **500일 넘는 jcode 가 118개** 있어요(실측 2026-11-25) — "
                  "IRS 19테너 × 중개사 다섯과 KOFR OIS 23코드. 이 줄은 그중 "
                  "`ISKRQ3R*_KMB` 둘만 집어요(중개사 하나로 고정). CRS 쪽 코드는 "
                  "2026-11-02 한 줄짜리 스냅샷이라 여기서 못 써요.")},
        {"id": "crs_irs_basis", "file": crs_meta["file"], "rows": crs_meta["rows"],
         "min": crs_meta["min"], "max": crs_meta["max"], "cadence": "daily",
         "note": ("store_clean 밖 · **수집기가 없어요**(설계 · [OWNER 2026-11-20] "
                  "「stays manual · No collector」). 고치는 길은 docs/RUNBOOK_crs.md.")},
    ]
    for s in sources:
        age = business_days(s["max"], today) if s["max"] else None
        s["staleBusinessDays"] = age
        s["level"] = ("current" if age is not None and age <= STALE_PERIODS
                      else "stale" if age is not None else "unknown")

    data = {
        **st,
        "window": WINDOW,
        "months": MONTHS,
        "changeUnit": "bp",
        #   ★ 잰 자의 상수들은 **`guards` 안**에 둔다.
        #   ⚠ 까닭이 둘이다: ① 한 묶음이라 「무엇으로 쟀나」가 한 자리에 모인다
        #     ② `tools/check_dump_consumers.py` 의 `READERS` 에 **`apps/web-astryx` 가
        #        없어서**(실측 2026-11-24) 새 앱만 읽는 **상위** 열쇠는 늘 고아로 세어진다.
        #        `guards` 는 그 자의 공통 머리라 안 세어진다. 그 자를 고치는 쪽이 옳지만
        #        이 레인의 허락 밖이다 — 보고서에 적었다.
        "guards": {"rangeWindow": RANGE_WINDOW, "stalePeriods": STALE_PERIODS},
        "groups": GROUPS,
        "rows": rows,
        "sources": sources,
        "absent": ABSENT,
    }
    gate(data)
    return data


def gate(data: dict) -> None:
    """못 지키면 **아무것도 안 쓰고 죽는다**. 「초록은 아무것도 증명하지 않는다」의 반쪽이다.

    ① 줄이 사전과 **같은 수·같은 순서**다 — 하나가 조용히 사라지면 화면이 짧아질 뿐이다.
    ② 교집합 줄의 `asof` 가 **두 다리 중 빠른 쪽보다 늦지 않다** — 늦으면 섞은 것이다.
    ③ 낡지 **않은** 줄은 월간 열둘이 찬다 — 창이 달 끝 13개를 못 덮으면 늘린 뜻이 없다.
    ④ `%` 줄의 수준이 말이 되는 울 안에 있다(0~20) — 단위를 틀리면 100배로 뜬다.
    """
    rows = data["rows"]
    got = [r["id"] for r in rows]
    want = [s[0] for s in SPEC]
    if got != want:
        raise RuntimeError(f"줄이 사전과 다르다:\n  받은 것 {got}\n  적힌 것 {want}")

    for r in rows:
        if "legs" not in r or not r["legs"] or r["asof"] is None:
            continue
        legs = [x["asof"] for x in r["legs"] if x.get("asof")]
        if legs and r["asof"] > min(legs):
            raise RuntimeError(
                f"{r['id']}: 교집합 기준일 {r['asof']} 가 다리의 빠른 끝 {min(legs)} 보다 "
                "늦다 — 다른 날의 두 다리를 뺐다는 뜻이다")

    short = [r["id"] for r in rows
             if not r["stale"] and r["obs"] >= WINDOW and len(r["monthly"]) < MONTHS]
    if short:
        raise RuntimeError(f"월간이 {MONTHS} 칸이 안 되는 줄: {short}")

    #   ★★★ ⑤ **스프레드 = 다리의 차** — 모든 지평에서. 이 레인이 2026-11-24 에
    #     1Y 에서 18.4bp 어긋난 채로 내보낸 자리이고, 그때 1D·1W·1M 은 맞아서 눈에
    #     안 띄었다. 자를 **지평마다** 돌린다(한 칸만 보면 또 놓친다).
    by = {r["id"]: r for r in rows}
    #   ★★★ **새 줄을 여기 등록해야 지켜진다.** 등록을 잊으면 그 줄만 이 자의 눈
    #     밖에 서고, 2026-11-24 의 18.4bp 가 그 모양으로 나갔다.
    for sid, a_id, b_id in (("msb-ust-3m", "msb-3m", "ust-3m"),
                            ("msb-ust-1y", "msb-1y", "ust-1y"),
                            ("ktb-ust-3y", "ktb-3y", "ust-3y")):
        sp, a, b = by.get(sid), by.get(a_id), by.get(b_id)
        if not (sp and a and b):
            continue
        for h in ("d1", "d1w", "d1m", "d1y"):
            #   ⚠ `.get` 이다 — 그 칸이 아예 없는 자료(시험의 뼈대)에서 `KeyError` 로
            #     죽으면 **다른 심은 결함을 못 세게** 된다. 없는 것은 「못 잰다」다.
            if sp.get(h) is None or a.get(h) is None or b.get(h) is None:
                continue
            if abs(sp[h] - (a[h] - b[h])) > 0.15:
                raise RuntimeError(
                    f"{sid}.{h} = {sp[h]} 인데 다리의 차는 {round(a[h] - b[h], 1)} 다 "
                    f"({a_id} {a[h]} - {b_id} {b[h]}) — 닻이 어긋났다. "
                    f"닻: 스프레드 {(sp.get('anchors') or {}).get(h)} · "
                    f"{a_id} {(a.get('anchors') or {}).get(h)} · "
                    f"{b_id} {(b.get('anchors') or {}).get(h)}")
        #   월간도 같은 자로 — 달마다.
        sm = {m["m"]: m.get("bp") for m in sp.get("monthly") or []}
        am = {m["m"]: m.get("bp") for m in a.get("monthly") or []}
        bm = {m["m"]: m.get("bp") for m in b.get("monthly") or []}
        for k in sm:
            if sm[k] is None or am.get(k) is None or bm.get(k) is None:
                continue
            if abs(sm[k] - (am[k] - bm[k])) > 0.15:
                raise RuntimeError(
                    f"{sid}.monthly[{k}] = {sm[k]} 인데 다리의 차는 "
                    f"{round(am[k] - bm[k], 1)} 다 — 달 닻이 어긋났다")

    #   ⑥ 살아 있는 줄은 **닻이 모두 같다**.
    live_rows = [r for r in rows if not r["stale"] and r.get("anchors")]
    for h in ("d1", "d1w", "d1m", "d1y"):
        seen = {r["anchors"][h] for r in live_rows if r["anchors"][h]}
        if len(seen) > 1:
            raise RuntimeError(f"{h} 닻이 줄마다 다르다: {sorted(seen)}")

    wild = [(r["id"], r["level"]) for r in rows
            if r["unit"] == "%" and r["level"] is not None and not 0.0 < r["level"] < 20.0]
    if wild:
        raise RuntimeError(f"`%` 줄의 수준이 0~20 밖이다 — 단위가 틀렸다: {wild}")

    n_stale = sum(1 for r in rows if r["stale"])
    an = next((r["anchors"] for r in rows if not r["stale"] and r.get("anchors")), {})
    print(f"[닻] 1D {an.get('d1')} · 1W {an.get('d1w')} · 1M {an.get('d1m')} "
          f"· 1Y {an.get('d1y')} — 살아 있는 줄 전부 같다 · 스프레드 항등식 통과")
    print(f"[게이트] 줄 {len(rows)}/{len(SPEC)} · 교집합 기준일 어긋남 0 · 월간 미달 0 "
          f"· 단위 이상 0 · 낡은 줄 {n_stale} (문턱 {STALE_PERIODS}영업일 · "
          f"박자 daily={PERIOD_DAYS['daily']}일)")


def main() -> None:
    data = build()
    for g in data["groups"]:
        print(f"[{g['label']}]")
        for r in (x for x in data["rows"] if x["group"] == g["id"]):
            rg = r["range1y"]
            rp = r["pct"]   # 분위는 **곁열**이다(한 자리 규칙)
            flag = f" ⛔낡음 {r['staleBusinessDays']}영업일" if r["stale"] else ""
            print(f"  {r['label']:<13} {r['asof']} "
                  f"{'-' if r['level'] is None else r['level']:>9} {r['unit']:<2}"
                  f" · 1D {r['d1']} · 1W {r['d1w']} · 1M {r['d1m']} · 1Y {r['d1y']} bp"
                  f" · 범위 {'-' if not rg else f'{rg['min']}~{rg['max']} {rp}%'}"
                  f" · 월간 {len(r['monthly'])}칸 · 관측 {r['obs']:,} ({r['from']}~)"
                  f"{flag}")
            for leg in r.get("legs", []):
                print(f"      다리 {leg['src']} 끝 {leg['asof']} ({leg['obs']:,}일)")
    print(f"[없는 것] {len(data['absent'])}: "
          + " · ".join(a["label"] for a in data["absent"]))
    if "--write" in sys.argv:
        write(NAME, data)
    else:
        print("(--write 를 안 줬으니 파일은 안 썼다)")


if __name__ == "__main__":
    main()
