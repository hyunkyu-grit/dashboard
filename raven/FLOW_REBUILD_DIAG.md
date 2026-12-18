# Flow 재건축 Phase 0 진단 — 2026-11-12

읽기만 하고 작성한 진단 문서. 코드는 한 줄도 고치지 않았다. 숫자는 전부 `dbro.query()`로
MariaDB를 직접 질의했거나 `public/data/flow_*.json`을 Node로 직접 열어 배열 길이를 센
것이다 — 코드 주석·CLAUDE.md·인계문에 적힌 수는 옮겨 적지 않았다(이 리포에서 그 오류가
반복됐다는 경고를 따랐다). 추측은 전부 "추측"이라고 표시했다.

---

## ① 라우트·부품·로더 지도 (실측 — 파일을 직접 열어 확인)

| 라우트 | 페이지 파일 | 쓰는 부품 | 부르는 로더 함수 | 그 로더가 읽는 덤프 |
|---|---|---|---|---|
| `/flow/intraday` | `app/(shell)/flow/intraday/page.tsx` | `Tiles.tsx`(client) · `Panel` · `EmptyState` | `readFlowIntradayOhlc()` — `@/lib/data`(직접) → 실제 구현은 `lib/flow.ts` | `public/data/flow_intraday.json` (`ohlc` 블록) |
| `/flow/path` | `app/(shell)/flow/path/page.tsx` | `PathBoard.tsx`(client) · `Panel` · `EmptyState` | `readFlowIntradayOhlc()` — `../_data` 경유(동일 함수) | `public/data/flow_intraday.json` (`paths` 블록) |
| `/flow/daily` | `app/(shell)/flow/daily/page.tsx` | `DeltaCell`·`EmptyState`·`Panel`·`PanelGrid`·`MetaRow`/`MetaNote`(`../_parts.tsx`)·`StackPanel`/`unitHead`(`../_StackPanel.tsx`) | `readFlowDaily()` — `../_data` → 실제 구현 `lib/flow.ts` | `public/data/flow_daily.json` (`tenor`·`tenorWindow`) |
| `/flow/period` | `app/(shell)/flow/period/page.tsx` | `EmptyState`·`Panel`·`PanelGrid`·`MetaRow`·`CumTable`/`StackPanel`(`../_StackPanel.tsx`) | `readFlowDaily()` — `../_data`(**daily와 같은 함수·같은 파일**) | `public/data/flow_daily.json` (`byDate`·`byYear`·`cum`) |
| `/flow/pd` | `app/(shell)/flow/pd/page.tsx` | `Charts.tsx`(`PdCum`) · `EmptyState`·`Panel`·`PanelGrid` | `readFlowPd()` — `../_data` → 실제 구현 `lib/flowpd.ts` | `public/data/flow_pd.json` |
| `/flow/series` | `app/(shell)/flow/series/page.tsx` | `Picker.tsx`(client) · `EmptyState`·`Panel`·`PanelGrid`·`MetaRow` | `readFlowDaily()` — `../_data`(**daily·period과 같은 함수**) | `public/data/flow_daily.json` (`series` 블록 — **2026-11-10 이후 덤프에만 있음**) |
| `/flow/holdings` | `app/(shell)/flow/holdings/page.tsx` | `LendingPanels.tsx` · `DivergingStack`·`HeadlineStrip`·`Panel`·`PanelGrid`·`FlowTable`(`../_grid.tsx`)·`MetaRow` | `readFlowHoldings()` **+** `readFlowLending()` — 둘 다 `../_data` → 실제 구현 `lib/flow.ts` | `public/data/flow_holdings.json` **+** `public/data/flow_lending.json`(동시에 둘 다 읽는다) |
| `/flow/lendrecon` | `app/(shell)/flow/lendrecon/page.tsx` | `FlowTable`(`../_grid.tsx`)·`EmptyState`·`Panel`·`PanelGrid`·`MetaRow` | `readFlowLending()` — `../_data`(**holdings와 같은 함수**) | `public/data/flow_lending.json`(`cross`·`recon` 블록 — holdings가 읽는 `top`·`byDate`와 다른 블록) |

