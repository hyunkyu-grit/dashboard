"""매크로 › 대시보드 — **세계 거시 대시보드**(나라 여섯 × 지표 13) → `public/data/macro_econ.json`.

    python scripts/dump_macro_econ.py            # 찍어만 본다
    python scripts/dump_macro_econ.py --write    # public/data/macro_econ.json 을 쓴다

코이핀 `ECON`(World Economic Dashboard) 복제다. 실물: `C:/Users/<user>/Desktop/koyfin/
스크린샷 2026-11-04 082612.png` — 제목 한 줄 + 표 하나, 나라가 행이고 지표가 열이며,
못 잰 칸은 `-` 한 글자다(저쪽도 유로존 10Y 를 그렇게 둔다).

── 왜 또 하나인가 ───────────────────────────────────────────────────────────────
원천이 **넷**이고 길이 다 다르다: 원격 MariaDB(`bbg_data.timeseries`) · `store_clean` 의
parquet 둘(`bis_cbpol`·`oecd_vintage`) · 세션이 박아 둔 `public/data/econ_gmd.json`.
`dump_macro_bbg.py` 에 얹으면 DB 가 죽은 날 GMD 칸까지 같이 빈다. 파일을 따로 둔다.

── 한 열은 한 박자다 ────────────────────────────────────────────────────────────
★★★ **한 열 안에 월간 값과 연간 값을 섞지 않는다.** 섞으면 「소비자물가 전년 2.8」이
    어느 나라에서는 10월 공표치이고 어느 나라에서는 2025 연평균이 되는데, 화면은 그 둘을
    구별해 보여 줄 자리가 없다. 「0 과 아직 못 잰다를 섞지 않는다」의 박자판이다.

그래서 열을 성격으로 셋으로 가르고 **열마다 원천을 하나로 못 박았다**:

  구조 — 명목 GDP · 정부부채/GDP · 경상수지/GDP · 인구
         연간이 원천의 박자다(코이핀도 여기는 연간이다) ⇒ GMD 2025. 18국이 찬다.
  경기 — GDP 전기/전년 · 소비자물가 · 근원물가 · 소매판매 · 산업생산 · 실업률
         시장이 거래하는 것은 **공표치**다. 연평균은 같은 이름의 다른 양이라 안 쓴다
         ⇒ bbg 월간·분기만. GMD 에 연간 `Inflation rate`·`Unemployment rate` 가 18국
         있지만 **일부러 안 쓴다**(쓰면 위 ★★★ 를 깬다).
  시장 — 정책금리 · 국채 10년
         일별이 원천의 박자다 ⇒ BIS CBPOL · bbg. GMD 의 연간 정책금리는 2025 평균이라
         오늘의 2.50% 와 다른 수다.

── 유로 회원국의 정책금리 ────────────────────────────────────────────────────────
독일·프랑스·이탈리아·스페인의 정책금리는 **ECB 의 것**이다(BIS 의 `XM`). 이건 셈이 아니라
사실이고 코이핀도 같은 수를 네 나라에 적는다. 소비자물가는 **안 물려준다** — HICP 는
나라마다 다르다(코이핀도 스페인 3.10 대 유로존 2.50 으로 다르게 적는다).

── 공표 회차가 든 창고는 OECD 하나다 ────────────────────────────────────────────
`ecos.parquet` 의 `901Y009`(소비자물가지수)는 한은 공표 일정표에 행이 없어 **공표를 증명
못 한다**(`dump_macro_common.embargo_gate` 가 `unscheduled` 로 보류한다). 같은 수가
`oecd_vintage.parquet` 에는 `EDITION`(공표 회차)과 함께 들어 있다 — 그게 증명이다.
⇒ 지수(`UNIT_MEASURE=IX`)에서 전년동월비를 **같은 회차 안에서** 낸다.
  회차를 섞으면 분자와 분모가 다른 공표본이 되어 **개정이 물가로 읽힌다.**
  `oecd_pick()` 한 함수가 그 규율을 들고 있고 네 칸이 그걸 쓴다(한국 물가 · 산업생산 셋 ·
  영국 실업률). 칸마다 손으로 회차를 고르면 한 칸은 반드시 회차를 섞는다.

── [OWNER 2026-11-04 승인] 열쇠 두 낱말을 풀었다 ────────────────────────────────
앞 판이 「오너 결정으로 남긴다」고 적어 둔 자리 둘이 승인돼 열렸다. 재수집까지 돌았다:

  ① `sources_gl.py::bis_cbpol` — `D.KR+US+XM+JP+GB+CN` → **`+AU`**.
     `bis_cbpol.parquet` 48,302 → **55,090행**(AU 6,788행 · 1976~2026-10-22).
     ⇒ 정책금리 열이 5/6 → **6/6**. 중국은 **열쇠에 남겼다** — 까닭은 그 함수 머리에
     적혀 있다(「수집은 넓게·화면은 좁게」: `dump_macro_core.policy_block` 이 CN 을
     그리고 있고, 화면을 좁히는 자리는 아래 `CBPOL` 지도 한 줄이다).
  ② `sources_gl.py::oecd_vintage` — `KOR.M....` 하나 → KOR 전측정(2005~, 그대로) +
     **`USA+GBR+DEU` 의 생산(PRVM)·실업(UNEMP)**(2015~).
     `oecd_vintage.parquet` 234,369 → **312,694행**. KOR 행은 234,369 그대로라
     한국 PIT 레인은 **안 건드려졌다**(재서 확인).
     ⇒ 산업생산 1/6 → **4/6**(미·영·유로(독일)·한) · 실업률 3/6 → **4/6**(+영국).
     ⚠ 일본·호주는 **그 흐름에 아예 없다**(11개국: BRA CAN CHN COL DEU GBR IDN IND
       ISR KOR USA). 열쇠로 풀 수 있는 자리가 아니다.

★ 유로존 줄의 산업생산은 **독일**이다. 이 흐름에 유로 집계가 없다(실측). 물가와 달리
  「독일로 물려주기」를 한 까닭은 대안이 `-` 뿐이고 이 줄의 구조 넷·10년이 이미 독일이기
  때문이다. 어느 나라 자료인지는 **칸의 `src` 에 글자로** 남는다.

── 아직 못 채우는 칸 — 까닭을 원천 이름으로 적는다 ───────────────────────────────
창고를 다 보고 셌다(`tools/census_bbg.py` 247계열 · `store_clean` parquet 35 ·
`public/data/*.json`). 채운 칸 수는 `fill` 이 **다시 센다** — 이 머리말에 수를 적지 않는다.

  · **호주의 물가·고용·생산·GDP 전부**는 어느 창고에도 없다. bbg 의 `경제지표-*` 범주에
    호주가 없고(실측: 미국 21 · 한국 8 · 유로존 7 · 일본 6 · 영국 6 · 중국 5 · 글로벌 3)
    OECD STES 흐름에도 없다. ⇒ **새 원천**을 들여야 하는 자리다(RBA 또는 ABS).
    호주 줄에서 차는 것은 **여섯**이다: 명목GDP(GMD) · 정책금리(BIS) · 10년(bbg
    `GACGB10`) · 정부부채(GMD) · 경상수지(GMD) · 인구(GMD).
    **11-05: 실측 6/13, 빈 7칸 모두 신규 소스(ABS/RBA) 필요 → 호주 제외 확정.**
    빈 일곱: GDP 전기(연율) · GDP 전년 · 소비자물가 전년 · 근원물가 전년 · 소매판매 전월 ·
    산업생산 전년 · 실업률.
  · **소매판매**는 미국만 있다(bbg `RSTAMOM`). OECD STES 에 소매 측정이 없다.
  · **GDP 전기/전년**은 미국(`GDP CQOQ`)과 한국(`KOGDPYOY`)뿐이다. STES 는 월간 흐름이라
    분기 GDP 가 없다.

── 뜨는 창에 실을 계열 ──────────────────────────────────────────────────────────
[OWNER 2026-11-04] 「누르면 그 **과거 이력**들이 쭉 나오는 거야 — 창 하나가 위에 새로
떠서」. 부품은 `components/Sheet.tsx` 로 이미 있으므로 **띄울 자료**를 칸마다 싣는다.

★ 깊이는 **박자마다 다르게** 골랐다. 한 깊이로 맞추면 일별 계열이 수천 점이 되고 연간
  계열은 한 점이 된다 — 둘 다 뜨는 창에서 못 읽는다:

  | 박자 | 싣는 것 | 수 | 까닭 |
  |---|---|---|---|
  | 월간·분기 | 값이 바뀐 지점(`step_row`) | 최근 60 | 월간이면 5년. `dump_macro_bbg.STEPS` 와 **같은 수**라 두 화면이 같은 깊이를 본다 |
  | 일별 10년물 | **월말** 관측 | 최근 60개월 | 일별 1,700점을 실으면 파일이 MB 단위로 늘고, 창은 추세를 묻는 자리다 |
  | 일별 정책금리 | **바뀐 날**만 | 최근 40회 | 계단 계열이라 「변경 40회」가 20년이다. 날짜를 균등히 뽑으면 변경이 사라진다 |
  | 연간 구조 넷 | **없다** | 0 | `econ_gmd.json` 이 `max_points=1` 로 받은 2025 한 해뿐이고, anansi MCP 는 덤프에서 못 부른다. `seriesAbsent` 에 그렇게 적는다 |

⚠ 계열을 실은 칸 수는 `seriesFill` 이 **센다**. 이 머리말에 수를 적지 않는다.
⚠ 못 잰 칸(`v=None`)의 `series` 는 **빈 배열**이다. 0 짜리 점을 넣지 않는다.
"""
from __future__ import annotations

