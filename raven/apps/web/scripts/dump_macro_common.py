"""매크로·FX 덤프가 같이 쓰는 도구 — **한 벌**로.

`dump_calendar.py`·`dump_flow_daily.py` 가 각자 들고 있던 것(`clean`·`_num`·신선도)을
여기 모았다. 까닭은 `guards/_source.ts` 머리에 적힌 것과 같다 — 복사해 두면 **이미 갈려
있는데 아무도 모른다.** 둘이 같은 신선도 판정을 쓰는 것 자체가 검사 대상이다.

── `store_clean` 전수 실측 (2026-11-02) ─────────────────────────────────────────
37 파일. 전부 `date` 열(문자 또는 날짜)과 `_` 로 시작하는 메타 14열을 갖는다.
메타 열은 수집기가 붙인 것이고(`_is_filled`·`_fill_method`·`_publish_time`·`_fetched_at` …)
**`_publish_time` 은 우리가 쓰는 파일 전부에서 비어 있다** — 그래서 공표 시각 증명을
`_publish_time` 으로 할 수 없고 `bok_schedule` 조인으로 한다(아래 §엠바고).

★ `*_analysis_interp.parquet` 5종(cboe·ebp·nyfed_acm·treasury_curve·fsc_bondidx)은
  원본과 행수가 같고 열 하나(`pit_safe`)가 더 붙은 판이다. **`pit_safe` 는 전 행 False** 라
  「PIT 안전하다」가 아니라 「아직 판정 안 했다」는 뜻이다 ⇒ 보간판을 쓰지 않고 원본을 쓴다.
  (보간판을 쓰면 `_is_filled` 로 메운 값이 실측처럼 보인다.)

── 엠바고 ───────────────────────────────────────────────────────────────────────
`ecos.parquet` 의 `date` 는 **관측 기간의 시작**이고 공표 시각이 아니다. 9월 CPI 는
`date=2026-09-01` 로 앉아 있지만 실제 공표는 10월이다. 날짜만 보고 그리면 「그날 알았다」로
읽힌다. 그래서 공표를 **증명**할 수 있는 길 셋을 두고, 증명 못 한 계열은 안 그린다:

  `schedule`      `bok_schedule.schdulStatsCd` == `ecos.STAT_CODE` 로 공표 행을 찾고
                  `publict_at_kst <= 지금` 인 것만. **실측: 겹치는 코드는 `301Y013`(국제수지) 하나뿐.**
  `market-daily`  `TIME` 이 8자리(YYYYMMDD)인 **그날 장의 관측치**. 통계 공표가 아니라
                  시세라 엠바고 대상이 아니다. 그래도 **그 영업일이 지난 것만** 받는다.
  `unscheduled`   공표 일정 행이 없다 ⇒ **보류**. `901Y009`(소비자물가지수)는 통계청 통계라
                  한은 일정표에 없고, `191Y001`(주요 국공채 발행액/잔액)도 없다.
                  0 이 아니라 **못 증명한 것**이므로 `absent` 에 적고 화면은 비운다.

`oecd_vintage.parquet` 은 이 문제가 **자료 안에 풀려 있다** — `EDITION`(YYYYMM)이
그 값이 처음 실린 공표 회차다. 2026-09 관측치는 `EDITION=202610` 에 처음 나온다.
⇒ `EDITION <= 이번 달` 이 곧 엠바고 문이고 조인이 필요 없다.
"""
from __future__ import annotations

import datetime as dt
import json
import math
from pathlib import Path
from typing import Any, Literal

HERE = Path(__file__).resolve().parent            # apps/web/scripts
WEB = HERE.parent                                 # apps/web
ROOT = HERE.parents[4]                            # …/Project
STORE = ROOT / "03_data" / "collect" / "store_clean"
OUTDIR = WEB / "public" / "data"

Cadence = Literal["daily", "weekly", "monthly", "quarterly"]

#   한 주기를 달력일로. 신선도 판정에 쓴다 — **원천마다 박자가 다르므로**
#   하나의 문턱(「2일 지나면 낡음」)을 모두에 쓰면 월간 자료가 늘 빨갛다.
PERIOD_DAYS: dict[str, int] = {"daily": 4, "weekly": 10, "monthly": 45, "quarterly": 120}


# ── 값 ───────────────────────────────────────────────────────────────────────────

