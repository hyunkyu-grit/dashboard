"""적재층 연기시험 — 「존재 확인」이 아니라 «불러보기»로 검증한다.

(경로 이동 때 배운 것: `grep` 이 아니라 import 연기시험이 죽은 참조를 잡았다.)
"""

from __future__ import annotations

import sys
from pathlib import Path

LANE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LANE))

import loaders as L  # noqa: E402


def main() -> int:
    print("=== DB 계열 ===")
    for fn, args in [(L.load_ktb_cash, ()), (L.load_irs, ()), (L.load_funding, ()),
                     (L.load_futures, ("3y",)), (L.load_futures, ("10y",))]:
        try:
            df, rep = fn(*args)
            print("  " + rep.line())
            if rep.dropped_copy_rows:
                print(f"      copy-rows cut: {rep.dropped_copy_rows}")
            if rep.zeros_to_nan:
                print(f"      zeros->NaN: {rep.zeros_to_nan}")
            print(f"      cols: {list(df.columns)}")
        except Exception as e:
            print(f"  FAIL {fn.__name__}{args}: {type(e).__name__}: {e}")

    print("\n=== 크레딧 커브 (가용성) ===")
    for bt in ("BD", "KDB", "SPB", "CB4", "MSB"):
        try:
            df, rep = L.load_credit_curve(bt)
            nn = df.notna().sum().to_dict()
            print(f"  {bt:5s} {rep.start}..{rep.end} rows {rep.rows}  zeros->NaN {rep.zeros_to_nan}")
            print(f"        non-null by tenor: {nn}")
        except Exception as e:
            print(f"  FAIL {bt}: {type(e).__name__}: {e}")

    print("\n=== 파일 계열 ===")
    for fn, args in [(L.load_crs, ()), (L.load_fincond, ()),
                     (L.load_fred, ("DGS10", "ust10y")), (L.load_fred, ("DEXKOUS", "usdkrw_fred"))]:
        try:
            df, rep = fn(*args)
            print("  " + rep.line())
            print(f"      cols: {list(df.columns)[:14]}")
        except Exception as e:
            print(f"  FAIL {fn.__name__}{args}: {type(e).__name__}: {e}")

    print("\n=== 매크로 빈티지 (PIT) ===")
    for measure in ("CP", "EX"):
        try:
            p = L.pit_yoy_from_vintage(measure)
            print(f"  {measure}: rows {len(p)}  available_from {p['available_from'].min().date()}"
                  f"..{p['available_from'].max().date()}  latest_period {p['latest_period'].iloc[-1]}")
            print(f"      tail yoy: {[round(x, 4) for x in p['yoy'].tail(3)]}")
        except Exception as e:
            print(f"  FAIL {measure}: {type(e).__name__}: {e}")

    print("\n=== 금통위 ===")
    try:
        m = L.load_mpc()
        print(f"  rows {len(m)}  {m['date'].min().date()}..{m['date'].max().date()}")
        print(f"  cols {list(m.columns)}")
        print(m.tail(4).to_string(index=False))
    except Exception as e:
        print(f"  FAIL mpc: {type(e).__name__}: {e}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
