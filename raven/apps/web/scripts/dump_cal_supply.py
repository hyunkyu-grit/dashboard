"""CALENDAR 발행·만기 — 섹터별 공급(발행·만기·순발행·잔액) → `public/data/cal_supply.json`.

    python scripts/dump_cal_supply.py            # 찍어만 본다
    python scripts/dump_cal_supply.py --write    # 파일을 쓴다

[OWNER 2026-11-26 D4] 「Credit supply (credit_supply_daily: issuance, maturities, net,
outstanding) -> FLOW or CALENDAR, **your recommendation**」.

── ★★★ 추천: **CALENDAR** 다. 까닭은 표가 앞날을 든다는 것 ─────────────────────
실측 2026-11-26 `infomax_API.credit_supply_daily`:
  · 26,292행 · 섹터 **열둘**(국고·통안·공사·시은·특은·카드·캐피탈·한전·MBS·CP·CD·예담)
  · `bas_dt` **2022-01-01 ~ 2027-12-31** — 섹터마다 2,191줄, 날짜가 **빠짐없이** 하루씩
  · 오늘 뒤 줄은 `iss = 0` 이고 `mat` 에 **확정된 만기**가 들어 있다(2027 합: 국고 130조 ·
    CP 239조 · 특은 162조 …). `bal` 은 마지막 실적 잔액이 앞날로 **그대로 흘러간다**.
⇒ 이 표는 「어제 무엇이 움직였나」(FLOW)보다 **「앞으로 무엇이 돌아오나」**(CALENDAR)에
  답한다. 앞날 줄은 수급 판에 올릴 자리가 **아예 없다** — 올리면 아직 안 일어난 일이
  실적 막대로 선다. 그리고 달력에는 이미 **같은 물음의 이웃**이 있다
  (`ktb_redemption.json` = 국고 테너별 만기 상환).
⇒ **그래서 `CALENDAR 발행·만기`로 추천한다.** 실적 구간(`realized`)은 FLOW 가 쓰고 싶으면
  같은 파일에서 읽으면 된다 — 한 수를 두 자리에서 뜨지 않는다.

── 원천의 함정 둘 ─────────────────────────────────────────────────────────────
① **`bal` 이 앞날로 흐른다.** 오늘 뒤 줄의 잔액은 「그날의 잔액」이 아니라 **마지막 실적
   잔액의 복사**다(실측: 11-25 이후 `bal` 이 12,838,391.842 로 고정). ⇒ 앞날 줄에서는
   `bal` 을 **안 쓴다**(`forward` 블록에 안 담는다). 쓰면 만기가 반영 안 된 잔액이 선다.
② **`src` 가 섞여 있다** — `excel`(19,881) · `seibro`(4,200) · `excel+seibro`(20) ·
   그리고 `4736`(2,191줄, 뜻 모름). 섹터·구간마다 출처가 달라서 **줄마다 적어 보낸다.**
   ⚠ 이름 모르는 `4736` 을 「알 수 없음」으로 **고쳐 적지 않는다** — 원천의 글자 그대로 둔다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "cal_supply.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

T = "`infomax_API`.`credit_supply_daily`"

WIN = 90        # 실적 창(달력일)
FWD_MONTHS = 14  # 앞날 월 묶음 수


def num(x, nd: int = 1):
    if x is None:
        return None
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    if v != v:
        return None
    return round(v, nd)


def s_or_none(x):
    if x is None:
        return None
    s = str(x).strip()
    return s or None


def build() -> dict:
    import dbro  # type: ignore

    today = dt.date.today()
    meta = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT series) ns, COUNT(DISTINCT bas_dt) nd, "  # noqa: S608
        f"MIN(bas_dt) mn, MAX(bas_dt) mx FROM {T}").iloc[0]
    series = [str(x) for x in dbro.query(
        f"SELECT DISTINCT series s FROM {T} ORDER BY series")["s"]]  # noqa: S608

    #   ① 실적 — 오늘까지. `bal` 은 이 구간에서만 뜻이 있다(머리말 ①).
    lo = (today - dt.timedelta(days=WIN)).isoformat()
    rz = dbro.query(
        f"SELECT bas_dt d, series s, iss, mat, net, bal, src FROM {T} "  # noqa: S608
        f"WHERE bas_dt BETWEEN :lo AND :hi ORDER BY bas_dt, series",
        {"lo": lo, "hi": today.isoformat()})
    realized = [{"date": str(r["d"])[:10], "series": str(r["s"]),
                 "iss": num(r["iss"], 1), "mat": num(r["mat"], 1),
                 "net": num(r["net"], 1), "bal": num(r["bal"], 1),
                 "src": s_or_none(r["src"])} for _, r in rz.iterrows()]

    #   ② 앞날 — **만기만.** 월 묶음으로 센다(하루 단위로는 화면에 못 든다).
    fw = dbro.query(
        f"SELECT LEFT(bas_dt, 7) m, series s, SUM(mat) mat, SUM(iss) iss, COUNT(*) n "  # noqa: S608
        f"FROM {T} WHERE bas_dt > :d GROUP BY LEFT(bas_dt, 7), series "
        f"ORDER BY m, series", {"d": today.isoformat()})
    months = sorted({str(r["m"]) for _, r in fw.iterrows()})[:FWD_MONTHS]
    fmap = {(str(r["m"]), str(r["s"])): r for _, r in fw.iterrows()}
    forward = {
        "months": months,
        "note": "앞날 줄의 `bal` 은 **마지막 실적 잔액의 복사**라 담지 않는다(머리말 ①)",
        "rows": [{"series": s,
                  "mat": [num(fmap[(m, s)]["mat"], 1) if (m, s) in fmap else None
                          for m in months],
                  "iss": [num(fmap[(m, s)]["iss"], 1) if (m, s) in fmap else None
                          for m in months]}
                 for s in series],
    }

    #   ③ 마지막 실적 잔액 — 섹터별 한 수.
    bal = dbro.query(
        f"SELECT a.series s, a.bas_dt d, a.bal FROM {T} a "  # noqa: S608
        f"JOIN (SELECT series, MAX(bas_dt) mx FROM {T} WHERE bas_dt <= :d AND bal IS NOT NULL "
        f"GROUP BY series) b ON a.series = b.series AND a.bas_dt = b.mx",
        {"d": today.isoformat()})
    outstanding = [{"series": str(r["s"]), "asof": str(r["d"])[:10], "bal": num(r["bal"], 1)}
                   for _, r in bal.iterrows()]

    src = dbro.query(
        f"SELECT src, COUNT(*) n, MIN(bas_dt) mn, MAX(bas_dt) mx FROM {T} "  # noqa: S608
        f"GROUP BY src ORDER BY n DESC")

    #   실적의 마지막 날 — **발행이 들어온** 마지막 날이다. `bas_dt` 최댓값은 2027 이라
    #   기준일이 못 된다(앞날 줄이 있는 표의 함정).
    #   ⚠ 첫 판은 `iss <> 0 OR mat <> 0` 으로 적었는데 **앞날 줄의 만기가 0 이 아니라서**
    #     2027-12-31 이 나왔다. 만기는 앞날에도 서고 **발행은 안 선다** ⇒ `iss` 만 본다.
    a = dbro.query(
        f"SELECT MAX(bas_dt) d FROM {T} WHERE iss <> 0").iloc[0]["d"]  # noqa: S608

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today.isoformat(),
        #   ★ 「표의 마지막 날짜」가 **아니다** — 그것은 2027-12-31(앞날)이다.
        "asof": str(a)[:10],
        "target": "CALENDAR 발행·만기 (추천 · 까닭은 머리말 ★★★)",
        "unit": "원천 단위 그대로(억원)",
        "series": series,
        "source": {"table": "infomax_API.credit_supply_daily",
                   "rows": int(meta["n"]), "series": int(meta["ns"]),
                   "dates": int(meta["nd"]),
                   "min": str(meta["mn"])[:10], "max": str(meta["mx"])[:10],
                   "srcMix": [{"src": s_or_none(r["src"]), "rows": int(r["n"]),
                               "min": str(r["mn"])[:10], "max": str(r["mx"])[:10]}
                              for _, r in src.iterrows()]},
        "realized": realized,
        "forward": forward,
        "outstanding": outstanding,
        "absent": [
            {"id": "cal_supply.forward.bal",
             "label": "앞날의 잔액",
             "reason": "오늘 뒤 줄의 `bal` 은 **마지막 실적 잔액을 그대로 복사**해요 — "
                       "만기가 빠지지 않은 수라 그려지면 거짓이에요. 그래서 앞날 블록에는 "
                       "만기와 발행만 담아요."},
            {"id": "cal_supply.bal.card",
             "label": "카드채 잔액의 기준일",
             "reason": "섹터마다 잔액의 마지막 날이 달라요 — 열하나는 어제까지인데 **카드는 "
                       "2026-05-19 에서 멈췄어요**(그 뒤 `bal` 이 빈 칸). 섹터별 `asof` 를 "
                       "같이 보내니 화면이 그 줄에 제 날짜를 적어야 해요."},
            {"id": "cal_supply.src.4736",
             "label": "출처 `4736` 이 무엇인가",
             "reason": "`src` 값 넷 중 하나가 **`4736`** 이에요(2,191줄 = 한 섹터의 전 구간). "
                       "뜻이 적힌 자리가 없어요 — 「알 수 없음」으로 고쳐 적지 않고 원천의 "
                       "글자 그대로 보내요."},
        ],
    }


def main(argv: list[str]) -> int:
    d = build()
    s = d["source"]
    print(f"  원천 {s['table']} · 행 {s['rows']:,} · 섹터 {s['series']} · "
          f"날짜 {s['dates']:,} · {s['min']} ~ {s['max']}")
    print(f"  실적 기준일 **{d['asof']}** (표의 마지막 날짜 {s['max']} 는 앞날이다)")
    print(f"  추천 자리: {d['target']}")
    print("\n  출처 섞임:")
    for x in s["srcMix"]:
        print(f"    {str(x['src']):<14s} {x['rows']:>7,}줄 · {x['min']} ~ {x['max']}")
    print(f"\n  섹터별 마지막 실적 잔액(억원):")
    for o in sorted(d["outstanding"], key=lambda x: -(x["bal"] or 0)):
        print(f"    {o['series']:<8s} {o['bal']:>14,.0f}  ({o['asof']})")
    f = d["forward"]
    print(f"\n  앞날 만기 — 월 {len(f['months'])}묶음 ({f['months'][0]} ~ {f['months'][-1]}):")
    for r in f["rows"][:6]:
        tot = sum(x for x in r["mat"] if x is not None)
        print(f"    {r['series']:<8s} 합 {tot:>14,.0f}")
    print(f"\n  실적 창 {len(d['realized'])}줄 (최근 {WIN}일 × 섹터 {len(d['series'])})")
    for a in d["absent"]:
        print(f"  ⛔ {a['id']}: {a['label']}")

    if "--write" in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_bytes(json.dumps(d, ensure_ascii=False, indent=1).encode("utf-8"))
        print(f"\n[썼다] {OUT.relative_to(WEB)} · {OUT.stat().st_size / 1024:.0f}KB")
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
