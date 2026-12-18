"""FX·원자재 탭의 **블룸버그 창고** → `public/data/fx_bbg.json`.

    python scripts/dump_fx_bbg.py            # 찍어만 본다
    python scripts/dump_fx_bbg.py --write    # public/data/fx_bbg.json 을 쓴다

`dump_macro_fx.py` 는 `store_clean` 의 parquet 만 읽는다. 그 덤프가 「원자재는 금 선물
하나뿐」이라고 적은 까닭은 **한 창고만 봤기 때문**이고, 그 판정은 틀렸다.

── 실측 (2026-11-03) ───────────────────────────────────────────────────────────
원격 MariaDB `bbg_data.timeseries` — `03_data/collect/dbro.py::query` (읽기 전용).

    열   trade_date(date) · category · item · ticker · field · value(double) · inserted_at
    PK   (trade_date, ticker, field)
    field  PX_LAST 288,029행 · OAS_SPREAD_BID 2,794 · YLD_YTM_MID 2,515
           ⇒ 이 덤프는 **PX_LAST 만** 집는다. 다른 둘은 크레딧 쪽 범주에만 있다.

★★★ **티커에 접미가 붙는다.** 인계문이 적은 `CL1`·`CO1`·`GC1` 로는 **한 행도 안 나온다** —
    실제 값은 `CL1 Comdty`·`CO1 Comdty`·`GC1 Comdty`·`USDKRW Curncy`·`DXY Index` 다.
    그래서 아래 표는 전부 **질의로 확인한 완전한 티커**를 적는다(추측 금지 규약의 자리다).

★★ **인계문의 범주 표가 두 군데 틀렸다.** 실측으로 고쳤다:
    · `FF2`~`FF12` 는 커머디티가 **아니다** — `정책기대-미국`(17계열)에 산다.
      커머디티 22 안에 Fed Funds 선물은 한 계열도 없다.
    · LME 는 5종이 아니라 **6종**이다(니켈 `LMNIDS03 Comdty` 가 빠져 있었다).
    대신 인계문에 없던 것이 있다: 은 · 옥수수 · 대두 · 밀 · 면화 · 커피 · 설탕 ·
    BCOM 지수 · BDI 건화물운임 · 유조선운임.
    ⇒ 커머디티 22 = 에너지 4 + 귀금속 2 + 산업금속 7 + 농산물 6 + 지수·운임 3.

    범주별 티커 수 (`category`): 환율 29 · 커머디티 22 · 주가지수 21 · 경제지표-미국 21 ·
    정책기대-미국 17 · 실질실효환율 15 · 금리-미국 10 · 크레딧-AI인프라 10 · … 전부 247.
    이 덤프가 집는 계열 수는 **아래 목록이 정한다**(`PAIRS` · `REER` · `CMDTY` …) —
    머리말에 수를 적지 않는다. 2026-11-09 에 나라를 다섯으로 줄여 환율·실효환율이
    **스물다섯 줄 줄었고**, 수를 적어 뒀더라면 이 줄이 그날 낡았다.
    금리·주가지수·경제지표는 다른 탭의 자리이고, 이 탭에 끌어오면 두 화면이 같은 수를
    서로 다른 날짜로 찍는다.

★★ **`USDKRW Curncy` 와 FRED `DEXKOUS` 는 다른 수다.** 실측으로 센 차이:
    겹치는 날 1,617 · 평균차 +0.26원 · 절대차 평균 1.04원 · **최대 절대차 34.84원**
    (2020-03-19) · **두 수가 똑같은 날은 1,617일 중 4일뿐**.
    게다가 신선도가 다르다 — bbg 는 2026-11-02 까지, FRED DEXKOUS 는 2026-10-23 까지
    (9영업일 차). ⇒ **섞지 않고 두 줄로 나란히** 세우고 화면이 어느 쪽인지 적는다.

★ **단위가 계열마다 다르다**(달러/배럴 · 달러/트로이온스 · 센트/파운드 · 달러/톤 ·
  센트/부셸 · 유로/MWh · 지수). 한 y축에 올리지 않는다는 규약의 자리라 **표에 단위 열**을
  두고 그림은 계열마다 제 스파크라인을 그린다. 단위는 티커 관례로 적고, 관측 범위가
  그것과 맞는지 **같이 확인했다**(예: `HG1` 211.95~680.35 ⇒ 센트/파운드, 달러/파운드가
  아니다 · `GC1` 1,477.9~5,318.4 ⇒ 달러/트로이온스).

⚠ `CL1 Comdty` 전 이력에 **음수 종가가 있다**(2020-04-20 −37.63). 변화율은 250영업일 창
  안(1일·1개월·1년)에서만 재므로 지금 쓰는 수에는 안 닿지만, 긴 창으로 넓히는 사람이
  분모 부호를 밟지 않게 적어 둔다.

── 실질실효환율은 `bis_eer.parquet` 과 **합치지 않는다** ────────────────────────
둘 다 BIS 실효환율이라는 이름을 쓰는데 실측으로 **다른 수**다:
    · 날짜 규약이 다르다 — `bis_eer` 는 **월초**(2026-09-01), bbg 는 **월말**(2026-09-30).
      그래서 (나라, 날) 로 조인하면 1,620개월 중 **4건만 붙는다**(우연히 맞은 한 달).
    · 그 한 달에서도 수준이 다르다 — 한국 85.50 대 92.73(**7.23포인트**) · 일본 −1.57 ·
      미국 +1.14 · 중국 +0.81. 바스켓·기준연도가 다르다는 뜻이다.
    ⇒ 대사가 성립하지 않으므로 **패널을 따로** 두고 둘이 다른 수라고 적는다.
      bbg 쪽은 나라가 15개(bis_eer 은 4개)이고 2026-11-02 까지 온다.

── GDP ────────────────────────────────────────────────────────────────────────
[OWNER] 「트리맵은 GDP 또는 거래량으로 해서 사이즈 가늠」. 통화 칸의 **크기**를 GDP 로
잡는다. GDP 는 `anansi` MCP 에 있고 **MCP 는 이 스크립트가 못 부른다** ⇒ 세션이 한 번
받아 `public/data/gdp.json` 에 박아 두고 이 덤프는 그 파일을 **읽기만** 한다.
파일이 없으면 트리맵을 **거래량으로 되돌리지 않고** 「GDP 를 아직 못 받았다」로 비운다 —
크기의 뜻이 조용히 바뀌면 읽는 사람이 모른다.

★ **통화 1개 = 나라 1칸**이어야 한다. `USDCNH`·`USDCNY` 가 둘 다 중국(CHN)이므로
  그대로 두면 **중국 GDP 가 두 칸으로 두 번 세어진다**(면적이 두 배가 된다).
  ⇒ 나라당 하나만 트리맵에 넣고 어느 쪽을 왜 뺐는지 `inTreemap`·`why` 에 적는다.
★ 달러(USD)는 **기준 통화라 제 변화가 없다** ⇒ 칸이 없다. 숨기는 게 아니라 정의되지 않는다.
"""
from __future__ import annotations

import datetime as dt
import json
import math
import sys
from pathlib import Path

from dump_macro_common import (
    OUTDIR, PERIOD_DAYS, ROOT, diff, iso, load, num, pct_change, range_pos, source_meta,
    stamp, write,
)

NAME = "fx_bbg"
#   ★★★ **창과 범위 창을 갈랐다 — 2026-11-23 (FICC 1단계).**
#   창을 250 에서 290 으로 늘린 까닭은 **달 끝이 열셋 필요**하기 때문이다(월간 변화 열둘).
#   250영업일은 2025-11-26 에서 시작해서 달 끝이 **열둘**이고 변화가 열하나다 — 실측.
#   ⚠ 그런데 `range_pos` 를 그 창으로 재면 「1년 범위」가 **조용히 14개월 범위**가 된다.
#     HOME 과 지금 FICC 화면의 `range.pct` 가 전부 다른 수가 되고, 화면 글자는 그대로
#     「1년」이다. ⇒ **범위는 250 에 묶어 둔다**(`RANGE_WINDOW`). 이름이 가리키는 길이와
#     재는 길이를 어긋나게 두지 않는다.
WINDOW = 290                 # 스파크라인·월간 변화 창 (영업일 · 달 끝 13개)
RANGE_WINDOW = 250           # 「1년 범위」의 창 — **늘리지 않는다**(이름이 1년이다)
MONTHS = 12                  # 월간 변화 칸 수
SQL_TABLE = "bbg_data.timeseries"

#   `dbro` 는 이 레인 밖(`03_data/collect`)에 산다. 리포를 엮지 않고 경로만 더한다.
COLLECT = ROOT / "03_data" / "collect"

#   한 트로이온스 = 31.1034768 그램. 금 대사(KRX 원/g ↔ COMEX 달러/온스)에 쓴다.
G_PER_TROY_OZ = 31.1034768


def q(sql: str, params: dict | None = None):
    """읽기 전용 질의. ⚠ `dbro.query` 는 **DataFrame** 을 돌려준다 — 리스트가 아니다.
    `if rows:` 로 쓰면 「DataFrame 의 진리값이 모호하다」로 죽는다(앞 세션이 밟았다).
    비었는지는 `.empty` 로 본다."""
    if str(COLLECT) not in sys.path:
        sys.path.insert(0, str(COLLECT))
    from dbro import query

    return query(sql, params)


# ── 계열 사전 — 전부 질의로 확인한 완전한 티커다 ────────────────────────────────

