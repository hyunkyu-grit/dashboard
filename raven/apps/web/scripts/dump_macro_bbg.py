"""매크로 › 글로벌 · 금통위 → `public/data/macro_bbg.json` (bbg_data.timeseries 247계열).

    python scripts/dump_macro_bbg.py            # 찍어만 본다
    python scripts/dump_macro_bbg.py --write    # public/data/macro_bbg.json 을 쓴다

**왜 또 하나인가.** `dump_macro_core.py` 는 `store_clean` 의 parquet 35개를 읽는다. 이 창고는
원격 MariaDB `bbg_data.timeseries` 이고 **읽는 길이 다르다**(`03_data/collect/dbro.py`).
core 를 건드려 두 원천을 한 스크립트에 섞으면 DB 가 죽은 날 parquet 쪽 화면까지 같이 빈다.
⇒ 파일을 둘로 두고 화면이 둘을 **같이** 읽는다. 하나가 죽으면 그 패널만 빈다.

── 창고 실측 (2026-11-03) ───────────────────────────────────────────────────────
`bbg_data.timeseries`  열: trade_date(date) category item ticker field value inserted_at
    PK (trade_date, ticker, field) · field 3종(PX_LAST · OAS_SPREAD_BID · YLD_YTM_MID)
    **ticker 247개** · 2020-01-01 ~ 2026-11-02 · category 29종

★★★ **FF1~FF12 의 value 는 «가격»이 아니라 «암묵 금리»다.** item 이름이 `FF1 내재금리` 이고
    실측값이 3.88~4.47 이다(블룸버그 호가 96.1 이 아니다). 100−가격을 또 하면 96 이 나온다.
    실측으로 확정: FF1(2026-11-02)=3.8825 대 FEDL01(EFFR)=3.88.

★★★ **계약은 «월 마지막 거래일에 그날» 롤한다.** 실측: 2026-08-28 FF1 3.6300 → 08-31 3.7050
    (08-31 이 8월 마지막 거래일) · 09-29 3.7450 → 09-30 3.8900 · 10-29 FF2 3.880 → 10-30 4.005.
    ⚠ **자료의 «마지막 날»을 월말로 착각하면 안 된다.** 2026-11-02 는 자료의 끝이지 11월
      마지막 거래일이 아니다 — 그걸 롤로 보면 FF1 이 12월 계약이 되어 다음 FOMC 확률이
      0.4bp(동결 98.6%)로 나온다. 참값은 18.7bp(인상 74.7%)다. `FedWatch.front` 머리 참조.

★★★ **결제 대사 — 이 계산이 맞는지 «재서» 안다.** 월 마지막 거래일 **하루 전**의 FF1 은
    그 달 실현 EFFR 의 달력일 평균이어야 한다(계약 명세). 79개월 실측:
    |차| 평균 **0.10bp** · 최대 **0.67bp**. ⇒ 롤 판정·단위·평균 규약 셋이 동시에 맞다.
    이 수를 JSON 으로 같이 넘겨 화면이 적는다 — 「맞다」고 주장하지 않고 **얼마나 맞는지** 적는다.

★★ **월간 지표의 trade_date 는 두 체계가 섞여 있다.** 실측(`CPI YOY Index`):
    · 2026-08-14 이전 — **월말**(관측 기간 끝)에 한 행. `2026-07-31 = 3.4` 꼴.
      ⛔ 그 7월 값은 8월에 공표된다 ⇒ **그 구간은 미리 읽기가 있다.** 사건연구·회귀에 못 쓴다.
    · 2026-08-14 부터 — **매 거래일** 한 행이고 값은 「그날 알려진 최신값」이다.
      실측: 3.4 → 3.7 이 **2026-10-14** 에 바뀐다(공표일) ⇒ 이 구간은 PIT 다.
    ⇒ 이 덤프는 **최신값과 «값이 바뀐 날»** 만 쓴다. 과거 구간으로 아무것도 돌리지 않는다.

★★ **수집 시각이 22:20 KST 다**(실측 `inserted_at`). 미 계열의 PX_LAST 는 그 시각의 값이라
    **미 당일 종가가 아닐 수 있고** `trade_date` 가 하루 뒤처질 수 있다. ⇒ 화면이 원천
    기준일을 적는다. 우리가 날짜를 고치지 않는다.

── 쓰지 않는 것 ─────────────────────────────────────────────────────────────────
환율 29 · 실질실효환율 15 · 주가지수 21 · M7 7 · 커머디티 22 · CDS 6 · 크레딧 10 ·
회사채 5 는 **FX·크레딧 탭 담당**이라 여기서 안 쓴다(`unused` 에 이름으로 적는다).
"""
from __future__ import annotations

import calendar
import datetime as dt
import math
import sys
from pathlib import Path

from dump_macro_common import ROOT, bp, diff, num, range_pos, stamp, write

NAME = "macro_bbg"
TABLE = "bbg_data.timeseries"

#   ── 읽기 전용 리더 — 이 레인 밖의 모듈이다. 경로를 심는다(리포를 엮지 않는다).
COLLECT = ROOT / "03_data" / "collect"

#   금통위 결정 원장. `store_clean` 밖이고 `02_apps/rawdata` 가 받아 둔 것이다.
MPC_CSV = ROOT / "02_apps" / "rawdata" / "data" / "mpc.csv"
MPC_CSV_LABEL = "02_apps/rawdata/data/mpc.csv"

#   FOMC 일정 — `store_clean/fed_calendar.parquet`.
#   ⚠ `date` 열은 **그 달 1일**이다. 실제 날짜는 `month`(YYYY-MM) + `days`("8, 9") 를 펼쳐야
#     나온다. 그대로 믿으면 12월 FOMC 가 12-01 로 찍힌다.
#   ⚠ `title` 에 **앞 공백**이 붙은 판이 섞여 있다(' FOMC Minutes')·소문자 판도 있다
#     ('FOMC meeting') ⇒ strip + lower 로 집는다. 실측 제목 6종.
FED_CAL = ROOT / "03_data" / "collect" / "store_clean" / "fed_calendar.parquet"
FED_CAL_LABEL = "store_clean/fed_calendar.parquet"

WINDOW = 250          # 일별 계열의 그림 창(약 1년 영업일)
STEPS = 60            # 월간 지표의 「값이 바뀐 날」 창
RECON_SHOW = 16       # 화면에 세우는 과거 FOMC 회의 수
SETTLE_SHOW = 12      # 화면에 세우는 결제 대사 달 수

#   ── GLOBAL 2단계 (2026-11-23) ───────────────────────────────────────────────
#   창 셋을 그림이 고를 수 있어야 한다 [OWNER] 「Range toggle 3M / 1Y / 3Y」 ⇒ 가장 긴
#   창이 **3년**이다. 영업일 환산 252×3 — `WINDOW`(250) 는 1년 범위 자리의 창이고 이것은
#   **그림의 창**이다. 둘을 한 수로 묶지 않는다(하나를 고치면 다른 뜻이 같이 바뀐다).
HIST = 756
#   그림 창 → 뒤에서 센 관측 수. `range.ts::CURVE_RANGES` 의 `days` 와 **같은 수**여야
#   한다(3M 63 · 1Y 252 · 3Y 756) — 화면이 자르는 자와 덤프가 기준을 잡는 자가 갈리면
#   「Change 모드의 0 선」이 그림과 범례에서 다른 날에 선다.
CHART_RANGES = (("3m", 63), ("1y", 252), ("3y", 756))
#   ★★★ 창의 **닻 = 관측 수**(달력이 아니다). 2026-11-24 에 네 덤프를 대 보고 맞춘 규약이고
#   까닭·실측은 `spans()` 머리말에 있다. 이름은 「몇 개 전」이다 — `d1w` 는 **5개 전**이라
#   `ds[-6]` 이다(「6개 전」이 아니다).
SPAN_LAGS = {"d1": 1, "d1w": 5, "d1m": 21}

#   같은 계약월의 1년 범위를 내려면 점이 **적어도 이만큼** 있어야 한다. 모자라면
#   범위를 안 낸다 — 스무 점짜리 「1년 범위」는 1년 범위가 아니다.
RANGE_MIN = 60

# ══ 계열 지도 ════════════════════════════════════════════════════════════════
#   ticker 를 **글자로** 적는다. category/item 으로 찾으면 원천이 이름을 고칠 때 조용히 빈다.

#   ══ 커브 원천 — **한 줄에 한 원천** ════════════════════════════════════════
#   ★★★ **이 규칙이 실측으로 번 것이다.** 처음에는 창고(`bbg_data.timeseries`)에 없는
#   칸만 외부에서 받아 **같은 줄에 섞었다**. 그게 기울기의 «부호»를 뒤집었다
#   (2026-11-02 같은 날 실측, 2Y→3Y):
#     | 나라 | 한 원천 | 섞은 화면 | 자료 탓 |
#     |---|---|---|---|
#     | 영국   | **+8.2bp** | **−9.9bp** | 18.0bp |
#     | 유로존 | **+2.1bp** | **−2.2bp** |  4.2bp |
#   까닭은 **같은 나라 같은 테너인데 다른 물건**이기 때문이다 — 영란은행 글트는
#   **제로쿠폰 현물(스플라인 적합)** 이고 `GUKG*` 는 **벤치마크 국채 수익률**이다.
#   ECB 는 **유로지역 AAA 합성**이고 `GDBR*` 는 **독일 국채**다. 겹치는 테너에서 잰
#   `외부 − 블룸버그` 중앙값이 영국 2Y **−14.8bp** · ECB 2Y **−7.5bp** 다.
#   ⇒ [OWNER 2026-11-04] 「커브 줄을 **한 원천으로** 세우십시오」 — 5Y·10Y 가 최대 6bp
#     움직이는 것을 알고 고른 결정이다. 섞인 줄의 꺾임은 **시장이 아니라 자료**였다.
#
#   ★ 그래서 축 항목이 **(테너, 열쇠, 원천)** 셋 칸이다. 줄마다 원천이 하나지만 칸마다
#     적어 보낸다 — 다음 사람이 한 칸을 다른 원천으로 메우려 할 때 **그 자리에서
#     「섞으면 부호가 뒤집힌다」를 만나야** 한다. 모양이 그걸 막는다.
#
#   ⚠ **칸을 적기 전에 질문이 셋이다.** ① 원천에 있나 ② 창고에 적재됐나 ③ **매일 오나**.
#     ②를 안 보면 칸이 **선언됐는데 영원히 빈다**(독일 7Y 가 그랬다).
#     ③을 안 보면 칸이 **거의 매일 묵은 값**을 보인다(영란은행 3M 이 충족률 1.2% 다 —
#     느린 결함이라 더 안 보인다). 셋 다 통과한 칸만 적는다.
#     적재·충족 실측 2026-11-04(2025-11 이후 253영업일 기준) — 축에 닿는 칸만:
#       · 재무성  1Y 2Y 3Y 5Y 7Y 10Y 20Y 30Y        전부 100%  (3M·6M·50Y 없음)
#       · 영란은행    6M 1Y 2Y 3Y 5Y 7Y 10Y 20Y 30Y  6M 77% · 나머지 100%
#                 ⛔ 3M 은 적재돼 있으나 **1.2%** 라 안 적는다 (50Y 없음)
#       · ECB     3M 6M 1Y 2Y 3Y 5Y 7Y 10Y 20Y 30Y  전부 100%  (50Y 없음)
BBG = "bbg"              # 사내 창고 `bbg_data.timeseries` — 열쇠가 ticker
MOF = "mof_jgb"          # 일본 재무성 — 열쇠가 테너 이름
BOE = "boe_glc"          # 영란은행 — 열쇠가 테너 이름
ECB = "ecb"              # ECB 유로지역 AAA — 열쇠가 테너 이름

#   원천 원장. **화면이 티커를 보고 유추하지 않게** 글자로 적어 보낸다.
ORIGINS = {
    BBG: {"id": BBG, "label": "블룸버그", "file": TABLE,
          "what": "벤치마크 국채 수익률 (사내 창고)"},
    MOF: {"id": MOF, "label": "일본 재무성", "file": "store_clean/mof_jgb.parquet",
          "what": "국채 이표부 복리이자율 · 1974~ · 발행국 공식 곡선"},
    BOE: {"id": BOE, "label": "영란은행", "file": "store_clean/boe_glc.parquet",
          "what": "명목 글트 **제로쿠폰 현물**(스플라인 적합) · 1979~"},
    ECB: {"id": ECB, "label": "ECB", "file": "store_clean/ecb_curve.parquet",
          "what": "**유로지역 AAA** 국채 현물(Svensson) · 2010~ · 독일 국채가 아니다"},
}

#   겹치는 테너에서 잰 `외부 − 블룸버그` 중앙값(bp). ★줄이 이제 안 섞이므로 이 수는
#   화면의 꺾임이 아니라 **왜 섞지 않는가의 근거**다. 원장으로 남긴다 — 지우면 다음
#   사람이 「한 칸만 블룸버그로 메우자」를 다시 한다.
ORIGIN_WEDGE = {
    MOF: {"2Y": 0.00, "5Y": 0.90, "10Y": 0.30, "20Y": -0.70, "30Y": -5.20, "n": 445},
    BOE: {"2Y": -14.83, "5Y": -5.51, "10Y": 3.84, "30Y": 11.80, "n": 464},
    ECB: {"2Y": -7.50, "5Y": -6.20, "10Y": 1.59, "n": 65},
}

#   커브 — 나라별 (테너, 열쇠, 원천). 축은 아래 CURVE_AXIS 합집합.
#   ★ 줄마다 원천이 **하나**다. 한 줄에 둘이 서면 `mixedNote` 가 켜지고 꺾임이 섞인다.
CURVES = [
    #   미국·한국 — 창고 하나로 축이 충분하다. 바뀐 것 없다.
    ("us", "미국", [("3M", "USGG3M Index", BBG), ("6M", "USGG6M Index", BBG),
                   ("1Y", "USGG12M Index", BBG), ("2Y", "USGG2YR Index", BBG),
                   ("3Y", "USGG3YR Index", BBG), ("5Y", "USGG5YR Index", BBG),
                   ("7Y", "USGG7YR Index", BBG), ("10Y", "USGG10YR Index", BBG),
                   ("20Y", "USGG20YR Index", BBG), ("30Y", "USGG30YR Index", BBG)]),
    ("kr", "한국", [("1Y", "GVSK1Y Index", BBG), ("2Y", "GVSK2Y Index", BBG),
                   ("3Y", "GVSK3Y Index", BBG), ("5Y", "GVSK5Y Index", BBG),
                   ("10Y", "GVSK10Y Index", BBG), ("20Y", "GVSK20Y Index", BBG),
                   ("30Y", "GVSK30Y Index", BBG), ("50Y", "GVSK50Y Index", BBG)]),
    #   일본 — **재무성으로 통일**했다. 섞여도 접합부가 1.2bp 안이라 꺾임은 안 보였는데
    #   그래도 통일한 까닭 넷:
    #     ① 영국·유로존과 **같은 규칙**이다. 나라마다 규칙이 다르면 다음 사람이 어느
    #        줄이 섞여도 되는지 모른다.
    #     ② **기준일이 줄 안에서 같아진다.** 섞였을 때 `Δ전일` 이 칸마다 다른 날짜
    #        쌍을 비교했다(재무성 10-30→11-02 · 블룸버그 11-02→11-03).
    #     ③ 재무성은 **발행국 자신의 곡선**이고 축을 더 준다(1Y·3Y·7Y 가 창고에 없다).
    #     ④ 통일하면 줄 안에 접합부가 **아예 없다** ⇒ 자료 탓 꺾임이 0 이다.
    #   ⚠ 대가를 적는다: **30Y 가 −5.2bp 움직인다**(중앙값, n=445 · 20Y −0.7 · 나머지
    #     1bp 안). 그건 결함이 아니라 **곡선 정의가 바뀐 것**이다 — 재무성 30Y 는
    #     지표물의 복리이자율이고 `GJGB30` 은 제네릭이다. 숨기지 않고 여기 적는다.
    ("jp", "일본", [("1Y", "1Y", MOF), ("2Y", "2Y", MOF), ("3Y", "3Y", MOF),
                   ("5Y", "5Y", MOF), ("7Y", "7Y", MOF), ("10Y", "10Y", MOF),
                   ("20Y", "20Y", MOF), ("30Y", "30Y", MOF)]),
    #   유로존 — **ECB 로 통일**하고 **라벨에서 「(독일)」을 뗐다**[OWNER 2026-11-04].
    #   줄 전체가 유로지역 AAA 합성이므로 이제 **이름·자료·국기(유럽연합기)가 셋 다 맞는다.**
    #   ⚠ 앞판은 `GDBR*`(독일 국채) 였다 ⇒ 5Y 가 약 −6bp · 10Y 가 약 +2bp 움직인다.
    #     독일 국채 커브를 다시 보려면 창고에 `GDBR2·5·10·30` 이 그대로 있고, 그때는
    #     **줄을 전부 그쪽으로** 돌려야 한다(1Y·3Y 는 분데스방크 BBSIS 가 준다 —
    #     `sources_xc.py` 머리에 주소와 괴리 실측이 있다). 한 칸만 바꾸면 안 된다.
    #   ⚠ id 는 `de` 로 **그대로 둔다.** `lib/home.ts`·`lib/ia.ts` 가 이 글자로 줄을
    #     찾으므로 id 를 바꾸면 유로존 줄이 조용히 사라진다. 바꿀 것은 라벨이다.
    ("de", "유로존", [("3M", "3M", ECB), ("6M", "6M", ECB), ("1Y", "1Y", ECB),
                     ("2Y", "2Y", ECB), ("3Y", "3Y", ECB), ("5Y", "5Y", ECB),
                     ("7Y", "7Y", ECB), ("10Y", "10Y", ECB), ("20Y", "20Y", ECB),
                     ("30Y", "30Y", ECB)]),
    #   영국 — **영란은행으로 통일**했다. 섞였을 때 2Y→3Y 가 +8.2 → −9.9bp 로 뒤집혔던
    #   바로 그 줄이다. ⚠ 이 줄은 **제로쿠폰 현물**이고 미국·한국 줄(벤치마크 수익률)과
    #     다른 물건이다 — 나라끼리 비교할 때 그 사실이 `origins` 로 따라간다.
    #
    #   ★★★ **3M 을 안 적는다 — 적재돼 있는데도.** 영란은행 단기 시트의 3개월 칸은
    #   «적합이 거의 없다»: 2025-11 이후 253영업일 중 **3일(1.2%)** 만 값이 있고 최근
    #   다섯 관측이 2025-06-06·2025-07-22·2026-04-21·2026-07-22·2026-10-29 다 — 일별이
    #   아니라 분기성이다. 적어 두면 **거의 매일 몇 달 묵은 값**이 그날 줄에 앉는다
    #   (독일 7Y 의 「선언됐는데 영원히 빈 칸」과 같은 결함인데 **느려서 더 안 보인다**).
    #   ⇒ 「원천에 있나」·「적재됐나」 다음에 **「매일 오나」가 셋째 질문**이다.
    #   실측 충족률(2025-11~, 253일 기준): 3M **1.2%** · 6M **77.1%** · 1Y~30Y **100%**.
    #   6M 은 넷에 셋은 그날 값이라 남기고, 묵은 날은 `lagDays` 가 적는다.
    #   (재무성 여덟 칸·ECB 열 칸은 같은 창에서 **전부 100%** 라 이 문제가 없다.)
    ("gb", "영국", [("6M", "6M", BOE), ("1Y", "1Y", BOE),
                   ("2Y", "2Y", BOE), ("3Y", "3Y", BOE), ("5Y", "5Y", BOE),
                   ("7Y", "7Y", BOE), ("10Y", "10Y", BOE), ("20Y", "20Y", BOE),
                   ("30Y", "30Y", BOE)]),
    # ⛔ 프랑스(`GFRN2`·`GFRN10`) · 이탈리아(`GBTPGR2`·`GBTPGR10`) 를 **뺐다.**
    #   [OWNER 2026-11-04] 「여기 나라에 해당하는 건 미국 한국 일본 독일 영국 호주가
    #   끝 … **더 보여줄 필요가 없어**」 — 도메인 결정이라 「자료가 있으니까」가
    #   되돌릴 까닭이 안 된다. 창고(`bbg_data.timeseries`)에는 그대로 있으므로
    #   되돌리려면 이 두 줄을 다시 넣으면 된다. 자료를 지운 것이 아니다.
    # ⛔ **호주도 뺐다** (2026-11-04, 같은 모양).
    #   [OWNER] 「**그럼 호주 빼버리자 걍**」 — 1Y·3Y 를 받을 공개 회선을 못 찾아서다
    #   (RBA csv 403 · RBA xls 연결끊김 · AOFM 403 · OECD 타임아웃 — `probe_au.py`).
    #   창고에는 `GACGB2`·`GACGB10` 이 그대로 있다. 되살리려면 이 한 줄이면 된다:
    #       ("au", "호주", [("2Y", "GACGB2 Index", BBG), ("10Y", "GACGB10 Index", BBG)]),
    #   `public/flags/au.svg` 도 안 지웠다 — 되살릴 때 다시 안 받게.
]
CURVE_AXIS = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y", "50Y"]

