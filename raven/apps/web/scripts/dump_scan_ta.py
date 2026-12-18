"""탐색 › 기술지표 + 스크리너 → `public/data/scan_ta.json`.

    python scripts/dump_scan_ta.py            # 찍어만 본다
    python scripts/dump_scan_ta.py --write    # public/data/scan_ta.json 을 쓴다

[OWNER] 「기술지표를 자연어 단어로 쌓아서 트레이더가 테스트할 수 있게」.

── 2026-11-09: **열 금지를 풀었다** — 시가·고가·저가를 다시 집는다 ─────────────────
[OWNER 2026-11-09] 「2026-11-03: 고가·저가를 읽는 종을 전부 뺐다 > **이 결정 되돌릴게**」.

★★★ **되돌림의 근거가 「전제가 사라졌다」다.** 2026-11-03 에 고저를 뺀 까닭은 자료가
    없어서가 아니라 **일관성**이었다(아래 옛 글). 그 일관성은 「칩 문법이 계열마다 갈리면
    안 된다」였고, 같은 날 [OWNER 2026-11-09] 가 **블록 쌓아서 테크니컬 테스트하는 것
    자체를 폐기**하기로 정했다. ⇒ **지킬 문법이 없어지므로 제약도 없어진다.**
    고저는 이제 **칩의 입력이 아니라 그림의 주제**다(일봉 캔들) — 계열마다 갈리는 것이
    문법이 아니라 **그림의 유무**이고, 그건 「스프레드에는 캔들이 없다」로 끝난다.

⚠ **되돌린 것은 «열 금지» 하나다.** 고저를 읽던 **종 18개는 아직 안 되살렸다** — 되살리면
  칩이 18개 늘고 그 칩들은 폐기 예정인 쌓기 문법에 붙는다. 열이 열렸으므로 되살리는 것은
  이제 **언제든 되는 일**이고, 할지 말지는 폐기 범위가 정해진 뒤의 결정이다.
  되살릴 때 읽을 것: 아래 「뺀 18종」 목록 · `guard_bounds` 머리 · CCI 의 `pandas_ta` 결함.

── (옛 글, 보존) 2026-11-03: 고가·저가를 읽는 종을 **전부 뺐다** (종 30 → 12 · 칩 41 → 18) ──
[OWNER 2026-11-03] 「ㄴㄴ 걍 없애 그냥. 차라리 축소하고 일관성 가지는 게 나음」.

★★★ **자료가 없어서 뺀 것이 아니다.** `infomax.daily_ktb_price` 에는 시가·저가·고가가
    3,641행 **전부 있다**(2012-01-02~2026-11-02 · NULL 0). **일관성 때문에 뺐다.**
    고저를 쓰는 종은 국채선물에만 선다. 스프레드·플라이 같은 **구성 계열**은 종가 다리로
    만든 수라 고저가 **원리상 없다**(장중 다리를 따로 모으지 않는 한 영영 없다).
    칩 일부가 어떤 계열에는 되고 어떤 계열에는 안 되면 **같은 필터 문법이 둘로 갈린다**
    (캐논: 탐색과 검증이 같은 문법을 쓴다).

⚠ **「다 빼면 모든 칩이 모든 계열에 선다」는 과장이다 — 세 보고 고쳤다.** 고저를 뺀 뒤에도
  **거래량·미결제·순매수**를 읽는 칸이 남고 그것도 구성 계열에는 없다. 다만 그건 고가·저가와
  달리 [OWNER] 가 **남기라고 한 것**이다(「거래량·미결제약정은 남긴다」). 그래서 수를 손으로
  적지 않고 **`needs` 로 태그해 기계가 센다** — `counted.closeOnlyFamilies` ·
  `counted.closeOnlyChips`.
  ★ 2026-11-04: 그 셈도 **반쪽이었다.** 「종가만 읽나」 하나만 보면 비율로 읽는 지표가 섞여
    들어온다 ⇒ `counted.spreadFamilies`·`spreadChips` 를 더해 **두 축을 다 본** 수를 따로
    센다. 둘이 다른 수인 것이 사실이다(아래 「MR 보드」 절).

★ 판정은 이름이 아니라 **코드**로 했다 — 「그 종을 세는 함수가 `F.H`·`F.L`·`F.TP`
  (= (고+저+종)/3)·`high_adj`·`low_adj` 를 읽는가」 하나다. 이름으로 짐작했으면 **여섯을
  놓쳤다**: Keltner(ATR 경유) · MFI·VWAP(전형가 경유) · Chaikin(A/D 경유) · Elder Ray ·
  DMI/ADX. 앞 세션이 화면에 적어 둔 「고저가 필요한 종 12개」는 **18개가 맞다**.

뺀 18종 — DMI/ADX · 일목균형표 · Parabolic SAR · Vortex · 스토캐스틱 · CCI · Williams %R ·
  Ultimate · Aroon · ATR · Keltner · Donchian · MFI · Chaikin 자금흐름 · Elder Ray ·
  VWAP · 피보나치 되돌림 · 피봇.
남은 12종 — 이평 5·20·60·120 · MACD · TRIX · RSI · ROC · 볼린저 · 엔벨로프 · OBV ·
  Force Index. **거래량·미결제는 남는다** — 고가·저가가 아니다.

⛔ **종가로 다시 정의하지 않는다.** 「Donchian 을 종가 롤링 최대·최소로 바꾸면 되지 않나」는
   하지 않는다 — 같은 이름으로 다른 수를 내면 지운 것보다 나쁘다. 지웠다.

★ **CCI 는 고저(전형가)를 써서 뺐다**(2026-11-03). 그 라이브러리(`pandas_ta` 0.4.24)의
  CCI 가 괄호를 빠뜨린 결함이라는 사실은 `pandas-ta-broken-indicators` 메모에 있다.

★ 이 덤프가 읽는 열은 **시가·고가·저가·종가·거래량·미결제·내재수익률·수정듀레이션·
  외국인순매수**다(2026-11-09 에 앞 셋이 돌아왔다). `guard_columns` 는 **여전히** 프레임의
  열 집합을 `COLUMNS` 와 **글자까지** 맞춘다 — 금지가 풀린 것이지 가드가 풀린 게 아니다.
  가드를 지표마다가 아니라 **자료가 들어오는 문 한 곳**에 건 까닭은 그대로다:
  범위가 좁은 가드는 고친 자리만 지킨다(이 코퍼스에서 되풀이된 결함).

★★★ **고저가 돌아오면 「종가가 고저 밖」이 다시 수에 닿는다.** `daily_lktb_price` 의 2012년
  **6행**은 종가가 그날 저가·고가 밖이다(실측 2026-11-02 · `daily_ktb_price` 는 0).
  2026-11-03~11-08 동안은 그 열을 안 읽어서 아무 수에도 안 닿았는데, 이제 닿는다.
  ⇒ `guard_ohlc` 가 **센다.** 고치지 않는다(원천의 사실이다) — `defects` 에 적고
  캔들은 그 6행을 **그린다**(지우면 그림이 원천과 다른 말을 한다). 날짜 중복 defect 는 그대로.

── 2026-11-04: MR 보드 25계열에도 칩을 건다 ────────────────────────────────────
[OWNER 2026-11-03] 「기술지표 일원화했으면 **MR보드에서 다 연결해둔다거나** 이런거 다 어디갔냐」.

★★★ **까닭이 이 파일 안에 이미 적혀 있었다.** 아래 `absent["ta-irs"]` 가 2026-11-03 부터
    「고가·저가는 더 이상 까닭이 아니다 … 막는 것은 계열이 이 덤프에 안 들어온다는 것
    하나다」라고 적어 뒀다. 그 하나를 메운다 — 레거시가 계열을 **준다**:
    `:8200 /api/mr/history/{id}` 가 값 260일을 내고, 그것이 MR 보드가 제 밴드를 그리는
    바로 그 `vals` 다(`sauron-v2/backend/app/mr.py` `_row_and_history`).

★ **같은 칩 함수를 그대로 부른다.** `build_families`·`build_chips` 에 `avail`(읽을 수 있는
  자료의 집합)을 넘기고, 각 칩의 `needs` 가 그 집합에 없으면 **그 칩을 짓지 않는다.**
  칩 정의를 MR 쪽에 다시 적지 않는다 — 같은 낱말로 다른 조건을 내는 것이 이 코퍼스에서
  되풀이된 결함이고, 그걸 막는 가드가 `MR 계열의 칩이 … 글자까지 같다`다.

★★★ **막는 축이 하나가 아니라 둘이다.** 처음 판은 「`needs=close` 인 13 이 그대로 선다」로
    적었는데 **그게 틀렸다** — `ta_classic.py` 머리를 읽고 알았다: 「`x/MA−1` 은 0 근처에서
    터지고 JGB 2년은 0 을 지난다」. MR 계열은 **0 을 지나는 bp 스프레드**(BSS-3Y 가 지금
    −5.45bp)라 **비율로 읽는 지표의 부호가 뒤집힌다** — BSS 가 −5 → −4 로 **올라도**
    `C/C(−20) − 1 = +0.25` 가 「상승」으로 세어진다. 그래서 축을 둘로 둔다(`needs` · `level`).

실측 — 칩 18 가운데 MR 줄에 서는 것 **10** · 못 서는 것 **8**:
  · 자료(`needs`) 다섯 — 거래량 2(`obv_up`·`force_pos`) · 순매수 2(`nb_for_3up`·
    `nb_for_3dn`) · 미결제 1(`oi_up`). 스프레드·플라이는 종가 다리로 만든 수라 **원리상 없다.**
  · 계열 모양(`level`) 셋 — `roc20_pos`(비율) · `env_up`(배수 폭) · `trix_pos`(변화율).
    ⛔ **덧셈으로 다시 정의하지 않는다** — 같은 낱말이 두 조건을 가리키면 지운 것보다 나쁘다
    (위 Donchian 조항이 같은 말이다). 되살리려면 다른 이름으로 사전등록해야 한다.
  · 이격 둘(`ma60_up`·`x2060_pos`)은 **부호가 같아서 선다** — `b>0` 이면 `a/b−1>0 ⟺ a>b`
    이고 칩이 읽는 것은 부호뿐이다. 수의 꼴은 `kind` 를 따르고 가드가 그 꼴을 단언한다.

⚠ 그 10 가운데 **둘은 지금 재지지 않는다** — `z20_hi`·`z20_lo` 는 확장창 분위
  (최소 250관측 · 1일 지연)를 읽는데, 레거시가 내주는 이력이 **260일**이고
  (`mr.py:392` `HISTORY_N = 260`) z20 자체가 20일을 먹어 분위의 문턱을 못 넘는다.
  ⇒ 그 둘의 글자는 전 구간 `.`(**못 잼**)이고 `0`(꺼짐)이 아니다. 수를 손으로 적지 않고
  `mrLab.coverage` 로 **기계가 센다** — 이력이 길어지면 셈이 따라온다.
  ⇒ **지금 실제로 답이 나오는 칩은 여덟이다.** 「10」과 「8」을 섞지 않는다.

⛔ **MR 줄에는 `retBp` 를 싣지 않는다.** 스프레드 한 단위의 손익은 명목·DV01·캐리·레짐
   게이트가 붙는 산술이고 레거시 `/api/mr/strategy` 가 이미 그걸 낸다. 여기서 두 번째
   판본을 만들면 같은 전략의 성적이 두 자리에서 갈린다 ⇒ MR 쪽은 **거르개까지**이고
   칩 묶음을 과거에 올리는 칸(`runChips`)은 국채선물에만 선다.

── 어디서 가져오나 ─────────────────────────────────────────────────────────────
지표를 다시 짜지 않는 것이 이 덤프의 규율이다. 정본이 남의 리포에 있으면 거기서 부른다.
**수를 손으로 적지 않는다** — `families` 는 `len(catalog)` 이고 `counted` 는 `origin` 을
센다(「37파일」을 손으로 적었다가 틀린 전례: `dump_macro_common.store_count` 머리).

| 자리 | 이 덤프에서 |
|---|---|
| `01_research/ktb-macro-ta/ta_classic.py` | **6종**(이평 넷 · MACD · RSI) + 사전등록 칩 7 |
| `01_research/ktb-ta-lane/scanner/rules_impl.py` | **3종**(볼린저 · OBV · Force Index) |
| `01_research/ktb-ta-lane/ktbta/p2_indicators.py` | **1종**(ROC) |
| `pandas_ta` 0.4.24 | **1종**(TRIX) |
| 여기서 잼 (리포·라이브러리 어디에도 없다) | **1종**(엔벨로프) |

★ `pandas_ta` 는 import 가 깨져 있다 — `maps.py` 가 `importlib.metadata` 를 쓰면서
  import 하지 않아 `AttributeError` 가 난다. `import importlib.metadata` 를 먼저 하면
  고쳐진다. **라이브러리를 고치지 않는다**(남의 코드) — 여기서 한 줄 먼저 import 한다.

── 자료 ─────────────────────────────────────────────────────────────────────────
`infomax.daily_ktb_price`   3,641행 · 2012-01-02 ~ 2026-11-02 · 종가/거래량 NULL 0
`infomax.daily_lktb_price`  3,642행(중복 하루) · 같은 구간
    집는 열: `일자` `시가` `고가` `저가` `종가` `거래량` `미결제약정수량`
             `선물내재수익률` `수정듀레이션`
    표에 더 있고 **안 집는 것**: `매수성향체결수량` `매도성향체결수량` `저평가`.
    ⚠ 열은 **이름으로** 집는다 — 표의 열 **순서**가 시가·**저가·고가**(고저가 뒤집힌 순서)라
      자리로 집으면 고가와 저가가 조용히 바뀐다. `guard_ohlc` 가 `고가 ≥ 저가` 로 그것도 센다.
`infomax.daily_ktb_positions` / `daily_lktb_positions`  3,646 / 3,645행
    집는 열: `일자` `외국인합순매수수량` — 수급 칩 둘이 읽는 자리.

⛔ 장중 분봉(`intraday_ktb_m_price` 137만)은 **쓰지 않는다.** 이 화면의 칩은 일별
   상태이고, 분봉을 일봉으로 다시 접으면 이미 있는 일봉과 다른 수가 두 자리에 생긴다.

── 손익을 재는 단위 ─────────────────────────────────────────────────────────────
`선물내재수익률`(%)이 표에 **직접 있다.** 그래서 `ta_classic.px_per_bp` 의 회귀 환산이
필요 없다 — `retBp(t) = −(y(t) − y(t−1)) × 100` 이 「롱 선물 1단위가 그날 번 bp」다.
회귀 환산과 **대사**해서 상관을 `guards` 에 남긴다(두 길이 같은 수를 가리키는지).

── 비용·채택 기준 [OWNER] ────────────────────────────────────────────────────────
· 비용 **거래 한 번 0.5bp · 왕복 1bp**, 다리가 아니라 거래 단위.
· 채택 기준 **Calmar = 연환산bp ÷ MDD bp**.
  ★ `refine.py` §② 가 못 박아 둔 것: Calmar 는 **평가**에 쓰고 **선택**에는 쓰지 않는다
    (MDD 가 분모라 낙폭이 운 좋게 작았던 후보가 1등이 된다 — 6단계에서 거래 6건·
    MDD 0.7bp 에 Calmar 12.6 이 나왔다). 그래서 MDD 하한 **1bp**(`refine.py:131`)를
    그대로 쓰고, 화면은 Calmar 를 순위가 아니라 **성적표 칸**으로 둔다.
· 겹치지 않는 창이 정본 — h 일마다 한 번만 표본을 뽑는다. 독립관측 **20 미만은 판정하지
  않는다**(`ta_classic.MIN_INDEP`). 매일 뽑으면 h=60 에서 독립관측 3개가 「거래 9건·
  적중 100%」로 보인다.

⚠ **이 덤프는 판정을 내지 않는다.** 칩을 쌓아 보는 칸은 전표본 **탐색**이고 사전등록
  레인의 판정이 아니다. 부호(롱·숏)도 자료에서 고르지 않는다 — 트레이더가 고른다.
  자료에서 고르면 그 순간 표본 안을 들여다본 것이 되고, 화면이 그걸 성과처럼 보인다.
"""
from __future__ import annotations
import os

