"""위험 탭(손실·헤지) + 커브 탭(변동성) 이 읽는 **긴 시계열** → `public/data/risk.json`.

    python scripts/dump_risk.py            # 찍어만 본다 (아무 파일도 안 쓴다)
    python scripts/dump_risk.py --write    # public/data/risk.json 을 쓴다

왜 덤프인가 — 세 화면이 **10년치 일별**을 본다(σ20 의 520주 분포 · 주간 실현분포의 95%
꼬리 · 63영업일 창 최악). 그 자료는 레거시 `/api/surface3d` 안에 있는데 그 응답이
**2.0MB** 다. 매 요청마다 2MB 를 받아 파싱하는 화면은 데스크 도구가 아니다. 그래서 여기서
한 번 받아 **필요한 조각만** 떼어 둔다. 셈은 하지 않는다 — 전부 `lib/risk.ts` 가 한다
(캐논 「화면은 셈하지 않는다」의 짝: 셈은 **한 곳**이어야 하고, 그 한 곳은 시험이 있는 쪽이다).

⚠ 그래서 이 덤프는 **낡는다.** 낡음을 숨기지 않으려고 `asof` 와 레거시의 신선도를 같이
  적어 둔다 — 화면이 그걸 읽어 「낡았다」를 말한다. 수를 지우지 않고 낡았다고만 말한다.

── 열 이름은 전부 HTTP 로 열어 **실측**했다 (2026-11-02, :8200 live) ───────────────
`GET /api/surface3d`  (2.0MB · 캐시됨)
    `unit`='%' · `stride` · `creditTypes` · `creditDefault` · `cd` · `pools`
    `cd`    = {dates[2665], values[2665]}  **CD 91일물(%)** · 2016-01-18 ~ 2026-10-30
              (앞 10영업일이 null — 「0」이 아니라 못 잰 것이다)
    `pools` 15개 — `swap`·`govt`·`bss`·`credit:*`·`crd:*`
    `pools.swap`  = {label='스왑', unit='%', asof, tenors[8], dates[2665], z[8][2665],
                     inversionPair, inversionBp, missingNodes, start}
         tenors  = [{t:'6M',years:0.5}, 9M, 1Y, 1.5Y, 2Y, 3Y, 5Y, 10Y]
         dates   2016-01-04 ~ 2026-10-30 · z[테너][날짜] = 수준(%) · 결측 0
         ★ `z` 가 `GET /api/series/{t}` 의 `points[].v` 와 **2,665일 전건 일치**(실측).
           한 번 받아 여덟 테너를 다 쓰는 쪽이 여덟 번 받는 것보다 싸고, 같은 수다.
    `pools.govt`  = 같은 모양 · tenors 12(3M~30Y) · dates **1,675(2020-01-02~)**
         ⚠ 국고는 **6.8년뿐**이다. 주간 리포트 [E] 의 룩백은 10년이므로 이 화면은
           국고가 아니라 **스왑(IRS 제로커브)** 을 쓴다. 까닭을 화면에 적는다.

`GET /api/dv01/{tenor}`  (0.1KB · 즉시)
    {id, kind='outright', legs:[{tenor, `dv01`, notional}], residual}
    `dv01` = **파 스왑 애뉴이티(PV01)** — 명목 1단위당. `legs[0].dv01` 하나만 쓴다.
    ★ 만원/bp 환산: 명목 100억 × PV01 × 1bp = 100e8 × PV01 × 1e-4 원 = **PV01 × 100 만원**.
      실측 대사(2026-10-30 IRS 대 리포트 2026-08-21 국고):
        6M 49.4/49 · 1Y 97.9/97 · 1.5Y 145.4/145 · 2Y 192.1/191 · 3Y 282.9/281 · 10Y 829/803

`GET /api/universe/series/{id}`  (109~264KB)
    {id, unit, points:[{t, v, d}], ...}  — `d` 는 전일 대비(bp), `v` 는 수준
    `GOVT-3Y`·`GOVT-10Y`      unit='%'   n=1,675 · 2020-01-02 ~
    `FUT-KTB3-IY`·`FUT-KTB10-IY` unit='%' n=3,640 · **2012-01-02 ~** (선물 내재금리)
    ★★ **선물 내재금리에는 롤 점프가 있다.** 최종거래일(3·6·9·12월 셋째 화요일)에
       계열이 다음 월물로 갈아타면서 하루 **+27bp** 같은 수가 찍힌다(2022-06-21 실측,
       같은 날 국고는 −0.8bp). 안 빼면 β 가 조용히 망가진다 — 실측:
         3Y  26주 β 0.721 ρ 0.906 잔차σ 1.879  →  최종거래일만 빼면 β 0.865 ρ 0.979 잔차σ 0.906
         10Y 26주 β 0.926 ρ 0.980 잔차σ 1.077  →                     β 0.957 ρ 0.990 잔차σ 0.752
       부록이 ρ(3년) = −0.98 이라 적어 둔 수와 **빼고 난 쪽**이 맞는다.
       ⇒ 걸러내기는 여기서 하지 않는다. 날짜를 그대로 넘기고 `lib/risk.ts` 의
         `isFuturesRollDay()` 가 **코드로** 빼고, 몇 개를 뺐는지 화면이 적는다.
       ⚠ 창을 더 넓혀도(최종거래일 −5 ~ +1 영업일) β·ρ 는 거의 안 움직이고 잔차σ 만
         줄어든다 ⇒ **가장 좁은 창**(최종거래일 하루)을 쓴다. 넓히면 그건 자료 고르기다.

⛔ 못 담는 것 — `absent` 에 이름으로 적는다(그냥 빈 칸으로 두면 「0」으로 읽힌다):
   · Δ1주 — 레거시의 변화분은 전일·월초·연초 셋이다.
   · 국고 민평 10년 룩백 — `pools.govt` 가 2020-01-02 부터다.
   · 크레딧 판정(주의/해석보류) — 「스프레드 무변화일 비중」이 필요한데 레거시가 안 준다.
   · 북 포지션 — **어디에도 없다.** 그래서 이 덤프의 모든 수는 명목 100억 1단위 기준이다.
"""
from __future__ import annotations
import os

