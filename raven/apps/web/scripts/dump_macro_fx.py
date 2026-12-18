"""FX·원자재 탭(FX · CRS/베이시스 · 원자재) → `public/data/macro_fx.json`.

    python scripts/dump_macro_fx.py            # 찍어만 본다
    python scripts/dump_macro_fx.py --write    # public/data/macro_fx.json 을 쓴다

── 열 이름은 전부 파이썬으로 열어 **실측**했다 (2026-11-02) ──────────────────────
`fred.parquet`  열: date series_id realtime_start value
    `DEXKOUS`  달러당 원 · 9,203행 · 1990-01-03 ~ **2026-10-23**
    `DTWEXBGS` 광범위 달러지수 · 5,217행 · 2006-01-02 ~ **2026-10-23**
    ★ 둘 다 금리 계열(DGS10 은 10-29)보다 **닷새 낡다.** 한 화면에 묶어 「오늘」로
      부르면 거짓이 되므로 **계열마다 asof 를 따로** 넘기고 화면이 각자 찍는다.

`bis_eer.parquet`  40,472행 · 2000-01-01 ~ 2026-10-27
    열: date REF_AREA(CN JP KR US) TIME_PERIOD EER_BASKET(B) `EER_TYPE` FREQ OBS_VALUE UNIT_MEASURE
    ★ **`EER_TYPE` 이 둘이고 주기가 다르다**: `N`(명목)은 FREQ=D 일별 — 9,797행 중
      **6,997행만 값이 있다**(주말·휴일이 NaN), `R`(실질)은 FREQ=M 월별 321행.
      일별과 월별을 한 표에 세우면 「실질이 안 움직인다」로 읽히므로 **패널을 나눈다.**
    ★ 지수 수준은 나라마다 기준이 달라 레벨 비교가 뜻이 없다 ⇒ **변화율(%)**로 읽는다.

`krx_fut.parquet`  6,160행 · 2026-10-02 ~ 2026-10-30 (16일 — KRX OpenAPI 는 이력이 짧다)
    열: date BAS_DD ISU_CD `MKT_NM`(정규·야간) `PROD_NM`(34종) ISU_NM
        TDD_OPNPRC TDD_HGPRC TDD_LWPRC TDD_CLSPRC `CMPPREVDD_PRC`(전일 대비)
        ACC_TRDVOL(거래량) `ACC_TRDVAL`(거래대금 원) ACC_OPNINT_QTY(미결제) SETL_PRC SPOT_PRC
    ★★ **같은 `PROD_NM` 안에 아웃라이트와 캘린더 스프레드가 섞여 있다.** 스프레드는
       `ISU_NM` 에 `SP`, `ISU_CD` 가 `D` 로 시작하고 `ACC_OPNINT_QTY` 가 NaN 이다.
       실측 2026-10-30 에 `미국달러 SP 2611-2612` 가 거래대금 **1,961억**으로 종목 하나처럼
       서 있다 — 안 걸러내면 트리맵에 가짜 칸이 생긴다. ⇒ 아웃라이트만 센다.
    ★ 거래대금 0 인 월물이 많다(실측 통화·금 97행 중 **89행이 0**). 0 은 **참 0**이므로
      표에는 남기고 트리맵에서만 뺀다(면적 0 은 그릴 수 없다). 몇 개를 뺐는지 적는다.
    ★ `MKT_NM='야간'` 은 따로 센다 — 정규와 더하면 하루를 두 번 세게 된다.

`03_data/krw-crs/out/crs_irs_basis.parquet`  18,326행 · 2016-01-04 ~ **2026-09-02**
    열: date tenor(1·2·3·4·5·7·10년) tenor_years crs_pct irs_pct basis_bp
    ⚠ `store_clean` 밖이고 **수동 투입**이라 두 달 낡았다(IA 가 「자동화 필요」로 적어 둔 자리).
      수를 지우지 않고 **낡았다고만** 말한다 — `EmptyState kind="stale"` 의 자리다.

⛔ **이 덤프가 보는 창고에는** 원자재가 금 선물뿐이다. `fred.parquet` 22계열에 WTI·유가·
   곡물이 하나도 없고(`DCOILWTICO` 미수집) `store_clean` 의 parquet 에도 없다 — 파일 수는
   손으로 적지 않고 `store_count()` 가 **다시 센다**(「37파일」로 적었다가 틀렸다: parquet 은
   35 이고 디렉터리 항목이 37 이다).

   ★★★ **「원자재가 없다」로 읽히게 적어 두었던 자리다 — 그건 틀렸다**(2026-11-09 실측).
       `bbg_data.timeseries` 에 **커머디티 22계열**이 산다(`CL1 Comdty` WTI 1,727행
       2020-01-02 ~ 2026-11-06 · `CO1 Comdty` Brent 1,771행 · LME 6 · 곡물 6 · BCOM ·
       BDI …). 집는 쪽은 **`dump_fx_bbg.py` → `fx_bbg.json`** 이고 화면은
       `fx/commodity` 다. 앞 판이 적은 `ydb.wti`(MariaDB) 는 애초에 닿을 필요가 없었다.
       ⇒ 이 파일의 `absent` 는 「세상에 없다」가 아니라 **「이 덤프의 창고에 없고 저 덤프에
         있다」**로 적는다. 창고 하나를 보고 쓴 「없다」가 CLAUDE.md 가 경고한 바로 그
         사고다(2026-11-02 에 세 세션이 같은 자리에서 틀렸다).
"""
from __future__ import annotations