import sys

from dump_macro_common import (
    ROOT,
    OUTDIR,
    iso,
    load,
    num,
    source_meta,
    stamp,
    store_count,
    write,
)

NAME = "macro_econ"

#   bbg 리더는 `dump_macro_bbg` 가 이미 들고 있다. **복사하지 않는다** — 두 벌을 두면
#   한 벌이 낡고, 그게 이 리포에서 되풀이된 결함이다(`guards/_source.ts` 머리).
sys.path.insert(0, str((ROOT / "02_apps" / "argus" / "apps" / "web" / "scripts")))


def _bbg():
    from dump_macro_bbg import fetch, step_row

    return fetch, step_row


#   ── 뜨는 창의 깊이. 머리말의 표가 까닭이고 **여기 한 곳**이 수다.
#     `SERIES_STEPS` 는 `dump_macro_bbg.STEPS` 와 같은 60 이어야 한다 — 같은 월간 지표를
#     두 화면이 다른 깊이로 보이면 사람이 같은 자료라고 못 읽는다. 아래 `_check_depth()`
#     가 두 수가 갈리면 **멈춘다**(조용히 갈리는 쪽이 더 나쁘다).
SERIES_STEPS = 60          # 월간·분기 — 값이 바뀐 지점 60개
SERIES_MONTHS = 60         # 일별 10년물 — 월말 60개월
SERIES_MOVES = 40          # 일별 정책금리 — 바뀐 날 40회