#   미 BEI — 명목 − 물가연동. **기대인플레이션**이라 좋/나쁨이 없다.
BEI = [("2Y", "USGGBE02 Index"), ("5Y", "USGGBE05 Index"),
       ("10Y", "USGGBE10 Index"), ("30Y", "USGGBE30 Index")]

#   정책기대 — 단기 스왑 기간구조. 넷은 OIS 이고 **한국만 CD 스왑**이다.
#   ⚠ 그래서 한국 행은 바닥이 다르다(CD91 ↔ 기준금리 베이시스). 같은 표에 두되 글자로 적는다.
SWAP_TENORS = ["1M", "3M", "6M", "1Y", "2Y"]
SWAPS = [
    ("us", "미국 OIS", "SOFR OIS", [("1M", "USSOA Curncy"), ("3M", "USSOC Curncy"),
                                   ("6M", "USSOF Curncy"), ("1Y", "USSO1 Curncy"),
                                   ("2Y", "USSO2 Curncy")]),
    ("em", "유로존 OIS", "ESTR OIS", [("1M", "EESWEA Curncy"), ("3M", "EESWEC Curncy"),
                                     ("6M", "EESWEF Curncy"), ("1Y", "EESWE1 Curncy"),
                                     ("2Y", "EESWE2 Curncy")]),
    ("jp", "일본 OIS", "TONA OIS", [("1M", "JYSOA Curncy"), ("3M", "JYSOC Curncy"),
                                   ("6M", "JYSOF Curncy"), ("1Y", "JYSO1 Curncy"),
                                   ("2Y", "JYSO2 Curncy")]),
    ("gb", "영국 OIS", "SONIA OIS", [("1M", "BPSOA Curncy"), ("3M", "BPSWSC Curncy"),
                                    ("6M", "BPSWSF Curncy"), ("1Y", "BPSWS1 Curncy"),
                                    ("2Y", "BPSWS2 Curncy")]),
    ("kr", "한국 CD스왑", "CD91 기준 — OIS 가 아니다", [("6M", "KWSWOF Curncy"),
                                                 ("1Y", "KWSWO1 Curncy"),
                                                 ("2Y", "KWSWO2 Curncy")]),
]

#   정책금리 — 수준과 **마지막 변경**. 계단 계열이라 변경일을 셀 수 있다.
#
#   ★ 넷째 칸이 **나라 코드**다(2026-11-04). [OWNER] 「국가 표시 시에는 국기로, 유로존은
#     유럽연합기로」를 화면이 하려면 줄마다 나라가 있어야 하는데, 이 표의 줄 id 는
#     **블룸버그 티커**다(`FDTR Index`). 화면이 티커 글자를 보고 나라를 **유추하면**
#     「지어내면 나라가 틀린다」에 그대로 걸린다 — `FDTR` 의 어느 글자도 미국이 아니다.
#     ⇒ 여기 **글자로 적고** 덤프가 실어 보낸다. 유추가 아니라 원장이다.
#   ⚠ 첫 칸(`us`·`kr`·`em` …)은 이 파일 안의 묶음 열쇠이고 ISO 코드가 아니다
#     (ECB 줄이 `em`). 둘을 같은 것으로 쓰면 유로존 국기가 안 뜬다 ⇒ 칸을 따로 둔다.
#   ⚠ **호주 줄이 없다.** `bbg_data.timeseries` 에 RBA 정책금리 계열이 없다(실측
#     2026-11-04 `tools/census_bbg.py --find 호주`: 금리-호주 2계열(2Y·10Y) · 주가지수 ·
#     실질실효환율 넷뿐). 호주 정책금리는 **BIS 로** 들어오고(`bis_cbpol` 에 `+AU`,
#     2026-11-04) `macro_econ.json` 의 정책금리 열에 선다. 이 표에 `au` 줄을 지어내면
#     창고에 없는 계열을 가리키는 빈 줄이 된다.
POLICY = [
    ("us", "미국 FF 목표 상단", "FDTR Index", "상단이다 — 목표 범위의 중앙은 이보다 12.5bp 낮다",
     "US"),
    ("kr", "한국 기준금리", "KORP7DR Index", "", "KR"),
    ("em", "ECB 예금금리", "EUORDEPO Index", "", "EU"),
    ("jp", "BOJ 정책금리", "BOJDTR Index", "", "JP"),
    ("gb", "영국 정책금리", "UKBRBASE Index", "", "GB"),
]

#   ── 경제지표 ────────────────────────────────────────────────────────────────
#   ★ **행을 지표로, 열을 지역으로** 둔다. 까닭이 단위다: 한 행 안에서는 단위가 하나다
#     (CPI YoY 는 어느 나라나 %, PMI 는 어느 나라나 지수). 행을 지역으로 두면 한 행에
#     %와 지수와 천명이 섞여 아무 축에도 못 올린다. 캐논 「단위 다른 계열을 한 축에 올리지
#     마라」의 **표판**이다.
#   ⚠ 빈 칸이 생긴다(한국 CPI·일본 실업률은 이 창고에 없다). 0 으로 메우지 않고 비운다.
#   ★★★ **지역은 오너가 고른 다섯 + 세계 집계 하나다.**
#     [OWNER 2026-11-04] 「글로벌 매크로에서도 **미국 한국 일본 유로존(독일) 영국 호주가
#     끝이야. 더 보여줄 필요가 없어.**」 ⇒ **중국을 뺐다**(2026-11-04).
#     ⚠ 호주는 고른 여섯에 있는데 이 창고에 경제지표가 없다(`경제지표-*` 범주에 호주가
#       없다 — 실측). 「안 본다」가 아니라 「못 잰다」라서 열을 세우지 않는다.
#     ⚠ `gl`(글로벌 PMI)은 나라가 아니라 **세계 집계**라 남긴다.
#     되돌리려면 이 줄과 아래 `IND_COMMON`·`IND_OTHER` 의 `cn` 항목이면 된다 — 자료는
#     창고에 그대로 있다(`경제지표-중국` 5계열). 그건 **오너 결정**이다.
IND_REGIONS = [("us", "미국"), ("em", "유로존"), ("jp", "일본"), ("gb", "영국"),
               ("kr", "한국"), ("gl", "글로벌")]
IND_COMMON = [
    ("cpi", "소비자물가 YoY", "%", {
        "us": "CPI YOY Index", "em": "ECCPEMUY Index", "jp": "JNCPIYOY Index",
        "gb": "UKRPCJYR Index"}),
    ("core", "근원 소비자물가 YoY", "%", {
        "us": "CPI XYOY Index", "em": "CPEXEMUY Index", "jp": "JCPNEFEY Index",
        "gb": "UKHCA9IQ Index"}),
    ("ppi", "생산자물가 YoY", "%", {"us": "FDIUFDYO Index"}),
    ("unemp", "실업률", "%", {"us": "USURTOT Index", "em": "UMRTEMU Index",
                            "kr": "KOEAUERS Index"}),
    ("pmim", "제조업 PMI", "지수", {
        "us": "MPMIUSMA Index", "em": "MPMIEZMA Index", "jp": "MPMIJPMA Index",
        "gb": "MPMIGBMA Index", "kr": "MPMIKRMA Index",
        "gl": "MPMIGLMA Index"}),
    ("pmis", "서비스 PMI", "지수", {
        "us": "MPMIUSSA Index", "em": "MPMIEZSA Index", "jp": "MPMIJPSA Index",
        "gb": "MPMIGBSA Index", "gl": "MPMIGLSA Index"}),
    ("pmic", "종합 PMI", "지수", {
        "us": "MPMIUSCA Index", "em": "MPMIEZCA Index", "jp": "MPMIJPCA Index",
        "gb": "MPMIGBCA Index", "gl": "MPMIGLCA Index"}),
]
#   공통 표에 못 들어가는 나라 전용 지표. 단위를 **행마다** 적는다.
IND_OTHER = [
    ("us", "미국", [
        ("NFP TCH Index", "비농업고용 변화", "천명"),
        ("USURTOT Index", "실업률", "%"),
        ("AHE YOY% Index", "시간당임금 YoY", "%"),
        ("INJCJC Index", "신규실업수당청구", "천건"),
        ("PRUSTOT Index", "경제활동참가율", "%"),
        ("PCE CYOY Index", "근원 PCE YoY", "%"),
        ("PCE DEFY Index", "PCE 디플레이터 YoY", "%"),
        ("NAPMPMI Index", "ISM 제조업", "지수"),
        ("NAPMNMI Index", "ISM 서비스", "지수"),
        ("CONCCONF Index", "소비자신뢰지수", "지수"),
        ("RSTAMOM Index", "소매판매 MoM", "%"),
        ("IP  CHNG Index", "산업생산 MoM", "%"),
        ("GDP CQOQ Index", "GDP QoQ 연율", "%"),
    ]),
    ("kr", "한국", [
        ("KOGDPYOY Index", "GDP YoY", "%"),
        ("KOIPIYOY Index", "산업생산 YoY", "%"),
        ("KOEXTOTY Index", "수출 YoY", "%"),
        ("KOIMTOTY Index", "수입 YoY", "%"),
        ("KOBPCB Index", "경상수지", "백만달러"),
    ]),
]

#   ── 쓰지 않는 묶음 — 이름으로 적는다(「없다」와 「안 쓴다」는 다르다) ──────────
UNUSED = [
    ("환율", "FX 탭 담당 — lib/fx.ts 와 app/(shell)/fx 가 읽어요."),
    ("실질실효환율", "FX 탭 담당."),
    ("주가지수", "매크로 탭의 질문(정책이 어디로 가나)에 쓰이지 않아요."),
    ("M7", "주식 개별종목이라 이 데스크 범위 밖이에요."),
    ("커머디티", "FX · 원자재 탭 담당."),
    ("경제지표-중국", "[OWNER 2026-11-04] 「미국 한국 일본 유로존(독일) 영국 호주가 끝이야」 — 자료는 5계열 그대로 있고 화면에 안 세워요."),
    ("CDS-5Y", "크레딧 탭 담당."),
    ("크레딧-AI인프라", "크레딧 탭 담당."),
    ("회사채-하이퍼스케일러", "크레딧 탭 담당."),
]

#   FF 선물 — 1~12번 계약.
FF = [f"FF{i} Comdty" for i in range(1, 13)]
EFFR = "FEDL01 Index"
FDTR = "FDTR Index"
BASE_KR = "KORP7DR Index"

#   월말 꼬리 규칙의 문턱. 회의 뒤 남은 날이 그 달의 이 비율보다 적으면 **다음 달 계약**을
#   쓴다. 까닭과 실측은 `fed_block` 머리에 있다.
TAIL_W = 0.25
#   만기일에 계약 배정을 «재서» 가를 때의 허용 잔차(bp). 결제 대사의 참값 잔차가
#   79개월 최대 0.67bp 였으므로 그 두 배를 문턱으로 둔다.
ROLL_TOL = 1.5
#   결제 대사의 문. 79개월 참값이 평균 0.10bp 라 20배를 문턱으로 둔다.
SETTLE_GATE_BP = 2.0
STEP = 0.25           # 정책 계단 — 25bp


# ══ 창고 읽기 ════════════════════════════════════════════════════════════════

def _reader():
    if str(COLLECT) not in sys.path:
        sys.path.insert(0, str(COLLECT))
    import dbro
    return dbro


def fetch(tickers: list[str], since: str = "2020-01-01"):
    """`{ticker: {date: value}}` + 날짜 전체. **DataFrame 을 돌려받는다** —
    `if rows:` 로 쓰면 죽는다(pandas 가 모호성 예외를 던진다)."""
    dbro = _reader()
    uniq = sorted(set(tickers))
    #   ⚠ IN 목록을 글자로 이어 붙이지 않는다. 바인딩으로 보낸다.
    keys = {f"t{i}": t for i, t in enumerate(uniq)}
    names = ", ".join(f":{k}" for k in keys)
    df = dbro.query(
        "SELECT trade_date, ticker, value FROM bbg_data.timeseries "
        f"WHERE field = 'PX_LAST' AND trade_date >= :since AND ticker IN ({names}) "
        "ORDER BY trade_date",
        {"since": since, **keys},
    )
    tbl: dict[str, dict[str, float | None]] = {}
    for d, t, v in zip(df["trade_date"], df["ticker"], df["value"]):
        tbl.setdefault(str(t), {})[str(d)[:10]] = num(v, 6)
    days = sorted({d for s in tbl.values() for d in s})
    return tbl, days


#   외부 원천은 **읽는 길이 다르다** — 창고는 원격 MariaDB 고 이쪽은 `store_clean` parquet 다.
#   그래서 둘을 한 질의로 묶지 않는다(DB 가 죽은 날 parquet 쪽까지 같이 비면 안 된다).
XC_CLEAN = COLLECT / "store_clean"

#   `xc:<원천>:<테너>` — 창고 ticker 와 같은 사전에 넣어도 안 부딪힌다(ticker 에 `:` 가 없다).
def xc_key(origin: str, tenor: str) -> str:
    return f"xc:{origin}:{tenor}"


def _xc_long(name: str) -> dict[str, dict[str, float | None]]:
    """`date,tenor,value` 긴 꼴 parquet → `{테너: {날짜: 값}}`."""
    import pandas as pd

    p = XC_CLEAN / f"{name}.parquet"
    if not p.exists():
        return {}
    df = pd.read_parquet(p, columns=["date", "tenor", "value"])
    out: dict[str, dict[str, float | None]] = {}
    for d, ten, v in zip(df["date"], df["tenor"], df["value"]):
        out.setdefault(str(ten), {})[str(d)[:10]] = num(v, 6)
    return out


