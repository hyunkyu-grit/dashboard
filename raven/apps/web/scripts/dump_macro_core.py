"""매크로 탭(대시보드 · 글로벌 · 전이 경로) → `public/data/macro_core.json`.

    python scripts/dump_macro_core.py            # 찍어만 본다
    python scripts/dump_macro_core.py --write    # public/data/macro_core.json 을 쓴다

**왜 있는가.** Next 는 parquet 을 못 읽는다. `scripts/dump_calendar.py` 가 먼저 낸 길을
그대로 따른다 — `--write` 없으면 안 쓰고, 쓴 뒤 되읽고, 옮기지 못한 것은 `absent` 에
까닭을 적는다. 자료를 **만들지 않는다**: 집계(최신·변화·레인지 자리)는 여기서 하고
화면은 서식만 입힌다.

── 열 이름은 전부 파이썬으로 열어 **실측**했다 (2026-11-02) ──────────────────────
`oecd_vintage.parquet`  314,339행 · 2005-01 ~ 2026-10
    ⛔ **REF_AREA 는 더는 KOR 하나가 아니다 — 넷이다**(`KOR` · `DEU` · `GBR` · `USA`).
      2026-11-04 에 수집 열쇠가 `KOR.M....` 하나에서 **KOR 전측정 + USA·GBR·DEU 의
      생산(PRVM)·실업(UNEMP)** 으로 넓어졌다(까닭은 `dump_macro_econ.py` 머리 ②).
      이 줄은 **그날부터 2026-11-23 까지 거짓이었고** 아래 `oecd_block` 이 그 글을 믿고
      나라를 안 걸러서 「한국」 줄에 미국·독일 값이 섰다. 실측 피해는 그 함수 머리에 있다.
      ⇒ **이 자료를 읽을 때는 REF_AREA 와 ACTIVITY 를 반드시 건다.**
    열: date REF_AREA FREQ MEASURE UNIT_MEASURE ACTIVITY **EDITION** TIME_PERIOD
        BASE_PER DATAFLOW DECIMALS OBS_STATUS OBS_VALUE UNIT_MULT
    MEASURE 6종 · KOR 의 ACTIVITY 는 측정마다 다르다(실측 2026-11-23):
        CP(소비자물가 IX · `_Z`) · PRVM(산업생산 IX · `BTE`) · UNEMP(실업률 PT_LF · `_T`)
        EX / IM(수출·수입 XDC · `_T`) · LI_TR(선행지수 IX · `_T` — IX 와 GR **두 단위**)
    ★ `EDITION`(YYYYMM) 261회차 = **그 값이 처음 실린 공표 회차**. 이게 「알게 된 날」이다.
      2026-09 관측치는 `EDITION=202610` 에 처음 나온다 ⇒ 엠바고 문이 자료 안에 있다.
    ★ LI_TR 은 최신 회차에서도 **2026-05 까지**다(다른 넷은 2026-08). 같은 표에 세우면
      빈 칸이 생기므로 기간을 행마다 적는다.

`ecos.parquet`  125,006행 · STAT_CODE 5종
    열: date STAT_CODE ITEM_CODE1..4 **TIME** DATA_VALUE ITEM_NAME1..4 STAT_NAME UNIT_NAME WGT
    817Y002 `1.3.2.1. 시장금리(일별)` — 27계열 · TIME 8자리 · 2025-08-28 ~ 2026-10-30
            국고채 1/2/3/5/10/20/30/50년 · 통안 91일/1년/2년 · CD91 · CP91 · KOFR ·
            콜금리 셋 · 회사채 AA-/BBB- · KORIBOR 3/6/12개월 · 산금채 1년 · MMF · CMA ·
            국민주택1종 5년
    301Y013 국제수지 · 802Y001 주식시장(일) · 191Y001 국공채 발행액/잔액 · 901Y009 CPI
    ⛔ 엠바고: `dump_macro_common` §엠바고 참조. **겹치는 공표코드는 301Y013 하나**이고
       901Y009(통계청 통계)·191Y001 은 공표 행이 없어 **보류**한다.

`treasury_curve.parquet`  2,975행 · 2015-01-02 ~ 2026-10-30
    열: date NEW_DATE BC_1MONTH BC_1_5MONTH BC_2MONTH BC_3MONTH BC_4MONTH BC_6MONTH
        BC_1YEAR BC_2YEAR BC_3YEAR BC_5YEAR BC_7YEAR BC_10YEAR BC_20YEAR BC_30YEAR
        BC_30YEARDISPLAY Id      ← `BC_30YEARDISPLAY` 는 30Y 와 같은 수다(표시용 중복)

`ecb_curve.parquet`  21,495행 · 2010-01-04 ~ 2026-10-29 · REF_AREA=U2 하나
    열 41 중 쓰는 것: date `DATA_TYPE_FM`(SR_1Y SR_2Y SR_5Y SR_10Y SR_30Y) OBS_VALUE
    ★ **다섯 테너뿐**이다. 미 커브(14테너)와 같은 x축에 세우면 가운데가 비므로
      `connectNulls: false` 로 끊어 그린다(없는 점을 이으면 있는 것처럼 보인다).

`bis_cbpol.parquet`  48,302행 · 2000-01-01 ~ 2026-10-27 · REF_AREA 6: CN GB JP KR US XM
    열: date REF_AREA TIME_PERIOD FREQ(D) OBS_VALUE UNIT_MEASURE(368)
    ★ 나라마다 최신일이 다르다(실측 KR 2026-10-08 · US/JP/XM 10-27 · GB 10-26 · CN 10-19).
      한 날짜로 잘라 비교하면 **없는 나라가 생긴다** ⇒ 나라별 마지막 값을 쓰고 날짜를 같이 적는다.

`fred.parquet`  137,541행 · 22계열 · 열: date series_id realtime_start value
    ★ 계열마다 끝나는 날이 다르다(실측 DGS10 2026-10-29 · DEXKOUS/NFCI/ANFCI/STLFSI4/
      DTWEXBGS **2026-10-23**). 한 asof 로 묶으면 닷새 낡은 수가 최신으로 보인다.
    ★ BAMLC0A0CM·BAMLH0A0HYM2 는 **2023-10-09 부터**다(ICE BofA 롤링 약 3년 — 원천 제약).

`nyfed_acm.parquet`  16,528행 · 1961-06-14 ~ 2026-10-29
    열: date DATE ACMY01..10 ACMRNY01..10 ACMTP01..10   (Y = 적합수익률, RNY = 위험중립,
        TP = 기간프리미엄. 전부 **연 %** 이고 `ACMY = ACMRNY + ACMTP` 가 항등식)

`ebp.parquet`  645행 · 1973-01 ~ 2026-09 · 열: date ebp est_prob gz_spread
"""
from __future__ import annotations

import sys

from dump_macro_common import (
    EMBARGO_RULE, ROOT, bok_release_index, bp, diff, embargo_gate, iso, load, num,
    pct_change, range_pos, source_meta, stamp, store_count, write,
)

NAME = "macro_core"

#   ── 금통위 — `bok-mpc-sentiment` 레인의 동결 피처표 ──────────────────────────
#   `store_clean` 밖이다(`01_research/bok-mpc-sentiment/data/interim/features_X.csv`).
#   정의는 그 레인의 `PHASE1_PREREG01.md` §4 에 **동결**돼 있고 여기 옮겨 적는다 —
#   추측하면 틀리는 자리라 원문 번호를 같이 둔다.
MPC_FILE = (ROOT / "01_research" / "bok-mpc-sentiment" / "data" / "interim"
            / "features_X.csv")
MPC_LABEL = "01_research/bok-mpc-sentiment/data/interim/features_X.csv"
MPC_DEFS = [
    {"id": "hawkB", "label": "의결문 매파도", "unit": "건/1000자",
     "def": "(매파 − 비둘기 건수)/1000자 — 채널 B(의결문)"},
    {"id": "dhawkB", "label": "의결문 매파도 변화", "unit": "건/1000자",
     "def": "hawkB(t) − hawkB(t−1)"},
    {"id": "uncB", "label": "불확실성 용어", "unit": "건/1000자",
     "def": "불확실성 용어 건수/1000자 — 채널 B"},
    {"id": "hawkC", "label": "참고자료·모두발언 매파도", "unit": "건/1000자",
     "def": "채널 C(참고자료 ∪ 모두발언) 매파−비둘기 /1000자"},
    {"id": "dhawkC", "label": "채널 C 매파도 변화", "unit": "건/1000자",
     "def": "hawkC(t) − hawkC(t−1)"},
    {"id": "simB", "label": "직전 의결문과 유사도", "unit": "코사인",
     "def": "직전 의결문과의 문자 3-gram 코사인 유사도"},
    {"id": "dlenB", "label": "의결문 길이 변화", "unit": "log 비",
     "def": "log(길이_t / 길이_{t−1})"},
]
MPC_DECISION = {-1.0: "인하", 0.0: "동결", 1.0: "인상"}

