"""크레딧 **일별 투자자별 순매수 — 섹터별** → `public/data/flow_credit.json`.

    python scripts/dump_flow_credit.py            # 찍어만 본다
    python scripts/dump_flow_credit.py --write    # public/data/flow_credit.json 을 쓴다

**왜 있는가.** Flow 재건축 명세의 크레딧 수급 줄. 원천은 하나뿐이다 —
`infomax_API.bis_otc_investor_daily`(장외 투자자별, 섹터축이 직접 있다).

── `dbro` 실측 (2026-11-12) ───────────────────────────────────────────────────
`infomax_API.bis_otc_investor_daily` (`bonddate`·`side`·`kind`·`investor`·`vol_mil`)
  · **23거래일뿐**(2026-10-12~2026-11-11). 1년·3년 백분위는 **원리상 못 만든다** —
    「없어서 `-`」가 아니라 **「얕아서 `-`」**다. `windowPercentile` 이 창이 안 차면
    저절로 `null` 을 주므로 특별 처리는 하지 않는다. 화면이 시작일을 말해야 한다.
  · `side` 넷(총거래·매수·매도·순매수) — 이 덤프는 **`순매수` 만** 쓴다.
  · `kind` 9종 — 국채·통안증권·특수채·은행채·회사채·기타금융채·지방채·ABS·**합계**.
    ⚠ `합계` 는 합계 행이다. 섹터와 같이 더하면 두 번 센다 ⇒ 섹터 목록에서 뺀다
      (`total` 로 따로 싣는다).
  · `investor` 12종 — 실제 주체 11 + **`전체`**. ⚠ `전체` 는 합계 행이다
    (실측: 날짜별로 나머지 11의 합과 ±1 백만원 안에서 같다) ⇒ 묶음에서 빼고 `total` 로.
  · 단위 **백만원**(`vol_mil`) ⇒ 집 단위 **억원**으로 여기서 한 번 나눈다(÷100).

★★★ **섹터 이름 — 앞 세션의 판정이 틀렸다(2026-11-12 정정).**
  「`특수채` = 공사채 + 산금채 + 기타 합산」이라 적혀 있었으나 오독이다. 같은 원천의
  ISIN 단위판 `bis_otc_bond_daily` 에서 `kind='특수채'` 를 전수로 깠다 — **698종목·
  발행체 68곳이 전부 공사·공단·지방공기업·MBS**(한국전력·주택금융공사·가스공사·농업금융
  (중앙회)·도로공사·토지주택…)이고 **산금/중금/수출입은 0건(0.0%)** 이다. 그것들은
  **`kind='은행채'` 안에 있다**(1,854행 중 471행 = 25%).
  ⇒ **특수채 ≈ 공사채**다. 명세의 「공사채」 자리에 세운다.
  ⇒ 대신 **`은행채` 는 시은채 + 특은채가 섞인 값**이다 — `caveats` 로 싣고 화면이 적는다.
  ⇒ **특은채를 가르는 길은 없다**: 투자자 축이 있는 이 표에 ISIN 이 없고, ISIN 이 있는
    표에 투자자 축이 없다. 발행체 이름으로 가르는 것은 **우리가 지어내는 분류**라
    「대체물을 넣지 않는다」에 걸린다 ⇒ 하지 않는다.

── 규율 ───────────────────────────────────────────────────────────────────────
· **자료를 만들지 않는다.** 날짜축을 만들고 주체를 묶는 일만 한다. 값이 없는 날은 `null`
  이고 0 이 아니다 — 「안 샀다」와 「모른다」는 다르다.
· **이름을 바꿔 쓰지 않는다.** 섹터·주체는 **원천 글자 그대로** 싣는다(명세 이름과
  다르다는 것은 `nameMap` 으로 같이 싣고 화면이 적는다).
· 명세의 주체 **`금융투자` 는 `순매수` 에 없다**(`증권사간` 은 `총거래` 쪽에만 뜬다)
  ⇒ `absent` 에 적는다. 다른 주체로 메우지 않는다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent  # apps/web/scripts
WEB = HERE.parent  # apps/web
ROOT = HERE.parents[4]  # …/Project
OUT = WEB / "public" / "data" / "flow_credit.json"

#   `dbro.query(sql)` — 읽기 전용 클라이언트. SELECT/SHOW/DESCRIBE 말고는 거부한다.
sys.path.insert(0, str(ROOT / "03_data" / "collect"))

TABLE = "`infomax_API`.`bis_otc_investor_daily`"
TABLE_LABEL = "infomax_API.bis_otc_investor_daily"

#   백만원 → 억원.
PER_EOK = 100.0

#   섹터 — 원천 글자 그대로. `합계` 는 합계 행이라 뺀다(`total` 로 따로 싣는다).
SECTOR_TOTAL = "합계"
SECTORS = ("국채", "통안증권", "특수채", "은행채", "회사채", "기타금융채", "지방채", "ABS")

#   명세가 부른 이름 → 원천에 있는 것. 화면이 「다르다」를 적을 수 있게 같이 싣는다.
NAME_MAP = [
    {"spec": "공사채", "source": "특수채",
     "note": "실질 같다 — 발행체 68곳 전수 확인(머리말 ★★★)"},
    {"spec": "여전채", "source": "기타금융채", "note": "거의 같지만 원천이 그 이름을 안 쓴다"},
    {"spec": "은행채", "source": "은행채", "note": "⚠ 시은채 + 특은채(산금·중금·수출입) 혼합"},
    {"spec": "회사채", "source": "회사채", "note": "같다"},
]

#   주체 묶음 — 왼쪽이 화면 이름, 오른쪽이 원천의 `investor` 들.
#   ⚠ `전체` 는 합계 행이라 안 쓴다(머리말 ⚠). 묶은 이름도 원천 글자를 붙여 만든다.
INVESTOR_TOTAL = "전체"
GROUPS: list[tuple[str, tuple[str, ...]]] = [
    ("외국인", ("외국인",)),
    ("은행", ("은행",)),
    ("운용(공모)", ("운용(공모)",)),
    ("운용(사모)", ("운용(사모)",)),
    ("보험+기금공제", ("보험", "기금공제")),
    ("기타", ("개인", "정부", "종금/상호", "기타법인", "선물")),
]

CAVEATS = [
    "단위 억원(원천 백만원 ÷ 100). `순매수` 행만 썼다.",
    "`은행채` 는 시은채와 특은채(산금·중금·수출입)가 섞인 값이다 — 원천이 안 가른다.",
    "주체 11의 합(=`전체`)이 0 이 아니다: 장외 상대편인 **증권사(딜러)** 가 "
    "`순매수` 주체 목록에 없다. 영합으로 닫히는 회계가 아니다.",
]


def build() -> dict:
    import dbro
    import pandas as pd

    df = dbro.query(
        f"SELECT bonddate, kind, investor, vol_mil FROM {TABLE} "  # noqa: S608
        "WHERE side = '순매수' ORDER BY bonddate"
    )
    df["d"] = df["bonddate"].astype(str).str.slice(0, 10)

    dates = sorted(df["d"].unique().tolist())
    idx = {d: i for i, d in enumerate(dates)}

    def fill(sub: pd.DataFrame, members: tuple[str, ...]) -> list:
        vals: list = [None] * len(dates)
        g = sub[sub["investor"].isin(members)]
        if not g.empty:
            #   같은 날 여러 분류를 합치는 묶음(보험+기금공제·기타)은 **여기서** 더한다.
            s = g.groupby("d")["vol_mil"].sum()
            for d, v in s.items():
                vals[idx[str(d)]] = None if pd.isna(v) else round(float(v) / PER_EOK, 1)
        return vals

    series: dict[str, dict[str, list]] = {}
    for sector in (*SECTORS, SECTOR_TOTAL):
        sub = df[df["kind"] == sector]
        per = {g: fill(sub, m) for g, m in GROUPS}
        per[INVESTOR_TOTAL] = fill(sub, (INVESTOR_TOTAL,))
        series[sector] = per

    absent = [
        {"what": "주체 `금융투자`",
         "why": "`side='순매수'` 에 그 주체가 없다(`증권사간` 은 `총거래` 쪽에만 뜬다). "
                "다른 주체로 메우지 않는다"},
        {"what": "`특은채` 를 가른 줄",
         "why": "투자자 축이 있는 표에 ISIN 이 없고 ISIN 이 있는 표에 투자자 축이 없다 — "
                "발행체 이름으로 가르는 것은 우리가 지어내는 분류다"},
        {"what": "2026-10-12 이전",
         "why": f"{TABLE_LABEL} 가 그날부터다. 더 긴 원천 셋도 전부 2025-12~2026-09 시작"},
        {"what": "1년·3년 백분위",
         "why": f"거래일 {len(dates)}일뿐이라 창이 안 찬다 — 「없어서」가 아니라 「얕아서」다"},
    ]

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "unit": "억원",
        "source": {
            "table": TABLE_LABEL,
            "side": "순매수",
            "rows": int(len(df)),
            "dates": len(dates),
            "min": dates[0] if dates else None,
            "max": dates[-1] if dates else None,
        },
        "dates": dates,
        "sectors": list(SECTORS),
        "sectorTotal": SECTOR_TOTAL,
        "groups": [g for g, _ in GROUPS],
        "investorTotal": INVESTOR_TOTAL,
        "nameMap": NAME_MAP,
        "series": series,
        "caveats": CAVEATS,
        "absent": absent,
    }


def check(data: dict) -> list[str]:
    """실측 자기점검 — 합계 행과 묶음의 합이 맞는지 본다. 틀리면 묶음 설계가 틀린 것이다."""
    bad: list[str] = []
    for sector in (*data["sectors"], data["sectorTotal"]):
        per = data["series"][sector]
        tot = per[data["investorTotal"]]
        for i, t in enumerate(tot):
            if t is None:
                continue
            parts = [per[g][i] for g in data["groups"]]
            if any(p is None for p in parts):
                bad.append(f"{sector} {data['dates'][i]}: 묶음에 빈칸이 있는데 합계는 있다")
                continue
            #   억원 소수1자리로 접은 뒤의 합이라 묶음 수만큼 반올림 오차가 쌓인다.
            if abs(sum(parts) - t) > 0.1 * (len(parts) + 1):
                bad.append(f"{sector} {data['dates'][i]}: 묶음 합 {sum(parts):.1f} ≠ 전체 {t:.1f}")
    #   섹터 여덟의 합이 `합계` 행과 맞는지도 본다(두 번 세고 있지 않은지).
    per_tot = data["series"][data["sectorTotal"]][data["investorTotal"]]
    for i, t in enumerate(per_tot):
        if t is None:
            continue
        parts = [data["series"][s][data["investorTotal"]][i] for s in data["sectors"]]
        if any(p is None for p in parts):
            continue
        if abs(sum(parts) - t) > 0.1 * (len(parts) + 1):
            bad.append(f"섹터합 {data['dates'][i]}: {sum(parts):.1f} ≠ 합계 {t:.1f}")
    return bad


def main() -> None:
    data = build()
    s = data["source"]
    print(f"  원천 {s['table']} · side={s['side']}")
    print(f"       행 {s['rows']:,} · 거래일 {s['dates']:,}일 · {s['min']} → {s['max']}")
    print(f"  섹터 {len(data['sectors'])} + 합계 · 주체 {len(data['groups'])}묶음 + 전체 "
          f"· 단위 {data['unit']}")
    for sector in (*data["sectors"], data["sectorTotal"]):
        cells = data["series"][sector]
        n = sum(1 for g in data["groups"] for x in cells[g] if x is not None)
        tot = sum(x for x in cells[data["investorTotal"]] if x is not None)
        print(f"       {sector:6s} 값 {n:,}/{len(data['groups']) * s['dates']:,} "
              f"· 전체 누적 {tot:+,.0f}{data['unit']}")

    bad = check(data)
    print(f"  자기점검 — 합계 대사 {'통과' if not bad else f'결함 {len(bad)}건'}")
    for b in bad[:5]:
        print(f"       ⚠ {b}")

    for c in data["caveats"]:
        print(f"  단서 — {c}")
    for a in data["absent"]:
        print(f"  못 싣는 것 — {a['what']}: {a['why']}")

    if bad:
        print("\n  (대사가 틀렸다. 쓰지 않는다 — 묶음 설계를 먼저 고쳐라)")
        raise SystemExit(1)
    if "--write" not in sys.argv:
        print("\n  (쓰지 않았다. --write 를 주면 쓴다)")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    #   쓴 뒤 **되읽는다** — 쓴 것과 읽히는 것이 같은지 본 적 없는 덤프는 믿을 수 없다.
    back = json.loads(OUT.read_text(encoding="utf-8"))
    pts = sum(len(v) for sec in back["series"].values() for v in sec.values())
    print(f"\n[쓴 뒤 되읽음] {OUT} · 키 {len(back)} · 점 {pts:,}개 · "
          f"{OUT.stat().st_size:,} byte")


if __name__ == "__main__":
    main()
