# 이름표 규칙 — **어느 자리에 한글이고 어느 낱말이 영어로 남나**

[2026-11-30 · RAVEN S3] 이 장은 **화면에 보이는 글자**의 언어를 정한다. 글자의 **치수와
자리**는 `docs/DESIGN_SPEC.md`, **뜻**은 `apps/web/lib/registry.json` 이다. 같은 수를 두
자리에 적지 않는다 — 여기 적는 것은 **언어**뿐이다.

> [OWNER 2026-11-30] 「FICC, GLOBAL and ORDERBOOK use Korean to the same degree as the
> other tabs.」 — 이 결정이 **2026-11-23 의 D7**(「All FICC / GLOBAL sub tab names, panel
> titles, column heads and series names are short English」)을 **대체한다**. 그 글은
> `docs/DECISIONS.md` 로 간다.
>
> [OWNER 2026-11-30] 「No abbreviations like LKTB.」

---

## 1. 지금 무엇이 어떻게 서 있나 — **실측 2026-11-30**

요소 종류마다 한글/영어를 **세었다**(`app/(shell)/<탭>/**` 의 사용자에게 보이는 글자 리터럴).

| 탭 | 패널 제목 한/영 | 열 머리 한/영 | 줄 이름 한/영 | 툴팁 한/영 |
|---|---|---|---|---|
| CURVE | 4 / 17 | 33 / 22 | 0 / 0 | 2 / 0 |
| FLOW | 4 / 6 | 15 / 3 | 3 / 0 | 14 / 0 |
| CALENDAR | 3 / 16 | 48 / 2 | 3 / 0 | 0 / 0 |
| SCAN | 4 / 6 | 14 / 2 | 0 / 0 | 0 / 0 |
| HOME | 0 / 5 | 1 / 6 | 0 / 0 | 0 / 0 |
| **GLOBAL** | 2 / 7 | **9 / 48** | 0 / 0 | 0 / 0 |
| **FICC** | 2 / 3 | **6 / 75** | 0 / 0 | 1 / 0 |
| **ORDERBOOK** | 0 / 2 | **2 / 26** | 0 / 1 | 0 / 0 |

읽는 법: **열 머리**가 가른다. 네 탭(CURVE·FLOW·CALENDAR·SCAN)은 한글이 영어의 두 배
위이고 영어로 남은 것은 거의 **테너와 코드**다(`1D`·`3M`·`IRS`·`z`). GLOBAL·FICC·
ORDERBOOK 셋은 **뒤집혀 있다** — 그것이 D7 이 만든 상태이고, 이 결정이 그것을 되돌린다.

⚠ 「패널 제목 영어」로 센 수에는 Astryx 부품의 `title=` 가 섞인다(툴팁·아이콘 이름표).
  옮기는 자는 **화면에 서는 글자**만 옮긴다 — `aria-label` 과 부품 내부 이름은 번역하지 않는다.

---

## 2. 규칙 — 요소 종류마다 한 줄

