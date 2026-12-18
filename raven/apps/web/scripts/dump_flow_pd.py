"""PD 인수 보정 — 「금융투자의 순매도는 «받은 것을 푸는 것»인가」 → `public/data/flow_pd.json`.

    python scripts/dump_flow_pd.py            # 찍어만 본다
    python scripts/dump_flow_pd.py --write    # 파일을 쓴다

── 왜 이 화면이 필요한가 ─────────────────────────────────────────────────────
[OWNER 2026-11-10] 「국고채권에서 **은행이랑 금융투자가 40 60 정도를 PD로 소화**함」.

현물 수급 표(`ktb_investor`)는 **주체 합이 0 인 완결 회계**다(실측 96.8%) — 곧 **유통시장만**
담는다. 입찰에서 **받은** 물량은 거기 없다. 그래서 PD 인 금융투자·은행은 **푸는 쪽만** 보여
늘 순매도처럼 선다. 비PD(외국인·개인)는 안 어긋난다(실측 2026-11-10: 외국인 −1,729 ↔ −1,731).
⇒ 발행시장 공급을 **더해 줘야** 그 줄이 뜻을 가진다.

── ★★★ 가정인 것과 아닌 것을 가른다 [OWNER 2026-10-20] ─────────────────────
「금융투자가 60%면 남는 40%는 은행이 하는 거 알고있지?」
  · **둘이 나눠 받는다(합이 100)** — 제도다. **사실.**
  · **60 이라는 수** — PD 는 증권 11 · 은행 7 인데 **누가 얼마를 받았는지는 공표되지 않는다.**
    **가정**이고, 그래서 화면이 그 둘을 갈라 적는다.

── ★ v2 를 다시 짜지 않는다 ─────────────────────────────────────────────────
공급의 정의(경쟁 + 비경쟁Ⅱ·Ⅲ − 매입 · 일반인 제외)와 PD 배분은
`sauron-v2/backend/app/ktb_issuance.py` + `flow.py::apply_pd` 가 정본이고 **그 산술을 옮겨**
왔다. 두 번째 판본을 만들면 같은 수가 두 자리에서 갈린다.

⚠ **그대로 옮기면 v2 의 사각까지 옮긴다** — 실측 2026-11-10: 표의 구분은 **일곱**인데
  v2 상수는 **다섯**만 안다(`교환발행` 70행 · `교환매입` 286행이 빠진다. 둘 다 v2 측정일
  **이전부터** 있었다 — 새로 생긴 것이 아니라 **못 본 것**이다).
  그런데 **해롭지 않다**: 교환은 헌 종목을 사고 새 종목을 파는 맞교환이라 최근 1년 합이
  **+49,000 / −49,000 으로 정확히 상쇄**된다(차 0.0%). 그래서 v2 규칙을 따르되
  **매번 그 상쇄를 재고**, 깨지면 `absent` 에 적는다 — 「한 번 쟀다」로 두지 않는다.

── 단위 ──────────────────────────────────────────────────────────────────────
`ktb_auction_result` 는 **억원** · `ktb_investor` 는 **백만원** ⇒ 둘 다 **억원**으로 맞춘다.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
ROOT = HERE.parents[4]
OUT = WEB / "public" / "data" / "flow_pd.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

AUCTION = "`infomax_API`.`ktb_auction_result`"
CASH = "`infomax_API`.`ktb_investor`"

#: 공급 — PD 가 **받는** 구분. (v2 `ktb_issuance.PD_KINDS`)
PD_KINDS = ("경쟁", "비경쟁Ⅱ", "비경쟁Ⅲ(스트립)")
#: 정부가 **되사는** 구분 — 공급에서 뺀다.
BUYBACK = "매입"
#: 맞교환 — 발행과 매입이 짝이라 합이 0 이다. 상쇄를 **재서** 확인한다.
EXCHANGE = ("교환발행", "교환매입")
#: PD 가 아니다(일반인). 53행·합 67억 — 안 센다.
RETAIL = "일반인"

#: 금융투자 몫. **가정이다** — 나머지가 은행이라는 것은 제도다.
PD_SHARE = 0.6

#: 창 — 주체 추이(`dump_flow_daily.WIN_SERIES`)와 **같은 250거래일**.
#: 다르면 두 화면을 나란히 놓고 겹쳐 읽다가 틀린다.
WINDOW = 250

#: 백만원 → 억원.
MM_TO_EOK = 100.0


def num(x, digits: int = 1):
    if x is None:
        return None
    try:
        return round(float(x), digits)
    except (TypeError, ValueError):
        return None


def build() -> dict:
    import dbro  # type: ignore

    #   ① 현물 날짜축 — `ktb_investor` 의 거래일. 공급은 이 축에 얹는다.
    dates = sorted(
        str(x)
        for x in dbro.query(
            f"SELECT DISTINCT deal_date d FROM {CASH} ORDER BY d DESC LIMIT :k",
            {"k": WINDOW},
        )["d"].astype(str)
    )
    lo, hi = dates[0], dates[-1]

    #   ② 유통 — 날짜별 마지막 스냅샷의 순매수(전체 시장). **백만원 → 억원.**
    #   ⚠ `deal_time` 이 여럿이라 **날짜×isin 의 마지막**만 집는다. 안 그러면 같은 거래를
    #     여러 번 센다(2026-11-10 에 그 실수로 비가 830배까지 나왔다).
    cash = dbro.query(
        f"SELECT x.deal_date d, SUM(x.financial_investment)/{MM_TO_EOK} fi, "
        f"       SUM(x.bank)/{MM_TO_EOK} bk "
        f"FROM {CASH} x JOIN (SELECT deal_date, isin, MAX(deal_time) mt FROM {CASH} "
        f"  WHERE buysell='순매수' AND market='전체' AND deal_date BETWEEN :lo AND :hi "
        f"  GROUP BY deal_date, isin) k "
        f"  ON x.deal_date=k.deal_date AND x.isin=k.isin AND x.deal_time=k.mt "
        f"WHERE x.buysell='순매수' AND x.market='전체' GROUP BY x.deal_date",
        {"lo": lo, "hi": hi},
    )
    cash["d"] = cash["d"].astype(str)
    flow_fi = {r["d"]: num(r["fi"]) for _, r in cash.iterrows()}
    flow_bk = {r["d"]: num(r["bk"]) for _, r in cash.iterrows()}

    #   ③ 공급(억원) — 경쟁 + 비경쟁Ⅱ·Ⅲ − 매입. 일반인·교환은 안 센다.
    kinds = ", ".join(f"'{k}'" for k in PD_KINDS)
    sup = dbro.query(
        f"SELECT 입찰일 d, "
        f"  SUM(CASE WHEN 구분 IN ({kinds}) THEN 낙찰금액 ELSE 0 END) inflow, "
        f"  SUM(CASE WHEN 구분 = '{BUYBACK}' THEN 낙찰금액 ELSE 0 END) buyback, "
        f"  SUM(CASE WHEN 구분 = '{EXCHANGE[0]}' THEN 낙찰금액 ELSE 0 END) ex_in, "
        f"  SUM(CASE WHEN 구분 = '{EXCHANGE[1]}' THEN 낙찰금액 ELSE 0 END) ex_out "
        f"FROM {AUCTION} WHERE 입찰일 BETWEEN :lo AND :hi GROUP BY 입찰일",
        {"lo": lo, "hi": hi},
    )
    sup["d"] = sup["d"].astype(str)

    #   ★ 교환 상쇄를 **매번 잰다.** v2 가 안 세는 구분이라, 상쇄가 깨지면 그 규칙이
    #     더 이상 안전하지 않다는 뜻이다 — 조용히 넘기지 않고 수로 적는다.
    ex_gap = {}
    supply_raw: dict[str, float] = {}
    for _, r in sup.iterrows():
        supply_raw[r["d"]] = float(r["inflow"]) - float(r["buyback"])
        g = float(r["ex_in"]) - float(r["ex_out"])
        if abs(g) > 0.5:
            ex_gap[r["d"]] = round(g, 1)

    #   ④ 공급을 현물 날짜축에 얹는다 — 그 날이 없으면 **다음 있는 날**로 넘긴다
    #     (v2 `align_supply`). 축 끝을 넘으면 **아직 안 닿은 것**이라 세어서 말한다.
    import bisect

    supply = [0.0] * len(dates)
    pending = 0
    for d, v in supply_raw.items():
        i = bisect.bisect_left(dates, d)
        if i >= len(dates):
            pending += 1
            continue
        supply[i] += v

    #   ⑤ 보정 — 공급을 **더한다**. 받은 쪽이 보이면 순매도가 「푸는 것」으로 읽힌다.
    #   ★ **누적도 여기서 센다** — 화면은 셈하지 않는다. 그리고 이 질문의 답은 누적에서만
    #     보인다: 유통 누적은 계속 내려가는데 보정 누적이 평평하면 「푸는 것」이 맞고,
    #     보정 누적도 내려가면 **진짜로 줄이고 있는 것**이다. 둘을 같이 그려야 가른다.
    rows = []
    run = {"fi": 0.0, "fiAdj": 0.0, "bk": 0.0, "bkAdj": 0.0}
    for i, d in enumerate(dates):
        fi, bk, s = flow_fi.get(d), flow_bk.get(d), supply[i]
        fi_adj = None if fi is None else fi + s * PD_SHARE
        bk_adj = None if bk is None else bk + s * (1.0 - PD_SHARE)
        #   못 잰 날은 **이전 누적을 들고 간다**(0 으로 떨어뜨리면 누적이 끊긴다).
        if fi is not None:
            run["fi"] += fi
            run["fiAdj"] += fi_adj or 0.0
        if bk is not None:
            run["bk"] += bk
            run["bkAdj"] += bk_adj or 0.0
        rows.append(
            {
                "date": d,
                "supply": num(s),
                "fiFlow": fi,
                "bkFlow": bk,
                "fiTake": num(s * PD_SHARE),
                "bkTake": num(s * (1.0 - PD_SHARE)),
                "fiAdj": num(fi_adj),
                "bkAdj": num(bk_adj),
                "fiCum": num(run["fi"]),
                "fiAdjCum": num(run["fiAdj"]),
                "bkCum": num(run["bk"]),
                "bkAdjCum": num(run["bkAdj"]),
            }
        )

    live_fi = sum(1 for r in rows if r["fiFlow"] is not None)
    absent = []
    if ex_gap:
        absent.append(
            {
                "id": "flow.pd.exchange",
                "label": "교환 입찰의 상쇄가 깨진 날",
                "reason": f"교환발행과 교환매입이 안 맞는 날이 {len(ex_gap)}일 있어요. "
                "공급 셈은 교환을 안 세는데(v2 규칙), 둘이 상쇄될 때만 그게 안전해요. "
                "날짜와 차는 `exchangeGap` 에 있어요.",
            }
        )
    if pending:
        absent.append(
            {
                "id": "flow.pd.pending",
                "label": "현물 날짜축에 못 얹은 입찰",
                #   ⚠ 화면으로 나가는 글자에는 **별표를 쓰지 않는다** — JSX 본문은
                #     마크다운이 아니라서 `**` 가 그대로 찍힌다(2026-11-10 에 두 번 밟았다).
                "reason": f"입찰 {pending}건이 현물 자료보다 뒤예요(오늘 입찰·현물 어제). "
                "지우지 않고 세어 둬요 — 다음 덤프에서 얹혀요.",
            }
        )

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": dt.date.today().isoformat(),
        "asof": dates[-1],
        "unit": "억원",
        "window": WINDOW,
        "from": dates[0],
        "to": dates[-1],
        "source": {
            "cash": "infomax_API.ktb_investor (유통 · 주체 합 0 인 완결 회계)",
            "auction": "infomax_API.ktb_auction_result (발행 · 억원)",
            "engine": "sauron-v2 backend/app/{ktb_issuance,flow}.py 의 산술을 옮겼다",
        },
        #   ★★★ 가정과 사실을 **자료에서** 가른다 — 화면이 글자로 옮겨 적는다.
        "basis": {
            "split": {
                "value": "둘이 나눠 받는다(합이 100)",
                "kind": "사실",
                "why": "제도다. PD 가 받아 가는 것은 공표된다.",
            },
            "share": {
                "value": PD_SHARE,
                "kind": "가정",
                "why": "PD 는 증권 11 · 은행 7 인데 누가 얼마를 받았는지는 공표되지 않아요.",
                "owner": "[OWNER 2026-10-20] 「금융투자가 60%면 남는 40%는 은행이 하는 거 알고있지?」",
            },
            "supplyDefn": "경쟁 + 비경쟁Ⅱ + 비경쟁Ⅲ(스트립) − 매입 · 일반인 제외 · 교환은 상쇄라 안 셈",
        },
        "counted": {
            "days": len(dates),
            "cashDays": live_fi,
            "auctionDays": len([1 for v in supply if v]),
            "pending": pending,
        },
        "exchangeGap": ex_gap,
        "rows": rows,
        "absent": absent,
    }


def main(argv: list[str]) -> int:
    data = build()
    s, c = data["source"], data["counted"]
    print(f"  유통 {s['cash']}")
    print(f"  발행 {s['auction']}")
    print(f"  창 {data['window']}거래일 · {data['from']} ~ {data['to']} · 단위 {data['unit']}")
    print(f"  현물 실린 날 {c['cashDays']}/{c['days']} · 입찰 있는 날 {c['auctionDays']} · "
          f"못 얹은 입찰 {c['pending']}")
    b = data["basis"]
    print(f"  배분 {b['share']['value']} ({b['share']['kind']}) · "
          f"나눠 받음 ({b['split']['kind']})")
    tail = [r for r in data["rows"] if r["supply"]][-4:]
    print("\n  최근 입찰일 넷 (억원):")
    for r in tail:
        print(f"    {r['date']}  공급 {r['supply']:>9,.0f} → 금투 +{r['fiTake']:>8,.0f} · "
              f"은행 +{r['bkTake']:>8,.0f}   |  금투 유통 {r['fiFlow']:>9,.0f} → 보정 "
              f"{r['fiAdj']:>9,.0f}")
    if data["exchangeGap"]:
        print(f"\n  ⚠ 교환 상쇄가 깨진 날 {len(data['exchangeGap'])}: "
              + " · ".join(f"{k} {v:+,.0f}" for k, v in list(data["exchangeGap"].items())[:5]))
    else:
        print("\n  교환 상쇄 ✓ (안 세도 안전하다)")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason']}")

    if "--write" in argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_bytes(json.dumps(data, ensure_ascii=False, indent=1).encode("utf-8"))
        print(f"\n[썼다] {OUT.relative_to(WEB)} · {OUT.stat().st_size / 1024:.0f}KB")
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
