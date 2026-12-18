"""원천 단위 대사 — 두 조사가 `credit_matrix` 를 「%」와 「소수」로 달리 적었다.

둘 중 하나가 틀렸고, 틀린 쪽으로 코드를 쓰면 100배 틀어진다. 그래서 눈으로 본다.
경로는 코드에서 조립한다(셸 히어독에 역슬래시 경로를 넣으면 `\03` 이 제어문자로
접힌다 — 규칙 #4).
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path("C:/Users/<user>/Desktop/Assistant/Project")
sys.path.insert(0, str(ROOT / "03_data" / "collect"))

from dbro import query  # noqa: E402

QUERIES = {
    "credit_matrix KTB (단위?)":
        "SELECT bas_dt, rt_1y, rt_3y, rt_10y, rt_30y "
        "FROM sim_portfolio.credit_matrix WHERE bond_type='KTB' "
        "ORDER BY bas_dt DESC LIMIT 3",
    "mkt_irs_close (단위?)":
        "SELECT irs_date, irs_1y, irs_3y, irs_10y, cd_rate, call_rate "
        "FROM sim_portfolio.mkt_irs_close ORDER BY irs_date DESC LIMIT 3",
    "futures 3Y":
        "SELECT 일자, 종가, 선물내재수익률, 저평가, 수정듀레이션 "
        "FROM infomax.daily_ktb_price ORDER BY 일자 DESC LIMIT 2",
    "futures 10Y":
        "SELECT 일자, 종가, 선물내재수익률, 저평가, 수정듀레이션 "
        "FROM infomax.daily_lktb_price ORDER BY 일자 DESC LIMIT 2",
    "credit_matrix bond_type 목록":
        "SELECT bond_type, COUNT(*) n, MIN(bas_dt) a, MAX(bas_dt) b "
        "FROM sim_portfolio.credit_matrix GROUP BY bond_type ORDER BY n DESC",
}


def main() -> int:
    for title, sql in QUERIES.items():
        print(f"=== {title} ===")
        df = query(sql)
        print(df.to_string(index=False) if df is not None and not df.empty else "   (없음)")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
