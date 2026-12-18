# -*- coding: utf-8 -*-
"""`dump_fx_funding.py` — 셈이 참인가 · **심은 결함에 게이트가 우나**. 2026-11-23.

    python scripts/prove_fx_funding.py

DB 를 안 때린다. `business_days`·`to_bp`·`monthly_bp`·`spread_row`·`gate` 에 손으로 지은
자료를 넣는다. ★★★ 초록은 아무것도 증명하지 않으므로 **게이트 넷을 하나씩 심어** 본다.
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import dump_fx_funding as F  # noqa: E402

fails: list[str] = []


def ok(cond: bool, what: str, got: object = None) -> None:
    print(f"  {'OK ' if cond else 'NG '} {what}" + ("" if cond else f" — 받은 것 {got!r}"))
    if not cond:
        fails.append(what)


def expect_raise(fn, what: str) -> None:
    try:
        fn()
    except RuntimeError as e:
        print(f"  OK  {what} — 울었다: {str(e).splitlines()[0][:72]}")
        return
    print(f"  NG  {what} — **조용히 통과했다**")
    fails.append(what)


def pts(pairs) -> list[dict]:
    return [{"t": t, "v": v} for t, v in pairs]


print("── 1. business_days — `stale.ts` 와 같은 자여야 한다 ───────────────────────")
#   금요일 치를 화요일에 보는 것은 **2영업일**이라 통과한다(문턱이 2)。
ok(F.business_days("2026-11-20", "2026-11-24") == 2, "금(11-20) → 화(11-24) = 2영업일",
   F.business_days("2026-11-20", "2026-11-24"))
ok(F.business_days("2026-11-20", "2026-11-25") == 3, "금 → 수 = 3영업일(문턱 초과)",
   F.business_days("2026-11-20", "2026-11-25"))
ok(F.business_days("2026-11-20", "2026-11-23") == 1, "금 → 월 = 1영업일(주말을 안 센다)",
   F.business_days("2026-11-20", "2026-11-23"))
ok(F.business_days("2026-11-20", "2026-11-20") == 0, "같은 날은 0")
ok(F.business_days("2026-11-24", "2026-11-20") == 0, "거꾸로면 0(음수가 아니다)")
ok(F.STALE_PERIODS == 2, "문턱이 `stale.ts::STALE_PERIODS` 와 같은 2", F.STALE_PERIODS)

print("── 2. to_bp — `%` 는 x100, `bp` 는 그대로 ──────────────────────────────────")
ok(F.to_bp(3.305, 4.2248, "%") == -92.0, "(3.305-4.2248)x100 = -91.98 → -92.0",
   F.to_bp(3.305, 4.2248, "%"))
ok(F.to_bp(40.75, 39.25, "bp") == 1.5, "bp 줄은 그대로 뺀다", F.to_bp(40.75, 39.25, "bp"))
ok(F.to_bp(None, 1.0, "%") is None and F.to_bp(1.0, None, "%") is None,
   "한쪽이 없으면 **전체가 없다**(0 이 아니다)")

print("── 3. monthly_bp — bp 차이고 백분율이 아니다 ───────────────────────────────")
#   0 을 지나는 스프레드: -5bp → +5bp. **차는 +10bp** 이고 백분율이면 -200% 가 된다.
mb = F.monthly_bp(pts([("2026-09-30", -5.0), ("2026-10-30", 5.0)]), "bp")
ok(len(mb) == 1 and mb[0]["bp"] == 10.0,
   "0 을 지나는 스프레드에서 +10bp (백분율이면 부호가 뒤집힌다)", mb)
long = [(f"2026-{m:02d}-15", float(m)) for m in range(1, 13)]
mb2 = F.monthly_bp(pts([("2025-12-15", 0.0)] + long), "%")
ok(len(mb2) == F.MONTHS, f"마지막 {F.MONTHS} 칸만", len(mb2))
ok(mb2[-1]["partial"] is True and mb2[0]["partial"] is False, "끝 달만 partial",
   [x["partial"] for x in mb2])
ok(mb2[-1]["bp"] == 100.0, "`%` 줄의 월간도 bp (12.0-11.0)x100 = 100bp", mb2[-1]["bp"])

print("── 4. spread_row — **날짜 교집합에서만** ───────────────────────────────────")
a = pts([("2026-11-18", 3.263), ("2026-11-19", 3.293), ("2026-11-20", 3.305)])
b = pts([("2026-11-19", 4.2415), ("2026-11-20", 4.2248)])   # 11-18 이 **없다**
r = F.spread_row("msb-ust-3m", a, b, "%", "%", "MSB 3M", "UST 3M", "2026-11-23")
ok(r["overlapDays"] == 2, "한쪽만 있는 날(11-18)을 버린다", r["overlapDays"])
ok([p["t"] for p in r["series"]] == ["2026-11-19", "2026-11-20"], "교집합의 날짜만",
   [p["t"] for p in r["series"]])
ok(r["level"] == -92.0, "수준 = (3.305-4.2248)x100", r["level"])
ok(r["d1"] == 2.9, "1D = -92.0 - -94.9 = 2.9", r["d1"])
ok(r["unit"] == "bp" and r["good"] == "none", "차 줄은 bp 이고 **색이 없다**",
   (r["unit"], r["good"]))
#   부동소수 꼬리 — 두 쪽을 따로 반올림해 빼면 `-90.40000000000003` 이 나왔던 자리다.
r2 = F.spread_row("msb-ust-1y", pts([("2026-11-20", 3.579)]),
                  pts([("2026-11-20", 4.4831)]), "%", "%", "a", "b", "2026-11-23")
ok(r2["level"] == -90.4, "마지막에 한 번만 반올림한다(-90.40000000000003 이 아니다)",
   r2["level"])

print("── 5. 낡음을 **수로** 넘긴다 ───────────────────────────────────────────────")
fresh = F.row_of("msb-3m", pts([("2026-11-20", 3.305)]), "s", "2026-11-23")
old = F.row_of("crs-1y", pts([("2026-09-01", 3.945)]), "s", "2026-11-23")
ok(fresh["stale"] is False and fresh["staleText"] == "", "1영업일은 낡지 않았다",
   (fresh["staleBusinessDays"], fresh["staleText"]))
ok(old["stale"] is True and old["staleText"] == "기준일 2026-09-01",
   "59영업일은 낡았고 글자가 기준일이다", (old["staleBusinessDays"], old["staleText"]))
ok(old["level"] == 3.945, "★ 덤프는 **값을 지우지 않는다** — 안 그리는 것은 화면의 일이다",
   old["level"])
empty = F.row_of("basis-1y", [], "s", "2026-11-23")
ok(empty["level"] is None and empty["range1y"] is None and empty["monthly"] == [],
   "빈 계열은 「없다」를 그대로 적는다")

print("── 6. row_of 의 범위는 250 창 · 변화는 bp ──────────────────────────────────")
day = pts([(f"2026-{1 + i // 25:02d}-{1 + i % 25:02d}", 1.0 + i * 0.001)
           for i in range(290)])
rr = F.row_of("msb-1y", day, "s", "2026-11-23")
ok(rr["rangeWindow"] == F.RANGE_WINDOW == 250, "rangeWindow 250", rr["rangeWindow"])
ok(len(rr["series"]) == F.WINDOW == 290, "series 290", len(rr["series"]))
#   250 창의 최솟값은 41번째 점(1+40*0.001 = 1.04) 이고 290 창의 것(1.0)이 아니다.
ok(abs(rr["range1y"]["min"] - 1.04) < 1e-6,
   "범위 최솟값이 **250 창**의 것(1.04)이고 290 창의 것(1.00)이 아니다", rr["range1y"]["min"])
ok(rr["d1"] == 0.1, "1D = 0.001%p = 0.1bp", rr["d1"])

print("── 7. 게이트 — 심은 결함 넷에 우나 ────────────────────────────────────────")


def base_rows() -> list[dict]:
    out = []
    for rid, _l, _g, unit, _d, _good in F.SPEC:
        lv = 3.5 if unit == "%" else -90.0
        out.append({"id": rid, "unit": unit, "level": lv, "asof": "2026-11-20",
                    "obs": 500, "stale": False,
                    "monthly": [{"m": f"m{i}"} for i in range(F.MONTHS)]})
    return out


def wrap(rows: list[dict]) -> dict:
    return {"rows": rows, "groups": F.GROUPS}


F.gate(wrap(base_rows()))
print("  OK  깨끗한 자료에는 조용하다")

bad = base_rows()[:-1]
expect_raise(lambda: F.gate(wrap(bad)), "심은 결함 ① 줄 하나가 사라졌다")

bad2 = base_rows()
bad2[0], bad2[1] = bad2[1], bad2[0]
expect_raise(lambda: F.gate(wrap(bad2)), "심은 결함 ① 줄 순서가 뒤집혔다")

bad3 = base_rows()
#   교집합 기준일이 다리보다 **늦다** = 다른 날의 두 다리를 뺐다는 뜻이다.
bad3[6]["legs"] = [{"src": "a", "asof": "2026-11-13"}, {"src": "b", "asof": "2026-11-20"}]
expect_raise(lambda: F.gate(wrap(bad3)), "심은 결함 ② 다른 날의 두 다리")

bad4 = base_rows()
bad4[0]["monthly"] = [{"m": f"m{i}"} for i in range(11)]
expect_raise(lambda: F.gate(wrap(bad4)), "심은 결함 ③ 월간이 열하나")

bad5 = base_rows()
bad5[0]["level"] = 330.5          # bp 를 % 칸에 넣은 모양 — 100배
expect_raise(lambda: F.gate(wrap(bad5)), "심은 결함 ④ `%` 줄에 bp 를 넣었다")

#   낡은 줄은 월간 미달로 안 센다 — 「못 잰다」와 「고장」을 안 섞는다.
ok6 = base_rows()
ok6[8]["stale"] = True
ok6[8]["monthly"] = []
F.gate(wrap(ok6))
print("  OK  낡은 줄은 월간 미달로 안 센다")

print("── 9. 공유 달력 — 닻이 «날짜»다 ───────────────────────────────────────────")
import datetime as _dt  # noqa: E402

#   ★ 자료를 **251일보다 길게** 짓는다. 짧으면 1Y 가 `None` 이 되고, 그러면 이 자가
#     「못 쟀다」를 「통과」로 세게 된다 — 이 리포의 단골 결함이다(처음에 그렇게 썼다).
def bdays(n: int, start_: str = "2025-01-01") -> list[str]:
    d, out = _dt.date.fromisoformat(start_), []
    while len(out) < n:
        if d.weekday() < 5:
            out.append(d.isoformat())
        d += _dt.timedelta(days=1)
    return out


days_a = bdays(320)
#   b 는 **일곱 날마다 하루를 쉰다** — 두 나라의 공휴일이 다른 모양이다.
days_b = [d for i, d in enumerate(days_a) if i % 7 != 3]
cal = F.shared_calendar([pts([(d, 1.0) for d in days_a]),
                         pts([(d, 2.0) for d in days_b])])
ok(cal == days_b, "공유 달력 = 두 줄이 다 값을 가진 날", len(cal))
ok(len(cal) > 251, "시험 자료가 1Y 를 덮는다(안 덮으면 이 절이 뜻이 없다)", len(cal))
ok(F.shared_calendar([]) == [], "빈 입력이면 빈 달력")
ok(F.shared_calendar([pts([("2026-01-02", None)]), pts([("2026-01-02", 1.0)])]) == [],
   "값이 없는 날은 달력에 안 든다")

#   ⚠ **선형이면 안 된다** — 한 칸의 변화가 늘 같아서 닻이 달라도 같은 수가 나오고,
#     그러면 심은 결함이 조용히 통과한다(처음에 그렇게 썼고 자가 잡았다).
a_ts = pts([(d, 3.0 + i * 0.01 + (i % 11) * 0.03) for i, d in enumerate(days_a)])
b_ts = pts([(d, 4.0 + i * 0.005) for i, d in enumerate(days_b)])
ra_own = F.row_of("msb-3m", a_ts, "s", "2026-12-31")
rb_own = F.row_of("ust-3m", b_ts, "s", "2026-12-31")
ok(ra_own["anchors"]["d1y"] != rb_own["anchors"]["d1y"],
   "달력이 다르면 **제 달력 닻**이 어긋난다 — 이것이 2026-11-24 의 결함",
   (ra_own["anchors"]["d1y"], rb_own["anchors"]["d1y"]))
ra = F.row_of("msb-3m", a_ts, "s", "2026-12-31", cal=cal)
rb = F.row_of("ust-3m", b_ts, "s", "2026-12-31", cal=cal)
ok(ra["anchors"] == rb["anchors"], "공유 달력을 주면 **네 닻이 다 같다**",
   (ra["anchors"], rb["anchors"]))

print("── 10. ★★★ 스프레드 = 다리의 차 — 네 지평 · 두 테너 ──────────────────────")


def identity(sp, a, b, tag):
    """모든 지평에서 `스프레드 = a − b` 인가. 한 자리 반올림이라 0.15 안이면 같다."""
    for h in ("d1", "d1w", "d1m", "d1y"):
        if sp[h] is None or a[h] is None or b[h] is None:
            #   ★ **「못 쟀다」는 통과가 아니다** — 빨강으로 센다.
            ok(False, f"{tag} {h}: 셋 중 하나가 비어 못 센다", (sp[h], a[h], b[h]))
            continue
        ok(abs(sp[h] - (a[h] - b[h])) <= 0.15,
           f"{tag} {h}: {sp[h]} = {a[h]} - {b[h]}", (sp[h], round(a[h] - b[h], 1)))
    sm = {m["m"]: m["bp"] for m in sp["monthly"]}
    am = {m["m"]: m["bp"] for m in a["monthly"]}
    bm = {m["m"]: m["bp"] for m in b["monthly"]}
    ok(len(sm) == F.MONTHS, f"{tag} 월간이 {F.MONTHS}칸", len(sm))
    bad = [k for k in sm if None not in (sm[k], am.get(k), bm.get(k))
           and abs(sm[k] - (am[k] - bm[k])) > 0.15]
    ok(not bad, f"{tag} monthly {len(sm)}칸이 전부 다리의 차", bad[:3])


for tenor, a_id, b_id, s_id in (("3M", "msb-3m", "ust-3m", "msb-ust-3m"),
                                ("1Y", "msb-1y", "ust-1y", "msb-ust-1y")):
    ia = F.row_of(a_id, a_ts, "s", "2026-12-31", cal=cal)
    ib = F.row_of(b_id, b_ts, "s", "2026-12-31", cal=cal)
    isp = F.spread_row(s_id, a_ts, b_ts, "%", "%", "a", "b", "2026-12-31", cal=cal)
    identity(isp, ia, ib, f"{tenor} 손으로 지은 자료")

#   실제 덤프에서도 — 파일이 있으면.
import json  # noqa: E402

DUMP = HERE.parent / "public" / "data" / "fx_funding.json"
if DUMP.exists():
    rows = {r["id"]: r for r in json.loads(DUMP.read_text(encoding="utf-8"))["rows"]}
    for a_id, b_id, s_id in (("msb-3m", "ust-3m", "msb-ust-3m"),
                             ("msb-1y", "ust-1y", "msb-ust-1y")):
        identity(rows[s_id], rows[a_id], rows[b_id], f"덤프 {s_id}")
    live = [r for r in rows.values() if not r["stale"] and r.get("anchors")]
    ok(len(live) >= 8, "덤프에 살아 있는 줄이 여덟 이상(셀 대상이 비면 증명이 아니다)",
       len(live))
    for h in ("d1", "d1w", "d1m", "d1y"):
        seen = {r["anchors"][h] for r in live}
        ok(len(seen) == 1, f"덤프: 살아 있는 줄의 {h} 닻이 하나", sorted(seen))
else:
    ok(False, "덤프를 못 읽었다 — **못 쟀다는 통과가 아니다**", str(DUMP))

print("── 11. 심은 결함 — 닻을 어긋내면 우나 ─────────────────────────────────────")
#   ⚠ 심는 쪽은 **a** 다 — 공유 달력이 곧 `days_b` 라서 b 를 심으면 달력이 안 달라진다
#     (처음에 b 를 심었고 조용히 통과했다. 「심었는데 안 운다」가 더 나쁜 결함이다).
ra_bad = F.row_of("msb-1y", a_ts, "s", "2026-12-31")              # cal 없음
rb_ok = F.row_of("ust-1y", b_ts, "s", "2026-12-31", cal=cal)
rs_ok = F.spread_row("msb-ust-1y", a_ts, b_ts, "%", "%", "a", "b", "2026-12-31", cal=cal)
gaps = {h: round(rs_ok[h] - (ra_bad[h] - rb_ok[h]), 1)
        for h in ("d1", "d1w", "d1m", "d1y")
        if None not in (rs_ok[h], ra_bad[h], rb_ok[h])}
ok(len(gaps) == 4, "네 지평을 다 셌다(하나라도 비면 증명이 아니다)", gaps)
ok(any(abs(v) > 0.15 for v in gaps.values()),
   "심은 결함: 다리 하나만 제 달력 ⇒ **항등식이 깨진다**", gaps)
ok(ra_bad["anchors"]["d1y"] != rb_ok["anchors"]["d1y"], "심은 쪽은 닻부터 다르다",
   (ra_bad["anchors"]["d1y"], rb_ok["anchors"]["d1y"]))

#   게이트도 그 자료에 울어야 한다 — **항등식 쪽**이 울어야 한다(줄 수·단위가 아니라).
def ident_rows(d1y_ust: float) -> dict:
    """항등식만 보게 지은 자료. `ust-1y` 의 1Y 만 흔들면 그 칸이 울어야 한다."""
    an = {"d1": "2026-11-20", "d1w": "2026-11-16",
          "d1m": "2026-10-23", "d1y": "2025-11-14"}
    out = []
    for rid, _l, _g, unit, _d, _good in F.SPEC:
        base = {"id": rid, "unit": unit, "level": 3.5 if unit == "%" else -90.0,
                "asof": "2026-11-23", "obs": 500, "stale": False, "anchors": dict(an),
                "monthly": [{"m": f"2026-{i + 1:02d}", "bp": 0.0}
                            for i in range(F.MONTHS)],
                "d1": 0.0, "d1w": 0.0, "d1m": 0.0, "d1y": 0.0}
        out.append(base)
    by = {r["id"]: r for r in out}
    #   다리와 스프레드를 **맞게** 채운다: msb 100 − ust X = 스프레드.
    by["msb-1y"]["d1y"] = 100.0
    by["ust-1y"]["d1y"] = d1y_ust
    by["msb-ust-1y"]["d1y"] = 100.0 - 80.0        # 스프레드는 ust=80 을 가정하고 적었다
    return {"rows": out, "groups": F.GROUPS}


F.gate(ident_rows(80.0))
print("  OK  항등식이 맞는 자료에는 조용하다")
expect_raise(lambda: F.gate(ident_rows(70.0)),
             "심은 결함 ⑤ 다리 하나의 1Y 를 10bp 흔들었다 ⇒ 항등식이 운다")

#   닻이 줄마다 다른 모양도 울어야 한다.
def anchor_rows() -> dict:
    d = ident_rows(80.0)
    d["rows"][3]["anchors"]["d1y"] = "2025-12-05"      # ust-1y 만 다른 날
    return d


expect_raise(lambda: F.gate(anchor_rows()),
             "심은 결함 ⑥ 한 줄만 다른 1Y 닻 ⇒ 운다")

print("── 8. 사전 ─────────────────────────────────────────────────────────────────")
#   ★ 2026-11-30 [R-9b] **열둘 → 열다섯.** [OWNER 2026-11-25 #10] 이 물은
#     `KTB 3Y - UST 3Y` 가 들어왔다 — 다리 둘(`ktb-3y`·`ust-3y`)과 그 차
#     (`ktb-ust-3y`). 수를 손으로 적는 자리라 **줄이 늘면 여기도 늘어야** 한다.
#   ⚠ 그래서 이 자가 그 줄을 **이름과 차례로** 센다 — 수만 세면 이름이 바뀌어도
#     조용하다.
ok(len(F.SPEC) == 15, "줄 열다섯", len(F.SPEC))
ok([s[0] for s in F.SPEC if s[2] == "short"] ==
   ["msb-3m", "msb-1y", "ust-3m", "ust-1y", "kofr-3m", "kofr-1y",
    "msb-ust-3m", "msb-ust-1y", "ktb-3y", "ust-3y", "ktb-ust-3y"],
   "Short-end 열하나의 순서")
ok([s[0] for s in F.SPEC if s[2] == "funding"] ==
   ["crs-1y", "crs-3y", "basis-1y", "basis-3y"], "Funding 넷의 순서")
#   ⚠ `ktb-ust-3y` 는 `startswith("ktb")` 에 걸린다 — **차는 색이 없다**. 그래서
#     금리 쪽 고르개에서 그 줄을 뺀다(안 빼면 참인 설정을 틀렸다고 센다).
ok(all(s[5] == "down" for s in F.SPEC
       if s[0].startswith(("msb-3", "msb-1", "ust", "kofr", "ktb-3"))),
   "단기 금리 여덟은 내리면 초록(`down`)")
ok(all(s[5] == "none" for s in F.SPEC
       if s[0].startswith(("msb-ust", "ktb-ust", "crs", "basis"))),
   "차·자금 일곱은 **색 없음**")
ok(F.WINDOW == 290 and F.RANGE_WINDOW == 250,
   "창·범위 창이 `dump_fx_bbg` 와 같은 수", (F.WINDOW, F.RANGE_WINDOW))
ok({a["id"] for a in F.ABSENT} ==
   {"ndf-1m", "swap-rate", "arb-incentive", "korea-cds-5y", "usdkrw-ohlc"},
   "없는 것 다섯이 적혀 있다", sorted(a["id"] for a in F.ABSENT))
ok(all(a.get("unlock") for a in F.ABSENT),
   "없는 것마다 **무엇이 있으면 열리나**가 적혀 있다")

print()
print("✗ 빨강 " + str(len(fails)) if fails else "✓ 전부 통과")
for f in fails:
    print(f"  - {f}")
sys.exit(1 if fails else 0)