def _check_depth() -> None:
    from dump_macro_bbg import STEPS

    if STEPS != SERIES_STEPS:
        raise SystemExit(
            f"깊이가 갈렸다: dump_macro_bbg.STEPS={STEPS} ≠ SERIES_STEPS={SERIES_STEPS}. "
            "같은 월간 지표를 두 화면이 다른 깊이로 보인다 — 한 곳을 고치면 둘을 고친다.")


# ══ 축 ═══════════════════════════════════════════════════════════════════════
#   ★★★ **나라는 여섯이다. 도메인 결정이고 오너만 정한다.**
#
#   [OWNER 2026-11-04] 「글로벌 매크로에서도 **미국 한국 일본 유로존(독일) 영국 호주가
#   끝이야. 더 보여줄 필요가 없어.**」
#
#   ⚠ **코이핀이 19나라를 보이는 것은 더하는 까닭이 안 된다.** 저쪽은 글로벌 주식 제품이고
#     우리는 원화 FICC 데스크다. 「크레딧 여덟」과 같은 층의 결정이라 디자인 층
#     (코이핀 > 캐논)이 아니라 **오너만 정하는 층**이다. 늘리려면 오너 결정이다 —
#     「자료에 있으니까」는 까닭이 아니다.
#
#   순서는 **오너가 부른 순서**다. 명목 GDP 내림차순으로 다시 세우지 않는다(한국이 다섯째로
#   밀린다). 보는 순서는 표 머리로 바꿀 수 있다(`DataTable`).
#
#   ★ **「유로존(독일)」은 한 줄이다.** 독일을 유로존 대표로 쓴다 — 둘을 따로 세우지 않는다.
#     그래서 이 한 줄은 칸마다 바닥이 다르고, 그 사실이 칸의 `src` 에 글자로 남는다:
#       · 구조 넷(GDP · 부채/GDP · 경상/GDP · 인구) — **독일**(GMD 에 유로 집계 칸이 없다.
#         추측이 아니라 실측이다 — `econ_gmd.json::euroArea`)
#       · 국채 10년 — **독일 분트**(`GDBR10`). 유로 벤치마크다
#       · 소비자물가 · 근원물가 · 실업률 — **유로존 집계**(`ECCPEMUY`·`CPEXEMUY`·`UMRTEMU`)
#       · 정책금리 — **ECB**(BIS `XM`)
#     ⛔ 물가를 독일 것으로 바꾸지 마라. 나라별 HICP 는 유로 평균과 다르고(코이핀도 스페인
#       3.10 대 유로존 2.50 으로 다르게 적는다), 이 줄의 물음은 「유로 블록이 어디쯤인가」다.
#
#   ══ 2026-11-04 늦게 들어온 오너 결정 — **호주를 뺀다. 나라는 다섯이다** ══════════
#   [OWNER 2026-11-04] 「**그럼 호주 빼버리자 걍**」
#
#   ★ **조건이 안 붙은 문장이다.** 커브에서 호주 1Y·3Y 를 못 받았다는 보고 직후에 나온
#     말이지만 「커브에서만」이 아니다. 좁게 읽어 ECON 에만 남기면 **같은 제품에서 나라
#     목록이 화면마다 달라진다** — 이 리포가 되풀이해 앓은 병이 그것이다.
#   ★ 재서도 같은 쪽이다. 호주 줄은 13칸 중 **여섯**만 차고(명목GDP·정책금리 BIS ·
#     10년 bbg `GACGB10` · 부채 · 경상 · 인구 — 뒤 넷이 GMD) **GDP 전기/전년 · 물가 ·
#     근원 · 소매 · 산업생산 · 실업률 일곱은 영구히 `-`** 다 — bbg 의 `경제지표-*`
#     범주에 호주가 없고 OECD STES 11개국에도 없다. 여섯 칸으로 줄을 세우면 그 줄이
#     「우리가 호주를 본다」고 말하는데 사실이 아니다.
#   ⚠ **앞 판은 여기 「다섯」이라 적혀 있었고 그것이 틀렸다**(2026-11-05 실측으로 하나
#     어긋남이 드러났다). 11-04 결정은 하나 적은 수를 보고 내려졌다 — 방향은 안 바뀐다.
#   ★ **11-05: 실측 6/13, 빈 7칸 모두 신규 소스(ABS/RBA) 필요 → 호주 제외 확정.**
#     [OWNER 2026-11-05] 재검토 결과 그대로 간다. 되살리려면 원천부터 들여야 한다.
#
#   ⚠ **나라 묶음의 원장이 셋이고 같이 움직여야 한다.** 한 곳만 고치면 가드가 빨개지거나
#     더 나쁘게는 **화면과 가드가 따로 맞는다**(2026-11-04 에 실제로 한동안 그랬다:
#     여기 6 · 가드 6 · `SIX` 5). 셋은 이것이다:
#       ① 여기 `COUNTRIES`  ② `guards/econ-cells.test.ts::COUNTRIES`  ③ `lib/flag.ts::SIX`
#
#   ⛔ **수집 열쇠는 그대로 둔다.** `sources_gl.py::bis_cbpol` 의 `+AU` 는 남겼다 —
#     되살릴 때 BIS 6,788행을 다시 안 받는다. 「수집은 넓게 · 화면은 좁게」가 이 자리다.
#     호주 정책금리는 창고에 **있고**(`bis_cbpol AU` 4.60% · 2026-10-22) 우리가 안 보는
#     것이다. 「못 잰다」가 아니라 「안 본다」다.
COUNTRIES: list[tuple[str, str, str | None, str]] = [
    ("us", "US", "USA", "미국"),
    ("kr", "KR", "KOR", "한국"),
    ("jp", "JP", "JPN", "일본"),
    ("ez", "EZ", "DEU", "유로존(독일)"),
    ("gb", "GB", "GBR", "영국"),
    #   ⛔ ("au", "AU", "AUS", "호주") — [OWNER 2026-11-04] 「그럼 호주 빼버리자 걍」.
    #     **지우지 않고 주석으로 남긴다**(프랑스·이탈리아를 커브에서 뺀 자리와 같은 모양).
    #     자료는 창고에 그대로 있고 이 줄을 다시 넣으면 되살아난다 — 재수집은 안 돈다.
]