import datetime as dt
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
OUTDIR = WEB / "public" / "data"
NAME = "risk"

BASE = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/"

#: 명목 단위 — 주간 리포트 [E] 와 **같은 기준**(「명목 100억 매수」). 북이 아니다.
NOTIONAL_EOK = 100

#: 헤지 짝. 국채선물은 3년·10년뿐이다(레거시 `absent` 가 5년이 없다고 적어 둔다).
HEDGE_PAIRS = [
    ("3Y", "GOVT-3Y", "국고 3Y", "FUT-KTB3-IY", "3년 국채선물 내재금리"),
    ("10Y", "GOVT-10Y", "국고 10Y", "FUT-KTB10-IY", "10년 국채선물 내재금리"),
]


def get(path: str) -> dict:
    url = BASE + path
    try:
        with urllib.request.urlopen(url, timeout=180) as r:
            raw = r.read()
    except (urllib.error.URLError, TimeoutError) as exc:
        #   까닭을 지어내지 않는다 — 아는 사실은 「닿지 못했다」 하나다.
        raise SystemExit(f"⛔ 레거시에 닿지 못했다: {url}\n   {exc}") from exc
    print(f"  GET /api/{path}  {len(raw) / 1024:.0f}KB")
    return json.loads(raw.decode("utf-8"))