| 요소 | 언어 | 왜 |
|---|---|---|
| 상단 탭 이름 | **영어 대문자** (`CURVE`·`FLOW`·`CALENDAR`·`SCAN`·`GLOBAL`·`FICC`·`SCENARIO`·`FIX`·`HOME`·`TODAY`·`ORDERBOOK`) | [OWNER 2026-11-17] 이 직접 정한 글자다. 열하나가 한 줄에 서야 하고 한글은 그 폭에 안 든다 |
| 하위 탭 이름 | **한글** (단, 그 화면의 이름이 시장의 영어 낱말이면 그대로: `RV`·`MR`·`Momentum`) | 하위 탭은 폭이 넉넉하고 읽는 사람이 **고르는** 자리다 |
| 패널 제목 | **한글** | 패널이 무엇을 보는 판인지 말하는 자리다. 시장 낱말이 제목의 전부일 때만 영어(`IRS 커브` 처럼 섞는 것은 한글로 센다) |
| 묶음 머리 (표 안의 띠) | **한글** | 국고 · 통안 · 회사채 · 에너지 · 귀금속 — 네 탭이 이미 그렇다 |
| 열 머리 | **한글**, 단 §3 의 낱말은 그대로 | 「수준 · 1일 변화 · 1년 자리」 |
| 줄 이름 (계열 이름) | 시장이 **그 이름으로 부르면** 그 이름, 아니면 한글 (§3·§4) | `WTI` 는 한국 데스크도 `WTI` 다. `Copper` 는 **구리**다 |
| 범례 | 줄 이름과 **같은 글자** | 범례가 줄 이름과 다르면 같은 계열이 둘로 읽힌다 |
| 툴팁 | **한글 문장** | 설명은 읽는 자리다. 네 탭이 이미 한글이다(FLOW 14줄) |
| 출처 줄 | **한글** + 기준일 숫자 | 「민평 국고 · 2026-11-27 기준」 |
| 단추 | **한글** (기간 단추는 §3: `1D`·`1M`·`YTD`) | |
| 빈 상태 | **한글 문장** | 「받은 자료가 없다」는 사람에게 하는 말이다 |

### 안 바꾸는 것

- `aria-label` · `data-*` · 부품 내부 이름 · 값 관문이 집는 **손잡이 글자**
  (`sr-panel` · `data-panel-id` — `apps/web/measure/manifest.py` 의 **측정 계약**이다).
- `apps/web/lib/ia.ts` (옛 앱 `:3177` 의 내비 정본) · `registry.json` 의 열쇠.
- 레지스트리의 **계열 id** — 글자가 아니라 열쇠다.

---

## 3. 영어로 남는 낱말 — **이 목록이 전부다**

여기 없는 영어 낱말은 **옮긴다**. 목록을 늘리는 것은 **오너 결정**이다.

**테너와 기간** `1D` `5D` `1W` `21D` `40D` `1M` `3M` `6M` `9M` `1Y` `1.5Y` `2Y` `2.5Y` `3Y`
`4Y` `5Y` `6Y` `7Y` `8Y` `9Y` `10Y` `11Y` `12Y` `15Y` `20Y` `25Y` `30Y` `50Y` ·
`MTD` `QTD` `YTD`

**상품과 커브** `IRS` `OIS` `KOFR` `CRS` `NDF` `RP` `CD` `MMF` `CP` `MBS` `ABS` `KTB` `MSB`
`UST` `JGB` `Bund` `Gilt` `BEI` `CDS` `FRA`

**단위와 통계** `%` `bp` `bps` `x` `z` `%B` `σ` `DV01` `PCA` `Chg` `PnL` `Sharpe` `R²`

**기관과 회의** `FOMC` `ECB` `BOJ` `BOE` `BOK` `Fed` `MoF` · `TGA` `Reserves` `ON RRP`
(미국 유동성 셋은 **그 이름이 제도의 이름**이다)

**나라 코드와 통화 코드** `US` `UK` `EZ` `JP` `KR` `CN` `AU` · `KRW` `USD` `EUR` `JPY` `CNH` `GBP`

⚠ **코드는 영어로 남지만 «나라 이름»은 한글이다** — 둘은 다른 글자다(실측 2026-11-30:
  `macro/global` 의 묶음 머리가 `United States`·`Eurozone`·`Japan`·`United Kingdom`·
  `Korea` 였고 §3 은 **코드**만 들고 있어 용어집에 구멍이 있었다). 표의 좁은 칸에는
  **코드**(`US`), 묶음 머리처럼 폭이 있는 자리에는 **한글 이름**이다:

| 영어 | 한글 | 영어 | 한글 |
|---|---|---|---|
| United States | 미국 | United Kingdom | 영국 |
| Eurozone | 유로존 | Korea | 한국 |
| Japan | 일본 | | |