import importlib.metadata  # noqa: F401  ← pandas_ta/maps.py 가 이걸 import 안 한다(머리 ★)
import datetime as dt
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent            # apps/web/scripts
WEB = HERE.parent                                 # apps/web
ROOT = HERE.parents[4]                            # …/Project
OUTDIR = WEB / "public" / "data"

#   남의 리포를 **import 로** 끌어 쓴다. 지표를 다시 짜지 않는 것이 이 덤프의 규율이고,
#   정본이 그쪽에 있으므로 거기서 부른다. 경로는 여기 한 곳에만 적는다.
LANE = ROOT / "01_research" / "ktb-ta-lane"
MACRO_TA = ROOT / "01_research" / "ktb-macro-ta"
COLLECT = ROOT / "03_data" / "collect"
for p in (str(LANE), str(MACRO_TA), str(COLLECT)):
    if p not in sys.path:
        sys.path.insert(0, p)

import numpy as np                                                       # noqa: E402
import pandas as pd                                                      # noqa: E402
import pandas_ta as pta                                                  # noqa: E402

import dbro                                                              # noqa: E402
from dump_macro_common import num, range_pos, stamp, write               # noqa: E402
from ktbta import p2_indicators as P2                                    # noqa: E402
from scanner import rules_impl as RI                                     # noqa: E402
from ta_classic import indicators as classic                             # noqa: E402

#   사전등록 조건 일곱의 **이름 정본**. `ta_classic` 이 아니라 `refine` 에 있다
#   (`refine.py:63` · `backtest.py:54` · `combo.py:69` 셋이 글자까지 같다).
#   베껴 적지 않고 **그쪽에서 읽는다** — 그쪽이 늘거나 줄면 여기 단언이 먼저 깨진다.

NAME = "scan_ta"
WINDOW_1Y = 250
HORIZONS = (1, 5, 20, 60)
COST_PER_TRADE_BP = 0.5          # [OWNER] 거래 한 번 0.5bp
COST_ROUNDTRIP_BP = 1.0          # [OWNER] 왕복 1bp
MIN_INDEP = 20                   # ta_classic.MIN_INDEP — 독립관측 미만은 판정하지 않는다
MDD_FLOOR_BP = 1.0               # refine.py:131 — 0 나눗셈 폭발 차단
MIN_OBS_Q = 250                  # refine.py — 확장창 분위의 최소 관측

INSTRUMENTS = [
    {"id": "ktb3", "label": "3년 국채선물", "px": "infomax.daily_ktb_price",
     "pos": "infomax.daily_ktb_positions"},
    {"id": "ktb10", "label": "10년 국채선물", "px": "infomax.daily_lktb_price",
     "pos": "infomax.daily_lktb_positions"},
]

#   MR 보드 25계열(BSS · 퓨처스왑 · IRS 커브 · 플라이)의 **계열**은 레거시가 정본이다.
#   보드가 제 밴드를 그리는 그 `vals` 를 그대로 받는다 — 우리가 다리로 다시 만들면
#   같은 스프레드가 두 자리에서 다른 수가 된다(캐논 「흡수한 코드의 숫자를 바꾸지 않는다」).
MR_BASE = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/"

#   레거시가 썰어 주는 이력 길이. **실측값이고 우리가 고르는 수가 아니다** —
#   `sauron-v2/backend/app/mr.py:392` 의 `HISTORY_N` 이다. 바뀌면 아래 가드가 먼저 말한다.
MR_HISTORY_N = 260

MR_SOURCE = "sauron-v2 :8200 /api/mr/board + /api/mr/history/{id}"

#   ★ 읽을 수 있는 자료·계열 모양의 집합. 국채선물은 다섯 다 되고, 구성 계열(스프레드·
#     플라이)은 `close` 하나뿐이다 — 거래량·미결제·순매수가 **원리상 없고**(장중 다리를
#     따로 모으지 않는 한 영영 없다) **0 을 지난다**(BSS-3Y 가 지금 −5.45bp 다).
#     이 집합이 `build_families`·`build_chips` 의 유일한 손잡이다.
AVAIL_FUTURES = frozenset({"close", "highlow", "open", "volume", "flow", "oi", "positive"})
AVAIL_SPREAD = frozenset({"close"})


# ── 자료 ────────────────────────────────────────────────────────────────────────

def dedupe_by_date(df: pd.DataFrame, where: str, dupes: list[dict]) -> pd.DataFrame:
    """같은 날짜가 두 번 적힌 행을 **내용이 똑같을 때만** 하나로 줄인다.

    ★★★ 실측 2026-11-02: 네 표 전부에 날짜 중복이 있다 — `daily_ktb_price` 0 ·
    `daily_lktb_price` 1(2026-07-30) · `daily_ktb_positions` 4 · `daily_lktb_positions` 3.
    열 전부가 글자까지 같아서 **수집기가 같은 행을 두 번 넣은 것**이다.

    ⚠ 이게 조용히 틀리는 자리였다. 가격표 3,640행에 순매수표를 왼쪽 조인했더니 결과가
    **3,644행**이 됐다 — 중복된 날의 가격 행이 복제되면서 그날이 두 번 세어진다.
    롤링 창이 하루씩 밀리고 수가 전부 조금씩 틀린다. 처음 판이 그랬고 **행 수를 세서**
    잡았다(「관측 3644」가 표의 3,640 과 달랐다).

    내용이 **다르면 줄이지 않고 멈춘다.** 그건 중복이 아니라 **충돌**이고, 어느 쪽이
    맞는지 이 덤프가 고를 수 없다."""
    dup = df["d"].duplicated(keep=False)
    if not bool(dup.any()):
        return df
    g = df[dup]
    same = g.groupby("d", sort=True).nunique(dropna=False).max(axis=1)
    conflict = [str(k)[:10] for k, v in same.items() if v > 1]
    if conflict:
        raise GuardFailed(
            where + " 에 같은 날짜가 **다른 내용**으로 적혀 있다: " + " · ".join(conflict))
    dupes.append({"where": where, "rows": int(dup.sum()) - int(g["d"].nunique()),
                  "dates": [str(x)[:10] for x in sorted(g["d"].unique())]})
    return df.drop_duplicates(subset=["d"], keep="first").reset_index(drop=True)


#   ★★★ **이 덤프가 집는 열은 여기 적힌 아홉뿐이다.** 자료가 들어올 문이 여기 하나이고,
#     `guard_columns` 가 프레임을 이 집합과 **글자까지** 맞춘다. 가드를 지표마다 걸지 않고
#     문 한 곳에 건 까닭: 범위가 좁은 가드는 고친 자리만 지킨다.
#     `rules_impl` 의 헬퍼가 기대하는 이름이 대문자(`F.C`·`F.V`)라 SQL 에서 바로 그렇게 집는다.
#
#   ★ 2026-11-09 에 `O`·`H`·`L` 이 돌아왔다([OWNER] 「이 결정 되돌릴게」 — 머리 ★★★).
#     `rules_impl` 의 고저 헬퍼가 기대하는 이름도 `F.H`·`F.L` 이라 같은 글자로 집는다 —
#     종 18개를 되살릴 때 **열을 다시 건드릴 일이 없다.**
COLUMNS = ("C", "H", "L", "O", "OI", "V", "md", "nb_for", "y")

#   종·칩이 **종가 말고 무엇을 더 읽나.** 구성 계열(스프레드·플라이)은 종가 다리로 만든 수라
#   아래 셋 중 `close` 가 아닌 것은 그쪽에 없다. [OWNER 2026-11-03] 거래량·미결제는 남긴다 —
#   고가·저가가 아니기 때문이다. 대신 **어디까지 서는지를 수로 적는다**(`counted.closeOnly*`).
NEEDS = {
    "close": "종가만 — 구성 계열에도 선다",
    "highlow": "고가·저가 — 국채선물만",
    #   ★ 2026-11-11 에 더했다. `O` 열은 전부터 있었지만(`COLUMNS`) 「고저가 있으면 시가도
    #     있다」로 묶어 쓰면 **두 축을 한 필드에 지는 것**이고, 그러면 BOP·QStick 이 어느
    #     축으로 막혔는지 코드가 말하지 못한다 — 이 묶음이 2026-11-09 에 벌어진 그 까닭이다.
    "open": "시가 — 국채선물만",
    "volume": "거래량 — 국채선물만",
    "flow": "투자자별 순매수 — 국채선물만",
    "oi": "미결제약정 — 국채선물만",
}

#   ★★★ **`needs` 는 «여럿»이다 — 2026-11-09 에 글자 하나에서 묶음으로 벌렸다.**
#     고저를 읽는 종 18개를 되살리면서 걸렸다: MFI·Chaikin·VWAP 는 **고저와 거래량을 둘 다**
#     읽는다. 글자 하나로는 적을 수가 없고, 그렇다고 「국채선물엔 둘 다 있으니 `highlow` 로
#     충분하다」로 적으면 **두 축을 한 필드에 지는 것**이다 — 이 파일이 아래 `LEVELS` 머리에서
#     스스로 금지한 모양이고, 그 순간 코드가 「어느 축으로 막혔나」를 말하지 못한다.
#     ⇒ `needs` 는 **태그 묶음**이고 `stands()` 가 **전부** 있는지 본다.

#   종·칩이 계열의 **모양**에 걸는 요구. `needs` 와 다른 축이다 — 한 필드에 두 뜻을 지면
#   코드가 어느 축으로 막혔는지 말하지 못한다(캐논 `byFamily` 머리의 그 규칙).
#
#   ★★★ **까닭이 `ta_classic.py` 머리에 적혀 있다**: 「`x/MA−1` 은 0 근처에서 터지고 JGB
#     2년은 0 을 지난다」. 그래서 그쪽은 계열을 `price`/`rate` 로 가르고 이격을 **비율**과
#     **차**로 다르게 짓는다. MR 계열은 bp 스프레드이고 0 을 지나므로 `rate` 다.
#     ⇒ 비율로만 정의되는 지표(ROC · 엔벨로프 · TRIX)는 **거기서 부호가 뒤집힌다**:
#       BSS 가 −5 → −4 로 **올라도** `C/C(−20) − 1 = 0.25 > 0` 이 「상승」으로 세어진다.
#     ⛔ 덧셈으로 **다시 정의하지 않는다** — 같은 낱말이 두 조건을 가리키면 지운 것보다
#       나쁘다(이 파일 머리의 Donchian 조항이 같은 말이다). **못 건다고 적는다.**
LEVELS = {
    "any": "부호 무관 — 0 을 지나는 계열에도 선다",
    "positive": "0 을 지나지 않는 계열만 — 배수·비율로 읽는다",
}


def stands(spec: dict, avail: frozenset[str]) -> bool:
    """이 종·칩이 `avail` 에서 서나. **판정하는 자리를 한 곳으로 둔다.**

    셋이 이 함수를 부른다 — 종 짓기 · 칩 짓기 · MR 쪽 기대 목록. 셋이 각자 판정하면
    「선물에 있는데 MR 에 없는 칩」을 가드가 못 가른다(범위가 좁은 가드의 그 병)."""
    want = spec["needs"]
    if isinstance(want, str):               # 옛 꼴을 받아도 같은 뜻으로 읽는다
        want = (want,)
    unknown = [w for w in want if w not in NEEDS]
    if unknown:
        raise GuardFailed(
            spec.get("id", "?") + " 의 needs 가 모르는 값이다: " + " · ".join(unknown))
    level = spec.get("level", "any")
    if level not in LEVELS:
        raise GuardFailed(spec.get("id", "?") + " 의 level 이 모르는 값이다: " + level)
    return all(w in avail for w in want) and (level == "any" or level in avail)