def swap_block() -> tuple[dict, dict, dict]:
    """스왑 풀 · CD91 · 국고 풀의 기간. `surface3d` 한 번으로 셋을 다 뗀다."""
    s3 = get("surface3d")
    swap = s3["pools"]["swap"]
    govt = s3["pools"]["govt"]
    cd = s3["cd"]
    block = {
        "label": "IRS 제로커브",
        "table": "mkt_irs_close (레거시 /api/surface3d pools.swap)",
        "unit": swap["unit"],
        "asof": swap["asof"],
        "tenors": [t["t"] for t in swap["tenors"]],
        "years": [t["years"] for t in swap["tenors"]],
        "dates": swap["dates"],
        "levels": swap["z"],
    }
    cd91 = {
        "label": "CD 91일",
        "table": "레거시 /api/surface3d cd",
        "unit": "%",
        "dates": cd["dates"],
        "values": cd["values"],
    }
    govt_span = {
        "label": "국고 민평",
        "from": govt["dates"][0],
        "to": govt["dates"][-1],
        "obs": len(govt["dates"]),
        "tenors": [t["t"] for t in govt["tenors"]],
    }
    return block, cd91, govt_span


def dv01_block(tenors: list[str]) -> dict:
    out: dict[str, float] = {}
    for t in tenors:
        body = get("dv01/" + urllib.parse.quote(t))
        legs = body.get("legs") or []
        if not legs:
            continue
        out[t] = legs[0]["dv01"]
    return out


def series_points(sid: str) -> dict[str, float]:
    body = get("universe/series/" + urllib.parse.quote(sid))
    return {p["t"]: p["v"] for p in body.get("points", []) if p.get("v") is not None}


def hedge_block() -> dict:
    out: dict[str, dict] = {}
    for key, cash_id, cash_label, fut_id, fut_label in HEDGE_PAIRS:
        cash = series_points(cash_id)
        fut = series_points(fut_id)
        #   **둘 다 값이 있는 날만.** 한쪽이 없는 날을 채우면 없는 관측을 짓는 것이다.
        days = sorted(set(cash) & set(fut))
        out[key] = {
            "cashId": cash_id,
            "cashLabel": cash_label,
            "futId": fut_id,
            "futLabel": fut_label,
            "unit": "%",
            "dates": days,
            "cash": [cash[d] for d in days],
            "fut": [fut[d] for d in days],
        }
    return out


def build() -> dict:
    health = get("health")
    swap, cd91, govt_span = swap_block()
    dv01 = dv01_block(swap["tenors"])
    hedge = hedge_block()
    now = dt.datetime.now().astimezone()

    return {
        "generated": now.isoformat(timespec="seconds"),
        "today": now.date().isoformat(),
        "asof": health["asof"],
        "freshness": health["freshness"],
        "notionalEok": NOTIONAL_EOK,
        "swap": swap,
        "dv01": dv01,
        "cd91": cd91,
        "hedge": hedge,
        "sources": [
            {
                "id": "swap",
                "label": swap["label"],
                "table": swap["table"],
                "from": swap["dates"][0],
                "to": swap["dates"][-1],
                "obs": len(swap["dates"]),
                "note": "국고 민평이 2020-01-02 부터라 10년 룩백이 되는 쪽을 골랐다",
            },
            {
                "id": "dv01",
                "label": "파 스왑 애뉴이티 (PV01)",
                "table": "레거시 /api/dv01/{tenor}",
                "from": swap["asof"],
                "to": swap["asof"],
                "obs": len(dv01),
                "note": "같은 부트스트랩 커브에서 나온다 — σ 와 DV01 이 다른 악기가 되지 않는다",
            },
            {
                "id": "cd91",
                "label": cd91["label"],
                "table": cd91["table"],
                "from": next((d for d, v in zip(cd91["dates"], cd91["values"]) if v is not None), ""),
                "to": cd91["dates"][-1],
                "obs": sum(1 for v in cd91["values"] if v is not None),
                "note": "캐리의 조달금리 — 주간 리포트 규약이 CD 91D 다",
            },
            *[
                {
                    "id": f"hedge:{k}",
                    "label": f"{v['cashLabel']} 대 {v['futLabel']}",
                    "table": f"레거시 /api/universe/series/{v['cashId']} × {v['futId']}",
                    "from": v["dates"][0],
                    "to": v["dates"][-1],
                    "obs": len(v["dates"]),
                    "note": "최종거래일 롤 점프는 lib/risk.ts 가 코드로 뺀다",
                }
                for k, v in hedge.items()
            ],
        ],
        "absent": [
            {
                "id": "position",
                "label": "북 포지션",
                "reason": "어디에도 없어요. 그래서 이 화면의 모든 수는 명목 100억 1단위 기준이고, "
                          "북의 손실이 아니에요.",
            },
            {
                "id": "w1",
                "label": "Δ1주",
                "reason": "레거시가 주는 변화분은 전일·월초·연초 셋이에요. 주간 리포트의 Δ1주 자리라 "
                          "월초로 대신 적었어요.",
            },
            {
                "id": "govt10y",
                "label": "국고 민평 10년 룩백",
                "reason": f"국고 풀이 {govt_span['from']} 부터라 {govt_span['obs']}영업일뿐이에요. "
                          "10년 룩백이 되는 IRS 제로커브로 쟀어요.",
            },
            {
                "id": "creditverdict",
                "label": "크레딧 판정 (주의 · 해석보류)",
                "reason": "「스프레드 무변화일 비중」이 필요한데 레거시가 그 비중을 안 줘요. "
                          "수준과 변화만 적었어요.",
            },
            {
                "id": "fut5y",
                "label": "5년 국채선물 헤지",
                "reason": "테이블이 없어요. 국채선물은 3년과 10년만 있어요.",
            },
        ],
    }