import sys

from dump_macro_common import (
    OUTDIR, STORE, bp, diff, iso, load, num, pct_change, range_pos, source_meta, stamp,
    store_count, write,
)

NAME = "macro_fx"
WINDOW = 250
MONTHS = 60

FX_PAIRS = [
    {"id": "usdkrw", "series": "DEXKOUS", "label": "달러원 (DEXKOUS)",
     "unit": "원/달러", "digits": 2,
     "note": "FRED 가 받는 뉴욕 종가 기준 — 서울 종가와 다르다"},
    {"id": "dxybroad", "series": "DTWEXBGS", "label": "광범위 달러지수 (DTWEXBGS)",
     "unit": "지수 (2006-01=100)", "digits": 3,
     "note": "연준 무역가중 광범위 지수 — ICE 달러지수(DXY)가 아니다"},
]

EER_AREA = {"KR": "한국", "JP": "일본", "CN": "중국", "US": "미국"}

#   KRX 선물 자산군. **통화·원자재를 먼저** 둔다(이 탭의 질문이 그것이다).
#   여기 없는 상품은 `주식·지수` 로 간다 — 몇 개가 그리로 갔는지 건조 실행이 찍는다.
FUT_GROUP = {
    "미국달러 선물": "통화", "엔 선물": "통화", "유로 선물": "통화", "위안 선물": "통화",
    "금 선물": "원자재",
    "3년국채 선물": "금리", "5년국채 선물": "금리", "10년국채 선물": "금리",
    "30년국채 선물": "금리", "3년-10년국채선물스프레드 선물": "금리",
    "3개월무위험금리 선물": "금리",
    "변동성지수 선물": "변동성",
}
FUT_GROUP_ORDER = ["통화", "원자재", "금리", "변동성", "주식·지수"]
FUT_DEFAULT = "주식·지수"

#   `store_clean` 밖이다 — `03_data/krw-crs/out/`. `STORE.parents[1]` 이 `03_data` 다
#   (STORE = …/03_data/collect/store_clean).
CRS_FILE = STORE.parents[1] / "krw-crs" / "out" / "crs_irs_basis.parquet"
CRS_LABEL = "03_data/krw-crs/out/crs_irs_basis.parquet"
CRS_TENORS = ["1년", "2년", "3년", "4년", "5년", "7년", "10년"]


# ── FX ──────────────────────────────────────────────────────────────────────────

