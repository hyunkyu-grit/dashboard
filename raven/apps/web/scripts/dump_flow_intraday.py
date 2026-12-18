"""장중 수급(30초 투자자별 국채선물) → `public/data/flow_intraday.json`.

    python scripts/dump_flow_intraday.py            # 찍어만 본다
    python scripts/dump_flow_intraday.py --write    # public/data/flow_intraday.json 을 쓴다

`scripts/dump_flow_daily.py` 와 같은 모양이다 — `--write` 없으면 안 쓰고, 쓴 뒤 되읽고,
옮기지 못한 것은 `absent` 에 까닭을 적는다. 집계는 전부 여기서 하고 화면은 서식만 입힌다.

이 화면이 답하는 한 질문: **「오늘 장중에 누가 선물을 샀고, 언제 돌아섰나」.**

── ★★★ 앞 세션 원장(`app/(shell)/flow/_schema.tsx`)의 사실 셋을 고쳤다 (2026-11-03 실측) ──

① ★★★ **`investor_intra` 의 `bid_volume`·`ask_volume` 은 «그날 누적»이다.**
   원장은 「누적도 없다」고 적었다. 실측: 2026-11-02 · `underlying_code=65` · `외국인합` 의
   821슬롯이 **단조증가**(`is_monotonic_increasing` True)이고, 마지막 슬롯이 bid 84,872 ·
   ask 74,773 → 차 **10,099**. 같은 날 `check_fut_investor_30s` 의 `외국인`·`KTB3`
   `cum_net_qty` 가 **정확히 10,099** 이다.
   ⇒ 슬롯을 `SUM()` 하면 41,129,345 − 34,318,628 = 6,810,717 이 나온다. **참값의 674배**다.
   순매수는 **마지막 슬롯의 차**(또는 MAX 차)로 만든다. 이 덤프는 마지막 슬롯을 집고,
   「마지막 == 최댓값」인지도 세어서 `monoBreaks` 로 넘긴다(단조성이 깨진 날을 조용히
   지나치지 않는다).

② ★★★ **두 원천은 겹치는 날에 «정확히» 대사된다 — 그러나 같은 자료의 두 판이 아니다.**
   2026-11-02 에 (상품 3 × 주체 11) 전부 일치했고 이름 짝이 이렇게 갈린다:
       증권사↔금융투자 · 투자신탁↔투신 · 기금공제↔연금 · 종금저축↔기타금융 · 외국인합↔외국인
   그런데 덮는 범위가 다르다 — `investor_intra` 416거래일 · 상품 3 · 분류 11,
   `check_fut_investor_30s` 90거래일 · 상품 4(KTB5 가 2026-11-02 에 처음 생겼고 전부 0) ·
   코드 16 · **2026-10-29 가 빠져 있다**. 그래서 정본은 `investor_intra` 하나이고 저쪽은
   **대사용**으로만 읽는다(`recon`).

③ ★★ **원장의 「최신일이 5영업일 뒤처진다 · 이력 88일」은 낡았다.** 2026-11-03 실측으로
   `check_fut_investor_30s` 는 3,623,968행 · 90거래일 · 20260619~**20261102** 로 따라붙었다.
   ⇒ 「두 판으로 다루지 마라」는 **여전히 맞지만 까닭이 다르다**(지연이 아니라 범위).

④ ★★★ **분류 이름이 2025-12-16 에 바뀌었다.** `금융투자`·`투신`·`연기금` 은
   2025-02-17~2025-12-15 만, `증권사`·`투자신탁`·`기금공제` 는 2025-12-16~ 만 있다.
   한 창에서 둘을 같이 더하면 절반이 빈다 ⇒ 긴 창은 **옛 이름을 새 이름에 합쳐서** 센다
   (`MERGE`). 합치지 않으면 「0」과 「그 이름이 없던 때」가 섞인다.

⑤ **합계 항목을 막대에 쌓지 않는다.** `기관계` 는 구성 7(증권사·투자신탁·보험·기금공제·
   은행·종금저축·정부)의 합이고, `외국인합 + 기관계 + 개인 + 기타법인 = 0`(선물은 영합)이다.
   2026-11-02 실측에서 둘 다 정확히 맞는다. 그래서 `기관계` 는 **그림에 안 쌓고** 표의
   대사 행·`byDate` 의 `aggregate` 칸으로만 둔다.

⑥ **`underlying_code` 는 문자열이다**(`'65'`). 정수 키로 매핑하면 전부 NaN 이 되고 표가
   조용히 빈다 — 이 세션이 밟았다. `65=KTB3 · 67=KTB10 · 70=KTB30` 의 근거는
   `infomax_API.check_fut_code` 의 `jcode`(A656C000=KTB3 · A676C000=KTB10 · A706C000=KTB30)다.
   `A66`=KTB5 는 `investor_intra` 에 아예 없다.

⑦ **단위는 계약이다.** `bid_value / bid_volume` 이 103,428,190 (2026-11-02 KTB3) 이고
   KTB3 는 1계약 액면 1억원이라 선물가격 103.428 에 맞는다 ⇒ `*_volume` 계약 · `*_value` 원.

── ⑧ ★★★ 2026-11-03 오너 지시 — 「기관계로 뭉뚱그리지 말고 … 100계약 이상이면 반영」 ──

   [OWNER 2026-11-03] 「선물 수급 막대그래프에서 … 단순히 **기관계로 뭉뚱그리지 말고**,
   증권사 투자신탁, 보험, 기금공제, 은행 등등 해서 **100계약 이상이면 반영해서 그려주는
   걸로**」

   앞판은 시계열(`byDate`·`paths`)에 `외국인합·기관계·개인·기타법인` 넷만 실었다. 쪼갠
   일곱은 **마지막 하루의 표**에만 있었다 — 자료가 없어서가 아니라 **덤프가 안 보내서**다
   (원천은 416거래일 × 상품 3 × 분류 11 을 날짜별로 다 들고 있다).

   ★ **문턱을 «어디에» 걸지를 재서 정했다.** 셋을 다 재 보고 하나를 골랐다(실측 2026-11-03 ·
   창 2026-10-06~11-03 · `scratchpad/laneF/measure_threshold.py`). 단위는 **계약**이다.

     재는 자리              | 종금저축 | 정부 | 보험            | 갈림
     ----------------------|---------|------|----------------|---------------------------
     일별 · 상품 합         |   200   |   0  | 2,420          | 종금저축 GO · 정부 묶음
     일별 · 상품별 셀       |   200   |   0  | 2,295          | 같음
     장중 누적 · KTB3       |   없음  |   0  |    97 ← **묶음** | ⚠ 상품마다 **갈린다**
     장중 누적 · KTB10      |     0   |   0  |   148 ← **GO**  | ⚠ 같은 분류가 옆 패널에서 다른 색

   ⇒ **상품마다 따로 걸면 안 된다.** `보험` 이 KTB3 경로에서는 묶이고 KTB10 경로에서는 제
     막대를 갖는다. 두 패널이 **나란히** 서는데 계열 순서가 달라지면 `components/charts/
     theme.ts::seriesStyle` 이 **자리 번호로 색을 주므로** 같은 분류가 두 그림에서 다른 색이
     된다. 뭉개는 것을 고치려다 **색이 거짓말을 하는 것**으로 바꾸는 꼴이다.

   ★ **그래서 한 번만 정한다 — 「이 화면이 그리는 모든 수」를 모아 재고, 그 최댓값이 100계약
     이상이면 제 막대를 준다.** 모으는 자리 셋(그리는 것만 센다):
       ⓐ 일별 · 상품 합 · 창 20거래일   — 주 막대그래프가 그리는 수
       ⓑ 일별 · 상품별 · 창 20거래일   — 당일 표가 그리는 수
       ⓒ 장중 슬롯 누적 · `PATH_PRODUCTS` · asof — 경로 그림이 그리는 수
     그려지지 않는 수(KTB30 장중)는 **안 센다.** 「그려지는 막대가 보이느냐」가 문턱의 물음이다.

   ★ **창 안에서 하루라도 넘으면 제 막대다.** 날마다 넣었다 뺐다 하면 범례와 색이 날마다
     흔들리고 쌓인 막대가 튄다. 2026-11-03 실측으로 `종금저축` 은 60셀 중 2셀만 100 이상인데
     그 2셀을 보려고 넣는 것이 **맞다** — 안 넣으면 그 이틀이 설명 없이 사라진다.

   ★ **문턱 아래는 지우지 않고 `기타 기관(N개)` 한 칸으로 모은다.** 지우면 영합이 깨진다.
     묶음 값은 **구성원의 합이 아니라 «잔차»**다: `기관계 − Σ(제 막대를 받은 구성)`.
       왜 잔차인가 — ① 구성원이 그날 행이 없으면(NaN) 합이 NaN 이 되어 묶음이 통째로 빈다.
       ② 원천에 **새 분류 이름**이 생기면 합으로는 조용히 빠지는데 잔차는 자동으로 담는다.
       ③ 잔차로 두면 `외국인합 + Σ(그린 것) + 개인 + 기타법인 = 0` 이 **구성으로 참**이 된다.
     그리고 잔차와 「구성원의 명시 합」이 **어긋난 칸 수**를 `bandGaps` 로 세어 넘긴다 —
     어긋나면 원천에 모르는 분류가 생겼다는 뜻이고, 조용히 지나치면 안 된다.

   ★ **계열색이 11칸이다**(`components/charts/theme.ts::SERIES_COUNT`). 그릴 분류가 11을
     넘으면 색을 돌려 쓰게 되므로 **여기서 던진다**. 지금 최대는 10
     (외국인합 1 + 구성 7 + 묶음 0..1 + 개인 1 + 기타법인 1, 묶음과 구성은 서로를 줄인다).

   ★ **문턱은 구성 7에만 건다.** `외국인합`·`개인`·`기타법인` 은 영합 네 칸의 **틀**이라
     100 을 못 넘어도 그린다(`기타법인` 은 창 최대 26계약이다). 틀을 묶으면 「누가 샀나」의
     네 칸 짜임이 무너지고, 그건 문턱이 답하려던 물음이 아니다.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent          # apps/web/scripts
WEB = HERE.parent                               # apps/web
ROOT = HERE.parents[4]                          # …/Project
OUT = WEB / "public" / "data" / "flow_intraday.json"

sys.path.insert(0, str(ROOT / "03_data" / "collect"))

TABLE = "`infomax_API`.`investor_intra`"
TABLE_LABEL = "infomax_API.investor_intra"
T30 = "`infomax_API`.`check_fut_investor_30s`"
T30_LABEL = "infomax_API.check_fut_investor_30s"
HOLIDAY = "`DB_FI(by ky)`.`휴장일`"

#   상품 — ⑥ 의 대조를 코드로 박는다. 키는 **문자열**이다.
PRODUCTS = [("65", "KTB3", "국채선물 3년"),
            ("67", "KTB10", "국채선물 10년"),
            ("70", "KTB30", "국채선물 30년")]

#   영합이 되는 네 칸(⑤). `기관계` 는 여기 있지만 **그림에는 안 쌓는다** — 대사용이다.
TOP = ["외국인합", "기관계", "개인", "기타법인"]

#   문턱을 거는 대상 — `기관계` 의 구성 7.
PARTS = ["증권사", "투자신탁", "보험", "기금공제", "은행", "종금저축", "정부"]

#   문턱 밖 — 영합 네 칸의 **틀**이라 100 을 못 넘어도 그린다(⑧).
FRAME_HEAD = "외국인합"
FRAME_TAIL = ["개인", "기타법인"]

#   표의 행 순서. `기관계` 는 구성 7의 합이라 **맨 끝 대사 행**으로 둔다.
ORDER = [FRAME_HEAD] + PARTS + FRAME_TAIL + ["기관계"]

#   ⑧ [OWNER 2026-11-03] 「100계약 이상이면 반영해서 그려주는 걸로」. 단위는 계약(⑦).
THRESHOLD = 100
#   문턱 아래를 모으는 칸. 이름 뒤에 **묶인 수**를 붙여서 조용히 줄지 않게 한다.
BAND = "기타 기관"

#   계열색 칸 수 — `components/charts/theme.ts::SERIES_COUNT` 와 **같아야 한다.**
#   넘으면 ECharts 가 색을 돌려 쓰고 두 분류가 같은 색이 된다.
SERIES_COUNT = 11

#   ④ 옛 이름 → 새 이름. 2025-12-16 에 바뀌었다.
MERGE = {"금융투자": "증권사", "투신": "투자신탁", "연기금": "기금공제"}

#   ② 두 원천의 이름 짝. 값으로 맞춰 확인한 것이고 추측이 아니다.
PAIR = {"외국인합": "외국인", "증권사": "금융투자", "투자신탁": "투신",
        "기금공제": "연금", "종금저축": "기타금융", "보험": "보험", "은행": "은행",
        "개인": "개인", "기타법인": "기타법인", "기관계": "기관계"}

#   장중 경로의 30분 눈금(HHMMSS). 마지막 슬롯은 따로 붙인다.
MARKS = [90000, 93000, 100000, 103000, 110000, 113000, 120000, 123000,
         130000, 133000, 140000, 143000, 150000, 153000]

WIN_DATE = 20          # 일별 발산 스택 창(영업일)
PATH_PRODUCTS = ["65", "67"]   # 장중 경로를 그릴 상품 둘

#   ── 수급 캔들 — 2026-11-09, [OWNER] 「flow ohlc로 ㄱㄱ」 ──────────────────────
#
#   ★★★ **가격 캔들이 아니다. «누적순매수 경로»의 캔들이다.**
#     이 표의 `bid_volume`·`ask_volume` 은 그날 누적이므로(머리 ①) 하루 안의 슬롯 값이
#     그대로 누적 경로다. 그 경로의 첫·최대·최소·마지막이 시·고·저·종이 된다.
#     ⇒ **일별 순매수 한 수가 숨기는 「되토」가 보인다** — 실측 2026-11-06 외국인합 KTB3 은
#       −1,906 으로 출발해 10:30 에 +7,029 까지 샀다가 11:00 에 2,436 을 되토하고 다시 쌓아
#       +7,557 로 끝났다. 일별 수(+7,557)만 보면 그 하루가 **한 방향**으로 보인다.
#
#   ⚠ **가격이 아니므로 「고가」의 뜻이 다르다.** 여기 「고」는 그날 «가장 많이 사 둔 순간」이고
#     거래된 값이 아니다. 화면이 이 글자를 그대로 쓰면 가격 캔들로 읽히므로 라벨을 달리 적는다.
#   ⚠ 색은 가격 캔들과 **같은 축**이다 — `rules/frontend.md` 가 `good='up'` 을
#     「가격(국채선물·현물)·**순매수**」에 함께 걸어 뒀다. 많이 사면 좋음(초록)이다.
#   ★ 2026-11-09 [OWNER] 120 → **250**. 까닭은 길이가 아니라 **같음**이다 —
#     선물 일봉 캔들(`dump_scan_ta.WINDOW_1Y`)이 250 이라, 두 화면의 캔들이 다른 창을
#     보면 사람이 둘을 겹쳐 읽고 틀린 결론을 낸다. 창은 한 수로 맞춘다.
OHLC_DAYS = 250                              # 캔들 창(영업일) — `WINDOW_1Y` 와 같은 수

#   ★ 2026-11-09 [OWNER] 「flow 에서 쌓아서 만드는 것도 이제 **개별 주체들**에 대해서
#     OHLC 로 그려주시고」 ⇒ 머리 둘에서 **개별 주체 전부**로 넓혔다.
#     `기관계` 는 구성 7 의 **합**이라 개별 주체가 아니다 — 캔들에서 뺀다(표에는 남는다).
#     그러면 외국인합 · 증권사 · 투자신탁 · 보험 · 기금공제 · 은행 · 종금저축 · 정부 ·
#     개인 · 기타법인 **열**이고, 화면은 코이핀 `lot` 상한인 아홉까지 **크기 순**으로 깐다
#     (고르는 일은 화면이, 수는 덤프가 — 덤프는 열을 다 내고 숨기지 않는다).
OHLC_INVESTORS = [FRAME_HEAD] + PARTS + FRAME_TAIL
#   부품(`components/charts/Candles.tsx`)이 이 글자를 **단언**한다. 한쪽만 고치면 멈춘다.
OHLC_ORDER = "시 · 고 · 저 · 종"


def _f(x: object) -> float | None:
    """NULL·NaN 은 **0 이 아니다.** 못 잰 것은 None 으로 넘긴다."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    return None if f != f else f