def summarise(data: dict) -> None:
    swap = data["swap"]
    print(f"\nasof {data['asof']} · 신선도 {data['freshness']['level']} "
          f"· 명목 {data['notionalEok']}억 기준")
    print(f"스왑 {len(swap['tenors'])}테너 × {len(swap['dates'])}영업일 "
          f"({swap['dates'][0]} ~ {swap['dates'][-1]})")
    print(f"{'테너':6} {'PV01':>9} {'DV01(만원/bp)':>14} {'최근 수준(%)':>12}")
    for i, t in enumerate(swap["tenors"]):
        pv = data["dv01"].get(t)
        last = next((v for v in reversed(swap["levels"][i]) if v is not None), None)
        pvs = "못 잼" if pv is None else f"{pv:9.6f}"
        d01 = "못 잼" if pv is None else f"{pv * 100:14.1f}"
        print(f"{t:6} {pvs:>9} {d01:>14} {last:12}")
    for k, v in data["hedge"].items():
        print(f"헤지 {k:4} {v['cashLabel']} 대 {v['futLabel']} · {len(v['dates'])}일 "
              f"({v['dates'][0]} ~ {v['dates'][-1]})")
    print(f"원천 {len(data['sources'])} · 못 담은 것 {len(data['absent'])}")


def write(data: dict) -> None:
    """쓰고 **되읽는다.** 「썼다」와 「읽힌다」는 다르다(인코딩·권한·경로)."""
    OUTDIR.mkdir(parents=True, exist_ok=True)
    out = OUTDIR / f"{NAME}.json"
    #   들여쓰기를 넣지 않는다 — 수가 25,000개라 들여쓰면 파일이 세 배가 된다.
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    back = json.loads(out.read_text(encoding="utf-8"))
    assert back["swap"]["levels"] == data["swap"]["levels"], "되읽은 수가 다르다"
    kb = out.stat().st_size / 1024
    print(f"\n[쓴 뒤 되읽음] public/data/{NAME}.json · {kb:.0f}KB "
          f"· 테너 {len(back['swap']['tenors'])} · 영업일 {len(back['swap']['dates'])} "
          f"· 원천 {len(back['sources'])} · 못 담은 것 {len(back['absent'])}")


def main(argv: list[str]) -> int:
    data = build()
    summarise(data)
    if "--write" in argv:
        write(data)
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
