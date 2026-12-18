"""패널 인덱스에 중복 날짜가 있다 — 어느 원천인가.

`credit_matrix` 는 **읽는 중에도 써지는** 표다(조사가 한 세션 안에서 행수가
20,100 -> 20,112 로 바뀌는 것을 봤다). (bas_dt, bond_type) 중복이 있으면
날짜가 겹친다. 어느 적재기가 범인인지 세고 간다.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import loaders as L  # noqa: E402


def check(name, df):
    idx = pd.DatetimeIndex(df.index)
    dup = idx[idx.duplicated(keep=False)]
    flag = "DUP" if len(dup) else "ok "
    print(f"  {flag} {name:14s} rows {len(df):6d} unique {idx.nunique():6d} "
          f"dup-rows {len(dup)}")
    if len(dup):
        print(f"       dates: {sorted({str(d.date()) for d in dup})[:10]}")


def main() -> int:
    print("=== 적재기별 중복 날짜 ===")
    for fn, args, nm in [(L.load_ktb_cash, (), "ktb_cash"),
                         (L.load_irs, (), "irs"),
                         (L.load_funding, (), "funding"),
                         (L.load_futures, ("3y",), "fut3y"),
                         (L.load_futures, ("10y",), "fut10y"),
                         (L.load_crs, (), "crs")]:
        df, _ = fn(*args)
        check(nm, df)
    for bt in ("BD", "KDB", "SPB", "CARD", "OFB", "CB1", "CB4"):
        df, _ = L.load_credit_curve(bt)
        check(f"credit_{bt}", df)

    print("\n=== 원천에서 직접: (bas_dt, bond_type) 중복 ===")
    q = L._query(
        "SELECT bas_dt, bond_type, COUNT(*) n FROM sim_portfolio.credit_matrix "
        "GROUP BY bas_dt, bond_type HAVING COUNT(*) > 1 ORDER BY bas_dt DESC LIMIT 20")
    print(q.to_string(index=False) if not q.empty else "   (없음)")

    print("\n=== 원천에서 직접: irs_date 중복 ===")
    q2 = L._query("SELECT irs_date, COUNT(*) n FROM sim_portfolio.mkt_irs_close "
                  "GROUP BY irs_date HAVING COUNT(*) > 1 ORDER BY irs_date DESC LIMIT 20")
    print(q2.to_string(index=False) if not q2.empty else "   (없음)")

    print("\n=== 원천에서 직접: 선물 일자 중복 ===")
    for tbl in ("infomax.daily_ktb_price", "infomax.daily_lktb_price"):
        q3 = L._query(f"SELECT 일자, COUNT(*) n FROM {tbl} "
                      f"GROUP BY 일자 HAVING COUNT(*) > 1 ORDER BY 일자 DESC LIMIT 10")
        print(f"  {tbl}: " + ("none" if q3.empty else q3.to_string(index=False)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