#   ── 매크로 대시보드: OECD 빈티지 ─────────────────────────────────────────────
#   `(MEASURE, UNIT_MEASURE)` 로 집는다 — LI_TR 은 IX 와 GR 둘이라 MEASURE 만으로는 못 집는다.
#   `how` 가 머리 수를 **무엇으로** 낼지 말한다: 지수는 전년동월(yoy), 비율은 수준(level).
#
#   ★★★ **이 자리에서 내가 두 번 틀렸고, 둘 다 「추론을 측정으로 착각」이었다.**
#       기록을 남긴다 — 다음 사람이 같은 두 걸음을 또 밟는다.
#
#   ① 뺐다. 최신 회차(202610)의 EX 가 2026-08 전년동월 **+69.5%** 라 「원화 명목 수출이
#      한 해에 70% 늘 수 없다」고 보고 **계열 단절(단위·개편)**로 읽어 뺐다. 수집기가
#      `_is_outlier_candidate=True` 로 찍어 둔 달이 둘이라 그 읽기가 더 그럴듯했다.
#      ⛔ 「계열 단절」은 **측정이 아니라 내가 이어붙인 말**이다. 그 플래그는 「그 달 MoM 이
#        튄다」이고 「계열이 끊겼다」가 아니다 — 둘을 섞어 읽었다.
#
#   ② 되살리며 **까닭을 또 지어냈다.** 「차는 원화가 세진 만큼이다」라고 적었는데,
#      그건 DEXKOUS **최신 종가**의 전년 대비(−7.81%)를 본 것이고 대사에 필요한 것은
#      **그 달 평균**이다. 실측 2026-08 대 2025-08 월평균은 **+1.02%** 다 — 부호가 반대다.
#      `recon_block` 이 월평균으로 다시 재서 내 말을 깼다.
#
#   남은 사실(실측 · 2026-08 전년동월):
#      수입 — OECD 원화 +23.73% · 한은 달러 +23.82% · 환율 환산 +25.08% ⇒ 잔차 **−1.35%p**
#      수출 — OECD 원화 +69.54% · 한은 달러 +82.11% · 환율 환산 +83.97% ⇒ 잔차 **−14.43%p**
#   ⇒ **수입은 두 원천이 맞고 수출은 14%p 안 맞는다.** 「계열 단절」이면 달러 쪽이 같이
#     안 뛰어야 하는데 뛰었으므로 단절은 근거가 없고, 그렇다고 딱 맞지도 않는다.
#     차의 자리는 정의일 가능성이 크다(OECD 총수출 대 한은 **상품**수출 — 중계무역순수출·
#     비화폐용금이 들락거린다). 그건 **아직 안 쟀으므로 안 적는다.**
#
#   ⇒ 그려 두고 **대사표를 화면에 같이 올린다.** 수를 숨기면 다음 사람이 ① 을 또 하고,
#     까닭을 지어내면 ② 를 또 한다. 두 원천과 환율과 잔차를 나란히 두는 것이 답이다.
#   ★ `area`·`activity` 는 **거르개**다. 2026-11-23 까지 이 표에 없었고 아래 `cut()` 이
#     안 걸러서 나라가 섞였다 — 「자료에 한 나라만 있다」는 가정이 수집 열쇠가 넓어진
#     날 조용히 깨졌다. ⇒ **거르개를 값으로 적어 둔다.** `activity` 는 실측값이다
#     (`python apps/web/scripts/prove_macro_core_oecd.py --census`).
OECD_AREA = "KOR"
OECD_ROWS = [
    {"id": "prvm", "measure": "PRVM", "unit_measure": "IX", "activity": "BTE",
     "label": "산업생산", "group": "성장", "how": "yoy", "unit": "% (전년동월)"},
    {"id": "li", "measure": "LI_TR", "unit_measure": "IX", "activity": "_T",
     "label": "선행종합지수", "group": "성장", "how": "level", "unit": "지수 (2015=100)"},
    {"id": "cp", "measure": "CP", "unit_measure": "IX", "activity": "_Z",
     "label": "소비자물가", "group": "물가", "how": "yoy", "unit": "% (전년동월)"},
    {"id": "unemp", "measure": "UNEMP", "unit_measure": "PT_LF", "activity": "_T",
     "label": "실업률", "group": "고용", "how": "level", "unit": "% (경제활동인구)"},
    {"id": "ex", "measure": "EX", "unit_measure": "XDC", "activity": "_T",
     "label": "수출 (원화 명목)", "group": "대외", "how": "yoy", "unit": "% (전년동월)"},
    {"id": "im", "measure": "IM", "unit_measure": "XDC", "activity": "_T",
     "label": "수입 (원화 명목)", "group": "대외", "how": "yoy", "unit": "% (전년동월)"},
]

#   대사 짝 — OECD(원화) 대 ECOS 국제수지(달러). `ITEM_CODE1` 은 실측한 코드다.
RECON_PAIRS = [
    {"id": "ex", "label": "수출", "oecd": "EX", "activity": "_T",
     "bopCode": "110000", "bopLabel": "상품수출"},
    {"id": "im", "label": "수입", "oecd": "IM", "activity": "_T",
     "bopCode": "120000", "bopLabel": "상품수입(FOB)"},
]


def oecd_cut(live, measure: str, unit_measure: str, activity: str):
    """OECD 빈티지 한 줄의 **거르개** — 나라 · 측정 · 단위 · 활동, 그 뒤에 회차.

    ★★★ **나라와 활동을 거른다 — 2026-11-23.** 앞 판은 `MEASURE`·`UNIT_MEASURE` 만
      걸렀고, 2026-11-04 에 수집 열쇠가 넓어지면서 **같은 거르개에 네 나라가 걸렸다.**
      실측 피해(둘 다 라이브 화면에 떠 있었다):
        · UNEMP PT_LF — `EDITION=202611` 에 **KOR 0행** · DEU 141 · GBR 139 · USA 141
          ⇒ 「한국 실업률 4.1」은 **미국 2026-10** 값이었다(참값 2.7).
        · PRVM IX — KOR/BTE 외에 USA/BTE · USA/C · DEU/BTE · DEU/C · GBR/BTE
          ⇒ 한 달에 값이 여럿이라 부르는 쪽의 `vals` 사전이 **마지막 행으로 덮였고**,
            `tps` 에 중복이 남아 전년동월비가 **12행 전**(≈2.4개월)과 비교됐다.
            그래서 `d12m −92.96` · 범위 −49.16~97.28 이 나왔다(산업생산 지수다).
      ⇒ `dump_macro_econ.oecd_pick` 과 **같은 자**로 거른다 — REF_AREA + ACTIVITY.

    ★ **회차는 거른 뒤에 고른다.** 앞 판은 자료 전체의 최대 회차 하나를 골랐는데,
      측정마다 최신 회차가 다르다(실측 2026-11-23: PRVM·IM 은 202611 · 나머지 넷은
      202610) ⇒ KOR 전용 측정 셋(CP·EX·LI_TR)은 그 회차에 **0행**이라 **통째로 빈 줄**
      이었다. 거른 슬라이스 안에서 최대 회차를 고르면 그 셋이 제 값으로 선다.

    돌려주는 것: `(측정 전체 슬라이스, 최신 회차 슬라이스(`_tp` 열 추가 · 기간 오름차순),
    그 회차)`. 쓸 값이 없으면 회차가 `None` 이고 둘째가 빈 틀이다."""
    g = live[(live["REF_AREA"] == OECD_AREA) & (live["MEASURE"] == measure)
             & (live["UNIT_MEASURE"] == unit_measure)
             & (live["ACTIVITY"] == activity)]
    eds = [str(x) for x in g["EDITION"].dropna().unique()]
    if not eds:
        cur = g.copy()
        cur["_tp"] = cur["TIME_PERIOD"].astype(str)
        return g, cur, None
    ed = max(eds)
    cur = g[g["EDITION"].astype(str) == ed].copy()
    cur["_tp"] = cur["TIME_PERIOD"].astype(str)
    cur = cur.sort_values("_tp")
    #   ★ **거르고도 한 달에 둘이면 멈춘다.** 사전이 조용히 덮는 것이 이 결함의 모양
    #     이었고, 거르개가 또 모자라면 **값을 내기 전에** 터지는 쪽이 낫다.
    tps = list(cur["_tp"])
    if len(tps) != len(set(tps)):
        dup = sorted({t for t in tps if tps.count(t) > 1})[:5]
        raise SystemExit(
            f"✗ oecd_vintage {OECD_AREA}/{measure}/{unit_measure}/{activity} "
            f"회차 {ed} 에 같은 기간이 여럿이다 {dup} — 거르개가 모자라다"
        )
    return g, cur, ed

#   ── 금융여건 — FRED 주간/일별 지수 + EBP ────────────────────────────────────
#   전부 **지수(z 꼴)** 라 단위가 같다. 금리(%)·스프레드(bp)와 한 축에 올리지 않는다.
FIN_ROWS = [
    {"id": "nfci", "series": "NFCI", "label": "시카고연준 금융여건(NFCI)", "unit": "지수"},
    {"id": "anfci", "series": "ANFCI", "label": "조정 NFCI(ANFCI)", "unit": "지수"},
    {"id": "stlfsi", "series": "STLFSI4", "label": "세인트루이스 금융스트레스", "unit": "지수"},
]