#   (티커, 이름, 단위, 소수자리). 단위는 티커 관례이고 관측 범위로 교차확인했다.
CMDTY_GROUPS = [
    {
        "id": "energy", "label": "에너지",
        "note": "TTF 는 유로/MWh 라 달러 계열과 수준을 비교할 수 없어요. 변화율로 읽으세요.",
        "rows": [
            ("CL1 Comdty", "WTI유", "달러/배럴", 2),
            ("CO1 Comdty", "Brent유", "달러/배럴", 2),
            ("NG1 Comdty", "천연가스 (헨리허브)", "달러/MMBtu", 3),
            ("TZT1 Comdty", "TTF 가스 (유럽)", "유로/MWh", 2),
        ],
    },
    {
        "id": "precious", "label": "귀금속",
        "note": "KRX 금 선물은 원/그램이라 같은 표에 두지 않았어요. 아래 대사 패널에서 환산해 맞춰 봐요.",
        "rows": [
            ("GC1 Comdty", "금 (COMEX)", "달러/트로이온스", 1),
            ("SI1 Comdty", "은 (COMEX)", "달러/트로이온스", 3),
        ],
    },
    {
        "id": "base", "label": "산업금속",
        "note": "COMEX 구리는 센트/파운드, LME 는 달러/톤이에요. 같은 구리인데 단위가 달라 수준이 안 겹쳐요.",
        "rows": [
            ("HG1 Comdty", "구리 (COMEX)", "센트/파운드", 2),
            ("LMCADS03 Comdty", "구리 (LME 3개월)", "달러/톤", 1),
            ("LMAHDS03 Comdty", "알루미늄 (LME 3개월)", "달러/톤", 1),
            ("LMNIDS03 Comdty", "니켈 (LME 3개월)", "달러/톤", 1),
            ("LMZSDS03 Comdty", "아연 (LME 3개월)", "달러/톤", 1),
            ("LMPBDS03 Comdty", "납 (LME 3개월)", "달러/톤", 1),
            ("LMSNDS03 Comdty", "주석 (LME 3개월)", "달러/톤", 1),
        ],
    },
    {
        "id": "ags", "label": "농산물",
        "note": "곡물은 센트/부셸, 면화·커피·설탕은 센트/파운드예요.",
        "rows": [
            ("C 1 Comdty", "옥수수", "센트/부셸", 2),
            ("S 1 Comdty", "대두", "센트/부셸", 2),
            ("W 1 Comdty", "밀", "센트/부셸", 2),
            ("CT1 Comdty", "면화", "센트/파운드", 2),
            ("KC1 Comdty", "커피", "센트/파운드", 2),
            ("SB1 Comdty", "설탕", "센트/파운드", 2),
        ],
    },
    {
        "id": "index", "label": "지수 · 운임",
        "note": "운임 지수는 가격이 아니라 지수예요. 수준끼리 더하거나 비교하지 않아요.",
        "rows": [
            ("BCOM Index", "BCOM 원자재지수", "지수", 2),
            ("BDIY Index", "BDI 건화물운임", "지수", 1),
            ("BIDY Index", "유조선운임", "지수", 1),
        ],
    },
]

#   달러지수 셋. **서로 다른 바스켓**이라 수준이 안 겹친다 — 셋을 한 축에 올리지 않는다.
DOLLAR = [
    ("DXY Index", "달러지수 (ICE DXY)", "지수 (1973-03=100)", 3,
     "유로 57.6% 를 비롯한 선진 6통화 바스켓이에요. 신흥국이 안 들어가요."),
    ("BBDXY Index", "달러지수 (Bloomberg BBDXY)", "지수 (2004-12=1000)", 3,
     "선진·신흥을 교역과 유동성으로 가중해요. DXY 와 바스켓이 달라 수준이 안 겹쳐요."),
]

#   통화 — (티커, 이름, 묶음, ISO3, 거꾸로 호가인가, 소수자리, 나라이름)
#   `inverse=True` 는 `XXX/USD` 호가(달러가 **분모**)다 ⇒ 수가 오르면 그 통화가 **강해진다**.
#   `inverse=False` 는 `USD/XXX` ⇒ 수가 오르면 그 통화가 **약해진다**. 색을 한 뜻으로
#   맞추려면 이 칸이 반드시 있어야 한다 — 없으면 유로가 오른 날과 원화가 오른 날이
#   같은 색으로 칠해지는데 뜻이 정반대다.
#   ★★★ **나라 다섯 — [OWNER 2026-11-09] 「다섯으로 줄이기, 국가간 관련해서 알아야하는건
#     다 이거 5개로 «일단은» 제한, 나중에 확인해보고 열지 뭐」.** 미국·한국·일본·유로존·영국.
#
#     ⚠ **다섯인데 네 줄이다.** 달러(USD)는 **기준 통화라 제 변화가 없다** — 숨기는 게
#       아니라 정의되지 않는다(아래 머리 ★에 이미 적혀 있던 사실이다). 미국은 달러지수
#       (`DTWEXBGS`, `dump_macro_fx.py`)로 선다.
#     ⚠ 앞 판은 **27줄**이었다(아시아 12 · 선진 8 · 중남미·EMEA 7). [OWNER 2026-11-04]
#       「FX 같은 거도 마찬가지고」가 그때부터 있었는데 **지켜지지 않고 있었다**(실측
#       2026-11-09). 지운 스물셋은 아래 `_지운_나라` 에 적어 둔다 — 「일단은」이라 열 수
#       있고, 열 때 티커를 다시 찾지 않게.
#     ⛔ 거르개 뒤에 숨기지 않는다. 숨긴 것은 다음 사람이 다시 꺼내 놓는다
#       (크레딧 여덟에서 같은 결정을 이미 했다 — `CLAUDE.md` 「회사채 넷은 지운다」).
#   ★★★ **USDCNH 가 돌아왔다 — [OWNER 2026-11-23 D1] 「USD/CNH 가 덤프로 돌아온다
#     (그 한 쌍만)」.** 오너 말의 「일단은」이 2026-11-09 에 적혀 있었고 그것이 풀린 자리다.
#     ⚠ **그 한 쌍만**이다 — `USDCNY`(역내)는 아래 목록에 그대로 둔다. 둘을 같이 세우면
#       중국 GDP 가 트리맵에서 두 번 세어진다(머리 ★ · `TREEMAP_PICK` 이 CNH 를 고른다).
#     ⚠ 이 줄이 없는 동안 `lib/home.ts::FX_ROWS` 가 USDCNH 를 **조용히 떨어뜨리고 있었다**
#       (실측 2026-11-23: HOME Currency 판이 여섯을 약속하고 다섯을 그렸다). 그 줄은
#       이 레인이 안 고치고, 이 덤프가 자료를 주면 저절로 여섯이 된다.
PAIRS = [
    ("USDKRW Curncy", "달러원", "아시아", "KOR", False, 2, "한국"),
    ("USDJPY Curncy", "달러엔", "아시아", "JPN", False, 2, "일본"),
    ("USDCNH Curncy", "달러위안 (역외 CNH)", "아시아", "CHN", False, 4, "중국"),
    ("EURUSD Curncy", "유로달러", "선진", None, True, 4, "유로 지역"),
    ("GBPUSD Curncy", "파운드달러", "선진", "GBR", True, 4, "영국"),
]

#   ── 교차환율 — **받은 수가 아니라 우리가 낸 수** ─────────────────────────────
#   (id, 이름, 분자 티커, 분모 티커, 배수, 단위, 소수자리)
#   원/100엔 = 달러원 ÷ 달러엔 × 100 · 원/유로 = 달러원 × 유로달러 · 원/위안 = 달러원 ÷ 달러위안
#   ★★★ **날짜 교집합에서만** 셈한다. 한쪽에만 있는 날은 버린다 — 메우면 그날 교차환율이
#     「어제 엔으로 오늘 원」이 되고, 그것이 캐논의 「기준일 다른 패널끼리 빼지 않는다」다.
#   ⚠ `inverse` 다리(EURUSD)는 **곱한다**. 나누면 부호가 뒤집힌 수가 나온다.
CROSSES = [
    ("JPYKRW", "엔원 (100엔당)", "USDKRW Curncy", "USDJPY Curncy", 100.0, "원/100엔", 2),
    ("EURKRW", "유로원", "USDKRW Curncy", "EURUSD Curncy", None, "원/유로", 2),
    ("CNHKRW", "위안원", "USDKRW Curncy", "USDCNH Curncy", None, "원/위안", 2),
]
#   곱하는 다리(`XXX/USD` 호가) — 나누는 것이 아니다.
CROSS_MULTIPLY = {"EURUSD Curncy"}

#   지운 스물둘 — **되돌릴 때 읽는 목록**이다(오너 말의 「일단은」). 티커·호가 방향·
#   소수자리를 그대로 남긴다. 되살리려면 위 `PAIRS` 에 옮겨 붙이면 된다.
_지운_나라 = [
    ("USDCNY Curncy", "달러위안 (역내 CNY)", "아시아", "CHN", False, 4, "중국"),
    ("USDTWD Curncy", "달러대만", "아시아", "TWN", False, 3, "대만"),
    ("USDHKD Curncy", "달러홍콩", "아시아", "HKG", False, 4, "홍콩"),
    ("USDSGD Curncy", "달러싱가포르", "아시아", "SGP", False, 4, "싱가포르"),
    ("USDINR Curncy", "달러인도", "아시아", "IND", False, 3, "인도"),
    ("USDIDR Curncy", "달러인도네시아", "아시아", "IDN", False, 1, "인도네시아"),
    ("USDMYR Curncy", "달러말레이시아", "아시아", "MYS", False, 4, "말레이시아"),
    ("USDPHP Curncy", "달러필리핀", "아시아", "PHL", False, 3, "필리핀"),
    ("USDTHB Curncy", "달러태국", "아시아", "THA", False, 3, "태국"),
    ("AUDUSD Curncy", "호주달러", "선진", "AUS", True, 4, "호주"),
    ("NZDUSD Curncy", "뉴질랜드달러", "선진", "NZL", True, 4, "뉴질랜드"),
    ("USDCAD Curncy", "달러캐나다", "선진", "CAN", False, 4, "캐나다"),
    ("USDCHF Curncy", "달러스위스", "선진", "CHE", False, 4, "스위스"),
    ("USDSEK Curncy", "달러스웨덴", "선진", "SWE", False, 4, "스웨덴"),
    ("USDNOK Curncy", "달러노르웨이", "선진", "NOR", False, 4, "노르웨이"),
    ("USDBRL Curncy", "달러브라질", "중남미 · EMEA", "BRA", False, 4, "브라질"),
    ("USDMXN Curncy", "달러멕시코", "중남미 · EMEA", "MEX", False, 4, "멕시코"),
    ("USDCLP Curncy", "달러칠레", "중남미 · EMEA", "CHL", False, 2, "칠레"),
    ("USDZAR Curncy", "달러남아공", "중남미 · EMEA", "ZAF", False, 4, "남아프리카공화국"),
    ("USDTRY Curncy", "달러튀르키예", "중남미 · EMEA", "TUR", False, 4, "튀르키예"),
    ("USDPLN Curncy", "달러폴란드", "중남미 · EMEA", "POL", False, 4, "폴란드"),
    ("USDHUF Curncy", "달러헝가리", "중남미 · EMEA", "HUN", False, 2, "헝가리"),
]
#   ⚠ 「중남미 · EMEA」를 뺐다 — 나라 다섯에 그 묶음이 없다. 빈 묶음 머리를 세우면
#     「자료가 안 온다」로 읽힌다(캐논: 「0」과 「아직 못 잰다」를 섞지 않는다).
PAIR_GROUP_ORDER = ["아시아", "선진"]

#   한 나라에 통화 호가가 둘일 때 트리맵에 세울 쪽. 둘을 다 세우면 그 나라 GDP 가
#   두 번 세어져 **면적이 두 배**가 된다.
TREEMAP_PICK = {
    "CHN": ("USDCNH Curncy",
            "중국은 역외(CNH)·역내(CNY) 호가가 둘인데 나라는 하나예요. "
            "관측이 더 긴 역외(1,782일 대 1,661일)를 칸으로 세우고 역내는 표에만 둬요."),
}