공통 입구: 화면 8개가 전부 `app/(shell)/flow/_data.ts`를 거친다(이름 그대로 재수출만 하는
창구 — `guards/calc-import.test.ts`가 화면이 `lib/flow`·`lib/flowpd`를 직접 import하는 것을
막는다). 실제 집계·셈은 `lib/flow.ts`(465줄)·`lib/flowpd.ts`(81줄, 타입+리더만이고 셈은
없음)에 있고, 화면은 읽어서 서식만 입힌다.

덤프 생성기(파이썬) 대응:

| 덤프 JSON | 생성기 | 실측 원천 테이블 |
|---|---|---|
| `flow_daily.json` | `scripts/dump_flow_daily.py` | `` `DB_FI(by ky)`.`국고통안_주체별순매수(daily)` `` |
| `flow_holdings.json` | `scripts/dump_flow_holdings.py` | `` `infomax`.`국고통_{9주체}_잔고수량` `` 9표 |
| `flow_lending.json` | `scripts/dump_flow_lending.py` | `` `infomax`.`국고통_{당일,전일}대차잔량·당일대차거래·당일대차상환` `` 4표 + 대사용 `` `DB_FI(by ky)`.`ktb_lending_balance` `` |
| `flow_intraday.json` | `scripts/dump_flow_intraday.py` | `` `infomax_API`.`investor_intra` `` (+ 대사용 `check_fut_investor_30s`, 가격 `intraday_ktb_m_price`/`intraday_lktb_m_price`) |
| `flow_pd.json` | `scripts/dump_flow_pd.py` | `` `infomax_API`.`ktb_investor` `` (유통) + `` `infomax_API`.`ktb_auction_result` `` (발행) |

---

## ② 자료 가용성 표 (실측 — `dbro.query()`로 MariaDB 직접 질의 · 2026-11-12)

범례: **있음**=일별 시계열로 바로 쓸 수 있는 표가 있다 · **파생가능**=더 세분화된 원표에서
집계해야 한다 · **없음**=찾아본 자리에 그 모양의 자료가 없다.