def _xc_ecb() -> dict[str, dict[str, float | None]]:
    """ECB 유로지역 AAA — `ecb_curve` 한 테이블, 열하나 테너.

    ★ 하루 동안 `ecb_curve3y` 임시 테이블을 **같이** 읽었다(수집 레인이 `sources_gl` 을
      만지는 중이라 3Y 를 옆에 받았다). 그 목록이 다섯 → 열한 테너로 넓어져 임시
      테이블을 지웠고, **없는 파일은 건너뛰게** 지어 둔 덕에 여기서 지운 것은
      이름 하나뿐이다. 이어 읽게 짓는 값이 그것이다.
    """
    import pandas as pd

    out: dict[str, dict[str, float | None]] = {}
    for name in ("ecb_curve",):
        p = XC_CLEAN / f"{name}.parquet"
        if not p.exists():
            continue
        df = pd.read_parquet(p, columns=["date", "DATA_TYPE_FM", "OBS_VALUE"])
        for d, k, v in zip(df["date"], df["DATA_TYPE_FM"], df["OBS_VALUE"]):
            ten = str(k).replace("SR_", "")
            out.setdefault(ten, {})[str(d)[:10]] = num(v, 6)
    return out


def fetch_xc(origins: set[str]) -> dict[str, dict[str, float | None]]:
    """필요한 외부 원천만 읽어 `tbl` 모양으로 돌려준다 — 창고 사전에 그대로 합칠 수 있게."""
    tbl: dict[str, dict[str, float | None]] = {}
    for o in sorted(origins):
        if o == BBG:
            continue
        got = _xc_ecb() if o == ECB else _xc_long(o)
        for ten, s in got.items():
            tbl[xc_key(o, ten)] = s
    return tbl


def store_meta() -> dict:
    """창고 자체의 수. **세어서 쓴다** — 「247계열」을 손으로 적으면 다음 달 틀린다."""
    dbro = _reader()
    df = dbro.query(
        "SELECT COUNT(*) AS n, COUNT(DISTINCT ticker) AS nt, "
        "COUNT(DISTINCT category) AS nc, MIN(trade_date) AS mn, MAX(trade_date) AS mx, "
        "MAX(inserted_at) AS ins FROM bbg_data.timeseries"
    )
    r = df.iloc[0]
    return {
        "table": TABLE,
        "rows": int(r["n"]),
        "tickers": int(r["nt"]),
        "categories": int(r["nc"]),
        "min": str(r["mn"])[:10],
        "max": str(r["mx"])[:10],
        "insertedAt": str(r["ins"])[:19],
        "note": "수집 시각이 22:20 KST 라서 미 계열의 PX_LAST 는 미 당일 종가가 아닐 수 "
                "있고 trade_date 가 하루 뒤처질 수 있어요. 화면은 원천 기준일을 적어요.",
    }


def source_row(sid: str, label: str, days: list[str], today: str, cadence: str,
               note: str) -> dict:
    """`lib/macro.ts::MacroSource` 모양. core 덤프와 **같은 모양**이라야 같은 배지를 쓴다."""
    mx = days[-1] if days else ""
    age = None
    if mx:
        age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(mx)).days
    per = {"daily": 4, "weekly": 10, "monthly": 45, "quarterly": 120}[cadence]
    lvl = "stale" if age is None or age > 2 * per else "behind" if age > per else "current"
    return {"id": sid, "file": label, "rows": len(days), "min": days[0] if days else "",
            "max": mx, "cadence": cadence, "ageDays": age, "level": lvl, "note": note}


# ══ 계열 다루기 ══════════════════════════════════════════════════════════════

def bp1(a, b):
    """**이미 bp 인 계열**의 차 — 스프레드가 그렇다. `bp()` 를 쓰면 100 을 두 번 곱한다."""
    return diff(a, b, 1)


#   ★★★ **`pct` 는 한 칸에 한 번만 있다** [OWNER 2026-11-24] — `range1y` 는 **수준
#   셋**(min·max·avg)만 담고 **분위는 곁열 `pct`** 로 낸다.
#   까닭: 홈이 2026-11-23 에 `range1y{min,max,avg}` 를 더했고(`lib/home.ts:856` 의
#   `Range1yCell`) GLOBAL 은 같은 날 `range1y{min,max,avg,pct}` 를 더했다. 리베이스에서
#   커브 칸에 **열쇠 `range1y` 가 두 번** 들어갔고 파이썬 dict 는 뒤가 이기므로
#   **GLOBAL 쪽이 홈 쪽을 조용히 덮었다** — 두 셈이 같은 수였으니(실측: 칸 45 · 차 0)
#   아무도 안 깨졌지만, 「같은 열쇠가 두 꼴」은 다음 사람이 반드시 밟는다.
#   ⇒ 꼴은 **홈 쪽**이다(먼저 있었고, 옛 곁열 `pct` 를 두 앱·FICC·옛 앱이 이미 읽는다).
#   ⚠ 되돌리지 마라 — `pct` 를 `range1y` 안으로 다시 넣으면 홈의 `Global Yields` 범위
#     띠와 GLOBAL 의 `1Y Range` 열이 **다른 칸을 읽게** 된다.
def r1y(values: list, v) -> tuple:
    """1년 범위 → (수준 셋, 분위). 둘을 **따로** 돌려줘서 부르는 쪽이 둘 다 싣게 한다."""
    r = range_pos(values, v)
    if r is None:
        return None, None
    return {"min": r["min"], "max": r["max"], "avg": r["avg"]}, r["pct"]


def spans(s: dict, digits: int = 4, chg_fn=bp) -> dict:
    """한 일별 계열의 **창 넷 + 1년 범위 + 3년 이력** — 자가 하나다 (GLOBAL 2단계).

    들어오는 것: `{날짜: 값}` (None 은 미리 걸러도 되고 여기서 걸러도 된다).
    나가는 것(전부 **더하는 열**이다 — 기존 열 이름을 하나도 안 건드린다):
        asof · now · d1 · d1w · d1m · ytd · range1y{min,max,avg} · pct
        **from{d1,d1w,d1m,ytd}** — 창마다 **닻 날짜**. 줄마다 그 날을 적는다.
        hist{t[],v[]} · cut{3m,1y,3y} · base{3m,1y,3y} · changeBp{3m,1y,3y}

    ★★★ **창은 전부 «관측 수»로 센다 — 달력이 아니다.** 2026-11-24 에 네 덤프를 전수로
      대 보고 맞췄다. 리포의 다른 자리가 쓰는 규약이 이것 하나다:
        · `d1`  **관측 1개 전** = `ds[-2]`
                 ↔ `daily_row` · `curve_block.take` · `fx_bbg` · `credit_curve.d1`
        · `d1w` **관측 5개 전** = `ds[-6]`
                 ↔ `credit_curve.d5` — 리포에 1주 닻은 그것 하나뿐이었다
        · `d1m` **관측 21개 전** = `ds[-22]`
                 ↔ `daily_row` · `curve_block.take` · `fx_bbg` · `macro_fx` ·
                   `credit_curve.d21`(= `dates[last-21]` · **같은 날**이다)
        · `ytd` **지난해 마지막 관측** — 1월 2일에 「올해 0bp」가 되지 않게.
                 ⚠ 이것만 달력이다(「해」가 달력의 것이라서). 닻 날짜를 꼭 같이 적는다.

      ⛔ **2단계의 `d1w` 는 「달력 7일 전 이하 마지막 관측」이었고 혼자 달랐다.** 값으로
        얼마나 다른가 — 2025-01 이후 전수(2026-11-24 실측):
          · UST 10Y  닻이 갈린 날 **8/462(1.7%)** · 최대 **11.1bp**(메모리얼데이 주)
          · KTB 10Y  닻이 갈린 날 **60/435(13.8%)** · 최대 **14.6bp**(2026-02 설 주)
        원화에서 일곱 날에 한 번꼴로 갈린다 ⇒ 「샘플 사흘이 같더라」로 넘길 자리가 아니었다.
        고른 쪽이 관측 수인 까닭은 **다수결이자 유일한 선례**이기 때문이다(`credit_curve.d5`).
      ⚠ 달력 규약이 틀린 것은 아니다 — 휴일 낀 주에 「1주」가 참으로 9~10일이 되는 것을
        막는다. 다만 **한 리포 안에 둘을 두면 어느 수도 못 믿는다**는 쪽이 더 무겁다.
    ★ 변화는 전부 **bp** 다 — 이 함수를 쓰는 계열은 금리·스프레드·기대인플레로 전부 %다.
      지수(PMI·실업률)에는 쓰지 않는다(`step_row` 가 수준 차로 적는다).
    ★ `changeBp` 는 **범례가 글자로 적는 수**다. 그림은 선을 다시 바닥에 앉히기만 하고
      («Change» 모드), 화면이 뺄셈을 해서 **글자를 짓지 않는다**.
    """
    live = {d: v for d, v in (s or {}).items() if v is not None}
    ds = sorted(live)
    empty = {"asof": None, "now": None, "d1": None, "d1w": None, "d1m": None,
             "ytd": None, "range1y": None, "pct": None,
             "from": {k: None for k in SPAN_LAGS} | {"ytd": None},
             "hist": {"t": [], "v": []},
             "cut": {k: None for k, _ in CHART_RANGES},
             "base": {k: None for k, _ in CHART_RANGES},
             "changeBp": {k: None for k, _ in CHART_RANGES}}
    if not ds:
        return empty
    asof = ds[-1]
    now = live[asof]

    #   ★ 창의 닻 — **관측 수**로 센다. 자리가 모자라면 `None` 이다(가장 오래된 것으로
    #     대신하지 않는다 — 그러면 「1개월」이 석 달이 되고 아무도 모른다).
    def back(k: int) -> str | None:
        return ds[-1 - k] if len(ds) > k else None

    #   전년 마지막 관측 — 「12-31 이하의 마지막」이라 휴장이어도 잡힌다. **이것만 달력**이다.
    yend = f"{int(asof[:4]) - 1:04d}-12-31"
    prior = [d for d in ds if d <= yend]
    ytd_from = prior[-1] if prior else None
    at = {k: back(n) for k, n in SPAN_LAGS.items()}
    at["ytd"] = ytd_from

    win = ds[-HIST:]
    hv = [num(live[d], digits) for d in win]
    cut, base, chg = {}, {}, {}
    for key, n in CHART_RANGES:
        if len(win) == 0:
            cut[key] = base[key] = chg[key] = None
            continue
        i = max(0, len(win) - n)
        cut[key] = i
        first = next((v for v in hv[i:] if v is not None), None)
        base[key] = first
        chg[key] = chg_fn(now, first) if first is not None else None

    r1 = {d: live[d] for d in ds[-WINDOW:]}
    _rng, _pct = r1y(list(r1.values()), now)
    return {
        "asof": asof,
        "now": num(now, digits),
        "d1": chg_fn(now, live[at["d1"]]) if at["d1"] else None,
        "d1w": chg_fn(now, live[at["d1w"]]) if at["d1w"] else None,
        "d1m": chg_fn(now, live[at["d1m"]]) if at["d1m"] else None,
        "ytd": chg_fn(now, live[at["ytd"]]) if at["ytd"] else None,
        #   ★ **닻 날짜를 같이 낸다.** 「−14.0bp」 만 적으면 어느 날에서 센 것인지 못 읽고,
        #     나라마다 최신일이 다른 이 표에서는 그게 바로 오독의 자리다.
        "from": at,
        #   수준 셋과 분위를 **따로** 싣는다(위 `r1y` 의 한 자리 규칙).
        "range1y": _rng, "pct": _pct,
        "hist": {"t": win, "v": hv},
        "cut": cut, "base": base, "changeBp": chg,
    }


def daily_row(tbl: dict, ticker: str, unit: str, label: str, digits: int = 4) -> dict:
    """일별 계열 한 줄 — 수준·전일·1개월·1년 자리·추이. 날짜는 **그 계열의 것**으로 적는다
    (한 asof 로 묶으면 안 선 계열이 최신으로 보인다)."""
    s = {d: v for d, v in (tbl.get(ticker) or {}).items() if v is not None}
    ds = sorted(s)
    if not ds:
        return {"id": ticker, "label": label, "unit": unit, "asof": None, "now": None,
                "d1": None, "d1m": None, "range": None, "series": []}
    asof = ds[-1]
    prev = ds[-2] if len(ds) >= 2 else None
    m1 = ds[-22] if len(ds) >= 22 else None
    hist = [{"t": d, "v": s[d]} for d in ds[-WINDOW:]]
    now = s[asof]
    sp = spans(s, digits)
    return {
        "id": ticker, "label": label, "unit": unit, "asof": asof,
        "now": num(now, digits),
        #   금리·%는 bp 로, 지수는 수준의 차로. 단위마다 다른 함수를 쓴다.
        "d1": bp(now, s[prev]) if prev else None,
        "d1m": bp(now, s[m1]) if m1 else None,
        "range": range_pos([x["v"] for x in hist], now),
        "series": hist,
        #   ★ **더하는 넷**(GLOBAL 2단계) — 기존 열은 글자까지 그대로 둔다.
        #     `range1y` 는 `range` 와 같은 수다(같은 `range_pos`·같은 창) — 이름이 둘인
        #     까닭은 새 화면이 모든 계열에서 **한 이름**으로 읽어야 하는데 커브 칸 쪽이
        #     옛날부터 `pct` 였기 때문이다. 옛 이름을 고치면 다른 레인이 깨진다.
        "d1w": sp["d1w"], "ytd": sp["ytd"], "range1y": sp["range1y"],
        #   ⚠ 분위는 **곁열**이다. `range1y.pct` 로 읽지 마라(한 자리 규칙).
        "pct": sp["pct"],
    }


def step_row(tbl: dict, ticker: str, label: str, unit: str) -> dict:
    """월간 지표 한 줄 — **「값이 바뀐 날」** 로 읽는다.

    ★ 저장 체계가 둘이라 달력으로 「전월」을 세면 안 된다(머리 ★★). 연속 중복을 걷어
      **서로 다른 값의 계단**만 남기면 저장 간격이 월말이든 일별이든 같은 답이 나온다."""
    s = {d: v for d, v in (tbl.get(ticker) or {}).items() if v is not None}
    ds = sorted(s)
    if not ds:
        return {"id": ticker, "label": label, "unit": unit, "asof": None, "now": None,
                "prev": None, "prevDate": None, "chg": None, "steps": 0, "series": []}
    steps: list[tuple[str, float]] = []
    for d in ds:
        if not steps or steps[-1][1] != s[d]:
            steps.append((d, s[d]))
    last_d, last_v = steps[-1]
    prev_d, prev_v = steps[-2] if len(steps) >= 2 else (None, None)
    hist = [{"t": d, "v": v} for d, v in steps[-STEPS:]]
    return {
        "id": ticker, "label": label, "unit": unit,
        #   `asof` 는 **그 값이 처음 나온 날**이다. 「오늘 날짜」가 아니다.
        "asof": last_d, "latestSeen": ds[-1],
        "now": num(last_v, 4), "prev": num(prev_v, 4), "prevDate": prev_d,
        "chg": diff(last_v, prev_v, 4), "steps": len(steps),
        "range": range_pos([x["v"] for x in hist], last_v),
        "series": hist,
    }


#   한은 금통위 결정 이력 — `apps/web/lib/calendar.ts::SOURCE_PATHS.mpc` 와 **같은 파일**이다.
#   ⚠ 경로를 두 벌로 적는 것이 싫지만 저쪽은 TS 다. 바뀌면 둘을 같이 고친다.
MPC_CSV = ROOT / "02_apps" / "rawdata" / "data" / "mpc.csv"


def mpc_latest() -> dict | None:
    """가장 최근 금통위 결정 한 줄 — `{date, before, after, moveBp, nttId}`. 못 읽으면 `None`.

    ★ 열 이름은 한글이다(`일자·결정·이전·이후·변동폭·제목·nttId`). BOM 이 붙어 있어
      `utf-8-sig` 로 읽는다 — `utf-8` 로 읽으면 첫 열 이름이 안 맞는다.
    """
    if not MPC_CSV.exists():
        return None
    import csv  # noqa: PLC0415
    try:
        with MPC_CSV.open(encoding="utf-8-sig", newline="") as f:
            rows = [r for r in csv.DictReader(f) if (r.get("일자") or "").strip()]
    except OSError:
        return None
    if not rows:
        return None
    r = max(rows, key=lambda x: x["일자"].strip())

    def f(key):
        v = (r.get(key) or "").strip()
        try:
            return float(v)
        except ValueError:
            return None

    after = f("이후")
    if after is None:
        return None
    return {"date": r["일자"].strip(), "before": f("이전"), "after": after,
            "moveBp": None if f("변동폭") is None else round(f("변동폭") * 100, 1),
            "decision": (r.get("결정") or "").strip(),
            "nttId": (r.get("nttId") or "").strip()}


