"""달력 함정과 파일 존재 확인.

조사가 적어 준 함정 둘을 내 눈으로 센다:
  ① `mkt_irs_close` 에 전일과 «바이트 동일»한 유령 행 25개, 그중 13개가
     엔진 달력에서 영업일로 살아남는다(KRX 폐장일 + 2026-05-01).
     ⇒ XKRX 세션으로 자르면 몇 개가 죽나?
  ② 필요한 파일이 실제로 거기 있나. 「없다」를 적기 전에 본다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import exchange_calendars as xc

ROOT = Path("C:/Users/<user>/Desktop/Assistant/Project")
sys.path.insert(0, str(ROOT / "03_data" / "collect"))
from dbro import query  # noqa: E402

GHOSTS = [
    "2016-12-30", "2017-11-10", "2017-12-29", "2018-12-31", "2019-12-31",
    "2020-12-31", "2021-12-31", "2022-12-30", "2023-12-29", "2024-12-31",
    "2025-01-24", "2025-12-31", "2026-05-01",
]

FILES = {
    "oecd_vintage": ROOT / "03_data/collect/store_clean/oecd_vintage.parquet",
    "fred": ROOT / "03_data/collect/store_clean/fred.parquet",
    "treasury_curve": ROOT / "03_data/collect/store_clean/treasury_curve.parquet",
    "mpc_calendar": ROOT / "01_research/bok-mpc-sentiment/data/interim/mpc_calendar_master.csv",
    "ecos_panel_daily": ROOT / "01_research/ecos-macro-hf/data/panel_daily.parquet",
    "crs_curated": ROOT / "03_data/masterdata/rates/krw-curve-rv-data-curated__infomax_crs.parquet",
    "crs_lane": ROOT / "03_data/krw-crs/out/crs_long.parquet",
    "macro_pit": ROOT / "03_data/krw-macro-vintage/out/macro_pit_monthly.csv",
}


def main() -> int:
    cal = xc.get_calendar("XKRX")
    print("=== ① XKRX 가 유령 날짜를 세션으로 보나 ===")
    hit = 0
    for d in GHOSTS:
        ts = pd.Timestamp(d)
        is_sess = cal.is_session(ts)
        hit += int(bool(is_sess))
        print(f"  {d}  XKRX session = {bool(is_sess)}")
    print(f"  ⇒ XKRX 로 자르면 {len(GHOSTS) - hit}/{len(GHOSTS)} 가 죽고 {hit} 가 남는다.")

    print("\n=== ① 유령 행 실측 (전일과 13개 IRS 열이 모두 같은 행) ===")
    cols = ["irs_6m", "irs_9m", "irs_1y", "irs_18m", "irs_2y", "irs_3y", "irs_4y",
            "irs_5y", "irs_6y", "irs_7y", "irs_8y", "irs_9y", "irs_10y"]
    df = query("SELECT irs_date, " + ", ".join(cols) + " FROM sim_portfolio.mkt_irs_close ORDER BY irs_date")
    df["irs_date"] = pd.to_datetime(df["irs_date"])
    same = (df[cols].shift(1) == df[cols]).all(axis=1) & df[cols].notna().all(axis=1)
    ghost_dates = df.loc[same, "irs_date"]
    in_sess = [d for d in ghost_dates if cal.is_session(pd.Timestamp(d))]
    print(f"  전일 복사 행: {int(same.sum())}")
    print(f"  그중 XKRX 세션인 것: {len(in_sess)}  -> {[str(pd.Timestamp(d).date()) for d in in_sess]}")

    print("\n=== ② 파일 존재 ===")
    for name, p in FILES.items():
        print(f"  {'OK  ' if p.exists() else 'MISS'} {name:18s} {p}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