| # | 항목 | 판정 | 원천 테이블 | 이력 시작일 | 주기 / 길이(실측) |
|---|---|---|---|---|---|
| 1 | 국채선물 3Y·10Y **일별** 투자자별 순매수 | **있음 — 그러나 지금 화면이 안 쓴다** | `` `infomax_API`.`check_fut_investor_daily` `` (`trade_date`·`product`·`investor_nm`·`net_qty` 등) | **2020-01-02**(KTB3·KTB10) | 일별, **1,683거래일**(2020-01-02~2026-11-11). `investor_nm` 16종에 금융투자·보험·투신·은행·외국인·기타금융·기타법인·개인·연금·사모펀드 등 있음 — 과제가 요구한 분류(외국인·금융투자·은행·투신·보험기금·기타)를 다 덮는다. **아무 덤프 스크립트도 이 표를 안 읽는다**(`scripts/*.py` 전수 grep 0건) |
| 1-보조 | (참고) 지금 화면이 실제로 쓰는 "일별" 유사 자료 | 있음(다른 원천, 짧다) | `` `infomax_API`.`investor_intra` `` 30초 슬롯의 **마지막 슬롯 차**로 하루 순매수를 역산 | 2025-02-17 | **423거래일**(2025-02-17~2026-11-11, `flow_intraday.json`의 `source.dates` 실측). `ktb_futures_investor_daily`(별표)도 존재 — 2025-01-02~2026-11-11, **450거래일**, 역시 미사용 |
| 2 | 국채선물 만기·롤 달력 | **있음 — 미사용** | `` `infomax`.`선물_발행정보` `` (월물·3선_코드·10선_코드·거래개시일·최종거래일) | **2016-08-04**(거래개시일 최초) | 분기 1행, **총 41행**(2016년12월물~2026년12월물, 최근행 거래개시일 2026-06-17·최종거래일 2026-12-15). `DB_FI(by ky)` 쪽 미러는 없음(질의 결과 테이블 없음). ⚠ `` `infomax_API`.`check_fut_code` ``는 **스냅샷 12행뿐**(현재+차근월만, `listing_date` 20260617~20260916) — 이건 과거 롤 이력이 아니다 |
| 3 | 국고·통안 현물 일별 투자자별 순매수 | **있음 — 지금 쓰는 원천** | `` `DB_FI(by ky)`.`국고통안_주체별순매수(daily)` `` | 2001-01-02 | 일별, **6,397거래일**(실측 `flow_daily.json`의 `source.dates`). `증권사` 열은 2006-12-15 이후 0행(코드 주석과 일치, 재확인 안 함 — 이 사실은 이미 덤프 docstring이 실측했다고 적은 항목) |
| 4 | **크레딧 일별 투자자별 순매수 — 섹터별** | **있음 — 그러나 이력이 23일뿐** | `` `infomax_API`.`bis_otc_investor_daily` `` (`bonddate`·`side`·**`kind`**·`investor`·`vol_mil`) | **2026-10-12** | 일별, **23거래일**(2026-10-12~2026-11-11, `SELECT COUNT(DISTINCT bonddate)` 실측). `kind` 9종 **직접 섹터축**: 국채·통안증권·특수채·은행채·회사채·기타금융채·지방채·ABS·합계. ⚠ **2026-11-12 정정**: `특수채` 를 「공사채+산금채+기타 합산」이라 적었던 것은 오독이다 — ISIN 단위판 `bis_otc_bond_daily` 에서 `kind='특수채'` 698종목·발행체 68곳을 전수로 깐 결과 **전부 공사·공단·지방공기업·MBS** 이고 산금/중금/수출입은 **0건**, 그것들은 `kind='은행채'` 안에 있다(1,854행 중 471행). ⇒ 특수채 ≈ 공사채, 은행채 = 시은+특은 혼합. `investor` 12종(외국인·은행·보험·운용(공모)·운용(사모)·종금/상호·개인·선물·기금공제·정부·기타법인·전체·증권사간). `side` 4종(총거래·매수·매도·순매수). 단위 백만원 |
| 4-보조 | (참고) 섹터 축이 있는 다른 후보 — 전부 더 짧거나 종목단위 | 파생가능 | `` `infomax_API`.`otc_investor_daily`/`otc_investor_trade` `` (isin 단위, `bondkindcd` 열로 섹터 집계해야 함) | 2026-09-14 | **39거래일**(2026-09-14~2026-11-11). `` `infomax_API`.`벤더 단말_투자자별거래` `` (틱 단위, `bondkindcd`+`tjsubcd`)는 **41개 날짜가 띄엄띄엄**(2025-12-16 한 점 + 2026-09-14~2026-11-12 연속) — 집계해도 2026-09-14 이전은 사실상 없다 |
| 4-결론 | — | — | — | — | **"크레딧 섹터별 순매수"는 세 원천 모두 2026-09~10월에 비로소 생겼다.** 가장 긴 것(`bis_otc_investor_daily`)도 23거래일 — 3년(750거래일) 문턱에 턱없이 못 미친다. 어디를 봤나: `apps/web/scripts/*.py`(투자자/순매수/flow 전수 grep) → 못 찾음 · `tools/census_bbg.py --find`(순매수·크레딧·회사채·투자)로 `bbg_data.timeseries` 247계열 전수 훑음 → 전부 미국 회사채 OAS/YTM/가격, 한국 크레딧 수급과 무관 · `02_apps/sauron-v2/backend/app/{flow,flowlab}.py` grep → 국채선물·국고현물 전용, 크레딧 섹터 없음 · MariaDB `information_schema.tables`를 테이블명 `투자`·`순매수`·`flow`·`investor`로 질의 ⚠ **2026-11-12 정정: 이건 「전수」가 아니었다** — 표 «이름»으로만 찾아서 열 이름에만 주체축이 있는 표를 놓쳤다(`Mirae_DB_통합.종목별 주체별 순매수` = `ktb_investor` 거울, 그리고 **크레딧 거래 테이프 899일·327일**). 전수 결과는 `SQL_CENSUS_2026-11-12.md` → 위 표의 테이블들이 전부(국채선물·국고현물·KOSPI200선물 뿐, 크레딧 전용은 `bis_otc_investor_daily` 하나) |
| 5 | 크레딧 **섹터별 발행량**(일별/월별) | **있음** | `` `infomax_API`.`credit_supply_daily` `` (`bas_dt`·`series`·`iss`·`mat`·`net`·`bal`) | **2022-01-01** | 일별, **2,191일**(2022-01-01~2027-12-31 — ⚠ **미래 날짜까지 꽉 채워져 있다**, `src='excel'` 열로 보아 실측이 아니라 발행계획/엑셀 수기입력일 가능성. 오늘(2026-11-12) 이후 구간이 "예정"인지 "입력 오류"인지는 **확인 못함 — 추측**). `series` 12종: CD·CP·MBS·공사·국고·시은·예담·카드·캐피탈·통안·특은·한전. ⚠ "크레딧 여덟"(공사채·산금채·은행채·카드채·캐피탈채·회사채 AAA 등급별)과 **섹터 분류가 다르다** — 등급 구분이 없고 회사채 자체가 없다(산금채도 없다) |
| 6 | 크레딧 **3년 섹터 스프레드** | **있음 — 지금 쓰는 원천 충분, 더 긴 원천도 있음(미사용)** | 지금 쓰는 것: `` `<dbname>`.`credit_matrix` ``(`dump_credit_curve.py`가 읽음) | 2020-01-02 | **1,675거래일**(코드 주석 수치, 재질의로 재확인함: 아래) — 3년(750일) 조건 충분. **더 긴 대안**: `` `DB_FI(by ky)`.`크레딧스프레드(daily)` ``(기준일·종류·3M~50Y 테너열) — **2001-01-02**부터 `공사채`·`시은채`·`특은채`·`캐피탈채`·`회사채` **6,399일**, `카드채`는 2010-08-02부터 **4,017일**. **지금 어느 덤프도 이 표를 안 읽는다**(Argus `scripts/*.py` grep 0건) — `credit_matrix`보다 19년 더 길다 |
| 7 | 투자자별 **보유잔고** | **있음 — 지금 쓰는 원천** | `` `infomax`.`국고통_{9주체}_잔고수량` `` | 2005-09-20(대부분) | 일별. 실측(표마다 다름, `flow_holdings.json`의 `meta` 그대로 재질의 확인): 보험기금·외국인·은행·투신·기타법인 2005-09-20~ · 개인 2006-03-28~ · 종금 2005-10-27~ · 정부 2008-04-23~ · 사모펀드 2008-08-18~. 전부 3년 훨씬 초과. ⚠ 이름은 "잔고수량"이지만 **보유 잔고가 아니라 상장 이후 누적 순매수**다(은행 표 51.0%가 음수) — 이미 코드가 알고 있는 사실(재확인 안 함) |
| 7-대차 | 대차잔고·대차 흐름 | **있음 — 지금 쓰는 원천** | `` `infomax`.`국고통_{당일,전일}대차잔량·당일대차거래·당일대차상환` `` 4표 + 대사용 `` `DB_FI(by ky)`.`ktb_lending_balance` `` | 2005-09-23(infomax) / 2008-11-03(DB_FI) | 일별, infomax 쪽 **5,236일**(실측 `flow_lending.json`의 `source.dates`), DB_FI 쪽 **4,461일**. 전부 3년 초과 |
| 8 | **PD 보정된** 금융투자·은행 계열 | **있음 — 로직 위치 확인함** | 유통 `` `infomax_API`.`ktb_investor` `` + 발행 `` `infomax_API`.`ktb_auction_result` `` | ktb_investor **2015-01-02**(실측 1,818거래일, 2026-11-11까지) · ktb_auction_result **2020-01-06**(실측 1,021거래일) | 둘 다 3년 초과. **PD 보정 로직 file:line**: 정본(v2) `02_apps/sauron-v2/backend/app/flow.py:751`의 `apply_pd()` 함수, 상수·구분 정의는 `02_apps/sauron-v2/backend/app/ktb_issuance.py:84`(`PD_KINDS`)·`:185`(`supply_by_day()`). **Argus 쪽은 그 함수를 import하지 않고 산술만 옮겨 적은 두 번째 판본**이다 — `apps/web/scripts/dump_flow_pd.py:54`(`PD_KINDS` 상수 재선언)·`:82`(`build()` 함수 안에 배분·보정·누적 전부). import 여부를 grep으로 확인(`sys.path`에 `03_data/collect`만 넣고 v2 모듈은 안 부른다) — 코드 주석의 "그 산술을 옮겨 왔다"는 "같은 값을 내는 별도 구현"이라는 뜻이고, 두 파일이 갈라지면 **아무 테스트도 못 잡는다**(교차 검증 코드 없음, 확인함) |