def apply_mpc(row: dict, mpc: dict | None) -> dict:
    """계열 거울이 **결정보다 늦으면** 결정으로 갈아 쓴다(U5).

    ★ 갈아 쓰는 조건은 **날짜**다: `mpc.date > row.changedAt`. 값이 같으면 갈아 쓸 것이
      없고(이미 따라왔다), 계열이 더 최신이면 그쪽이 맞다(결정 사이의 재공시 등).
    ⚠ `asof` 도 결정일로 올린다 — 「이 수가 언제의 것인가」가 바뀌었으므로.
    ⚠ 원래 계열 값은 `mirror` 에 남긴다. 거울이 따라오면 둘이 같아지고, 안 따라오면
      그 사실이 보인다(조용히 덮지 않는다).
    """
    if not mpc or row.get("now") is None:
        return row
    changed = row.get("changedAt") or ""
    if not (mpc["date"] > changed):
        return row
    if row["now"] is not None and abs(float(row["now"]) - mpc["after"]) < 1e-9:
        return row
    row = dict(row)
    row["mirror"] = {"id": row["id"], "asof": row.get("asof"), "now": row.get("now"),
                     "changedAt": changed}
    row["now"] = num(mpc["after"], 4)
    row["prev"] = num(mpc["before"], 4) if mpc["before"] is not None else row.get("prev")
    row["changedAt"] = mpc["date"]
    row["lastMove"] = mpc["moveBp"]
    row["asof"] = mpc["date"]
    row["source"] = f"mpc.csv {mpc['date']} {mpc['decision']} (한은 공시 {mpc['nttId']})"
    #   ★★★ **계단 계열에도 그 날의 점을 더한다** — 안 하면 「Policy Path」의 한국 선이
    #     어제 수준에서 멈추고, 수(표)와 선(그림)이 **같은 화면에서 갈린다**.
    #     `step` 은 촘촘한 창이고 `series` 는 솎은 것이라 **둘 다** 더한다.
    for key in ("step", "series"):
        pts = list(row.get(key) or [])
        if pts and pts[-1].get("t") == mpc["date"]:
            pts[-1] = {"t": mpc["date"], "v": num(mpc["after"], 4)}
        else:
            pts.append({"t": mpc["date"], "v": num(mpc["after"], 4)})
        row[key] = pts
    row["note"] = ((row.get("note") or "") + " ").strip() + (
        f"기준금리는 **결정**이 정본이다 — {mpc['date']} 금통위 {mpc['decision']}"
        f"({mpc['after']:.2f}%)를 썼다. bbg `{row['mirror']['id']}` 는 "
        f"{row['mirror']['asof']} 로 아직 {row['mirror']['now']:.2f}% 다(거울이 하루 늦는다)."
    ).strip()
    return row


def policy_row(tbl: dict, ticker: str, label: str, note: str) -> dict:
    """정책금리 — 수준 + **마지막 변경**. 계단 계열이라 변경일이 세진다."""
    s = {d: v for d, v in (tbl.get(ticker) or {}).items() if v is not None}
    ds = sorted(s)
    if not ds:
        return {"id": ticker, "label": label, "unit": "%", "note": note, "asof": None,
                "now": None, "changedAt": None, "prev": None, "lastMove": None, "series": []}
    asof = ds[-1]
    now = s[asof]
    changed_at, prev_v = None, None
    for i in range(len(ds) - 1, -1, -1):
        if s[ds[i]] != now:
            changed_at, prev_v = ds[i + 1], s[ds[i]]
            break
    #   ★ **연초 대비**(GLOBAL 2단계) — 지난해 마지막 관측 대비 bp. 정책금리는 계단이라
    #     「올해 몇 bp 올렸나」가 그대로 읽히는 유일한 창이다.
    yend = f"{int(asof[:4]) - 1:04d}-12-31"
    prior = [d for d in ds if d <= yend]
    ytd_base = s[prior[-1]] if prior else None
    return {
        "id": ticker, "label": label, "unit": "%", "note": note, "asof": asof,
        "now": num(now, 4), "changedAt": changed_at, "prev": num(prev_v, 4),
        "lastMove": bp(now, prev_v) if prev_v is not None else None,
        "ytdBp": bp(now, ytd_base),
        "ytdFrom": prior[-1] if prior else None,
        #   2019 이후를 5일마다 — 계단이라 솎아도 모양이 안 바뀐다.
        "series": [{"t": d, "v": s[d]} for d in ds if d >= "2019-01-01"][::5],
        #   ★ 계단선이 쓰는 **촘촘한 창** — 솎지 않은 3년. 솎은 `series` 는 모양이 같지만
        #     마지막 변경일이 5일 격자에 걸려 **며칠 밀릴 수 있다**(계단의 턱이 중요하다).
        "step": [{"t": d, "v": s[d]} for d in ds[-HIST:]],
    }


# ══ 글로벌 ═══════════════════════════════════════════════════════════════════

def curve_block(tbl: dict, days: list[str]) -> dict:
    """다섯 나라 커브 — **같은 축·같은 단위(%)**. 변화분(bp)은 따로 넘긴다.

    ⚠ 나라마다 최신일이 다를 수 있으므로 **나라별 마지막 날**을 쓰고 그 날짜를 같이 적는다.

    ★ 칸마다 `src` 에 **원천 id** 를 적는다. 한 줄에 둘이 섞일 수 있고(일본 1Y 는 재무성,
      2Y 는 블룸버그) 그걸 숨기면 3Y→5Y 의 6~10bp 계단이 「시장」으로 읽힌다.
    """
    levels, deltas, matrix = [], [], []
    for cid, label, axis in CURVES:
        cols = {ten: (key if org == BBG else xc_key(org, key)) for ten, key, org in axis}
        orgs = {ten: org for ten, _, org in axis}
        own = sorted({d for t in cols.values() for d in (tbl.get(t) or {})
                      if (tbl.get(t) or {}).get(d) is not None})
        if not own:
            continue
        last = own[-1]

        #   ★★★ **칸마다 그 계열의 마지막 관측**(줄 asof 이하)을 쓴다.
        #   까닭: 외부 원천이 블룸버그 보다 하루 뒤처진다(실측 2026-11-04 — 블룸버그
        #   11-03 · 재무성·영란은행·ECB 셋 다 11-02). 줄의 마지막 날로 칸을 집으면
        #   **적재된 외부 칸이 전부 빈다**(일본이 8/11 → 5/11 로 나왔던 자리).
        #   ⚠ 미래값을 안 쓴다(`<= last`) · 빈 날을 안 메운다(전진채움 아님).
        #     「그 계열이 마지막으로 찍은 값」을 그 날짜와 함께 적는 것이다.
        def ladder(col):
            s = {d: v for d, v in (tbl.get(col) or {}).items()
                 if v is not None and d <= last}
            return s, sorted(s)

        def take(col):
            """(값, 그 날짜, 전일값, 전일날짜, 1개월전값, 창, 1개월전날짜) — 전부
            **그 계열의 날짜**로."""
            s, ds = ladder(col)
            if not ds:
                return None, None, None, None, None, [], None
            return (s[ds[-1]], ds[-1],
                    s[ds[-2]] if len(ds) >= 2 else None,
                    ds[-2] if len(ds) >= 2 else None,
                    s[ds[-22]] if len(ds) >= 22 else None,
                    [s[d] for d in ds[-WINDOW:]],
                    ds[-22] if len(ds) >= 22 else None)

        got = {ten: take(cols[ten]) for ten in cols}
        #   ★ 1주·연초 창은 **`spans` 한 자**로 센다(GLOBAL 2단계). 같은 사다리(`ladder`)를
        #     쓰므로 줄 asof 보다 미래인 관측은 여기서도 안 본다.
        sp = {ten: spans(ladder(cols[ten])[0], 4) for ten in cols}

        def lag_days(day):
            if not day or day == last:
                return 0
            return (dt.date.fromisoformat(last) - dt.date.fromisoformat(day)).days

        used = sorted({orgs[t] for t in cols})
        levels.append({"id": cid, "label": label, "asof": last, "unit": "%",
                       "points": [num(got[t][0], 4) if t in cols else None
                                  for t in CURVE_AXIS],
                       #   점마다 며칠 뒤처진 값인지. 0 이면 줄 asof 그 날이다.
                       "pointLag": [lag_days(got[t][1]) if t in cols else None
                                    for t in CURVE_AXIS],
                       #   한 줄에 둘이 섞였으면 둘 다 적는다. `source` 는 예전 모양
                       #   그대로 두되(화면 호환) 섞인 줄에서는 원천을 이어 적는다.
                       "source": " + ".join(ORIGINS[o]["file"] for o in used),
                       "origins": used,
                       "mixed": len(used) > 1,
                       #   섞인 줄에서 **접합부가 얼마나 꺾이나**. 외부원천이 블룸버그보다
                       #   몇 bp 낮/높은지의 실측 중앙값이다. 0 이 아니라는 것을 적어 둔다.
                       "wedge": {o: ORIGIN_WEDGE[o] for o in used if o in ORIGIN_WEDGE}})
        if len(own) >= 2:
            deltas.append({"id": cid, "label": f"{label} Δ전일", "asof": last, "unit": "bp",
                           "points": [bp(got[t][0], got[t][2]) if t in cols else None
                                      for t in CURVE_AXIS]})
        cells = []
        for ten in CURVE_AXIS:
            if ten not in cols:
                cells.append({"tenor": ten, "level": None, "d1": None, "d1m": None,
                              "pct": None, "src": None, "asof": None, "lagDays": None,
                              "d1From": None, "d1Aligned": None,
                              "d1w": None, "ytd": None,
                              "prior": None, "m1": None, "m1From": None})
                continue
            lv, day, pv, pday, mv, hist, mday = got[ten]
            r = range_pos(hist, lv)
            #   ★★★ 섞인 줄에서 `d1` 은 **칸마다 다른 날짜 쌍**을 비교한다. 실측
            #   2026-11-04 영국: 영란은행 칸은 11-01→11-02, 블룸버그 칸은 11-02→11-03
            #   ⇒ 「1Y·3Y 내리고 5Y·10Y 올랐다」로 보이는데 그건 **평탄화가 아니라 날짜가
            #   다른 것**이다. 숨길 수도 0 으로 메울 수도 없으니 **날짜를 같이 적는다.**
            #   `d1Aligned` 는 **줄의 전일 창**(prev→last)에서 본 변화다. 그 창 안에 새
            #   관측이 없으면 `0.0` 이 아니라 `None` 이다 — 안 움직인 것과 안 찍힌 것은
            #   다른 사실이고, 비워 두는 것이 지어내는 것보다 낫다(캐논).
            row_prev = own[-2] if len(own) >= 2 else None
            aligned = None
            if row_prev is not None and day == last and pday is not None:
                aligned = bp(lv, pv)
            cells.append({"tenor": ten, "level": num(lv, 4),
                          "d1": bp(lv, pv), "d1m": bp(lv, mv),
                          "pct": r["pct"] if r else None,
                          #   ★ **같은 1년 창의 min·max·avg** [OWNER 2026-11-23]. `pct` 를
                          #     내려고 이미 `range_pos` 가 셋 다 셌는데 `pct` 만 싣고
                          #     버리고 있었다 — 홈의 `Global Yields` 가 10Y 범위 띠를
                          #     그리려면 **수준**이 필요하다(분위로는 양 끝 글자를 못 쓴다).
                          #   ⚠ **더하기만** 한다 — 기존 열 이름을 하나도 안 바꿨다.
                          #     폭이 0 인 줄은 `pct` 가 `None` 이어도 min·max·avg 는 선다.
                          #   ★ 1년 범위의 **수준 셋**. 분위는 바로 위 곁열 `pct` 다
                          #     (위 `r1y` 의 한 자리 규칙 · 홈의 `Global Yields` 가
                          #      범위 띠의 양 끝 글자를 이 셋에서 쓴다).
                          "range1y": ({"min": r["min"], "max": r["max"],
                                       "avg": r["avg"]} if r else None),
                          #   ★ 칸의 원천. 화면이 유추하지 않게 **글자로** 보낸다.
                          "src": orgs[ten],
                          #   ★ 칸의 기준일과 뒤처짐. 하루 섞인 것을 숨기지 않는다.
                          "asof": day, "lagDays": lag_days(day),
                          #   ★ `d1` 이 **어느 날에서 어느 날로**인가. `asof` 가 `d1To` 다.
                          "d1From": pday, "d1Aligned": aligned,
                          #   ★ **더하는 둘**(GLOBAL 2단계). ⚠ `range1y` 는 여기서 **안
                          #     싣는다** — 바로 위에서 홈 쪽 셈으로 이미 실었다. 전에는
                          #     이 줄이 같은 열쇠를 **두 번째로** 넣어 위를 덮었다
                          #     (실측으로 두 셈이 같은 수라 들키지 않던 자리다).
                          "d1w": sp[ten]["d1w"], "ytd": sp[ten]["ytd"],
                          #   ★★★ **전일·1개월 전의 «수준»도 싣는다**(GLOBAL 2단계).
                          #     「Yield Curve」 판이 Today·Prior·1M ago 석 줄을 그리는데,
                          #     화면이 `level − d1/100` 으로 되짚으면 그건 **화면이 셈하는
                          #     것**이고 반올림이 두 자리에서 갈린다(`d1` 은 소수 1자리
                          #     bp 라 되짚으면 0.005% 까지 틀어진다). 원래 값을 보낸다.
                          "prior": num(pv, 4), "m1": num(mv, 4), "m1From": mday})
        matrix.append({"id": cid, "label": label, "asof": last, "cells": cells,
                       "origins": used,
                       #   줄 안에서 가장 뒤처진 칸. 화면이 「11-03 커브인데 1Y 는 11-02」를
                       #   적을 수 있게.
                       "maxLagDays": max((c["lagDays"] or 0) for c in cells)})
    _ = days
    return {"axis": CURVE_AXIS, "levels": levels, "deltas": deltas, "matrix": matrix,
            #   원천 원장 — id→라벨·파일·그게 무엇인지. 화면이 배지와 각주에 쓴다.
            "origins": ORIGINS,
            #   ★ 줄마다 원천이 하나다. `mixed` 가 어디서든 true 면 그 줄에 접합부가
            #     생겼다는 뜻이고, 그건 고칠 결함이다 — 안내문이 그걸 말한다.
            "mixedNote": "줄마다 원천이 **하나**예요. 섞으면 접합부에 원천 때문에 생긴 "
                         "계단이 끼는데, 실측으로 영국 2Y→3Y 기울기가 +8.2bp 에서 "
                         "−9.9bp 로 **부호까지 뒤집혔어요** — 그래서 한 줄 한 원천이에요. "
                         "어느 줄이든 `mixed` 가 참이면 그건 고칠 결함이에요.",
            "crossNote": "⚠ **나라끼리는 같은 물건이 아니에요.** 미국·한국은 벤치마크 "
                         "국채 수익률, 영국·유로존은 제로쿠폰 현물(적합), 일본은 발행국 "
                         "복리이자율이에요. 줄 안의 모양은 믿어도 되고, 나라 간 수준 차를 "
                         "bp 로 읽을 때는 `origins` 를 같이 보세요."}


#   ══ 스프레드 다섯 — GLOBAL 2단계 (2026-11-23) ══════════════════════════════
#   ★★★ **두 다리가 «같이 가진» 마지막 날에서만 센다.** 이 리포의 규율
#     (「기준일이 다른 패널끼리 빼지 않는다」)을 **덤프가 지킨다** — 화면에 두 수를
#     주고 빼라고 하면 어느 날 날짜가 갈린 채로 빠진다.
#     실측 2026-11-23: 미국·한국은 11-20 · 일본은 **11-19**(재무성이 하루 늦다) ⇒
#     `JP 10Y-KR 10Y` 의 as-of 는 **11-19** 이고 나머지 넷은 11-20 이다. 그 사실을
#     줄마다 `asof` 로 적고, 창(1D·1W·1M·YTD)도 **그 교집합 계열**에서 센다.
#   ★ 미국 10Y-2Y 는 **두 bbg 다리에서** 센다 [OWNER] — `macro_core.global.spreads` 의
#     FRED `T10Y2Y`(29.0bp)와 다를 수 있다(두 다리로는 29.7bp). 둘은 다른 원천이고,
#     이 표의 다른 줄이 bbg 커브라 **한 표 안에서 원천을 섞지 않는** 쪽을 골랐다.
#   ★ 단위는 **bp** 다 — 수준도 bp 다. 그래서 변화는 `bp1`(이미 bp 인 계열)로 센다.
#   ★ vs-Korea 세 줄의 이름은 **짧은 꼴**이다 [OWNER 2026-11-24] — 「나라-나라 테너」.
#     까닭은 폭이다: 「JP 10Y-KR 10Y」는 잉크 108px 이고 `DenseTable` 의 이름 열 천장
#     (`DENSE_LABEL_CAP` 136 = 잉크 92 + 계열색 자리 24 + 여백 20)을 넘어 **두 줄로
#     접혔다**. 「JP-KR 10Y」는 잉크 **76px** 이라 안 접힌다 — 공유 파일의 그 수를
#     안 건드리고 이름 쪽에서 푼 것이다.
#   ⚠ 커브 안 스프레드 둘(`US 10Y-2Y`·`KR 10Y-3Y`)은 **그대로**다. 한 나라 안의 두 테너라
#     「US-US 10Y-2Y」가 될 수 없고, 잉크가 짧아 애초에 안 접힌다.
SPREADS = [
    ("us-10y-2y", "US 10Y-2Y", ("us", "10Y"), ("us", "2Y")),
    ("kr-10y-3y", "KR 10Y-3Y", ("kr", "10Y"), ("kr", "3Y")),
    ("us-kr-2y", "US-KR 2Y", ("us", "2Y"), ("kr", "2Y")),
    ("us-kr-10y", "US-KR 10Y", ("us", "10Y"), ("kr", "10Y")),
    ("jp-kr-10y", "JP-KR 10Y", ("jp", "10Y"), ("kr", "10Y")),
]


