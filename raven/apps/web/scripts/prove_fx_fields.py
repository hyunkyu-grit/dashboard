# -*- coding: utf-8 -*-
"""`dump_fx_bbg.py` 가 **새로 더한 칸**이 참인가 — 심은 결함에 빨개지나. 2026-11-23.

    python scripts/prove_fx_fields.py

DB 를 안 때린다. 셈 함수(`month_anchors`·`monthly_changes`·`row_of`·`window_gate`)에
**손으로 지은 계열**을 넣고 답을 맞춘다 — 그리고 틀린 자료를 넣어 **게이트가 우는지** 본다.

★★★ 왜 이 모양인가: 이 리포에 pytest 배관이 없고(`find -name 'test_*.py'` → 0건),
  대신 `tools/prove_*.py` 가 **「심은 결함에 우는가」**를 세는 관례다. 초록은 아무것도
  증명하지 않으므로 **조용한 통과를 실패로 센다**(아래 `expect_raise`).
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import dump_fx_bbg as D  # noqa: E402

fails: list[str] = []


def ok(cond: bool, what: str, got: object = None) -> None:
    if cond:
        print(f"  OK  {what}")
    else:
        print(f"  NG  {what} — 받은 것 {got!r}")
        fails.append(what)


def expect_raise(fn, what: str) -> None:
    """심은 결함 — **울어야** 한다. 조용하면 자가 눈먼 것이다."""
    try:
        fn()
    except RuntimeError as e:
        print(f"  OK  {what} — 울었다: {str(e).splitlines()[0][:70]}")
        return
    print(f"  NG  {what} — **조용히 통과했다**")
    fails.append(what)


def pts(pairs: list[tuple[str, float | None]]) -> list[dict]:
    return [{"t": t, "v": v} for t, v in pairs]


print("── 1. month_anchors — 달마다 «그 달의 마지막 관측» ─────────────────────────")
#   달 끝을 달력으로 짓지 않는다: 1월은 30일이 마지막 관측이고 31일은 장이 안 섰다.
s = pts([("2026-01-02", 10.0), ("2026-01-30", 11.0),
         ("2026-02-02", 12.0), ("2026-02-27", 13.0),
         ("2026-03-02", 14.0)])
a = D.month_anchors(s)
ok([x["m"] for x in a] == ["2026-01", "2026-02", "2026-03"], "닻이 달마다 하나", a)
ok([x["t"] for x in a] == ["2026-01-30", "2026-02-27", "2026-03-02"],
   "닻은 그 달의 **마지막** 관측", [x["t"] for x in a])
ok(D.month_anchors(pts([("2026-01-02", None), ("2026-01-30", 11.0)]))[0]["v"] == 11.0,
   "빈 값은 닻이 안 된다", D.month_anchors(pts([("2026-01-02", None), ("2026-01-30", 11.0)])))
ok(D.month_anchors([]) == [], "빈 계열은 닻 0")

print("── 2. monthly_changes — 닻 열셋이면 변화 열둘 ──────────────────────────────")
#   2025-10 … 2026-11 = 닻 14 → 변화 13 → **마지막 열둘**만 남는다.
long = []
for i, (y, m) in enumerate([(2025, 10), (2025, 11), (2025, 12)]
                           + [(2026, k) for k in range(1, 12)]):
    long.append((f"{y}-{m:02d}-15", 100.0 + i))
mc = D.monthly_changes(pts(long))
ok(len(mc) == 12, "변화가 열둘", len(mc))
ok(mc[0]["m"] == "2025-12" and mc[-1]["m"] == "2026-11", "첫 칸·끝 칸의 달 이름",
   (mc[0]["m"], mc[-1]["m"]))
ok(mc[-1]["partial"] is True and all(not x["partial"] for x in mc[:-1]),
   "끝 달만 partial", [x["partial"] for x in mc])
#   첫 칸(2025-12)의 두 닻은 101 → 102 다(2025-10 이 100 이고 열셋이 잘려 나갔다)
#   ⇒ (102/101-1)x100 = 0.990099… → 0.99. **1.00 이 아니다** — 이 자를 처음 지을 때
#     「100 → 101」로 적었고 그 한 줄이 빨개져서 잘렸다는 것을 알았다(자가 운 자리다).
ok(mc[0]["pct"] == 0.99, "변화율 = (이 달 끝 / 전 달 끝 - 1) x 100", mc[0]["pct"])
ok(round((102.0 / 101.0 - 1) * 100, 2) == mc[0]["pct"], "손으로 센 값과 같다", mc[0]["pct"])
ok(D.monthly_changes(pts([("2026-01-02", 10.0)])) == [], "닻 하나면 변화 0")
#   ⚠ 분모가 0 이면 **못 잰 것**이다 — 무한이 아니다.
z = D.monthly_changes(pts([("2026-01-02", 0.0), ("2026-02-02", 5.0)]))
ok(len(z) == 1 and z[0]["pct"] is None, "분모 0 은 None", z)

print("── 3. row_of — 1W 는 5영업일 전, 범위는 250 에 묶여 있다 ───────────────────")
#   300영업일 계열. 값은 1..300 이라 창(290)을 늘려도 범위가 **250 창의 것**이어야 한다.
day = pts([(f"d{i:03d}", float(i)) for i in range(1, 301)])
r = D.row_of(day, "시험", "T", "단위")
ok(len(r["series"]) == D.WINDOW, f"series 가 창({D.WINDOW})만큼", len(r["series"]))
ok(r["prevWAt"] == "d295", "1W 닻이 5영업일 전(d300 → d295)", r["prevWAt"])
ok(r["abs1w"] == 5.0, "abs1w = 300 - 295 = 5", r["abs1w"])
ok(r["rangeWindow"] == D.RANGE_WINDOW == 250, "rangeWindow 가 250", r["rangeWindow"])
#   250 창이면 최솟값이 51 이다(300-250+1). 290 창이면 11 이 된다 — 그 차이가 요점이다.
ok(r["range"]["min"] == 51.0, "범위 최솟값이 **250 창**의 것(51)이고 290 창의 것(11)이 아니다",
   r["range"]["min"])
ok(r["chg1d"] == D.pct_change(300.0, 299.0), "1D 는 그대로", r["chg1d"])
e = D.row_of([], "빈", "E", "단위")
ok(e["chg1w"] is None and e["abs1w"] is None and e["monthly"] == [],
   "빈 계열은 새 칸도 비어 있다", {k: e[k] for k in ("chg1w", "abs1w", "monthly")})

print("── 4. window_gate — 심은 결함 둘에 우나 ───────────────────────────────────")


def fake(series: list[dict], monthly: list[dict] | None = None, obs: int = 999) -> dict:
    row = {"id": "F", "obs": obs, "series": series,
           "monthly": monthly if monthly is not None else [{"m": f"m{i}"} for i in range(12)]}
    return {"commodity": {"groups": [{"rows": [row]}]},
            "fx": {"pairs": {"rows": []}, "dollar": [], "crosses": [],
                   "krw": {"seoul": dict(row), "ny": dict(row)}}}


#   ⓐ 깨끗한 자료는 조용해야 한다(안 그러면 아래 둘이 증명이 아니다).
D.window_gate(fake(pts([("2026-01-02", 1.0)])))
print("  OK  깨끗한 자료에는 조용하다")
#   ⓑ 0 이하를 심는다 — WTI 2020-04-20 의 모양이다.
expect_raise(lambda: D.window_gate(fake(pts([("2020-04-20", -37.63)]))),
             "심은 결함 ① 창 안의 음수")
expect_raise(lambda: D.window_gate(fake(pts([("2026-01-02", 0.0)]))),
             "심은 결함 ① 창 안의 0")
#   ⓒ 월간 칸이 열하나다 — 창을 늘린 유일한 까닭이 헛일이 된 모양(250 창의 실측값).
expect_raise(lambda: D.window_gate(fake(pts([("2026-01-02", 1.0)]),
                                        monthly=[{"m": f"m{i}"} for i in range(11)])),
             "심은 결함 ② 월간이 열하나")
#   ⓓ 이력이 짧아 **원리상** 못 채우는 줄은 빼고 센다 — 「못 잰다」와 「고장」을 안 섞는다.
D.window_gate(fake(pts([("2026-01-02", 1.0)]), monthly=[], obs=30))
print("  OK  이력이 짧은 줄(obs 30)은 월간 미달로 안 센다")

print("── 5. 교차환율의 방향 ─────────────────────────────────────────────────────")
ok("EURUSD Curncy" in D.CROSS_MULTIPLY, "EURUSD 는 **곱하는** 다리")
ok("USDJPY Curncy" not in D.CROSS_MULTIPLY, "USDJPY 는 나누는 다리")
ok([c[0] for c in D.CROSSES] == ["JPYKRW", "EURKRW", "CNHKRW"], "교차 셋",
   [c[0] for c in D.CROSSES])
ok(any(p[0] == "USDCNH Curncy" for p in D.PAIRS), "USDCNH 가 PAIRS 에 있다 [D1]")
ok(not any(p[0] == "USDCNY Curncy" for p in D.PAIRS),
   "USDCNY 는 **안** 돌아왔다 — 「그 한 쌍만」")

print("── 6. 공유 달력 — 닻이 «날짜»다 ──────────────────────────────────────────")
import datetime as _dt  # noqa: E402


def bdays(n: int, start: str = "2025-01-01") -> list[str]:
    d, out = _dt.date.fromisoformat(start), []
    while len(out) < n:
        if d.weekday() < 5:
            out.append(d.isoformat())
        d += _dt.timedelta(days=1)
    return out


#   ★ **251일보다 길게** 짓는다 — 짧으면 1Y 가 `None` 이 되고 「못 쟀다」가 통과로 세어진다.
A_DAYS = bdays(320)
#   b 는 일곱 날마다 하루 쉰다 — 두 나라의 공휴일이 다른 모양.
B_DAYS = [d for i, d in enumerate(A_DAYS) if i % 7 != 3]
shared = D.shared_calendar([pts([(d, 1.0) for d in A_DAYS]),
                            pts([(d, 2.0) for d in B_DAYS])])
ok(shared == B_DAYS, "공유 달력 = 두 줄이 다 값을 가진 날", len(shared))
ok(len(shared) > 251, "시험 자료가 1Y 를 덮는다", len(shared))
ok(D.shared_calendar([]) == [], "빈 입력이면 빈 달력")

print("── 7. ★★★ 교차 = 다리의 **곱** — 네 지평 ─────────────────────────────────")
#   비율 계열이라 **차가 아니라 곱**이다:
#     나누는 다리  (1+c) = (1+a)/(1+b)
#     곱하는 다리  (1+c) = (1+a)(1+b)
#   차로 어림하면 큰 변화에서 어긋난다 — 그 어림이 이 리포가 한 번 틀린 자리다.
HOR = [("chg1d", 2), ("chg1w", 6), ("chg1m", 22), ("chg1y", 251)]


def make(days, f):
    return pts([(d, f(i)) for i, d in enumerate(days)])


def cross_ts(a_ts, b_ts, mult, multiply):
    am = {p["t"]: p["v"] for p in a_ts}
    bm = {p["t"]: p["v"] for p in b_ts}
    out = []
    for d in sorted(set(am) & set(bm)):
        v = am[d] * bm[d] if multiply else am[d] / bm[d]
        out.append({"t": d, "v": D.num(v * (mult or 1.0), 6)})
    return out


def check_cross(name, multiply, mult, cal, tag):
    #   비선형이어야 한다 — 선형이면 닻이 달라도 같은 수가 나와 심기가 조용해진다.
    a_ts = make(A_DAYS, lambda i: 1300.0 + i * 0.7 + (i % 13) * 4.0)
    b_ts = make(B_DAYS, lambda i: 150.0 + i * 0.05 + (i % 9) * 0.4)
    c_ts = cross_ts(a_ts, b_ts, mult, multiply)
    ra = D.row_of(a_ts, "a", "A", "u", cal=cal)
    rb = D.row_of(b_ts, "b", "B", "u", cal=cal)
    rc = D.row_of(c_ts, "c", "C", "u", cal=cal)
    seen = 0
    for h, _n in HOR:
        if None in (rc[h], ra[h], rb[h]):
            ok(False, f"{tag} {h}: 셋 중 하나가 비어 못 센다", (rc[h], ra[h], rb[h]))
            continue
        seen += 1
        x, y = 1 + ra[h] / 100.0, 1 + rb[h] / 100.0
        want = ((x * y if multiply else x / y) - 1) * 100.0
        ok(abs(rc[h] - want) <= 0.02,
           f"{tag} {h}: {rc[h]} = 다리로 낸 {round(want, 2)}", (rc[h], round(want, 2)))
    ok(seen == 4, f"{tag}: 네 지평을 다 셌다", seen)
    return ra, rb, rc


check_cross("나누기", False, 100.0, shared, "나누는 다리(엔원 꼴)")
check_cross("곱하기", True, None, shared, "곱하는 다리(유로원 꼴)")

print("── 8. 심은 결함 — 다리 하나만 제 달력이면 우나 ───────────────────────────")
a_ts = make(A_DAYS, lambda i: 1300.0 + i * 0.7 + (i % 13) * 4.0)
b_ts = make(B_DAYS, lambda i: 150.0 + i * 0.05 + (i % 9) * 0.4)
c_ts = cross_ts(a_ts, b_ts, 100.0, False)
#   ⚠ 심는 쪽은 **a** 다 — 공유 달력이 곧 `B_DAYS` 라 b 를 심으면 달력이 안 달라진다.
ra_bad = D.row_of(a_ts, "a", "A", "u")                     # cal 없음 = 제 달력
rb_ok = D.row_of(b_ts, "b", "B", "u", cal=shared)
rc_ok = D.row_of(c_ts, "c", "C", "u", cal=shared)
gaps = {}
for h, _n in HOR:
    if None in (rc_ok[h], ra_bad[h], rb_ok[h]):
        continue
    x, y = 1 + ra_bad[h] / 100.0, 1 + rb_ok[h] / 100.0
    gaps[h] = round(rc_ok[h] - ((x / y - 1) * 100.0), 2)
ok(len(gaps) == 4, "네 지평을 다 셌다(하나라도 비면 증명이 아니다)", gaps)
ok(any(abs(v) > 0.02 for v in gaps.values()),
   "심은 결함: 다리 하나만 제 달력 ⇒ **곱 항등식이 깨진다**", gaps)
ok(ra_bad["anchors"]["d1y"] != rb_ok["anchors"]["d1y"], "심은 쪽은 닻부터 다르다",
   (ra_bad["anchors"]["d1y"], rb_ok["anchors"]["d1y"]))

print()
print(f"{'✗ 빨강 ' + str(len(fails)) if fails else '✓ 전부 통과'}")
for f in fails:
    print(f"  - {f}")
sys.exit(1 if fails else 0)