def load_instrument(spec: dict) -> tuple[pd.DataFrame, dict]:
    """일봉 **OHLCV** · 미결제 + 내재수익률 + 수정듀레이션 + 외국인 순매수.

    열은 **이름으로** 집는다 — 표의 열 순서가 시가·**저가·고가**라 자리로 집으면 고저가
    조용히 뒤집힌다. 시가·고가·저가는 2026-11-09 에 돌아왔다(머리 ★★★ · [OWNER]
    「이 결정 되돌릴게」). ⇒ 이제 `F.O`·`F.H`·`F.L` 이 **있다.**"""
    px = dbro.query(
        "SELECT `일자` AS d, `시가` AS O, `고가` AS H, `저가` AS L, `종가` AS C, "
        "`거래량` AS V, `미결제약정수량` AS OI, "
        "`선물내재수익률` AS y, `수정듀레이션` AS md "
        "FROM " + spec["px"] + " ORDER BY `일자`")
    pos = dbro.query(
        "SELECT `일자` AS d, `외국인합순매수수량` AS nb_for "
        "FROM " + spec["pos"] + " ORDER BY `일자`")
    px["d"] = pd.DatetimeIndex(px["d"])
    pos["d"] = pd.DatetimeIndex(pos["d"])
    raw_px, raw_pos = len(px), len(pos)
    dupes: list[dict] = []
    px = dedupe_by_date(px, spec["px"], dupes)
    pos = dedupe_by_date(pos, spec["pos"], dupes)
    F = px.merge(pos, on="d", how="left").set_index("d").sort_index()
    #   ★ 조인이 행을 **늘리지 않았나.** 늘면 그날이 두 번 세어지고 롤링 창이 밀린다.
    if len(F) != len(px) or not F.index.is_unique:
        raise GuardFailed(
            spec["px"] + " 조인이 행을 늘렸다: 가격 " + str(len(px)) + " → " + str(len(F)))

    meta = {
        "rows": int(len(F)),
        "rawRows": raw_px,
        "rawPosRows": raw_pos,
        "min": F.index.min().date().isoformat(),
        "max": F.index.max().date().isoformat(),
        "nullClose": int(F.C.isna().sum()),
        "nullVolume": int(F.V.isna().sum()),
        "nullForeign": int(F.nb_for.isna().sum()),
        "dupes": dupes,
    }
    return F, meta


# ── 리포·라이브러리 어디에도 없는 하나 ────────────────────────────────────────────
#   이름을 「여기서 잼」으로 **원장에 적는다.** 다음 사람이 「어디 있나」를 다시 찾지 않게.
#   이미 난 수에서 자리만 계산하는 산술이라 여기 있어도 된다.
#   ★ 짝이던 `fib_retrace`(피보나치 되돌림)는 2026-11-03 에 지웠다 — 롤링 고·저를 읽었다.

def envelope(close: pd.Series, n: int = 20, k: float = 0.01):
    """엔벨로프 — 이평 ± k%. `pandas_ta` 에도 리포에도 없다(실측).
    볼린저가 표준편차로 폭을 정하는 자리를 **고정 비율**로 바꾼 것이라 수식이 한 줄이다."""
    m = P2.sma(close, n)
    return m, m * (1.0 + k), m * (1.0 - k)


# ── 종 ──────────────────────────────────────────────────────────────────────────
#   한 칸 = 한 「종」. `members` 는 그 종이 내는 수들이고 `headline` 이 표에 서는 수다.
#   `origin` 은 **어느 파일의 어느 함수**인가 — 적을 수 없으면 그 종은 아직 못 짓는다.