def fx_block(today: str) -> tuple[dict, list[dict]]:
    f = load("fred")
    f = f.assign(_d=[iso(x) for x in f["date"]])
    metas = [source_meta("fred", f, "daily", today,
                         note="DEXKOUS·DTWEXBGS 는 금리 계열보다 닷새 낡다(실측 10-23 대 10-29)")]
    rows = []
    for spec in FX_PAIRS:
        g = f[(f["series_id"] == spec["series"]) & f["value"].notna()].sort_values("_d")
        if g.empty:
            rows.append({**spec, "asof": None, "now": None, "chg1d": None, "chg1m": None,
                         "chg1y": None, "range": None, "series": []})
            continue
        ts = [{"t": t, "v": num(v, spec["digits"])} for t, v in zip(g["_d"], g["value"])]
        now = ts[-1]["v"]
        hist = ts[-WINDOW:]
        rows.append({
            "id": spec["id"], "label": spec["label"], "unit": spec["unit"],
            "source": f"fred.{spec['series']}", "note": spec["note"],
            "asof": ts[-1]["t"], "from": ts[0]["t"], "obs": len(ts),
            "now": now,
            #   환율은 **변화율(%)** 로 읽는다. bp 로 적으면 금리와 같은 단위처럼 보인다.
            "chg1d": pct_change(now, ts[-2]["v"]) if len(ts) >= 2 else None,
            "chg1m": pct_change(now, ts[-22]["v"]) if len(ts) >= 22 else None,
            "chg1y": pct_change(now, ts[-251]["v"]) if len(ts) >= 251 else None,
            "range": range_pos([x["v"] for x in hist if x["v"] is not None], now),
            "series": hist,
        })
    return {"rows": rows}, metas


def eer_block(today: str) -> tuple[dict, dict]:
    """실효환율 — 명목(일별)과 실질(월별)을 **따로**. 주기가 다른 둘을 한 표에 세우지 않는다."""
    e = load("bis_eer")
    e = e.assign(_d=[iso(x) for x in e["date"]])
    meta = source_meta("bis_eer", e, "daily", today,
                       note="EER_TYPE N=명목(일별)·R=실질(월별) · 기준이 나라마다 달라 변화율로 읽는다")

    def side(kind: str, step: int, label: str, prev_label: str) -> dict:
        """`step` = 1년치 관측 수. 일별은 250(영업일), 월별은 12.
        ★ 열 이름을 `chgPrev`·`chgYear` 로 둔다 — `chg1`/`chg12` 라고 적으면 일별 판에서
          「12」가 12일인지 12개월인지 화면이 못 말한다."""
        g = e[(e["EER_TYPE"] == kind) & e["OBS_VALUE"].notna()]
        days = sorted({d for d in g["_d"]})
        rows = []
        for area, name in EER_AREA.items():
            a = g[g["REF_AREA"] == area].sort_values("_d")
            ts = [{"t": t, "v": num(v, 3)} for t, v in zip(a["_d"], a["OBS_VALUE"])]
            if not ts:
                continue
            now = ts[-1]["v"]
            hist = ts[-(WINDOW if kind == "N" else MONTHS):]
            rows.append({
                "area": area, "label": name, "unit": "지수",
                "asof": ts[-1]["t"], "obs": len(ts), "now": now,
                "chgPrev": pct_change(now, ts[-2]["v"]) if len(ts) >= 2 else None,
                "chgYear": pct_change(now, ts[-1 - step]["v"]) if len(ts) > step else None,
                "range": range_pos([x["v"] for x in hist if x["v"] is not None], now),
                "series": hist,
            })
        return {"kind": kind, "label": label, "prevLabel": prev_label,
                "asof": days[-1] if days else None, "obs": len(days), "rows": rows}

    return {
        "nominal": side("N", 250, "명목 실효환율 (일별)", "전 영업일"),
        "real": side("R", 12, "실질 실효환율 (월별)", "전월"),
    }, meta