#   실질실효환율 15 — `BISB??R Index`. 월말 관측이다.
#   ★ **나라 다섯** [OWNER 2026-11-09]. 앞 판은 열다섯이었다.
#   ⚠ 실효환율은 달러도 **제 줄이 있다**(교역가중이라 기준 통화가 아니다) ⇒ **다섯 줄**이다.
#     통화 표는 넷인데 여기는 다섯인 것이 정상이다 — 두 표가 세는 것이 다르다.
REER = [
    ("BISBKRR Index", "한국", "KOR"), ("BISBJPR Index", "일본", "JPN"),
    ("BISBUSR Index", "미국", "USA"), ("BISBEUR Index", "유로존", None),
    ("BISBGBR Index", "영국", "GBR"),
]

#   지운 열 — 되돌릴 때 읽는 목록(오너 말의 「일단은」).
_지운_실효환율 = [
    ("BISBCNR Index", "중국", "CHN"), ("BISBTWR Index", "대만", "TWN"),
    ("BISBSGR Index", "싱가포르", "SGP"), ("BISBINR Index", "인도", "IND"),
    ("BISBIDR Index", "인도네시아", "IDN"), ("BISBTHR Index", "태국", "THA"),
    ("BISBAUR Index", "호주", "AUS"), ("BISBCAR Index", "캐나다", "CAN"),
    ("BISBBRR Index", "브라질", "BRA"), ("BISBMXR Index", "멕시코", "MEX"),
]

#   원자재 → 기대인플레. 유가 쪽은 bbg, 기대인플레 쪽은 `store_clean/fred.parquet`.
BEI = [("T5YIE", "5년 기대인플레"), ("T10YIE", "10년 기대인플레")]
OIL = [("CL1 Comdty", "WTI유"), ("CO1 Comdty", "Brent유")]


# ── 읽기 ────────────────────────────────────────────────────────────────────────

def fetch(tickers: list[str]):
    """`PX_LAST` 만. 티커를 파라미터로 묶어 넣는다 — 글자 이어붙이기를 하지 않는다."""
    names = {f"t{i}": t for i, t in enumerate(tickers)}
    holes = ", ".join(f":{k}" for k in names)
    sql = (f"SELECT trade_date, ticker, value FROM {SQL_TABLE} "
           f"WHERE field = 'PX_LAST' AND ticker IN ({holes}) "
           f"ORDER BY ticker, trade_date")
    return q(sql, names)


def series_of(df, ticker: str, digits: int) -> list[dict]:
    """한 티커의 전 이력 → `[{t, v}]`. 값이 빈 행은 **버린다**(0 이 아니라 없는 것)."""
    g = df[(df["ticker"] == ticker) & df["value"].notna()]
    return [{"t": iso(t), "v": num(v, digits)} for t, v in zip(g["trade_date"], g["value"])]


def sql_meta(name: str, file: str, rows: int, mn: str, mx: str, today: str,
             cadence: str, note: str) -> dict:
    """`source_meta` 와 **같은 모양**. parquet 이 아니라 SQL 이라 행수·기간을 질의로 받는다.
    신선도 문턱은 `PERIOD_DAYS` 를 그대로 쓴다 — 두 길이 다른 판정을 하면 같은 화면에서
    한 패널은 「최신」이고 옆 패널은 「낡음」이 된다."""
    age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(mx)).days if mx else None
    p = PERIOD_DAYS[cadence]
    level = "current"
    if age is None or age > 2 * p:
        level = "stale"
    elif age > p:
        level = "behind"
    return {"id": name, "file": file, "rows": int(rows), "min": mn, "max": mx,
            "cadence": cadence, "ageDays": age, "level": level, "note": note}


def shared_calendar(serieses: list[list[dict]]) -> list[str]:
    """줄들이 **다 값을 가진 날**만. 닻은 여기서 고른다.

    ★★★ **왜 필요한가 — 2026-11-24 에 터진 자리다.**
      닻을 `ts[-251]` 처럼 **행 번호**로 잡으면, 줄마다 거래 달력이 달라서 같은 「1Y」가
      서로 다른 날을 가리킨다. 실측: 251행 전이 통안(한국 달력) **2025-11-13** · 미 국채
      (미국 달력) **2025-12-05** · KOFR **2025-12-08** — 3주가 벌어진다.
      1D·1W·1M 은 최근 날짜가 우연히 겹쳐서 맞았고 **1Y 만 틀렸다**. 그래서 「대체로
      맞는데 한 칸만 틀린」 모양이었고, 그게 제일 안 보이는 결함이다.
    ⇒ 파생 줄(교차·스프레드)과 그 다리가 **같은 날**을 봐야 `교차 = 다리의 차`가 산다.
      이것은 CLAUDE.md 의 「기준일이 다른 패널끼리 빼지 않는다」를 **한 줄 안으로** 옮긴 것이다.
    ⚠ 교집합이라 날이 준다 — 블록마다 **251일과 달 끝 13개를 덮는지** 게이트가 센다
      (실측 2026-11-24: 커머디티 277일 · 환율 278일 · 달 끝 14개로 둘 다 넉넉하다).
    """
    sets = [{p["t"] for p in ts if p["v"] is not None} for ts in serieses if ts]
    if not sets:
        return []
    return sorted(set.intersection(*sets))


def month_anchors(ts: list[dict], cal: list[str] | None = None) -> list[dict]:
    """달마다 **그 달의 마지막 관측**. 달 끝을 달력으로 짓지 않는다 — 장이 안 선 날이 있다.

    ⚠ 마지막 달은 **아직 안 끝났다**(오늘이 11-23 이면 11월 닻은 11-20 이다). 그 사실을
      `partial` 로 적는다 — 적지 않으면 「11월 월간 변화」가 달을 다 센 수처럼 읽힌다.
    """
    days = ts if cal is None else [p for p in ts if p["t"] in set(cal)]
    by: dict[str, dict] = {}
    for p in days:
        if p["v"] is None:
            continue
        by[p["t"][:7]] = p
    return [{"m": m, **by[m]} for m in sorted(by)]


def monthly_changes(ts: list[dict], months: int = MONTHS,
                    cal: list[str] | None = None) -> list[dict]:
    """달 끝끼리의 변화(%) **마지막 열둘**. 닻이 열셋 있어야 변화가 열둘이다.

    ★ 두 닻은 **같은 계열**이라 기준일 섞임이 없다(캐논: 다른 기준일끼리 빼지 않는다).
      그래서 여기서 셈해도 되고, 화면이 셈하지 않는다.
    """
    anchors = month_anchors(ts, cal)
    if len(anchors) < 2:
        return []
    last_month = anchors[-1]["m"]
    out = []
    for prev, cur in zip(anchors, anchors[1:]):
        out.append({
            "m": cur["m"],
            "pct": pct_change(cur["v"], prev["v"]),
            "at": cur["t"],
            #   끝 달은 달을 다 못 센다. 그 한 칸만 참이다.
            "partial": cur["m"] == last_month,
        })
    return out[-months:]


def prev_year_end(ts: list[dict], asof: str) -> tuple[str | None, float | None]:
    """**전년의 마지막 관측** — (날짜, 값). 없으면 `(None, None)`.

    ★★★ **전년 말은 12-31 이 아니다.** 12-31 은 휴장일 수 있고, 계열마다 그 해의 마지막
      거래일이 다르다(실측 2026-11-30: WTI 의 2025-12 닻이 **2025-12-24** 다). 그래서
      「12월 31일을 찾는다」가 아니라 **「올해 1월 1일보다 앞인 마지막 관측」**을 찾는다.
    ⚠ `None` 은 **0 이 아니다** — 전년에 이력이 없는 계열(올해 상장)은 YTD 가 **없다**.
    ⚠ 값이 `None` 인 관측은 건너뛴다(창고에 빈 날이 있다).
    """
    year = asof[:4]
    for x in reversed(ts):
        if x["t"][:4] < year and x["v"] is not None:
            return x["t"], x["v"]
    return None, None