def build_families(F: pd.DataFrame, avail: frozenset[str]) -> list[dict]:
    """`avail` 밖의 자료를 읽는 종은 **짓지 않는다.**

    ★ 「종가만 읽는 종을 고르는 일」을 두 번 하지 않는다. 선물에서 12종, 구성 계열에서
      10종이 나오는 것은 **같은 함수의 같은 정의**를 `avail` 로 썬 결과다. 따로 적으면
      같은 이름이 두 수를 내고, 그게 이 코퍼스에서 되풀이된 결함이다."""
    C = F.C
    #   ★★★ **전형가와 당일 범위를 여기서 더한다 — 2026-11-09.**
    #     `rules_impl` 의 고저 헬퍼(`cci`·`mfi`·`cmf`·`ad_line`)가 `F.TP`·`F.R` 를
    #     **이름으로** 읽는다. 식은 저쪽 것을 그대로 옮긴다(`scanner/features.py:124-125`) —
    #     여기서 다시 정의하면 같은 이름이 두 수를 낸다.
    #     ⚠ `avail` 에 `highlow` 가 없으면(구성 계열) 열이 아예 없으므로 더하지 않는다.
    if "highlow" in avail:
        F = F.copy()
        F["TP"] = (F.H + F.L + F.C) / 3
        F["R"] = F.H - F.L
    #   ★ 계열의 종류를 `avail` 에서 **끌어낸다** — 두 자리에 적으면 한 자리가 낡는다.
    #     0 을 지나지 않는 계열만 비율 이격(`price`)을 쓸 수 있다(`LEVELS` 머리 ★★★).
    kind = "price" if "positive" in avail else "rate"
    cls = classic(C, kind)                         # ta_classic 18개 (사전등록)
    bb_m, bb_up, bb_lo, bb_pctb, bb_bw = RI.bb(F, 20, 2.0)

    def fam(fid, group, label, formula, origin, lookback, members, headline, note="",
            needs=("close",), level="any"):
        #   ★ 정의역은 **멤버마다** 다르다. 처음엔 종 단위로 적었는데 Donchian 의
        #     `hi`(가격)가 `pos`(0~1) 의 범위에 걸려 가드가 빨개졌다 — 가드가 제 범위를
        #     잘못 잡은 쪽의 오류이고, 이 코퍼스에서 되풀이된 결함이다. 멤버로 내렸다.
        #     (Donchian 은 2026-11-03 에 지웠지만 규칙은 남는다.)
        head = next((mm for mm in members if mm["key"] == headline), None)
        #   `needs` — **이 종이 종가 말고 무엇을 더 읽나.** 구성 계열(스프레드·플라이)에는
        #   종가 다리밖에 없으므로, 이 값이 `close` 가 아니면 그쪽에서는 못 선다.
        #   손으로 「10/12」를 적지 않으려고 태그로 둔다 — 종이 늘면 셈이 따라온다.
        #   `level` — 계열의 모양에 걸는 요구(`LEVELS`). 다른 축이라 따로 적는다.
        return {"id": fid, "group": group, "label": label, "formula": formula,
                "origin": origin, "lookback": lookback, "members": members,
                "headline": headline, "bounded": (head or {}).get("bounded"), "note": note,
                "needs": needs, "level": level}

    def m(key, label, series, unit, digits, bounded=None, rail=False):
        """`rail=True` — 선언한 범위가 **내가 재서 고른 난간**이지 지표의 정의가 아니다.

        ★★★ 왜 가르나 — 2026-11-11. `pta.smi` 가 `scalar=1` 기본이라 SMI 를 **±1** 로 냈는데
          범위 가드 `[-100,100]` 은 **초록이었다**(0.44 는 그 안이다). ⇒ **「범위 안」은
          「눈금이 맞다」가 아니다.** 그 둘을 가르려면 「제 눈금을 실제로 쓰나」를 물어야 하는데,
          그 물음은 **정의상 눈금**(RSI 0~100 · CMO ±100)에만 뜻이 있다. ATR `[0,20]` 처럼 내가
          넉넉히 두른 난간은 2.3% 만 써도 멀쩡하다(실측).
        ⚠ 기본값은 **검사받는 쪽**이다 — `prim/Unit` 과 같은 규율로, **선언이 면제의 유일한
          근거**다. 새 지표를 난간으로 두려면 그렇게 적어야 하고, 안 적으면 자가 본다."""
        return {"key": key, "label": label, "series": series, "unit": unit,
                "digits": digits, "bounded": bounded, "rail": rail}

    TA_CLASSIC = "ktb-macro-ta/ta_classic.py::indicators"
    LANE_RULES = "ktb-ta-lane/scanner/rules_impl.py"
    LANE_P2 = "ktb-ta-lane/ktbta/p2_indicators.py"
    PTA = "pandas_ta 0.4.24"
    HERE_SRC = "여기서 잼 — scripts/dump_scan_ta.py"

    out: list[dict] = []

    # ── 추세 ───────────────────────────────────────────────────────────────────
    #   ★ 이격의 꼴이 계열 종류를 따른다 — `ta_classic` 의 표 그대로다(그 파일 머리).
    #     비율이면 %로 보이고, 차면 **계열의 단위 그대로**다(bp 계열이면 bp).
    #     ⚠ 수를 100배 하는 것은 비율일 때만이다. 차에 100 을 곱하면 조용히 100배 틀린다.
    dev_scale, dev_unit = (100.0, "%") if kind == "price" else (1.0, "")
    dev_formula = "종가/SMA(n) − 1" if kind == "price" else "값 − SMA(n)"
    for n in (5, 20, 60, 120):
        out.append(fam(
            f"ma{n}", "추세", f"{n}일 이평 이격", dev_formula.replace("(n)", f"({n})"),
            TA_CLASSIC, n,
            [m(f"ma{n}", f"{n}일 이격", cls[f"ma{n}"] * dev_scale, dev_unit, 2),
             m(f"sma{n}", f"SMA({n})", P2.sma(C, n), "", 3)],
            f"ma{n}"))
    out.append(fam(
        "macd", "추세", "MACD (12,26,9)", "EMA12 − EMA26 · 시그널 EMA9", TA_CLASSIC, 26,
        [m("hist", "히스토그램", cls["macd_hist"], "", 4),
         m("macd", "MACD", cls["macd"], "", 4),
         m("sig", "시그널", cls["macd_sig"], "", 4)],
        "hist"))
    #   ★ TRIX 는 삼중 EMA 의 **변화율**이라 0 을 지나는 계열에서 부호가 뒤집힌다.
    if stands({"id": "trix", "needs": ("close",), "level": "positive"}, avail):
        trix = pta.trix(C)
        out.append(fam(
            "trix", "추세", "TRIX (30,9)", "삼중 EMA 의 변화율 · 시그널 9", PTA + "::trix", 30,
            [m("trix", "TRIX", trix.iloc[:, 0], "", 4),
             m("sig", "시그널", trix.iloc[:, 1], "", 4)],
            "trix", note="리포에 없어서 라이브러리를 쓴다", level="positive"))

    #   ★★★ **아래 열여덟은 고가·저가를 읽는다** — 2026-11-03 에 뺐다가 [OWNER 2026-11-09]
    #     「이 결정 되돌릴게」로 되살렸다. 판정은 이름이 아니라 **코드**로 한다: 「그 종을
    #     세는 함수가 `F.H`·`F.L`·`F.TP`·`F.R` 를 읽는가」. 그래서 Keltner(ATR 경유)·
    #     MFI·VWAP(전형가 경유)·Chaikin(A/D 경유)·Elder Ray·DMI/ADX 가 **여기 있다** —
    #     이름으로 짐작하면 그 여섯을 놓친다(앞 세션이 「12개」라 적은 자리).
    if "highlow" in avail:
        HL = ("close", "highlow")
        adx_, pdi, ndi = P2.adx(F.H, F.L, C)
        out.append(fam(
            "adx", "추세", "DMI/ADX (14)", "±DM 의 Wilder EWM ÷ ATR · DX 를 다시 EWM",
            LANE_P2 + "::adx", 14,
            [m("adx", "ADX", adx_, "", 2, [0.0, 100.0]),
             m("pdi", "+DI", pdi, "", 2, [0.0, 100.0]),
             m("ndi", "−DI", ndi, "", 2, [0.0, 100.0])],
            "adx", needs=HL))
        tenkan, kijun, sen_a, sen_b = RI.ichimoku(F)
        out.append(fam(
            "ichimoku", "추세", "일목균형표 (9,26,52)",
            "전환·기준 = (n일 최고+최저)/2 · 선행스팬 둘은 26일 앞으로",
            LANE_RULES + "::ichimoku", 52,
            [m("tenkan", "전환선", tenkan, "", 3), m("kijun", "기준선", kijun, "", 3),
             m("sen_a", "선행스팬1", sen_a, "", 3), m("sen_b", "선행스팬2", sen_b, "", 3)],
            "kijun", needs=HL,
            note="선행스팬은 26일 **앞**으로 밀린 값이라 오늘 칸이 과거의 셈이다"))
        sar, sar_tr = RI.psar(F)
        out.append(fam(
            "psar", "추세", "Parabolic SAR (0.02→0.2)",
            "가속인자를 키우며 극값 쪽으로 당기고, 꿰면 뒤집는다", LANE_RULES + "::psar", 3,
            [m("sar", "SAR", sar, "", 3),
             m("trend", "추세 (+1/−1)", sar_tr, "", 0, [-1.0, 1.0])],
            "sar", needs=HL))
        vtx = pta.vortex(F.H, F.L, C)
        out.append(fam(
            "vortex", "추세", "Vortex (14)", "|고−전일저| 와 |저−전일고| 의 합 ÷ TR 의 합",
            PTA + "::vortex", 14,
            #   실측 2026-11-09 두 종목 전 구간: VI+ [0.45, 2.02] · VI− [0.33, 1.42].
            #   둘 다 **합을 TR 의 합으로 나눈 비율**이라 음수가 없고 실무에서 3 을 안 넘는다 ⇒ [0, 5].
            [m("vip", "VI+", vtx.iloc[:, 0], "", 3, [0.0, 5.0], rail=True),
             m("vim", "VI−", vtx.iloc[:, 1], "", 3, [0.0, 5.0], rail=True)],
            "vip", needs=HL, note="리포에 없어서 라이브러리를 쓴다"))

    # ── 모멘텀 ─────────────────────────────────────────────────────────────────
    out.append(fam(
        "rsi", "모멘텀", "RSI (9·14·25)", "Wilder EWM alpha 1/n", TA_CLASSIC, 25,
        [m("rsi14", "RSI(14)", cls["rsi14"], "", 2, [0.0, 100.0]),
         m("rsi9", "RSI(9)", cls["rsi9"], "", 2, [0.0, 100.0]),
         m("rsi25", "RSI(25)", cls["rsi25"], "", 2, [0.0, 100.0])],
        "rsi14"))
    #   ★ ROC 은 비율이다 — 0 을 지나는 계열에서 부호가 뒤집힌다(`LEVELS` 머리 ★★★).
    if stands({"id": "roc", "needs": ("close",), "level": "positive"}, avail):
        out.append(fam(
            "roc", "모멘텀", "ROC (5·10·20)", "종가/종가(−n) − 1", LANE_P2 + ":215 의 식", 20,
            [m("roc20", "ROC(20)", (C / C.shift(20) - 1.0) * 100.0, "%", 2),
             m("roc10", "ROC(10)", (C / C.shift(10) - 1.0) * 100.0, "%", 2),
             m("roc5", "ROC(5)", (C / C.shift(5) - 1.0) * 100.0, "%", 2)],
            "roc20", level="positive",
            note="그쪽은 build_indicators 안의 한 줄이라 부를 함수가 없다 — 같은 식을 적었다"))

    if "highlow" in avail:
        k, d = RI.stoch(F, 14, 3)
        out.append(fam(
            "stoch", "모멘텀", "스토캐스틱 (14,3)", "%K = (C−14일저)/(14일고−14일저) · %D = SMA3",
            LANE_RULES + "::stoch", 14,
            [m("k", "%K", k, "", 2, [0.0, 100.0]), m("d", "%D", d, "", 2, [0.0, 100.0])],
            "k", needs=HL))
        #   ⛔ **CCI 는 라이브러리를 안 쓴다.** `pandas_ta` 0.4.24 가 괄호를 빠뜨려
        #     (`tp - sma/(c*mad)`) 전 구간 음수·평균 −87,289 를 낸다(정석은 [−370,+179]).
        #     메모 `pandas-ta-broken-indicators` 에 실측이 있다 ⇒ 우리 리포 것을 쓴다.
        out.append(fam(
            "cci", "모멘텀", "CCI (20)", "(전형가 − SMA20) ÷ (0.015 × 평균절대편차)",
            LANE_RULES + "::cci", 20,
            #   ★★★ **정의역을 단다 — 이 가드가 바로 그 결함을 잡은 자다.** CCI 는 원리상
            #     무계인데 실무 범위가 좁다. **같은 자료로 둘을 재서** 골랐다(2026-11-09):
            #       우리 판   n=3,607  [    −417.29,     417.40]  평균       6.14
            #       pandas_ta n=3,626  [−314,038.40,  −9,315.79]  평균 −70,910.89
            #     ⇒ **±600** 이면 정당한 수(최대 417)를 안 붉히고 결함(7만 배)은 반드시 집는다.
            [m("cci", "CCI", RI.cci(F, 20), "", 2, [-600.0, 600.0], rail=True)],
            "cci", needs=HL,
            note="라이브러리 판은 괄호 결함이 있어 안 쓴다(머리 ⛔ · 실측 평균 −70,911)"))
        out.append(fam(
            "willr", "모멘텀", "Williams %R (14)", "−100 × (14일고 − C) ÷ (14일고 − 14일저)",
            LANE_RULES + "::willr", 14,
            [m("willr", "%R", RI.willr(F, 14), "", 2, [-100.0, 0.0])],
            "willr", needs=HL))
        out.append(fam(
            "uo", "모멘텀", "Ultimate (7,14,28)", "매수압력 ÷ TR 을 세 창에서 4:2:1 로 섞는다",
            PTA + "::uo", 28,
            [m("uo", "UO", pta.uo(F.H, F.L, C), "", 2, [0.0, 100.0])],
            "uo", needs=HL, note="리포에 없어서 라이브러리를 쓴다"))
        aro = pta.aroon(F.H, F.L)
        out.append(fam(
            "aroon", "모멘텀", "Aroon (14)", "최고·최저를 찍은 뒤 지난 날수를 창으로 나눈다",
            PTA + "::aroon", 14,
            [m("up", "Aroon Up", aro["AROONU_14"], "", 2, [0.0, 100.0]),
             m("dn", "Aroon Down", aro["AROOND_14"], "", 2, [0.0, 100.0]),
             m("osc", "Aroon Osc", aro["AROONOSC_14"], "", 2, [-100.0, 100.0])],
            "osc", needs=HL, note="리포에 없어서 라이브러리를 쓴다"))

    # ── 변동성 ─────────────────────────────────────────────────────────────────
    out.append(fam(
        "bb", "변동성", "볼린저밴드 (20,2)", "SMA20 ± 2sd · %B = (C−하단)/(상단−하단)",
        LANE_RULES + "::bb", 20,
        [m("pctb", "%B", bb_pctb, "", 3), m("up", "상단", bb_up, "", 3),
         m("mid", "중단", bb_m, "", 3), m("lo", "하단", bb_lo, "", 3),
         m("bw", "밴드폭", bb_bw * 100.0, "%", 3)],
        "pctb"))
    #   ★ 엔벨로프는 **배수**로 폭을 정한다 — 이평이 음수면 `×1.01` 이 중단 «아래»로 가서
    #     상·하단이 뒤바뀐다. 볼린저(표준편차)는 그 병이 없어서 남는다.
    if stands({"id": "env", "needs": ("close",), "level": "positive"}, avail):
        env_m, env_up, env_lo = envelope(C, 20, 0.01)
        out.append(fam(
            "env", "변동성", "엔벨로프 (20, ±1%)", "SMA20 × (1 ± 0.01)",
            HERE_SRC + "::envelope", 20,
            [m("mid", "중단", env_m, "", 3), m("up", "상단", env_up, "", 3),
             m("lo", "하단", env_lo, "", 3)],
            "mid", level="positive",
            note="pandas_ta 에도 리포에도 없다 — 이평에 비율만 얹는 산술이다"))

    if "highlow" in avail:
        a14 = RI.atr(F, 14)
        out.append(fam(
            "atr", "변동성", "ATR (14)", "TR = max(고−저, |고−전일종|, |저−전일종|) 의 Wilder EWM",
            LANE_RULES + "::atr", 14,
            #   ATR 은 **범위의 평균**이라 음수가 불가능하다. 실측 2026-11-09:
            #   ktb3 [0.0603, 0.5163] · ktb10 [0.1875, 1.3450](가격 포인트) ⇒ [0, 20].
            #   ★ **0 쪽이 진짜 문턱이다** — 위쪽은 가격 수준이 바뀌면 느는 수라 넉넉히 둔다.
            [m("atr", "ATR", a14, "", 4, [0.0, 20.0], rail=True)],
            "atr", needs=HL))
        #   ★ Keltner 는 **ATR 로** 폭을 정한다 — 이름에 고저가 없어도 고저를 읽는다.
        kc = pta.kc(F.H, F.L, C, length=20, scalar=2.0)
        out.append(fam(
            "kc", "변동성", "Keltner (20, ATR×2)", "EMA20 ± 2 × ATR",
            PTA + "::kc", 20,
            [m("up", "상단", kc.iloc[:, 2], "", 3), m("mid", "중단", kc.iloc[:, 1], "", 3),
             m("lo", "하단", kc.iloc[:, 0], "", 3)],
            "mid", needs=HL, note="리포에 없어서 라이브러리를 쓴다"))
        #   ⛔ **종가로 다시 정의하지 않는다.** 「종가 롤링 최대·최소」는 다른 수다 —
        #     `hh`·`ll` 은 **오늘을 뺀** 앞 n일의 고가·저가다(`rules_impl` 머리의 주석).
        dc_hi, dc_lo = RI.hh(F.H, 20), RI.ll(F.L, 20)
        dc_pos = ((C - dc_lo) / (dc_hi - dc_lo)).where(dc_hi > dc_lo)
        out.append(fam(
            "donchian", "변동성", "Donchian (20)", "앞 20일의 고가·저가 띠와 그 안 자리",
            LANE_RULES + "::hh/ll", 20,
            #   ⛔ **`pos` 에 [0,1] 을 걸지 않는다 — 걸었다가 가드가 404일을 붉혔고 «가드가
            #     틀렸다».** `hh`·`ll` 은 오늘을 빼므로 **돌파한 날은 당연히 1 을 넘는다**
            #     (아래로 뚫으면 음수다). 그게 이 지표가 말하려는 바로 그 사건이다.
            #     ⇒ 수를 자르지 않는다. 자르면 돌파가 「상단에 닿음」으로 뭉개진다.
            #     실측 2026-11-09: 3,641일 중 **404일**이 밖이다(11.1%).
            [m("pos", "띠 안 자리", dc_pos, "", 3),
             m("hi", "상단", dc_hi, "", 3), m("lo", "하단", dc_lo, "", 3)],
            "pos", needs=HL,
            note="`hh`·`ll` 은 **오늘을 뺀** 앞 n일이다 — 오늘을 넣으면 돌파가 영영 안 선다. "
                 "그래서 자리는 [0,1] «밖으로» 나간다(돌파 404일)"))
        #   ★★★ **정의역은 «멤버»의 것이다.** `hi`·`lo` 는 가격이고 `pos` 는 비율이다 —
        #     종 단위로 적었다가 Donchian 의 `hi` 가 `pos` 범위에 걸려 한 번 빨개진 자리다.
        #     ⚠ 그런데 **멤버로 내린 뒤에도 틀릴 수 있다**(위 ⛔) — 「이 수가 그 범위를
        #       «정당하게» 벗어나는 날이 있나」를 물어야 한다. 가드가 빨개지면 수가 아니라
        #       가드가 틀렸을 수도 있다.

    # ── 자리 ───────────────────────────────────────────────────────────────────
    #   ★ 「지금 값이 어느 자리인가」를 **고저로** 짓는 셋. 산술이라 리포에도 라이브러리에도
    #     없고 여기서 잰다 — `origin` 에 그렇게 적는다.
    if "highlow" in avail:
        pv_h, pv_l, pv_c = F.H.shift(1), F.L.shift(1), C.shift(1)
        pv = (pv_h + pv_l + pv_c) / 3
        out.append(fam(
            "pivot", "자리", "피봇 (전일 고·저·종)", "P = (H+L+C)/3 · R1 = 2P−L · S1 = 2P−H",
            HERE_SRC + "::피봇", 1,
            [m("p", "피봇", pv, "", 3), m("r1", "R1", 2 * pv - pv_l, "", 3),
             m("s1", "S1", 2 * pv - pv_h, "", 3),
             m("r2", "R2", pv + (pv_h - pv_l), "", 3),
             m("s2", "S2", pv - (pv_h - pv_l), "", 3)],
            "p", needs=HL, note="전일 값으로 짓는다 — 오늘 고저를 쓰면 미래를 본다"))
        #   ★ 되돌림은 **창 안의 고저**로 짓는다. 창을 안 적으면 「무엇의 되돌림인가」가 없다.
        fb_hi = F.H.rolling(60, min_periods=60).max()
        fb_lo = F.L.rolling(60, min_periods=60).min()
        fb_rng = (fb_hi - fb_lo).where(lambda x: x > 0)
        out.append(fam(
            "fib", "자리", "피보나치 되돌림 (60일)", "60일 고저 사이의 0.236·0.382·0.5·0.618",
            HERE_SRC + "::되돌림", 60,
            [m("pos", "되돌림 자리", ((C - fb_lo) / fb_rng), "", 3, [0.0, 1.0]),
             m("f382", "0.382", fb_hi - 0.382 * fb_rng, "", 3),
             m("f500", "0.500", fb_hi - 0.500 * fb_rng, "", 3),
             m("f618", "0.618", fb_hi - 0.618 * fb_rng, "", 3)],
            "pos", needs=HL,
            note="60일 창이다 — 「되돌림」은 창을 적지 않으면 무엇의 되돌림인지 말할 수 없다"))

    # ── 거래량 ─────────────────────────────────────────────────────────────────
    #   거래량·미결제는 고가·저가가 아니다 — 남긴다. 다만 구성 계열에는 거래량이 없다.
    #   ★ 프레임에 `V` 가 없으면 `RI.obv(F)` 가 AttributeError 로 터진다 ⇒ 세기 전에 묻는다.
    if "volume" in avail:
        obv = RI.obv(F)
        out.append(fam(
            "obv", "거래량", "OBV", "sign(Δ종가) × 거래량 의 누적", LANE_RULES + "::obv", 1,
            [m("obv", "OBV (만계약)", obv / 1e4, "만", 1),
             m("slope20", "20일 기울기", P2.ols_slope_t(obv, 20)[0] / 1e4, "만/일", 2)],
            "slope20", needs=("volume",)))
        out.append(fam(
            "force", "거래량", "Force Index (13)", "Δ종가 × 거래량 의 EMA13",
            LANE_RULES + "::force_index", 13,
            [m("force", "Force (만)", RI.force_index(F, 13) / 1e4, "만", 2)],
            "force", needs=("volume",)))

    #   ★★★ **아래 넷은 «고저와 거래량을 둘 다» 읽는다.** `needs` 를 태그 묶음으로
    #     벌린 까닭이 정확히 이 넷이다(머리 ★★★) — 글자 하나로는 적을 수가 없다.
    #     ⚠ Elder Ray 는 거래량을 안 읽는다(고저만) — 묶음이 다르다는 것이 사실이다.
    if "highlow" in avail:
        out.append(fam(
            "eri", "거래량", "Elder Ray (13)", "강세력 = 고 − EMA13 · 약세력 = 저 − EMA13",
            PTA + "::eri", 13,
            [m("bull", "강세력", pta.eri(F.H, F.L, C).iloc[:, 0], "", 4),
             m("bear", "약세력", pta.eri(F.H, F.L, C).iloc[:, 1], "", 4)],
            "bull", needs=HL, note="리포에 없어서 라이브러리를 쓴다"))
    if "highlow" in avail and "volume" in avail:
        HLV = ("close", "highlow", "volume")
        out.append(fam(
            "mfi", "거래량", "MFI (14)", "전형가×거래량을 오른 날·내린 날로 갈라 비율",
            LANE_RULES + "::mfi", 14,
            [m("mfi", "MFI", RI.mfi(F, 14), "", 2, [0.0, 100.0])],
            "mfi", needs=HLV))
        out.append(fam(
            "cmf", "거래량", "Chaikin 자금흐름 (21)",
            "((C−L)−(H−C))/범위 × 거래량 의 21일 합 ÷ 거래량 21일 합",
            LANE_RULES + "::cmf", 21,
            [m("cmf", "CMF", RI.cmf(F, 21), "", 3, [-1.0, 1.0])],
            "cmf", needs=HLV))
        #   ★ VWAP 은 **누적**이라 시작점이 뜻을 바꾼다. 장중 자료가 없으므로 일봉 전형가로
        #     20일 창을 돌린다 — 「그날의 VWAP」이 아니라 「20일 거래량가중 평균가」다.
        #     ⇒ 이름을 그렇게 적는다. 같은 이름으로 다른 수를 내지 않는다.
        vw = (F.TP * F.V).rolling(20, min_periods=20).sum() / F.V.rolling(20, min_periods=20).sum()
        out.append(fam(
            "vwap", "거래량", "거래량가중 평균가 (20일)", "Σ(전형가 × 거래량) ÷ Σ거래량 · 20일 창",
            HERE_SRC + "::vwap20", 20,
            [m("vwap", "VWAP(20)", vw, "", 3),
             m("dev", "이격", ((C / vw - 1.0) * 100.0), "%", 2)],
            "vwap", needs=HLV,
            note="장중 자료가 없어 **일봉 20일 창**이다 — 「그날의 VWAP」이 아니라 이름이 그렇다"))

    # ── 2026-11-11 넓힘 — [OWNER 2026-11-10] 지표 「다」 = **50개 선** ────────────────
    #
    #   ★★★ **고르는 자가 셋이고 전부 오너 결정이다**(`CLAUDE.md` 「기술지표 「다」의 범위」):
    #     ① **이평 변형(EMA·WMA·HMA…)은 묶는다** — 저쪽은 8종으로 세지만 우리는 「이평」
    #       한 종의 옵션이다 ⇒ 여기에 VWMA·HMA·ALMA 를 더하지 않는다.
    #     ② **거래량 기반은 국채선물에만** — 스프레드·IRS 엔 원리상 없다(`needs`).
    #     ③ **비율 대신 «차» 기반** ⇒ ⛔ **안 더한 것 넷**: `PPO`·`KST`·`CFO`·`NATR`.
    #       넷 다 분모에 계열값이 들어가 **0 을 지나는 bp 스프레드에서 부호가 뒤집힌다** —
    #       ROC·엔벨로프·TRIX 가 `level="positive"` 로 막혀 있는 그 까닭과 같은 병이다.
    #       ⛔ 덧셈으로 다시 정의하지 않는다(`LEVELS` 머리) — **못 더한다고 적는다.**
    #
    #   ⚠ **범위는 정의가 보장하는 것만 적었다.** 「실무에서 대개 이 안」은 적지 않는다 —
    #     CCI 를 잡은 것이 그 반대(정의는 무계인데 재서 ±600 을 골랐다)이고, 재지 않고
    #     짐작한 문턱은 **정당한 수를 붉히거나 결함을 놓친다.** 무계인 종은 `None` 이다.
    #   ⚠ 라이브러리 판을 쓴 종에는 그렇게 적었다. `pandas_ta` 0.4.24 는 **CCI 가 깨져
    #     있는 판**이므로(메모 `pandas-ta-broken-indicators`) 믿고 쓰는 것이 아니라
    #     **범위 가드 아래에서** 쓴다.

    def _s(x):
        """라이브러리가 표를 주면 첫 열, 계열을 주면 그대로. 이름을 믿지 않는다 —
        `pandas_ta` 의 열 이름은 판마다 바뀌고 자리는 안 바뀐다."""
        return x.iloc[:, 0] if hasattr(x, "columns") else x

    # 모멘텀 — 종가만. **전부 차 기반이거나 유계**라 bp 스프레드에도 선다.
    out.append(fam(
        "mom", "모멘텀", "모멘텀 (10·20)", "값 − 값(−n) — **차**다(ROC 의 분모 없는 판)",
        HERE_SRC + "::mom", 20,
        [m("mom20", "Mom(20)", C - C.shift(20), "", 3),
         m("mom10", "Mom(10)", C - C.shift(10), "", 3)],
        "mom20",
        note="ROC 과 같은 것을 재지만 **나누지 않는다** ⇒ 0 을 지나는 계열에서도 부호가 맞다"))
    out.append(fam(
        "cmo", "모멘텀", "CMO (14)", "(Σ상승 − Σ하락) ÷ (Σ상승 + Σ하락) × 100",
        PTA + "::cmo", 14,
        [m("cmo", "CMO", _s(pta.cmo(C, length=14)), "", 2, [-100.0, 100.0])],
        "cmo", note="차의 절대값만 쓰므로 bp 계열에도 선다"))
    tsi_df = pta.tsi(C, fast=13, slow=25)
    out.append(fam(
        "tsi", "모멘텀", "TSI (13,25)", "차를 두 번 EMA 하고 절대차의 두 번 EMA 로 나눈다",
        PTA + "::tsi", 38,
        [m("tsi", "TSI", _s(tsi_df), "", 2, [-100.0, 100.0])],
        "tsi", note="분모가 **절대차**라 계열값이 0 을 지나도 안 터진다"))
    srsi = pta.stochrsi(C, length=14)
    out.append(fam(
        "stochrsi", "모멘텀", "StochRSI (14)", "RSI 를 그 자신의 14일 레인지로 다시 잰다",
        PTA + "::stochrsi", 28,
        [m("k", "%K", _s(srsi), "", 2, [0.0, 100.0]),
         m("d", "%D", srsi.iloc[:, 1], "", 2, [0.0, 100.0])],
        "k", note="RSI 가 70~80 에 머무는 구간을 가른다 — RSI 보다 잘 움직인다"))
    out.append(fam(
        "psl", "모멘텀", "심리선 (12)", "최근 12일 중 **오른 날의 비율** × 100",
        PTA + "::psl", 12,
        [m("psl", "PSL", _s(pta.psl(C, length=12)), "", 2, [0.0, 100.0])],
        "psl", note="부호만 세므로 단위·수준을 전혀 안 읽는다"))
    out.append(fam(
        "cti", "모멘텀", "상관추세 (12)", "값과 **시간**의 상관계수 — 추세의 「곧음」",
        PTA + "::cti", 12,
        [m("cti", "CTI", _s(pta.cti(C, length=12)), "", 3, [-1.0, 1.0])],
        "cti", note="Ehlers 의 Correlation Trend Indicator. 기울기가 아니라 **직선성**이다"))

    # 추세 — 종가만
    out.append(fam(
        "dpo", "추세", "DPO (20)", "값 − SMA20 을 (n/2+1) 만큼 **뒤로 민** 것",
        PTA + "::dpo", 31,
        [m("dpo", "DPO", _s(pta.dpo(C, length=20, centered=False)), "", 3)],
        "dpo", note="추세를 뺀 **차**다 — 주기를 보려고 쓴다"))
    out.append(fam(
        "slope", "추세", "회귀 기울기 (20)", "최근 20점 최소자승 기울기 — **단위/일**",
        PTA + "::slope", 20,
        [m("slope20", "기울기(20)", _s(pta.slope(C, length=20)), "", 4),
         m("slope60", "기울기(60)", _s(pta.slope(C, length=60)), "", 4)],
        "slope20", note="이평 교차와 달리 **얼마나 빠른가**를 계열 단위로 준다"))
    out.append(fam(
        "er", "추세", "효율비 (10)", "|값 − 값(−n)| ÷ Σ|일간 차| — 0~1",
        PTA + "::er", 10,
        [m("er", "ER", _s(pta.er(C, length=10)), "", 3, [0.0, 1.0])],
        "er", note="Kaufman 의 Efficiency Ratio. 1 이면 한 방향, 0 이면 왕복"))

    # 변동성 — 종가만. **계열 단위 그대로**다(연율화하지 않는다 — 수를 두 번 꾸미지 않는다).
    out.append(fam(
        "stdev", "변동성", "표준편차 (20·60)", "일간 **차**의 표본 표준편차 — 계열 단위",
        HERE_SRC + "::stdev", 60,
        [m("sd20", "σ(20)", C.diff().rolling(20, min_periods=20).std(), "", 4),
         m("sd60", "σ(60)", C.diff().rolling(60, min_periods=60).std(), "", 4)],
        "sd20",
        note="⚠ **값**이 아니라 **차**의 σ 다 — 값의 σ 는 추세를 변동성으로 센다"))
    out.append(fam(
        "zscore", "자리", "Z (20·60)", "(값 − SMA) ÷ σ(값) — 분포 안 자리",
        PTA + "::zscore", 60,
        #   ★ **눈금이 없는 수라 범위를 계열 종류와 무관하게 걸 수 있다**(σ 로 나눴다).
        #     ±12 는 실측(±5.6)의 두 배가 넘으므로 정당한 수를 안 붉히고, 「단위를 안 나눴다」
        #     꼴의 결함(수백·수천)은 반드시 집는다. 재서 골랐다 — 짐작이 아니다.
        [m("z20", "Z(20)", _s(pta.zscore(C, length=20)), "", 2, [-12.0, 12.0], rail=True),
         m("z60", "Z(60)", _s(pta.zscore(C, length=60)), "", 2, [-12.0, 12.0], rail=True)],
        "z20", note="MR 레인이 쓰는 그 z 와 같은 꼴이다"))

    if "highlow" in avail:
        out.append(fam(
            "ao", "모멘텀", "Awesome·Accel (5,34)", "중간값의 SMA5 − SMA34 · AC = AO − SMA5(AO)",
            PTA + "::ao", 34,
            [m("ao", "AO", _s(pta.ao(F.H, F.L)), "", 3),
             m("ac", "AC", _s(pta.ao(F.H, F.L)) - _s(pta.ao(F.H, F.L)).rolling(5).mean(), "", 3)],
            "ao", needs=HL, note="Williams 의 둘. **차**라 분모가 없다"))
        out.append(fam(
            "chop", "변동성", "초피니스 (14)", "ΣTR 과 14일 레인지의 비를 로그로 — 0~100",
            PTA + "::chop", 14,
            [m("chop", "CHOP", _s(pta.chop(F.H, F.L, C, length=14)), "", 2, [0.0, 100.0])],
            "chop", needs=HL, note="높으면 횡보, 낮으면 추세 — **방향이 없는 지표**다"))
        out.append(fam(
            "massi", "변동성", "매스 지수 (9,25)", "EMA9(고−저) ÷ EMA9(EMA9(고−저)) 의 25일 합",
            PTA + "::massi", 34,
            #   ★ 비의 합이라 **눈금이 없다** ⇒ 계열 종류와 무관하게 범위를 걸 수 있다.
            #     실측 [21.1, 28.9] — 25 근처에서 거의 안 움직이는 지표다. [0, 200] 은
            #     그보다 일곱 배 넓어 정당한 수를 안 붉히고 눈금 사고는 집는다.
            [m("massi", "Mass", _s(pta.massi(F.H, F.L, fast=9, slow=25)), "", 3,
               [0.0, 200.0], rail=True)],
            "massi", needs=HL, note="Dorsey 의 반전 경보 — 레인지의 **확장**을 센다"))
        out.append(fam(
            "fisher", "모멘텀", "피셔 변환 (9)", "중간값을 −1~1 로 눌러 Fisher 변환",
            PTA + "::fisher", 9,
            #   ★ 정규화를 지난 수라 눈금이 없다. 실측 [−4.5, +6.4] · ±20 은 그 세 배다.
            [m("fisher", "Fisher", _s(pta.fisher(F.H, F.L, length=9)), "", 3, [-20.0, 20.0], rail=True),
             m("signal", "신호", pta.fisher(F.H, F.L, length=9).iloc[:, 1], "", 3,
               [-20.0, 20.0], rail=True)],
            "fisher", needs=HL,
            note="꼬리를 늘려 극단을 또렷하게 한다 — 신호는 **한 봉 민 것**이라 범위가 같다"))
        out.append(fam(
            "smi", "모멘텀", "SMI (5,20,5)", "레인지 **중심**까지의 거리를 두 번 EMA",
            PTA + "::smi", 25,
            #   ⛔⛔ **`scalar=100` 을 «반드시» 적는다 — 안 적으면 ±1 로 나온다.**
            #     라이브러리 기본이 `scalar=1` 이라 첫 판이 끝값 **0.44** 를 냈다(실측
            #     [−0.640, 0.758]). 범위 가드 `[-100, 100]` 은 그래도 **초록이다** — 0.44 는
            #     그 안이니까. ⇒ ★★★ **「범위 안」은 「눈금이 맞다」가 아니다.** SMI 는
            #     ±40 을 과매수로 읽는 지표인데 화면에 0.4 가 서면 그 글자가 거짓이 된다.
            [m("smi", "SMI", _s(pta.smi(C, fast=5, slow=20, signal=5, scalar=100.0)),
               "", 2, [-100.0, 100.0])],
            "smi", needs=HL, note="스토캐스틱이 저점 기준인 자리를 **중심** 기준으로 바꾼 것"))
        out.append(fam(
            "pgo", "모멘텀", "Pretty Good (14)", "(값 − SMA14) ÷ EMA14(ATR) — **차 ÷ 차**",
            PTA + "::pgo", 14,
            #   ★ 차 ÷ 차라 눈금이 없다. 실측 [−6.6, +6.7] · ±30 은 그 네 배다.
            [m("pgo", "PGO", _s(pta.pgo(F.H, F.L, C, length=14)), "", 3, [-30.0, 30.0], rail=True)],
            "pgo", needs=HL,
            note="분모가 ATR(차)이라 비율 지표의 그 병이 없다 — 그래서 PPO 대신 이것을 골랐다"))

    if "open" in avail:
        HLO = ("close", "highlow", "open")
        out.append(fam(
            "bop", "모멘텀", "힘의 균형", "(종 − 시) ÷ (고 − 저) — 하루 안에서 누가 이겼나",
            PTA + "::bop", 1,
            [m("bop", "BOP", _s(pta.bop(F.O, F.H, F.L, C)), "", 3, [-1.0, 1.0]),
             m("bop14", "BOP SMA(14)", _s(pta.bop(F.O, F.H, F.L, C)).rolling(14).mean(),
               "", 3, [-1.0, 1.0])],
            "bop14", needs=HLO,
            note="⚠ 08시 봉이 장전 호가라 하루의 시가가 그쪽으로 당겨질 수 있다 — 14일 평균을 머리로 둔다"))
        out.append(fam(
            "qstick", "추세", "QStick (10)", "SMA10(종 − 시) — 몸통의 평균 부호",
            PTA + "::qstick", 10,
            [m("qstick", "QStick", _s(pta.qstick(F.O, C, length=10)), "", 4)],
            "qstick", needs=HLO, note="**차**의 평균이라 단위가 계열 그대로다"))

    if "volume" in avail and "highlow" in avail:
        HLV2 = ("close", "highlow", "volume")
        out.append(fam(
            "kvo", "거래량", "클링거 (34,55)", "추세 방향 거래량의 EMA 차 — 거래량 추세",
            PTA + "::kvo", 55,
            [m("kvo", "KVO", _s(pta.kvo(F.H, F.L, C, F.V, fast=34, slow=55)), "", 0)],
            "kvo", needs=HLV2, note="OBV 가 누적인 자리를 **진동자**로 바꾼 것"))
        out.append(fam(
            "eom", "거래량", "EMV (14)", "중간값 이동 ÷ (거래량/레인지) — 「쉽게 움직였나」",
            PTA + "::eom", 14,
            [m("eom", "EMV", _s(pta.eom(F.H, F.L, C, F.V, length=14)), "", 2)],
            "eom", needs=HLV2, note="적은 거래량으로 많이 움직인 날을 크게 센다"))

    #   ★★ **문 한 곳에서 다시 센다.** 위 `if` 를 안 두고 종을 더하면 여기서 멈춘다 —
    #     범위가 좁은 가드는 고친 자리만 지킨다. 「짓지 않기」와 「없음」을 둘 다 단언한다.
    bad = [f["id"] + "(" + "+".join(f["needs"]) + "·" + f["level"] + ")"
           for f in out if not stands(f, avail)]
    if bad:
        raise GuardFailed(
            "이 계열에서 설 수 없는 종이 섰다: " + " · ".join(bad)
            + " · 이 계열이 주는 것 " + " · ".join(sorted(avail)))

    return out