def curve_cols() -> dict:
    """`(나라, 테너) → (tbl 열쇠, 원천 id)` — `CURVES` 가 정본이다. 두 번째 목록을 안 적는다."""
    out: dict = {}
    for cid, _label, axis in CURVES:
        for ten, key, org in axis:
            out[(cid, ten)] = (key if org == BBG else xc_key(org, key), org)
    return out


def spread_block(tbl: dict) -> tuple[dict, list[dict]]:
    """스프레드 다섯 — 교집합 날짜에서 센 **제 계열**이다(수준도 변화도 거기서 나온다)."""
    cmap = curve_cols()
    rows, absent = [], []
    for sid, label, a, b in SPREADS:
        ca, cb = cmap.get(a), cmap.get(b)
        if ca is None or cb is None:
            absent.append({"id": f"spread:{sid}", "label": label,
                           "reason": f"`CURVES` 축에 {a if ca is None else b} 칸이 없어요. "
                                     "다리가 없으면 스프레드를 지어내지 않아요."})
            continue
        sa = {d: v for d, v in (tbl.get(ca[0]) or {}).items() if v is not None}
        sb = {d: v for d, v in (tbl.get(cb[0]) or {}).items() if v is not None}
        common = sorted(set(sa) & set(sb))
        if not common:
            absent.append({"id": f"spread:{sid}", "label": label,
                           "reason": f"{ca[0]} 와 {cb[0]} 가 **같이 가진 날이 0일**이에요. "
                                     "다른 날짜끼리 빼면 그건 스프레드가 아니에요."})
            continue
        ser = {d: (sa[d] - sb[d]) * 100.0 for d in common}   # bp
        sp = spans(ser, 1, chg_fn=bp1)
        #   ⚠ `hist` 는 `chart_block` 이 쓰고 **`build()` 가 뺀다** — 같은 756점을 두 곳에
        #     실으면 덤프가 75KB 늘고 두 벌이 갈릴 자리가 생긴다. 표는 수준·창만 쓴다.

        #   ★★★ **다리의 변화는 «스프레드의 닻»에서 잰다 — 제 계열의 닻이 아니다.**
        #     [OWNER 2026-11-24] 「spread and both legs must use the same anchor date for
        #     every horizon, so that spread change = legA change - legB change」.
        #     까닭: 다리마다 쉬는 날이 다르다(일본은 11-20 이 없다). 다리를 제 계열에서
        #     재면 `US 10Y` 의 1주가 11-13→11-20 이고 `JP 10Y` 의 1주가 11-12→11-19 라
        #     **둘을 빼도 스프레드의 1주가 안 나온다** — 화면에서 세 수를 나란히 본
        #     사람이 「하나가 틀렸다」고 읽는다. 교집합 날짜로 재면 항등식이 **정의상**
        #     성립하고, 어긋나면 그건 반올림(≤0.2bp)뿐이다.
        #   ⚠ 그래서 이 수는 「US 10Y 줄의 1W」와 **다를 수 있다**(JP-KR 처럼 교집합이
        #     하루 뒤인 줄에서). 다른 것이 맞고, 줄마다 닻 날짜를 적어서 그 사실을 보인다.
        legA_chg, legB_chg = {}, {}
        for k, src in (("d1", sp["from"]["d1"]), ("d1w", sp["from"]["d1w"]),
                       ("d1m", sp["from"]["d1m"]), ("ytd", sp["from"]["ytd"])):
            at = sp["asof"]
            legA_chg[k] = bp(sa.get(at), sa.get(src)) if src else None
            legB_chg[k] = bp(sb.get(at), sb.get(src)) if src else None

        rows.append({
            "id": sid, "label": label, "unit": "bp",
            #   다리의 **제 마지막 날**도 적는다 — 교집합이 어느 쪽 때문에 뒤처졌나를
            #   화면이 말할 수 있게(일본이 하루 늦는 그 자리).
            "legA": {"id": ca[0], "src": ca[1], "asof": sorted(sa)[-1],
                     "level": num(sa.get(sp["asof"]), 4), **legA_chg},
            "legB": {"id": cb[0], "src": cb[1], "asof": sorted(sb)[-1],
                     "level": num(sb.get(sp["asof"]), 4), **legB_chg},
            "sharedDays": len(common),
            #   항등식의 잔차 — **덤프가 스스로 센다.** 0 이 아니면 닻이 갈린 것이다.
            "identityBp": {k: (None if sp[k] is None or legA_chg[k] is None
                               or legB_chg[k] is None
                               else round(sp[k] - (legA_chg[k] - legB_chg[k]), 4))
                           for k in ("d1", "d1w", "d1m", "ytd")},
            **sp,
        })
    return {"rows": rows,
            "note": "두 다리가 **같이 가진 마지막 날**에서 센 스프레드예요. 줄마다 그 날짜를 "
                    "적어요 — 나라마다 최신일이 달라서(실측: 일본이 하루 늦어요) 한 날짜로 "
                    "묶으면 나머지가 거짓이 돼요. 창(1D·1W·1M·연초)도 그 교집합 계열에서 "
                    "세고, **두 다리의 변화도 같은 닻**에서 재요 ⇒ 스프레드 변화 = "
                    "legA − legB 가 반올림 안에서 성립해요(`identityBp` 가 그 잔차예요)."}, absent


#   ══ 그림이 그리는 계열 — GLOBAL 2단계 ══════════════════════════════════════
#   ★ **「Rates」 표의 열여덟 줄만** 이력을 싣는다(커브 칸 55개 전부가 아니다). 55×756 을
#     싣으면 덤프가 1.4MB 늘고 **그릴 수 없는 계열의 이력**이 대부분이다.
#   ★ 한 **날짜 축**에 맞춰 보낸다 — `ChartSeries` 가 `dates` 하나와 같은 길이의 `values`
#     를 받으므로 화면이 날짜를 맞추는 셈을 안 한다. 그 날 관측이 없으면 `null` 이고
#     그림은 선을 끊는다(0 으로 메우지 않는다).
#   ⚠ 단위가 둘이다(%·bp) ⇒ 줄마다 `unit`·`axis` 를 **덤프가 적는다**. 한 축에 뭉개면
#     29bp 스프레드와 4.94% 금리가 같은 높이에 선다(캐논이 금지한 그 모양).
CHART_ROWS = [
    #   (자, 이름, 묶음, 나라, 테너)  — 나라·테너가 `None` 이면 스프레드 자다.
    ("us-2y", "US 2Y", "United States", ("us", "2Y")),
    #   ★ `US 3Y`·`KR 5Y` 는 **넓은 창에서만 세우는 두 줄**이다 [OWNER 2026-11-24] —
    #     자료는 `CURVES` 축에 이미 있었고 덤프만 안 실었다. 좁은 창에서는 화면이 거른다.
    ("us-3y", "US 3Y", "United States", ("us", "3Y")),
    ("us-5y", "US 5Y", "United States", ("us", "5Y")),
    ("us-10y", "US 10Y", "United States", ("us", "10Y")),
    ("us-30y", "US 30Y", "United States", ("us", "30Y")),
    ("ez-2y", "EZ 2Y", "Eurozone", ("de", "2Y")),
    ("ez-10y", "EZ 10Y", "Eurozone", ("de", "10Y")),
    ("jp-2y", "JP 2Y", "Japan", ("jp", "2Y")),
    ("jp-10y", "JP 10Y", "Japan", ("jp", "10Y")),
    ("uk-2y", "UK 2Y", "United Kingdom", ("gb", "2Y")),
    ("uk-10y", "UK 10Y", "United Kingdom", ("gb", "10Y")),
    ("kr-2y", "KR 2Y", "Korea", ("kr", "2Y")),
    ("kr-3y", "KR 3Y", "Korea", ("kr", "3Y")),
    ("kr-5y", "KR 5Y", "Korea", ("kr", "5Y")),
    ("kr-10y", "KR 10Y", "Korea", ("kr", "10Y")),
]


def chart_block(tbl: dict, spreads: dict) -> tuple[dict, list[dict]]:
    """「Rates」 표 열여덟 줄의 **수준·창·이력** — 한 날짜 축에 맞춰 보낸다."""
    cmap = curve_cols()
    built, absent = [], []
    for sid, label, group, (cid, ten) in CHART_ROWS:
        col = cmap.get((cid, ten))
        if col is None:
            absent.append({"id": f"chart:{sid}", "label": label,
                           "reason": f"`CURVES` 에 {cid} {ten} 칸이 없어요."})
            continue
        s = {d: v for d, v in (tbl.get(col[0]) or {}).items() if v is not None}
        sp = spans(s, 4)
        built.append({"id": sid, "label": label, "group": group, "unit": "%",
                      "axis": "right", "src": col[1], "ticker": col[0],
                      "tenor": ten, "country": cid, **sp})
    spread_by_id = {r["id"]: r for r in spreads["rows"]}
    for sid, label in (("us-10y-2y", "US 10Y-2Y"), ("kr-10y-3y", "KR 10Y-3Y")):
        r = spread_by_id.get(sid)
        if r:
            built.append({**r, "group": "Korea" if sid.startswith("kr") else "United States",
                          "axis": "left"})
    for sid, label in (("us-kr-2y", "US 2Y-KR 2Y"), ("us-kr-10y", "US 10Y-KR 10Y"),
                       ("jp-kr-10y", "JP 10Y-KR 10Y")):
        r = spread_by_id.get(sid)
        if r:
            built.append({**r, "group": "vs Korea", "axis": "left"})

    #   ★ 날짜 축 — 실은 계열들의 **합집합**이다. 교집합으로 하면 일본이 하루 늦는 날
    #     전체 축이 하루 줄고, 미국 줄의 마지막 점이 사라진다.
    axis = sorted({t for r in built for t in r["hist"]["t"]})[-HIST:]
    pos = {t: i for i, t in enumerate(axis)}
    rows = []
    for r in built:
        vals: list = [None] * len(axis)
        for t, v in zip(r["hist"]["t"], r["hist"]["v"]):
            if t in pos:
                vals[pos[t]] = v
        row = {k: v for k, v in r.items() if k != "hist"}
        row["values"] = vals
        rows.append(row)
    #   창마다 **축의 자르는 자리**. 화면이 세지 않고 이 수로 자른다.
    cuts = {k: max(0, len(axis) - n) for k, n in CHART_RANGES}
    return {"dates": axis, "rows": rows, "cuts": cuts,
            "ranges": [{"id": k, "obs": n} for k, n in CHART_RANGES],
            "note": "줄마다 제 기준일이 있어요(나라마다 최신일이 달라요). 날짜 축은 "
                    "계열들의 **합집합**이고 그 날 관측이 없는 줄은 비어 있어요 — 0 으로 "
                    "메우지 않아요. 단위가 둘이라(%·bp) 축도 둘이에요."}, absent


def policy_path_block(rows: list[dict], fed: dict) -> tuple[dict, list[dict]]:
    """정책 경로 — **실현 계단 다섯** + 연준만 **FF 선물 암묵 경로**(점선). 한 날짜 축.

    ★★★ **암묵 경로는 연준 하나뿐이다** [OWNER]. 다른 넷에는 월평균 정책금리 선물이
      없다 — 유로존·일본·영국은 OIS(`SWAPS`)가 있지만 그건 **기간 평균 금리**이고
      「회의 뒤 금리」로 풀려면 회의 날짜가 필요한데 그 달력이 어느 창고에도 없다
      (`calendar.json` 의 미래 행은 연준·BLS 뿐이다). 한국은 선물 자체가 없다.
      ⇒ 넷은 **점선을 안 그린다.** 그리면 OIS 평균을 정책금리 경로로 **읽히게** 만든다.

    ★ 축은 **실현 날짜 + 계약월의 마지막 평일**이다. 계약은 그 달 평균에 결제되므로
      달의 한 점으로 찍고, 그 점이 어느 날인지는 `_last_weekday` 한 자가 정한다.
    ★ 점선은 **오늘(EFFR)에서 시작한다** — 안 그러면 실선과 점선 사이가 끊겨 「경로」로
      안 읽힌다. 그 첫 점은 지어낸 값이 아니라 그날 실측 EFFR 이다.
    """
    absent: list[dict] = []
    hist_dates = sorted({p["t"] for r in rows for p in r.get("step", [])})
    asof = fed.get("asof")
    strip = [x for x in (fed.get("strip") or []) if x.get("implied") is not None]
    future_months = [x for x in strip if asof is None or _last_weekday(x["month"]) > asof]
    future_dates = [_last_weekday(x["month"]) for x in future_months]
    axis = hist_dates + [d for d in future_dates if d not in set(hist_dates)]
    pos = {t: i for i, t in enumerate(axis)}

    banks = []
    for r in rows:
        vals: list = [None] * len(axis)
        for p in r.get("step", []):
            if p["t"] in pos:
                vals[pos[p["t"]]] = p["v"]
        banks.append({"id": r["id"], "label": r["label"], "cc": r.get("cc"),
                      "asof": r["asof"], "unit": "%", "kind": "step", "values": vals})

    implied = None
    if asof is not None and fed.get("effr") is not None and future_months:
        vals = [None] * len(axis)
        if asof in pos:
            vals[pos[asof]] = fed["effr"]
        for x, d in zip(future_months, future_dates):
            if d in pos:
                vals[pos[d]] = x["implied"]
        implied = {"id": "fed-implied", "label": "Fed implied (FF futures)",
                   "unit": "%", "kind": "line", "dashed": True, "asof": asof,
                   "values": vals,
                   "months": [{"month": x["month"], "at": d, "implied": x["implied"],
                               "vsEffrBp": x["vsEffrBp"], "d1": x["d1"]}
                              for x, d in zip(future_months, future_dates)]}
    else:
        absent.append({"id": "policy-path-implied", "label": "연준 암묵 경로",
                       "reason": "FF 선물이나 EFFR 이 그날 비어 있어요. 경로를 지어내지 "
                                 "않아요."})
    #   ⚠ `policy_row` 의 `id` 는 **티커**(`FDTR Index`)다 — 묶음 열쇠(`us`)가 아니다.
    #     첫 판에서 `r["id"] == "us"` 로 걸러서 **연준도 「암묵 경로 없음」으로 적혔다**
    #     (실측: absent 에 `policy-path-implied:FDTR Index` 가 섰다). 나라는 `cc` 다.
    for r in rows:
        if r.get("cc") == "US":
            continue
        absent.append({
            "id": f"policy-path-implied:{r['id']}",
            "label": f"{r['label']} 암묵 경로",
            "reason": "월평균 정책금리 선물이 없어요. OIS 는 기간 평균이라 「회의 뒤 "
                      "금리」로 풀려면 회의 날짜가 필요한데 그 달력이 창고에 없어요"
                      "(미래 행은 연준·BLS 뿐). 한국은 선물 자체가 없어요.",
        })
    return {"dates": axis, "banks": banks, "implied": implied,
            "firstFuture": future_dates[0] if future_dates else None,
            "note": "실선은 **실현** 정책금리 계단이에요. 점선은 **연준 하나**이고 FF "
                    "선물의 계약월 암묵금리예요 — 계약은 그 달 평균에 결제되므로 달의 "
                    "마지막 평일에 한 점으로 찍어요. 다른 네 은행은 점선이 없어요."}, absent


def swap_block(tbl: dict) -> dict:
    """정책기대 — 단기 스왑 기간구조. 넷은 OIS, **한국만 CD 스왑**이다."""
    areas, lines = [], []
    for aid, label, note, axis in SWAPS:
        cols = dict(axis)
        own = sorted({d for t in cols.values() for d in (tbl.get(t) or {})
                      if (tbl.get(t) or {}).get(d) is not None})
        if not own:
            continue
        last = own[-1]
        prev = own[-2] if len(own) >= 2 else None
        m1 = own[-22] if len(own) >= 22 else None
        cells = []
        for ten in SWAP_TENORS:
            col = cols.get(ten)
            if not col:
                cells.append({"tenor": ten, "level": None, "d1": None, "d1m": None})
                continue
            s = tbl.get(col) or {}
            cells.append({"tenor": ten, "level": num(s.get(last), 4),
                          "d1": bp(s.get(last), s.get(prev)) if prev else None,
                          "d1m": bp(s.get(last), s.get(m1)) if m1 else None})
        areas.append({"id": aid, "label": label, "note": note, "asof": last, "cells": cells})
        lines.append({"id": aid, "label": label, "asof": last, "unit": "%",
                      "points": [c["level"] for c in cells], "source": TABLE})
    return {"tenors": SWAP_TENORS, "areas": areas, "lines": lines}