### credit_matrix 실측 재확인(②-6 보강)

```
<dbname>.credit_matrix / DB_FI(by ky).credit_matrix — 20,100행, bas_dt 2020-01-02~2026-10-30,
날짜 1,675개(= dump_credit_curve.py 머리말 수치와 일치, 코드 docstring 재인용이 아니라
"세는 법이 같은 결과를 낸다"는 확인). bond_type 12종 KTB·MSB·SPB·KDB·BD·CARD·OFB·CB1~CB5.
```

이 수는 docstring을 베낀 것이 아니라 docstring이 적은 질의와 같은 질의를 다시 던져 같은
결과가 나오는지 재확인한 것이다(`DESCRIBE` + `COUNT(*)`를 재실행함).

---

## ③ 이력 3년(750영업일) 미만 계열 — 전부 나열 (실측)

"3년 미만"은 **원천 표 자체의 전체 이력**을 기준으로 셌다(화면이 보여주는 창이 짧은 것과는
다른 문제 — 예: `/flow/daily`의 60일 표는 원천이 6,397일을 갖고 있고 **창만** 60일이라 여기
안 넣었다). 아래는 원천 자체가 짧아서 3년 백분위를 **원리상** 못 만드는 것들이다.

| 원천 테이블 | 거래일 수 | 구간 | 지금 Flow 화면이 쓰나 |
|---|---|---|---|
| `infomax_API.bis_otc_investor_daily`(크레딧 섹터별 순매수) | **23일** | 2026-10-12 ~ 2026-11-11 | 안 씀(②-4 후보) |
| `infomax_API.otc_investor_daily` / `otc_investor_trade`(종목단위 OTC 투자자 순매수) | **39일** | 2026-09-14 ~ 2026-11-11 | 안 씀(②-4 후보) |
| `infomax_API.벤더 단말_투자자별거래`(틱단위 OTC, bondkindcd+tjsubcd) | **41일**(그중 2026-09-14 이전은 2025-12-16 단 하루) | 2025-12-16, 2026-09-14~2026-11-12 | 안 씀(②-4 후보) |
| `infomax_API.investor_intra`(국채선물 30초 슬롯 누적) | **423일** | 2025-02-17 ~ 2026-11-11 | **씀** — `flow/intraday`·`flow/path`의 유일한 원천 |
| `infomax_API.ktb_futures_investor_daily`(국채선물 일별, 11분류) | **450일** | 2025-01-02 ~ 2026-11-11 | 안 씀 |
| `infomax_API.check_fut_investor_30s`(국채선물 30초, 대사용) | **163일**(2026-11-12 재측정 — 코드 docstring의 "90거래일·~11-02"는 11일 전 수치였고 이미 낡음) | 2026-03-16 ~ 2026-11-11 | 대사(`recon`)로만 씀 |
| `infomax_API.ktb_investor_kts_today`(ISIN별 "오늘" 스냅샷) | **1일** | 2026-10-21 | 안 씀(시계열 아님) |
| `infomax_API.investor_hist`(참고: KOSPI200 **지수선물** 투자자, FICC 무관 — 테이블명 전수검색 중 같이 걸림) | **22일** | 2024-05-28 ~ 2024-06-28 | 무관 |