★ [OWNER 2026-11-04] 「유로존은 **한 줄**(ECB 유로지역 AAA)」이고 「(독일)」을 떼었다 —
  그 글자가 돌아오면 `CLAUDE.md` 의 그 줄과 어긋난다.

**환율 짝** `USD/KRW` `EUR/USD` `USD/JPY` `GBP/USD` `USD/CNH` `CNH/KRW` `EUR/KRW`
`JPY/KRW (100)` — 짝은 **시장의 표기**다

**지수와 티커** `DXY` `BBDXY` `BCOM` `BDI` `TTF` `HH` `WTI` `K200` `KOSPI`

**뜻이 영어로 굳은 자리** `Cheap` `Rich` `Carry` `Roll` `Fly` `Momentum`
`Macroeconomics Signal` (SCAN 의 그 판 이름 — [OWNER 2026-11-30]) · `PMI`

⛔ **줄임말을 새로 만들지 않는다** [OWNER 2026-11-30]. `LKTB` 는 **금지**다 — 3년 국채선물은
  「3선」이거나 「국채선물 3년」이다. 같은 규율로 `CTD`·`ASW`·`MTM` 같은 글자를 이름표에
  쓰지 않는다(툴팁 설명 안에서는 괜찮다 — 거기는 뜻을 적는 자리다).

---

## 4. 용어집 — **한 낱말에 한 글자**

같은 뜻을 두 글자로 적으면 두 화면이 다른 물건으로 읽힌다. 옮기는 자는 **이 표만** 쓴다.

### 열 머리와 값

| 영어 | 한글 | ⚠ |
|---|---|---|
| Level | 수준 | |
| Last | 종가 | 장중 판에서는 **현재가** |
| Current | 현재 | |
| Change · Chg | 변화 | 열 이름은 「1일 변화」처럼 **기간을 앞에** |
| `1Y Range` · `Range position` | **1년 자리** | [OWNER] 「Range-position header "1Y 자리"」 · **창은 1년**이다. ★ 2026-12-02 에 **낱말이 하나로 합쳐졌다** [OWNER 2026-12-02 2] 「one name for one meaning」 — 열 머리와 본문·말풍선이 같은 상수(`lib/format.ts::RANGE_POS_WORD`)를 쓴다. 옛 긴 이름 「1년 범위 위치」는 **안 쓴다**(기록은 `docs/RULE_CHANGES.md`) |
| `Range`(그림의 기간 고르개) | 기간 | ★★★ **「Range」는 두 자리에서 다른 것이다.** 백분위 **열**은 「1년 자리」이고, 그림 위의 **기간 고르개**(1M·3M·1Y)는 「기간」이다. ⚠ 2026-12-02 에 백분위 쪽 낱말이 **하나**가 됐다 — 그래도 이 두 줄은 그대로다(한 낱말에 한 글자는 **뜻이 하나일 때**의 규칙이고, 여기 뜻은 여전히 둘이다). 2026-11-30 에 용어집이 그 둘을 한 줄로 적어 두어 S4c 일꾼이 **문맥에서 틀렸다고 보고했다** — 그 판단이 맞다. 한 낱말에 한 글자라는 규칙은 **뜻이 하나일 때**의 규칙이고, 뜻이 둘이면 **줄이 둘**이어야 한다 |
| Percentile | 백분위 | 열 폭은 **`100.0` 이 드는 폭**이다(정의역이 닫혀 있다) |
| Maturity | 만기 | 테너 축일 때는 **테너** |
| Unit | 단위 | |
| Side | 방향 | |
| Bids / Offers | 매수 / 매도 | 호가창에서는 **매수호가 / 매도호가** |
| Group | 묶음 | |
| Country | 나라 | |
| Mode · View | 보기 | |
| All | 전체 | |
| All maturities | 만기 전체 | |
| Up to 3Y · Short-end | 3Y 이하 · 단기 | |
| Rebased | 기준화 | |
| Spread | 스프레드 | **외래어 그대로** — 데스크가 그렇게 부른다 |
| Basis | 베이시스 | 같은 까닭 |