# ── 가드 — 「울려 본 가드」만 센다 ───────────────────────────────────────────────
#   ★ 범위가 정해진 지표에 범위 단언을 건다. CCI 결함을 잡은 것이 정확히 이것이다 —
#     초록은 아무것도 증명하지 않지만 **빨강은 결함을 증명한다**.
#
#   ⚠⚠⚠ **2026-11-09: 이 클래스가 엿새 동안 «없었다».** 칩 체계를 철거하는 정규식이
#     (`^.*(chipCount|chips|lab|mrLab).*$` — 머리말의 「칩」 때문에) **절 머리말과 클래스
#     정의를 같이** 지웠다. `raise GuardFailed(...)` 는 열 곳에 그대로 남았으므로
#     **가드가 울리는 순간 `NameError` 로 터진다** — 못 지킨 게 아니라 «지킬 때 틀린
#     말을 한다». 그리고 그 엿새 동안 **한 번도 안 울렸기 때문에** 아무도 몰랐다.
#     18종을 되살리면서 처음 울렸고 그때 드러났다.
#   ⇒ ★★★ **「검사가 초록인가」와 「검사가 울려 본 적 있나」는 다른 물음이다.**
#     글자를 집는 정규식으로 코드를 지울 때는 **지운 줄을 읽어라** — 「칩」이 든 줄이
#     칩 코드라는 보장이 없다.