**/flow/series(주체 추이)의 `series` 블록은 별도로 적어야 한다**: 원천
`` `DB_FI(by ky)`.`국고통안_주체별순매수(daily)` `` 자체는 6,397일(3년 훨씬 초과)이지만,
`dump_flow_daily.py`가 **의도적으로 250일 창만** 잘라 JSON에 싣는다(결정 #3, 선물 일봉과
맞춘 설계). 지금 JSON만 보면 250일이라 3년 백분위를 못 만들지만, 이건 **원천의 한계가
아니라 덤프의 창 설계**다 — 창을 넓히면 바로 풀린다. 위 표(원천 자체가 짧은 것들)와
**성격이 다르다**는 것을 분명히 적는다.

---

## ②의 결론 — 요약 (10줄)

1. 국채선물 3Y·10Y 일별 투자자별 순매수: **있다**. `check_fut_investor_daily`가 2020-01-02부터 1,683일 — 지금 화면은 이걸 안 쓰고 423~450일짜리 다른 원천으로 역산해 쓴다.
2. 국채선물 만기·롤 달력: **있다**. `infomax.선물_발행정보` 41행, 2016-08-04~2026-12-15 — 어느 덤프도 안 읽는다.
3. 국고·통안 현물 투자자별 순매수: **있다, 지금 쓰는 그대로**. 6,397일(2001-01-02~).
4. 크레딧 섹터별 투자자 순매수: **있다, 그러나 23일뿐**(`bis_otc_investor_daily`, 2026-10-12~). 섹터축(국채·통안·특수채·은행채·회사채·기타금융채·지방채·ABS)이 직접 있다. **특수채 = 공사채**이고 **특은채는 은행채 안에 섞여 있다**(②-4 정정절 실측). 더 긴 대안 셋도 전부 2025-12~2026-09 이후 시작.
5. 크레딧 섹터별 발행량: **있다**. `credit_supply_daily`, 2022-01-01~(미래분 포함, 확인 못함). 섹터 분류가 "크레딧 여덟"과 다르다(등급 없음, 회사채·산금채 없음).
6. 크레딧 3년 섹터 스프레드: **있다, 지금 쓰는 원천으로 충분**(`credit_matrix` 1,675일). 19년 더 긴 미사용 대안(`크레딧스프레드(daily)`, 2001-01-02~)도 있다.
7. 보유잔고·대차: **있다, 지금 쓰는 그대로**. 전부 2005~2008년부터, 3년 초과.
8. PD 보정: **있다, 로직 위치 확인함**. 정본 `flow.py:751`(`apply_pd`), Argus는 import 없이 산술만 옮긴 별도 구현(`dump_flow_pd.py:54,82`) — 교차검증 코드 없음.
9. 3년 미만 계열 8개를 ③에 나열했다 — 전부 국채선물 장중/일별 보조 원천 또는 크레딧 섹터 순매수 계열이고, 장중 OHLC(`flow/intraday`·`flow/path`)가 쓰는 유일한 원천(423일)도 그 안에 든다.
10. 가장 큰 미지수였던 "크레딧 섹터별 순매수"는 **없는 게 아니라 2026년 10월에야 생겼다** — 값은 있지만 백분위·3년 비교를 쓸 수 있는 깊이가 아니다.