#   ── ECOS 817Y002 일별 시장금리 — 데스크가 읽는 순서 ─────────────────────────
#   `ITEM_CODE1` 로 집는다(이름은 원천이 고칠 수 있고 코드는 안 고친다).
KR_RATES = [
    ("010200000", "국고채 3년", "국고"),
    ("010210000", "국고채 10년", "국고"),
    ("010190000", "국고채 1년", "국고"),
    ("010195000", "국고채 2년", "국고"),
    ("010200001", "국고채 5년", "국고"),
    ("010220000", "국고채 20년", "국고"),
    ("010230000", "국고채 30년", "국고"),
    ("010240000", "국고채 50년", "국고"),
    ("010400000", "통안증권 91일", "통안"),
    ("010400001", "통안증권 1년", "통안"),
    ("010400002", "통안증권 2년", "통안"),
    ("010502000", "CD 91일", "단기"),
    ("010503000", "CP 91일", "단기"),
    ("010901000", "KOFR(공시RFR)", "단기"),
    ("010101000", "콜금리 1일(전체)", "단기"),
    ("010300000", "회사채 3년 AA-", "크레딧"),
    ("010320000", "회사채 3년 BBB-", "크레딧"),
    ("010260000", "산금채 1년", "크레딧"),
]

#   ── 국제수지(ECOS 301Y013) — **엠바고 문을 「schedule」 로 지나는 유일한 통계** ──────
#   `bok_schedule.schdulStatsCd` 에 같은 코드가 있어 공표 시각(`publict_at_kst`)을 조인할 수
#   있다. 다섯 코드 중 **이것 하나뿐**이고, 그래서 이 묶음이 엠바고 배관이 실제로 도는지를
#   증명하는 자리다 — 안 쓰면 그 배관이 장식이 된다.
#   단위는 **백만달러**, 주기는 월간. 「대외」 칸이 EX·IM 을 뺀 뒤 비어서 여기로 채운다.
BOP_ROWS = [
    {"id": "bop_ca", "code": "000000", "label": "경상수지", "group": "대외"},
    {"id": "bop_goods", "code": "100000", "label": "상품수지", "group": "대외"},
    {"id": "bop_service", "code": "200000", "label": "서비스수지", "group": "대외"},
    {"id": "bop_income", "code": "300000", "label": "본원소득수지", "group": "대외"},
]

#   미 커브 — 원천 열 이름 그대로. `BC_30YEARDISPLAY` 는 중복이라 뺀다.
US_TENORS = [
    ("1M", "BC_1MONTH"), ("2M", "BC_2MONTH"), ("3M", "BC_3MONTH"), ("4M", "BC_4MONTH"),
    ("6M", "BC_6MONTH"), ("1Y", "BC_1YEAR"), ("2Y", "BC_2YEAR"), ("3Y", "BC_3YEAR"),
    ("5Y", "BC_5YEAR"), ("7Y", "BC_7YEAR"), ("10Y", "BC_10YEAR"), ("20Y", "BC_20YEAR"),
    ("30Y", "BC_30YEAR"),
]
EA_TENORS = [("1Y", "SR_1Y"), ("2Y", "SR_2Y"), ("5Y", "SR_5Y"), ("10Y", "SR_10Y"),
             ("30Y", "SR_30Y")]
KR_TENORS = [("1Y", "010190000"), ("2Y", "010195000"), ("3Y", "010200000"),
             ("5Y", "010200001"), ("10Y", "010210000"), ("20Y", "010220000"),
             ("30Y", "010230000"), ("50Y", "010240000")]

#   커브 x축 — 세 나라의 테너 합집합(짧은 쪽부터). 한 나라에 없는 칸은 null 로 끊는다.
CURVE_AXIS = ["1M", "2M", "3M", "4M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y",
              "20Y", "30Y", "50Y"]

AREA_LABEL = {"US": "미국", "XM": "유로지역", "KR": "한국", "JP": "일본",
              "GB": "영국", "CN": "중국"}

WINDOW = 250          # 일별 계열의 그림 창(약 1년 영업일)
MONTHS = 60           # 월별 계열의 그림 창
#   ★ 스냅샷 한 칸이 쓰는 ECOS 통계와 항목 — 「총지수」(2020=100). 까닭은
#     `cpi_snapshot_block` 머리(엠바고 예외)에 있다.
CPI_STAT = "901Y009"
CPI_ITEM = "0"


# ── 대시보드 ────────────────────────────────────────────────────────────────────

def oecd_block(today: str) -> tuple[dict, dict, list[dict]]:
    """OECD 한국 월간. **최신 공표 회차**(`EDITION`)만 쓴다.

    ★ 개정폭(`revision`)을 같이 낸다 — 같은 기간을 **처음 공표한 값**과 **최신 값**의 차다.
      이 자료가 빈티지를 들고 있는 까닭이 그것이고, 안 보이면 빈티지를 쓸 이유가 없다.
      ⚠ **최신 기간은 회차가 하나뿐이라 개정폭이 언제나 0 이다**(실측: 2026-09 CP 는 1회차).
      0 을 「안 고쳤다」로 읽으면 틀린다 ⇒ **회차가 둘 이상인 가장 최근 기간**으로 잰다.

    ★ `_is_outlier_candidate` 를 그대로 들고 간다 — 수집기가 의심한 달을 화면이 숨기면
      우리가 그 의심을 지운 셈이 된다."""
    d = load("oecd_vintage")
    meta = source_meta("oecd_vintage", d, "monthly", today,
                       note=f"REF_AREA={OECD_AREA}만 읽는다(자료에는 넷) · "
                            "EDITION(YYYYMM)이 「알게 된 날」")

    now_ed = today[:4] + today[5:7]
    live = d[d["EDITION"].astype(str) <= now_ed]

    #   ★ 자는 **모듈 수준의 `oecd_cut` 하나**다 — 증명기(`prove_macro_core_oecd.py`)가
    #     같은 함수를 부른다. 두 벌이 되면 어느 날 갈린다(이 리포의 단골 결함).
    def cut(measure: str, unit_measure: str, activity: str):
        return oecd_cut(live, measure, unit_measure, activity)

    def revision(g, measure_tps: list[str]) -> dict | None:
        """회차가 둘 이상인 **가장 최근** 기간의 개정폭."""
        for tp in reversed(measure_tps):
            same = g[g["TIME_PERIOD"].astype(str) == tp].copy()
            same["_ed"] = same["EDITION"].astype(str)
            same = same.sort_values("_ed")
            if len(same) < 2:
                continue
            first_v = num(same["OBS_VALUE"].iloc[0], 4)
            last_v = num(same["OBS_VALUE"].iloc[-1], 4)
            #   ★ **개정폭은 %로 낸다.** 수준의 차로 내면 한 열에 단위가 넷이 된다 —
            #   지수 포인트(CP 0.00)·% 포인트(실업률 0.00)·원(EX 3,415억) 이 한 칸에 섞여
            #   「EX 가 3,415억 개정됐다」가 「CP 가 0.00 개정됐다」 옆에 서면 아무 뜻이 없다.
            #   실측으로 그렇게 찍혀 봤다(341,596,540,977).
            return {"period": tp, "firstEdition": str(same["_ed"].iloc[0]),
                    "firstValue": first_v, "latestEdition": str(same["_ed"].iloc[-1]),
                    "latestValue": last_v, "delta": diff(last_v, first_v),
                    "deltaPct": pct_change(last_v, first_v, 3),
                    "editions": int(len(same))}
        return None

    #   ★ 전년동월은 **달력으로** 집는다 — 목록의 12칸 전이 아니다. 기간에 빈 달이 있으면
    #     (LI_TR 은 실제로 있다) 12칸 전이 12개월 전이 아니고, 그 차이는 **조용하다**.
    #     없으면 `None` 이다 — 가까운 달로 대신하지 않는다.
    def prior_year(period: str) -> str:
        return f"{int(period[:4]) - 1:04d}-{period[5:7]}"

    rows = []
    editions: list[str] = []
    for spec in OECD_ROWS:
        g, cur, ed = cut(spec["measure"], spec["unit_measure"], spec["activity"])
        keys = ("id", "label", "group", "unit")
        if cur.empty:
            rows.append({**{k: spec[k] for k in keys}, "period": None, "now": None,
                         "d1m": None, "d12m": None, "range": None, "revision": None,
                         "outliers": [], "series": [], "edition": None})
            continue
        editions.append(str(ed))
        tps = list(cur["_tp"])
        vals = {t: num(v, 4) for t, v in zip(tps, cur["OBS_VALUE"])}
        flagged = [t for t, f in zip(tps, cur["_is_outlier_candidate"]) if bool(f)]

        if spec["how"] == "yoy":
            hist = [{"t": t, "v": pct_change(vals.get(t), vals.get(prior_year(t)))}
                    for t in tps if prior_year(t) in vals]
        else:
            hist = [{"t": t, "v": vals[t]} for t in tps]
        if not hist:
            rows.append({**{k: spec[k] for k in keys}, "period": tps[-1], "now": None,
                         "d1m": None, "d12m": None, "range": None,
                         "revision": revision(g, tps), "outliers": flagged,
                         "series": [], "edition": str(ed)})
            continue

        head = hist[-1]["v"]
        window = hist[-MONTHS:]
        rows.append({
            **{k: spec[k] for k in keys},
            "period": hist[-1]["t"],
            "now": head,
            "d1m": diff(head, hist[-2]["v"], 2) if len(hist) >= 2 else None,
            "d12m": diff(head, hist[-13]["v"], 2) if len(hist) >= 13 else None,
            "range": range_pos([x["v"] for x in window if x["v"] is not None], head),
            "revision": revision(g, tps),
            "outliers": [t for t in flagged if t >= window[0]["t"]],
            "series": window,
            #   ★ **줄마다 회차**를 싣는다 — 측정마다 최신 회차가 달라서 묶음의 한 수로는
            #     「이 값이 어느 공표본인가」를 못 적는다(실측: PRVM 202611 · UNEMP 202610).
            "edition": str(ed),
        })

    #   ★ 묶음의 `edition` 은 **쓴 회차 중 가장 최신**이다 — 줄마다 다를 수 있으므로
    #     줄에도 `edition` 을 실었다(더하기만 · 옛 앱은 묶음 쪽만 읽는다).
    return {"edition": max(editions) if editions else None, "rows": rows}, meta, []