def indicator_block(tbl: dict) -> dict:
    """경제지표 — **행=지표 · 열=지역** 공통 표 + 지역 전용 표."""
    rows = []
    for iid, label, unit, by_area in IND_COMMON:
        cells = []
        for rid, rlabel in IND_REGIONS:
            t = by_area.get(rid)
            if not t:
                cells.append({"region": rid, "label": rlabel, "ticker": None, "now": None,
                              "prev": None, "prevDate": None, "chg": None, "asof": None})
                continue
            r = step_row(tbl, t, label, unit)
            cells.append({"region": rid, "label": rlabel, "ticker": t, "now": r["now"],
                          "prev": r["prev"], "prevDate": r["prevDate"], "chg": r["chg"],
                          "asof": r["asof"]})
        rows.append({"id": iid, "label": label, "unit": unit, "cells": cells})
    others = []
    for rid, rlabel, specs in IND_OTHER:
        others.append({"region": rid, "label": rlabel,
                       "rows": [step_row(tbl, t, lb, u) for t, lb, u in specs]})
    return {"regions": [{"id": r, "label": l} for r, l in IND_REGIONS],
            "common": rows, "others": others,
            "note": "기준일은 그 값이 원천에 처음 나온 날이에요. 2026-08-14 전 구간은 월말"
                    "(관측 기간 끝)에 한 행씩 들어 있어서 공표 전 날짜에 값이 앉아 있을 수 "
                    "있어요 — 그래서 최신값과 직전 계단만 읽고 과거 구간으로 회귀를 돌리지 "
                    "않아요."}


# ══ FOMC 일정 ════════════════════════════════════════════════════════════════

def fomc_dates() -> tuple[list[str], dict]:
    """FOMC **결정일**. `month` + `days` 를 펼친다 — `date` 열은 그 달 1일이라 못 쓴다.

    ★ 실측으로 확정: 2026-09 행이 `days=16` 이고 설명이 「Two-day meeting, September 15 - 16」
      이며 FDTR 이 **2026-09-16** 에 바뀐다 ⇒ `days` 는 **이틀 회의의 마지막 날 = 결정일**이다.
    ⚠ 제목에 앞 공백·소문자 판이 섞여 있다(실측 6종) ⇒ strip + lower."""
    import pandas as pd

    d = pd.read_parquet(FED_CAL)
    d["_t"] = d["title"].astype(str).str.strip().str.lower()
    g = d[d["_t"] == "fomc meeting"]
    out: set[str] = set()
    for m, days in zip(g["month"].astype(str), g["days"].astype(str)):
        if len(m) != 7:
            continue
        for tok in days.split(","):
            tok = tok.strip()
            if tok.isdigit():
                out.add(f"{m}-{int(tok):02d}")
    dates = sorted(out)
    #   ★ 신선도를 「파일을 언제 받았나」로 재지 않는다. 이 원천이 하는 일은 **앞으로의**
    #     회의 날짜를 주는 것이므로, 남은 회의 수가 곧 신선도다. 남은 게 없으면 stale 이다.
    today = dt.date.today().isoformat()
    left = [x for x in dates if x > today]
    meta = {"id": "fed_calendar", "file": FED_CAL_LABEL, "rows": int(len(d)),
            "min": dates[0] if dates else "", "max": dates[-1] if dates else "",
            "cadence": "monthly", "ageDays": None,
            "level": "current" if len(left) >= 2 else "behind" if left else "stale",
            "note": f"FOMC 결정일 {len(dates)}회 · 앞으로 남은 회의 {len(left)}회 — "
                    "month + days 를 펼쳐서 냈어요. date 열은 그 달 1일이라 쓰지 않아요."}
    return dates, meta


# ══ FF 선물 → 정책 확률 ══════════════════════════════════════════════════════

def _mnum(m: str) -> int:
    return int(m[:4]) * 12 + int(m[5:7])


def _madd(m: str, k: int) -> str:
    n = _mnum(m) - 1 + k
    return f"{n // 12}-{n % 12 + 1:02d}"


def _last_weekday(m: str) -> str:
    y, mm = int(m[:4]), int(m[5:7])
    d = calendar.monthrange(y, mm)[1]
    while dt.date(y, mm, d).weekday() >= 5:
        d -= 1
    return f"{m}-{d:02d}"


def rung_label(r: int) -> str:
    if r == 0:
        return "동결"
    return f"{abs(r) * 25}bp " + ("인상" if r > 0 else "인하")


class FedWatch:
    """FF 선물 → 회의별 변경 확률. **CME 공식판이 아니다** — 우리 계산이다.

    ── 계약 명세 ────────────────────────────────────────────────────────────────
    30일 연방기금선물은 **그 달의 일별 EFFR 을 달력일로 평균한 값**에 결제된다. 그래서
    회의가 그 달 D일에 있고 그 달이 N일이면

        암묵평균(M) = (D · 회의전금리 + (N − D) · 회의후금리) / N
        ⇒ 회의후금리 = (N · 암묵평균(M) − D · 회의전금리) / (N − D)

    새 금리는 **결정 다음 날부터** 듣는다(실측: 결정 2026-09-16 · EFFR 변경 09-17 반영).

    ── 월말 꼬리 규칙 ───────────────────────────────────────────────────────────
    ★★★ **(N − D) 가 작으면 위 식이 터진다.** 2025-10-29 회의는 D=29·N=31 이라 분모가 2 —
        1bp 의 호가 잡음이 **15배**로 커진다. 실측: 그 식으로 −54.3bp(50bp 인하 83%)가
        나왔고 실제는 −25bp 였다. ⇒ 남은 날이 그 달의 25% 보다 적고 **다음 달에 회의가
        없으면 다음 달 계약을 그대로** 회의후금리로 쓴다(그 달은 전부 새 금리다).
        이 규칙 하나로 과거 38회 대사가 **36/38 → 38/38**, |오차| 평균 3.6 → **1.4bp**.

    ── 계단 배분 ────────────────────────────────────────────────────────────────
    기대 변화폭을 25bp 계단 **둘**에 나눈다: k = Δ/0.25 일 때 floor(k) 와 floor(k)+1 에
    (1−소수부)·(소수부). FedWatch 가 하는 배분이고, 「시장이 두 결과만 본다」는 가정이다.

    ── 한계 (화면에 글자로 선다) ────────────────────────────────────────────────
    · **CME 공식 수치와 다를 수 있다.** 그쪽은 우리가 못 보는 호가·결제 규약을 쓴다.
    · 결과를 **인접한 두 계단에만** 나눈다 ⇒ 꼬리(50bp 와 0bp 동시)에 확률이 안 붙는다.
    · EFFR 과 목표 중앙이 벌어지면(2020-03 실측 |차| 50bp 이상) 앵커가 흔들린다.
    · 한 달에 회의가 둘이면 계약 하나로 못 가른다(실측 표본에는 없다).
    """

    def __init__(self, tbl: dict, days: list[str], meetings: list[str]):
        self.tbl, self.days = tbl, days
        self.meet = meetings
        self.by_month: dict[str, list[str]] = {}
        for d in meetings:
            self.by_month.setdefault(d[:7], []).append(d)
        self.max_of_month: dict[str, str] = {}
        for d in days:
            self.max_of_month[d[:7]] = d
        self.has_later = {m: any(x[:7] > m for x in days) for m in self.max_of_month}
        self.effr_day = self._effr_calendar()
        self._front_cache: dict[str, tuple[str, str, bool]] = {}

    def _effr_calendar(self) -> dict[str, float]:
        """EFFR 을 **달력일로** 펼친다. 계약이 달력일 평균에 결제되므로 주말·휴일에도
        그 금리가 센다. (EFFR 은 하루 늦게 공시되지만 회의 사이에는 상수라 ffill 이 맞다.)"""
        s = {d: v for d, v in (self.tbl.get(EFFR) or {}).items() if v is not None}
        ds = sorted(s)
        if not ds:
            return {}
        out: dict[str, float] = {}
        day = dt.date.fromisoformat(ds[0])
        end = dt.date.fromisoformat(ds[-1])
        cur = float(s[ds[0]])
        while day <= end:
            k = day.isoformat()
            if k in s:
                cur = float(s[k])
            out[k] = cur
            day += dt.timedelta(days=1)
        return out

    def _effr_at(self, t: str) -> float | None:
        v = self.effr_day.get(t)
        if v is not None:
            return v
        prior = [d for d in self.effr_day if d <= t]
        return self.effr_day[max(prior)] if prior else None

    def _month_end(self, m: str) -> str:
        return f"{m}-{calendar.monthrange(int(m[:4]), int(m[5:7]))[1]:02d}"

    def _quiet(self, m: str, t: str) -> bool:
        """t 와 그 달 끝 사이에 회의가 없나. 없으면 그 달의 평균은 **지금 아는 것만으로**
        예측된다(이미 지난 날은 실현 EFFR, 남은 날은 현 EFFR)."""
        end = self._month_end(m)
        return not any(t < d <= end for d in self.meet)

    def _expected_avg(self, m: str, t: str) -> float | None:
        """달력일 평균 예측. `_quiet` 인 달에만 뜻이 있다."""
        now = self._effr_at(t)
        if now is None:
            return None
        n = calendar.monthrange(int(m[:4]), int(m[5:7]))[1]
        tot = 0.0
        for i in range(1, n + 1):
            d = f"{m}-{i:02d}"
            v = self.effr_day.get(d) if d <= t else now
            tot += float(v if v is not None else now)
        return tot / n

    def _score(self, f: str, t: str) -> float | None:
        """후보 앞달 `f` 로 슬롯을 매겼을 때의 **최악 잔차(bp)**.

        회의가 끼지 않은 달(`_quiet`)의 계약은 예측 평균과 같아야 한다. 하나라도 크게
        벗어나면 그 후보는 틀렸다. **첫 달만 보면 안 된다** — 2026-10-30 은 10월 슬롯이
        둘 다 맞고 11월 슬롯에서만 갈린다(실측: FF2 4.005 대 11월 예측 3.88 ⇒ 12.5bp)."""
        worst = None
        for k in range(4):
            m = _madd(f, k)
            if not self._quiet(m, t):
                continue
            v = (self.tbl.get(FF[k]) or {}).get(t)
            pred = self._expected_avg(m, t)
            if v is None or pred is None:
                continue
            r = abs(float(v) - pred) * 100
            worst = r if worst is None else max(worst, r)
        return worst

    # ── 롤 판정
    def front(self, t: str) -> tuple[str, str, bool]:
        """`(앞달, 어떻게 알았나, 가렸나)`.

        ★★★ **이 창고의 롤 규약은 한 가지가 아니다 — 실측으로 갈렸다.** 결제 항등식으로
          81개월을 전수 판정했더니 2025-12 까지는 월 마지막 거래일에 **아직 안 롤하고**
          (2024-09-30 FF1 5.1300 = 9월 실현평균 5.1300, 10월 평균과는 30bp 차),
          2026-08-31·09-30·10-30 은 **롤했다**(2026-09-30 FF1 3.8900 대 9월 실현평균
          3.7383 = 15.2bp 차). 경계가 수집 방식이 월말 적재에서 일별 적재로 바뀐
          2026-08-14 과 맞물린다.
          ⇒ **규약을 가정하지 않고 «재서» 가른다.** 가정했으면 2022-07-29 앵커 잔차가
            64.5bp 로 떴고(7월 계약을 8월로 읽었다) 그 날의 확률이 통째로 틀렸을 것이다.

        ★★★ **자료의 마지막 날을 월말로 착각하지 않는다.** 2026-11-02 는 자료의 끝이고
          11월 마지막 평일이 아니다 — 롤로 보면 FF1 이 12월 계약이 되어 다음 FOMC 가
          「동결 98.6%」로 뒤집힌다(참값 인상 74.7%).

        순서:
          ① 같은 달에 더 뒤 거래일이 있다 → 롤 아님 (확실)
          ② 그 달 마지막 평일 전이다 → 만기 전이라 롤할 수 없다 (확실)
          ③ 만기일이다 → 후보 둘을 **채점**해서 가른다. 둘 다 못 가리면 롤 아님으로
             두고 `가렸나=False` 로 넘긴다 — 화면이 그 사실을 적는다."""
        hit = self._front_cache.get(t)
        if hit:
            return hit
        m = t[:7]
        if self.max_of_month.get(m) != t:
            out = (m, "달 안에 더 뒤 거래일이 있어요", True)
        elif t < _last_weekday(m):
            out = (m, "그 달 마지막 평일 전이라 만기가 안 됐어요", True)
        else:
            nxt = _madd(m, 1)
            s0, s1 = self._score(m, t), self._score(nxt, t)
            ok0 = s0 is None or s0 <= ROLL_TOL
            ok1 = s1 is None or s1 <= ROLL_TOL
            if ok0 and not ok1:
                out = (m, f"만기일 — {m} 슬롯이 맞아요(잔차 {num(s0, 2)}bp)", True)
            elif ok1 and not ok0:
                out = (nxt, f"만기일 — 롤했어요({m} 슬롯 잔차 {num(s0, 2)}bp)", True)
            elif s0 is not None and s1 is not None:
                pick = m if s0 <= s1 else nxt
                out = (pick, f"만기일 — 잔차가 작은 쪽({num(s0, 2)} 대 {num(s1, 2)}bp)", True)
            else:
                out = (m, "만기일인데 계약 배정을 못 가렸어요", False)
        self._front_cache[t] = out
        return out

    def implied(self, t: str, m: str) -> float | None:
        k = _mnum(m) - _mnum(self.front(t)[0])
        if k < 0 or k > 11:
            return None
        return (self.tbl.get(FF[k]) or {}).get(t)

    # ── 풀이
    def solve(self, t: str, horizon: int = 13) -> tuple[list[dict], str | None]:
        e = (self.tbl.get(EFFR) or {}).get(t)
        if e is None:
            return [], None
        f0 = self.front(t)[0]
        r_cur, anchor = float(e), f"EFFR {num(e, 4)}%"
        if not [d for d in self.by_month.get(f0, []) if d > t]:
            c0 = self.implied(t, f0)
            if c0 is not None:
                r_cur, anchor = float(c0), f"FF {f0} 계약 {num(c0, 4)}%"
        out = []
        for k in range(horizon):
            m = _madd(f0, k)
            ms = [d for d in self.by_month.get(m, []) if d > t]
            if not ms:
                continue
            c = self.implied(t, m)
            if c is None:
                break
            if len(ms) > 1:
                out.append({"meeting": ms[0], "contract": m, "how": None,
                            "why": "한 달에 회의가 둘이라 계약 하나로 못 가릅니다."})
                break
            d_day = int(ms[0][8:10])
            n_day = calendar.monthrange(int(m[:4]), int(m[5:7]))[1]
            w = (n_day - d_day) / n_day
            nxt = _madd(m, 1)
            r_after, how = None, None
            if w < TAIL_W and not [x for x in self.by_month.get(nxt, []) if x > t]:
                cn = self.implied(t, nxt)
                if cn is not None:
                    r_after, how = float(cn), f"{nxt} 계약 전체"
            if r_after is None:
                if n_day - d_day <= 0:
                    continue
                r_after = (n_day * float(c) - d_day * r_cur) / (n_day - d_day)
                how = f"{m} 계약 가중 {n_day - d_day}/{n_day}"
            delta = r_after - r_cur
            out.append({
                "meeting": ms[0], "contract": m, "how": how,
                "postWeight": round(w, 3), "implied": num(c, 5),
                "before": num(r_cur, 5), "after": num(r_after, 5),
                "deltaBp": num(delta * 100, 1),
                "outcomes": self.outcomes(delta, t),
            })
            r_cur = r_after
        return out, anchor

    def outcomes(self, delta: float, t: str) -> list[dict]:
        """계단 둘에 배분. 목표 상단(FDTR)에 계단을 더해 **수준으로도** 적는다."""
        k = delta / STEP
        lo = math.floor(k)
        frac = k - lo
        pairs = [(lo, 1.0)] if frac < 1e-9 else [(lo, 1.0 - frac), (lo + 1, frac)]
        top = (self.tbl.get(FDTR) or {}).get(t)
        rows = []
        for r, p in sorted(pairs, key=lambda x: -x[1]):
            rows.append({"rung": r, "rungBp": r * 25, "label": rung_label(r),
                         "p": num(p * 100, 1),
                         "targetHigh": None if top is None else num(top + r * STEP, 4)})
        return rows

    # ── 대사 셋
    def anchor_check(self) -> dict:
        """**회의 없는 달의 계약은 EFFR 과 같아야 한다.** 롤 판정과 단위가 동시에 걸린다.
        ⚠ 2020-03 처럼 EFFR 이 목표 중앙에서 벌어진 구간에서는 이 수가 커진다 — 그건
          계산이 틀린 게 아니라 **앵커가 흔들린 날**이고, 그래서 같이 적는다."""
        gaps, recent = [], []
        for t in self.days:
            m = self.front(t)[0]
            if self.by_month.get(m):
                continue
            f1, e = self.implied(t, m), (self.tbl.get(EFFR) or {}).get(t)
            if f1 is None or e is None:
                continue
            g = (float(f1) - float(e)) * 100
            gaps.append(abs(g))
            recent.append({"t": t, "contract": m, "ff": num(f1, 4), "effr": num(e, 4),
                           "gapBp": num(g, 2)})
        if not gaps:
            return {"n": 0, "meanAbsBp": None, "maxAbsBp": None, "worst": None, "rows": []}
        worst = max(recent, key=lambda r: abs(r["gapBp"] or 0))
        return {"n": len(gaps), "meanAbsBp": num(sum(gaps) / len(gaps), 2),
                "maxAbsBp": num(max(gaps), 2), "worst": worst, "rows": recent[-3:]}

    def settle_check(self) -> dict:
        """**결제 대사.** 월 마지막 거래일 하루 전의 FF1 은 그 달 실현 EFFR 의 달력일
        평균이어야 한다(계약 명세). 맞는지 재서 넘긴다 — 「맞다」가 아니라 「얼마나」."""
        eff = {d: v for d, v in (self.tbl.get(EFFR) or {}).items() if v is not None}
        if not eff:
            return {"n": 0, "meanAbsBp": None, "maxAbsBp": None, "rows": []}
        ds = sorted(eff)
        #   달력일로 펼쳐 ffill — 주말·휴일에도 그 금리가 적용된다(계약이 달력일 평균이다).
        day = dt.date.fromisoformat(ds[0])
        end = dt.date.fromisoformat(ds[-1])
        cur, filled = eff[ds[0]], {}
        while day <= end:
            k = day.isoformat()
            if k in eff:
                cur = eff[k]
            filled[k] = cur
            day += dt.timedelta(days=1)
        realized: dict[str, list[float]] = {}
        for k, v in filled.items():
            realized.setdefault(k[:7], []).append(float(v))

        rows, errs = [], []
        for m, lt in sorted(self.max_of_month.items()):
            if not self.has_later.get(m):
                continue                      # 아직 안 끝난 달은 대사 대상이 아니다
            i = self.days.index(lt)
            if i == 0:
                continue
            prev = self.days[i - 1]
            if prev[:7] != m:
                continue
            f1 = self.implied(prev, m)
            vals = realized.get(m)
            if f1 is None or not vals or len(vals) < 28:
                continue
            avg = sum(vals) / len(vals)
            e = (float(f1) - avg) * 100
            errs.append(abs(e))
            rows.append({"month": m, "asof": prev, "implied": num(f1, 4),
                         "realized": num(avg, 5), "gapBp": num(e, 2)})
        if not errs:
            return {"n": 0, "meanAbsBp": None, "maxAbsBp": None, "rows": []}
        return {"n": len(errs), "meanAbsBp": num(sum(errs) / len(errs), 2),
                "maxAbsBp": num(max(errs), 2), "rows": rows[-SETTLE_SHOW:]}

    def backtest(self) -> dict:
        """**과거 FOMC 대사.** 회의 전 마지막 거래일에 낸 우리 수 대 실제 FDTR 변화.

        ★ 이 표가 이 화면의 근거다. 확률을 적으면서 「맞는지 모른다」고 두면 그건 수를
          지어내는 것과 같다. 적중률과 평균 오차를 **수로** 들고 있어야 한다."""
        fd = {d: v for d, v in (self.tbl.get(FDTR) or {}).items() if v is not None}
        rows, hits, errs = [], 0, []
        for d in self.meet:
            before = [x for x in self.days if x < d]
            after = [x for x in self.days if x >= d]
            if not before or not after:
                continue
            t = before[-1]
            sol, _ = self.solve(t, horizon=3)
            if not sol or sol[0]["meeting"] != d or sol[0].get("how") is None:
                continue
            s = sol[0]
            f_bef = fd.get(t)
            f_aft = None
            for x in after[:6]:
                if x in fd:
                    f_aft = fd[x]
            if f_bef is None or f_aft is None:
                continue
            act = round((float(f_aft) - float(f_bef)) * 100)
            best = s["outcomes"][0]
            hit = best["rungBp"] == act
            hits += int(hit)
            errs.append(abs((s["deltaBp"] or 0) - act))
            rows.append({"meeting": d, "asof": t, "how": s["how"],
                         "impliedBp": s["deltaBp"], "p": best["p"],
                         "rungBp": best["rungBp"], "label": best["label"],
                         "actualBp": act, "hit": hit})
        n = len(rows)
        return {
            "n": n, "hits": hits,
            "hitRate": None if n == 0 else num(hits / n * 100, 1),
            "meanAbsErrBp": None if not errs else num(sum(errs) / len(errs), 1),
            "maxAbsErrBp": None if not errs else num(max(errs), 1),
            "misses": [r for r in rows if not r["hit"]],
            "rows": rows[-RECON_SHOW:],
        }