#   ── 거른 나라. **지우지 않고 이름으로 적는다** — 「없다」와 「안 본다」는 다르다.
#     자료는 창고에 그대로 있고(`econ_gmd.json` 18국 · `bis_cbpol` 6관할 · bbg 금리 8개국),
#     되돌리려면 위 `COUNTRIES` 에 한 줄을 더하면 된다. 그건 **오너 결정**이다.
EXCLUDED = [
    ("중국 · 인도 · 프랑스 · 러시아 · 이탈리아 · 캐나다 · 브라질 · 스페인 · 멕시코 · "
     "튀르키예 · 인도네시아 · 스위스",
     "[OWNER 2026-11-04] 글로벌 매크로에서도 미국 한국 일본 유로존(독일) 영국 호주가 "
     "끝이야. 더 보여줄 필요가 없어."),
    ("호주",
     "[OWNER 2026-11-04] 「그럼 호주 빼버리자 걍」. 정책금리는 BIS 로 들어와 있고"
     "(bis_cbpol AU) 10년도 bbg 에 있는데, 물가·근원·고용·생산·소매·GDP 가 어느 창고에도 "
     "없어서 13칸 중 여섯만 차요(11-05 실측). 수집은 그대로 두고 화면에서만 뺐어요."),
    ("독일을 따로 세우기",
     "유로존 대표로 한 줄에 합쳤어요. 두 줄로 세우면 같은 분트 금리가 두 번 서요."),
]

#   지표 13 — 코이핀 `ECON` 의 열 열셋과 같은 묶음·같은 순서다.
#     header  열 머리. **단위를 안 적는다** — 단위는 칸 꼬리다(코이핀 ECON 이 그 모양이고
#             열이 열셋이라 머리에 단위까지 넣으면 두 줄이 세 줄이 된다).
#     unit    칸 뒤 작은 회색 꼬리.
#     cadence 이 열의 **박자**. 한 열 안에서 하나다(머리말 ★★★).
COLS: list[dict] = [
    #   ★ 조달러에 **소수 셋**이다. 둘로 두면 호주 1.840531 과 멕시코 1.835481 이 둘 다
    #     `1.84` 로 찍혀 **없는 동점**이 생긴다(실측). 자리수는 보기 좋으라고 고르는 게 아니다.
    {"id": "gdp", "header": "명목 GDP", "unit": "조달러", "digits": 3,
     "format": "accounting", "cadence": "연간",
     "how": "GMD Nominal GDP (in USD) 2025 · 원천 단위 백만달러를 조달러로"},
    {"id": "gdpq", "header": "GDP 전기 (연율)", "unit": "%", "digits": 2,
     "format": "level", "cadence": "분기",
     "how": "bbg GDP CQOQ Index"},
    {"id": "gdpy", "header": "GDP 전년", "unit": "%", "digits": 2,
     "format": "level", "cadence": "분기",
     "how": "bbg KOGDPYOY Index"},
    {"id": "cpi", "header": "소비자물가 전년", "unit": "%", "digits": 2,
     "format": "level", "cadence": "월간",
     "how": "bbg CPI YoY 다섯 지역 + 한국은 oecd_vintage CP 지수의 전년동월비"},
    {"id": "core", "header": "근원물가 전년", "unit": "%", "digits": 2,
     "format": "level", "cadence": "월간",
     "how": "bbg 근원 CPI YoY"},
    {"id": "retail", "header": "소매판매 전월", "unit": "%", "digits": 2,
     "format": "level", "cadence": "월간",
     "how": "bbg RSTAMOM Index"},
    {"id": "ip", "header": "산업생산 전년", "unit": "%", "digits": 2,
     "format": "level", "cadence": "월간",
     "how": "bbg KOIPIYOY Index"},
    {"id": "policy", "header": "정책금리", "unit": "%", "digits": 2,
     "format": "level", "cadence": "일별",
     "how": "store_clean bis_cbpol · 유로 회원국 넷은 ECB(XM) 를 함께 쓴다"},
    {"id": "y10", "header": "국채 10년", "unit": "%", "digits": 2,
     "format": "level", "cadence": "일별",
     "how": "bbg 금리 8개국 10년"},
    {"id": "debt", "header": "정부부채/GDP", "unit": "%", "digits": 2,
     "format": "level", "cadence": "연간",
     "how": "GMD General government debt (% of GDP) 2025"},
    {"id": "ca", "header": "경상수지/GDP", "unit": "%", "digits": 2,
     "format": "level", "cadence": "연간",
     "how": "GMD Current account (% of GDP) 2025"},
    {"id": "unemp", "header": "실업률", "unit": "%", "digits": 2,
     "format": "level", "cadence": "월간",
     "how": "bbg 실업률"},
    {"id": "pop", "header": "인구", "unit": "백만명", "digits": 1,
     "format": "accounting", "cadence": "연간",
     "how": "GMD Population 2025 · 원천 단위 백만명 그대로"},
]