def _int(x: object) -> int | None:
    f = _f(x)
    return None if f is None else int(round(f))


def business_days_between(dbro, after: str, before: str) -> int:
    """KR 영업일로 센 나이 — `dump_flow_daily.py` 와 **같은 정의**다(두 자리에 다른 정의를
    두면 같은 화면에서 신선도가 달라진다). 주말과 `휴장일` 표를 뺀다."""
    hol = {str(x) for x in dbro.query(
        f"SELECT 기준일 FROM {HOLIDAY} WHERE 기준일 > :a AND 기준일 < :b",
        {"a": after, "b": before})["기준일"].astype(str)}
    d0 = dt.date.fromisoformat(after) + dt.timedelta(days=1)
    d1 = dt.date.fromisoformat(before)
    n = 0
    while d0 < d1:
        if d0.weekday() < 5 and d0.isoformat() not in hol:
            n += 1
        d0 += dt.timedelta(days=1)
    return n


def _slot_label(t: int) -> str:
    """HHMMSS 정수 → `HH:MM`. 날 치수가 아니라 **원천의 수를 읽는 것**이다."""
    return f"{t // 10000:02d}:{(t // 100) % 100:02d}"


#   상품 → 1분봉 가격 표. ★ **두 표의 열 형이 다르다**(실측 2026-11-04 ·
#   `dump_brief_intraday.py` 머리에 그 표가 있다): 3년은 `일자`=date·`일자시간`=time,
#   10년은 둘 다 datetime 이고 `시간` 은 엑셀식 분수다. ⇒ `시간` 을 **안 쓰고**
#   `DATE(일자)`·`TIME(일자시간)` 으로 좁힌다 — 함수가 두 형을 다 받는다.
#   ⛔ 저쪽 질의를 **베끼지 않고 자리를 가리킨다**: 여기는 「그날 하루」만 필요해서 식이
#     짧고, 저쪽은 400일을 끌어 기울기를 잰다. 같은 글을 두 자리에 두면 한 자리가 낡는다.
PRICE_TABLE = {"65": "intraday_ktb_m_price", "67": "intraday_lktb_m_price"}