class GuardFailed(RuntimeError):
    """지표가 제 정의역을 벗어났다. 수를 고치지 않고 **멈춘다**."""


def guard_columns(inst_id: str, F: pd.DataFrame, guards: list[dict],
                  want_cols: tuple[str, ...] = COLUMNS) -> None:
    """★★★ **자료가 들어올 문은 `load_instrument` 의 SELECT 하나다.** 그 문을 지킨다.

    MR 계열의 문은 `load_mr_series` 의 HTTP 한 번이고 거기서는 `want_cols = ("C",)` 다 —
    종가 한 열뿐임을 **글자까지** 단언하므로, 누가 거기에 거래량을 끼워 넣으면 멈춘다.

    ⚠ **이 가드의 뜻이 2026-11-09 에 바뀌었다.** 2026-11-03~11-08 동안은 「고가가 돌아오면
    멈춘다」는 **금지**였다. 이제는 `COLUMNS` 가 아홉이고 이 가드는 **대조**다 — 프레임이
    정본 집합과 글자까지 같은지만 본다. 금지가 풀린 것이지 가드가 풀린 게 아니다:
      · 누가 `저평가` 를 더하면 → `COLUMNS` 를 같이 안 고쳤으므로 **멈춘다**
      · 누가 `고가` 를 빼면 → 역시 **멈춘다**(옛 판에서는 그게 통과였다)
    ⇒ 열이 **늘든 줄든** 조용히 지나가지 않는다. 바꿀 때는 `COLUMNS` 와 SQL 을 **같이** 고친다.

    ★ MR 쪽은 여전히 `("C",)` 다 — 레거시가 종가 한 열만 주고, 스프레드에는 고저가
      **원리상 없다**(장중 다리를 따로 모으지 않는 한). 그 비대칭이 설계다."""
    got = tuple(sorted(F.columns))
    want = tuple(sorted(want_cols))
    guards.append({
        "name": inst_id + " · 프레임이 집는 열이 정본과 글자까지 같다",
        "expect": " · ".join(want), "got": " · ".join(got), "passed": got == want})
    if got != want:
        raise GuardFailed(
            inst_id + " 프레임의 열이 정본과 다르다: " + " · ".join(got))


#   고저가 돌아온 2026-11-09 에 심은 경계. 이 앞은 **원천의 사실**이고 이 뒤는 **새 결함**이다.
#   `daily_lktb_price` 의 이탈 6행이 전부 2012년이라 그 해를 경계로 둔다(실측 2026-11-02).
OHLC_OLD_BEFORE = "2013-01-01"

#   캔들 자료의 순서를 **글자로** 말한다. 부품이 이 글자를 단언하므로, 한쪽만 고치면
#   시험이 빨개진다 — ECharts 의 「열림·닫힘·저·고」와 섞이는 것을 막는 자리다.
OHLC_ORDER = "시 · 고 · 저 · 종"


def guard_ohlc(inst_id: str, F: pd.DataFrame, guards: list[dict],
               defects: list[dict], table: str) -> frozenset[str]:
    """일봉 네 수가 **서로 모순이 없나.** 둘을 가른다 — 하나는 멈추고 하나는 센다.

    ① `고가 ≥ 저가` — 어기면 **멈춘다.** 이것은 원천의 사실이 아니라 **우리 실수**의 모양이다:
       표의 열 순서가 시가·**저가·고가**라 자리로 집으면 둘이 뒤집히고, 뒤집히면 캔들의
       심지가 거꾸로 선다. 열을 이름으로 집는 한 안 나야 하는 수이므로 0 을 단언한다.

    ★★★ **돌려주는 것**: ② 를 어긴 날짜 묶음. `guard_bounds` 가 그 날만 봐준다 —
       고저로 **나누는** 지표(스토캐스틱·%R·Aroon·MFI)는 그날 분모가 거짓이라 정의역을
       정당하게 벗어난다. ⛔ 정의역 자체를 푸는 것은 답이 아니다(그러면 구현 결함도 통과한다 —
       `pandas_ta` CCI 를 잡은 것이 정확히 그 가드다). **날짜로** 좁힌다.

    ② `종가·시가 ∈ [저가, 고가]` — 어기는 날이 **있다.** `daily_lktb_price` 의 2012년 6행이
       그것이고(실측 2026-11-02 · `daily_ktb_price` 는 0) 원천이 그렇게 적어 뒀다.
       ⇒ **고치지 않는다.** 세서 `defects` 에 적고 캔들은 그 행을 **그대로 그린다** —
       지우면 그림이 원천과 다른 말을 하고, 끼워 맞추면 수가 두 자리에서 갈린다.
       ⚠ 단 **옛 자리에만 있어야 한다.** 2013 이후에 이탈이 생기면 그것은 알려진 사실이
         아니라 **새 결함**이므로 멈춘다 — 「알려진 defect」가 새 defect 를 숨기는 자리를
         만들지 않는다(이 코퍼스에서 되풀이된 병).
    """
    #   ★ 반환형을 박아 둔다 — `pd.to_numeric` 의 형이 스칼라까지 포함하는 합집합이라
    #     그냥 쓰면 `.notna()` 마다 타입 검사기가 스무 줄을 뱉는다(주변 가드들이 그 상태다).
    def col(k: str) -> pd.Series:
        return pd.Series(pd.to_numeric(F[k], errors="coerce"), index=F.index, dtype="float64")

    O, H, L, C = col("O"), col("H"), col("L"), col("C")
    eps = 1e-9

    inverted = ((H < L - eps) & H.notna() & L.notna()).fillna(False)
    n_inv = int(inverted.sum())
    guards.append({
        "name": inst_id + " · 고가 ≥ 저가",
        "expect": "이탈 0일 — 어기면 열을 자리로 집었다는 뜻",
        "got": "이탈 " + str(n_inv) + "일", "passed": n_inv == 0})
    if n_inv:
        where = [str(x)[:10] for x in F.index[inverted][:5]]
        raise GuardFailed(
            inst_id + " 고가가 저가보다 낮은 날 " + str(n_inv) + "일: " + " · ".join(where)
            + " — 표의 열 순서가 시가·저가·고가다. 이름으로 집었는지 보라.")

    out = (((C < L - eps) | (C > H + eps) | (O < L - eps) | (O > H + eps))
           & O.notna() & H.notna() & L.notna() & C.notna()).fillna(False)
    n_out = int(out.sum())
    dates = [str(x)[:10] for x in F.index[out]]
    fresh = [d for d in dates if d >= OHLC_OLD_BEFORE]
    guards.append({
        "name": inst_id + " · 종가·시가가 그날 고저 안 (이탈은 " + OHLC_OLD_BEFORE + " 앞에만)",
        "expect": OHLC_OLD_BEFORE + " 뒤 이탈 0일",
        "got": "이탈 " + str(n_out) + "일" + (" · 전부 " + OHLC_OLD_BEFORE + " 앞" if n_out and not fresh else "")
        + (" · 뒤 " + str(len(fresh)) + "일" if fresh else ""),
        "passed": not fresh})
    if fresh:
        raise GuardFailed(
            inst_id + " 종가·시가가 고저 밖인 날이 " + OHLC_OLD_BEFORE + " 뒤에 "
            + str(len(fresh)) + "일 생겼다: " + " · ".join(fresh[:5])
            + " — 알려진 2012년 자리가 아니다. 원천을 보라.")
    if n_out:
        defects.append({
            "id": inst_id + "-ohlc-out",
            "instrument": inst_id, "table": table,
            "label": "종가·시가가 그날 저가·고가 밖인 행",
            "rows": n_out, "dates": dates[:12], "worst": None,
            "reason": "원천이 그렇게 적어 뒀다(실측 2026-11-02 · 전부 2012년). 고치지 않고 "
                      "센다 — 끼워 맞추면 같은 날의 수가 표와 그림에서 갈린다. 캔들은 이 행을 "
                      "그대로 그리므로 2012년을 보면 심지 밖에 몸통이 있는 봉이 보인다.",
        })
    #   ★ 정의역 가드가 **이 날짜만** 봐준다(머리 ★★★). 집합으로 돌려준다 — 리스트로
    #     돌려주면 부르는 쪽이 매번 `in` 을 선형으로 돌고, 그보다 **뜻이 집합**이다.
    return frozenset(dates)


def guard_bounds(inst_id: str, fams: list[dict], guards: list[dict],
                 excused: frozenset[str] = frozenset()) -> None:
    """정의역 단언. `excused` 는 **원천이 스스로 모순인 날**(`guard_ohlc` ②)이고 그 날만
    빼고 센다 — 빼는 수를 가드 줄에 적어 **봐준 것이 보이게** 한다."""
    for f in fams:
        for mm in f["members"]:
            #   ★ 정의역은 **멤버의 것**이다. 종 단위로 읽던 첫 판에서 Donchian 의
            #     `hi`(가격 98.94~110.16)가 `pos` 의 [0,1] 에 걸려 빨개졌다.
            #   ★★★ **2026-11-09: 18종이 돌아왔고 이 절의 전제가 둘 바뀌었다.**
            #     앞 판은 「봐주는 날이 없다 — 지금 서 있는 열두 종은 고저를 안 읽으므로
            #     정당하게 범위를 벗어나는 자리가 없다」였다. 이제 고저로 **나누는** 종이
            #     있으므로 그 문장은 거짓이다. 바뀐 것:
            #       ① **원천이 모순인 날은 빼고 센다**(`excused` — `guard_ohlc` ②가 센 날).
            #          2012년 3일에서 스토캐스틱 %K 가 [0,100] 밖으로 나갔고 **그날 분모가
            #          거짓**이었다(종가가 그날 고저 밖). 수를 고치지 않고 날짜로 좁혔다.
            #       ② **가드가 틀릴 수도 있다.** Donchian 의 `pos` 에 [0,1] 을 걸었더니
            #          404일이 빨개졌는데 `hh`·`ll` 이 오늘을 빼므로 **돌파한 날은 당연히
            #          1 을 넘는다** ⇒ 그 정의역을 지웠다. 빨강을 보면 「수가 틀렸나」와
            #          「가드가 틀렸나」를 **둘 다** 물어라.
            #   ⚠ 정의역을 **푸는 것**이 기본값이 되면 안 된다 — 이 가드가 `pandas_ta` CCI
            #     결함(전 구간 음수·평균 −87,289)을 잡은 자가 바로 그 정의역이다.
            if not mm.get("bounded"):
                continue
            lo, hi = mm["bounded"]
            s = pd.to_numeric(mm["series"], errors="coerce")
            live = s.dropna()
            if live.empty:
                continue
            mn, mx = float(live.min()), float(live.max())
            out = ((s < lo - 1e-9) | (s > hi + 1e-9)).fillna(False)
            #   ★ 원천이 스스로 모순인 날은 뺀다 — 그날 분모(그날 고−저)가 거짓이라
            #     고저로 나누는 지표가 **정당하게** 밖으로 나간다. 뺀 수를 아래 `got` 에 적는다.
            n_raw = int(out.sum())
            if excused.intersection({str(x)[:10] for x in out[out].index}):
                keep = pd.Series([str(x)[:10] not in excused for x in out.index], index=out.index)
                out = out & keep
            n_out = int(out.sum())
            n_excused = n_raw - n_out
            got = "[" + str(round(mn, 3)) + ", " + str(round(mx, 3)) + "]"
            if n_out:
                got += " · 이탈 " + str(n_out) + "일"
            if n_excused:
                got += " · 원천 모순일 " + str(n_excused) + "일 뺌"
            guards.append({"name": inst_id + " · " + f["id"] + "." + mm["key"] + " 범위",
                           "expect": "[" + str(lo) + ", " + str(hi) + "] 안",
                           "got": got, "passed": n_out == 0})
            if n_out:
                where = list(out[out].index[:5].strftime("%Y-%m-%d"))
                raise GuardFailed(
                    f["id"] + "." + mm["key"] + " 가 정의역을 벗어난 날 " + str(n_out)
                    + "일: " + " · ".join(where))