#   ── bbg 계열 지도. ticker 를 **글자로** 적는다(category 로 찾으면 원천이 이름을 고칠 때
#     조용히 빈다 — `dump_macro_bbg` 의 같은 규약).
BBG: dict[str, dict[str, str]] = {
    "gdpq": {"us": "GDP CQOQ Index"},
    "gdpy": {"kr": "KOGDPYOY Index"},
    "cpi": {"us": "CPI YOY Index", "ez": "ECCPEMUY Index", "jp": "JNCPIYOY Index",
            "gb": "UKRPCJYR Index"},
    "core": {"us": "CPI XYOY Index", "ez": "CPEXEMUY Index", "jp": "JCPNEFEY Index",
             "gb": "UKHCA9IQ Index"},
    "retail": {"us": "RSTAMOM Index"},
    "ip": {"kr": "KOIPIYOY Index"},
    #   ★ 유로존 줄의 10년은 **독일 분트**다. 유로 벤치마크이고 프랑스·이탈리아는 거른다.
    "y10": {"us": "USGG10YR Index", "kr": "GVSK10Y Index", "jp": "GJGB10 Index",
            "ez": "GDBR10 Index", "gb": "GUKG10 Index", "au": "GACGB10 Index"},
    "unemp": {"us": "USURTOT Index", "ez": "UMRTEMU Index", "kr": "KOEAUERS Index"},
}

#   ── BIS CBPOL 의 `REF_AREA`. 유로존 줄은 `XM`(ECB)이다.
#   ★ **이 지도가 「화면을 좁히는 자리」다.** 수집 열쇠에는 중국(`CN`)도 들어 있고
#     (`sources_gl.py::bis_cbpol` 머리에 까닭) 여기에 `cn` 줄이 없어서 화면에 안 선다.
#     나라를 늘리는 결정이 나면 `COUNTRIES` 와 이 지도 두 줄이면 된다 — 재수집은 안 돈다.
#   ★ `au` 를 **남겨 둔다.** 호주는 2026-11-04 늦게 `COUNTRIES` 에서 빠졌으므로 이 줄은
#     지금 아무 칸도 안 만든다 — 그래도 지우지 않는다. 열쇠에 `+AU` 가 들어 있고
#     (`sources_gl.py::bis_cbpol`) 자료가 창고에 있으니, `COUNTRIES` 한 줄을 되살리면
#     정책금리가 **그 즉시** 찬다. 지우면 되살릴 때 두 곳을 고쳐야 한다.
CBPOL: dict[str, str] = {"us": "US", "gb": "GB", "jp": "JP", "kr": "KR", "ez": "XM",
                         "au": "AU"}

#   ── OECD STES 빈티지로 채우는 칸. `(열, 나라) → (REF_AREA, MEASURE, 읽는 법)`.
#   ★ **bbg 가 있는 칸은 여기 없다.** 같은 칸을 두 원천이 채우면 둘 중 어느 수가 선 것인지
#     화면에서 못 가른다 — 아래 `build()` 는 bbg 를 먼저 보고, 비었을 때만 이 지도를 본다.
#     그래서 한국 산업생산(bbg `KOIPIYOY`)은 여기 있어도 안 쓰이고, 그 사실이 `src` 에 남는다.
#   ⚠ 일본·호주는 이 흐름에 **아예 없다** — 줄이 없는 것이 그 사실이다.
#   mode: `yoy` = 지수에서 전년동월비(같은 회차 안에서) · `level` = 값 그대로.
OECD_CELL: dict[tuple[str, str], tuple[str, str, str, str | None, str]] = {
    ("cpi", "kr"): ("KOR", "CP", "IX", None, "yoy"),
    ("ip", "us"): ("USA", "PRVM", "IX", "BTE", "yoy"),
    ("ip", "gb"): ("GBR", "PRVM", "IX", "BTE", "yoy"),
    #   유로존 줄의 산업생산은 **독일**이다 — 이 흐름에 유로 집계가 없다(실측).
    ("ip", "ez"): ("DEU", "PRVM", "IX", "BTE", "yoy"),
    ("ip", "kr"): ("KOR", "PRVM", "IX", "BTE", "yoy"),
    ("unemp", "gb"): ("GBR", "UNEMP", "PT_LF", None, "level"),
}

#   ── GMD 열 → `econ_gmd.json` 의 열쇠.
GMD_KEY: dict[str, str] = {"gdp": "gdpUsdMn", "debt": "debtGdp", "ca": "caGdp", "pop": "popMn"}
#   백만달러 → 조달러. **환산은 여기 한 곳**이다(`dump_fx_bbg` 의 같은 규약).
MN_TO_TRILLION = 1e-6

GMD_FILE = OUTDIR / "econ_gmd.json"
GMD_LABEL = "public/data/econ_gmd.json (anansi MCP · 세션이 받아 박음)"


# ══ 칸 짓기 ══════════════════════════════════════════════════════════════════

def cell(v: float | None, asof: str | None, src: str,
         series: list[dict] | None = None) -> dict:
    """한 칸. 못 잰 것은 **0 이 아니라** `v=None` 이고 화면이 `-` 로 그린다.

    `series` 는 **뜨는 창**이 띄우는 과거 이력이다(`components/Sheet.tsx`).
    못 잰 칸은 **빈 배열**이고, 값은 있는데 계열이 없는 칸도 빈 배열이다 — 그 둘을
    가르는 것은 `v` 이지 `series` 가 아니다. 왜 비었는지는 `seriesAbsent` 가 이름으로 적는다.
    """
    return {"v": v, "asof": asof, "src": src, "series": list(series or [])}


EMPTY = {"v": None, "asof": None, "src": "", "series": []}