#   슬롯과 비교할 수 있는 시각의 **꼴**. 글자 비교를 하므로 꼴이 틀리면 비교가 거짓이 된다.
_HHMM = re.compile(r"\d{2}:\d{2}")


def check_hhmm(ticks: list[tuple[str, float]], code: str) -> None:
    """분봉 시각이 `HH:MM` 꼴인가. **순수 함수라 자료 없이도 눌러 볼 수 있다.**

    ★★★ 처음엔 이 검사를 「결과」에 걸었다 — 「그날 가격이 움직였는데 슬롯이 전부 같으면
      멈춘다」. 심은 결함으로 눌러 보니 **두 번 다 안 울렸다**: 첫 번째는 그날 가격이 아직
      안 움직여서, 두 번째는 **그 시각에 분봉이 0행**이어서다(08:5x 에 돌렸다).
      ⇒ **자료에 기대는 자는 자료가 조용한 날 지키지 못하고, 지키지 못하는 날이 있는 자는
        없는 자다.** 그래서 ① 「꼴」을 보고 ② **DB 를 안 타는 함수**로 떼었다.
      실측 2026-11-11: `check_hhmm([('0 day', 1.0)], 'x')` → 울린다 ·
      `check_hhmm([('09:00', 1.0)], 'x')` → 조용하다.
    """
    bad = [t for t, _ in ticks[:50] if not _HHMM.fullmatch(t)]
    if bad:
        raise RuntimeError(
            f"⛔ {code} 분봉의 시각이 `HH:MM` 이 아니다: {bad[:3]} — pandas 가 `TIME()` 을 "
            "timedelta 로 싣는다(`'0 days 09:00:00'`). `dump_brief_intraday.hhmm` 를 지나라."
        )


def _price_at_slots(dbro, code: str, day: str, slots: list[str]) -> list[float | None]:
    """그날 분봉을 **슬롯 눈금에 맞춰** 집는다 — 「그 분 이하의 마지막 가격」.

    ★ 슬롯은 수급 누적의 눈금이고 분봉은 1분 격자다. 둘을 **같은 x 축**에 세우려면
      가격도 같은 눈금에서 집어야 한다 — 아니면 두 계열이 다른 시각을 가리킨다.
    ⚠ **거래량 0 인 분이 많고 그건 결측이 아니다**(값이 안 바뀐 분이다) ⇒ 「그 분 이하의
      마지막」이 맞는 집음이고, 선형보간은 없는 거래를 지어낸다.
    ⚠ 틱이 아직 없는 슬롯은 `None` 이다 — 0 으로 메우지 않는다(가격 0 은 없는 수다).
    """
    table = PRICE_TABLE.get(code)
    if not table:
        return [None] * len(slots)
    df = dbro.query(
        "SELECT TIME(`일자시간`) t, `현재가` p "
        f"FROM `infomax`.`{table}` WHERE DATE(`일자`) = :d "  # noqa: S608
        "ORDER BY TIME(`일자시간`)",
        {"d": day},
    )
    #   ⛔⛔ **`str(t)[:5]` 를 쓰지 마라 — 2026-11-11 에 이 자리에서 밟았다.** pandas 가
    #     `TIME()` 을 **timedelta** 로 실어서 `str()` 이 `'0 days 09:00:00'` 을 준다.
    #     앞 다섯 글자는 `'0 day'` 이고 그건 어느 슬롯 글자보다 **작아서**(`' ' < '9'`)
    #     `t <= s` 가 **모든 슬롯에서 참**이 됐다 ⇒ 열다섯 슬롯이 전부 **그날 마지막 가격**
    #     (=종가)을 받았다. 가드가 없는 자리라 **아무 오류도 안 났다** — 「온종일 103.83」을
    #     눈으로 보고서야 알았고, 그 수가 하필 그럴듯했다.
    #   ★ 자는 `dump_brief_intraday.hhmm` 다 — **거기 머리말에 이 함정이 이미 적혀 있었다.**
    #     베끼지 않고 가져다 쓴다(`macro_econ` 이 `macro_bbg` 의 `fetch` 를 쓰는 그 선례).
    from dump_brief_intraday import hhmm

    ticks: list[tuple[str, float]] = [
        (hhmm(r.t), float(r.p)) for r in df.itertuples(index=False) if r.p is not None
    ]
    #   ★★★ **자를 «결과»가 아니라 «모양»에 댄다.**
    #     첫 판의 자는 「그날 가격이 움직였는데 슬롯이 전부 같으면 멈춘다」였다. 심은 결함
    #     으로 눌러 보니 **안 울렸다** — 그날(2026-11-11 오전) 가격이 아직 안 움직여서
    #     조건에 걸리지 않았다. ⇒ 장이 조용한 날에는 지키지 못하는 자이고, **지키지 못하는
    #     날이 있는 자는 없는 자다.** 그래서 시각 글자의 **꼴**을 본다 — 자료와 무관하게
    #     깨진 파싱을 즉시 집는다(`'0 day'` 는 이 검사를 통과할 수 없다).
    check_hhmm(ticks, code)

    out: list[float | None] = []
    for s in slots:
        upto = [p for t, p in ticks if t <= s]
        out.append(upto[-1] if upto else None)
    return out


