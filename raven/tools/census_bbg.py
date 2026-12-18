"""`bbg_data.timeseries` 전수 — 무엇이 있고 언제까지 사는가.

    uv run tools/census_bbg.py            # 범주별 요약
    uv run tools/census_bbg.py --all      # 계열 247개 전부
    uv run tools/census_bbg.py --find 유가 # 이름·범주로 찾기

왜 있나 — 2026-11-02 에 **세 세션이 각각 「자료가 없다」고 적었고 셋 다 틀렸다.**
매크로는 `store_clean/fred.parquet`(22계열)만 보고 「FRED 에 유가 0 ⇒ 원자재 못 그림」이라
했고, 트리맵은 「GDP 없음」, FX 는 「서울 종가 없음」이라 했다. 그런데 이 창고에
**247계열이 2020-01-01 부터 오늘까지** 살아 있고 WTI·Brent·USDKRW·Fed Funds 선물이 다 있다.

★ 뿌리는 **「한 창고만 보고 없다고 적은 것」**이다. 그래서 창고 전체를 한 번에 보여 주는
도구를 둔다 — 다음 사람이 「없다」를 적기 전에 여기부터 보게.

⚠ `inserted_at` 은 UTC 이고 `trade_date` 가 하루 뒤처질 수 있다(채우는 작업이 그렇다).
  「오늘 자료가 없다」와 「아직 안 들어왔다」는 다른 말이다.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

COLLECT = Path(r"C:\Users\<user>\Desktop\Assistant\Project\03_data\collect")
sys.path.insert(0, str(COLLECT))

from dbro import query  # noqa: E402

TABLE = "bbg_data.timeseries"


def show(df, empty: str = "(없음)") -> None:
    """⚠ `query()` 는 **DataFrame** 을 돌려준다. `if df:` 로 쓰면 「진리값이 모호」로 죽는다."""
    print(df.to_string(index=False) if df is not None and not df.empty else f"   {empty}")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="계열 전부")
    ap.add_argument("--find", metavar="낱말", help="ticker·category·item 에서 찾는다")
    a = ap.parse_args(argv)

    head = query(
        f"SELECT COUNT(DISTINCT ticker) AS 계열, COUNT(*) AS 행, "
        f"MIN(trade_date) AS 처음, MAX(trade_date) AS 끝 FROM {TABLE}"
    )
    print(f"=== {TABLE} ===")
    show(head)

    if a.find:
        w = a.find.replace("'", "")
        print(f"\n=== 「{w}」 로 찾기 ===")
        show(
            query(
                f"SELECT category, item, ticker, COUNT(*) AS n, "
                f"MIN(trade_date) AS 처음, MAX(trade_date) AS 끝 FROM {TABLE} "
                f"WHERE ticker LIKE '%{w}%' OR category LIKE '%{w}%' OR item LIKE '%{w}%' "
                f"GROUP BY category, item, ticker ORDER BY n DESC LIMIT 60"
            ),
            "찾은 것 없음 — 이름이 다를 수 있으니 `--all` 로 훑어 보라",
        )
        return 0

    print("\n=== 범주별 ===")
    show(
        query(
            f"SELECT category AS 범주, COUNT(DISTINCT ticker) AS 계열, COUNT(*) AS 행, "
            f"MAX(trade_date) AS 끝 FROM {TABLE} GROUP BY category ORDER BY 계열 DESC"
        )
    )

    if a.all:
        print("\n=== 계열 전부 ===")
        show(
            query(
                f"SELECT category AS 범주, ticker, COUNT(*) AS n, "
                f"MIN(trade_date) AS 처음, MAX(trade_date) AS 끝 FROM {TABLE} "
                f"GROUP BY category, ticker ORDER BY category, ticker"
            )
        )
    else:
        print("\n(계열 전부를 보려면 `--all`, 찾으려면 `--find <낱말>`)")

    # 뒤처짐 — 「오늘 없다」와 「아직 안 들어왔다」를 가른다
    print("\n=== 가장 뒤처진 범주 다섯 ===")
    show(
        query(
            f"SELECT category AS 범주, MAX(trade_date) AS 끝, "
            f"DATEDIFF(CURDATE(), MAX(trade_date)) AS 며칠전 FROM {TABLE} "
            f"GROUP BY category ORDER BY 며칠전 DESC LIMIT 5"
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