def pt(t: str, v: float | None) -> dict:
    """계열의 한 점. 「0」과 「못 잼」을 안 섞으려고 **None 인 점은 아예 안 싣는다** —
    `{t, v:null}` 을 실으면 그림이 그 자리를 0 으로 잇는다."""
    return {"t": t, "v": v}


def clean_series(pts: list[dict]) -> list[dict]:
    return [p for p in pts if p["v"] is not None]


def month_end(s: dict[str, float], months: int) -> list[dict]:
    """일별 계열 → **월말 관측** 최근 `months` 개월.

    ★ 「n번째마다 하나」로 뽑지 않는다. 영업일 수가 달마다 달라서 균등 간격은 달 경계를
      넘나들고, 그러면 축이 `type: 'time'` 인 그림에서 점 간격이 들쭉날쭉해진다.
    """
    by_month: dict[str, tuple[str, float]] = {}
    for d in sorted(s):
        v = s[d]
        if v is None:
            continue
        by_month[d[:7]] = (d, v)
    keys = sorted(by_month)[-months:]
    return [pt(by_month[k][0], num(by_month[k][1], 4)) for k in keys]


def gmd_rows() -> dict:
    """세션이 박아 둔 GMD 추출. 없으면 **구조 네 열이 통째로 빈다** — 지어내지 않는다."""
    import json

    if not GMD_FILE.is_file():
        return {}
    return json.loads(GMD_FILE.read_text(encoding="utf-8"))


def cbpol_latest() -> tuple[dict[str, dict], object]:
    """BIS 정책금리 — 관할별 **마지막 관측 + 바뀐 날**.

    계단 계열이라 마지막 값이 지금 수준이고, 과거 이력은 **날짜가 아니라 변경**이다.
    일별 점을 다 실으면 관할 하나가 9,800점이고 그중 다른 값은 수십 개뿐이다.
    """
    df = load("bis_cbpol")
    seen: dict[str, list[tuple[str, float]]] = {}
    for area, date, val in zip(df["REF_AREA"], df["date"], df["OBS_VALUE"]):
        v = num(val, 4)
        if v is None:
            continue
        seen.setdefault(str(area), []).append((iso(date), v))
    out: dict[str, dict] = {}
    for area, pairs in seen.items():
        pairs.sort()
        moves: list[tuple[str, float]] = []
        for d, v in pairs:
            if not moves or moves[-1][1] != v:
                moves.append((d, v))
        last_d, last_v = pairs[-1]
        out[area] = {
            "v": last_v, "asof": last_d, "moves": len(moves),
            "series": [pt(d, v) for d, v in moves[-SERIES_MOVES:]],
        }
    return out, df


def oecd_pick(df, area: str, measure: str, unit: str, activity: str | None,
              mode: str) -> dict | None:
    """OECD STES 한 칸 — **같은 공표 회차(EDITION) 안에서만** 읽는다.

    ★ 회차를 섞으면 분자와 분모가 다른 공표본이 되어 **개정이 물가(또는 생산)로 읽힌다.**
      OECD 는 `EDITION`(YYYYMM)이 그 값이 처음 실린 회차라 조인 없이 가를 수 있다
      (`dump_macro_common` 머리의 엠바고 절). ⇒ 가장 최신 회차 하나를 골라 **그 안에서**
      수준과 전년동월비를 둘 다 낸다. 전년동월을 다른 회차에서 집어 오면 안 된다.
    ⚠ 전년동월비는 지수(`UNIT_MEASURE=IX`)에서 낸다 — 이 창고에 증가율(`GR`) 판은
      `LI_TR` 에만 있다(실측 2026-11-04: KOR LI_TR 만 `GR` 32,364행).
    ⚠ `ACTIVITY` 를 안 거르면 생산지수가 `BTE`(광공업)와 `C`(제조업) 두 벌로 섞인다
      (실측: USA PRVM 19,674행 = BTE 9,857 + C 9,817). 두 벌을 한 칸에 섞으면
      월마다 다른 활동의 수가 선다.

    돌려주는 것: `{v, period, edition, series}` 또는 그 회차에 쓸 값이 없으면 `None`.
    """
    s = df[(df["REF_AREA"] == area) & (df["MEASURE"] == measure)
           & (df["UNIT_MEASURE"] == unit)]
    if activity is not None:
        s = s[s["ACTIVITY"] == activity]
    if len(s) == 0:
        return None
    eds = [str(x) for x in s["EDITION"].dropna().unique()]
    if not eds:
        return None
    ed = max(eds)
    cur = s[s["EDITION"].astype(str) == ed]
    by: dict[str, float] = {}
    for t, v in zip(cur["TIME_PERIOD"].astype(str), cur["OBS_VALUE"]):
        n = num(v, 6)
        if n is not None and len(t) == 7:
            by[t] = n
    if not by:
        return None

    def yoy(period: str) -> float | None:
        y, m = int(period[:4]), int(period[5:7])
        prior = f"{y - 1:04d}-{m:02d}"
        base = by.get(prior)
        if base in (None, 0):
            return None
        return round((by[period] / base - 1.0) * 100.0, 2)

    months = sorted(by)
    read = yoy if mode == "yoy" else (lambda p: round(by[p], 4))
    series = clean_series([pt(p, read(p)) for p in months[-SERIES_STEPS:]])
    last = months[-1]
    v = read(last)
    if v is None:
        #   전년동월이 그 회차에 없는 달이다. 수준은 있어도 **전년비는 못 잰 것**이다.
        return {"v": None, "period": last, "edition": ed, "series": series}
    return {"v": v, "period": last, "edition": ed, "series": series}


# ══ 조립 ═════════════════════════════════════════════════════════════════════