---

## 최종 보고 — 2026-11-12 (명세 받은 뒤)

명세를 받고 대조하니 그 전에 지은 `/flow/rank` 가 **셋이 어긋났다**(9번째 탭 · 글자 신호
카드 · 흐름 백분위). 치우고 다시 지었다.

| 커밋 | 무엇 |
|---|---|
| `fd0a39f` | `/flow` Screen 1 — Panel A(60일 지문·누적·5D·연속·**포지션** 1Y/3Y) + 누적 포지션 그림 + 일별 막대, **음영 창**(`charts/zones.ts`, LWC 프리미티브) |
| `a5a9b2f` | 8탭 → 2탭. 옛 주소 여섯 → `/flow/recap` 되보냄 · `lendrecon` → **`/admin/data-status`**(admin 탭 신설) · PD 가정 글자는 툴팁 · 가드 셋 옮김 |
| `50a7fd7` `d6926ad` | 크레딧 섹터별 투자자 순매수 덤프(23일) |
| `7bc7d41` `56281ba` | 선물 일별 투자자별 1,683일 + 롤 달력 |

자료 가용표의 최종: 선물 **1,683일**(2020~) · 현물 **250일 창**(원천 6,397일 — 덤프 창 설계) ·
크레딧 투자자별 **23일**(원천이 2026-10 에 켜짐 · 우리 코드에 쓰는 쪽 없음 → 백필은 오너 몫) ·
PD 보정 250일 · 보유·대차 그대로.

`-` 로 남는 칸과 까닭: 현물·크레딧 줄의 **3Y**(창 미달) · 크레딧 줄의 **1Y**(23일) · 5D % 가드.

안 한 것(명세 대비): Panel B 의 ±1σ 밴드·롤 해치 · Panel C 를 「스프레드 vs 매수자」로(크레딧
스프레드 **일별 이력** 덤프 필요 — `credit_curve` 는 단면만) · 크레딧 `직접 선택` 팝오버 ·
기간 토글을 머리 하나로 · **보유·대차 재단장**(KPI 4칸·대차 음영) · 렌더 시험 일부(지문 폭
1200 fallback · 음영 라벨 떼기).

시험 **1,186** 통과 · 스크린샷 `~/diag/after/flow-v2.png`.