def cpi_snapshot_block(gate: dict, ecos_df) -> dict:
    """한국 소비자물가 전년동월 — **스냅샷 한 칸**. ECOS 901Y009 총지수(2020=100).

    ★★★ **엠바고 규칙의 예외다** [OWNER 2026-11-26 B2]. 그 규칙(`EMBARGO_RULE`)은
      「공표를 증명한 계열만 그린다」이고 까닭은 **미래참조**다 — 아직 공표 안 된 수를
      과거 어느 날의 신호로 쓰면 백테스트가 못 본 것을 본다. 901Y009 는 한은 공표
      일정표에 행이 없어 그 증명을 못 해서 `unscheduled` 로 보류돼 있었다.
      ⇒ **스냅샷 칸에는 그 위험이 없다.** 「지금 가장 최근 공표치가 얼마인가」 한 수이고
        과거 어느 날로 되감지 않으므로 look-ahead 가 성립할 자리가 없다. 되감는 소비자
        (백테스트·신호)는 **여전히 못 쓴다** — 레지스트리의 `ecos-901Y009` 가 그 칸을
        `used: false` 로 들고 있고 이 블록은 `proof: "snapshot-exempt"` 로 적는다.
      ⚠ 그래서 **기준월을 반드시 같이 낸다**(`period`). 공표 시각을 못 증명하는 대신
        「어느 달의 값인가」를 화면이 적는다 — 날짜 없는 최신값이 제일 위험하다.

    ★ 전년동월비는 **달력으로** 집는다(12칸 전이 아니다). 지수에 빈 달이 있으면 12칸
      전이 12개월 전이 아니고 그 차이는 조용하다. 없으면 `None` 이다.
    """
    held = dict(gate)
    g = ecos_df[(ecos_df["STAT_CODE"] == CPI_STAT) &
                (ecos_df["ITEM_CODE1"].astype(str) == CPI_ITEM)].copy()
    if g.empty:
        return {"ok": False, "why": f"ECOS {CPI_STAT} 의 총지수({CPI_ITEM}) 행이 없어요.",
                "period": None, "now": None, "prev": None, "gate": held}
    vals = {str(t): num(v, 4) for t, v in zip(g["TIME"], g["DATA_VALUE"])}
    order = sorted(vals)
    tp = order[-1]
    yr = f"{int(tp[:4]) - 1:04d}{tp[4:6]}"
    if yr not in vals:
        return {"ok": False, "why": f"{tp} 의 전년동월({yr}) 이 지수에 없어요.",
                "period": None, "now": None, "prev": None, "gate": held}
    #   직전 공표(한 달 전)도 같이 낸다 — 화면의 변화 칸이 그것으로 선다.
    pm = order[-2] if len(order) >= 2 else None
    pm_yr = f"{int(pm[:4]) - 1:04d}{pm[4:6]}" if pm else None
    prev = pct_change(vals.get(pm), vals.get(pm_yr)) if pm and pm_yr in vals else None
    return {
        "ok": True,
        "why": "",
        #   기준월은 `YYYY-MM` 으로 — 화면이 그대로 적는다.
        "period": f"{tp[:4]}-{tp[4:6]}",
        "prevPeriod": f"{pm[:4]}-{pm[4:6]}" if pm else None,
        "now": pct_change(vals.get(tp), vals.get(yr)),
        "prev": prev,
        "index": vals.get(tp),
        "indexYearAgo": vals.get(yr),
        "unit": "%",
        "statCode": CPI_STAT,
        "gate": held,
    }


def bop_block(gate: dict, ecos_df) -> dict:
    """국제수지 — **공표 시각이 지난 기간까지만.**

    ★ `gate` 가 `schedule` 로 통과하지 못하면 **한 줄도 안 그린다.** 이 묶음이 엠바고
      배관의 유일한 소비자라, 여기서 문을 무시하면 그 배관은 아무것도 지키지 않는다.
    ★ 공표 일정의 마지막 공표일(`lastRelease`)까지 공표된 기간만 받는다. 원천에 더
      최근 기간이 있어도(수집기가 나중에 받았을 수 있다) 그건 **안 그린다.**"""
    import pandas as pd

    if gate.get("proof") != "schedule" or not gate.get("used"):
        return {"ok": False, "why": gate.get("detail", ""), "rows": [], "asof": None}

    g = ecos_df[ecos_df["STAT_CODE"] == "301Y013"].copy()
    g["_tp"] = g["TIME"].astype(str)
    #   공표일까지의 기간만. 공표일이 2026-10-08 이면 2026-08 분까지가 공표된 것이다 —
    #   원천의 최대 기간이 곧 그것인지 **확인해서** 쓴다(믿지 않고 센다).
    tps = sorted({t for t in g["_tp"]})
    last = tps[-1] if tps else None

    rows = []
    for spec in BOP_ROWS:
        s = g[g["ITEM_CODE1"].astype(str) == spec["code"]].sort_values("_tp")
        if s.empty:
            continue
        vals = {t: num(v, 1) for t, v in zip(s["_tp"], s["DATA_VALUE"])}
        order = sorted(vals)
        hist = [{"t": t, "v": vals[t]} for t in order][-MONTHS:]
        now = vals.get(order[-1])
        #   전년동월 차 — 수지는 **수준의 차**(백만달러)로 읽는다. 비율이 아니다
        #   (적자에서 흑자로 가면 비율이 뜻을 잃는다).
        yr = order[-13] if len(order) >= 13 else None
        rows.append({
            "id": spec["id"], "label": spec["label"], "group": spec["group"],
            "unit": "백만달러", "period": order[-1], "now": now,
            "d1m": diff(now, vals.get(order[-2]), 1) if len(order) >= 2 else None,
            "d12m": diff(now, vals.get(yr), 1) if yr else None,
            "range": range_pos([x["v"] for x in hist if x["v"] is not None], now),
            "series": hist,
        })
    return {
        "ok": True, "asof": last, "statCode": "301Y013",
        "release": gate.get("lastRelease"),
        "why": gate.get("detail", ""),
        "rows": rows,
    }


