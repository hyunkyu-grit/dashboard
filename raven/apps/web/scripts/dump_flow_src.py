"""FLOW 보유 — **종목별** 주체 잔고·순매수 → `public/data/flow_src.json`.

    python scripts/dump_flow_src.py            # 찍어만 본다
    python scripts/dump_flow_src.py --write    # 파일을 쓴다

[OWNER 2026-11-26 D4] 「Per-issue holdings by investor type (the nine 국고통_*_잔고수량
tables) and per-issue net buying (the nine _순매수거래량 tables) -> FLOW holdings」.

── 왜 새 파일인가 ─────────────────────────────────────────────────────────────
`flow_holdings.json` 은 **주체 합**만 든다(`rows` 9줄 · `history.bySubject` 750일). 종목
축이 아예 없다 — 「외국인이 **어느 종목**을 들었나」를 못 묻는다. 그 파일을 넓히면 750일
이력과 같은 자리에 종목 400개가 들어와 모양이 바뀌므로, `flow_monitor` 가 그랬던 것처럼
**새 파일**로 낸다(기존 `flow_*.json` 을 한 바이트도 안 고친다).

── ★★★ 두 묶음의 **주체 축이 다르다** (실측 2026-11-26) ────────────────────────
  잔고수량 아홉    정부 · 외국인 · 은행 · 종금 · 보험기금 · 기타법인 · 투신 · 사모펀드 · 개인
  순매수거래량 아홉 정부 · 외국인 · 은행 · 종금 · 보험기금 · **전체** · **운용사공모** · **운용사사모** · 개인
⇒ 셋이 짝이 없다: 잔고의 **기타법인·투신·사모펀드** ↔ 순매수의 **전체·운용사공모·운용사사모**.
  나란히 세우면 **없는 짝을 지어낸다**(투신 잔고 옆에 운용사공모 순매수를 놓는 식) ⇒ 이 덤프는
  두 축을 **따로** 적고 짝지을 수 있는 여섯만 `paired` 에 적는다. 화면이 그 목록을 쓴다.
  ⚠ 순매수의 `전체` 는 주체가 아니라 **합**이다 — 다른 여덟과 같은 칸에 두면 두 번 센다.

── 대차 넷은 **이미 떠 있다** ──────────────────────────────────────────────────
과제문의 「Lending: 당일/전일 대차잔량, 당일대차거래, 당일대차상환」은 네 표 전부
`dump_flow_lending.py` 가 **종목 축까지** 읽는다(`ITEMS` 네 개 · 40거래일 (일자 × 종목)
패널 · 상위 종목 표). 그러니 여기서 다시 뜨지 않는다 — 등록부의 `readers` 만 채운다.
**같은 수를 두 자리에서 뜨면 한 자리는 반드시 낡는다.**
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "flow_src.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

#   잔고수량 아홉 — `dump_flow_holdings.SUBJECTS` 와 **같은 아홉**이다.
HOLD = ["정부", "외국인", "은행", "종금", "보험기금", "기타법인", "투신", "사모펀드", "개인"]
#   순매수거래량 아홉 — 축이 다르다(머리말 ★★★). `전체` 는 **합**이라 따로 둔다.
NET = ["정부", "외국인", "은행", "종금", "보험기금", "운용사공모", "운용사사모", "개인"]
NET_TOTAL = "전체"
#   두 묶음에 **다 있는** 주체. 화면은 이 여섯만 나란히 세운다.
PAIRED = [s for s in HOLD if s in NET]

#   종목 이름·발행액을 주는 표(`dump_flow_lending` 과 같은 자리를 쓴다).
DAILY = "`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`"


def _hold(s: str) -> str:
    return f"`infomax`.`국고통_{s}_잔고수량`"


def _net(s: str) -> str:
    return f"`infomax`.`국고통_{s}_순매수거래량`"


def num(x, nd: int = 1):
    """NULL·NaN 은 **0 이 아니다** — 「안 들었다」와 「행이 없다」는 다르다."""
    if x is None:
        return None
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    if v != v:
        return None
    return round(v, nd)


def _other(n: dict[str, float | None]) -> float | None:
    """`전체` − 여덟. 표가 없는 묶음의 몫이다(머리말 ★★★). `전체` 가 없으면 `None`."""
    tot = n.get(NET_TOTAL)
    if tot is None:
        return None
    return round(tot - sum(v for s in NET if (v := n.get(s)) is not None), 1)


def latest(dbro, table: str) -> str:
    d = dbro.query(f"SELECT MAX(일자) d FROM {table}").iloc[0]["d"]  # noqa: S608
    return str(d)[:10]


def panel(dbro, subjects: list[str], tbl,
          col_of) -> tuple[str, dict[str, dict[str, float | None]]]:
    """(기준일, {종목코드: {주체: 값}}) — 주체마다 **제 기준일의 마지막 줄**을 읽는다.

    ⚠ 주체마다 기준일이 다를 수 있다. 한 날짜로 묶어 읽으면 늦은 주체가 **통째로 빈다** ⇒
      표마다 제 `MAX(일자)` 를 쓰고, 묶음의 기준일로는 **가장 이른 것**을 적는다(보수적).
    """
    out: dict[str, dict[str, float | None]] = {}
    asofs = []
    for s in subjects:
        t = tbl(s)
        a = latest(dbro, t)
        asofs.append(a)
        df = dbro.query(
            f"SELECT 종목코드 c, `{col_of(s)}` v FROM {t} WHERE 일자 = :a",  # noqa: S608
            {"a": a})
        for _, r in df.iterrows():
            out.setdefault(str(r["c"]), {})[s] = num(r["v"])
    return (min(asofs) if asofs else ""), out


def build() -> dict:
    import dbro  # type: ignore

    hold_asof, hold = panel(dbro, HOLD, _hold, lambda s: f"{s}_잔고수량")
    net_asof, net = panel(dbro, [*NET, NET_TOTAL], _net, lambda s: f"{s}_순매수거래량")

    #   종목 이름 — 코드만 보이는 표는 트레이더가 못 읽는다.
    nm = dbro.query(
        f"SELECT 표준코드 c, MAX(채권명) nm, MAX(소분류명) sub, MAX(발행액) iss "
        f"FROM {DAILY} WHERE 기준일 = (SELECT MAX(기준일) FROM {DAILY}) GROUP BY 표준코드")
    names = {str(r["c"]): {"name": None if r["nm"] is None else str(r["nm"]),
                           "sub": None if r["sub"] is None else str(r["sub"]),
                           "issued": num(r["iss"], 0)}
             for _, r in nm.iterrows()}

    codes = sorted(set(hold) | set(net))
    rows = []
    for c in codes:
        h, n = hold.get(c, {}), net.get(c, {})
        meta = names.get(c, {})
        rows.append({
            "code": c,
            "name": meta.get("name"),
            "sub": meta.get("sub"),
            "issued": meta.get("issued"),
            "hold": [h.get(s) for s in HOLD],
            "net": [n.get(s) for s in NET],
            "netTotal": n.get(NET_TOTAL),
            #   ★★★ **여덟이 `전체` 를 다 채우지 않는다**(실측 2026-11-25: 짝 78 중 18줄이
            #     어긋났다). 순매수 묶음에는 잔고 쪽의 **기타법인** 같은 묶음에 해당하는
            #     표가 **없다** — 표 이름을 전 스키마에서 세어 아홉이 끝이다.
            #     ⇒ 남는 몫을 **지어내지 않고 한 칸으로 적는다**. 「없는 것」을 여덟에
            #       녹여 넣으면 여덟 중 하나가 조용히 틀린 수가 된다.
            "netOther": _other(n),
        })

    #   주체마다 표가 얼마나 넓나 — 「얕은 것」을 화면이 알아야 한다.
    meta_rows = []
    for s, tbl, col in ([(x, _hold(x), f"{x}_잔고수량") for x in HOLD]
                        + [(x, _net(x), f"{x}_순매수거래량") for x in [*NET, NET_TOTAL]]):
        r = dbro.query(
            f"SELECT COUNT(*) n, COUNT(DISTINCT 일자) nd, COUNT(DISTINCT 종목코드) nc, "  # noqa: S608
            f"MIN(일자) mn, MAX(일자) mx FROM {tbl}").iloc[0]
        meta_rows.append({"subject": s, "table": tbl.replace("`", ""), "col": col,
                          "rows": int(r["n"]), "dates": int(r["nd"]),
                          "codes": int(r["nc"]),
                          "min": str(r["mn"])[:10], "max": str(r["mx"])[:10]})

    #   ★ 합이 맞나 — 순매수의 `전체` 는 여덟의 합이어야 한다. 아니면 축을 잘못 읽은 것이다.
    probe = [x["netOther"] for x in rows if x["netOther"] is not None]
    recon = {
        "n": len(probe),
        "zero": sum(1 for x in probe if abs(x) < 0.5),
        "maxAbs": max((abs(x) for x in probe), default=None),
        #   ★★★ 이 대사가 **표가 없는 묶음**을 찾아냈다. 실측 2026-11-25: `전체` 가 있는
        #     78줄 중 **60줄은 여덟의 합과 정확히 같고 18줄은 아니다**. 여덟을 잘못 읽은
        #     것이라면 60줄도 안 맞을 테니, 안 맞는 18줄은 **여덟에 없는 묶음**이 그 종목을
        #     건드린 날이다(잔고 쪽의 `기타법인` 꼴). ⇒ `rows[].netOther` 로 **따로** 적는다.
        #   ⚠ 어느 묶음인지는 **못 짚는다** — 그 이름의 표가 없다. 지어내지 않는다.
        "what": "`전체` − 여덟 주체의 합. 0 이 아닌 줄은 **표가 없는 묶음**이 움직인 종목이다",
    }

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        #   ★ 두 묶음의 기준일을 **따로** 적는다(CLAUDE.md 「덤프는 같은 날이 아니다」).
        "asof": {"hold": hold_asof, "net": net_asof},
        #   ★★★ **두 쪽의 단위가 다르다 — 앞 판의 이 글이 틀렸었다**(실측 2026-11-30,
        #     S5 가 재고 리뷰가 테너 × 주체로 다시 쟀다). 잔고 ÷ 10,000 은
        #     `flow_holdings.rows` 와 아홉 주체 전부 소수 첫째 자리까지 같고(만원이
        #     맞다), 순매수는 ÷ 100,000,000 으로 재야 `flow_daily` 의 그날 국고 칸과
        #     테너마다 1억원 안에서 같다(2Y 외국인 1149.10 ↔ 1149 · 10Y 은행 930.00 ↔
        #     930) ⇒ **순매수 표는 「원」이다.** 틀린 채 두면 읽는 쪽이 1만 배 틀린다.
        "unit": "잔고는 **만원**(÷10,000 → 억원) · 순매수는 **원**(÷100,000,000 → 억원). "
                "두 쪽의 단위가 **다르다** — 한 수로 고쳐 쓰지 말고 칸마다 나눠라. "
                "이 표는 **국고만** 든다(현물 덤프의 하루 합은 4,331종목이라 전체 합이 다르다)",
        "subjects": {"hold": HOLD, "net": NET, "netTotal": NET_TOTAL, "paired": PAIRED},
        "codes": len(codes),
        "rows": rows,
        "recon": recon,
        "meta": meta_rows,
        "absent": [
            {"id": "flow_src.axis.unpaired",
             "label": "잔고와 순매수를 나란히 못 세우는 주체 셋",
             "reason": "잔고 쪽에는 **기타법인·투신·사모펀드**, 순매수 쪽에는 "
                       "**전체·운용사공모·운용사사모** 가 있어요. 원천의 주체 묶음이 "
                       "달라서 셋은 짝이 **없어요** — 나란히 세우면 없는 짝을 지어내요. "
                       "짝이 되는 여섯은 `subjects.paired` 에 적어 뒀어요."},
            {"id": "flow_src.net.other",
             "label": "순매수의 「표 없는 묶음」이 누구인가",
             "reason": "`전체` 가 여덟 주체의 합보다 큰 종목이 있어요(실측 78줄 중 18). "
                       "그 몫은 `netOther` 로 적지만 **누구인지는 몰라요** — 그 이름의 "
                       "표가 원천에 없어요(순매수 표는 아홉이 끝이에요). 잔고 쪽의 "
                       "기타법인 꼴로 보이지만 **재지 않았으니 그렇게 안 적어요**."},
            {"id": "flow_src.lending",
             "label": "대차 넷",
             "reason": "`dump_flow_lending.py` 가 네 표를 종목 축까지 이미 떠요 "
                       "(`flow_lending.json`). 같은 수를 두 자리에서 뜨면 한 자리가 "
                       "낡으니 여기서는 안 떠요."},
        ],
    }


def main(argv: list[str]) -> int:
    d = build()
    print(f"  잔고 기준일 {d['asof']['hold']} · 순매수 기준일 {d['asof']['net']} · "
          f"종목 {d['codes']}")
    print(f"  주체: 잔고 {len(d['subjects']['hold'])} · 순매수 {len(d['subjects']['net'])} "
          f"(+합) · **짝 {len(d['subjects']['paired'])}** "
          f"({', '.join(d['subjects']['paired'])})")
    r = d["recon"]
    print(f"  합 대사: `전체` 있는 줄 {r['n']} · 여덟의 합과 같다 {r['zero']} · "
          f"**표 없는 묶음이 움직인 줄 {r['n'] - r['zero']}** (최대 {r['maxAbs']:,.0f})")
    print("\n  표 넓이:")
    for m in d["meta"]:
        print(f"    {m['table']:<42s} 행 {m['rows']:>8,} · 날짜 {m['dates']:>5,} · "
              f"종목 {m['codes']:>4,} · {m['min']} ~ {m['max']}")
    big = sorted((x for x in d["rows"] if x["hold"][1] is not None),
                 key=lambda x: -x["hold"][1])[:5]
    print("\n  외국인 잔고 상위 다섯:")
    for x in big:
        print(f"    {x['code']}  {str(x['name'])[:26]:<26s} {x['hold'][1]:>14,.0f}")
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