def row_of(ts: list[dict], label: str, ticker: str, unit: str,
           cal: list[str] | None = None) -> dict:
    """계열 하나 → 화면 한 줄.

    변화를 **두 모양**으로 낸다. 쓰는 자리가 다르기 때문이다:
      `chg*`  **%**. 표의 열이 쓴다 — 한 표에 달러/배럴과 달러/톤이 섞여 있어서
              수준 차로는 열을 세울 수 없다.
      `abs*`  **그 계열의 단위 그대로**(원·달러·지수 포인트). 머리의 큰 수가 쓴다 —
              「달러원이 12.55원 올랐다」가 데스크의 읽기이고 「0.94% 올랐다」가 아니다.
    둘을 한 칸에 섞지 않는다. 섞으면 어느 수인지 화면이 말하지 않게 된다."""
    empty = {"id": ticker, "label": label, "ticker": ticker, "unit": unit,
             "asof": None, "from": "", "obs": 0, "now": None,
             "chg1d": None, "chg1w": None, "chg1m": None, "chg1y": None,
             "ytd": None, "ytdAt": None,
             "abs1d": None, "abs1w": None, "abs1m": None, "range": None,
             "anchors": None, "monthly": [], "series": []}
    if not ts:
        return empty
    hist = ts[-WINDOW:]
    #   ★★★ **닻은 «날짜»다.** `cal` 을 받으면 그 달력의 날로 잡고, 안 받으면 제 달력의
    #     행 번호로 잡는다(뒤쪽 호환 — 실효환율처럼 파생이 없는 줄). 까닭은
    #     `shared_calendar` 머리말: 행 번호로 잡으면 1Y 가 줄마다 3주씩 어긋난다.
    anchor = cal if cal else [p["t"] for p in ts if p["v"] is not None]
    at = {p["t"]: p["v"] for p in ts if p["v"] is not None}

    def back(n: int):
        """닻에서 `n`번째 전의 값. 닻이 모자라면 **없는 것**이다(0 이 아니다)."""
        return at.get(anchor[-n]) if len(anchor) >= n else None

    now = back(1)
    prev = back(2)
    #   1주 = **5영업일 전**이다(달력 7일이 아니다 — 주말에 값이 없다). 1달이 `-22`
    #   (21영업일 전)인 것과 같은 셈법이고, `credit_curve` 의 `d5Bp` 와도 같은 자다.
    prev_w = back(6)
    prev_m = back(22)

    #   ── 「0 이다」인가 「아직 안 찍혔다」인가 ────────────────────────────────────
    #   ★★★ 실측(2026-11-03): 2026-11-02 은 월요일이고 직전 거래일이 금요일(10-30)인데
    #       `BDIY`·`BIDY`·`USDBRL`·`USDPHP` 네 계열이 **금요일 값과 한 자리도 안 다르다**.
    #       같은 날 `BCOM` 은 143.69 → 138.03 으로 움직였다 ⇒ 창고 전체가 끌어온 게 아니라
    #       **계열마다 다르다**(그 시장이 아직 안 열렸거나 스냅샷이 공표보다 일렀다).
    #       그러면 화면의 「전 영업일 0.00」이 「안 움직였다」로 읽히는데 그게 아니다.
    #   ⚠ 자료만으로는 **끌어온 값인지 참으로 안 움직인 값인지 가를 수 없다.** 페그된
    #     `USDHKD` 는 참으로 안 움직이는 날이 많다(중복 5.3%). 그래서 **까닭을 적지 않고**
    #     ① 직전과 같은 값인가 ② 이 계열이 평소 얼마나 그런가 **둘을 수로** 넘긴다.
    #     읽는 사람이 「평소 0.4% 인데 오늘 같다」와 「평소 5% 인데 오늘 같다」를 가른다.
    vals = [x["v"] for x in hist if x["v"] is not None]
    same = sum(1 for a, b in zip(vals, vals[1:]) if a == b)
    #   ★ 「1년 범위」는 **250영업일**로만 잰다 — 창을 늘려도 이 수는 안 움직인다(머리 ★★★).
    range_vals = [x["v"] for x in ts[-RANGE_WINDOW:] if x["v"] is not None]
    #   ⚠ **전 이력(`ts`)에서** 찾는다 — 화면에 실리는 `hist` 는 창이라 어떤 달에는
    #     전년 말이 빠진다(그러면 YTD 가 달마다 있다 없다 한다).
    _ytd_at, _ytd_v = prev_year_end(ts, ts[-1]["t"])
    return {
        "id": ticker, "label": label, "ticker": ticker, "unit": unit,
        "asof": ts[-1]["t"], "from": ts[0]["t"], "obs": len(ts), "now": now,
        "chg1d": pct_change(now, prev),
        "chg1w": pct_change(now, prev_w),
        "chg1m": pct_change(now, prev_m),
        "chg1y": pct_change(now, back(251)),
        #   ★ **연초 대비** — 전년 마지막 «거래일» 종가 대비. 닻 날짜를 같이 싣는다
        #     (위 `prev_year_end` 머리말: 12-31 이 아니고 계열마다 다르다).
        "ytd": pct_change(now, _ytd_v),
        "ytdAt": _ytd_at,
        "abs1d": diff(now, prev, 4),
        "abs1w": diff(now, prev_w, 4),
        "abs1m": diff(now, prev_m, 4),
        "prevAt": anchor[-2] if len(anchor) >= 2 else None,
        "prevWAt": anchor[-6] if len(anchor) >= 6 else None,
        #   ★ **닻 날짜를 싣는다** — 「무엇과 견준 수인가」를 화면과 자가 읽을 수 있어야
        #     한다. 이 네 날짜가 한 블록 안에서 **모든 줄에 같아야** 파생이 산다.
        "anchors": {"d1": anchor[-2] if len(anchor) >= 2 else None,
                    "d1w": anchor[-6] if len(anchor) >= 6 else None,
                    "d1m": anchor[-22] if len(anchor) >= 22 else None,
                    "d1y": anchor[-251] if len(anchor) >= 251 else None},
        "repeatOfPrev": None if prev is None else bool(now == prev),
        "repeatRate": round(same / len(vals[1:]), 4) if len(vals) > 1 else None,
        "range": range_pos(range_vals, now),
        "rangeWindow": RANGE_WINDOW,
        "monthly": monthly_changes(ts, cal=cal),
        "series": hist,
    }


#   이 문턱 밑에서 「오늘 직전과 같다」면 평소와 다른 날이라는 뜻이다. 문턱 자체가 판정은
#   아니다 — 화면은 비율을 **수로** 같이 보이고 사람이 읽는다.
REPEAT_RARE = 0.10


def repeat_watch(rows: list[dict], asof: str | None) -> dict:
    """직전과 값이 같은 계열 모음. **「끌어왔다」고 단정하지 않는다** — 평소 비율을 같이 낸다."""
    same = [r for r in rows if r.get("repeatOfPrev")]
    rare = [r for r in same if (r.get("repeatRate") or 0) < REPEAT_RARE]
    return {
        "asof": asof,
        "checked": len(rows),
        "sameAsPrev": len(same),
        "rare": [{"label": r["label"], "ticker": r["ticker"], "asof": r["asof"],
                  "prevAt": r["prevAt"], "now": r["now"],
                  "repeatRate": r["repeatRate"]} for r in
                 sorted(rare, key=lambda x: x.get("repeatRate") or 0)],
        "rareThreshold": REPEAT_RARE,
        "why": ("직전 거래일과 값이 한 자리도 안 다른 계열이에요. 자료만으로는 끌어온 "
                "값인지 참으로 안 움직인 값인지 못 갈라요 — 그래서 까닭을 안 적고 "
                "「이 계열이 평소 얼마나 그런가」를 같이 적습니다. 평소 비율이 낮은데 "
                "오늘 같다면 그 시장이 아직 안 열렸거나 스냅샷이 공표보다 일렀을 "
                "가능성이 큽니다. 페그된 달러홍콩처럼 평소에도 자주 같은 계열은 참으로 "
                "안 움직인 거예요. 어느 쪽이든 그 칸의 0.00 을 「안 움직였다」로 읽지 "
                "마세요."),
    }


# ── 블록 ────────────────────────────────────────────────────────────────────────

def commodity_block(df, today: str) -> dict:
    #   ★★★ **두 바퀴를 돈다** — 먼저 전부 읽어 **공유 달력**을 짓고, 그 달력으로 줄을
    #     세운다. 한 바퀴로는 못 한다: 닻을 고르려면 **다른 줄들이 어느 날 서 있는지**를
    #     먼저 알아야 하기 때문이다(`shared_calendar` 머리말).
    series: dict[str, list[dict]] = {}
    for spec in CMDTY_GROUPS:
        for ticker, _l, _u, digits in spec["rows"]:
            series[ticker] = series_of(df, ticker, digits)
    cal = shared_calendar([series[t] for t in series])

    groups = []
    asofs: list[str] = []
    for spec in CMDTY_GROUPS:
        rows = []
        for ticker, label, unit, digits in spec["rows"]:
            r = row_of(series[ticker], label, ticker, unit, cal=cal)
            r["digits"] = digits
            rows.append(r)
            if r["asof"]:
                asofs.append(r["asof"])
        groups.append({"id": spec["id"], "label": spec["label"], "note": spec["note"],
                       "rows": rows})
    drawn = sum(len(g["rows"]) for g in groups)
    asof = max(asofs) if asofs else None
    return {
        "asof": asof,
        "from": min(r["from"] for g in groups for r in g["rows"] if r["from"]) or "",
        "series": drawn,
        "window": WINDOW,
        #   닻을 고른 달력 — 몇 날이 공통인가. 게이트가 이 수를 센다.
        "calendarDays": len(cal),
        "groups": groups,
        "repeats": repeat_watch([r for g in groups for r in g["rows"]], asof),
        "negativeHistory": [
            {"ticker": "CL1 Comdty", "date": "2020-04-20", "note":
             "전 이력에 음수 종가가 있어요(2020-04-20). 변화율은 250영업일 창 안에서만 "
             "재니까 지금 쓰는 수에는 안 닿지만, 창을 넓히면 분모 부호를 밟아요."},
        ],
    }


def fx_calendar(df) -> list[str]:
    """환율 블록(통화쌍 + 달러지수 + 교차 셋)이 **같이 서는 날**.

    ★★★ 교차 줄과 그 다리가 **같은 날**을 봐야 「교차 = 다리로 낸 수」가 산다.
      실측 2026-11-24: 닻을 행 번호로 잡았더니 1Y 가 달러원 **2025-11-20** · 달러엔
      **2025-12-05** 로 갈려 있었다(2주).
    ⚠ `krw_block` 의 뉴욕 종가(FRED `DEXKOUS`)는 **안 넣는다** — 주 1회만 받아서
      교집합을 한 달 넘게 깎는다. 저 줄은 FICC 표에 안 서고 `fxHeadlines` 만 쓴다.
    """
    legs = {t for c in CROSSES for t in (c[2], c[3])}
    tickers = [p[0] for p in PAIRS] + [d[0] for d in DOLLAR] + sorted(legs)
    return shared_calendar([series_of(df, t, 10) for t in dict.fromkeys(tickers)])


def dollar_block(df, today: str, cal: list[str] | None = None) -> list[dict]:
    out = []
    for ticker, label, unit, digits, note in DOLLAR:
        r = row_of(series_of(df, ticker, digits), label, ticker, unit, cal=cal)
        r["note"] = note
        r["source"] = f"bbg {ticker}"
        out.append(r)
    return out


def crosses_block(df, cal: list[str] | None = None) -> list[dict]:
    """교차환율 셋 — **날짜 교집합에서 날마다 다시 셈한다.**

    ★ 변화율을 **두 변화율의 차로 어림하지 않는다.** 다시 셈한 계열에서 `row_of` 가
      제 손으로 뽑는다 — 그래야 1D·1W·1M·1Y·범위·월간이 전부 **한 자**에서 나온다.
    ⚠ 두 다리의 `asof` 가 다를 수 있다(엔은 왔고 원은 안 온 날). 교집합의 마지막 날이
      이 줄의 `asof` 이고, 다리의 날짜도 같이 적는다 — 화면이 「무엇으로 냈나」를 말한다.
    """
    out = []
    for cid, label, a_t, b_t, mult, unit, digits in CROSSES:
        a = {p["t"]: p["v"] for p in series_of(df, a_t, 10) if p["v"] is not None}
        b = {p["t"]: p["v"] for p in series_of(df, b_t, 10) if p["v"] is not None}
        both = sorted(set(a) & set(b))
        ts: list[dict] = []
        for d in both:
            if b[d] == 0:
                continue          # 0 으로 나누지 않는다 — 못 잰 날이다(무한이 아니다)
            v = a[d] * b[d] if b_t in CROSS_MULTIPLY else a[d] / b[d]
            ts.append({"t": d, "v": num(v * (mult or 1.0), digits)})
        r = row_of(ts, label, cid, unit, cal=cal)
        r["digits"] = digits
        r["derived"] = True
        r["legs"] = [
            {"ticker": a_t, "asof": max(a) if a else None, "obs": len(a)},
            {"ticker": b_t, "asof": max(b) if b else None, "obs": len(b)},
        ]
        r["source"] = (f"bbg {a_t} {'x' if b_t in CROSS_MULTIPLY else '/'} {b_t}"
                       + (f" x {mult:g}" if mult else ""))
        r["note"] = ("받은 수가 아니라 우리가 낸 수예요. 두 계열이 **같은 날** 있는 "
                     "날만 셈하고, 한쪽만 있는 날은 버려요.")
        r["overlapDays"] = len(both)
        out.append(r)
    return out