METHOD = (
    "30일 연방기금선물은 그 달의 일별 실효연방기금금리(EFFR)를 달력일로 평균한 값에 "
    "결제돼요. 회의가 그 달 D일이고 그 달이 N일이면 암묵평균 = (D x 회의전 + (N-D) x "
    "회의후) / N 이므로, 회의후 금리 = (N x 암묵평균 - D x 회의전) / (N-D) 로 풀려요. "
    "새 금리는 결정 다음 날부터 듣는다고 봐요(실측: 결정 2026-09-16, EFFR 반영 09-17). "
    "회의가 월말이라 남은 날이 그 달의 25%보다 적고 다음 달에 회의가 없으면, 분모가 "
    "작아 잡음이 커지므로 다음 달 계약을 그대로 회의후 금리로 써요. 마지막으로 기대 "
    "변화폭을 25bp 계단 둘에 나눠요 — k = 변화폭/0.25 일 때 floor(k)와 그 다음 계단에 "
    "(1-소수부)와 소수부를 줘요."
)
LIMITS = [
    "CME 공식 FedWatch 수치와 다를 수 있어요. 우리 계산이고, 그쪽은 우리가 못 보는 호가와 "
    "결제 규약을 써요. 두 수가 다르면 공식판이 정본이에요.",
    "결과를 인접한 두 계단에만 나눠요. 그래서 0bp와 50bp에 동시에 확률이 붙는 꼬리 모양은 "
    "이 계산이 표현하지 못해요.",
    "EFFR과 목표 범위 중앙이 벌어지면 앵커가 흔들려요. 2020년 3월 실측으로 그 차가 50bp를 "
    "넘은 날이 있어요 — 앵커 대사 수가 그걸 보여 줘요.",
    "한 달에 FOMC가 둘이면 계약 하나로 두 회의를 가를 수 없어요. 표본 63회에는 그런 달이 "
    "없었어요.",
]


def fed_block(tbl: dict, days: list[str], meetings: list[str], today: str) -> tuple[dict, list[dict]]:
    fw = FedWatch(tbl, days, meetings)
    asof = days[-1] if days else None
    if asof is None:
        return {"ok": False, "why": "FF 선물 계열이 비어 있어요."}, []
    path, anchor = fw.solve(asof)
    top = (tbl.get(FDTR) or {}).get(asof)
    effr = (tbl.get(EFFR) or {}).get(asof)
    f0, front_how, front_ok = fw.front(asof)
    prev = days[-2] if len(days) >= 2 else None

    #   ── 같은 계약월을 날짜 거슬러 찾는 자 ────────────────────────────────────
    #   그 날의 앞달을 풀고 「그 달 − 앞달」 칸수가 0~11 이면 그 자리의 값이다.
    #   ⚠ `fw.front` 는 날마다 다시 푸므로 **한 번만** 풀어 둔다(날 250 × 계약 12).
    front_of: dict[str, str] = {}

    def front_cached(day: str) -> str:
        if day not in front_of:
            front_of[day] = fw.front(day)[0]
        return front_of[day]

    def ff_at(month: str, day: str | None) -> float | None:
        """그 날 그 **계약월**의 암묵금리. FF1~FF12 밖이면 `None`."""
        if not day:
            return None
        k = _mnum(month) - _mnum(front_cached(day))
        if k < 0 or k >= len(FF):
            return None
        return (tbl.get(FF[k]) or {}).get(day)

    def lag_day(n: int) -> str | None:
        return days[-1 - n] if len(days) > n else None

    yend = f"{int(asof[:4]) - 1:04d}-12-31"
    _prior = [d for d in days if d <= yend]
    ytd_day = _prior[-1] if _prior else None

    strip = []
    for i, t in enumerate(FF):
        v = (tbl.get(t) or {}).get(asof)
        pv = (tbl.get(t) or {}).get(prev) if prev else None
        #   ★★★ **창을 «같은 계약월»에서 잰다** [OWNER 2026-11-24].
        #     `FFn` 은 고정 계약이 **아니라 상시 n번째 달**이다. 앞달이 구르면 같은 자리가
        #     다른 달을 가리키므로, 제네릭 자리로 날짜를 거슬러 빼면 **롤이 시장 움직임으로
        #     찍힌다**. 실측 2026-11-20: 1개월 창의 닻은 2026-10-22 이고 그 날 앞달이
        #     2026-10 이라 **FF1~FF12 열두 자리가 전부 한 달씩 어긋나 있었다**
        #     (FF12 가 그때는 2027-09, 지금은 2027-10).
        #   ⇒ 그 달을 **그 날 몇 번째 자리가 가리켰나**를 풀어서 같은 달끼리 뺀다.
        #     그 달이 그 날 FF1~FF12 밖이면(연초 창이 거의 그렇다) **`None` 이다** —
        #     0 도 아니고 다른 달로 대신하지도 않는다.
        #   ⚠ 2026-11-20 의 FF12 **−20.0bp 는 롤이 아니라 참으로 시장이다**: 11-19·11-20
        #     둘 다 앞달이 2026-11 이라 FF12 가 양일 모두 2027-10 이고 4.665 → 4.465 다.
        #     사다리가 FF1 −0.2 … FF12 −20.0 으로 단조라 **먼 쪽만 강하게 되밀린 날**이다.
        month = _madd(f0, i)
        at_src = {}
        for key, src in (("d1", lag_day(1)), ("d1w", lag_day(5)),
                         ("d1m", lag_day(21)), ("ytd", ytd_day)):
            at_src[key] = (src, ff_at(month, src)) if src else (None, None)
        #   1년 범위도 **같은 계약월**의 계열에서 낸다. 점이 모자라면 범위를 안 낸다.
        same_hist = [x for x in (ff_at(month, d) for d in days[-WINDOW:]) if x is not None]
        #   ⚠ 같은 계약월의 점이 `RANGE_MIN` 에 못 미치면 **둘 다 비운다** — 분위만
        #     남겨 두면 화면이 「범위는 모르는데 자리는 안다」를 그린다.
        _fr, _fp = r1y(same_hist, v) if len(same_hist) >= RANGE_MIN else (None, None)
        strip.append({"n": i + 1, "ticker": t, "month": month, "implied": num(v, 4),
                      "d1": bp(v, pv) if pv is not None else None,
                      "vsEffrBp": bp(v, effr) if effr is not None else None,
                      "d1w": bp(v, at_src["d1w"][1]),
                      "d1m": bp(v, at_src["d1m"][1]),
                      "ytd": bp(v, at_src["ytd"][1]),
                      "from": {k: s for k, (s, _) in at_src.items()},
                      #   그 창이 **같은 달을 못 찾았나** — 화면이 「-」 옆에 까닭을 단다.
                      "outOfStrip": {k: (s is not None and val is None)
                                     for k, (s, val) in at_src.items()},
                      #   수준 셋과 분위를 **따로** 싣는다(한 자리 규칙 · `r1y`).
                      "range1y": _fr, "pct": _fp,
                      "range1yObs": len(same_hist),
                      "rollNote": "FFn 은 고정 계약이 아니라 **상시 n번째 달**이에요. 창은 "
                                  "자리가 아니라 **같은 계약월**에서 재요 — 앞달이 구르면 "
                                  "같은 자리가 다른 달이라 롤이 시장으로 찍혀요. 그 달이 "
                                  "닻 날짜에 FF1~FF12 밖이면 그 칸은 비워요."})
    #   ★ **회의 줄의 1D** (GLOBAL 2단계) — 전일 자료로 같은 셈을 돌려 「회의 후 금리」의
    #     차를 bp 로 낸다. 계약의 `d1`(위 `strip`)과 **다른 수**다: 계약은 그 달 평균이고
    #     회의 후 금리는 그 평균에서 회의 전 금리를 **풀어낸** 값이라 가중이 들어간다.
    #     전일에 안 풀리면(앞달 가림 실패 따위) `None` 이다 — 0 으로 메우지 않는다.
    #   ★ 회의 줄의 `implied`(그 달 계약값)의 1D 는 그 계약의 `strip.d1` 과 **같은 수**다
    #     — 두 번 세지 않고 그 자를 가리킨다.
    prev_path = fw.solve(prev)[0] if prev else []
    prev_after = {r["meeting"]: r["after"] for r in prev_path}
    strip_d1 = {x["month"]: x["d1"] for x in strip}
    for r in path:
        r["afterD1Bp"] = bp(r["after"], prev_after.get(r["meeting"]))
        r["impliedD1Bp"] = strip_d1.get(r["contract"])

    future = [d for d in meetings if d > asof]
    absent = []
    if future:
        covered = {r["meeting"] for r in path}
        missing = [d for d in future if d not in covered]
        if missing:
            absent.append({"id": "fomc-uncovered",
                           "label": f"FOMC {len(missing)}회 확률",
                           "reason": "회의 날짜는 있는데 그 달 계약이 FF1~FF12 밖이라 "
                                     "확률을 못 냈어요: " + " · ".join(missing)})
    absent.append({
        "id": "fomc-2027",
        "label": "2027년 FOMC 확률",
        "reason": f"{FED_CAL_LABEL} 의 FOMC 행이 {meetings[-1]} 까지예요. FF 선물은 12개월 "
                  "앞까지 있지만 회의 날짜가 없으면 그 달의 며칠에 금리가 바뀌는지 모르고, "
                  "날짜를 지어내면 확률이 통째로 틀려요. 그래서 날짜가 있는 회의만 내요.",
    })
    settle = fw.settle_check()
    #   ★★★ **결제 대사는 수가 아니라 문이다.** 계약 명세(그 달 실현 EFFR 의 달력일 평균)는
    #     시장 상황이 아니라 **항등식**이므로, 어긋나면 계산이 틀린 것이다 — 롤 판정이든
    #     단위(가격 대 금리)든 평균 규약(달력일 대 영업일)이든. 79개월 참값이 평균 0.10bp 라
    #     그 20배를 문턱으로 둔다. 「수를 적어 두고 아무도 안 보는」 대사는 장식이다.
    if settle["n"] >= 12 and (settle["meanAbsBp"] or 0) > SETTLE_GATE_BP:
        raise RuntimeError(
            f"결제 대사가 깨졌다: |차| 평균 {settle['meanAbsBp']}bp > {SETTLE_GATE_BP}bp "
            f"(표본 {settle['n']}개월). 계약 명세 해석이 틀렸다 — 롤 판정 · 단위(가격 대 "
            "암묵금리) · 평균 규약(달력일) 셋 중 하나를 다시 봐라.")
    return {
        "ok": True, "asof": asof, "frontMonth": f0,
        #   앞달을 **어떻게 알았나**. 만기일에만 재서 가르므로 그 사실이 화면에 서야 한다.
        "frontHow": front_how, "frontResolved": front_ok,
        "effr": num(effr, 4), "targetHigh": num(top, 4),
        "targetLow": None if top is None else num(top - STEP, 4),
        "targetMid": None if top is None else num(top - STEP / 2, 4),
        "anchor": anchor,
        "meetings": len(meetings), "from": meetings[0] if meetings else None,
        "calendarUntil": meetings[-1] if meetings else None,
        "next": path[0] if path else None,
        "path": path,
        "strip": strip,
        "method": METHOD,
        "limits": LIMITS,
        "anchorCheck": fw.anchor_check(),
        "settleCheck": settle,
        "recon": fw.backtest(),
    }, absent


# ══ 금통위 ═══════════════════════════════════════════════════════════════════