#: 정의상 눈금을 **이만큼은 쓴다**. 실측 2026-11-11(76 유계 멤버 × 종목 둘):
#:   정의상 눈금의 최소 사용률은 **40.8%**(BOP 14일 평균) · 그다음 41.5%(CMF) · 48.9%(ADX −DI).
#:   깨진 SMI(`scalar=1`)는 **0.35%** 였다 ⇒ 둘 사이가 **100배**다.
#:   10% 는 정당한 최소(40.8%)의 **네 배 아래**이고 결함(0.35%)의 **스물여덟 배 위**다.
#: ⚠ 난간(`rail=True`)은 이 자를 안 탄다 — ATR 은 제 난간의 2.3% 만 써도 멀쩡하다.
SCALE_MIN_USE = 0.10


def guard_scale(inst_id: str, fams: list[dict], guards: list[dict]) -> None:
    """**제 눈금을 쓰나.** 범위 가드와 **다른 축**이다.

    ★★★ 2026-11-11 에 이 자가 없어서 눈으로 잡았다: `pta.smi` 의 기본 `scalar=1` 이 SMI 를
      ±1 로 냈고, 범위 가드 `[-100,100]` 은 **초록이었다**(0.44 는 그 안이니까). 사람이
      「SMI 0.44」를 보고서야 알았다 — ±40 을 과매수로 읽는 지표에서 그 글자는 거짓이다.
    ⇒ **「범위 안」과 「눈금이 맞다」는 다른 물음이다.** 라이브러리 판 25종이 저마다 기본
      `scalar`·`offset` 을 들고 있으므로, 한 번 더 묻는 자가 있어야 한다.
    ⚠ 이 자는 **100배 틀어짐**만 잡는다 — 「실무 범위」를 적는 자가 아니다. 지표가 조용한
      해를 만나 덜 움직이는 것은 결함이 아니다(그래서 문턱이 정당한 최소의 네 배 아래다).
    """
    for f in fams:
        for mm in f["members"]:
            b = mm.get("bounded")
            if not b or mm.get("rail"):
                continue
            s = pd.to_numeric(mm["series"], errors="coerce").dropna()
            #   표본이 얇으면 폭도 얇다 — 그건 눈금 탓이 아니다.
            if len(s) < 250:
                continue
            decl = float(b[1]) - float(b[0])
            obs = float(s.max()) - float(s.min())
            use = obs / decl if decl > 0 else 1.0
            guards.append({
                "name": inst_id + " · " + f["id"] + "." + mm["key"] + " 눈금",
                "expect": "선언폭의 " + str(int(SCALE_MIN_USE * 100)) + "% 이상을 쓴다",
                "got": f"{use:.1%} (관측 {round(obs, 3)} ÷ 선언 {round(decl, 3)})",
                "passed": use >= SCALE_MIN_USE,
            })
            if use < SCALE_MIN_USE:
                raise GuardFailed(
                    f["id"] + "." + mm["key"] + " 가 제 눈금을 안 쓴다 — 선언 "
                    + str(b) + " 인데 관측은 폭 " + str(round(obs, 3)) + f" ({use:.2%}). "
                    "라이브러리의 `scalar`·`offset` 기본값을 보라. 난간이면 `rail=True` 라 적어라.")


def guard_identities(inst_id: str, F: pd.DataFrame, fams: dict[str, dict],
                     guards: list[dict], avail: frozenset[str] = AVAIL_FUTURES) -> None:
    """종가만으로 닫히는 항등식 셋. **구성 계열에도 그대로 돈다** — 그래서 MR 25계열이
    같은 단언을 지난다(선물에서만 재던 것을 25번 더 재는 셈이고, 그게 요점이다)."""
    ratio = "positive" in avail    # 비율 이격을 쓸 수 있는 계열인가(`LEVELS` 머리)
    def val(fid, key):
        for mm in fams[fid]["members"]:
            if mm["key"] == key:
                return mm["series"]
        raise KeyError(fid)

    #   ① 볼린저 하단 ≤ 중단 ≤ 상단.
    bad = int(((val("bb", "lo") > val("bb", "mid"))
               | (val("bb", "mid") > val("bb", "up"))).sum())
    guards.append({"name": inst_id + " · 볼린저 하단 ≤ 중단 ≤ 상단",
                   "expect": "0행", "got": str(bad) + "행", "passed": bad == 0})
    if bad:
        raise GuardFailed("볼린저 밴드 순서가 깨졌다")

    #   ② 이평 두 구현 대사 — `ta_classic` 의 이격과 `p2_indicators.sma` 가 **같은 수를
    #     가리키나.** 전에는 Aroon(우리 판 대 라이브러리)이 이 자리였는데 Aroon 이 고저를
    #     써서 빠졌다. 두 구현을 대사하는 자리를 비워 두지 않으려고 종가 쪽으로 옮겼다.
    #     `ma20 = 종가/SMA20 − 1` 이므로 둘이 다르면 한쪽 창이 밀렸다는 뜻이다.
    #   ★★★ **이 단언이 `kind` 를 따라간다.** 비율 계열은 `/100` 과 `C/SMA−1`, 차 계열은
    #     `C−SMA` 다. 둘을 섞으면 — 즉 0 을 지나는 계열에 비율 꼴을 쓰면 — 여기서 **멈춘다.**
    #     그게 이 레인에서 가장 조용했을 결함이다: BSS 가 −5 → −4 로 올라도 `C/SMA−1` 이
    #     양수가 되어 「이평 위」가 거꾸로 켜진다. 이름으로는 안 보이고 이 식으로만 보인다.
    sma20 = pd.to_numeric(val("ma20", "sma20"), errors="coerce")
    raw = pd.to_numeric(val("ma20", "ma20"), errors="coerce")
    lhs = raw / 100.0 if ratio else raw
    rhs = (F.C / sma20 - 1.0) if ratio else (F.C - sma20)
    gap = float((lhs - rhs).abs().max())
    want = "종가/SMA20 − 1" if ratio else "종가 − SMA20"
    guards.append({"name": inst_id + " · 20일 이격 = " + want + " (ta_classic 대 p2)",
                   "expect": "0", "got": format(gap, ".2e"), "passed": bool(gap < 1e-9)})
    if not gap < 1e-9:
        raise GuardFailed("두 이평 구현이 다른 수를 낸다 — 창이 밀렸거나 꼴이 틀렸다")

    #   ③ 엔벨로프 — 리포에도 라이브러리에도 없어 **여기서 잰** 하나뿐인 종이다.
    #     상·하단이 중단에서 정확히 ±1% 인가. 남의 코드가 아니라 우리가 적은 산술이라
    #     대사할 상대가 없다 ⇒ 정의 자체를 단언한다.
    #   ⚠ 0 을 지나는 계열에는 이 종이 **없다**(배수 폭이라 상·하단이 뒤바뀐다) ⇒ 건너뛴다.
    #     「없는 것을 재지 않는다」와 「있는데 안 재고 지나간다」는 다르다 ⇒ 둘을 같이 단언한다.
    has_env = "env" in fams
    guards.append({"name": inst_id + " · 엔벨로프가 설 계열인가와 섰나가 같다",
                   "expect": ("선다" if ratio else "안 선다"),
                   "got": ("섰다" if has_env else "안 섰다"),
                   "passed": has_env == ratio})
    if has_env != ratio:
        raise GuardFailed("엔벨로프가 설 수 없는 계열에 섰거나, 설 계열에서 빠졌다")
    if not has_env:
        return
    up = pd.to_numeric(val("env", "up"), errors="coerce")
    mid = pd.to_numeric(val("env", "mid"), errors="coerce")
    lo_ = pd.to_numeric(val("env", "lo"), errors="coerce")
    worst = float(pd.concat([(up / mid - 1.01).abs(), (lo_ / mid - 0.99).abs()],
                            axis=1).max(axis=1).max())
    guards.append({"name": inst_id + " · 엔벨로프 상·하단이 중단의 ±1%",
                   "expect": "0", "got": format(worst, ".2e"),
                   "passed": bool(worst < 1e-12)})
    if not worst < 1e-12:
        raise GuardFailed("엔벨로프 폭이 ±1% 가 아니다")


def guard_pnl_units(inst_id: str, F: pd.DataFrame, guards: list[dict]) -> None:
    """④ 손익 단위 대사 — **국채선물에만 있다.**

    ⛔ MR 계열에는 이 자리가 없다. 스프레드 한 단위의 손익은 명목·DV01·캐리·레짐 게이트가
       붙는 산술이고 레거시 `/api/mr/strategy` 가 정본이다. 여기서 두 번째 판본을 만들면
       같은 전략의 성적이 두 자리에서 갈린다 ⇒ MR 쪽은 `retBp` 를 **싣지 않는다**."""
    #   직접 Δ내재수익률 대 회귀 환산(`ta_classic.px_per_bp`).
    dy = F.y.diff() * 100.0
    r = F.C.pct_change() * 100.0
    d = pd.concat({"r": r, "dy": dy}, axis=1).dropna()
    d = d[(d.dy.abs() < 25) & (d.r.abs() < 3)]
    slope = float(np.polyfit(d.dy, d.r, 1)[0])
    implied = -(r / slope)
    direct = -dy
    mm = pd.concat({"a": direct, "b": implied}, axis=1).dropna()
    c2 = float(mm.a.corr(mm.b))
    guards.append({
        "name": inst_id + " · 손익 bp 대사 (직접 Δ내재수익률 대 회귀 환산)",
        "expect": "상관 > 0.95",
        "got": "corr " + str(round(c2, 4)) + " · 기울기 " + str(round(slope, 5))
        + " %가격/bp · 평균절대차 " + str(round(float((mm.a - mm.b).abs().mean()), 3)) + "bp",
        "passed": bool(c2 > 0.95)})
    if not c2 > 0.95:
        raise GuardFailed("두 길이 다른 손익을 가리킨다 — 단위를 잘못 집었다")


# ── 칩 실험실 자료 ──────────────────────────────────────────────────────────────
#   ★ 세 글자를 쓴다: `1` 켜짐 · `0` 꺼짐 · `.` **아직 못 잼**(준비기간).
#     「0」과 「아직 못 잰다」를 섞지 않는 규칙을 **전송 형식에** 박아 둔다.

def series_cells(fams: list[dict]) -> list[dict]:
    """계열을 수로 바꾼다 — 화면에 서는 모양. 계열 자체는 JSON 에 싣지 않는다."""
    out = []
    for f in fams:
        members = []
        head = None
        for mm in f["members"]:
            s = pd.to_numeric(mm["series"], errors="coerce")
            v = num(s.iloc[-1] if len(s) else None, mm["digits"] + 2)
            members.append({"key": mm["key"], "label": mm["label"], "value": v,
                            "unit": mm["unit"], "digits": mm["digits"],
                            "obs": int(s.notna().sum())})
            if mm["key"] == f["headline"]:
                hs = s.dropna()
                head = range_pos([float(x) for x in hs.tail(WINDOW_1Y)],
                                 float(hs.iloc[-1]) if len(hs) else None,
                                 mm["digits"])
        out.append({"id": f["id"], "group": f["group"], "label": f["label"],
                    "formula": f["formula"], "origin": f["origin"],
                    "lookback": f["lookback"], "headline": f["headline"],
                    "bounded": f["bounded"], "note": f["note"], "needs": list(f["needs"]),
                    "members": members, "range": head})
    return out


def ohlc_block(F: pd.DataFrame) -> dict:
    """일봉 캔들이 읽는 블록 — 2026-11-09, 열 금지가 풀려서 생겼다.

    창은 `WINDOW_1Y`(250)로 **종가 그림과 같은 수**를 쓴다. 한 화면의 그림 둘이 다른 창을
    보면 사람이 둘을 겹쳐 읽고 틀린 결론을 낸다.

    ⚠ **ECharts 의 `candlestick` 은 자료를 「열림 · 닫힘 · 저 · 고」로 받는다** — OHLC 가
      아니다. 그 순서를 **여기서 쓰지 않는다**: 라이브러리의 버릇을 자료층에 박으면 그림을
      갈아탈 때 자료가 거짓이 된다. 여기는 **「시 · 고 · 저 · 종」 자연순**이고 바꿔 넣는
      일은 부품(`components/charts/Candles.tsx`)이 한다. `order` 가 그 순서를 **글자로**
      말하고 부품의 시험이 그것을 단언한다 — 둘이 갈리면 몸통과 심지가 조용히 뒤집힌다.

    ⚠ 거래량 **0 인 날이 있다**(값이 안 바뀐 날이고 결측이 아니다). 0 과 `null` 을 섞지 않는다.
    """
    W = F.tail(WINDOW_1Y)
    if not len(W):
        return {"window": 0, "order": OHLC_ORDER, "from": None, "asof": None,
                "dates": [], "bars": [], "volume": []}
    return {
        "window": int(len(W)),
        "order": OHLC_ORDER,
        "from": str(W.index[0])[:10],
        "asof": str(W.index[-1])[:10],
        "dates": [str(x)[:10] for x in W.index],
        "bars": [[num(o, 3), num(h, 3), num(l, 3), num(c, 3)]
                 for o, h, l, c in zip(W.O, W.H, W.L, W.C, strict=True)],
        "volume": [num(v, 0) for v in W.V],
    }