def fut_block(today: str) -> tuple[dict, dict]:
    """KRX 선물 거래대금 트리맵 — **칸 크기 = 거래대금, 색 = 가격 변화**.

    둘을 섞지 않는다: 크기는 「얼마나 크냐」, 색은 「어디로 갔냐」다. 묶음(자산군·상품)에는
    색을 안 입힌다 — 상품마다 가격 단위가 달라(달러선물 1,334 대 국채선물 108) 묶음의
    가격 변화는 **정의되지 않는다.** 색은 **잎(월물)** 에만 선다."""
    k = load("krx_fut")
    k = k.assign(_d=[iso(x) for x in k["date"]])
    meta = source_meta("krx_fut", k, "daily", today,
                       note="KRX OpenAPI · 이력 16일 · PROD_NM 34종 · 정규/야간 분리")

    asof = max(k["_d"])
    reg = k[(k["_d"] == asof) & (k["MKT_NM"] == "정규")].copy()
    #   ★ 캘린더 스프레드 제거 — `ISU_CD` 가 `D` 로 시작하고 미결제가 NaN 인 행.
    spread = reg["ISU_CD"].astype(str).str.startswith("D")
    out = reg[~spread].copy()
    out["_grp"] = [FUT_GROUP.get(str(p), FUT_DEFAULT) for p in out["PROD_NM"]]

    groups = []
    drawn = zero = 0
    for grp in FUT_GROUP_ORDER:
        g = out[out["_grp"] == grp]
        if g.empty:
            continue
        kids = []
        for prod, pg in g.groupby("PROD_NM", dropna=False):
            val = float(pg["ACC_TRDVAL"].fillna(0).sum())
            #   대표 월물 = 거래대금이 가장 큰 월물. 그 월물의 가격 변화율이 이 칸의 색이다.
            top = pg.sort_values("ACC_TRDVAL", ascending=False).iloc[0]
            close = num(top["TDD_CLSPRC"], 4)
            chg = num(top["CMPPREVDD_PRC"], 4)
            prev = None if close is None or chg is None else close - chg
            kids.append({
                "name": str(prod),
                "size": round(val, 0),
                "contract": str(top["ISU_NM"]),
                "close": close,
                "chg": chg,
                "chgPct": pct_change(close, prev),
                "volume": num(pg["ACC_TRDVOL"].fillna(0).sum(), 0),
                "openInterest": num(pg["ACC_OPNINT_QTY"].fillna(0).sum(), 0),
                "months": int(len(pg)),
            })
            if val > 0:
                drawn += 1
            else:
                zero += 1
        kids.sort(key=lambda x: -x["size"])
        groups.append({"name": grp,
                       "size": round(sum(x["size"] for x in kids), 0),
                       "children": kids})

    night = k[(k["_d"] == asof) & (k["MKT_NM"] == "야간")]
    return {
        "asof": asof, "from": min(k["_d"]), "days": k["_d"].nunique(),
        "unit": "원 (거래대금)",
        "groups": groups,
        "mapped": {g: sorted({str(p) for p in out[out["_grp"] == g]["PROD_NM"]})
                   for g in FUT_GROUP_ORDER if (out["_grp"] == g).any()},
        "excluded": {
            "calendarSpreads": int(spread.sum()),
            "zeroTurnoverProducts": zero,
            "drawnProducts": drawn,
            "nightSessionRows": int(len(night)),
            "why": "캘린더 스프레드는 종목이 아니라 두 월물의 차다(실측 2026-10-30 "
                   "`미국달러 SP 2611-2612` 거래대금 1,961억). 거래대금 0 인 상품은 "
                   "면적이 0 이라 못 그린다 — 참 0 이므로 표에는 남는다. "
                   "야간장은 정규와 더하면 하루를 두 번 세게 되므로 따로 둔다.",
        },
    }, meta


# ── CRS · 베이시스 ──────────────────────────────────────────────────────────────