def _epoch_kst(day: str, hhmm: str) -> int:
    """`YYYY-MM-DD` + `HH:MM` → **KST 벽시계를 UTC 로 읽은** epoch 초.

    ★ `dump_scan_intraday.py::epoch` 와 **같은 규칙**이다 — 베낀 것이 아니라 같은 약속이고,
      달라지면 두 장중 그림의 x 축이 하루 어긋난다. LWC 의 시간축은 UTC 로 찍으므로
      벽시계를 UTC 인 척 넣어야 화면에 `09:00` 이 `09:00` 으로 선다.
    """
    return int(dt.datetime.combine(
        dt.date.fromisoformat(day), dt.time.fromisoformat(hhmm),
        tzinfo=dt.timezone.utc).timestamp())


def _sum_present(vals: list[float | None]) -> tuple[int | None, int]:
    """있는 것만 더하고 **못 잰 칸 수를 따로 센다.** 「0」과 「아직 못 잰다」를 안 섞는다."""
    got = [v for v in vals if v is not None]
    miss = len(vals) - len(got)
    return (int(round(sum(got))) if got else None), miss


def build() -> dict:
    import dbro

    today = dt.date.today().isoformat()
    codes = [c for c, _, _ in PRODUCTS]

    meta = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT deal_date) nd, MIN(deal_date) mn, "
        f"MAX(deal_date) mx FROM {TABLE}").iloc[0]
    asof = str(meta["mx"])
    age = business_days_between(dbro, asof, today)
    level = "current" if age == 0 else ("behind" if age == 1 else "stale")

    #   ★★★ 2026-11-11 — **창을 `OHLC_DAYS` 로 키운다.** 그릴 때 쓰는 것은 `win`(아래
    #     `dates[:WIN_DATE]`) 뿐이고, 이 목록이 길어서 달라지는 것은 **대사의 범위**다.
    #     전에는 `WIN_DATE + 1` 이라 아래 ⓐ 의 `last` 가 21일만 덮었고, 캔들 창은 250일이라
    #     **겹치는 21일만 대사되고 229일은 조용히 건너뛰었다**(실측 8%). 「종가가 같다」로
    #     읽히는데 열에 하나만 보는 자였다.
    #   ⇒ 값을 재고 정했다(2026-11-11): ⓐ 를 250일로 키우면 **3.66초 → 23.67초**(+20초).
    #     `underlying_code` 로 좁혀도 24.55 → 23.67 로 거의 안 줄고(GROUP BY 가 같은 범위를
    #     훑는다), JOIN 을 버리고 순수 GROUP BY 로 가면 12.42초지만 그건 **슬롯 시각만**
    #     비교하는 약한 자다(같은 시각에 행이 둘인 원천 결함을 못 본다).
    #     ⇒ 밤에 세 번 도는 일에 **+20초는 사는 값**이다 — 코드는 이 수 하나만 바뀐다.
    #   ⚠ 덤으로 `monoBreaks` 도 21일 → 250일을 센다(같은 축이고 raise 는 안 한다).
    dates = [str(x) for x in dbro.query(
        f"SELECT DISTINCT deal_date FROM {TABLE} ORDER BY deal_date DESC LIMIT :k",
        {"k": OHLC_DAYS})["deal_date"].astype(str)]
    if len(dates) < 2:
        raise RuntimeError("거래일이 둘도 안 된다")
    prev = dates[1]

    #   ① 마지막 슬롯 = 그날의 누적. MAX(deal_time) 으로 집는다.
    #   같이 MAX(bid_volume) 도 받아서 「마지막 == 최댓값」인지 센다 — 단조성 가드다.
    last = dbro.query(
        f"SELECT a.deal_date d, a.underlying_code c, a.investor i, "
        f"       a.bid_volume b, a.ask_volume s, m.mb, m.ms "
        f"FROM {TABLE} a JOIN ("
        f"  SELECT deal_date, underlying_code, investor, MAX(deal_time) mt, "
        f"         MAX(bid_volume) mb, MAX(ask_volume) ms FROM {TABLE} "
        f"  WHERE deal_date >= :lo GROUP BY deal_date, underlying_code, investor) m "
        f" ON a.deal_date = m.deal_date AND a.underlying_code = m.underlying_code "
        f"AND a.investor = m.investor AND a.deal_time = m.mt "
        f"WHERE a.deal_date >= :lo", {"lo": dates[-1]})
    last["d"] = last["d"].astype(str)
    last["c"] = last["c"].astype(str).str.strip()
    #   ④ 옛 이름을 새 이름에 합친다.
    last["i"] = last["i"].astype(str).map(lambda x: MERGE.get(x, x))
    mono_breaks = int(((last["b"] != last["mb"]) | (last["s"] != last["ms"])).sum())
    last["net"] = last["b"] - last["s"]

    win = dates[:WIN_DATE]
    w = last[last["d"].isin(win)]

    #   ★ 원천에 모르는 분류가 생겼나. 생기면 잔차 묶음이 조용히 담으므로 **이름으로** 적는다.
    unknown = sorted(set(w["i"].unique()) - set(ORDER))

    # ── ⑧ 문턱 실측 — 「이 화면이 그리는 모든 수」의 최댓값 ────────────────────────
    scope: dict[str, float] = {}

    def _note(series) -> None:
        for k, v in series.items():
            f = _f(v)
            if f is not None:
                scope[k] = max(scope.get(k, 0.0), abs(f))

    #   ⓐ 일별 · 상품 합 — 주 막대그래프가 그리는 수.
    by_sum = w.pivot_table(index=["d", "i"], values="net", aggfunc="sum").reset_index()
    _note(by_sum.groupby("i")["net"].apply(lambda s: s.abs().max()))
    #   ⓑ 일별 · 상품별 — 당일 표가 그리는 수.
    by_cell = w.pivot_table(index=["d", "c", "i"], values="net",
                            aggfunc="sum").reset_index()
    _note(by_cell.groupby("i")["net"].apply(lambda s: s.abs().max()))

    #   ⓒ 장중 슬롯 누적 — 경로 그림이 그리는 수. 같은 질의로 경로도 만든다(두 번 안 캔다).
    intra: dict[str, object] = {}
    for code in PATH_PRODUCTS:
        raw = dbro.query(
            f"SELECT investor i, deal_time t, bid_volume b, ask_volume s FROM {TABLE} "
            f"WHERE deal_date = :d AND underlying_code = :c", {"d": asof, "c": code})
        if raw.empty:
            continue
        raw["i"] = raw["i"].astype(str).map(lambda x: MERGE.get(x, x))
        raw["net"] = raw["b"] - raw["s"]
        intra[code] = raw
        _note(raw.groupby("i")["net"].apply(lambda s: s.abs().max()))

    scope_max = {k: int(round(v)) for k, v in scope.items()}
    split = [p for p in PARTS if scope_max.get(p, 0) >= THRESHOLD]
    banded = [p for p in PARTS if p not in split]
    band_name = f"{BAND}({len(banded)}개)" if banded else None
    drawn = ([FRAME_HEAD] + split + ([band_name] if band_name else []) + FRAME_TAIL)

    if len(drawn) > SERIES_COUNT:
        raise RuntimeError(
            f"그릴 분류가 {len(drawn)}개인데 계열색은 {SERIES_COUNT}칸뿐이다 — 색이 돌아간다. "
            f"THRESHOLD({THRESHOLD})를 올려 묶는 수를 늘려라.")

    # ── 그릴 한 줄을 만드는 한 자리. `get(name)` 이 그 칸의 수를 준다 ─────────────
    band_gaps = 0

    def drawn_row(get) -> tuple[list[int | None], int | None]:
        """돌려주는 것: (그릴 값들, 기관계). 묶음은 **잔차**다 — `기관계 − Σ(제 막대 구성)`.
        잔차와 「구성원의 명시 합」이 어긋나면 `band_gaps` 를 올린다(⑧)."""
        nonlocal band_gaps
        inst = _f(get("기관계"))
        out: list[int | None] = []
        for n in drawn:
            if n == band_name:
                if inst is None:
                    out.append(None)
                    continue
                res = inst
                for p in split:
                    v = _f(get(p))
                    if v is not None:
                        res -= v
                explicit = [_f(get(p)) for p in banded]
                got = [v for v in explicit if v is not None]
                if got and abs(sum(got) - res) > 0.5:
                    band_gaps += 1
                out.append(int(round(res)))
            else:
                out.append(_int(get(n)))
        return out, (None if inst is None else int(round(inst)))

    #   당일 단면 — 행이 분류, 열이 상품.
    cur = last[last["d"] == asof]
    pre = last[last["d"] == prev]
    cur_p = cur.pivot_table(index="i", columns="c", values="net", aggfunc="sum")
    pre_p = pre.pivot_table(index="i", columns="c", values="net", aggfunc="sum")

    def _pick(p, code: str):
        return lambda n: (p.loc[n, code] if (n in p.index and code in p.columns) else None)

    def _vals(p, name: str) -> list[int | None]:
        return [_int(_pick(p, c)(name)) for c in codes]

    #   화면이 「왜 이 분류가 묶였나」를 글자로 말할 수 있게 **문턱 판정을 행에 적는다.**
    def _band_of(name: str) -> str:
        if name == "기관계":
            return "aggregate"
        if name in PARTS:
            return "own" if name in split else "banded"
        return "frame"

    day_rows = []
    for name in ORDER:
        day_rows.append({
            "investor": name,
            "values": _vals(cur_p, name),
            "prev": _vals(pre_p, name),
            #   합계 항목인가 — 화면이 「쌓지 말 것」을 알아야 한다.
            "isAggregate": name == "기관계",
            #   ⑧ 문턱 판정과 그 근거(창 전체 최대 |순매수|, 계약).
            "band": _band_of(name),
            "scopeMax": scope_max.get(name),
        })

    #   ★ 상품마다 **한 번만** 부른다. 같은 칸에 두 번 부르면 `band_gaps` 가 두 번 센다.
    cur_drawn = [drawn_row(_pick(cur_p, c))[0] for c in codes]
    pre_drawn = [drawn_row(_pick(pre_p, c))[0] for c in codes]

    #   묶음 줄 — 표의 **대사 행**으로 선다(원천 분류가 아니므로 본문에 안 섞는다).
    band_row = None
    if band_name:
        bi = drawn.index(band_name)
        band_row = {
            "investor": band_name,
            "values": [v[bi] for v in cur_drawn],
            "prev": [v[bi] for v in pre_drawn],
            "isAggregate": False,
            "band": "band",
            "scopeMax": max((scope_max.get(p, 0) for p in banded), default=None),
            "members": banded,
        }

    #   ⑤ 영합 대사 — 네 상위 분류의 합은 0 이어야 한다. 못 잰 칸 수는 **따로** 센다.
    zero_sum, zero_missing = [], []
    for c in codes:
        v, m = _sum_present([_f(_pick(cur_p, c)(n)) for n in TOP])
        zero_sum.append(v)
        zero_missing.append(m)
    #   구성 7의 합 대 `기관계` — 같아야 한다.
    parts_sum, parts_missing = [], []
    for c in codes:
        v, m = _sum_present([_f(_pick(cur_p, c)(n)) for n in PARTS])
        parts_sum.append(v)
        parts_missing.append(m)
    #   ★ 이 레인의 대사 — **그리는 막대들의 합**도 0 이어야 한다(묶음이 잔차라서 구성으로 참).
    drawn_sum = [_sum_present([_f(x) for x in vals])[0] for vals in cur_drawn]
    drawn_sum_prev = [_sum_present([_f(x) for x in vals])[0] for vals in pre_drawn]

    #   표의 **대사 줄**. 코이핀은 설명 문장을 안 쓰고 수를 제 열 밑에 세운다 —
    #   영합 대사도 산문이 아니라 상품 열에 맞춘 한 **행**이어야 읽힌다.
    checks = [{"investor": "그린 막대 합", "values": drawn_sum, "prev": drawn_sum_prev,
               "isAggregate": False, "band": "check", "scopeMax": None}]

    #   장중 경로 — 30분 눈금. 누적이므로 「그 눈금 이하의 마지막 슬롯」을 집으면 된다.
    paths = []
    for code in PATH_PRODUCTS:
        raw = intra.get(code)
        if raw is None:
            continue
        tmax = int(raw["t"].max())
        marks = [m for m in MARKS if m <= tmax] + [tmax]
        slots: list[str] = []
        series: dict[str, list[int | None]] = {n: [] for n in drawn}
        aggregate: list[int | None] = []
        for m in marks:
            wslot = raw[raw["t"] <= m]
            if wslot.empty:
                continue
            slots.append(_slot_label(m))
            pick = wslot.sort_values("t").groupby("i").tail(1).set_index("i")["net"]
            vals, inst = drawn_row(lambda n: pick.get(n))
            for n, v in zip(drawn, vals):
                series[n].append(v)
            aggregate.append(inst)
        label = next(lab for c, _, lab in PRODUCTS if c == code)
        #   ★★★ **그날 분봉을 같은 눈금에 붙인다 — 2026-11-11.** 이 자리의 `absent` 가
        #     「자료는 있다 … 이 덤프가 아직 조인을 안 한다」였다(원장이 **할 수 있다**고
        #     적어 둔 유일한 칸이다). 없던 것은 자료가 아니라 **조인**이었다.
        #   ⚠ 가격은 **누적이 아니다** — 수급 막대와 **다른 축**에 선다(화면이 가른다).
        price = _price_at_slots(dbro, code, str(asof), slots)
        paths.append({"code": code, "label": label, "slots": slots,
                      "series": [{"investor": n, "values": series[n]} for n in drawn],
                      #   `기관계` 는 안 쌓고 **대사 줄**로만 들고 간다(⑤).
                      "aggregate": aggregate,
                      #   ⛔ **단위를 「원」이라 적지 않는다 — 2026-11-11 에 그렇게 적었고
                      #     거짓이었다.** 국채선물 가격 103.83 은 **지수 꼴의 가격**이지
                      #     원화 금액이 아니다(`dump_macro_fx.py:169` 가 「달러선물 1,334 대
                      #     국채선물 108」로 단위가 상품마다 다름을 적어 둔 그 자리다).
                      #     「103.830원」이 서면 열 머리가 거짓말을 한다 ⇒ **빈 단위**로 두고
                      #     무엇인지는 패널 머리의 출처 한 줄이 말한다(`scan_ta` 의 가격
                      #     멤버도 단위가 비어 있다).
                      #   ★ LWC 의 장중 축이 읽는 **epoch 초**. 「KST 벽시계를 UTC 로 읽은」
                      #     그 꼴이고 `dump_scan_intraday.py::epoch` 와 **같은 규칙**이다 —
                      #     한 리포에 시각 꼴이 둘이면 두 그림의 x 가 하루 어긋난다.
                      #   ⚠ `slots`(글자)는 그대로 둔다 — 표와 툴팁이 그걸 읽는다.
                      "times": [_epoch_kst(str(asof), s) for s in slots],
                      "price": {"table": PRICE_TABLE.get(code, ""), "unit": "",
                                "what": "선물 가격(지수 꼴) — 원화 금액이 아니다",
                                "digits": 3, "values": price,
                                "live": sum(1 for v in price if v is not None)}})

    #   ── 수급 캔들 — 날마다 누적경로의 시·고·저·종 ────────────────────────────
    #   같은 표를 **한 번 더** 캔다(위 ⓒ 는 asof 하루뿐이라 창을 못 만든다). 투자자를
    #   SQL 에서 좁혀 행을 줄인다 — 열하나 전부를 120일치 끌면 수백만 행이다.
    ohlc_dates = [str(x) for x in dbro.query(
        f"SELECT DISTINCT deal_date FROM {TABLE} ORDER BY deal_date DESC LIMIT :k",
        {"k": OHLC_DAYS})["deal_date"].astype(str)]
    ohlc_lo = min(ohlc_dates)
    codes_in = ", ".join("'" + c + "'" for c in PATH_PRODUCTS)
    #   ⚠ `MERGE` 가 별칭을 합치므로 **합치기 «전»** 이름으로 좁히면 놓친다. 원천 이름을
    #     그대로 받아 pandas 에서 합친 뒤 고른다 — 좁히는 것은 상품·날짜까지다.
    ob_raw = dbro.query(
        f"SELECT deal_date d, underlying_code c, investor i, deal_time t, "
        f"bid_volume b, ask_volume s FROM {TABLE} "
        f"WHERE deal_date >= :lo AND underlying_code IN ({codes_in})",
        {"lo": ohlc_lo})
    ob_raw["i"] = ob_raw["i"].astype(str).map(lambda x: MERGE.get(x, x))
    ob_raw["net"] = ob_raw["b"] - ob_raw["s"]
    ob_raw = ob_raw[ob_raw["i"].isin(OHLC_INVESTORS)]
    ob_raw = ob_raw.sort_values(["d", "c", "i", "t"])

    ohlc_series: list[dict] = []
    ohlc_recon: list[dict] = []
    for code in PATH_PRODUCTS:
        label = next(lab for c, _, lab in PRODUCTS if c == code)
        for name in OHLC_INVESTORS:
            part = ob_raw[(ob_raw["c"].astype(str) == code) & (ob_raw["i"] == name)]
            if part.empty:
                continue
            g = part.groupby("d")["net"]
            #   누적 경로라 **첫 슬롯이 시가**다(0 이 아니다) — 장 초반 방향이 거기 있다.
            o, hi, lo_, cl = g.first(), g.max(), g.min(), g.last()
            days = [str(x) for x in o.index]
            bars = [[_int(o[d2]), _int(hi[d2]), _int(lo_[d2]), _int(cl[d2])] for d2 in o.index]
            #   ★ **크기**를 같이 낸다 — 화면이 아홉을 고를 때 쓸 자. 손으로 고르면
            #     「왜 이 아홉인가」가 코드 밖에 남고, 그러면 다음 사람이 다르게 고른다.
            #     자는 **그 창의 |누적| 최댓값**(계약) — 많이 움직인 주체가 먼저 선다.
            span = max((abs(x) for b in bars for x in b if x is not None), default=0)
            ohlc_series.append({
                "code": code, "label": label, "investor": name,
                "order": OHLC_ORDER, "window": len(days),
                "from": days[0] if days else None,
                "asof": days[-1] if days else None,
                "scale": int(span),
                "dates": days, "bars": bars,
            })
            #   ★★★ **대사 — 두 길이 같은 수를 가리키나.** 캔들의 «종» 은 그날 마지막
            #     슬롯이고, 위 ⓐ 의 `last`(MAX(deal_time) 한 행)도 그날 마지막 슬롯이다.
            #     길이 둘인데 수가 갈리면 한쪽이 슬롯을 잘못 집은 것이다.
            #     ⚠ 이 자리가 없으면 캔들은 「그럴듯한 수」로 영영 조용히 틀릴 수 있다 —
            #       고·저는 비교할 짝이 없고, 종만 짝이 있다.
            #   ⚠⚠ **장중에는 «오늘»을 대사에서 뺀다 — 경합이다.** 위 ⓐ 와 이 창은 같은 표를
            #     **두 번** 캐고, 그 사이에 체결이 들어오면 오늘의 마지막 슬롯이 달라진다.
            #     실측 2026-11-11 09:0x: 손으로 돌렸더니 「외국인합 1일」로 빨개졌고 09:20 에는
            #     초록이었다(내 변경을 빼도 같았다).
            #   ★ **덮지 않는다 — 좁힌다.** 어제까지는 둘 다 얼어 있으므로 거기서 갈리면 그건
            #     진짜 결함이다. 그래서 **오늘 하루만**, 그것도 **장이 열려 있을 때만** 뺀다.
            #     뺀 것은 `recon.live` 로 **세어서 싣는다** — 조용히 지나가지 않는다.
            #   ⚠ 예약(22:45·08:45·16:10)은 장중이 아니라 이 길을 안 탄다. 사람이 장중에 손으로
            #     돌릴 때만 만나고, 그때 「내 변경 탓」으로 읽히는 것이 이 자의 진짜 비용이었다.
            now_kst = dt.datetime.now()
            open_now = dt.time(8, 45) <= now_kst.time() <= dt.time(16, 0)
            today_iso = now_kst.date().isoformat()

            want = last[(last["c"].astype(str) == code) & (last["i"] == name)]
            want = want.set_index(want["d"].astype(str))["net"]
            same = diff = live = 0
            for d2, v in zip(days, [b[3] for b in bars]):
                if d2 in want.index:
                    if int(want[d2]) == v:
                        same += 1
                    elif open_now and d2 == today_iso:
                        live += 1
                    else:
                        diff += 1
            #   ★★★ **이 자는 읽히는 것보다 «좁았다» — 2026-11-11 에 탐침으로 알고 그날 넓혔다.**
            #     ⓐ 질의의 창이 `WIN_DATE + 1`(21일)이고 캔들 창은 `OHLC_DAYS` 250일이라
            #     겹치는 21일만 대사됐다(**8%**). 나머지 229일은 `want.index` 에 없어서
            #     **조용히 건너뛰었다** — 「종가가 같다」로 읽히는데 열에 하나만 보는 자였다.
            #     ⇒ 위 `dates` 의 LIMIT 을 `OHLC_DAYS` 로 키웠다(+20초, 재고 정했다).
            #     실측 2026-11-11: **20행 전부 250/250 · diff 0 · monoBreaks 0** — 넓혀 보니
            #     새 결함은 없었다. 즉 **수는 맞았고 자가 좁았다**(그걸 몰랐던 것이 문제다).
            #   ⛔ **다시 좁아지면 멈춘다.** 두 창이 어긋나면 이 자는 아무것도 안 보면서
            #     초록이 된다 — 이 리포가 이름 붙인 「울리지 않는 자」가 바로 그 모양이다.
            #     문턱을 1.0 이 아니라 0.9 로 둔 까닭: 어떤 주체가 **한 날 거래가 없으면**
            #     그 날은 `last` 에 행이 없어 정당하게 빠진다. 지금은 0 이지만 0 을 못 박으면
            #     조용한 날 하루에 밤일이 죽는다.
            checked = same + diff + live
            cover = checked / len(days) if days else 0.0
            if cover < 0.90:
                raise RuntimeError(
                    f"캔들 종가 대사가 창의 {cover:.0%} 만 돌았다 — {label}·{name} "
                    f"({checked}/{len(days)}일). ⓐ 창({dates[-1]}~)과 캔들 창"
                    f"({days[0] if days else '?'}~)이 어긋났다 — 자가 거의 아무것도 안 보면서 "
                    "초록이 된다. `dates` 의 LIMIT 이 `OHLC_DAYS` 인지 보라.")
            ohlc_recon.append({"code": code, "investor": name, "same": same, "diff": diff,
                               "live": live, "checked": checked, "window": len(days)})
            if diff:
                raise RuntimeError(
                    f"캔들의 종가가 일별 마지막 슬롯과 다르다 — {label}·{name} {diff}일. "
                    f"한쪽이 슬롯을 잘못 집었다.")

    #   일별 — 최근 WIN_DATE 영업일, 상품 합. **쪼갠 분류**를 쌓는다(영합).
    g = w.pivot_table(index="d", columns="i", values="net", aggfunc="sum")
    by_rows = []
    for k in sorted(g.index):
        vals, inst = drawn_row(lambda n: (g.loc[k, n] if n in g.columns else None))
        tot, _m = _sum_present([_f(x) for x in vals])
        by_rows.append({"label": k[5:], "date": k, "values": vals,
                        #   영합이라 합계는 0 이다 — 마커로 찍지 않고 **대사 칸**으로 넘긴다.
                        "total": None, "sourceTotal": tot,
                        #   그림에 안 쌓는 `기관계` — 표·툴팁이 아니라 대사용이다.
                        "aggregate": inst})
    by_date = {"from": win[-1], "to": win[0], "days": len(win), "rows": by_rows}

    #   ② 두 원천 대사 — 겹치는 가장 최근 날에서 (상품 × 분류) 를 맞춰 본다.
    m30 = dbro.query(
        f"SELECT COUNT(*) n, COUNT(DISTINCT trade_date) nd, COUNT(DISTINCT product) np, "
        f"MIN(trade_date) mn, MAX(trade_date) mx FROM {T30}").iloc[0]
    asof30_raw = str(m30["mx"])
    asof30 = f"{asof30_raw[:4]}-{asof30_raw[4:6]}-{asof30_raw[6:]}"
    both = asof if asof30 == asof else None
    recon_rows: list[dict] = []
    if both:
        b30 = dbro.query(
            f"SELECT a.product p, a.investor_nm i, a.cum_net_qty v FROM {T30} a JOIN ("
            f"  SELECT product, investor_cd, MAX(slot_time) mt FROM {T30} "
            f"  WHERE trade_date = :d GROUP BY product, investor_cd) m "
            f" ON a.product = m.product AND a.investor_cd = m.investor_cd "
            f"AND a.slot_time = m.mt WHERE a.trade_date = :d",
            {"d": asof30_raw})
        p30 = b30.pivot_table(index="i", columns="p", values="v", aggfunc="sum")
        for name in ORDER:
            nm2 = PAIR.get(name)
            a_v, b_v, gaps = [], [], []
            for code, prod, _ in PRODUCTS:
                x = _int(_pick(cur_p, code)(name))
                y = (_int(p30.loc[nm2, prod]) if (nm2 and nm2 in p30.index
                                                  and prod in p30.columns) else None)
                a_v.append(x)
                b_v.append(y)
                gaps.append(None if (x is None or y is None) else x - y)
            recon_rows.append({"investor": name, "paired": nm2, "a": a_v, "b": b_v,
                               "gap": gaps})
    cells = [g2 for r in recon_rows for g2 in r["gap"] if g2 is not None]
    recon = {
        "table": T30_LABEL,
        "asof": asof30,
        "rows": int(m30["n"]), "dates": int(m30["nd"]), "products": int(m30["np"]),
        "min": f"{str(m30['mn'])[:4]}-{str(m30['mn'])[4:6]}-{str(m30['mn'])[6:]}",
        "max": asof30,
        "sameDay": bool(both),
        "cells": len(cells),
        "exact": sum(1 for g2 in cells if g2 == 0),
        "pairs": recon_rows,
    }

    #   머리의 큰 수 — 주 분류 둘 × 상품 둘. 수준은 당일 누적, 변화는 전일 누적과의 차.
    #   `기관계` 는 **수**로는 두 번 안 센다(그림에만 안 쌓는다) — 외국인의 맞은편이라 남긴다.
    def _head(name: str, code: str, prod: str) -> dict:
        now = _int(_pick(cur_p, code)(name))
        bef = _int(_pick(pre_p, code)(name))
        return {"key": f"{name}-{prod}", "eyebrow": f"{name} {prod}",
                "level": now, "unit": "계약",
                "d1": None if (now is None or bef is None) else now - bef,
                #   순매수는 오르면 좋다 — 규약의 `good='up'` 자리다.
                "good": "up", "digits": 0}

    headline = [_head("외국인합", "65", "KTB3"), _head("기관계", "65", "KTB3"),
                _head("외국인합", "67", "KTB10"), _head("기관계", "67", "KTB10")]

    #   ⛔ 할 일 목록 — **화면에 안 뜬다.** [OWNER 2026-11-03] 「이 화면이 못 그리는 것」
    #   접기 패널을 없애고 **한 자리로 모은다**(`rules/frontend.md` 「코이핀을 복제한다」
    #   §계보 · 모으는 자리는 `today/status`). 버리는 게 아니라 **옮기는** 것이라 여기 남는다.
    #   말투도 건조하게 — 수와 명사로 끝낸다.
    absent = [
        {"id": "ktb5",
         "label": "국채선물 5년 (KTB5)",
         "reason": f"{TABLE_LABEL} 의 underlying_code 는 65 · 67 · 70 셋. KTB5"
                   f"(check_fut_code 의 A66…) 없음. {T30_LABEL} 의 KTB5 는 2026-11-02 "
                   f"신설 · 13,472행 전부 0 — 「안 돌았다」와 「미수집」 못 가름."},
        {"id": "spread",
         "label": "스프레드 거래 분해",
         "reason": "spread_bid_volume · spread_ask_volume 이 9,718,183행 중 863,550행"
                   "(8.9%)만 0 아님 · 2026-11-02 전부 0. 날짜×상품 수집 범위 미집계."},
        #   ★ 2026-11-09 **고쳤다 — 앞 글이 틀렸다.** 「선물 체결가 분봉 없음」이라 적혀
        #     있었는데 `infomax.intraday_ktb_m_price`(137만 행 · 1분 격자 · 08:46~15:45)가
        #     **있고** `dump_brief_intraday.py` 가 이미 읽는다. 없는 것은 자료가 아니라
        #     **이 덤프가 그 표를 조인하는 일**이다. (「없다」를 적기 전에 창고를 다 본다.)
        #   ★ 2026-11-11 **닫혔다.** 「이 덤프가 아직 조인을 안 한다」가 그날의 사실이었고
        #     이제 `paths[].price` 가 그날 분봉을 **슬롯 눈금에 맞춰** 싣는다. 원장에서
        #     지우는 것이 맞다 — 「없는 것」 목록에 있는 것을 두면 다음 사람이 또 짓는다.
        {"id": "ktb30-path",
         "label": "국채선물 30년 장중 경로",
         "reason": f"{asof} 슬롯 누적 최댓값 36계약(증권사 36 · 기관계 29 · 개인 29 · "
                   f"외국인합 0) — 문턱 {THRESHOLD}계약 미달. 일별·표에는 있음."},
    ]

    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "today": today,
        "asof": asof,
        "prev": prev,
        "unit": "계약",
        "source": {
            "table": TABLE_LABEL,
            "rows": int(meta["n"]), "dates": int(meta["nd"]),
            "min": str(meta["mn"]), "max": asof,
            "ageBusinessDays": age, "level": level,
        },
        "products": [{"code": c, "product": p, "label": lab} for c, p, lab in PRODUCTS],
        "top": TOP,
        "parts": PARTS,
        #   ⑧ 문턱 원장 — 화면이 이걸 **글자로** 말한다. 조용히 줄면 안 된다.
        "series": {
            "threshold": THRESHOLD,
            "unit": "계약",
            "scope": f"창 {len(win)}거래일 × 상품 {len(PRODUCTS)}(일별 합·상품별) "
                     f"+ {asof} 장중 슬롯 누적 {len(intra)}상품",
            "scopeFrom": win[-1],
            "scopeTo": win[0],
            #   그림이 쌓는 순서 = 계열색 번호. 화면이 이 순서로 넘긴다.
            "drawn": drawn,
            "split": split,
            "banded": banded,
            "bandLabel": band_name,
            "frame": [FRAME_HEAD] + FRAME_TAIL,
            "aggregate": "기관계",
            "seriesCount": SERIES_COUNT,
            #   각 분류의 창 전체 최대 |순매수|(계약) — 문턱 판정의 **근거**다.
            "max": {n: scope_max.get(n) for n in ORDER},
            #   잔차 묶음과 「구성원 명시 합」이 어긋난 칸 수. **0 이어야 한다.**
            "bandGaps": band_gaps,
            #   원천에 생긴 모르는 분류. 비어 있어야 한다.
            "unknown": unknown,
        },
        "headline": headline,
        "monoBreaks": mono_breaks,
        "day": {"date": asof, "rows": day_rows, "band": band_row, "checks": checks,
                "zeroSum": zero_sum, "zeroMissing": zero_missing,
                "partsSum": parts_sum, "partsMissing": parts_missing,
                "drawnSum": drawn_sum},
        "paths": paths,
        #   수급 캔들 — 누적경로의 시·고·저·종. 가격이 아니다(`OHLC_DAYS` 머리의 ★★★).
        "ohlc": {
            "order": OHLC_ORDER,
            "unit": "계약",
            "days": OHLC_DAYS,
            "investors": OHLC_INVESTORS,
            "what": "누적순매수 경로의 시·고·저·종 — 「고」는 그날 가장 많이 사 둔 순간이지 "
                    "거래된 값이 아니다",
            "series": ohlc_series,
            "recon": ohlc_recon,
        },
        "byDate": by_date,
        "recon": recon,
        "absent": absent,
    }