### 판과 묶음 이름

| 영어 | 한글 |
|---|---|
| Policy Path | 정책 경로 |
| Policy Rates | 정책금리 |
| Market Pricing | 시장 반영 |
| Macro Snapshot | 거시 한눈 |
| Yield Curve | 수익률곡선 |
| Central banks | 중앙은행 |
| Last move | 직전 변경 |
| Fed implied | 선물 반영 |
| vs Korea | 한국 대비 |
| FX and Funding | 환율과 자금 |
| Funding | 자금 |
| Quote Thickness | 호가 두께 |
| Heatmap | 히트맵 |
| Table / Chart | 표 / 그림 |
| Energy | 에너지 |
| Precious metals | 귀금속 |
| Industrial metals | 산업금속 |
| Agriculture | 농산물 |
| Commodities | 원자재 |
| Indices and freight | 지수와 운임 |
| Majors | 주요 통화 |
| Rate gap, before hedge | 헤지 전 금리차 |
| OTC, indicative quotes | 장외 · 참고 호가 |
| whole day, newest first | 하루 전체 · 최신 먼저 |
| spread to base rate, not a probability | 기준금리와의 차 · 확률이 아니다 |

### 지표

| 영어 | 한글 |
|---|---|
| CPI y/y | 소비자물가 전년비 |
| Core CPI y/y | 근원물가 전년비 |
| Unemployment | 실업률 |
| Mfg PMI | 제조업 PMI |
| Services PMI | 서비스 PMI |
| US 10Y breakeven | 미 10Y 기대인플레 |
| US 10Y expected path | 미 10Y 기대경로 |
| US 10Y term premium | 미 10Y 기간프리미엄 |
| Cumulative bp | 누적 bp |
| Implied post rate | 반영 종착금리 |
| Probability | 확률 |
| Meeting | 회의 |

### ORDERBOOK — 호가 화면의 낱말 (실측 2026-11-30: 영어 26 · 한글 2)

★★★ **`MP` 는 「민평」이다.** 줄임말을 새로 만들지 않는다는 규율([OWNER 2026-11-30]
  「No abbreviations like LKTB」)이 **이미 있는 줄임말에도** 걸린다 — 데스크가 말로는
  「민평」이라 부르고 화면만 `MP` 다. 그 둘이 갈리면 새로 온 사람이 두 물건으로 읽는다.

| 영어 | 한글 | ⚠ |
|---|---|---|
| Issue | 종목 | |
| Tenor | 테너 | 외래어 그대로 — 데스크가 그렇게 부른다 |
| Mat Y | 만기 (년) | 단위는 열 머리에 |
| Age | 경과 | 호가가 선 뒤 흐른 시간 |
| Time | 시각 | |
| Dealer · Dlr | 딜러 | **두 글자가 같은 것이었다** — 한 글자로 |
| Bids / Offers | 매수호가 / 매도호가 | 다른 탭의 「매수/매도」와 달리 **호가**다 |
| Bid share | 매수호가 비중 | |
| Axe B/S | 매수 · 매도 의향 | `B/S` 를 풀어 적는다 |
| Yield % | 금리 | 단위는 열 머리에 |
| Move bp | 변화 | 같음 |
| Disp bp | 분산 | 호가들이 벌어진 폭 |
| MP % | 민평 | |
| vs MP bp | 민평 대비 | |
| Cons % | 컨센서스 | |
| vs Cons bp | 컨센서스 대비 | |
| Quote Thickness | 호가 두께 | |
| Quotes versus MP by maturity | 만기별 민평 대비 호가 | |
| Curve, quotes versus MP | 커브 · 민평 대비 호가 | |
| log | 로그 | 축 눈금의 자 |

### 어느 탭에나 서는 낱말