def ccy_change(now: float | None, then: float | None, inverse: bool) -> float | None:
    """**달러 대비 그 통화**의 변화율(%). 호가 방향을 한 뜻으로 맞추는 자리다.

    `XXX/USD`(inverse) 는 수가 오르면 그 통화가 강해진다 ⇒ 그대로.
    `USD/XXX` 는 수가 오르면 그 통화가 약해진다 ⇒ **분자·분모를 뒤집는다.**
    (`-pct_change` 로 어림하지 않는다 — 큰 움직임에서 어긋난다. 10% 약세는
     `1/1.1-1 = -9.09%` 이고 `-10%` 가 아니다.)"""
    if inverse:
        return pct_change(now, then)
    return pct_change(then, now)


def pairs_block(df, gdp: dict | None, cal: list[str] | None = None) -> dict:
    by_country: dict[str, list[str]] = {}
    for ticker, _l, _g, iso3, *_rest in PAIRS:
        if iso3:
            by_country.setdefault(iso3, []).append(ticker)

    rows = []
    matched, unmatched = 0, []
    gdp_rows = (gdp or {}).get("rows", {})
    for ticker, label, group, iso3, inverse, digits, country in PAIRS:
        ts = series_of(df, ticker, digits)
        r = row_of(ts, label, ticker,
                   "통화/달러" if inverse else "달러당 현지통화", cal=cal)
        r["group"] = group
        r["country"] = country
        r["iso3"] = iso3
        r["inverse"] = inverse
        r["digits"] = digits
        #   호가 방향을 맞춘 「달러 대비 통화」 변화. 트리맵 색이 이걸 읽는다.
        #   ★ 여기도 **닻은 날짜**다 — 색 사다리(`colorLadder`)가 이 수들의 분위를 재므로
        #     줄마다 다른 날을 보면 사다리가 섞인 창을 재게 된다.
        at = {x["t"]: x["v"] for x in ts if x["v"] is not None}
        anchor = cal if cal else sorted(at)
        pick = (lambda n: at.get(anchor[-n]) if len(anchor) >= n else None)
        r["ccy1d"] = ccy_change(pick(1), pick(2), inverse)
        r["ccy1m"] = ccy_change(pick(1), pick(22), inverse)
        r["ccy1y"] = ccy_change(pick(1), pick(251), inverse)

        #   GDP 붙이기. **없으면 비운다** — 0 으로 메우면 면적 0 짜리 칸이 되는데
        #   그건 「경제가 없는 나라」로 읽힌다.
        #   ★ 단위 환산은 **여기 한 곳**이다. `gdp.json` 은 원천 단위(백만달러)를 그대로
        #     들고 있고 `scaleToUsd` 를 곱하는 자리가 이 줄뿐이다.
        g = gdp_rows.get(iso3) if iso3 else None
        scale = (gdp or {}).get("scaleToUsd", 1)
        r["gdpUsd"] = num(g["valueMn"] * scale, 0) if g else None
        r["gdpYear"] = (gdp or {}).get("year") if g else None
        r["gdpName"] = g.get("name") if g else None

        #   트리맵에 서는가. 나라당 하나다.
        pick = TREEMAP_PICK.get(iso3 or "")
        if not iso3:
            #   추측이 아니라 **실측**이다 — `EMU`·`Euro area` 둘을 같이 물어 봤고 둘 다
            #   `missing_countries` 로 돌아왔다(`gdp.json::euroArea`).
            r["inTreemap"] = False
            r["why"] = ("GMD 에 유로 지역 집계 칸이 없어요. EMU 와 Euro area 둘을 같이 "
                        "물어 봤고 둘 다 없는 나라로 돌아왔어요. 회원국 GDP 를 더해 만들 "
                        "수는 있지만 회원 명단을 우리가 고르는 일이 되니까 오너 결정으로 "
                        "남겨 뒀어요.")
        elif not g:
            r["inTreemap"] = False
            r["why"] = f"GDP 를 못 맞췄어요 (ISO3 {iso3})."
        elif pick and pick[0] != ticker:
            r["inTreemap"] = False
            r["why"] = pick[1]
        elif len(by_country.get(iso3, [])) > 1 and not pick:
            r["inTreemap"] = False
            r["why"] = f"{iso3} 에 통화 호가가 둘인데 어느 쪽을 세울지 안 정했어요."
        else:
            r["inTreemap"] = True
            r["why"] = ""

        if iso3 and g:
            matched += 1
        else:
            unmatched.append({"ticker": ticker, "label": label, "country": country,
                              "iso3": iso3, "reason": r["why"]})
        rows.append(r)

    #   ISO3 를 줬는데 GDP 쪽에 없던 코드 — 「우리 표기가 안 맞은 것」과
    #   「GDP 원천에 그 나라가 아예 없는 것」을 가른다. 둘을 「못 맞춤」 한 글자로 덮으면
    #   고칠 자리를 모른다(앞은 우리 지도를 고치고 뒤는 원천을 바꿔야 한다).
    asked = sorted({p[3] for p in PAIRS if p[3]})
    missing_in_gdp = [i for i in asked if i not in gdp_rows]

    #   묶음 순서 안에서는 **적어 둔 순서**를 지킨다. 관측 수로 줄을 세웠더니 원화가
    #   엔(1,784행) 뒤로 밀렸다 — 이 데스크의 화면에서 원화가 둘째 줄이면 안 된다.
    #   「긴 계열이 먼저」는 자료의 순서이고 데스크의 순서가 아니다.
    seq = {p[0]: i for i, p in enumerate(PAIRS)}
    ordered = sorted(rows, key=lambda r: (PAIR_GROUP_ORDER.index(r["group"]), seq[r["ticker"]]))

    #   ── 색계단 ──────────────────────────────────────────────────────────────
    #   [프런트 규약 2026-11-03] 「히트맵은 **한 색계단**이다 — 축이 달라도 색이 같아야
    #   사람이 두 화면을 같은 눈으로 읽는다」.
    #   트리맵이 제 안의 최대값으로 자를 잡으면 **같은 0.5% 가 날마다·화면마다 다른 농도**로
    #   칠해진다(조용한 거짓말이다 — 색이 어제와 다른데 수는 같다).
    #   ⇒ 자를 **자료로 못 박는다.** 정의: 27통화 × 최근 250영업일의 |일간 통화 변화|
    #     **95분위**. 한 통화의 폭락이 자를 잡지 않고, 날마다 거의 안 바뀐다.
    pool: list[float] = []
    for r in rows:
        ts = [x["v"] for x in r["series"]]
        inv = r["inverse"]
        for a, b in zip(ts, ts[1:]):
            c = ccy_change(b, a, inv)
            if c is not None:
                pool.append(abs(c))
    ladder = None
    if pool:
        pool.sort()
        #   선형보간 없이 자리만 집는다 — 자는 소수 둘째 자리까지면 충분하다.
        ladder = round(pool[min(len(pool) - 1, int(0.95 * len(pool)))], 2)

    return {
        "rows": ordered,
        "groupOrder": PAIR_GROUP_ORDER,
        "repeats": repeat_watch(ordered, max((r["asof"] for r in ordered if r["asof"]),
                                             default=None)),
        "colorLadder": {
            "max": ladder,
            "unit": "%",
            "def": ("27통화 x 최근 250영업일의 |달러 대비 통화 일간 변화| 95분위예요. "
                    "트리맵이 제 안의 최대값으로 자를 잡으면 같은 0.5% 가 날마다 다른 "
                    "농도로 칠해져서, 자를 자료로 못 박았어요. 이 자를 넘는 칸은 가장 "
                    "진한 농도에서 멈춰요 — 넘었다는 사실은 칸에 적힌 수가 말해요."),
            "n": len(pool),
        },
        "gdpMatch": {
            "pairs": len(PAIRS),
            "matched": matched,
            "unmatched": unmatched,
            "iso3Asked": len(asked),
            "iso3MissingInGdp": missing_in_gdp,
            "inTreemap": sum(1 for r in rows if r["inTreemap"]),
            "note": ("칸 크기는 GDP, 색은 달러 대비 통화 변화예요. 못 맞춘 통화는 빼지 않고 "
                     "아래에 까닭과 함께 세어 뒀어요. 달러는 기준 통화라서 제 변화가 "
                     "정의되지 않아 칸이 없어요."),
        },
    }


def steps(ts: list[dict]) -> list[dict]:
    """**이어진 같은 값을 하나로 접는다**, 그 값이 처음 선 날을 들고.

    ★★★ 이 함수가 있는 까닭은 내가 틀린 수를 화면에 세웠기 때문이다. 실효환율을 「월말
        관측」으로 읽고 「한 칸 전 = 전월」이라고 셌는데, **창고가 그렇게 생기지 않았다.**
        실측(2026-11-03): `BISBKRR Index` 135행 중 **값이 바뀐 자리는 81곳**뿐이고
        같은 값이 최대 **25행** 이어진다. 2026-06-30 까지는 진짜 월말 한 줄씩인데
        2026-08 부터 수집기가 **영업일마다 찍으면서 마지막 공표값을 끌고 온다.**
        그래서 한 칸 전이 「전월」이 아니라 「어제」가 되고, 92.73 이 여드레 이어진 탓에
        화면 머리의 전월 변화가 **정확히 0.0 으로 섰다** — 캐논이 금지한 바로 그것,
        「0」과 「아직 안 바뀌었다」를 섞은 수다.

    ⚠ 되돌아보기: 값이 진짜로 한 달 내내 그대로인 달이 있으면 그 달도 같이 접힌다.
      소수 둘째 자리까지 완전히 같아야 하므로 드물지만 **없다고는 못 한다.** 접기 전후
      행수를 같이 넘겨서 화면이 둘을 다 적을 수 있게 둔다.

    ⚠ 범위: 이 접기는 **실효환율에만** 쓴다. 환율·원자재는 날마다 호가가 서는 자료라
      같은 값이 이어지면 그건 참으로 안 움직인 것이다(실측: 페그된 `USDHKD Curncy` 가
      중복 5.3%로 가장 높고 나머지는 전부 그 밑 — 끌고 온 값이 아니다).
    """
    out: list[dict] = []
    for p in ts:
        if not out or out[-1]["v"] != p["v"]:
            out.append(p)
    return out