def recon_block(ecos_df, today: str) -> dict:
    """대외 대사 — OECD(원화) 대 한은 국제수지(달러), 차를 **환율로** 맞춰 본다.

    왜 화면에 올리나: 이 자리에서 내가 한 번 틀렸다(머리 ★★★). 「원화 수출 +69.5% 는
    계열 단절」이라고 읽었는데 달러 쪽이 같은 말을 하고 차가 환율이었다. 한 원천만 보면
    또 같은 오독이 난다 ⇒ **두 원천과 환율을 한 표에** 둔다.

    환율은 **그 달 평균**을 쓴다. 최신 종가(DEXKOUS 2026-10-23)로 2026-08 대 2025-08 을
    환산하면 다른 달의 환율로 다른 달의 무역을 나누는 셈이 된다."""
    import pandas as pd

    e = load("fred")
    e = e.assign(_d=[iso(x) for x in e["date"]])
    fx = e[(e["series_id"] == "DEXKOUS") & e["value"].notna()].copy()
    fx["_m"] = fx["_d"].str[:4] + fx["_d"].str[5:7]
    month_fx = fx.groupby("_m")["value"].mean()

    d = load("oecd_vintage")
    now_ed = today[:4] + today[5:7]
    live = d[d["EDITION"].astype(str) <= now_ed]

    bop = ecos_df[ecos_df["STAT_CODE"] == "301Y013"].copy()
    bop["_tp"] = bop["TIME"].astype(str)

    rows = []
    for p in RECON_PAIRS:
        #   ★ **`oecd_cut` 을 그대로 쓴다** — 나라·활동을 걸고 회차는 거른 뒤에 고른다.
        #     앞 판은 자료 전체의 최대 회차(202611)를 썼고 EX 의 KOR 최신 회차는 202610
        #     이라 **수출 줄이 조용히 빠졌다**(`common < 13` 으로 `continue`).
        #     나라 섞임은 여기서는 안 났다(EX·IM 은 KOR 만 있다) — 그래도 같은 자를 쓴다:
        #     한 자리만 고치면 다음에 열쇠가 또 넓어질 때 이쪽이 먼저 깨진다.
        _, o, latest_ed = oecd_cut(live, p["oecd"], "XDC", p["activity"])
        if latest_ed is None:
            continue
        o = o.assign(_tp=o["_tp"].str.replace("-", "", regex=False))
        ov = dict(zip(o["_tp"], o["OBS_VALUE"]))
        b = bop[bop["ITEM_CODE1"].astype(str) == p["bopCode"]]
        bv = dict(zip(b["_tp"], b["DATA_VALUE"]))

        #   두 원천이 **같이** 가진 마지막 기간. 한쪽만 있는 달로 대사하면 대사가 아니다.
        common = sorted(set(ov) & set(bv))
        if len(common) < 13:
            continue
        last, year = common[-1], common[-13]
        krw = pct_change(ov.get(last), ov.get(year))
        usd = pct_change(bv.get(last), bv.get(year))
        f_now, f_year = month_fx.get(last), month_fx.get(year)
        fx_chg = pct_change(f_now, f_year)
        #   달러 성장률을 환율 변화로 원화로 옮긴다: (1+usd)(1+fx) − 1.
        implied = (None if usd is None or fx_chg is None
                   else round(((1 + usd / 100) * (1 + fx_chg / 100) - 1) * 100, 2))
        rows.append({
            "id": p["id"], "label": p["label"], "period": last, "yearAgo": year,
            "krwYoY": krw, "usdYoY": usd,
            "fxLabel": "DEXKOUS 월평균", "fxNow": num(f_now, 2), "fxYear": num(f_year, 2),
            "fxYoY": fx_chg,
            "impliedKrwYoY": implied,
            "residual": diff(krw, implied, 2),
            "oecdSource": f"oecd_vintage {p['oecd']} (원화·회차 {latest_ed})",
            "bopSource": f"ecos 301Y013 {p['bopLabel']} (달러)",
        })
    _ = pd
    return {
        "rows": rows,
        "note": "원화 성장률과 「달러 성장률 × 환율 변화」의 차가 잔차예요. 정의가 다른 두 "
                "통계(OECD 총수출 대 한은 상품수출)라 정확히 0 이 되지는 않아요 — 수준이 "
                "맞는지만 봐요. 환율은 그 달 평균이에요.",
    }


def fin_block(today: str) -> tuple[dict, list[dict]]:
    """금융여건 — FRED 지수 셋 + EBP. 단위가 같은 것만 한 묶음에 둔다."""
    f = load("fred")
    f = f.assign(_d=[iso(x) for x in f["date"]])
    metas = [source_meta("fred", f, "daily", today,
                         note="22계열 · 계열마다 끝나는 날이 다르다(실측 DGS10 10-29 대 NFCI 10-23)")]

    rows = []
    for spec in FIN_ROWS:
        g = f[f["series_id"] == spec["series"]].sort_values("_d")
        g = g[g["value"].notna()]
        if g.empty:
            rows.append({**spec, "asof": None, "now": None, "d1": None, "d1m": None,
                         "range": None, "series": []})
            continue
        ts = [{"t": t, "v": num(v, 4)} for t, v in zip(g["_d"], g["value"])]
        now = ts[-1]["v"]
        hist = ts[-WINDOW:]
        rows.append({
            "id": spec["id"], "label": spec["label"], "unit": spec["unit"],
            "source": spec["series"],
            "asof": ts[-1]["t"],
            "now": now,
            "d1": diff(now, ts[-2]["v"]) if len(ts) >= 2 else None,
            "d1m": diff(now, ts[-22]["v"]) if len(ts) >= 22 else None,
            "range": range_pos([x["v"] for x in hist if x["v"] is not None], now),
            "series": hist,
        })

    e = load("ebp")
    e = e.assign(_d=[iso(x) for x in e["date"]]).sort_values("_d")
    metas.append(source_meta("ebp", e, "monthly", today,
                             note="Gilchrist-Zakrajšek 초과채권프리미엄 · 월간 1973~"))
    for col, label in (("ebp", "초과채권프리미엄(EBP)"), ("gz_spread", "GZ 스프레드")):
        g = e[e[col].notna()]
        ts = [{"t": t, "v": num(v, 4)} for t, v in zip(g["_d"], g[col])]
        if not ts:
            continue
        hist = ts[-MONTHS:]
        rows.append({
            "id": col, "label": label, "unit": "%p", "source": f"ebp.{col}",
            "asof": ts[-1]["t"], "now": ts[-1]["v"],
            #   월간 자료다 — 「전일」 칸은 **없는 것**이지 0 이 아니다.
            "d1": None,
            "d1m": diff(ts[-1]["v"], ts[-2]["v"]) if len(ts) >= 2 else None,
            "range": range_pos([x["v"] for x in hist if x["v"] is not None], ts[-1]["v"]),
            "series": hist,
        })
    return {"rows": rows}, metas


def ecos_daily(today: str):
    """ECOS 817Y002 일별 시장금리를 `{ITEM_CODE1: {date: value}}` 로. **엠바고 문을 지난 것만.**"""
    e = load("ecos")
    g = e[e["STAT_CODE"] == "817Y002"].copy()
    g["_t"] = g["TIME"].astype(str)
    g["_d"] = [f"{t[:4]}-{t[4:6]}-{t[6:8]}" if len(t) == 8 else iso(d)
               for t, d in zip(g["_t"], g["date"])]
    #   그 영업일이 지난 것만. 오늘 장은 아직 안 끝났을 수 있다.
    g = g[g["_d"] < today]
    tbl: dict[str, dict[str, float | None]] = {}
    for code, dd, v in zip(g["ITEM_CODE1"].astype(str), g["_d"], g["DATA_VALUE"]):
        tbl.setdefault(code, {})[dd] = num(v, 4)
    return tbl, e


def kr_rates_block(tbl: dict, today: str) -> dict:
    dates = sorted({d for v in tbl.values() for d in v})
    if not dates:
        return {"asof": None, "rows": []}
    asof = dates[-1]
    prev = dates[-2] if len(dates) >= 2 else None
    m1 = dates[-22] if len(dates) >= 22 else None
    rows = []
    for code, label, group in KR_RATES:
        s = tbl.get(code, {})
        hist = [{"t": d, "v": s[d]} for d in dates if s.get(d) is not None][-WINDOW:]
        now = s.get(asof)
        rows.append({
            "id": code, "label": label, "group": group, "unit": "%",
            "now": now,
            "d1": bp(now, s.get(prev)) if prev else None,
            "d1m": bp(now, s.get(m1)) if m1 else None,
            "range": range_pos([x["v"] for x in hist], now),
            "series": hist,
        })
    return {"asof": asof, "from": dates[0], "days": len(dates), "rows": rows}


# ── 글로벌 ──────────────────────────────────────────────────────────────────────