def main() -> None:
    data = build()
    s = data["source"]
    se = data["series"]
    print(f"  원천 {s['table']}")
    print(f"       행 {s['rows']:,} · 거래일 {s['dates']:,}일 · {s['min']} → {s['max']}")
    print(f"       나이 {s['ageBusinessDays']} 영업일 ({s['level']}) · 오늘 {data['today']}")
    print(f"  단조성 위반 {data['monoBreaks']} 건 (마지막 슬롯 ≠ 그날 최댓값)")
    print(f"\n  ── 문턱 {se['threshold']}{se['unit']} · {se['scope']} ──")
    for n, v in se["max"].items():
        if n == se["aggregate"]:
            mark = "합계(안 쌓음)"
        elif n in se["frame"]:
            mark = "틀(문턱 밖)"
        elif n in se["split"]:
            mark = "제 막대"
        else:
            mark = f"→ {se['bandLabel']}"
        print(f"     {n:<8} 창 max |순매수| {('·' if v is None else f'{v:,}'):>9}  {mark}")
    print(f"     그릴 분류 {len(se['drawn'])}/{se['seriesCount']}: {' · '.join(se['drawn'])}")
    print(f"     묶음 잔차 어긋남 {se['bandGaps']} · 모르는 분류 {se['unknown']}")
    d = data["day"]
    print(f"\n  영합 대사 {d['zeroSum']} (못 잰 칸 {d['zeroMissing']})")
    print(f"  그린 막대 합 {d['drawnSum']} · 구성7 합 {d['partsSum']} "
          f"(못 잰 칸 {d['partsMissing']})")
    r = data["recon"]
    print(f"  대사 {r['table']} · {r['min']} → {r['max']} · {r['dates']}일 · 상품 {r['products']}")
    print(f"       같은 날 {r['sameDay']} · 맞춰 본 칸 {r['cells']} 중 일치 {r['exact']}")
    for p in data["paths"]:
        print(f"  경로 {p['label']} 눈금 {len(p['slots'])} ({p['slots'][0]} ~ {p['slots'][-1]})"
              f" · 계열 {len(p['series'])}")
    print(f"  일별 {len(data['byDate']['rows'])}일 "
          f"({data['byDate']['from']} ~ {data['byDate']['to']}) · 계열 "
          f"{len(data['byDate']['rows'][0]['values'])}")
    print("  당일 표:")
    for row in data["day"]["rows"]:
        print(f"     {row['investor']:<8} {row['band']:<10} {row['values']}")
    if d["band"]:
        print(f"     {d['band']['investor']:<8} {'band':<10} {d['band']['values']} "
              f"← {' · '.join(d['band']['members'])}")
    for a in data["absent"]:
        print(f"  ⛔ {a['id']}: {a['reason'][:70]}")

    if "--write" not in sys.argv:
        print("  (안 썼다. `--write` 를 붙이면 쓴다)")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"[쓴 뒤 되읽음] {OUT.relative_to(WEB)} · 상품 {len(back['products'])} "
          f"· 그릴 분류 {len(back['series']['drawn'])} · 당일 행 {len(back['day']['rows'])} "
          f"· 경로 {len(back['paths'])} · 일별 {len(back['byDate']['rows'])} "
          f"· 대사 행 {len(back['recon']['pairs'])} · 못 쓴 것 {len(back['absent'])}")


if __name__ == "__main__":
    main()