def num(x: Any, digits: int = 4) -> float | None:
    """NaN·NULL·Inf 는 **0 이 아니다.** 못 잰 것은 None 으로 넘긴다."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f):
        return None
    return round(f, digits)


def bp(a: Any, b: Any, digits: int = 1) -> float | None:
    """`a - b` 를 bp 로. 둘 중 하나가 없으면 **전체가 없다** — 0 으로 메우면
    그럴듯한 틀린 변화가 나온다."""
    x, y = num(a, 10), num(b, 10)
    if x is None or y is None:
        return None
    return round((x - y) * 100.0, digits)


def diff(a: Any, b: Any, digits: int = 3) -> float | None:
    x, y = num(a, 10), num(b, 10)
    if x is None or y is None:
        return None
    return round(x - y, digits)


def pct_change(a: Any, b: Any, digits: int = 2) -> float | None:
    """`(a/b - 1) * 100`. 분모가 0 이면 **못 잰 것**이다(무한이 아니다)."""
    x, y = num(a, 10), num(b, 10)
    if x is None or y is None or y == 0:
        return None
    return round((x / y - 1.0) * 100.0, digits)


def iso(x: Any) -> str:
    """어떤 날짜 표현이든 `YYYY-MM-DD` 로. 원천이 문자열인 파일과 datetime 인 파일이
    섞여 있다(`fred` 는 문자열, `crs_irs_basis` 는 datetime)."""
    if x is None:
        return ""
    s = str(x)
    return s[:10]


def range_pos(values: list[float], v: float | None, digits: int = 1) -> dict | None:
    """레인지 안의 자리 — `components/PctBar` 가 읽는 모양(`min`·`max`·`avg`·`pct`).
    정의를 레거시 `universe.range1y` 와 **같게** 둔다: `(v-min)/(max-min)*100`.
    폭이 0 이면 분위가 **정의되지 않는다** — 50 으로 메우지 않고 None."""
    live = [x for x in values if x is not None and not math.isnan(x)]
    if not live or v is None:
        return None
    lo, hi = min(live), max(live)
    if hi == lo:
        return {"min": round(lo, digits + 2), "max": round(hi, digits + 2),
                "avg": round(lo, digits + 2), "pct": None}
    return {
        "min": round(lo, digits + 2),
        "max": round(hi, digits + 2),
        "avg": round(sum(live) / len(live), digits + 2),
        "pct": round((v - lo) / (hi - lo) * 100.0, digits),
    }


# ── 원천 ─────────────────────────────────────────────────────────────────────────

def store_count() -> int:
    """`store_clean` 의 parquet 파일 수.

    ★ **세어서 쓴다.** 「37파일」이라고 손으로 적었다가 틀렸다(실제 parquet 35 · 디렉터리
      항목 37 — `_hashes.json` 과 `_conflicts/` 가 섞여 있었다). 「없어요」의 근거로 나가는
      수라 틀리면 그 문장 전체가 못 믿을 글이 된다. 원장은 자리를 적지 않고 다시 센다."""
    return len(list(STORE.glob("*.parquet")))


def load(name: str):
    """`store_clean/<name>.parquet`. 보간판(`*_analysis_interp`)은 **쓰지 않는다**(머리 ★)."""
    import pandas as pd

    f = STORE / f"{name}.parquet"
    if not f.is_file():
        raise FileNotFoundError(str(f))
    return pd.read_parquet(f)


def source_meta(name: str, df, cadence: Cadence, today: str, note: str = "",
                date_col: str = "date") -> dict:
    """「이 수가 어디서 왔나 · 얼마나 낡았나」. `Panel` 의 출처 배지가 이걸 찍는다.

    ★ **영업일이 아니라 달력일**이다. 영업일로 세려면 나라별 휴장일표가 있어야 하고
      이 원천들은 미국·유로·한국·BIS 가 섞여 있다. 이름을 `ageDays` 로 둬서
      `dump_flow_daily` 의 `ageBusinessDays` 와 **섞이지 않게** 한다."""
    dates = [iso(x) for x in df[date_col].dropna().unique()]
    mx = max(dates) if dates else ""
    mn = min(dates) if dates else ""
    age = None
    if mx:
        age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(mx)).days
    p = PERIOD_DAYS[cadence]
    level = "current"
    if age is None:
        level = "stale"
    elif age > 2 * p:
        level = "stale"
    elif age > p:
        level = "behind"
    return {
        "id": name,
        "file": f"{name}.parquet",
        "rows": int(len(df)),
        "min": mn,
        "max": mx,
        "cadence": cadence,
        "ageDays": age,
        "level": level,
        "note": note,
    }


# ── 엠바고 ───────────────────────────────────────────────────────────────────────

EMBARGO_RULE = (
    "ECOS 의 date 열은 관측 기간이고 공표 시각이 아니에요. 공표를 증명한 계열만 그려요 — "
    "bok_schedule 의 publict_at_kst 조인(schedule) 또는 그날 장의 관측치(market-daily). "
    "증명 못 한 것은 0 이 아니라 못 잰 것이라 비워 둬요."
)


def bok_release_index() -> dict[str, list[tuple[str, str]]]:
    """`schdulStatsCd` → [(공표시각 ISO, 대상 기간 글자)]. 공표 시각순.

    `publict_at_kst` 는 `2026-10-08T08:00:00+09:00` 꼴이고 `trgetStats` 가
    `2026년 8월 국제수지(잠정)` 처럼 **어느 기간을 공표했는지**를 글자로 들고 있다."""
    b = load("bok_schedule")
    out: dict[str, list[tuple[str, str]]] = {}
    for r in b.itertuples(index=False):
        code = str(getattr(r, "schdulStatsCd", "") or "")
        at = str(getattr(r, "publict_at_kst", "") or "")
        who = str(getattr(r, "trgetStats", "") or "")
        if not code or not at or at in ("nan", "<NA>", "None"):
            continue
        out.setdefault(code, []).append((at, who))
    for k in out:
        out[k].sort()
    return out


def embargo_gate(stat_code: str, time_len: int, now_iso: str,
                 releases: dict[str, list[tuple[str, str]]]) -> dict:
    """한 ECOS 통계의 공표 증명. 반환은 그대로 JSON 의 `embargo.rows` 한 줄이 된다."""
    if stat_code in releases:
        rows = [(at, who) for at, who in releases[stat_code] if at[:10] <= now_iso]
        if rows:
            at, who = rows[-1]
            return {"statCode": stat_code, "proof": "schedule", "used": True,
                    "detail": f"{at} 공표 · {who}", "lastRelease": at[:10]}
        return {"statCode": stat_code, "proof": "schedule", "used": False,
                "detail": "공표 행은 있는데 공표 시각이 아직 안 지났어요.", "lastRelease": None}
    if time_len == 8:
        return {"statCode": stat_code, "proof": "market-daily", "used": True,
                "detail": "TIME 이 YYYYMMDD 인 그날 장의 관측치예요. 통계 공표가 아니라 "
                          "시세라서 공표 일정이 없고, 지난 영업일만 받아요.",
                "lastRelease": None}
    return {"statCode": stat_code, "proof": "unscheduled", "used": False,
            "detail": "한은 공표 일정표(bok_schedule)에 이 통계 코드의 공표 행이 없어요. "
                      "공표 시각을 증명할 수 없어서 날짜만 보고 그리지 않아요.",
            "lastRelease": None}


# ── 쓰기 ─────────────────────────────────────────────────────────────────────────

#   사람이 읽는 글이 사는 키. 이 값은 화면에 **글자 그대로** 선다.
PROSE_KEYS = frozenset({"reason", "detail", "why", "note", "rule", "label", "def"})

#   화면에 서면 안 되는 문서 표시. 캐논이 적어 둔 재발 결함이다 — desk 에서 창 본문에
#   `**부분낙찰률**` 이 **별표째** 섰다. 소스 가드(`no-ellipsis`)는 JSX 만 보므로
#   JSON 문자열에 든 것은 못 잡는다 ⇒ 여기서 기계가 잡는다.
MARKDOWN = (("**", ""), ("`", ""), ("__", ""))


def plain(s: str) -> str:
    """문서 표시를 걷은 글. 글자는 **하나도 버리지 않는다** — 표시만 지운다."""
    out = s
    for a, b in MARKDOWN:
        out = out.replace(a, b)
    return out


def scrub(obj: object) -> object:
    """`PROSE_KEYS` 아래의 글에서 문서 표시를 걷는다. 재귀로 전부 훑는다 —
    손으로 고치면 다음에 더한 문장이 또 새어 나간다."""
    if isinstance(obj, dict):
        return {k: (plain(v) if k in PROSE_KEYS and isinstance(v, str) else scrub(v))
                for k, v in obj.items()}
    if isinstance(obj, list):
        return [scrub(x) for x in obj]
    return obj


def assert_no_markdown(data: object, path: str = "") -> list[str]:
    """되읽은 뒤 **정말 없나** 센다. 「걷었다」와 「없다」는 다르다."""
    bad: list[str] = []
    if isinstance(data, dict):
        for k, v in data.items():
            bad += assert_no_markdown(v, f"{path}.{k}")
    elif isinstance(data, list):
        for i, v in enumerate(data):
            bad += assert_no_markdown(v, f"{path}[{i}]")
    elif isinstance(data, str) and path.rsplit(".", 1)[-1] in PROSE_KEYS:
        if "`" in data or "**" in data:
            bad.append(f"{path}: {data[:70]}")
    return bad


def write(name: str, data: dict) -> dict:
    """쓰고 **되읽는다.** 「썼다」와 「읽힌다」는 다르다(인코딩·권한·경로)."""
    out = OUTDIR / f"{name}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    cleaned = scrub(data)
    out.write_text(json.dumps(cleaned, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(out.read_text(encoding="utf-8"))
    bad = assert_no_markdown(back)
    if bad:
        raise RuntimeError("화면에 설 글에 문서 표시가 남았다:\n  " + "\n  ".join(bad))
    print(f"[쓴 뒤 되읽음] public/data/{name}.json "
          f"· 키 {len(back)} · 원천 {len(back.get('sources', []))} "
          f"· 못 쓴 것 {len(back.get('absent', []))} · 문서 표시 0")
    return back


def stamp() -> dict:
    now = dt.datetime.now().astimezone()
    return {"generated": now.isoformat(timespec="seconds"), "today": now.date().isoformat()}