| 영어 | 한글 |
|---|---|
| Chart | 그림 |
| Table | 표 |
| Series | 계열 |
| Indicator | 지표 |
| Rates | 금리 |
| Heatmap | 히트맵 |

### FICC 의 남은 낱말

| 영어 | 한글 | ⚠ |
|---|---|---|
| Basis 1Y · Basis 3Y | 베이시스 1Y · 3Y | 테너는 영어로 남는다(§3) |
| CRS 1Y · CRS 3Y | CRS 1Y · 3Y | `CRS` 는 상품 이름이라 그대로 |
| MSB 1Y - UST 1Y | 통안 1Y − 미 국채 1Y | ⚠ **왼쪽은 코드의 글자 그대로**(이음표 `-`)이고 오른쪽은 **빼기표 `−`** 다 — 옮기는 자가 왼쪽을 찾으므로 그 글자가 틀리면 못 찾는다(실측 2026-11-30: 처음 적을 때 왼쪽도 빼기표로 적어 **대사기가 「빠진 것」으로 셌다**) |
| MSB 3M - UST 3M | 통안 3M − 미 국채 3M | |
| KOFR OIS 1Y · 3M | KOFR OIS 1Y · 3M | 셋 다 상품 이름이다 — 그대로 |
| All maturities | 만기 전체 | |

⚠ **빵가루(breadcrumb)의 「FICC › FX」는 번역하지 않는다** — 그 글자는 **상단 탭 이름과
  하위 탭 이름을 이어 붙여** 저절로 서는 것이고(§2 의 그 두 줄), 따로 적힌 글자가 아니다.
  거기를 고치면 같은 이름이 **두 자리**에 살게 된다.

### 원자재 계열 이름 — **시장이 부르는 이름**

한국 데스크가 한글로 부르면 한글, 영어로 부르면 영어다.

**그대로 둔다**: `WTI` · `Brent` · `TTF gas` · `Natural gas (HH)` · `BCOM` · `BDI` ·
`BBDXY` · `DXY` — 한국 데스크도 그 글자로 부른다.

**한글로 적는다** — 옮기는 자가 한 낱말도 안 빠뜨리게 **줄마다** 적는다:

| 영어 | 한글 | 영어 | 한글 |
|---|---|---|---|
| Gold | 금 | Corn | 옥수수 |
| Silver | 은 | Soybeans | 대두 |
| Copper | 구리 | Wheat | 소맥 |
| Aluminium | 알루미늄 | Sugar | 원당 |
| Nickel | 니켈 | Cotton | 면화 |
| Zinc | 아연 | Coffee | 커피 |
| Lead | 납 | Baltic Dry | 발틱 건화물 |
| Tin | 주석 | Tanker freight | 탱커 운임 |

⚠ `Brent` 를 「브렌트」로 적지 **않는다** — 같은 표 안에서 `WTI` 가 영어로 서므로 한쪽만
  음차하면 **두 체계가 한 줄에** 선다.

---

## 5. 옮긴 뒤 **다시 잰다**

한글은 같은 뜻에서 **글자 폭이 다르다**(「Change」 6칸 → 「1일 변화」 5자 + 빈칸). 옮기면
열이 넓어지거나 접힌다 ⇒ 옮기는 커밋마다:

    python tools/check_wrap.py --base http://127.0.0.1:<제 포트>
    RAVEN_SCROLL_BASE=http://127.0.0.1:<제 포트> python tools/check_hscroll.py

둘이 초록이어야 그 커밋이 끝난다. **글자를 줄여 통과시키지 않는다** — 줄일 것은 열의
개수이고, 그 결정은 오너 몫이다([OWNER] 「양이 많으면 탭을 늘린다」).

⚠ 한글이 든 글자는 **최소 11px** 이다(`DESIGN_SPEC` 고정 결정). 9px 자리(`%`·`bp` 꼬리)에
  한글을 넣으면 윈도 100% 배율에서 뭉갠다 ⇒ 그 자리는 **영어 단위로 남는다**(§3).