def reer_block(df, today: str) -> dict:
    rows = []
    raw_total = 0
    for ticker, label, iso3 in REER:
        ts = series_of(df, ticker, 2)
        lv = steps(ts)
        raw_total += len(ts)
        r = row_of(lv, label, ticker, "지수")
        r["iso3"] = iso3
        #   ★ 「전월」이라고 부르지 않는다 — 최근 계단이 06-30 → 08-20 → 09-17 → 10-22 라
        #     달 경계가 아니다. **직전 공표**가 맞는 이름이고, 그 수준이 언제부터 섰는지를
        #     같이 넘긴다.
        vals = [x["v"] for x in lv]
        r["chgPrev"] = pct_change(vals[-1], vals[-2]) if len(vals) >= 2 else None
        r["absPrev"] = diff(vals[-1], vals[-2], 2) if len(vals) >= 2 else None
        r["chg1y"] = pct_change(vals[-1], vals[-13]) if len(vals) >= 13 else None
        r["levelSince"] = lv[-1]["t"] if lv else None
        r["prevSince"] = lv[-2]["t"] if len(lv) >= 2 else None
        r["rawRows"] = len(ts)
        #   창고가 마지막으로 이 계열을 찍은 날. 「값이 바뀐 날」과 다르다.
        r["seenAt"] = ts[-1]["t"] if ts else None
        #   일별 변화도 1개월 변화도 **없는 수**다. 0 으로 두면 「안 움직였다」로 읽힌다.
        r["chg1d"] = None
        r["abs1d"] = None
        r["chg1m"] = None
        r["abs1m"] = None
        rows.append(r)
    rows.sort(key=lambda r: -(r["obs"] or 0))
    return {
        #   「언제 것이냐」가 둘이다: 창고가 마지막으로 찍은 날과 그 수준이 선 날.
        "asof": max((r["seenAt"] for r in rows if r["seenAt"]), default=None),
        "levelAsof": max((r["levelSince"] for r in rows if r["levelSince"]), default=None),
        "rows": rows,
        "rawRows": raw_total,
        "levels": sum(r["obs"] for r in rows),
        "note": ("창고가 영업일마다 찍으면서 마지막 공표값을 끌고 와요 — 그래서 한 칸 전이 "
                 "전월이 아니라 어제예요. 실측으로 한국은 135행 중 값이 바뀐 자리가 81곳 "
                 "뿐이고 같은 값이 최대 25행 이어져요(92.73 이 2026-10-22 부터 여드레). "
                 "이걸 그냥 세면 전월 변화가 정확히 0.0 으로 서는데 그건 안 움직인 게 "
                 "아니라 같은 관측을 두 번 센 거예요. 그래서 이어진 같은 값을 하나로 접고 "
                 "그 수준이 처음 선 날을 같이 적어요. 최근 계단이 06-30, 08-20, 09-17, "
                 "10-22 라 달 경계가 아니어서 전월이 아니라 직전 공표라고 불러요. "
                 "한 달 내내 소수 둘째 자리까지 똑같은 달이 있으면 그 달도 같이 접힙니다. "
                 "store_clean 의 bis_eer.parquet 과는 이름이 같고 수가 달라요 — 그 파일은 "
                 "월초 날짜를 쓰고 이쪽은 월말이라 (나라, 날)로 붙으면 4건만 겹치고, "
                 "그 4건에서도 한국이 85.50 대 92.73(7.23포인트) 차이가 나요. 바스켓과 "
                 "기준연도가 다른 두 수라 합치지 않고 패널을 따로 뒀어요."),
    }


def krw_block(df, today: str) -> dict:
    """달러원 — **서울 종가와 뉴욕 종가를 둘 다** 세우고 차이를 센다."""
    seoul_ts = series_of(df, "USDKRW Curncy", 2)
    seoul = row_of(seoul_ts, "달러원 (서울 종가)", "USDKRW Curncy", "원/달러")
    seoul["note"] = ("블룸버그 USDKRW 종가예요. 서울 장의 마지막 호가라서 뉴욕 종가와 "
                     "다른 수예요.")
    seoul["source"] = "bbg USDKRW Curncy"

    f = load("fred")
    f = f.assign(_d=[iso(x) for x in f["date"]])
    g = f[(f["series_id"] == "DEXKOUS") & f["value"].notna()].sort_values("_d")
    ny_ts = [{"t": t, "v": num(v, 2)} for t, v in zip(g["_d"], g["value"])]
    ny = row_of(ny_ts, "달러원 (뉴욕 종가 · DEXKOUS)", "DEXKOUS", "원/달러")
    ny["note"] = ("FRED 가 받는 뉴욕 종가예요. 서울 장이 끝난 뒤 움직임이 들어가 있어요.")
    ny["source"] = "fred.DEXKOUS"

    #   대사 — 「다른 수다」를 **수로** 말한다. 글로만 적으면 다음 사람이 섞는다.
    s = {x["t"]: x["v"] for x in seoul_ts if x["v"] is not None}
    n = {x["t"]: x["v"] for x in ny_ts if x["v"] is not None}
    both = sorted(set(s) & set(n))
    diffs = [s[d] - n[d] for d in both]
    recent = [{"t": d, "seoul": s[d], "ny": n[d], "diff": round(s[d] - n[d], 2)}
              for d in both[-10:]]
    worst = sorted(both, key=lambda d: -abs(s[d] - n[d]))[:5]
    only_seoul = sorted(set(s) - set(n))
    return {
        "seoul": seoul,
        "ny": ny,
        "recon": {
            "overlapDays": len(both),
            "meanDiff": num(sum(diffs) / len(diffs), 4) if diffs else None,
            "meanAbsDiff": num(sum(abs(x) for x in diffs) / len(diffs), 4) if diffs else None,
            "maxAbsDiff": num(max((abs(x) for x in diffs), default=None), 2) if diffs else None,
            "sameDays": sum(1 for x in diffs if x == 0),
            "recent": recent,
            "worst": [{"t": d, "seoul": s[d], "ny": n[d], "diff": round(s[d] - n[d], 2)}
                      for d in worst],
            "seoulOnlyAfterNy": [d for d in only_seoul if d > (max(n) if n else "")],
            "why": ("둘 다 쓰는 까닭은 하나를 고를 근거가 우리에게 없기 때문이에요. "
                    "서울 종가는 국내 장 마감의 수이고 뉴욕 종가는 그 뒤 움직임까지 담아요. "
                    "어느 쪽이 맞느냐가 아니라 무엇을 재느냐가 다른 두 수라서, 같은 칸에 "
                    "섞지 않고 두 줄로 세우고 이름에 어느 쪽인지 적었어요."),
        },
    }


def gold_recon(df) -> dict | None:
    """KRX 금 선물(원/g) ↔ COMEX 금(달러/트로이온스). **같은 날**로만 맞춘다.

    ★ 잔차를 **쪼개지 않는다.** 국내 프리미엄인지 시차인지 월물 차이인지 우리는 모르고,
      모르는 것을 이름 붙이면 그게 수처럼 읽힌다."""
    kf = load("krx_fut")
    kf = kf.assign(_d=[iso(x) for x in kf["date"]])
    gold = kf[(kf["PROD_NM"].astype(str).str.contains("금 선물"))
              & (kf["MKT_NM"] == "정규")
              & (~kf["ISU_NM"].astype(str).str.contains("SP"))
              & kf["TDD_CLSPRC"].notna()]
    if gold.empty:
        return None
    day = max(gold["_d"])
    same = gold[gold["_d"] == day].sort_values("ACC_TRDVAL", ascending=False)
    krx = num(same["TDD_CLSPRC"].iloc[0], 1)
    contract = str(same["ISU_NM"].iloc[0]).strip()

    gc = [x for x in series_of(df, "GC1 Comdty", 1) if x["t"] == day]
    kw = [x for x in series_of(df, "USDKRW Curncy", 2) if x["t"] == day]
    if not gc or not kw or krx is None:
        return None
    implied = gc[0]["v"] * kw[0]["v"] / G_PER_TROY_OZ
    return {
        "date": day,
        "krxClose": krx,
        "krxContract": contract,
        "krxUnit": "원/그램",
        "gc1": gc[0]["v"],
        "gc1Unit": "달러/트로이온스",
        "usdkrw": kw[0]["v"],
        "gPerOz": G_PER_TROY_OZ,
        "implied": num(implied, 1),
        "residual": num(krx - implied, 1),
        "residualPct": pct_change(krx, implied),
        "note": ("환산 = COMEX 금 x 달러원 / 31.1034768. 잔차를 쪼개지 않았어요 — "
                 "국내 프리미엄인지 거래 시각 차이인지 월물 차이인지 이 세 수만으로는 "
                 "가를 수 없어요. 단위가 맞는지만 확인한 대사예요."),
    }