def build() -> dict:
    _check_depth()
    st = stamp()
    today = st["today"]
    fetch, step_row = _bbg()

    tickers = sorted({t for by in BBG.values() for t in by.values()})
    tbl, days = fetch(tickers)

    pol, pol_df = cbpol_latest()
    oecd_df = load("oecd_vintage")
    gmd = gmd_rows()
    grows = gmd.get("rows", {})
    gmd_asof = gmd.get("asof")

    rows: list[dict] = []
    absent: list[dict] = []
    #   계열이 **없는** 칸의 까닭. 「값은 있는데 뜨는 창이 빈」 자리가 왜 그런지 적는다 —
    #   화면이 빈 창을 띄우고 설명이 없으면 다음 사람이 배선 결함으로 읽는다.
    series_absent: list[dict] = []
    for cid, cc, iso3, label in COUNTRIES:
        cells: dict[str, dict] = {}
        for col in COLS:
            k = col["id"]

            #   구조 네 열 — GMD. **계열이 없다**(한 해짜리 추출이다).
            if k in GMD_KEY:
                g = grows.get(iso3 or "")
                raw = (g or {}).get(GMD_KEY[k])
                if raw is None:
                    cells[k] = dict(EMPTY)
                    absent.append({
                        "id": f"{cid}.{k}", "label": f"{label} · {col['header']}",
                        "reason": ("GMD 에 유로 지역 집계 칸이 없어요."
                                   if iso3 is None else
                                   f"GMD 2025 에 {iso3} 의 이 지표 행이 없어요."),
                    })
                    continue
                v = num(raw * MN_TO_TRILLION, 3) if k == "gdp" else num(raw, 4)
                #   ★ 어느 나라 자료인지 칸에 남긴다 — 유로존 줄의 구조 넷은 **독일**이다.
                cells[k] = cell(v, gmd_asof, f"gmd {gmd.get('release', '')} {iso3}")
                series_absent.append({
                    "id": f"{cid}.{k}", "label": f"{label} · {col['header']}",
                    "reason": f"econ_gmd.json 이 {gmd.get('year')} 한 해만 들고 있어요"
                              "(max_points=1 로 받았어요). anansi MCP 는 덤프 스크립트가 "
                              "못 불러서 해를 늘리려면 세션이 다시 받아야 해요.",
                })
                continue

            #   정책금리 — BIS. 과거 이력은 **바뀐 날**이다.
            if k == "policy":
                area = CBPOL.get(cid)
                hit = pol.get(area or "")
                if hit is None:
                    cells[k] = dict(EMPTY)
                    absent.append({
                        "id": f"{cid}.{k}", "label": f"{label} · {col['header']}",
                        "reason": f"store_clean bis_cbpol 에 {area or cid.upper()} 관할이 "
                                  "없어요. 수집 열쇠(sources_gl.py::bis_cbpol)에 그 코드를 "
                                  "더하고 재수집해야 해요.",
                    })
                    continue
                cells[k] = cell(hit["v"], hit["asof"],
                                "bis_cbpol XM (ECB)" if area == "XM" else f"bis_cbpol {area}",
                                hit["series"])
                continue

            #   나머지 — bbg 를 **먼저** 보고, 비면 OECD 공표 회차를 본다.
            #   ★ 순서가 규약이다. 둘이 다 있는 칸에서 어느 수가 선 것인지 `src` 로 가른다.
            t = BBG.get(k, {}).get(cid)
            if t:
                r = step_row(tbl, t, col["header"], col["unit"])
                if r["now"] is not None:
                    cells[k] = cell(num(r["now"], 4), r["asof"], t,
                                    clean_series(r["series"])
                                    if col["cadence"] != "일별" else
                                    month_end({d: v for d, v in (tbl.get(t) or {}).items()
                                               if v is not None}, SERIES_MONTHS))
                    continue
                absent.append({
                    "id": f"{cid}.{k}", "label": f"{label} · {col['header']}",
                    "reason": f"{t} 가 창고에 있는데 값이 비어 있어요.",
                })
                cells[k] = dict(EMPTY)
                continue

            spec = OECD_CELL.get((k, cid))
            if spec is not None:
                area, meas, unit, act, mode = spec
                hit = oecd_pick(oecd_df, area, meas, unit, act, mode)
                if hit is not None and hit["v"] is not None:
                    #   ★ `area` 를 **늘 적는다.** 유로존 줄의 산업생산은 독일 것이고,
                    #     그 사실은 행 이름(「유로존(독일)」)이 아니라 칸의 출처가 말해야 한다.
                    cells[k] = cell(hit["v"], hit["period"],
                                    f"oecd_vintage {meas} {area} 회차 {hit['edition']}",
                                    hit["series"])
                    continue
                cells[k] = dict(EMPTY)
                absent.append({
                    "id": f"{cid}.{k}", "label": f"{label} · {col['header']}",
                    "reason": f"oecd_vintage 의 {area} {meas} 에서 "
                              + ("전년동월을 못 찾았어요." if mode == "yoy" else
                                 "쓸 수 있는 관측이 없었어요."),
                })
                continue

            cells[k] = dict(EMPTY)
            absent.append({
                "id": f"{cid}.{k}", "label": f"{label} · {col['header']}",
                "reason": f"bbg_data.timeseries 에 {label} 의 이 계열이 없고 "
                          f"oecd_vintage STES 흐름에도 {iso3 or cc} 가 없어요. "
                          f"박자가 {col['cadence']} 인 열이라 연간 값으로 메우지 않아요.",
            })

        filled = sum(1 for c in cells.values() if c["v"] is not None)
        rows.append({"id": cid, "cc": cc, "iso3": iso3, "label": label,
                     "cells": cells, "filled": filled})

    #   ── 셈은 **여기서**. 화면은 이 수를 읽기만 한다(캐논: 화면은 셈하지 않는다).
    by_col = {c["id"]: sum(1 for r in rows if r["cells"][c["id"]]["v"] is not None)
              for c in COLS}
    total = len(rows) * len(COLS)
    filled = sum(by_col.values())
    cols_out = [dict(c, filled=by_col[c["id"]]) for c in COLS]
    #   뜨는 창이 **실제로 띄울 수 있는 칸**이 몇 개인가. 「값이 찬 칸」과 다른 수다 —
    #   구조 네 열은 값은 있어도 계열이 없다. 화면이 두 수를 섞어 적지 않게 따로 센다.
    series_cells = sum(1 for r in rows for c in r["cells"].values() if c["series"])
    series_points = sum(len(c["series"]) for r in rows for c in r["cells"].values())
    #   박자별 열 수도 **여기서** 센다. 화면이 「월간 여섯」이라 적었다가 틀렸다(실제 다섯) —
    #   한 번 적힌 수는 열이 바뀌어도 안 바뀐다.
    cadences: dict[str, int] = {}
    for c in COLS:
        cadences[c["cadence"]] = cadences.get(c["cadence"], 0) + 1

    #   ⛔ 행 순서를 **다시 세우지 않는다.** 오너가 부른 순서가 `COUNTRIES` 의 순서다
    #     (미국 · 한국 · 일본 · 유로존(독일) · 영국 · 호주). 명목 GDP 내림차순으로 정렬하면
    #     한국이 다섯째로 밀린다 — 이 데스크의 화면에서 그건 틀린 기본값이다.
    #     보는 순서는 표 머리로 바꿀 수 있다(`DataTable`).

    bbg_min = min(days) if days else ""
    bbg_max = max(days) if days else ""
    sources = [
        {"id": "bbg_econ", "file": "bbg_data.timeseries 경제지표·금리",
         "rows": sum(len(v) for v in tbl.values()), "min": bbg_min, "max": bbg_max,
         "cadence": "daily",
         "ageDays": None, "level": "current",
         "note": f"계열 {len(tickers)}개. 수집 시각이 22:20 KST 라 미 계열은 하루 뒤처질 수 있어요."},
        source_meta("bis_cbpol", pol_df, "daily", today,
                    "수집 열쇠는 KR+US+XM+JP+GB+CN+AU 일곱 관할이에요. 화면에 서는 것은 "
                    f"{len(CBPOL)} 이고 중국은 거릅니다 — 수집은 넓게, 화면은 좁게."),
        source_meta("oecd_vintage", oecd_df, "monthly", today,
                    "수집 열쇠는 KOR 전측정(2005~) + USA/GBR/DEU 생산·실업(2015~) 이에요. "
                    "EDITION 이 공표 회차라 엠바고 증명이 자료 안에 있어요. "
                    "일본·호주는 이 흐름에 아예 없어요(11개국)."),
        {"id": "econ_gmd", "file": GMD_LABEL, "rows": len(grows),
         "min": str(gmd.get("year", "")), "max": str(gmd.get("year", "")),
         "cadence": "quarterly", "ageDays": None,
         "level": "current" if grows else "stale",
         "note": f"릴리스 {gmd.get('release', '없음')} · {gmd.get('fetched', '')} 에 받음. "
                 "연간이라 분기 박자로 신선도를 재요."},
    ]

    return {
        **st,
        "store": {"parquet": store_count(), "bbgTickers": len(tickers)},
        "gmd": {"release": gmd.get("release"), "year": gmd.get("year"),
                "asof": gmd_asof, "fetched": gmd.get("fetched")},
        "cols": cols_out,
        "rows": rows,
        "cadences": cadences,
        "fill": {"cells": total, "filled": filled,
                 "pct": round(filled / total * 100.0, 1) if total else None,
                 "byCol": by_col},
        #   뜨는 창이 띄울 수 있는 칸. `cells`(=값이 찬 칸) 와 **다른 수**다.
        "seriesFill": {"cells": series_cells, "points": series_points,
                       "depth": {"steps": SERIES_STEPS, "months": SERIES_MONTHS,
                                 "moves": SERIES_MOVES}},
        "sources": sources,
        "absent": absent,
        "seriesAbsent": series_absent,
        #   거른 나라 — **이름으로 적는다.** 「없다」와 「안 본다」는 다르다.
        "excluded": [{"label": a, "reason": b} for a, b in EXCLUDED],
    }


def main(argv: list[str]) -> int:
    data = build()
    f = data["fill"]
    print(f"[macro_econ] 나라 {len(data['rows'])} × 지표 {len(data['cols'])} "
          f"= {f['cells']}칸 · 채움 {f['filled']} ({f['pct']}%) · 못 채움 {len(data['absent'])}")
    for c in data["cols"]:
        print(f"  {c['id']:<7} {c['header']:<16} {c['cadence']:<3} {c['filled']:>3}/{len(data['rows'])}")
    n = len(data["cols"])
    top = sorted(data["rows"], key=lambda r: -r["filled"])[:4]
    print("  채운 칸이 많은 나라: " + " · ".join(f"{r['label']} {r['filled']}/{n}" for r in top))
    s = data["seriesFill"]
    print(f"  뜨는 창 — 계열이 선 칸 {s['cells']}/{f['filled']} (값이 찬 칸 기준) · "
          f"점 {s['points']}개 · 계열 없는 칸 {len(data['seriesAbsent'])}")
    if "--write" in argv:
        write(NAME, data)
    else:
        print("  (--write 를 안 줘서 파일은 안 썼어요)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