def basis_block(today: str) -> tuple[dict | None, dict | None, dict | None]:
    import datetime as dt

    import pandas as pd

    if not CRS_FILE.is_file():
        return None, None, {"id": "crs", "label": "CRS · IRS 베이시스",
                            "reason": f"{CRS_LABEL} 이 없어요."}
    d = pd.read_parquet(CRS_FILE)
    d = d.assign(_d=[iso(x) for x in d["date"]]).sort_values("_d")
    days = sorted({x for x in d["_d"]})

    #   ★★ **마지막 날은 반쪽이다.** 실측: 2026-09-02 에 `crs_pct` 7행은 있는데
    #   `irs_pct`·`basis_bp` 가 **0행**이다(IRS 는 2026-09-01 에서 끝난다). 마지막 날을
    #   그냥 집으면 베이시스 표가 전부 빈 칸이 되고, 읽는 사람은 「베이시스가 0」으로 읽는다.
    #   ⇒ 베이시스가 **실제로 있는** 마지막 날을 기준일로 쓰고, 남은 꼬리는 수로 적는다.
    full = sorted({x for x in d[d["basis_bp"].notna()]["_d"]})
    asof = full[-1]
    prev = full[-2] if len(full) >= 2 else None
    m1 = full[-22] if len(full) >= 22 else None
    tail = [x for x in days if x > asof]
    age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(asof)).days
    meta = {
        "id": "crs_irs_basis", "file": CRS_LABEL, "rows": int(len(d)),
        "min": days[0], "max": asof, "cadence": "daily",
        "ageDays": age, "level": "stale" if age > 8 else "current",
        "note": f"store_clean 밖 · 수동 투입이라 자동 갱신이 안 된다(IA 가 적어 둔 자리) · "
                f"CRS 만 있고 IRS 가 없는 꼬리 {len(tail)}일",
    }

    def at(day: str, tenor: str, col: str):
        g = d[(d["_d"] == day) & (d["tenor"] == tenor)]
        return num(g[col].iloc[0], 4) if len(g) else None

    rows = []
    for tenor in CRS_TENORS:
        crs, irs = at(asof, tenor, "crs_pct"), at(asof, tenor, "irs_pct")
        basis = at(asof, tenor, "basis_bp")
        rows.append({
            "tenor": tenor, "unit": "%",
            "crs": crs, "irs": irs, "basis": basis,
            "crsD1": bp(crs, at(prev, tenor, "crs_pct")) if prev else None,
            "irsD1": bp(irs, at(prev, tenor, "irs_pct")) if prev else None,
            "basisD1": diff(basis, at(prev, tenor, "basis_bp"), 1) if prev else None,
            "basisD1m": diff(basis, at(m1, tenor, "basis_bp"), 1) if m1 else None,
        })

    #   3년·10년 베이시스 시계열 — 베이시스는 **bp** 라 커브(%)와 패널을 나눈다.
    series = {}
    for tenor in ("3년", "10년"):
        g = d[d["tenor"] == tenor].sort_values("_d")
        ts = [{"t": t, "v": num(v, 1)} for t, v in zip(g["_d"], g["basis_bp"])]
        series[tenor] = ts[-WINDOW:]

    return {
        "asof": asof, "from": days[0], "days": len(days), "fullDays": len(full),
        "ageDays": age, "stale": age > 8,
        "crsOnlyTail": tail,
        "tenors": CRS_TENORS, "rows": rows, "basisSeries": series,
    }, meta, None


# ── 원자재 ──────────────────────────────────────────────────────────────────────

def commodity_block(fut: dict) -> tuple[dict, dict]:
    """금 선물 하나뿐이다. **없는 것을 0 으로 그리지 않는다.**"""
    gold = None
    for g in fut["groups"]:
        if g["name"] != "원자재":
            continue
        gold = {"asof": fut["asof"], "unit": "원/g", "rows": g["children"]}
    #   ⚠ **「없다」가 아니라 「여기 없고 저기 있다」**로 적는다. 앞 판은 이 자리에
    #     「유가가 하나도 없다」로 적었고 그건 틀렸다 — 창고 하나(store_clean)만 보고
    #     `bbg_data.timeseries` 를 안 봤다(2026-11-09 실측으로 고침).
    absent = {
        "id": "wti",
        "label": "WTI · 유가 · 곡물 — 다른 덤프가 맡는다",
        "reason": "이 덤프의 창고에는 원자재 가격이 없어요. fred.parquet 22계열에 유가가 "
                  f"없고(DCOILWTICO 미수집) store_clean 의 parquet {store_count()}개에도 "
                  "없어서 여기서는 KRX 금 선물만 서 있어요. 원자재 자체는 "
                  "bbg_data.timeseries 의 커머디티 22계열(CL1 Comdty WTI 1,727행 "
                  "2020-01-02~2026-11-06 · CO1 Comdty Brent · LME 6 · 곡물 6 · BCOM · "
                  "BDI)에 있고, dump_fx_bbg.py 가 집어 fx_bbg.json 으로 쓰고 fx/commodity "
                  "화면이 읽어요.",
    }
    return gold or {"asof": fut["asof"], "unit": "원/g", "rows": []}, absent


# ── 조립 ────────────────────────────────────────────────────────────────────────