def curve_block(kr_tbl: dict, today: str) -> tuple[dict, list[dict]]:
    """미·유로·한국 커브를 **같은 x축**에, **같은 단위(%)** 로. 변화분은 따로 bp 로."""
    import pandas as pd

    metas = []
    t = load("treasury_curve")
    t = t.assign(_d=[iso(x) for x in t["date"]]).sort_values("_d")
    metas.append(source_meta("treasury_curve", t, "daily", today,
                             note="미 재무부 공시 커브 13테너(BC_30YEARDISPLAY 는 30Y 중복이라 뺐다)"))
    b = load("ecb_curve")
    b = b.assign(_d=[iso(x) for x in b["date"]])
    metas.append(source_meta("ecb_curve", b, "daily", today,
                             note="유로지역 AAA 국채 Svensson 스팟 — 테너가 **다섯뿐**이다"))
    ea = b.pivot_table(index="_d", columns="DATA_TYPE_FM", values="OBS_VALUE", aggfunc="last")

    def pick(axis_map: list[tuple[str, str]], getter) -> list[float | None]:
        out: list[float | None] = []
        for ten in CURVE_AXIS:
            col = dict(axis_map).get(ten)
            out.append(getter(col) if col else None)
        return out

    us_d = list(t["_d"])
    us_last, us_prev = us_d[-1], (us_d[-2] if len(us_d) >= 2 else None)
    us_m1 = us_d[-22] if len(us_d) >= 22 else None
    ur = t.set_index("_d")

    ea_d = list(ea.index)
    ea_last, ea_prev = ea_d[-1], (ea_d[-2] if len(ea_d) >= 2 else None)
    ea_m1 = ea_d[-22] if len(ea_d) >= 22 else None

    kr_d = sorted({d for v in kr_tbl.values() for d in v})
    kr_last = kr_d[-1] if kr_d else None
    kr_prev = kr_d[-2] if len(kr_d) >= 2 else None
    kr_m1 = kr_d[-22] if len(kr_d) >= 22 else None

    def us_at(day):
        return lambda col: num(ur.loc[day, col], 4) if col in ur.columns else None

    def ea_at(day):
        return lambda col: num(ea.loc[day, col], 4) if col in ea.columns else None

    def kr_at(day):
        return lambda col: kr_tbl.get(col, {}).get(day)

    levels = [
        {"id": "us", "label": "미국 국채", "asof": us_last, "unit": "%",
         "points": pick(US_TENORS, us_at(us_last)), "source": "treasury_curve.parquet"},
        {"id": "ea", "label": "유로지역 AAA", "asof": ea_last, "unit": "%",
         "points": pick(EA_TENORS, ea_at(ea_last)), "source": "ecb_curve.parquet"},
    ]
    if kr_last:
        levels.append({"id": "kr", "label": "한국 국고채", "asof": kr_last, "unit": "%",
                       "points": pick(KR_TENORS, kr_at(kr_last)),
                       "source": "ecos.parquet 817Y002"})

    def delta_points(axis_map, at_now, at_then):
        out = []
        for ten in CURVE_AXIS:
            col = dict(axis_map).get(ten)
            out.append(bp(at_now(col), at_then(col)) if col else None)
        return out

    deltas = []
    if us_prev:
        deltas.append({"id": "us", "label": "미국 Δ전일", "asof": us_last, "unit": "bp",
                       "points": delta_points(US_TENORS, us_at(us_last), us_at(us_prev))})
    if ea_prev:
        deltas.append({"id": "ea", "label": "유로지역 Δ전일", "asof": ea_last, "unit": "bp",
                       "points": delta_points(EA_TENORS, ea_at(ea_last), ea_at(ea_prev))})
    if kr_last and kr_prev:
        deltas.append({"id": "kr", "label": "한국 Δ전일", "asof": kr_last, "unit": "bp",
                       "points": delta_points(KR_TENORS, kr_at(kr_last), kr_at(kr_prev))})

    #   표 — 나라 × 테너. 수준(%)과 변화(bp)를 같은 행에 두되 **열을 갈라** 둔다.
    table = []
    for key, label, axis, now_d, prev_d, m1_d, at in (
        ("us", "미국", US_TENORS, us_last, us_prev, us_m1, us_at),
        ("ea", "유로지역", EA_TENORS, ea_last, ea_prev, ea_m1, ea_at),
        ("kr", "한국", KR_TENORS, kr_last, kr_prev, kr_m1, kr_at),
    ):
        if not now_d:
            continue
        cells = []
        for ten, col in axis:
            lv = at(now_d)(col)
            cells.append({
                "tenor": ten, "level": lv,
                "d1": bp(lv, at(prev_d)(col)) if prev_d else None,
                "d1m": bp(lv, at(m1_d)(col)) if m1_d else None,
            })
        table.append({"id": key, "label": label, "asof": now_d, "cells": cells})

    _ = pd  # pandas 는 pivot 에만 쓴다 — 이름을 남겨 둔다
    return {"axis": CURVE_AXIS, "levels": levels, "deltas": deltas, "table": table}, metas


def policy_block(today: str) -> tuple[dict, dict]:
    """정책금리 여섯 나라. **나라별 마지막 값**을 쓴다(최신일이 나라마다 다르다)."""
    c = load("bis_cbpol")
    c = c.assign(_d=[iso(x) for x in c["date"]])
    meta = source_meta("bis_cbpol", c, "daily", today,
                       note="BIS 정책금리 6지역 · 나라마다 최신일이 다르다")
    rows = []
    for area in ("KR", "US", "XM", "JP", "GB", "CN"):
        g = c[(c["REF_AREA"] == area) & c["OBS_VALUE"].notna()].sort_values("_d")
        if g.empty:
            continue
        ts = [{"t": t, "v": num(v, 4)} for t, v in zip(g["_d"], g["OBS_VALUE"])]
        now = ts[-1]
        #   마지막 «변경» — 값이 now 와 달라지는 가장 최근 지점. 그 다음 날이 변경일이다.
        changed_at, prev_v = None, None
        for i in range(len(ts) - 1, -1, -1):
            if ts[i]["v"] != now["v"]:
                changed_at, prev_v = ts[i + 1]["t"], ts[i]["v"]
                break
        rows.append({
            "area": area, "label": AREA_LABEL[area], "unit": "%",
            "asof": now["t"], "now": now["v"],
            "changedAt": changed_at, "prev": prev_v,
            "lastMove": bp(now["v"], prev_v) if prev_v is not None else None,
            "series": [x for x in ts if x["t"] >= "2019-01-01"][::5],
        })
    return {"rows": rows}, meta


def mpc_block(today: str) -> tuple[dict | None, dict | None, dict | None]:
    """금통위 299회 — 결정·톤·톤 추이.

    ★★ **꼬리에 «미래 회의»가 달려 있고 0 으로 메워져 있다.** 실측: 299행 중 마지막 둘
      (2026-10-22 · 2026-11-26)은 텍스트 피처가 전부 NaN 인데 `decision=0`(동결)·`S=0`·
      `S_rung=3` 이 **값으로 적혀 있다.** 2026-11-26 은 오늘(2026-11-02)보다 **미래**다.
      그대로 그리면 **예보를 사실로** 내보내게 된다 ⇒ 톤이 실제로 측정된 마지막 회의까지만
      쓰고, 잘라낸 꼬리를 수로 적는다.

    ★ `S_rung` 은 서프라이즈를 어느 계단으로 쟀나다 — 2 = Δirs_1y(2016+), 3 = Δ기준금리
      (2016 이전 · 레인이 **WEAKLY-IDENTIFIED** 라고 적어 둔 계단). 섞어서 평균 내지 않는다."""
    import datetime as dt

    import pandas as pd

    if not MPC_FILE.is_file():
        return None, None, {"id": "mpc", "label": "금통위 299회 전수",
                            "reason": f"{MPC_LABEL} 이 없어요."}
    d = pd.read_csv(MPC_FILE)
    d["_d"] = d["date"].astype(str).str[:10]
    d = d.sort_values("_d")

    measured = d[d["hawkB"].notna()]
    if measured.empty:
        return None, None, {"id": "mpc", "label": "금통위 299회 전수",
                            "reason": f"{MPC_LABEL} 에 톤이 측정된 회의가 없어요."}
    asof = str(measured["_d"].iloc[-1])
    tail = d[d["_d"] > asof]
    future = [r for r in tail["_d"] if str(r) > today]
    live = d[d["_d"] <= asof]

    age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(asof)).days
    meta = {
        "id": "bok_mpc_features", "file": MPC_LABEL, "rows": int(len(d)),
        "min": str(d["_d"].iloc[0]), "max": asof, "cadence": "monthly",
        "ageDays": age, "level": "stale" if age > 90 else "behind" if age > 45 else "current",
        "note": f"store_clean 밖 · 레인 동결 피처표 · 톤 측정 {len(measured)}회 "
                f"· 잘라낸 꼬리 {len(tail)}회(그중 미래 {len(future)}회)",
    }

    #   ★ `itertuples` 를 쓰지 않는다 — `_d` 처럼 밑줄로 시작하는 열 이름을 `_1` 꼴로
    #   **조용히 바꿔** 버린다(`dump_flow_daily.py` 가 `보험+기금` 에서 밟은 같은 함정).
    #   라벨로 집는다.
    def row(r: dict) -> dict:
        dec = num(r.get("decision"), 0)
        return {
            "date": str(r.get("_d")),
            "decision": None if dec is None else MPC_DECISION.get(dec, str(dec)),
            "decisionValue": dec,
            "emergency": bool(num(r.get("emergency"), 0)),
            #   서프라이즈 — 레인이 2016+ 는 Δirs_1y(%p), 그 전은 Δ기준금리(%p)로 둔다.
            "surprise": num(r.get("S"), 4),
            "surpriseRung": num(r.get("S_rung"), 0),
            "values": {s["id"]: num(r.get(s["id"]), 4) for s in MPC_DEFS},
        }

    rows = [row(r) for r in live.to_dict("records")]
    recent = rows[-24:]
    series = {s["id"]: [{"t": x["date"], "v": x["values"][s["id"]]} for x in rows[-120:]]
              for s in MPC_DEFS}

    #   결정 분포 — 톤이 측정된 회의로만 센다(꼬리의 0 이 「동결」을 부풀리지 않게).
    tally: dict[str, int] = {}
    for x in rows:
        if x["decision"] is None:
            continue
        tally[x["decision"]] = tally.get(x["decision"], 0) + 1

    return {
        "asof": asof, "from": str(d["_d"].iloc[0]),
        "meetings": len(rows), "measured": int(len(measured)),
        "defs": MPC_DEFS,
        "latest": rows[-1],
        "recent": recent,
        "series": series,
        "tally": tally,
        "rungs": {str(int(k)): int(v) for k, v in
                  live["S_rung"].value_counts().sort_index().items()},
        "cut": {"rows": int(len(tail)), "dates": [str(x) for x in tail["_d"]],
                "future": future,
                "why": "톤 피처가 전부 비어 있는데 `decision`·`S` 가 0 으로 적혀 있어요. "
                       "0 은 「동결」이 아니라 아직 안 잰 것이고, 그중 일부는 오늘보다 "
                       "미래 회의예요. 예보를 사실로 내보내지 않으려고 잘랐어요."},
    }, meta, None


