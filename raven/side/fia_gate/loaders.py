"""자료 적재 — 읽기만. 이 레인은 원천을 **고치지 않는다**.

## 규율 (선례에서 그대로 가져온다 — `01_research/krw-bss-r0/data/schema.md`)

- `load` 안에서 **ffill / interpolate / bfill 금지.**
- 영업일이 아닌 행은 **오류**다 — 조용히 버리지 않고 센 다음 버린다.
- 빠진 영업일은 **보고**한다. 채우지 않는다.
- 달력은 `exchange_calendars` **XKRX**, 손대지 않는다.
- 휴일 행은 **어떤 조인보다 먼저** 자른다 (`ktb5y-rv/rv/ktb5y_rv.py:197-200`).
- 수익률은 **%**. 스프레드는 **bp**. 변환은 한 자리에서만.

## 이 레인이 «측정해서» 더한 컷 하나

`sim_portfolio.mkt_irs_close` 에는 **전일과 13개 열이 전부 같은 행**이 25개 있다.
조사는 그중 13개가 엔진 달력에서 영업일로 살아남는다고 했다. 내가 XKRX 로
다시 재 보니 **그 13개 중 11개는 XKRX 가 이미 죽이고 2개가 남고**, 한편 내
중복탐지는 **XKRX 세션인 복사행 4개**를 찾는다:

    2017-11-10 · 2025-01-24 · 2026-06-03 · 2026-07-17

⇒ **달력 하나로는 안 잡힌다.** 그래서 컷을 둘 다 건다: ①XKRX 세션 ②전일 복사행.
②가 정당한 까닭: 13개 테너가 소수 네 자리까지 «동시에» 똑같을 확률은 실질적으로
0 이다. 한 열만 같은 경우는 건드리지 않는다(진짜 무변화일 수 있다).
이 판정에 걸린 날짜는 `CopyRowReport` 로 **반환해서 보고서에 적는다** — 조용히
버리면 다음 사람이 「왜 행이 모자라나」를 다시 조사한다.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
import exchange_calendars as xc

ROOT = Path("C:/Users/<user>/Desktop/Assistant/Project")
COLLECT = ROOT / "03_data" / "collect"
if str(COLLECT) not in sys.path:
    sys.path.insert(0, str(COLLECT))

CAL_NAME = "XKRX"

# ── 원천 자리 ────────────────────────────────────────────────────────────────
P_OECD_VINTAGE = COLLECT / "store_clean" / "oecd_vintage.parquet"
P_FRED = COLLECT / "store_clean" / "fred.parquet"
P_TREASURY = COLLECT / "store_clean" / "treasury_curve.parquet"
P_MPC = ROOT / "01_research/bok-mpc-sentiment/data/interim/mpc_calendar_master.csv"
P_ECOS_PANEL = ROOT / "01_research/ecos-macro-hf/data/panel_daily.parquet"
P_CRS = ROOT / "03_data/masterdata/rates/krw-curve-rv-data-curated__infomax_crs.parquet"
P_CRS_LANE = ROOT / "03_data/krw-crs/out/crs_long.parquet"

#: `crs_long.parquet` 의 **조작된 평탄커브 날짜** — 원천(ratesplus.csv)에서 온다.
#: 이 레인은 `crs_long` 을 쓰지 않지만, 혹시 쓸 때 거르도록 자리를 남긴다.
CRS_LANE_FLAT_DAYS = ["2023-10-23", "2024-02-26", "2025-08-11", "2025-08-12", "2025-10-07"]


@lru_cache(maxsize=1)
def calendar_bounds() -> tuple[pd.Timestamp, pd.Timestamp]:
    """XKRX 는 **2006-11-03 부터**다. 그 전 날짜로 `sessions_in_range` 를 부르면
    `DateOutOfBounds` 로 죽는다 — 실측으로 잡았다(`infomax_crs` 2005-07-07,
    `panel_daily` 1998-11-13 이 둘 다 이 벽에 부딪혔다).

    그래서 달력 밖 구간은 **세지 않고 자른다**. 이 레인의 표본은 2012 부터라
    잃는 것이 없지만, 「조용히 사라졌다」가 되지 않도록 영수증에 적는다."""
    cal = calendar()
    first = pd.Timestamp(cal.first_session).normalize()
    last = pd.Timestamp(cal.last_session).normalize()
    return first, last


@dataclass
class LoadReport:
    """적재 한 번의 영수증. 보고서가 이걸 그대로 인쇄한다."""
    name: str
    source: str
    units: str
    start: str = ""
    end: str = ""
    rows: int = 0
    n_sessions_in_span: int = 0
    missing_frac: float = float("nan")
    dropped_non_session: list[str] = field(default_factory=list)
    dropped_copy_rows: list[str] = field(default_factory=list)
    dropped_duplicate_rows: list[str] = field(default_factory=list)
    dropped_outside_calendar: int = 0
    outside_calendar_span: str = ""
    zeros_to_nan: int = 0
    note: str = ""

    def line(self) -> str:
        oc = (f", pre-calendar {self.dropped_outside_calendar}"
              f" [{self.outside_calendar_span}]") if self.dropped_outside_calendar else ""
        return (f"{self.name:22s} {self.start}..{self.end}  rows {self.rows:6d}  "
                f"missing {self.missing_frac:7.4f}  "
                f"cut(non-session {len(self.dropped_non_session)}, "
                f"copy {len(self.dropped_copy_rows)}, "
                f"dup {len(self.dropped_duplicate_rows)}{oc})  [{self.units}]")


# ── 달력 ────────────────────────────────────────────────────────────────────

@lru_cache(maxsize=1)
def calendar():
    return xc.get_calendar(CAL_NAME)


@lru_cache(maxsize=64)
def sessions(start: str, end: str) -> pd.DatetimeIndex:
    s = calendar().sessions_in_range(pd.Timestamp(start), pd.Timestamp(end))
    return pd.DatetimeIndex([pd.Timestamp(x).normalize() for x in s])


def _query(sql: str) -> pd.DataFrame:
    from dbro import query  # 읽기전용 래퍼 — SELECT/SHOW/DESCRIBE/EXPLAIN/WITH 만
    return query(sql)


# ── 공통 컷 ─────────────────────────────────────────────────────────────────

def dedupe_index(df: pd.DataFrame, rep: LoadReport) -> pd.DataFrame:
    """같은 날짜가 두 번 든 행을 «확인한 뒤» 하나로 줄인다.

    실측: `infomax.daily_lktb_price` 에 **2026-07-30 이 두 번** 있다(12개 열이
    전부 바이트 동일). 그래서 10년 선물 행수가 3,642 로 3년(3,641)보다 하나 많다 —
    거래일이 하나 많은 게 아니라 **중복**이다. 조사가 두 수를 나란히 적었는데
    그 차이가 중복이라는 것은 이 조인이 깨져야 드러났다.

    규율: **값이 같을 때만** 조용히 줄인다. 다르면 「어느 쪽을 쓸까」가 연구
    결정이므로 **크게 죽는다** — 기본값으로 숨기지 않는다.
    """
    if df.empty:
        return df
    idx = pd.DatetimeIndex(pd.to_datetime(df.index))
    dup = idx.duplicated(keep=False)
    if not dup.any():
        return df
    conflicting = []
    for d, g in df.loc[dup].groupby(level=0):
        if not g.apply(lambda col: col.nunique(dropna=False) <= 1).all():
            conflicting.append(str(pd.Timestamp(d).date()))
    if conflicting:
        raise ValueError(
            f"{rep.name}: 같은 날짜에 «다른» 값이 둘 있다 {conflicting} — "
            "어느 쪽을 쓸지는 연구 결정이므로 자동으로 고르지 않는다")
    rep.dropped_duplicate_rows = sorted({str(pd.Timestamp(d).date()) for d in idx[dup]})
    return df.loc[~idx.duplicated(keep="first")]


def cut_to_sessions(df: pd.DataFrame, rep: LoadReport) -> pd.DataFrame:
    """XKRX 세션이 아닌 행을 «세고» 버린다. 조인보다 먼저."""
    if df.empty:
        return df
    df = dedupe_index(df, rep)
    idx = pd.DatetimeIndex(pd.to_datetime(df.index)).normalize()
    df = df.copy()
    df.index = idx
    # ① 달력 밖 구간을 먼저 떼어 낸다 — XKRX 는 2006-11-03 부터다.
    first, last = calendar_bounds()
    inside = (idx >= first) & (idx <= last)
    if not inside.all():
        out_idx = idx[~inside]
        rep.dropped_outside_calendar = int((~inside).sum())
        rep.outside_calendar_span = f"{out_idx.min().date()}..{out_idx.max().date()}"
        df = df.loc[inside]
        idx = pd.DatetimeIndex(df.index)
    if df.empty:
        return df
    # ② 그 안에서 세션이 아닌 행을 센 다음 버린다.
    sess = set(sessions(str(idx.min().date()), str(idx.max().date())))
    keep = idx.isin(sess)
    rep.dropped_non_session = [str(d.date()) for d in idx[~keep]]
    return df.loc[keep]


def cut_copy_rows(df: pd.DataFrame, rep: LoadReport, cols: list[str] | None = None,
                  min_cols: int = 3) -> pd.DataFrame:
    """전일과 **모든** 값 열이 같은 행을 센 다음 버린다.

    `min_cols` 보다 열이 적으면 이 컷을 **걸지 않는다** — 열이 하나뿐일 때
    「전일과 같다」는 진짜 무변화일 수 있다.
    """
    if df.empty:
        return df
    use = cols or [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
    if len(use) < min_cols:
        rep.note += f" (copy-row cut skipped: only {len(use)} numeric cols)"
        return df
    same = (df[use].shift(1) == df[use]).all(axis=1) & df[use].notna().all(axis=1)
    rep.dropped_copy_rows = [str(pd.Timestamp(d).date()) for d in df.index[same]]
    return df.loc[~same]


def finish(df: pd.DataFrame, rep: LoadReport) -> tuple[pd.DataFrame, LoadReport]:
    """영수증을 채운다. **빠진 영업일은 보고만 한다 — 채우지 않는다.**"""
    if df.empty:
        rep.rows = 0
        return df, rep
    idx = pd.DatetimeIndex(df.index)
    rep.start, rep.end = str(idx.min().date()), str(idx.max().date())
    rep.rows = int(len(df))
    span = sessions(rep.start, rep.end)
    rep.n_sessions_in_span = int(len(span))
    rep.missing_frac = float(1.0 - len(df) / len(span)) if len(span) else float("nan")
    return df.sort_index(), rep


# ── 국고 현물 커브 ──────────────────────────────────────────────────────────

KTB_TENOR_COLS = {
    "1y": "rt_1y", "2y": "rt_2y", "3y": "rt_3y", "5y": "rt_5y",
    "7y": "rt_7y", "10y": "rt_10y", "20y": "rt_20y", "30y": "rt_30y",
}


def load_ktb_cash() -> tuple[pd.DataFrame, LoadReport]:
    """국고 현물 par 커브, **%**.

    정본: `sim_portfolio.credit_matrix WHERE bond_type='KTB'`.
    ⚠ **단위 대사**: 두 조사가 「%」와 「소수」로 갈렸다. 2026-11-03 직접 조회 =
      `rt_3y 3.740` ⇒ **원 테이블은 %** 다. 「소수」는 앱 래퍼
      (`sauron-v2/backend/app/creditmatrix.py`)가 내보내는 값의 성질이고 원천의
      성질이 아니다. 여기서는 생 SQL 을 읽으므로 **%** 로 받는다.
    ⚠ `0.0` 은 금리가 아니라 결측이다(`creditmatrix.py:139-148`). NaN 으로 바꾼다.
    """
    rep = LoadReport("ktb_cash", "sim_portfolio.credit_matrix[KTB]", "percent")
    cols = ", ".join(KTB_TENOR_COLS.values())
    df = _query(f"SELECT bas_dt, {cols} FROM sim_portfolio.credit_matrix "
                f"WHERE bond_type='KTB' ORDER BY bas_dt")
    df["bas_dt"] = pd.to_datetime(df["bas_dt"])
    df = df.set_index("bas_dt")
    df.columns = [f"ktb_{k}" for k in KTB_TENOR_COLS]
    df = df.astype(float)
    n0 = int((df == 0.0).sum().sum())
    df = df.mask(df == 0.0)
    rep.zeros_to_nan = n0
    df = cut_to_sessions(df, rep)
    df = cut_copy_rows(df, rep)
    return finish(df, rep)


CREDIT_TYPES = {
    "MSB": "통안", "KDB": "산금채", "SPB": "특수은행채", "BD": "은행채",
    "CARD": "카드채", "OFB": "기타금융채",
    "CB1": "회사채AAA", "CB2": "회사채AA+", "CB3": "회사채AA",
    "CB4": "회사채AA-", "CB5": "회사채A",
}


def load_credit_curve(bond_type: str) -> tuple[pd.DataFrame, LoadReport]:
    """크레딧 민평 커브, **%**. `0.0` → NaN."""
    rep = LoadReport(f"credit_{bond_type}", f"sim_portfolio.credit_matrix[{bond_type}]",
                     "percent", note=CREDIT_TYPES.get(bond_type, ""))
    cols = ", ".join(KTB_TENOR_COLS.values())
    df = _query(f"SELECT bas_dt, {cols} FROM sim_portfolio.credit_matrix "
                f"WHERE bond_type='{bond_type}' ORDER BY bas_dt")
    df["bas_dt"] = pd.to_datetime(df["bas_dt"])
    df = df.set_index("bas_dt")
    df.columns = [f"{bond_type.lower()}_{k}" for k in KTB_TENOR_COLS]
    df = df.astype(float)
    n0 = int((df == 0.0).sum().sum())
    df = df.mask(df == 0.0)
    rep.zeros_to_nan = n0
    df = cut_to_sessions(df, rep)
    df = cut_copy_rows(df, rep)
    return finish(df, rep)


# ── IRS ─────────────────────────────────────────────────────────────────────

IRS_TENOR_COLS = {
    "6m": "irs_6m", "9m": "irs_9m", "1y": "irs_1y", "18m": "irs_18m",
    "2y": "irs_2y", "3y": "irs_3y", "4y": "irs_4y", "5y": "irs_5y",
    "6y": "irs_6y", "7y": "irs_7y", "8y": "irs_8y", "9y": "irs_9y", "10y": "irs_10y",
}


def load_irs() -> tuple[pd.DataFrame, LoadReport]:
    """KRW CD-IRS par 종가, **%**. 유령 복사행을 센 다음 버린다.

    정본: `sim_portfolio.mkt_irs_close` (오너 지정, 2026-08-07 전환).
    ⚠ 10년을 넘는 테너는 이 표에 **없다**. `infomax_API.irs_infomax` 에 11~30Y 가
      있으나 2026-08-03 부터 61영업일뿐이라 이 레인에서는 쓸 수 없다.
    """
    rep = LoadReport("irs", "sim_portfolio.mkt_irs_close", "percent")
    cols = ", ".join(IRS_TENOR_COLS.values())
    df = _query(f"SELECT irs_date, {cols} FROM sim_portfolio.mkt_irs_close ORDER BY irs_date")
    df["irs_date"] = pd.to_datetime(df["irs_date"])
    df = df.set_index("irs_date")
    df.columns = [f"irs_{k}" for k in IRS_TENOR_COLS]
    df = df.astype(float)
    df = cut_to_sessions(df, rep)
    df = cut_copy_rows(df, rep)
    return finish(df, rep)


def load_funding() -> tuple[pd.DataFrame, LoadReport]:
    """CD91 · 콜금리, **%**. 같은 표에서 온다.

    ⚠ 다른 피드의 `CD 91일물`·`콜금리` 는 **다른 계열**이다(불일치 80.8% /
      최대 61.4bp — `sauron-v2/backend/app/dataset.py:435-437`,
      `app/mysqldb.py:99-101`). 1D·3M 을 원천 사이로 이어 붙이지 않는다.
    """
    rep = LoadReport("funding", "sim_portfolio.mkt_irs_close{cd_rate,call_rate}", "percent")
    df = _query("SELECT irs_date, cd_rate, call_rate FROM sim_portfolio.mkt_irs_close "
                "ORDER BY irs_date")
    df["irs_date"] = pd.to_datetime(df["irs_date"])
    df = df.set_index("irs_date").astype(float)
    df.columns = ["cd91", "call_on"]
    df = cut_to_sessions(df, rep)      # 복사행 컷은 걸지 않는다 — 열이 둘이라 진짜 무변화 가능
    return finish(df, rep)


# ── 국채선물 ────────────────────────────────────────────────────────────────

FUT_TABLE = {"3y": "infomax.daily_ktb_price", "10y": "infomax.daily_lktb_price"}


def load_futures(tenor: str) -> tuple[pd.DataFrame, LoadReport]:
    """국채선물 일별 — 종가(가격)·내재수익률(%)·저평가(가격포인트)·수정듀레이션(년).

    ⚠ **되돌려 풀지 말 것**: 연속계열(`sim_portfolio.mkt_futures_investor_close`)의
      `CLOSE` 는 후방조정돼 있어 수익률로 역산하면 최대 182bp 틀어진다
      (`sauron-v2/backend/app/futures.py:218-238`). 수준은 **벤더 내재수익률**로만
      읽는다 — 이 함수가 그렇게 한다.
    ⚠ 30년·5년 선물은 이 레인에서 **쓸 수 없다**: 2026-10-02 부터 16영업일뿐이고
      내재수익률·저평가 열이 아예 없다.
    """
    if tenor not in FUT_TABLE:
        raise KeyError(f"futures tenor not available: {tenor} (have {list(FUT_TABLE)})")
    tbl = FUT_TABLE[tenor]
    rep = LoadReport(f"fut_{tenor}", tbl, "price pts / percent / price pts / years")
    df = _query(f"SELECT 일자, 종가, 선물내재수익률, 저평가, 수정듀레이션 FROM {tbl} ORDER BY 일자")
    df["일자"] = pd.to_datetime(df["일자"])
    df = df.set_index("일자")
    df.columns = [f"fut{tenor}_px", f"fut{tenor}_y", f"fut{tenor}_basis_px", f"fut{tenor}_dur"]
    df = df.astype(float)
    df = cut_to_sessions(df, rep)
    return finish(df, rep)


# ── CRS ─────────────────────────────────────────────────────────────────────

def load_crs() -> tuple[pd.DataFrame, LoadReport]:
    """KRW CRS mid, **%**. 가장 긴 깨끗한 원천.

    이 레인이 쓰는 파일: `krw-curve-rv-data-curated__infomax_crs.parquet`
    (2005-07-07~**2026-06-30**). 깨끗한 쪽이라 골랐다.

    ⛔ **정정** — 초판 주석은 「2026-06-30 뒤로 CRS 원천이 하나도 없다」고 적었다.
      **틀렸다.** 실측:
        `03_data/krw-crs/out/crs_long.parquet`       2016-01-04..**2026-09-07**
        `03_data/krw-crs/out/crs_irs_basis.parquet`  2016-01-04..**2026-09-02**
      그 레인 README 가 구속조건을 이미 적어 뒀다 — 「CRS 는 09-07 까지 있는데
      IRS 원천이 09-02 까지다. **자료 부족이 아니라 IRS 쪽이 사흘 낡았다.**」
      ★ **「내가 쓰는 파일의 끝」을 「그 자료의 끝」으로 옮겨 적은 것이 결함이다.**
    ⚠ 그래도 이 파일을 쓰는 까닭은 남아 있다: `crs_long.parquet` 에는 **평탄커브
      5일**이 조작돼 있다(2023-10-23·2024-02-26·2025-08-11·2025-08-12·2025-10-07,
      원천 export 에서 온다). 교환은 **2.3개월 더 긴 표본 대 오염 5일**이고,
      L6 은 체결이 막혀 판정이 그 교환에 안 걸리므로 깨끗한 쪽을 유지한다.
    """
    rep = LoadReport("crs", str(P_CRS.relative_to(ROOT)), "percent",
                     note="clean curated copy ends 2026-06-30; crs_long.parquet runs to "
                          "2026-09-07 but carries 5 fabricated flat-curve days")
    raw = pd.read_parquet(P_CRS)
    raw["date"] = pd.to_datetime(raw["date"])
    wide = raw.pivot_table(index="date", columns="tenor_months", values="mid", aggfunc="last")
    wide.columns = [f"crs_{int(c)}m" for c in wide.columns]
    df = cut_to_sessions(wide.astype(float), rep)
    df = cut_copy_rows(df, rep)
    return finish(df, rep)


# ── 대외 ────────────────────────────────────────────────────────────────────

def load_fred(series_id: str, name: str) -> tuple[pd.DataFrame, LoadReport]:
    """FRED 한 계열. 미 달력이라 **XKRX 컷을 걸지 않는다**.

    ⚠ 뉴욕 달력 규율: 미 일별 계열은 **뉴욕 날짜**에 붙인다. KST 달력일로 붙이면
      겨울 10:00 ET 발표가 하루 밀린다 (`krw-transmission-path` §0 ①, 최대 20bp).
      이 레인은 원천의 `date` 를 그대로 뉴욕 날짜로 받고, 한국 계열과 조인할 때
      **하루 밀어서**(미 D → 한국 D+1) 쓴다. 그 이동은 조인하는 자리에서 한다.
    """
    rep = LoadReport(name, f"{P_FRED.relative_to(ROOT)}[{series_id}]", "percent or level",
                     note="US calendar; shift +1 KR session when joining")
    raw = pd.read_parquet(P_FRED)
    sub = raw.loc[raw["series_id"] == series_id, ["date", "value"]].dropna()
    if sub.empty:
        return pd.DataFrame(), rep
    sub["date"] = pd.to_datetime(sub["date"])
    df = sub.set_index("date").astype(float)
    df.columns = [name]
    df = df.sort_index()
    # 미 달력이라 XKRX 세션으로 재지 않지만, **영수증은 채운다** — 비어 있으면
    # 「완전성을 못 쟀다」가 「완전하다」로 읽힌다(대심 감사 지적).
    rep.start, rep.end = str(df.index.min().date()), str(df.index.max().date())
    rep.rows = int(len(df))
    bd = pd.bdate_range(df.index.min(), df.index.max())
    rep.n_sessions_in_span = int(len(bd))
    rep.missing_frac = float(1.0 - len(df) / len(bd)) if len(bd) else float("nan")
    rep.note += " (US calendar; completeness measured against US business days)"
    return df, rep


def load_fincond() -> tuple[pd.DataFrame, LoadReport]:
    """신용스프레드 축 — AA- 3Y − 국고 3Y, **bp**. 프롬프트가 지정한 바로 그것.

    정본: `01_research/ecos-macro-hf/data/panel_daily.parquet` (ECOS 817Y002).
    1998-11-13 ~ 2026-09-30.
    """
    rep = LoadReport("fincond", f"{P_ECOS_PANEL.relative_to(ROOT)}[corp_aa3y-ktb_3y]", "bp")
    raw = pd.read_parquet(P_ECOS_PANEL)
    if not isinstance(raw.index, pd.DatetimeIndex):
        datecol = next((c for c in raw.columns if c.lower() in ("date", "time", "dt")), None)
        if datecol is None:
            raise KeyError(f"no date column in {P_ECOS_PANEL}; cols={list(raw.columns)[:20]}")
        raw[datecol] = pd.to_datetime(raw[datecol])
        raw = raw.set_index(datecol)
    need = ["corp_aa3y", "ktb_3y"]
    miss = [c for c in need if c not in raw.columns]
    if miss:
        raise KeyError(f"missing {miss} in {P_ECOS_PANEL}; cols={list(raw.columns)[:40]}")
    sp = (raw["corp_aa3y"].astype(float) - raw["ktb_3y"].astype(float)) * 100.0
    df = sp.to_frame("credit_aa3y_bp").dropna()
    df.index = pd.DatetimeIndex(df.index).normalize()
    df = cut_to_sessions(df, rep)
    out, rep = finish(df, rep)
    extra = raw.reindex(out.index)
    for c in ("usdkrw", "base_rate"):
        if c in extra.columns:
            out[c] = extra[c].astype(float)
    return out, rep


# ── 매크로 빈티지 (미리보기 차단의 핵심) ─────────────────────────────────────

def load_oecd_vintage(measure: str, ref_area: str = "KOR",
                      freq: str = "M") -> pd.DataFrame:
    """OECD STES 개정 큐브 한 측정값. `EDITION` 이 **발표 달**이다."""
    raw = pd.read_parquet(P_OECD_VINTAGE)
    m = (raw["REF_AREA"] == ref_area) & (raw["MEASURE"] == measure) & (raw["FREQ"] == freq)
    sub = raw.loc[m, ["EDITION", "TIME_PERIOD", "OBS_VALUE"]].copy()
    if sub.empty:
        raise KeyError(f"oecd_vintage empty for {ref_area}/{measure}/{freq}")
    sub["OBS_VALUE"] = sub["OBS_VALUE"].astype(float)
    return sub


def pit_yoy_from_vintage(measure: str, edition_lag_months: int = 1,
                         yoy_lag_months: int = 12) -> pd.DataFrame:
    """빈티지 큐브 → **시점정합(PIT)** 전년동월비.

    각 `EDITION`(발표 달) 안에서 그 판이 담고 있던 관측만으로 전년동월비를 만들고,
    그 판의 **최신 관측**을 그 판의 값으로 삼는다. 그 값이 쓸 수 있게 되는 날은
    `EDITION 달 + edition_lag_months` 의 **1일**이다
    (리포 선례 `03_data/krw-macro-vintage/src/pull_oecd.py:26-31`).

    반환: `available_from`(Timestamp) 로 정렬된 DataFrame
          [edition, latest_period, level, yoy, available_from]
    """
    sub = load_oecd_vintage(measure)
    sub["per"] = pd.PeriodIndex(sub["TIME_PERIOD"], freq="M")
    rows = []
    for ed, g in sub.groupby("EDITION", sort=True):
        g = g.sort_values("per")
        lv = g.set_index("per")["OBS_VALUE"]
        last = lv.index.max()
        prev = last - yoy_lag_months
        if prev not in lv.index:
            continue
        a, b = float(lv.loc[last]), float(lv.loc[prev])
        if not (np.isfinite(a) and np.isfinite(b)) or a <= 0 or b <= 0:
            continue
        ed_per = pd.Period(str(ed), freq="M")
        rows.append({
            "edition": str(ed),
            "latest_period": str(last),
            "level": a,
            "yoy": float(np.log(a / b)),
            "available_from": (ed_per + edition_lag_months).to_timestamp(how="start"),
        })
    out = pd.DataFrame(rows).sort_values("available_from").reset_index(drop=True)
    return out


@lru_cache(maxsize=1)
def futures_roll_days() -> tuple[pd.Timestamp, ...]:
    """국채선물 **월물 교체일** — `최종거래일`.

    왜 이것이 필요한가 (이 레인에서 가장 비싼 교훈):
    벤더의 `선물내재수익률` 은 **최근월물**의 계열이다. 월물이 바뀌는 날 그 계열에는
    두 계약의 프리미엄 차이(캘린더 스프레드)만큼 **수준 계단**이 생긴다. 포지션을
    그 날을 넘겨 들고 있던 것으로 셈하면 그 계단이 손익으로 들어오는데, **그것은
    보유자의 손익이 아니다** — 그 날은 옛 계약을 닫고 새 계약을 그 계약의 값으로
    여는 날이다.

    `01_research/bollinger-mr/REPORT4.md` 가 같은 규칙(룩백 60·진입 2.0·체결지연 1)
    으로 이것을 실측해 두었다:

        FSW-3Y 마스크 없음 : n 50 · 적중 0.74 · **+2.92bp** · t +3.62
        FSW-3Y 롤 마스크   : n 44 · 적중 0.52 · **−3.27bp** · t −2.02
        분해: 보유 중 **롤일 22일**의 손익 합 **+206.5bp** / 나머지 ~750 보유일 **−0.5bp**

    ⇒ **신호의 전부가 롤일이었다.** 이 레인의 초판은 그 보정을 하지 않아
      L3 선물판에 GO 를 줬다. 규율은 `krw-bss-r0`·`bss-xgb` 가 이미 적어 뒀다 —
      「수준·z 는 **생** 계열로 판단하고, 손익은 **롤 보정** 계열로 센다. 둘을
      절대 바꿔 쓰지 않는다.」 알고 있었는데 구현하지 않은 것이 결함이었다.

    원천: `` infomax.`선물_발행정보` `` 의 `최종거래일`.
    `01_research/bollinger-mr/data/roll_days.json` 과 날짜가 일치한다(대조 확인).
    """
    df = _query("SELECT 최종거래일 FROM infomax.`선물_발행정보` ORDER BY 최종거래일")
    d = pd.to_datetime(df["최종거래일"]).dropna()
    return tuple(pd.Timestamp(x).normalize() for x in sorted(set(d)))


def load_mpc() -> pd.DataFrame:
    """BOK 금통위 결정 원장 — 결정일이 곧 공표일.

    `01_research/bok-mpc-sentiment/data/interim/mpc_calendar_master.csv`, 299 결정.
    """
    df = pd.read_csv(P_MPC)
    df["date"] = pd.to_datetime(df["date"])
    keep = [c for c in ("date", "rate", "rate_change", "emergency") if c in df.columns]
    return df[keep].dropna(subset=["date"]).sort_values("date").reset_index(drop=True)
