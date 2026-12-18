"""국채선물 **일별 투자자별 순매수** + **롤 달력** → `public/data/flow_futures.json`.

    python scripts/dump_flow_futures.py            # 찍어만 본다
    python scripts/dump_flow_futures.py --write    # public/data/flow_futures.json 을 쓴다

**왜 있는가.** Flow 재건축 명세의 Panel A 는 줄마다 **1년·3년 백분위**를 요구한다.
3년은 750거래일이다 — 그런데 지금 화면이 쓰는 선물 수급은 `investor_intra`(30초 슬롯)에서
하루치를 **역산한 것**이고 **423거래일**뿐이라(2025-02-17~) 3년 칸이 전부 `-` 로 선다.

★★★ **자료는 있었다.** `infomax_API.check_fut_investor_daily` 가 **2020-01-02 부터
1,683거래일**을 들고 있고, 어느 덤프 스크립트도 이 표를 읽지 않았다(2026-11-12 전수 grep
0건). 「없어서 못 그린다」가 아니라 **아무도 안 봤다**는 자리다.

── `dbro` 실측 (2026-11-12) ───────────────────────────────────────────────────
`infomax_API.check_fut_investor_daily`
  · `product` 넷 — KTB3·KTB10 은 **2020-01-02~2026-11-11 각 1,683일**,
    KTB5·KTB30 은 2024-02-19~ **각 664일**(3년 창을 못 채운다 ⇒ 이 덤프는 **3·10선만**).
  · `investor_cd` 1~16 — 금융투자·보험·투신·은행·기타금융·연금·미분류·기관계·기타법인·
    개인·외국인·종합계·사모펀드·외인등록·외인기타·기타합계.
  · 단위 **계약**(`net_qty`). 금액(`net_amt`)도 있으나 명세가 계약이라 수량만 싣는다.
  ⚠ `기관계`·`종합계`·`기타합계` 는 **합계 행**이다. 분류와 같이 더하면 두 번 센다 ⇒ 뺀다.
  ⚠ `외인-등록`·`외인-기타` 는 `외국인` 의 **세부**다. 같이 더하면 외국인이 두 배가 된다.

`infomax.선물_발행정보` — 월물·3선코드·10선코드·거래개시일·**최종거래일**, **41행**
  (2016년12월물~2026년12월물). 롤 구간은 명세대로 **최종거래일 직전 5거래일(만기 포함)**
  이고, 이 표가 그 만기일을 준다. 역시 **아무 덤프도 안 읽고 있었다**.
  ⚠ `infomax_API.check_fut_code` 는 **현재+차근월 12행짜리 스냅샷**이라 과거 롤 이력이
    아니다 — 그걸로는 지나간 롤을 못 칠한다.

── 규율 ───────────────────────────────────────────────────────────────────────
· **자료를 만들지 않는다.** 날짜축을 만들고 주체를 묶는 일만 한다. 값이 없는 날은 `null`
  이고 0 이 아니다 — 「안 샀다」와 「모른다」는 다르다.
· 롤 구간은 **표시용**이다. 명세: 「Do not exclude roll days from any calculation」.
  이 덤프는 만기일 목록만 싣고, 어느 날이 롤인지는 화면이 `lib/stats.ts::rollFlags` 로 센다.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent  # apps/web/scripts
WEB = HERE.parent  # apps/web
ROOT = HERE.parents[4]  # …/Project
OUT = WEB / "public" / "data" / "flow_futures.json"

#   `dbro.query(sql)` — 읽기 전용 클라이언트. SELECT/SHOW/DESCRIBE 말고는 거부한다.
sys.path.insert(0, str(ROOT / "03_data" / "collect"))

TABLE = "`infomax_API`.`check_fut_investor_daily`"
TABLE_LABEL = "infomax_API.check_fut_investor_daily"
ROLL_TABLE = "`infomax`.`선물_발행정보`"
ROLL_LABEL = "infomax.선물_발행정보"

#   3선·10선만. KTB5·KTB30 은 2024-02 부터라 3년 창을 못 채운다(머리말 실측).
PRODUCTS = {"KTB3": "3선", "KTB10": "10선"}

#   주체 묶음 — 왼쪽이 화면 이름, 오른쪽이 원천의 `investor_nm` 들.
#   ⚠ 합계 행(기관계·종합계·기타합계)과 외국인 세부(외인-등록·외인-기타)는 **안 쓴다**.
#     더하면 두 번 센다(머리말 ⚠).
GROUPS: list[tuple[str, tuple[str, ...]]] = [
    ("외국인", ("외국인",)),
    ("금융투자", ("금융투자",)),
    ("은행", ("은행",)),
    ("투신", ("투신",)),
    ("보험+연금", ("보험", "연금")),
    ("기타", ("기타금융", "기타법인", "개인", "사모펀드", "미분류")),
]


def build() -> dict:
    import dbro
    import pandas as pd

    prods = "','".join(PRODUCTS)
    df = dbro.query(
        f"SELECT trade_date, product, investor_nm, net_qty FROM {TABLE} "  # noqa: S608
        f"WHERE product IN ('{prods}') ORDER BY trade_date"
    )
    #   ⚠ `trade_date` 는 `char(8)` 이다 — 날짜가 아니라 글자다. 화면이 쓰는 `YYYY-MM-DD`
    #     로 여기서 한 번 바꾼다(화면마다 바꾸면 한 자리는 반드시 낡는다).
    df["d"] = df["trade_date"].astype(str).str.slice(0, 4) + "-" + \
        df["trade_date"].astype(str).str.slice(4, 6) + "-" + \
        df["trade_date"].astype(str).str.slice(6, 8)

    dates = sorted(df["d"].unique().tolist())
    idx = {d: i for i, d in enumerate(dates)}

    series: dict[str, dict[str, list]] = {}
    for prod, plabel in PRODUCTS.items():
        sub = df[df["product"] == prod]
        per: dict[str, list] = {}
        for gname, members in GROUPS:
            vals: list = [None] * len(dates)
            g = sub[sub["investor_nm"].isin(members)]
            if not g.empty:
                #   같은 날 여러 분류를 합치는 묶음(보험+연금·기타)은 **여기서** 더한다.
                s = g.groupby("d")["net_qty"].sum()
                for d, v in s.items():
                    vals[idx[str(d)]] = None if pd.isna(v) else int(v)
            per[gname] = vals
        series[plabel] = per

    #   롤 달력 — 만기일만 싣는다. 어느 날이 롤인지는 화면이 센다(머리말 규율).
    rolls = dbro.query(
        f"SELECT 월물, 최종거래일 FROM {ROLL_TABLE} ORDER BY 최종거래일"  # noqa: S608
    )
    expiries = [
        {"month": str(r.월물), "last": str(r.최종거래일)[:10]}
        for r in rolls.itertuples(index=False)
        if str(r.최종거래일)[:10] >= (dates[0] if dates else "")
    ]

    absent: list[dict] = []
    #   ⚠ 「없는 것」을 적는다 — 빼먹은 것과 못 받은 것을 가른다.
    absent.append({
        "what": "KTB5 · KTB30 선물",
        "why": "2024-02-19 부터라 3년 창(750거래일)을 못 채운다 — 백분위가 영영 `-` 다",
    })
    absent.append({
        "what": "2020-01-02 이전",
        "why": f"{TABLE_LABEL} 가 그날부터다. 더 긴 원천은 못 찾았다",
    })

    return {
        "generated": __import__("datetime").datetime.now().astimezone().isoformat(timespec="seconds"),
        "unit": "계약",
        "source": {
            "table": TABLE_LABEL,
            "rollTable": ROLL_LABEL,
            "rows": int(len(df)),
            "dates": len(dates),
            "min": dates[0] if dates else None,
            "max": dates[-1] if dates else None,
        },
        "dates": dates,
        "groups": [g for g, _ in GROUPS],
        #   ★★★ `products` 를 **안 싣는다** [OWNER 2026-11-24] — 읽는 자가 두 앱과 `tools/`
        #     를 다 훑어 **0** 이었다(`docs/GAPS.md` 2026-11-24 절 · 「캐는데 안 그린다」).
        #     ⇒ 멈춘다. 잃는 것 없음: 값은 `['3선','10선']` 로 **코드의 `PRODUCTS` 와 같고**
        #     계열 열쇠(`series`)가 그 둘을 이미 글자로 들고 있다.
        #     ⚠ 되살릴 일이 생기면 **읽는 화면과 함께** 되살려라 — 읽는 자 없는 열쇠는
        #       `tools/check_dump_consumers.py` 가 빨갛게 세운다.
        "series": series,
        "expiries": expiries,
        "absent": absent,
    }


def main() -> None:
    data = build()
    s = data["source"]
    print(f"  원천 {s['table']}")
    print(f"       행 {s['rows']:,} · 거래일 {s['dates']:,}일 · {s['min']} → {s['max']}")
    prods = list(PRODUCTS.values())
    print(f"  상품 {', '.join(prods)} · 주체 {len(data['groups'])}묶음")
    for p in prods:
        for g in data["groups"]:
            v = data["series"][p][g]
            n = sum(1 for x in v if x is not None)
            print(f"       {p:4s} {g:8s} 값 {n:,}/{len(v):,}일")
    print(f"  롤 만기 {len(data['expiries'])}개 "
          f"({data['expiries'][0]['last'] if data['expiries'] else '-'} → "
          f"{data['expiries'][-1]['last'] if data['expiries'] else '-'})")
    for a in data["absent"]:
        print(f"  못 싣는 것 — {a['what']}: {a['why']}")

    if "--write" not in sys.argv:
        print("\n  (쓰지 않았다. --write 를 주면 쓴다)")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    #   쓴 뒤 **되읽는다** — 쓴 것과 읽히는 것이 같은지 본 적 없는 덤프는 믿을 수 없다.
    back = json.loads(OUT.read_text(encoding="utf-8"))
    pts = sum(len(v) for p in back["series"].values() for v in p.values())
    print(f"\n[쓴 뒤 되읽음] {OUT} · 키 {len(back)} · 점 {pts:,}개 · "
          f"{OUT.stat().st_size:,} byte")


if __name__ == "__main__":
    main()