def build() -> dict:
    s = stamp()
    today = s["today"]
    sources: list[dict] = []
    absent: list[dict] = []

    fx, fx_metas = fx_block(today)
    sources += fx_metas
    eer, eer_meta = eer_block(today)
    sources.append(eer_meta)
    fut, fut_meta = fut_block(today)
    sources.append(fut_meta)
    basis, basis_meta, basis_absent = basis_block(today)
    if basis_meta:
        sources.append(basis_meta)
    if basis_absent:
        absent.append(basis_absent)
    gold, gold_absent = commodity_block(fut)
    absent.append(gold_absent)

    #   ★ **둘을 쪼갰다**(2026-11-09). 앞 판은 「NDF · 서울 종가」를 한 칸으로 묶어
    #     못 받았다고 적었는데 **서울 종가는 있다** — bbg `USDKRW Curncy`(2026-11-06)가
    #     `dump_fx_bbg.py` 를 지나 `fx/fx` 화면에 뉴욕 종가와 두 줄로 나란히 서고 1,617일
    #     대사까지 선다. 둘을 한 칸에 묶어 두면 있는 것까지 없다고 말한다.
    #     NDF 만 참으로 없다 — 센 자리를 이름으로 적는다.
    absent.append({
        "id": "ndf",
        "label": "NDF 호가",
        "reason": "store_clean 에 NDF 호가가 없고 bbg_data.timeseries 의 환율 30계열에도 "
                  "없어요(현물과 달러지수 둘뿐). IA 가 적었던 infomax.krw_intra 는 "
                  "MariaDB 라 이 덤프가 닿지 않아요. 서울 종가는 따로예요 — 그건 bbg "
                  "USDKRW Curncy 로 fx_bbg.json 에 있고 fx/fx 가 뉴욕 종가(FRED DEXKOUS)와 "
                  "두 줄로 세워요. 둘은 다른 수라서 섞지 않고 이름에 어느 쪽인지 적어요.",
    })

    return {
        **s,
        "sources": sources,
        "absent": absent,
        "fx": {**fx, "eer": eer, "futures": fut},
        "basis": basis,
        "commodity": {"gold": gold},
    }


def main() -> None:
    data = build()
    print(f"  오늘 {data['today']}  생성 {data['generated']}")
    for s in data["sources"]:
        print(f"  {s['id']:<17} 행 {s['rows']:>9,}  {s['min']} → {s['max']}  "
              f"{s['cadence']:<9} 나이 {s['ageDays']}일 {s['level']}")
    print("  ── FX")
    for r in data["fx"]["rows"]:
        print(f"     {r['label']:<30} {r['asof']}  {r['now']!s:>10} {r['unit']:<18}"
              f" Δ1일 {r['chg1d']!s:>7}%  Δ1년 {r['chg1y']!s:>7}%")
    for side in ("nominal", "real"):
        e = data["fx"]["eer"][side]
        print(f"     [{e['label']}] {e['asof']} · 관측 {e['obs']}")
        for r in e["rows"]:
            print(f"        {r['label']:<6} {r['now']!s:>9}  Δ{e['prevLabel']} {r['chgPrev']!s:>7}%  "
                  f"Δ1년 {r['chgYear']!s:>7}%  ({r['asof']} · {r['obs']}관측)")
    f = data["fx"]["futures"]
    print(f"  ── KRX 선물 트리맵 {f['asof']} ({f['days']}일)")
    for g in f["groups"]:
        print(f"     [{g['name']}] 거래대금 {g['size']/1e12:.2f}조")
        for c in g["children"][:4]:
            print(f"        {c['name']:<22} {c['size']/1e12:>7.3f}조  "
                  f"{c['contract']:<26} 종가 {c['close']!s:>10} Δ {c['chgPct']!s:>7}%")
    print(f"     걸러낸 것: {f['excluded']}")
    print("     자산군 지도:")
    for g, prods in f["mapped"].items():
        print(f"        {g}: {len(prods)}종 {prods if len(prods) <= 6 else prods[:6] + ['…']}")
    b = data["basis"]
    if b:
        print(f"  ── CRS 베이시스 {b['asof']} (나이 {b['ageDays']}일 · stale={b['stale']})")
        for r in b["rows"]:
            print(f"     {r['tenor']:<5} CRS {r['crs']!s:>7}%  IRS {r['irs']!s:>7}%  "
                  f"베이시스 {r['basis']!s:>8}bp  Δ전일 {r['basisD1']!s:>7}bp")
    print("  ── 원자재")
    for r in data["commodity"]["gold"]["rows"]:
        print(f"     {r['name']:<10} {r['contract']:<20} 종가 {r['close']!s:>10} "
              f"Δ {r['chgPct']!s:>7}%  거래대금 {r['size']/1e8:.1f}억")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:120]}")

    if "--write" not in sys.argv:
        print(f"  (안 썼다. `--write` 를 붙이면 {OUTDIR.name}/{NAME}.json 을 쓴다)")
        return
    write(NAME, data)


if __name__ == "__main__":
    main()