def bok_block(tbl: dict, today: str) -> tuple[dict, list[dict]]:
    """한국 — 기준금리 + CD 스왑 + 금통위 결정 원장 대사.

    ★★★ **한국에는 FedWatch 식 확률을 낼 자료가 없다.** 월평균 정책금리 선물이 없다 —
      `정책기대-한국` 은 CD 스왑 셋(6M·1Y·2Y)이고 CD91 을 바닥으로 한다. 그 스프레드에는
      CD−기준금리 베이시스가 섞여 있어서 25bp 계단으로 나눌 수 없다. ⇒ **스프레드를
      스프레드라고 적고 확률이라고 부르지 않는다.** 확률을 지어내면 그건 수를 지어내는 것이다.

    ★★ 대신 **변화분**은 깨끗하다 — 베이시스가 천천히 움직이므로 Δ스왑은 기대의 이동을
      거의 그대로 읽는다. 그래서 Δ전일·Δ1개월을 같이 넘긴다.
    """
    import pandas as pd

    #   ★ 같은 까닭으로 여기도 결정을 쓴다(U5) — CD 스왑 스프레드의 다리가 이 수다.
    base = apply_mpc(policy_row(tbl, BASE_KR, "한국 기준금리", ""), mpc_latest())
    rows = []
    for ten, tk in (("6M", "KWSWOF Curncy"), ("1Y", "KWSWO1 Curncy"),
                    ("2Y", "KWSWO2 Curncy")):
        r = daily_row(tbl, tk, "%", f"CD 스왑 {ten}")
        r["tenor"] = ten
        r["spreadBp"] = bp(r["now"], base["now"]) if base["now"] is not None else None
        rows.append(r)

    absent: list[dict] = [{
        "id": "bok-probability",
        "label": "금통위 25bp 계단 확률",
        "reason": "한국에는 월평균 정책금리 선물이 없어요. 정책기대-한국 세 계열은 CD 스왑"
                  "이고 CD91 을 바닥으로 하므로 기준금리 대비 스프레드에 CD 베이시스가 "
                  "섞여 있어요. 그 스프레드를 25bp로 나누면 확률처럼 보이지만 베이시스만큼 "
                  "틀려요 — 그래서 스프레드만 적고 확률은 내지 않아요.",
    }]

    meetings, recon = [], {"n": 0, "agree": 0}
    if not MPC_CSV.is_file():
        absent.append({"id": "mpc-csv", "label": "금통위 결정 원장",
                       "reason": f"{MPC_CSV_LABEL} 이 없어요."})
        return {"base": base, "swaps": rows, "meetings": [], "recon": recon,
                "note": "", "absent": True}, absent

    m = pd.read_csv(MPC_CSV)
    #   기준금리를 **달력일로 펼친다**(계단 계열이라 관측일이 띄엄띄엄하다 — 실측 110행).
    bs = {d: v for d, v in (tbl.get(BASE_KR) or {}).items() if v is not None}
    bd = sorted(bs)
    def ffill(day: str) -> float | None:
        prior = [x for x in bd if x <= day]
        return bs[prior[-1]] if prior else None

    swap1y = {d: v for d, v in (tbl.get("KWSWO1 Curncy") or {}).items() if v is not None}
    agree = total = 0
    for r in m.to_dict("records"):
        d = str(r.get("일자"))[:10]
        if len(d) != 10:
            continue
        before = ffill((dt.date.fromisoformat(d) - dt.timedelta(days=1)).isoformat())
        after = ffill((dt.date.fromisoformat(d) + dt.timedelta(days=4)).isoformat())
        move = bp(after, before)
        src = num(r.get("변동폭"), 4)
        src_bp = None if src is None else num(src * 100, 0)
        ok = None
        if src_bp is not None and move is not None:
            total += 1
            ok = abs(src_bp - move) < 0.5
            agree += int(ok)
        #   회의 전날의 1년 CD 스왑 − 그날 기준금리. **확률이 아니다.**
        prior = [x for x in sorted(swap1y) if x < d]
        sw = swap1y[prior[-1]] if prior else None
        meetings.append({
            "date": d,
            #   원천에 결정 칸이 빈 회의가 있다(실측 6회). **「동결」로 메우지 않는다** —
            #   null 로 두고 옆 칸의 기준금리 변화가 0bp 임을 보이게 한다.
            "decision": None if not isinstance(r.get("결정"), str) else r["결정"],
            "srcMoveBp": src_bp,
            "baseBefore": num(before, 4), "baseAfter": num(after, 4), "baseMoveBp": move,
            "agree": ok,
            "swap1y": num(sw, 4),
            "spreadBp": bp(sw, before) if sw is not None and before is not None else None,
        })
    recon = {"n": total, "agree": agree}
    return {
        "base": base, "swaps": rows, "meetings": meetings, "recon": recon,
        "source": MPC_CSV_LABEL,
        "note": "CD 스왑은 CD91 을 바닥으로 해서 기준금리 대비 스프레드에 CD 베이시스가 "
                "섞여 있어요. 확률로 읽지 말고 스프레드로 읽어요 — 변화분은 베이시스가 "
                "천천히 움직이니까 기대의 이동을 거의 그대로 읽어요.",
        "reconNote": "원천의 변동폭과 KORP7DR 기준금리 계열의 변화가 몇 회 일치하나를 "
                     "세요. 결정 칸이 빈 회의는 동결로 메우지 않고 비워 둬요 — 옆 칸의 "
                     "기준금리 변화가 0bp 인 것으로 읽으면 돼요.",
        "absent": False,
    }, absent


# ══ 조립 ═════════════════════════════════════════════════════════════════════

def build() -> dict:
    s = stamp()
    today = s["today"]

    #   ★ 창고 질의에는 **블룸버그 티커만** 보낸다. 외부 열쇠(테너 이름)를 섞어 보내면
    #   `ticker IN (…)` 에 `1Y` 가 들어가 아무것도 안 맞고 **조용히 빈 칸**이 된다.
    curve_t = [k for _, _, ax in CURVES for _, k, o in ax if o == BBG]
    curve_origins = {o for _, _, ax in CURVES for _, _, o in ax}
    bei_t = [t for _, t in BEI]
    swap_t = [t for _, _, _, ax in SWAPS for _, t in ax]
    pol_t = [t for _, _, t, _, _ in POLICY]
    ind_t = ([t for _, _, _, by in IND_COMMON for t in by.values()]
             + [t for _, _, specs in IND_OTHER for t, _, _ in specs])
    fed_t = FF + [EFFR, FDTR]

    tbl, _ = fetch(curve_t + bei_t + swap_t + pol_t + ind_t + fed_t)
    #   외부 원천을 **같은 사전에** 합친다 ⇒ curve_block 의 셈이 안 바뀐다.
    xc_tbl = fetch_xc(curve_origins)
    tbl.update(xc_tbl)

    def days_of(ts: list[str]) -> list[str]:
        return sorted({d for t in ts for d, v in (tbl.get(t) or {}).items() if v is not None})

    store = store_meta()
    sources = [
        #   ★ 라벨이 「다섯 나라」였는데 **이제 창고가 대는 것은 미국·한국 둘뿐**이다
        #     (2026-11-04, 줄마다 한 원천으로 통일). 화면의 패널 배지가 이 글자를 쓰므로
        #     낡은 채 두면 **일본·영국·유로존이 창고에서 오는 것처럼 보인다.**
        source_row("bbg_curves", f"{TABLE} 금리 미국·한국", days_of(curve_t), today, "daily",
                   f"{len(curve_t)}계열 — 미 10 · 한 8. 일본은 재무성, 영국은 영란은행, "
                   "유로존은 ECB 가 대요 — 줄마다 원천이 하나예요(섞으면 접합부에 "
                   "원천 때문에 생긴 계단이 껴서 영국 2Y→3Y 기울기가 부호까지 "
                   "뒤집혔어요). 프랑스·이탈리아·호주는 오너 지시로 뺐어요"),
        source_row("bbg_swaps", f"{TABLE} 정책기대", days_of(swap_t), today, "daily",
                   f"{len(swap_t)}계열 — OIS 넷 지역 + 한국 CD 스왑 셋"),
        source_row("bbg_policy", f"{TABLE} 정책금리", days_of(pol_t), today, "daily",
                   f"{len(pol_t)}계열 — 계단 계열이라 마지막 변경일을 셀 수 있어요"),
        source_row("bbg_bei", f"{TABLE} BEI 미국", days_of(bei_t), today, "daily",
                   "4테너 — 명목에서 물가연동을 뺀 기대인플레이션이에요"),
        #   ★ 외부 원천도 **세워 둔다.** 안 세우면 재무성·영란은행 회선이 죽어도
        #     1Y·3Y 칸만 조용히 비고 패널은 전부 초록이다.
        *[source_row(f"xc_{o}", ORIGINS[o]["file"],
                     sorted({d for k, s in xc_tbl.items() if k.startswith(f"xc:{o}:")
                             for d, v in s.items() if v is not None}),
                     today, "daily",
                     f"{ORIGINS[o]['label']} — {ORIGINS[o]['what']}")
          for o in sorted(curve_origins) if o != BBG],
        source_row("bbg_ind", f"{TABLE} 경제지표", days_of(ind_t), today, "daily",
                   f"{len(set(ind_t))}계열 — 2026-08-14 부터 매 거래일, 그 전은 월말 한 행"),
        source_row("bbg_ff", f"{TABLE} FF 선물 + EFFR + FDTR", days_of(fed_t), today,
                   "daily", "FF1~FF12 의 값은 가격이 아니라 암묵 금리예요(item 이름 그대로)"),
    ]

    meetings, cal_meta = fomc_dates()
    sources.append(cal_meta)

    curves = curve_block(tbl, days_of(curve_t))
    swaps = swap_block(tbl)
    #   `cc` 는 **원장에서 그대로** 옮긴다. 티커에서 유추하지 않는다(POLICY 머리 ★).
    #   ★ 한은 기준금리는 **결정**이 정본이다 [OWNER 2026-11-26 U5] — 거울(bbg)이 늦으면
    #     `mpc.csv` 의 결정으로 갈아 쓴다. `apply_mpc` 가 날짜로 판정하고 갈아 쓴 사실을
    #     `note`·`source`·`mirror` 에 적는다. KR 아닌 줄은 `mpc` 를 안 받아 그대로다.
    _mpc = mpc_latest()
    policy = {"rows": [dict(apply_mpc(policy_row(tbl, t, lb, nt), _mpc if cc == "KR" else None),
                            cc=cc)
                       for _, lb, t, nt, cc in POLICY]}
    bei = {"rows": [daily_row(tbl, t, "%", f"BEI {ten}") for ten, t in BEI]}
    indicators = indicator_block(tbl)

    fed, fed_absent = fed_block(tbl, days_of(fed_t), meetings, today)
    bok, bok_absent = bok_block(tbl, today)

    #   ── GLOBAL 2단계: 더하는 세 묶음 ───────────────────────────────────────
    spreads, spread_absent = spread_block(tbl)
    chart, chart_absent = chart_block(tbl, spreads)
    ppath, ppath_absent = policy_path_block(policy["rows"], fed)
    #   ★ **이력을 한 곳에만 남긴다** — `chart` 가 다 받았으므로 표 쪽에서 뺀다.
    #     같은 756점을 두 자리에 싣는 것은 「같은 수를 두 곳에 적지 않는다」의 그 결함이다.
    for r in spreads["rows"]:
        r.pop("hist", None)
    for r in policy["rows"]:
        r.pop("step", None)

    absent = (fed_absent + bok_absent + spread_absent + chart_absent + ppath_absent)
    used = sorted(set(curve_t + bei_t + swap_t + pol_t + ind_t + fed_t))
    #   ★ 안 쓴 계열을 **빼서** 센다. 「22계열은 FX 담당」처럼 손으로 적으면 창고가 늘 때
    #     조용히 낡는다. 원장은 자리를 적지 않고 다시 센다(dump_macro_common.store_count 와 같은 규율).
    #   ⚠ **이 자리에서 두 번 틀렸고 둘 다 그럴듯한 수가 나왔다.**
    #     ① `field='PX_LAST'` 로 걸렀더니 합이 **242** — PX_LAST 가 없고 OAS/YLD 만 있는
    #        계열이 다섯이다.
    #     ② `GROUP BY ticker, category, item` 으로 셌더니 합이 **267** — 같은 ticker 가
    #        여러 (category, item) 에 걸려 있다(크레딧 10계열이 30행으로 불었다).
    #     ⇒ 원장은 **ticker 하나에 한 행**이어야 하고, 합이 맞는지 **단언**해야 한다.
    dbro = _reader()
    allt = dbro.query(
        "SELECT ticker, MIN(category) AS category, MIN(item) AS item, "
        "GROUP_CONCAT(DISTINCT field) AS fields FROM bbg_data.timeseries "
        "GROUP BY ticker ORDER BY category, ticker")
    why = dict(UNUSED)
    usedset = set(used)
    left = [{"ticker": str(t), "category": str(c), "item": str(i), "fields": str(fl),
             "reason": why.get(str(c), "이 화면의 질문에 쓰이지 않아요.")}
            for t, c, i, fl in zip(allt["ticker"], allt["category"], allt["item"],
                                   allt["fields"])
            if str(t) not in usedset]
    #   ★★★ **이 단언이 실제로 잡는 것은 「오타 ticker」다.** 심은 결함으로 확인했다:
    #     `used` 에서 한 계열을 «빼면» 그만큼 `left` 로 넘어가 합이 그대로 247 이라
    #     영영 안 터진다(항등식이다). 터지는 경우는 `usedset` 에 **창고에 없는 이름**이
    #     들어갈 때뿐이고 — 그게 바로 「계열이 조용히 빈 칸이 되는」 결함이다.
    #     실측: `USGG3M` 을 `USGG3MX` 로 고쳐 넣으니 쓴 133 + 안 쓴 115 = 248 로 터졌다.
    #     ⇒ 이름은 「합 대사」이지만 **뜻은 「내가 적은 ticker 가 창고에 다 있나」**다.
    if len(usedset) + len(left) != store["tickers"]:
        ghost = sorted(usedset - set(str(x) for x in allt["ticker"]))
        raise RuntimeError(
            f"원장 합이 안 맞는다: 쓴 {len(usedset)} + 안 쓴 {len(left)} "
            f"!= 창고 {store['tickers']}. 창고에 없는 ticker: {ghost}")
    return {
        **s,
        "store": store,
        "sources": sources,
        "absent": absent,
        "used": {"count": len(used), "tickers": used},
        "unused": {"count": len(left), "rows": left,
                   "groups": [{"category": c, "reason": w} for c, w in UNUSED]},
        "curves": curves,
        "bei": bei,
        "swaps": swaps,
        "policy": policy,
        "indicators": indicators,
        "fed": fed,
        "bok": bok,
        #   ── GLOBAL 2단계 — **더하는 셋**. 기존 열쇠를 하나도 안 고쳤다.
        "spreads": spreads,
        "chart": chart,
        "policyPath": ppath,
    }


def main() -> None:
    data = build()
    st = data["store"]
    print(f"  {st['table']}  행 {st['rows']:,} · ticker {st['tickers']} · category "
          f"{st['categories']} · {st['min']} → {st['max']} · 적재 {st['insertedAt']}")
    for s in data["sources"]:
        print(f"  {s['id']:<12} 행 {s['rows']:>6,}  {s['min']} → {s['max']}  "
              f"나이 {s['ageDays']}일 {s['level']}")
    tot = data["used"]["count"] + data["unused"]["count"]
    print(f"  쓴 ticker {data['used']['count']} + 안 쓴 {data['unused']['count']} "
          f"= {tot} (창고 {st['tickers']})")
    print("  ── 커브")
    for m in data["curves"]["matrix"]:
        got = sum(1 for c in m["cells"] if c["level"] is not None)
        print(f"     {m['label']:<7} {m['asof']}  테너 {got}/{len(m['cells'])}  "
              f"10Y {next((c['level'] for c in m['cells'] if c['tenor'] == '10Y'), None)}")
    print("  ── 정책금리")
    for r in data["policy"]["rows"]:
        print(f"     {r['label']:<16} {r['now']}%  {r['asof']} · 마지막 변경 "
              f"{r['changedAt']} {r['lastMove']}bp")
    print("  ── BEI")
    for r in data["bei"]["rows"]:
        print(f"     {r['label']:<10} {r['now']}%  {r['asof']}  Δ전일 {r['d1']}bp")
    print("  ── 정책기대")
    for a in data["swaps"]["areas"]:
        print(f"     {a['label']:<12} {a['asof']}  "
              + " ".join(f"{c['tenor']} {c['level']}" for c in a["cells"]
                         if c["level"] is not None))
    print("  ── 경제지표 (공통)")
    for r in data["indicators"]["common"]:
        got = [f"{c['label']} {c['now']}" for c in r["cells"] if c["now"] is not None]
        print(f"     {r['label']:<18} {r['unit']:<4} " + " · ".join(got))
    f = data["fed"]
    print(f"  ── FOMC  기준 {f['asof']} · EFFR {f['effr']}% · 목표 {f['targetLow']}~"
          f"{f['targetHigh']}% · 앞달 {f['frontMonth']} · 앵커 {f['anchor']}")
    print(f"     앞달 판정: {f['frontHow']}  (가렸나 {f['frontResolved']})")
    nx = f["next"]
    if nx:
        print(f"     다음 {nx['meeting']}  {nx['how']}  회의전 {nx['before']}% → 회의후 "
              f"{nx['after']}%  Δ {nx['deltaBp']}bp")
        for o in nx["outcomes"]:
            print(f"        {o['label']:<12} {o['p']}%  (목표 상단 {o['targetHigh']}%)")
    ac, sc, rc = f["anchorCheck"], f["settleCheck"], f["recon"]
    print(f"     앵커 대사 n={ac['n']} |차| 평균 {ac['meanAbsBp']}bp 최대 {ac['maxAbsBp']}bp")
    print(f"     결제 대사 n={sc['n']} |차| 평균 {sc['meanAbsBp']}bp 최대 {sc['maxAbsBp']}bp")
    print(f"     과거 대사 n={rc['n']} 적중 {rc['hits']}/{rc['n']} = {rc['hitRate']}% "
          f"|오차| 평균 {rc['meanAbsErrBp']}bp 최대 {rc['maxAbsErrBp']}bp "
          f"· 틀린 회의 {[x['meeting'] for x in rc['misses']]}")
    print("     FF 경로 " + " ".join(f"{x['month']}:{x['implied']}" for x in f["strip"]))
    b = data["bok"]
    print(f"  ── 금통위  기준금리 {b['base']['now']}% ({b['base']['asof']} · 마지막 변경 "
          f"{b['base']['changedAt']} {b['base']['lastMove']}bp)")
    for r in b["swaps"]:
        print(f"     CD 스왑 {r['tenor']:<3} {r['now']}%  기준금리 대비 {r['spreadBp']}bp  "
              f"Δ전일 {r['d1']}bp")
    print(f"     결정 원장 {len(b['meetings'])}회 · 변동폭 대사 "
          f"{b['recon']['agree']}/{b['recon']['n']}")
    for x in b["meetings"][-3:]:
        print(f"       {x['date']} {x['decision']!s:<4} 원천 {x['srcMoveBp']!s:>6}bp  "
              f"KORP7DR {x['baseMoveBp']!s:>6}bp  일치 {x['agree']}")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:120]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return
    write(NAME, data)


if __name__ == "__main__":
    main()