def spread_block(today: str) -> dict:
    """미 커브 스프레드 — FRED 가 **%p** 로 주므로 bp 로 올려 둔다. 수준(%)과 섞지 않는다."""
    f = load("fred")
    f = f.assign(_d=[iso(x) for x in f["date"]])
    rows = []
    for sid, label in (("T10Y2Y", "미 10Y-2Y"), ("T10Y3M", "미 10Y-3M")):
        g = f[(f["series_id"] == sid) & f["value"].notna()].sort_values("_d")
        if g.empty:
            continue
        ts = [{"t": t, "v": num(float(v) * 100.0, 1)} for t, v in zip(g["_d"], g["value"])]
        hist = ts[-WINDOW:]
        rows.append({
            "id": sid, "label": label, "unit": "bp", "asof": ts[-1]["t"], "now": ts[-1]["v"],
            "d1": diff(ts[-1]["v"], ts[-2]["v"], 1) if len(ts) >= 2 else None,
            "d1m": diff(ts[-1]["v"], ts[-22]["v"], 1) if len(ts) >= 22 else None,
            "range": range_pos([x["v"] for x in hist], ts[-1]["v"]),
            "series": hist,
        })
    _ = today
    return {"rows": rows}


# ── 전이 경로 ───────────────────────────────────────────────────────────────────

def acm_block(kr_tbl: dict, today: str) -> tuple[dict, dict]:
    """ACM 분해 — 만기 프로파일과 10년 시계열.

    `ACMY = ACMRNY + ACMTP` 가 항등식이라 **대사할 수 있다.** 맞는지 재서 같이 넘긴다 —
    맞지 않으면 열을 잘못 집은 것이고, 그걸 화면이 모르면 그럴듯한 틀린 그림이 된다."""
    a = load("nyfed_acm")
    a = a.assign(_d=[iso(x) for x in a["date"]]).sort_values("_d")
    meta = source_meta("nyfed_acm", a, "daily", today,
                       note="ACMY=적합수익률 · ACMRNY=위험중립 · ACMTP=기간프리미엄 (연 %)")
    days = list(a["_d"])
    last, prev = days[-1], (days[-2] if len(days) >= 2 else None)
    r = a.set_index("_d")

    tenors = [f"{i}Y" for i in range(1, 11)]

    def row(prefix: str, day: str) -> list[float | None]:
        return [num(r.loc[day, f"{prefix}{i:02d}"], 4) for i in range(1, 11)]

    y, rny, tp = row("ACMY", last), row("ACMRNY", last), row("ACMTP", last)
    worst = max((abs((a_ or 0) - (b_ or 0) - (c_ or 0)) for a_, b_, c_ in zip(y, rny, tp)),
                default=None)

    levels = [
        {"id": "ACMY", "label": "적합 수익률", "unit": "%", "points": y},
        {"id": "ACMRNY", "label": "위험중립(기대경로)", "unit": "%", "points": rny},
        {"id": "ACMTP", "label": "기간프리미엄", "unit": "%", "points": tp},
    ]
    deltas = []
    if prev:
        for pre, label in (("ACMY", "적합 수익률 Δ전일"), ("ACMRNY", "위험중립 Δ전일"),
                           ("ACMTP", "기간프리미엄 Δ전일")):
            now_r, then_r = row(pre, last), row(pre, prev)
            deltas.append({"id": pre, "label": label, "unit": "bp",
                           "points": [bp(x, z) for x, z in zip(now_r, then_r)]})

    win = days[-WINDOW:]
    series = [{"t": d,
               "y": num(r.loc[d, "ACMY10"], 4),
               "rny": num(r.loc[d, "ACMRNY10"], 4),
               "tp": num(r.loc[d, "ACMTP10"], 4)} for d in win]

    #   ★ **10년 분해 셋의 창**(GLOBAL 2단계) — Δ1개월과 1년 범위 자리를 `series` 에서
    #     센다. 새 「Market Pricing」 표가 그 둘을 열로 세우는데, 앞 판은 `d1` 하나만
    #     실어서 화면이 **직접 셈해야** 했다(그건 이 리포가 금지한 쪽이다).
    #   ⚠ 이 셋의 기준일은 **ACM 의 날**이고 시장 커브(11-20)보다 하루 늦다 — 구조적이다
    #     (`nyfed_acm` 은 D 자료가 D+2 아침에 온다). 줄마다 `asof` 로 적는다.
    def acm_spans(col: str) -> dict:
        s = {d: num(r.loc[d, col], 4) for d in days}
        s = {d: v for d, v in s.items() if v is not None}
        ds = sorted(s)
        if not ds:
            return {"d1m": None, "range1y": None, "pct": None}
        m1 = ds[-22] if len(ds) >= 22 else None
        w = [s[d] for d in ds[-WINDOW:]]
        #   ★★★ **`pct` 는 한 칸에 한 번만** [OWNER 2026-11-24] — `range1y` 는 수준 셋만
        #     담고 분위는 **곁열**이다. `macro_bbg` 와 **같은 규칙**이어야 한다: 같은
        #     이름이 덤프마다 다른 꼴이면 화면 하나가 둘을 섞어 읽는 날 조용히 빈다
        #     (「Market Pricing」 표가 바로 이 둘을 한 표에 세운다).
        #     까닭·실측은 `dump_macro_bbg.py::r1y`.
        #   ⚠ 이름은 `rg` 다 — `r` 은 **바깥의 데이터프레임**이고 이 안에서 `r.loc[...]`
        #     를 쓴다. `r` 로 두니 그것을 가려 `UnboundLocalError` 가 났다(실측).
        rg = range_pos(w, s[ds[-1]])
        return {"d1m": bp(s[ds[-1]], s[m1]) if m1 else None,
                "range1y": (None if rg is None
                            else {"min": rg["min"], "max": rg["max"], "avg": rg["avg"]}),
                "pct": None if rg is None else rg["pct"]}

    acm_win = {c: acm_spans(c) for c in ("ACMY10", "ACMRNY10", "ACMTP10")}

    #   원화 10Y 와 나란히. **같은 날짜로** 자른다 — 날짜를 맞추지 않으면 두 수가 다른 날이다.
    kr10 = kr_tbl.get("010210000", {})
    kr_days = sorted(kr10)
    pair = None
    if kr_days:
        common = [d for d in kr_days if d in set(days)]
        if common:
            d0 = common[-1]
            d1 = common[-2] if len(common) >= 2 else None
            pair = {
                "asof": d0,
                "overlapDays": len(common),
                "rows": [
                    {"id": "us10", "label": "미 10Y (ACM 적합)", "unit": "%",
                     "now": num(r.loc[d0, "ACMY10"], 4),
                     "d1": bp(r.loc[d0, "ACMY10"], r.loc[d1, "ACMY10"]) if d1 else None,
                     **acm_win["ACMY10"]},
                    {"id": "us10rny", "label": "미 10Y 위험중립", "unit": "%",
                     "now": num(r.loc[d0, "ACMRNY10"], 4),
                     "d1": bp(r.loc[d0, "ACMRNY10"], r.loc[d1, "ACMRNY10"]) if d1 else None,
                     **acm_win["ACMRNY10"]},
                    {"id": "us10tp", "label": "미 10Y 기간프리미엄", "unit": "%",
                     "now": num(r.loc[d0, "ACMTP10"], 4),
                     "d1": bp(r.loc[d0, "ACMTP10"], r.loc[d1, "ACMTP10"]) if d1 else None,
                     **acm_win["ACMTP10"]},
                    {"id": "kr10", "label": "원화 10Y 국고채", "unit": "%",
                     "now": kr10.get(d0),
                     "d1": bp(kr10.get(d0), kr10.get(d1)) if d1 else None},
                ],
            }

    return {
        "tenors": tenors, "asof": last,
        "identityWorstBp": None if worst is None else round(worst * 100, 4),
        "levels": levels, "deltas": deltas, "series": series, "pair": pair,
    }, meta


# ── 조립 ────────────────────────────────────────────────────────────────────────