def build() -> dict:
    s = stamp()
    today = s["today"]
    sources: list[dict] = []
    guards: list[dict] = []
    instruments: list[dict] = []
    catalog: list[dict] = []
    defects: list[dict] = []

    for spec in INSTRUMENTS:
        F, meta = load_instrument(spec)
        guard_columns(spec["id"], F, guards)
        bad_ohlc = guard_ohlc(spec["id"], F, guards, defects, spec["px"])
        for dp in meta["dupes"]:
            defects.append({
                "id": spec["id"] + "-dup-" + dp["where"].split(".")[-1],
                "instrument": spec["id"], "table": dp["where"],
                "label": "같은 날짜가 두 번 적힌 행",
                "rows": dp["rows"], "dates": dp["dates"], "worst": None,
                "reason": "열 전부가 글자까지 같아 수집기가 같은 행을 두 번 넣었다. 내용이 "
                          "같을 때만 하나로 줄인다 — 다르면 충돌이라 멈춘다. 줄이지 않으면 "
                          "가격표에 순매수표를 조인할 때 그날 가격 행이 복제되고 롤링 창이 "
                          "하루씩 밀린다.",
            })
        guards.append({
            "name": spec["id"] + " · 조인이 행을 늘리지 않았다",
            "expect": "가격 행 수 그대로", "got": "원천 " + str(meta["rawRows"])
            + " → 중복 줄인 뒤 " + str(meta["rows"]) + " · 날짜 유일",
            "passed": True})
        fams = build_families(F, AVAIL_FUTURES)
        guard_bounds(spec["id"], fams, guards, excused=bad_ohlc)
        #   범위와 **다른 축** — 「그 범위를 실제로 쓰나」. 둘 다 초록이어야 눈금이 선다.
        guard_scale(spec["id"], fams, guards)
        fmap = {f["id"]: f for f in fams}
        guard_identities(spec["id"], F, fmap, guards, avail=AVAIL_FUTURES)
        guard_pnl_units(spec["id"], F, guards)


        if not catalog:
            catalog = [{"id": f["id"], "group": f["group"], "label": f["label"],
                        "formula": f["formula"], "origin": f["origin"],
                        "lookback": f["lookback"], "note": f["note"],
                        "needs": list(f["needs"]), "level": f["level"]} for f in fams]
        else:
            #   ★ 두 종목이 **같은 지표표**를 써야 한다. 갈리면 한 종목만 다른 수를 본다.
            got = [f["id"] for f in fams]
            want = [c["id"] for c in catalog]
            guards.append({"name": spec["id"] + " · 지표표가 첫 종목과 같다",
                           "expect": str(len(want)) + "종 같은 순서",
                           "got": str(len(got)) + "종", "passed": got == want})
            if got != want:
                raise GuardFailed("종목마다 지표표가 다르다")

        age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(meta["max"])).days
        for tbl, note in ((spec["px"], "일봉 OHLCV · 미결제 · 내재수익률"),
                          (spec["pos"], "투자자별 순매수 — 외국인 칩이 읽는 자리")):
            sources.append({
                "id": tbl, "file": tbl, "rows": meta["rows"], "min": meta["min"],
                "max": meta["max"], "cadence": "daily", "ageDays": age,
                "level": "current" if age <= 4 else ("behind" if age <= 8 else "stale"),
                "note": note})

        dy = F.y.diff() * 100.0
        ret_bp = -dy                                  # 롱 선물 1단위가 그날 번 bp
        instruments.append({
            "id": spec["id"], "label": spec["label"], "table": spec["px"],
            "asof": meta["max"], "from": meta["min"], "obs": meta["rows"],
            "nullClose": meta["nullClose"], "nullVolume": meta["nullVolume"],
            "nullForeign": meta["nullForeign"],
            "close": num(F.C.iloc[-1], 3), "y": num(F.y.iloc[-1], 4),
            "md": num(F.md.iloc[-1], 4), "oi": num(F.OI.iloc[-1], 0),
            "retBpD1": num(ret_bp.iloc[-1], 2),
            "families": series_cells(fams),
            "ohlc": ohlc_block(F),
        })

    #   ⚠ 화면이 이 목록을 더 이상 그리지 않는다 — 「이 화면이 못 그리는 것」 접기 패널을
    #     2026-11-03 에 뺐다(캐논 §「계보 — 화면에서 뺀다」, 코이핀에는 그런 칸이 없다).
    #     **목록 자체는 버리지 않는다.** 여기 남겨야 `tools/check_gaps.py` 가 셀 대상이 있고
    #     「0 과 아직 못 잰다」가 안 섞인다. 모으는 자리는 `today/status` 로 가기로 돼 있다.

    absent = [
        {"id": "ta-intraday", "label": "장중 분봉 기술지표",
         "reason": "intraday_ktb_m_price 137만행이 있지만 안 쓴다. 분봉을 일봉으로 다시 접으면 "
                   "이미 있는 일봉과 다른 수가 두 자리에 생긴다."},
        #   ★ 2026-11-04: 「계열이 안 들어온다」가 닫혔다. 남은 것은 **셋**이고 셋 다 다르다.
    ]

    return {
        **s,
        "sources": sources,
        "absent": absent,
        "dataDefects": defects,
        #   ★ 수를 손으로 적지 않는다 — 화면이 이 수를 읽는다.
        "families": len(catalog),
        "catalog": catalog,
        "instruments": instruments,
        "guards": guards,
        "counted": {
            "ourCode": sum(1 for c in catalog if "pandas_ta" not in c["origin"]
                           and "여기서 잼" not in c["origin"]),
            "library": sum(1 for c in catalog if "pandas_ta" in c["origin"]),
            "here": sum(1 for c in catalog if "여기서 잼" in c["origin"]),
            #   ★ **구성 계열(스프레드·플라이)에도 그대로 서는 것이 몇인가.**
            #     「10/12」를 손으로 적지 않는다 — 화면이 이 수를 읽는다.
            "closeOnlyFamilies": sum(1 for c in catalog if list(c["needs"]) == ["close"]),
            #   ★ **구성 계열(스프레드·플라이)에도 «실제로» 서는 수.** 위 `closeOnlyFamilies` 는 「종가만 읽나」 하나만
            #     보고, 이 둘은 `stands()` 로 **두 축을 다 본다**(자료 · 계열 모양).
            #     둘이 다른 수인 것이 사실이다 — 종가만 읽어도 비율로 읽으면 못 선다.
            "spreadFamilies": sum(1 for c in catalog if stands(c, AVAIL_SPREAD)),
        },
        #   `needs` 값마다 「무엇을 더 읽나」를 글자로. 화면이 번역하지 않게.
        "needs": NEEDS,
        #   `level` 값마다 「계열이 어떤 모양이어야 하나」를 글자로.
        "levels": LEVELS,
    }


# ── 실행 기록 — **덧쓰기 전용** ────────────────────────────────────────────────
#
# ★★★ 왜 생겼나 (2026-12-02 · 레인 B). Momentum 화면의 `Event Log` 판이
#   「창고에 실행 로그가 하나도 없다」로 **빈 채 있었다**(`docs/rebuild/spec/scan.md` §5 #6).
#   그 판단은 옳았다 — `generated` 와 `absent[]` 로 흉내 내면 **없는 사건을 지어내는 것**이다.
#   ⇒ 흉내 대신 **원천을 만든다.** 이 자가 적는 것은 그 실행이 **스스로 아는 사실**뿐이다:
#       RUN   한 바퀴 돌았다 (종목·종·가드·자료 기준일)
#       WARN  떨어진 가드마다 한 줄 (기대와 실측을 같이)
#       DATA  묵은 원천과 자료 결함마다 한 줄
#
# ⛔ **FLIP 은 안 적는다.** 「신호가 어제와 달라졌나」는 `apps/web/lib/trendsig.ts::
#   momentumView`(종가 대 SMA 20/60/200)가 내는 판정이다. 여기서 SMA 를 다시 셈하면 같은
#   수가 두 자리에 생기고, 이 리포는 그것을 「한 자리는 반드시 낡는다」라 부른다.
#
# ⚠ **지난 실행에서 그대로인 WARN·DATA 는 다시 안 적는다** — 결함이 석 달 그대로면 기록이
#   그 한 줄로 가득 차 RUN 이 안 보인다. 접는 자는 **직전 실행의 사건 집합** 하나다
#   (「최근 N 줄」 같은 어림수를 쓰지 않는다).
# ⚠ **이 파일은 `scan_ta.json` 과 성질이 다르다** — 저쪽은 매번 통째로 다시 쓰는 산출물이고
#   이쪽은 **쌓이는 기록**이다. 그래서 `write()`(되읽기·되읽은 뒤 대사)를 안 지나고 제 자리에
#   따로 쓴다. 기준선 꼬리표(`_dump`)의 대상도 아니다.
RUNS_NAME = "scan_ta_runs"
RUNS_KEEP = 200


def run_events(data: dict) -> list[dict]:
    """이 실행의 사건 — **그 실행이 아는 사실만**."""
    ts = str(data.get("generated") or "")
    guards = data.get("guards") or []
    red = [g for g in guards if not g.get("passed")]
    asof = (data.get("instruments") or [{}])[0].get("asof")
    out = [{
        "ts": ts, "tag": "RUN",
        "msg": ("한 바퀴 — 종목 " + str(len(data.get("instruments") or []))
                + " · 종 " + str(data.get("families"))
                + " · 가드 " + str(len(guards) - len(red)) + "/" + str(len(guards))
                + " · 자료 기준 " + str(asof)),
    }]
    for g in red:
        out.append({"ts": ts, "tag": "WARN",
                    "msg": ("가드 떨어짐 " + str(g.get("name"))
                            + " — 기대 " + str(g.get("expect"))
                            + " · 실측 " + str(g.get("got")))})
    for src in data.get("sources") or []:
        if src.get("level") != "current":
            out.append({"ts": ts, "tag": "DATA",
                        "msg": ("원천 " + str(src.get("id")) + " " + str(src.get("level"))
                                + " — 마지막 " + str(src.get("max"))
                                + " · " + str(src.get("ageDays")) + "일 지났다")})
    for d in data.get("dataDefects") or []:
        out.append({"ts": ts, "tag": "DATA",
                    "msg": ("자료 결함 " + str(d.get("instrument")) + " "
                            + str(d.get("table")) + " — " + str(d.get("label"))
                            + " " + str(d.get("rows")) + "행")})
    return out


def log_run(data: dict) -> int:
    """기록에 이 실행을 **덧쓴다.** 돌려주는 수는 더해진 줄 수다."""
    out = OUTDIR / (RUNS_NAME + ".json")
    try:
        old = json.loads(out.read_text(encoding="utf-8")).get("events") or []
    except (OSError, ValueError):
        old = []
    #   접는 자 **둘**이고 둘은 다른 것을 막는다:
    #     ① 같은 실행을 **두 번** 적지 않는다 — `ts` 까지 같은 줄은 그 실행 자체다
    #        (`--log-only` 를 두 번 돌리면 그 길로 들어온다).
    #     ② 직전 실행에서 **그대로인** WARN·DATA 는 다시 안 적는다. RUN 은 박자라 늘 적는다.
    same = {(e.get("ts"), e.get("tag"), e.get("msg")) for e in old}
    prev_ts = old[-1].get("ts") if old else None
    prev = {(e.get("tag"), e.get("msg")) for e in old if e.get("ts") == prev_ts}
    fresh = [e for e in run_events(data)
             if (e["ts"], e["tag"], e["msg"]) not in same
             and (e["tag"] == "RUN" or (e["tag"], e["msg"]) not in prev)]
    if not fresh:
        return 0
    events = (old + fresh)[-RUNS_KEEP:]
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"events": events}, ensure_ascii=False, indent=1),
                   encoding="utf-8")
    print("[실행 기록] public/data/" + RUNS_NAME + ".json · 더한 줄 "
          + str(len(fresh)) + " · 전체 " + str(len(events)))
    return len(fresh)


def main() -> None:
    #   ★★★ **`--log-only` 는 DB 를 안 때린다.** 이미 쓰인 `scan_ta.json` 은 **돈 실행의
    #     기록**이고(그 파일의 `generated` 가 그 실행의 시각이다) 그 사실을 기록에 옮기는
    #     것은 **지어내기가 아니다**. 자리가 하나 있다: 워크트리·게이트처럼 원천에 닿을 수
    #     없는 데서 기록을 **되살리는** 자리. 새 수를 셈하지 않으므로 틀릴 길이 없다.
    if "--log-only" in sys.argv:
        src = OUTDIR / (NAME + ".json")
        if not src.exists():
            print("STOP 덤프가 없다: " + str(src))
            raise SystemExit(2)
        added = log_run(json.loads(src.read_text(encoding="utf-8")))
        print("(기록만 — 더한 줄 " + str(added) + ")")
        return
    data = build()
    print("종 " + str(data["families"]) + " · 종목 " + str(len(data["instruments"])))
    print("출처 셈 — 우리 코드 " + str(data["counted"]["ourCode"])
          + " · 라이브러리 " + str(data["counted"]["library"])
          + " · 여기서 잼 " + str(data["counted"]["here"]))
    print("종가만 읽는 종 "
          + str(data["counted"]["closeOnlyFamilies"]) + "/" + str(data["families"])
          + " · 구성 계열에 실제로 서는 종 "
          + str(data["counted"]["spreadFamilies"]) + "/" + str(data["families"]))
    bad = [g for g in data["guards"] if not g["passed"]]
    print("가드 " + str(len(data["guards"])) + " · 떨어진 것 " + str(len(bad)))
    for g in data["guards"]:
        print(("  OK  " if g["passed"] else "  RED ") + g["name"]
              + " — 기대 " + g["expect"] + " · 실측 " + g["got"])
    for inst in data["instruments"]:
        print("  " + inst["id"] + " " + str(inst["asof"]) + " 종가 " + str(inst["close"])
              + " 내재 " + str(inst["y"]) + " 관측 " + str(inst["obs"]))
    if "--write" in sys.argv:
        write(NAME, data)
        #   ★ 쓴 **뒤에** 적는다 — 「쓰다 터진 실행」을 「돌았다」로 적지 않는다.
        #     기록이 터져도 덤프를 떨어뜨리지 않는다(기록은 덤프의 산출물이 아니다).
        try:
            log_run(data)
        except Exception as exc:                                   # noqa: BLE001
            print("[실행 기록] 못 적었다 — " + str(exc))
    else:
        print("(건조 실행 — 쓰려면 --write)")


if __name__ == "__main__":
    main()