def _pearson(xs: list[float], ys: list[float]) -> tuple[float | None, int]:
    n = len(xs)
    if n < 30:
        return None, n
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    syy = sum((y - my) ** 2 for y in ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    if sxx <= 0 or syy <= 0:
        return None, n
    return sxy / math.sqrt(sxx * syy), n


def _fisher_ci(r: float, n: int) -> tuple[float, float]:
    """상관의 95% 구간. **구간 없이 상관을 적지 않는다** — 0.05 와 0.35 를 같은 글로
    적으면 둘 다 「약한 상관」처럼 읽힌다."""
    z = 0.5 * math.log((1 + r) / (1 - r))
    se = 1.0 / math.sqrt(n - 3)
    lo, hi = z - 1.96 * se, z + 1.96 * se
    return math.tanh(lo), math.tanh(hi)


#   사건 제외 창의 시작. 2020-04 유가 붕괴(WTI 음수)를 뺀다 — 왜 이 날짜인지는 아래 ★★★.
BEI_POST = "2021-01-01"


def _corr_cell(xs: list[float], ys: list[float], days: list[str]) -> dict:
    r, n = _pearson(xs, ys)
    lo, hi = _fisher_ci(r, n) if (r is not None and abs(r) < 1) else (None, None)
    return {"corr": num(r, 4), "n": n, "ciLo": num(lo, 4), "ciHi": num(hi, 4),
            "from": days[0] if days else "", "to": days[-1] if days else ""}


def bei_block(df) -> dict:
    """유가 **변화율** 대 기대인플레 **변화**(bp)의 동시 상관.

    ⚠ 이것은 **경로가 아니라 같은 날의 상관**이다. 전 세션이 이 패널을 「유가 쪽 원천이
      없어서 반쪽만 그리면 관계가 있는 것처럼 보인다」로 비워 뒀고, 유가가 생겼으니 수를
      낼 수 있게 됐다. 그래도 인과는 아니므로 **상관이라고만** 적고 n 과 구간을 같이 낸다.

    ★★★ **창을 하나만 냈다가 내 손으로 그 함정을 밟았다.** 전표본 한 줄로 냈을 때
        WTI 0.2116 대 Brent 0.4289 가 나왔다 — 레벨 상관이 0.99 인 두 유가가 **두 배**
        차이가 나니 「WTI 는 기대인플레와 상관이 약하다」로 읽히는 수였다. 틀렸다.
        2021 이후로 자르면 **0.4336 대 0.4332 로 사실상 같다.**
        차이의 전부가 **2020-04-20 하루**다 — 그날 WTI 일변화가 **−306.0%**(종가가 음수로
        떨어진 날)이고, 1,707개 중 그 하나가 상관을 반으로 깎았다.
        같은 날 Brent 의 최대 일변화는 −24.4% 라 Brent 쪽은 두 창이 거의 안 움직인다
        (0.4289 → 0.4328) — **같은 사건이 한 계열만 때렸다**는 것이 증거다.
        ⇒ 이 파일 머리에 「창을 넓히면 분모 부호를 밟는다」고 **내가 적어 두고 그대로
          밟았다.** 그래서 창을 고르지 않고 **둘 다** 내고, 최대 일변화와 그 날짜를 같은
          표에 세워 읽는 사람이 차이의 까닭을 직접 보게 한다.
    """
    f = load("fred")
    f = f.assign(_d=[iso(x) for x in f["date"]])
    bei_ts: dict[str, dict[str, float]] = {}
    for code, _label in BEI:
        g = f[(f["series_id"] == code) & f["value"].notna()].sort_values("_d")
        bei_ts[code] = {t: float(v) for t, v in zip(g["_d"], g["value"])}

    oil_ts = {t: {x["t"]: x["v"] for x in series_of(df, t, 4) if x["v"] is not None}
              for t, _l in OIL}

    cells = []
    for ot, olabel in OIL:
        for bc, blabel in BEI:
            o, b = oil_ts[ot], bei_ts[bc]
            days = sorted(set(o) & set(b))
            xs, ys, ds = [], [], []
            for prev, cur in zip(days, days[1:]):
                #   하루 건너뛴 자리는 **쓰지 않는다** — 연휴를 하루로 세면 변화가 뭉친다.
                if (dt.date.fromisoformat(cur) - dt.date.fromisoformat(prev)).days > 5:
                    continue
                if o[prev] is None or o[prev] <= 0:
                    continue
                xs.append((o[cur] / o[prev] - 1.0) * 100.0)
                ys.append((b[cur] - b[prev]) * 100.0)
                ds.append(cur)
            keep = [i for i, t in enumerate(ds) if t >= BEI_POST]
            worst = max(range(len(xs)), key=lambda i: abs(xs[i])) if xs else None
            cells.append({
                "oil": olabel, "oilTicker": ot, "bei": blabel, "beiCode": bc,
                "full": _corr_cell(xs, ys, ds),
                "post": _corr_cell([xs[i] for i in keep], [ys[i] for i in keep],
                                   [ds[i] for i in keep]),
                "maxMovePct": num(xs[worst], 1) if worst is not None else None,
                "maxMoveDate": ds[worst] if worst is not None else "",
            })
    return {
        "cells": cells,
        "postFrom": BEI_POST,
        "unitX": "유가 일간 변화율 (%)",
        "unitY": "기대인플레 일간 변화 (bp)",
        "note": ("같은 날의 상관이에요 — 경로도 인과도 아니에요. 창을 둘 다 내는 까닭은 "
                 "전표본 한 줄만 냈을 때 WTI 0.2116 대 Brent 0.4289 가 나와서 「WTI 는 "
                 "상관이 약하다」로 읽혔기 때문이에요. 2021 이후로 자르면 0.4331 대 "
                 "0.4328 로 같아요. 차이의 전부가 2020-04-20 하루(WTI 일변화 -306.0%, "
                 "종가가 음수로 떨어진 날)이고 1,707개 중 그 하나가 상관을 반으로 "
                 "깎았어요. Brent 는 같은 날 최대 일변화가 -24.4% 라 두 창이 거의 안 "
                 "움직여요 — 같은 사건이 한 계열만 때린 거예요. 어느 창이 맞다고 고르지 "
                 "않고 둘 다 두고 최대 일변화를 같이 적었어요. 연휴로 5일 넘게 벌어진 "
                 "자리는 변화가 뭉치니까 빼고 셌어요."),
    }


# ── GDP ────────────────────────────────────────────────────────────────────────

def read_gdp() -> dict | None:
    """세션이 MCP 로 받아 박아 둔 `public/data/gdp.json`. **이 덤프는 쓰지 않는다.**

    없으면 `None` 이고, 트리맵은 「GDP 를 아직 못 받았다」로 빈다 — 거래량으로 조용히
    되돌리지 않는다(크기의 뜻이 바뀌는 걸 아무도 모른다)."""
    p = OUTDIR / "gdp.json"
    if not p.is_file():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


# ── 조립 ────────────────────────────────────────────────────────────────────────

def build() -> dict:
    st = stamp()
    today = st["today"]

    tickers = (
        [t for g in CMDTY_GROUPS for (t, *_r) in g["rows"]]
        + [t for (t, *_r) in DOLLAR]
        + [p[0] for p in PAIRS]
        + [t for (t, *_r) in REER]
    )
    df = fetch(tickers)
    print(f"[질의] {SQL_TABLE} · 티커 {len(tickers)} · 받은 행 {len(df):,} "
          f"· 받은 티커 {df['ticker'].nunique()}")
    got = set(df["ticker"].unique())
    missing = [t for t in tickers if t not in got]
    if missing:
        #   **조용히 비우지 않는다.** 티커를 틀리면 빈 표가 되는데 그건 「안 움직였다」로
        #   읽힌다. 이 레인이 밟은 함정이 정확히 이것(접미 없는 `CL1`)이다.
        raise RuntimeError("한 행도 안 온 티커가 있다 — 이름을 확인하라:\n  "
                           + "\n  ".join(missing))

    tot = q(f"SELECT COUNT(*) n, MIN(trade_date) mn, MAX(trade_date) mx FROM {SQL_TABLE}")
    sources = [
        sql_meta("bbg_timeseries", f"{SQL_TABLE} (MariaDB · dbro 읽기 전용)",
                 int(tot["n"].iloc[0]), iso(tot["mn"].iloc[0]), iso(tot["mx"].iloc[0]),
                 today, "daily",
                 note=("247계열 중 환율 29 + 커머디티 22 + 실질실효환율 15 = 66계열만 "
                       "집어요. 금리·주가지수·경제지표는 다른 탭의 자리예요.")),
    ]
    f = load("fred")
    sources.append(source_meta("fred", f, "daily", today,
                               note=("DEXKOUS(뉴욕 종가)와 T5YIE·T10YIE 를 여기서 써요. "
                                     "DEXKOUS 는 bbg USDKRW 보다 낡아요.")))
    kf = load("krx_fut")
    sources.append(source_meta("krx_fut", kf, "daily", today,
                               note="금 대사에만 써요. 거래대금 쪽은 macro_fx.json 이 맡아요."))

    fx_cal = fx_calendar(df)
    print(f"[환율 달력] 공통 {len(fx_cal)}일 · {fx_cal[0]} ~ {fx_cal[-1]}"
          f" · 1Y 닻 {fx_cal[-251] if len(fx_cal) >= 251 else '(모자람)'}")

    gdp = read_gdp()
    if gdp:
        sources.append({
            "id": "gdp", "file": "public/data/gdp.json (anansi MCP · 세션이 받아 박음)",
            "rows": len(gdp.get("rows", {})), "min": str(gdp.get("minYear", "")),
            "max": str(gdp.get("maxYear", "")), "cadence": "quarterly",
            #   ★ 연간 자료에 **달력일 나이를 적지 않는다.** 연간은 늘 「수백 일 전」이라
            #     수를 적으면 낡아 보이는데 낡은 게 아니다. 대신 연도를 적는다.
            "ageDays": None, "level": "behind",
            "note": (f"{gdp.get('indicator', '')} · {gdp.get('dataset', '')} · "
                     f"기준 {gdp.get('year', '')}년(실측 끝) · 원천 단위 "
                     f"{gdp.get('sourceUnit', '')} 를 x{gdp.get('scaleToUsd', 1):,} 해서 "
                     f"{gdp.get('unit', '')} 로 씁니다 · 릴리스 {gdp.get('release', '')} · "
                     f"받은 날 {gdp.get('fetched', '')}. 연간이라 자주 안 바뀌어요."),
        })

    absent = []
    if not gdp:
        absent.append({"id": "gdp", "label": "나라별 GDP (트리맵 칸 크기)",
                       "reason": ("public/data/gdp.json 이 없어요. anansi MCP 는 이 "
                                  "스크립트가 못 부르니까 세션이 한 번 받아 박아야 해요. "
                                  "칸 크기를 거래량으로 되돌리지 않고 비워요 — 크기의 뜻이 "
                                  "조용히 바뀌면 읽는 사람이 몰라요.")})
    absent.append({"id": "eur", "label": "유로 지역 GDP 칸",
                   "reason": ("GMD 에 유로 지역 집계가 없어요 — EMU 와 Euro area 둘을 "
                              "같이 물어 봤고 둘 다 없는 나라로 돌아왔습니다(실측이고 "
                              "추측이 아닙니다). 회원국을 더해 만들 수는 있지만 명단을 "
                              "우리가 고르는 일이 되니까 오너 결정으로 남겼어요. "
                              "유로달러 호가 자체는 통화 표에 그대로 있습니다.")})
    absent.append({"id": "usd", "label": "달러 칸",
                   "reason": ("달러는 기준 통화라서 달러 대비 제 변화가 정의되지 않아요. "
                              "0 이 아니라 없는 수예요. 달러 자체의 움직임은 달러지수 "
                              "패널(DXY·BBDXY)이 맡아요.")})

    data = {
        **st,
        "sources": sources,
        "absent": absent,
        "commodity": commodity_block(df, today),
        "gold": gold_recon(df),
        "bei": bei_block(df),
        "fx": {
            "krw": krw_block(df, today),
            #   ★★★ 셋이 **한 달력**을 쓴다 — 교차 줄과 그 다리가 같은 날을 봐야
            #     「교차 = 다리로 낸 수」가 산다(`fx_calendar` 머리말).
            "dollar": dollar_block(df, today, cal=fx_cal),
            "pairs": pairs_block(df, gdp, cal=fx_cal),
            #   ★ **새 칸이고 기존 칸을 안 건드린다.** `pairs.rows` 의 길이가
            #     `gdpMatch`·`colorLadder`·트리맵 칸 수에 묶여 있어서 파생 줄을 그 안에
            #     넣으면 그 셋이 전부 어긋난다.
            "crosses": crosses_block(df, cal=fx_cal),
            "reer": reer_block(df, today),
        },
        "gdp": None if not gdp else {
            "indicator": gdp.get("indicator"),
            "dataset": gdp.get("dataset"),
            "unit": gdp.get("unit"),
            "sourceUnit": gdp.get("sourceUnit"),
            "fetched": gdp.get("fetched"),
            "release": gdp.get("release"),
            "year": gdp.get("year"),
            "prevYear": gdp.get("prevYear"),
            "isForecast": gdp.get("isForecast"),
            "countries": len(gdp.get("rows", {})),
            "countriesAsked": gdp.get("countriesAsked"),
            "euroArea": gdp.get("euroArea"),
            "note": gdp.get("note", ""),
        },
    }
    window_gate(data)
    return data


def window_gate(data: dict) -> None:
    """창을 290 으로 늘린 뒤 **두 가지를 센다.** 못 지키면 아무것도 안 쓰고 죽는다.

    ① **창 안에 0 이하가 없다.** `CL1` 은 2020-04-20 에 음수 종가가 있고(`negativeHistory`)
       변화율의 분모가 그 날을 밟으면 부호가 뒤집힌다. 290영업일이 2020 에 닿지 않는 것은
       **지금 날짜의 우연**이라 글로 적지 않고 **잴 때마다 센다.**
    ② **월간 변화가 열둘 있다.** 창을 늘린 유일한 까닭이고, 열하나면 늘린 것이 헛일이다.
       ⚠ 이력이 짧아 원리상 못 채우는 줄은 빼고 센다 — 「못 잰다」와 「고장」을 섞지 않는다.
    """
    rows = [r for g in data["commodity"]["groups"] for r in g["rows"]]
    rows += data["fx"]["pairs"]["rows"] + data["fx"]["dollar"] + data["fx"]["crosses"]
    rows += [data["fx"]["krw"]["seoul"], data["fx"]["krw"]["ny"]]

    bad = [(r["id"], p["t"], p["v"]) for r in rows for p in r["series"]
           if p["v"] is not None and p["v"] <= 0]
    if bad:
        raise RuntimeError(
            f"창({WINDOW}영업일) 안에 0 이하인 값이 {len(bad)}개다 — 변화율 분모가 "
            "부호를 밟는다:\n  " + "\n  ".join(f"{i} {t} {v}" for i, t, v in bad[:10]))

    short = [r["id"] for r in rows if r["obs"] >= WINDOW and len(r["monthly"]) < MONTHS]
    if short:
        raise RuntimeError(
            f"창이 {WINDOW} 인데 월간 변화가 {MONTHS} 개가 안 되는 줄이 "
            f"{len(short)}개다 — 창이 달 끝 13개를 못 덮는다:\n  " + "\n  ".join(short[:10]))
    #   ── ③ **교차 = 다리** — 모든 지평에서. ────────────────────────────────────
    #   ★★★ 2026-11-24 에 1Y 만 어긋난 채로 나갔다. 닻을 행 번호로 잡아 달러원은
    #     2025-11-20 · 달러엔은 2025-12-05 를 보고 있었고, **1D·1W·1M 은 맞아서**
    #     눈에 안 띄었다. ⇒ 한 칸만 보지 말고 **지평마다** 센다.
    #   ⚠ 비율 계열이라 차가 아니라 **곱**이다: 나누는 다리면 (1+a)/(1+b)−1,
    #     곱하는 다리면 (1+a)(1+b)−1. 차로 어림하면 큰 변화에서 어긋난다.
    #   ⚠ **`krw_block` 의 두 줄을 빼고** 지도를 짓는다 — `seoul` 의 `id` 가
    #     `USDKRW Curncy` 로 통화쌍 줄과 **같고 뒤에 와서 덮는다**. 그 줄은 공유 달력을
    #     안 쓰므로(FICC 표에 안 서고 `fxHeadlines` 만 쓴다) 덮이면 자가 가짜 빨강을 낸다.
    #     실측 2026-11-24: 그래서 「USDKRW 닻 2025-11-21」이라는 틀린 고발이 났다.
    by_id = {}
    for r in ([x for g in data["commodity"]["groups"] for x in g["rows"]]
              + data["fx"]["pairs"]["rows"] + data["fx"]["dollar"]
              + data["fx"]["crosses"]):
        by_id[r["id"]] = r
    for cid, _label, a_t, b_t, _m, _u, _d in CROSSES:
        c, a, b = by_id.get(cid), by_id.get(a_t), by_id.get(b_t)
        if not (c and a and b):
            continue
        for h, ak in (("chg1d", "d1"), ("chg1w", "d1w"),
                      ("chg1m", "d1m"), ("chg1y", "d1y")):
            if c[h] is None or a[h] is None or b[h] is None:
                continue
            ra, rb = 1 + a[h] / 100.0, 1 + b[h] / 100.0
            want = ((ra * rb if b_t in CROSS_MULTIPLY else ra / rb) - 1) * 100.0
            if abs(c[h] - want) > 0.02:
                raise RuntimeError(
                    f"{cid}.{h} = {c[h]} 인데 다리로 내면 {round(want, 2)} 다 "
                    f"({a_t} {a[h]} · {b_t} {b[h]}) — 닻이 어긋났다. 닻: "
                    f"{c['anchors'][ak]} · {a['anchors'][ak]} · {b['anchors'][ak]}")

    #   ── ④ 한 블록 안에서 **닻이 하나** ──────────────────────────────────────
    for name, ids in (("커머디티", [r["id"] for g in data["commodity"]["groups"]
                                     for r in g["rows"]]),
                      ("환율", [r["id"] for r in data["fx"]["pairs"]["rows"]
                                + data["fx"]["dollar"] + data["fx"]["crosses"]])):
        for h in ("d1", "d1w", "d1m", "d1y"):
            seen = {by_id[i]["anchors"][h] for i in ids
                    if by_id.get(i) and by_id[i].get("anchors")
                    and by_id[i]["anchors"][h]}
            if len(seen) > 1:
                raise RuntimeError(f"{name} 블록의 {h} 닻이 줄마다 다르다: {sorted(seen)}")

    an = by_id.get("USDKRW Curncy", {}).get("anchors") or {}
    print(f"[창 게이트] 줄 {len(rows)} · 0 이하 0 · 월간 {MONTHS}칸 미달 0 "
          f"(창 {WINDOW}영업일 · 범위 {RANGE_WINDOW}영업일)")
    print(f"[닻] 1D {an.get('d1')} · 1W {an.get('d1w')} · 1M {an.get('d1m')} "
          f"· 1Y {an.get('d1y')} — 블록 안에서 하나 · 교차 항등식 통과")


def main() -> None:
    data = build()
    c = data["commodity"]
    print(f"[원자재] 계열 {c['series']} · 묶음 {len(c['groups'])} · {c['from']} ~ {c['asof']}")
    for g in c["groups"]:
        print(f"    {g['label']}: " + " · ".join(
            f"{r['label']} {r['now']}" for r in g["rows"]))
    k = data["fx"]["krw"]
    print(f"[달러원] 서울 {k['seoul']['asof']} {k['seoul']['now']} "
          f"· 뉴욕 {k['ny']['asof']} {k['ny']['now']} "
          f"· 겹치는 날 {k['recon']['overlapDays']:,} "
          f"· 절대차 평균 {k['recon']['meanAbsDiff']} "
          f"· 최대 {k['recon']['maxAbsDiff']} · 같은 날 {k['recon']['sameDays']}")
    for x in data["fx"]["crosses"]:
        mm = x["monthly"]
        print(f"[교차] {x['label']} {x['asof']} {x['now']} {x['unit']} "
              f"· 1D {x['chg1d']}% · 1W {x['chg1w']}% · 1M {x['chg1m']}% "
              f"· 1Y {x['chg1y']}% · 겹치는 날 {x['overlapDays']:,} · 월간 {len(mm)}칸 "
              f"({mm[0]['m'] if mm else '-'}~{mm[-1]['m'] if mm else '-'}) · {x['source']}")
        for leg in x["legs"]:
            print(f"    다리 {leg['ticker']} 끝 {leg['asof']} ({leg['obs']:,}일)")
    m = data["fx"]["pairs"]["gdpMatch"]
    print(f"[GDP] 통화 {m['pairs']} · 맞춘 것 {m['matched']} · 못 맞춘 것 "
          f"{len(m['unmatched'])} · 트리맵 칸 {m['inTreemap']} "
          f"· GDP 쪽에 없는 ISO3 {m['iso3MissingInGdp']}")
    for u in m["unmatched"]:
        print(f"    못 맞춤 {u['ticker']} ({u['country']}) — {u['reason'][:60]}")
    lad = data["fx"]["pairs"]["colorLadder"]
    print(f"[색계단] 95분위 {lad['max']}{lad['unit']} · 센 변화 {lad['n']:,}개")
    for tag, blk in (("원자재", data["commodity"]["repeats"]),
                     ("통화", data["fx"]["pairs"]["repeats"])):
        print(f"[직전과 같은 값·{tag}] {blk['asof']} · 센 계열 {blk['checked']} · 같은 값 "
              f"{blk['sameAsPrev']} · 그중 평소 드문 것 {len(blk['rare'])}")
        for x in blk["rare"]:
            print(f"    {x['label']} ({x['ticker']}) {x['prevAt']} = {x['asof']} "
                  f"{x['now']} · 평소 중복 {x['repeatRate']:.1%}")
    g = data["gold"]
    if g:
        print(f"[금 대사] {g['date']} KRX {g['krxClose']:,} 원/g 대 환산 "
              f"{g['implied']:,} 원/g · 잔차 {g['residual']:,} ({g['residualPct']}%)")
    for cell in data["bei"]["cells"]:
        fu, po = cell["full"], cell["post"]
        print(f"[기대인플레] {cell['oil']} x {cell['bei']}: 전표본 r {fu['corr']} "
              f"[{fu['ciLo']}, {fu['ciHi']}] n {fu['n']:,} · "
              f"{data['bei']['postFrom']}+ r {po['corr']} n {po['n']:,} · "
              f"최대 일변화 {cell['maxMovePct']}% ({cell['maxMoveDate']})")
    rr = data["fx"]["reer"]
    kr = next((x for x in rr["rows"] if x["iso3"] == "KOR"), None)
    print(f"[실효환율] 나라 {len(rr['rows'])} · 창고가 찍은 마지막 {rr['asof']} "
          f"· 수준이 선 마지막 {rr['levelAsof']} · 원행 {rr['rawRows']:,} → 공표 수준 "
          f"{rr['levels']:,}")
    if kr:
        print(f"    한국 {kr['now']} ({kr['levelSince']} 부터) · 직전 공표 대비 "
              f"{kr['absPrev']} ({kr['chgPrev']}%) · 원행 {kr['rawRows']} → {kr['obs']}")
    if "--write" in sys.argv:
        write(NAME, data)
    else:
        print("(--write 를 안 줬으니 파일은 안 썼다)")


if __name__ == "__main__":
    main()