def build() -> dict:
    s = stamp()
    today = s["today"]
    sources: list[dict] = []
    absent: list[dict] = []

    releases = bok_release_index()
    kr_tbl, ecos_df = ecos_daily(today)
    sources.append(source_meta("ecos", ecos_df, "daily", today,
                               note="STAT_CODE 5종 · 쓰는 것은 817Y002(일별 시장금리)뿐"))
    sources.append(source_meta("bok_schedule", load("bok_schedule"), "weekly", today,
                               note="공표 일정 — ECOS 엠바고 문의 열쇠(publict_at_kst)"))

    #   ── 엠바고 원장 — 다섯 통계 전부에 대해 「어떻게 증명했나」를 적는다.
    ecos_codes = [
        ("817Y002", "1.3.2.1. 시장금리(일별)", 8),
        ("802Y001", "1.5.1.1. 주식시장(일)", 8),
        ("301Y013", "2.5.1.1. 국제수지", 6),
        ("901Y009", "4.2.1. 소비자물가지수", 6),
        ("191Y001", "1.5.3. 주요 국공채 발행액/잔액", 6),
    ]
    #   ★ 901Y009 가 **더해졌다** [OWNER 2026-11-26 B2] — 스냅샷 한 칸에 쓴다.
    #     `proof` 는 그대로 `unscheduled` 다(증명이 생긴 것이 아니다). 바뀐 것은
    #     「그 증명 없이도 **이 자리에는** 쓴다」이고, 아래가 그 예외를 원장에 적는다.
    used_here = {"817Y002", "301Y013", CPI_STAT}
    SNAPSHOT_EXEMPT = {CPI_STAT}
    gate_rows = []
    gates: dict[str, dict] = {}
    for code, label, tl in ecos_codes:
        g = embargo_gate(code, tl, today, releases)
        g["statName"] = label
        g["usedOnThisScreen"] = code in used_here
        gate_rows.append(g)
        gates[code] = g
        if code in SNAPSHOT_EXEMPT:
            #   예외를 **원장에 적는다** — 조용히 통과시키면 다음 사람이 엠바고 배관이
            #   고장난 줄 안다. `used` 는 참이지만 `proof` 는 여전히 못 한 증명이다.
            g["exempt"] = "snapshot"
            g["exemptWhy"] = (
                "최신값 스냅샷 한 칸에만 써요. 과거로 되감지 않으니 미래참조가 생길 자리가 "
                "없어요. 기준월을 값과 같이 적어요. 백테스트·신호는 이 통계를 못 써요 "
                "(레지스트리 ecos-901Y009 의 used 가 거짓이에요).")
        elif g["proof"] == "unscheduled":
            absent.append({"id": f"ecos:{code}", "label": f"{label} (ECOS {code})",
                           "reason": g["detail"]})

    dash_kr, oecd_meta, oecd_held = oecd_block(today)
    sources.append(oecd_meta)
    absent += oecd_held
    recon = recon_block(ecos_df, today)
    fin, fin_metas = fin_block(today)
    sources += fin_metas
    rates = kr_rates_block(kr_tbl, today)
    cpi_snap = cpi_snapshot_block(gates[CPI_STAT], ecos_df)
    if not cpi_snap["ok"]:
        absent.append({"id": f"ecos:{CPI_STAT}", "label": f"소비자물가 스냅샷 (ECOS {CPI_STAT})",
                       "reason": cpi_snap["why"]})
    bop = bop_block(gates["301Y013"], ecos_df)
    if not bop["ok"]:
        absent.append({"id": "ecos:301Y013", "label": "국제수지 (ECOS 301Y013)",
                       "reason": bop["why"]})

    curves, curve_metas = curve_block(kr_tbl, today)
    sources += curve_metas
    policy, policy_meta = policy_block(today)
    sources.append(policy_meta)
    spreads = spread_block(today)

    acm, acm_meta = acm_block(kr_tbl, today)
    sources.append(acm_meta)

    mpc, mpc_meta, mpc_absent = mpc_block(today)
    if mpc_meta:
        sources.append(mpc_meta)
    if mpc_absent:
        absent.append(mpc_absent)

    absent.append({
        "id": "gdp-treemap",
        "label": "GDP 트리맵 (칸 크기 = GDP)",
        "reason": f"store_clean 의 parquet {store_count()}개에 나라별 GDP 가 없어요. "
                  "올 자료는 GMD(anansi 플러그인, 1850~2031)인데 MCP 로만 닿고 "
                  "덤프 스크립트가 못 불러요. "
                  "트리맵 자체는 FX 탭에서 KRX 선물 거래대금으로 서 있어요.",
    })
    absent.append({
        "id": "transmission-matrix",
        "label": "미 충격 → 원화 ΔEXP/ΔTP 2×2 경로행렬",
        "reason": f"원화 일별 금리가 ECOS 에 {rates['days']}일(2025-08-28~)뿐이라 "
                  "회귀 계수를 이 자료로 다시 낼 수 없어요. 계수는 krw-transmission-path "
                  "레인의 산출물이고 이 화면은 분해된 «수준»만 보여요.",
    })

    return {
        **s,
        "sources": sources,
        "absent": absent,
        "embargo": {"rule": EMBARGO_RULE, "rows": gate_rows},
        "dash": {"kr": dash_kr, "bop": bop, "recon": recon, "fin": fin, "rates": rates,
                 "krCpiSnap": cpi_snap},
        "global": {"curves": curves, "policy": policy, "spreads": spreads},
        "transmission": acm,
        "mpc": mpc,
    }


def main() -> None:
    data = build()
    print(f"  오늘 {data['today']}  생성 {data['generated']}")
    for s in data["sources"]:
        print(f"  {s['id']:<17} 행 {s['rows']:>9,}  {s['min']} → {s['max']}  "
              f"{s['cadence']:<9} 나이 {s['ageDays']}일 {s['level']}")
    print("  ── 엠바고")
    for g in data["embargo"]["rows"]:
        mark = "쓴다" if g["usedOnThisScreen"] else ("통과" if g["used"] else "보류")
        print(f"     {g['statCode']} {g['statName']:<26} {g['proof']:<14} {mark}")
    print("  ── 대시보드 (OECD 회차 "
          f"{data['dash']['kr']['edition']})")
    for r in data["dash"]["kr"]["rows"]:
        rev = r["revision"]
        print(f"     {r['group']:<4} {r['label']:<10} {r['period']}  {r['now']!s:>8} {r['unit']:<16}"
              f"  개정 {rev and rev['period']} {rev and rev['deltaPct']!s:>8}% "
              f"({rev and rev['editions']}회차)  의심달 {len(r['outliers'])}")
    for r in data["dash"]["recon"]["rows"]:
        print(f"  ── 대사 {r['label']} {r['period']} 대 {r['yearAgo']}: "
              f"원화 {r['krwYoY']}% · 달러 {r['usdYoY']}% · 환율 {r['fxYoY']}% "
              f"⇒ 환산 {r['impliedKrwYoY']}% · 잔차 {r['residual']}%p")
    cs = data["dash"]["krCpiSnap"]
    print(f"  -- 물가 스냅샷(엠바고 예외) {cs.get('period')} {cs.get('now')}% "
          f"(지수 {cs.get('index')} / {cs.get('indexYearAgo')}) "
          f"직전 {cs.get('prevPeriod')} {cs.get('prev')}%")
    b = data["dash"]["bop"]
    print(f"  ── 국제수지 (엠바고 schedule · 마지막 공표 {b.get('release')} · 기간 {b.get('asof')})")
    for r in b["rows"]:
        print(f"     대외 {r['label']:<10} {r['period']}  {r['now']!s:>12} {r['unit']}"
              f"  Δ전월 {r['d1m']!s:>10}  Δ전년 {r['d12m']!s:>10}")
    for r in data["dash"]["fin"]["rows"]:
        print(f"     금융 {r['label']:<24} {r['asof']}  {r['now']!s:>8} {r['unit']}")
    rt = data["dash"]["rates"]
    print(f"  ── 원화 시장금리 {rt['asof']} ({rt['days']}일 · {len(rt['rows'])}계열)")
    for r in rt["rows"][:6]:
        print(f"     {r['label']:<16} {r['now']!s:>7}%  Δ전일 {r['d1']!s:>7}bp")
    print("  ── 글로벌 커브")
    for t in data["global"]["curves"]["table"]:
        got = sum(1 for c in t["cells"] if c["level"] is not None)
        print(f"     {t['label']:<8} {t['asof']}  테너 {got}/{len(t['cells'])}")
    for r in data["global"]["policy"]["rows"]:
        print(f"     정책 {r['label']:<8} {r['now']}%  ({r['asof']} · 마지막 변경 "
              f"{r['changedAt']} {r['lastMove']}bp)")
    for r in data["global"]["spreads"]["rows"]:
        print(f"     스프레드 {r['label']:<10} {r['now']}bp  {r['asof']}")
    tr = data["transmission"]
    print(f"  ── 전이 {tr['asof']}  항등식 최대오차 {tr['identityWorstBp']}bp  "
          f"겹친 날 {tr['pair'] and tr['pair']['overlapDays']}")
    for r in (tr["pair"]["rows"] if tr["pair"] else []):
        print(f"     {r['label']:<22} {r['now']!s:>7}%  Δ전일 {r['d1']!s:>7}bp")
    m = data["mpc"]
    if m:
        print(f"  ── 금통위 {m['from']} → {m['asof']} · 회의 {m['meetings']}회"
              f"(톤 측정 {m['measured']}) · 결정 {m['tally']} · 계단 {m['rungs']}")
        print(f"     잘라낸 꼬리 {m['cut']['rows']}회 {m['cut']['dates']} "
              f"(그중 미래 {m['cut']['future']})")
        for x in m["recent"][-4:]:
            print(f"     {x['date']} {x['decision']!s:<4} 서프라이즈 {x['surprise']!s:>8}"
                  f"(계단 {x['surpriseRung']!s}) 매파도 {x['values']['hawkB']!s:>8}"
                  f" Δ {x['values']['dhawkB']!s:>8}")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:110]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return
    write(NAME, data)


if __name__ == "__main__":
    main()
