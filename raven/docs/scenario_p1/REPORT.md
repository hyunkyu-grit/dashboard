# Scenario 섹션 재건 1단계 — 보고

2026-11-12. `SCENARIO_SPEC.md`(리포 루트)가 이 작업의 바탕이고, 아래 인용은 전부
`[SPEC §x]` 로 가리킨다.

---

## ⚠ 먼저 — 이 보고서가 깔고 있던 전제가 **틀렸다**

세션 끝에 [OWNER] 가 말했다: **「v2는 곧 폐기할 거니까 어차피 Argus에 다 인계되는
건데」 · 「결론적으로는 v2의 내용을 그대로 받아오고 싶은 것」.**

이 1단계는 `[SPEC]` 을 따라 **「Argus = :8200 의 얇은 클라이언트, v2 = 정본」** 을
전제로 지었다. 목표가 **이사**라면 그 전제가 뒤집힌다. 무엇이 살아남고 무엇이
바뀌는지를 먼저 적는다 — 이 문단을 안 읽고 아래를 읽으면 방향을 거꾸로 잡는다.

| 이 작업의 산출물 | 이사 뒤 |
|---|---|
| **Phase B — Argus 화면 둘** | **그대로 쓴다.** 화면은 `/api/v2/*` BFF **하나**만 보고 있다 — 엔진이 Argus 안으로 들어오면 그 프록시가 가리키는 곳만 바뀌고 화면 코드는 한 줄도 안 바뀐다 |
| **Phase A — v2 백엔드 300줄** | **엔진과 같이 이사 간다.** 따로 버리는 것이 아니라 이삿짐의 일부다 |
| **md5 패리티 게이트 · characterization 픽스처** | **더 중요해진다.** 엔진을 옮기고 나서 「같은 수가 나오나」를 증명하는 자가 정확히 이것이다 |
| **「정본은 v2」 라고 적은 주석 여섯** | **뒤집어야 한다** — 아래 §9 에 목록 |

---

## Phase 0 — 진단

### 0.1 두 리포의 git 상태 (작업 시작 시점)

| 리포 | HEAD | 브랜치 | 더티 |
|---|---|---|---|
| Argus | `ddfb5d7` | `ui/interface-foundation` | 45 |
| sauron-v2 | `dca65a94` | `master` | 3 (`BACKEND.md` · `backend/app/issuance.py` · `backend/refresh.ps1` — **남의 것**) |

⚠ v2 의 실제 경로는 프롬프트의 `Projects_AS\sauron-v2` 가 **아니다**. 그 폴더는 비어
있고(2026-09-01 이사의 껍데기), 정본은
`C:\Users\<user>\Desktop\Assistant\Project\02_apps\sauron-v2` 다(remote `origin` 이
`rateslab.git` 인 것으로 확인).

⚠ **Argus HEAD 가 세션 중 네 번 움직였다** — `1cdddaf → ddfb5d7 → a5a9b2f → 4bdb109`.
다른 세션이 같은 작업 트리에서 계속 커밋하고 있었다. 그 결과가 §8 의 두 사고다.

### 0.2 인용 줄번호 재검증 — **80개 중 79개 그대로**

`[SPEC Q1·Q2·Q3·Q8·Q9]` 가 가리킨 모든 `file:line` 을 기계로 다시 짚었다
(검사기: 각 줄의 기대 문자열을 그 줄에서 찾고, 없으면 파일 전체를 훑어 어디로
옮겼는지 적는다).

| Q | 검사 | MATCH | MOVED | NOT FOUND |
|---|---|---|---|---|
| Q1 줄별 분해 | 18 | 17 | 1 | 0 |
| Q2 테너별 DV01 | 10 | 10 | 0 | 0 |
| Q3 다리별 | 3 | 3 | 0 | 0 |
| Q8 중복 | 33 | 33 | 0 | 0 |
| Q9 삭제 의존 | 13 | 13 | 0 | 0 |
| B4 대상 | 2 | 2 | 0 | 0 |
| **합** | **80** | **79** | **1** | **0** |

유일한 MOVED 는 `[A] risk/backtest/Book.tsx:50 → 51`(범위 인용의 한 줄 오차)이고
**사라진 기제는 없다** — `[SPEC]` 이 경고한 `lib/ia.ts` 의 세 `subs` 항목도 355·362·369
에 그대로 있었다.

### 0.3 Book A 기준선

**Book A** = 3Y IRS 리시브 100억(진입 2025-11-11·청산 없음) + **3Y-10Y 스프레드**
스티프너 100억(같은 진입일) — 둘째 줄이 `_build_legs` 로 **다리 둘**(10Y 페이 100억 ·
3Y 리시브 300.92억, 진입일 DV01 중립)로 갈려 A3 를 실제로 잰다.

**기준일 = 2026-11-11.** `[SPEC]` 은 2026-08-19 로 적었는데 그건 그날 MySQL 이
끊겨 엑셀 폴백을 쓰던 상태였고, **이 세션 중에 SQL 이 살아났다**:

| | `[SPEC]` 작성 시 | 이 작업 시 |
|---|---|---|
| `market-data/range.max_date` | 2026-08-19 | **2026-11-11** |
| `/api/instruments` | 106 | **281** (cashbond 94 · assetswap 77 · futures 2 · futuresswap 2) |

⇒ **`[SPEC]` 의 「스왑 경로만 잴 수 있다」 단서는 이 작업에는 해당하지 않는다.**
채권·선물 경로도 실제로 돌려 봤다(§6).

기준선 다섯(원본 응답, `docs/scenario_p1/baseline/`):

| 응답 | 초 | md5 |
|---|---|---|
| backtest | 4.33 | `edf574c467af9e23d45dc07e30f3defb` |
| sim_base (+30bp) | 1.65 | `13a422166bbd3da72247fdd61a0243d4` |
| sim_bull (−50bp) | 1.69 | `804d319f3afeb2f6b218bc1b89952e85` |
| sim_bear (+100bp) | 1.48 | `318ce931dfe750c25fada5e080c66832` |
| sim_crisis (+250bp) | 1.35 | `1af6594a03fb1a3fc7fe39ce4fc0be2d` |

### 0.4 단계 4 — 테너별 DV01 이 루프 **안에** 있나

| | 테너별 DV01 | 테너별 Δ금리 | 판정 |
|---|---|---|---|
| **시뮬레이션** | ✅ `p.krdMap` 15버킷 — `enrich_irs_pvbp` 가 루프 **전에** 채운다 (`enrichment.py:98`) | ✅ 충격 커브를 `interpolate_curve_shift` 로 아무 테너에서나 읽는다 | **A2 가능** |
| **백테스트** | ◐ 있지만 **대사 패스에만** 있고(`_book_recon` 의 범프), 거기서도 **북 단위로 합산**된다 (`backtest.py:952`) | ✅ 실측 par 변화 `dbp` (`backtest.py:961`) | **A2 가능하되 자리가 다르다** |

⇒ A2 를 **한다.** 다만 백테스트는 본 패스(`_run_one`)에 테너별 KRD 가 없으므로
대사 패스에서 세고 라우트가 둘을 잇는다(§1 A2). 본 패스에서 재려면 범프 재평가를
15배 더 돌아야 하고, 이 리포가 대사를 따로 뗀 까닭이 바로 그 비용이다
(`backtest.py:1117-1121`).

---

## Phase A — v2 백엔드 (추가 전용)

**커밋 `2ff692bd`** (sauron-v2 `master`).

### A1 — 시뮬·백테스트 줄별 분해 `lines[]` ✅

`[SPEC Q1]` 이 가리킨 자리 그대로: 엔진이 스왑마다 궤적(`mtm_arr`·`carry_arr`·
세타)을 만들고 **그 자리에서 합산해 버리던 것**을 집었다. 채권·선물은 네 산술
(`calculate_daily_mtm`·`_carry`·`_funding_cost`·`bond_roll.step_roll`)에 `out=`
이음새를 달아 **같은 루프에서** 포지션별 몫을 받는다.

> **새 평가 호출 0.** 합계의 부동소수 연산 순서도 안 바뀐다 — 같은 곱을 지역 변수에
> 받아 더할 뿐이다. 그 사실이 V2(§V2)의 md5 일치로 증명된다.

⚠ **평가는 누적이다** — `calculate_daily_mtm` 은 날마다 누적 충격으로 다시 재므로
`out` 을 누적기처럼 쓰면 날수만큼 부풀어 오른다. 날마다 새 dict 를 받아 **덮어쓴다**
(`chart.py` 의 그 주석).

### A2 — 평행/기울기 ✅ (0.4 의 판정대로 **했다**)

```
rate_parallel = Σ_t KRD_t × (−mean_t Δbp_t)
rate_slope    = rate − rate_parallel          ← 잔차 정의
```

`mean_t` 은 **엔진의 15 KRD 격자** 위의 평균이다(한 커브에 하나의 「평행 bp」가 서야
줄마다 다른 평균을 쓰지 않는다). Σ 는 그 포지션이 실제로 들고 있는 모든 버킷.

**기울기가 잔차라는 것이 핵심이다** — 곡률·경과·선형화 오차가 전부 그 칸에 들어가고,
그래서 `rate_parallel + rate_slope == rate` 가 구성상 성립한다. 어느 쪽도 지어낸
수가 아니다.

- **시뮬레이션**: `chart.py::_parallel_slope` — 줄·다리 둘 다 잰다.
- **백테스트**: 대사 패스가 **줄별로도** 범프를 담고(`pos_krd`), 라우트
  (`main.py::_p1_attach_rate_split`)가 `rate` 와 이어 붙인다.
  - **못 재는 자리는 `null` 이다**(0 이 아니다): ① 대사 창이 그 줄의 생애를 다
    못 덮을 때(`lineParallelCovered`) ② `with_krd=False` 일 때 ③ **다리 단위**
    (범프가 포지션 단위라 다리로 더 쪼개려면 새 평가가 든다 — 지어내지 않는다)
    ④ 채권·선물 줄(테너별 KRD 가 민평 격자의 다른 함수에 산다).

### A3 — 다리별 `legs[]` ✅

`_value_on`/`_settled_to` 는 **이미 다리마다** 값매기고 합산한다 — `out=` 으로 그
버려지던 per-leg 값을 집었다. **새 평가 호출 0.** 채권·선물은 엔진이 이미 내는
`legParts` 를 그대로 쓴다(A3 의 「다시 쪼개지 말 것」).

### A4 — 낙폭 ✅

`drawdown[]`(항상 ≤ 0) · `max_drawdown` · `max_drawdown_from`/`_to` ·
`drawdown_periods[]`(`peak_date`·`trough_date`·`recovery_date`·`depth`·`length_days`) ·
`min_depth_krw`(상수 `DRAWDOWN_MIN_DEPTH_KRW = −1e8`).

**`maxLoss` 는 손대지 않았다** — 누적 손익 **수준**의 최솟값이고 낙폭과 다른 통계다
(한 번도 이익인 적 없는 북에서만 둘이 같아 보인다). 화면이 라벨을 다르게 붙인다.

⚠ **실측 결함 하나** — 처음엔 발행된 `points[].pnl` 로 낙폭을 셌는데, 그건 **원 단위로
라운딩된** 값이라 A5 의 항등식이 **0.07~0.39원** 어긋났다. ⇒ 낙폭은 **비라운딩
합계**로 센다(`build_drawdown(exact=)`), 라운딩은 화면이 한다.

### A5 — 줄별 낙폭 기여 ✅ (조건 충족 — **새 평가 0**)

`run_backtest` 는 이미 줄마다 날짜별 누적 손익(`series[n]`)을 들고 있다. 기여는 그
계열을 **고점일과 저점일 두 곳에서 읽은 차**다.

- 스왑 경로·혼합 경로: **잰다.**
- 단일 종류 위임 경로(채권만·선물만): 그 엔진이 줄별 계열을 안 돌려줘서 **`null`**
  이다 — 0 을 적으면 「기여가 0 이었다」로 읽힌다.

### P1-B — 성분 경로 `componentDaily` ✅ (계획에 없던 추가 · 까닭이 있다)

B2 는 누적 손익 그림에 **선 셋**(합계·금리 이동·캐리+롤다운)을 요구하는데, 엔진의
손익 선은 합계 하나뿐이고 성분은 대사표의 **그날 증분**으로만 있었다.

첫 판은 그 증분을 **화면에서 누적**했다. Argus 의 가드
(`guards/calc-import.test.ts`)가 **정확히 그 자리를 빨갛게** 만들었다 —
[OWNER 2026-11-05] 「화면도 원시형도 셈 모듈을 직접 import 하지 않는다」.

> **가드가 옳았다.** 덧셈을 지우는 대신 **증분이 사는 자리로 옮겼다**
> (`_book_recon` 의 `componentDaily`). 시뮬의 `decompositionDaily` 와 같은 갈래이고
> 같은 까닭이다.

### A6 — 시험 ✅

새 파일 `backend/tests/test_p1_scenario_split.py` — **19개**. 값이 아니라 **항등식**을
잰다(값은 골든이 이미 못박고 있다). 가장자리 셋 포함: 거래 없음(거절) · 하루짜리 북
(네 칸 0) · 영업일 0일(빈 목록).

⚠ 가장자리에서 **엔진의 기존 한계 하나**를 찾았다: `shock_type="ramp"` + `simDays=0`
은 `_factor` 에서 0 으로 나눈다(`chart.py` 의 `t / sim_days`). **P1 이 만든 결함이
아니고** 이 단계의 범위도 아니라 그 조합은 재지 않는다 — §10 에 적었다.

---

## 새 응답 키 — 단위와 부호

전부 **원화 · 비라운딩 float · 양수 = 데스크가 번 돈**(백테스트 기존 분해와 같은 규약).

| 키 | 어디 | 단위 | 부호·규약 |
|---|---|---|---|
| `lines[]` | simulate · backtest | — | 줄(상품) 단위. `id` 는 상품 id |
| `.rate` | 〃 | 원 | 커브가 **움직여서** 난 몫(평가) |
| `.carry` | 〃 | 원 | 아무것도 안 해서 확정되는 몫. 채권은 **순액**(쿠폰+재투자−조달) |
| `.rolldown` | 〃 | 원 | 커브 그대로·잔존만 짧아져 난 몫. 채권은 풀투파 포함 |
| `.residual` | 〃 | 원 | `total − rate − carry − rolldown`. 스왑 백테스트 줄에서는 **개시**(거래일→발효일 한 밤)와 같다 |
| `.total` | 〃 | 원 | 줄 합계. **Σ = 책 수준 total** |
| `.rate_parallel` | 〃 | 원 | `Σ KRD × (−평균 Δbp)`. **못 재면 null** |
| `.rate_slope` | 〃 | 원 | `rate − rate_parallel` — **잔차** |
| `.legs[]` | 〃 | — | 같은 다섯 칸. **Σ 다리 == 줄** |
| `.dd_contribution` | backtest | 원 | 최대 낙폭 구간의 그 줄 손익 변화. **Σ = max_drawdown**. 못 재면 null |
| `drawdown[]` | backtest | 원 | `{t, v}` · **v 는 항상 ≤ 0**(고점 대비) |
| `max_drawdown` | backtest | 원 | ≤ 0. 낙폭 없으면 0.0 |
| `max_drawdown_from`/`_to` | backtest | ISO 날짜 | 최대 낙폭 구간의 고점·저점. 없으면 null |
| `drawdown_periods[]` | backtest | — | `depth ≤ −1억` 인 구간만. `recovery_date` 는 **미회복이면 null** |
| `min_depth_krw` | backtest | 원 | 그 문턱(−1e8) — 화면이 글자로 안 적게 |
| `recon.*.lineParallel` | backtest | 원 | 줄별 평행 성분(라우트가 `lines[]` 로 옮긴다) |
| `recon.*.lineParallelCovered` | backtest | bool | 그 줄을 **쟀나** |
| `recon.swap.componentDaily[]` | backtest | 원 | `{t, rate, theta}` **누적** |

---

## Phase B — Argus 화면

| 항목 | 상태 |
|---|---|
| **B1** 공유 북 (`app/(shell)/risk/_book/BookPanel.tsx` + `lib/scenariobook.ts`) | ✅ 한 부품·한 줄 모양, 탭마다 쓰는 칸만 다르다. 열: # · 상품 · 방향 · 명목(억) · **총 DV01**(엔진 `/api/dv01/{id}`) · 빼기 (+ 백테스트는 진입일·청산일, 시뮬은 헤지 후보). 바닥에 북 합계 DV01, 시뮬은 헤지 제외 합계. 최대 12줄 |
| **B2** 백테스트 탭 | ✅ 북 → 결과 KPI(총 손익·캐리+롤다운·금리 이동·최대 낙폭·평균 DV01, 머리에 기간과 「돌린다」) → 누적 손익(선 셋 + ChartKey 칩 ×) · 낙폭(최대 구간 음영) → 줄별 손익 분해(다리까지 펼침) · 낙폭 구간 |
| **B3** 시뮬레이션 탭 | ✅ 북 → 시나리오 넷(기본 전부 켬) · 편집 패널 → 결과 행렬(케이스 × 줄 + 합계·헤지·헤지 후) · 상세(랭킹 막대) |
| **B4** 「이 판이 아직 안 받는 것」 제거 | ✅ `SIM_NOT_YET` 삭제. **v2 의 손잡이를 전부 받기 때문에** 지웠다 |
| **B5** 탭 셋 삭제 | ✅ 파일 6개 삭제 · 세 주소는 `/risk/backtest` 로 **되보냄** · IA 에서 제거 · `lib/risk.ts` **보존** |
| **B6** 라벨과 사실 | ✅ 기준일·상품 수는 엔진이 말한다(하드코딩 0) · 조달 규약 한 줄 · 채권/선물 없을 때 「채권·선물 데이터 대기」 |

**B3 의 손잡이 — v2 가 가진 것을 전부 받는다**(`lib/simscenario.ts`, v2
`src/sim/scenario.ts` 의 이식): 기간 · **앵커 테너**(1Y/3Y/5Y/10Y + `ANCHOR_FLOOR_BP`
가드) · 목표 변동 · 경로(ramp/step) · **커브 스프레드 1Y·10Y** · **기준금리 이벤트**
(날짜 · bp · CD 추가) · **경유지 격자**(30일 중간점) · 케이스 넷. 지어낸 손잡이 0.

**B5 안전 삭제 — 실제로 한 것**

- 지움: `risk/paper/{page,_load,_cells,LiveMarks}.tsx` · `risk/book/page.tsx` ·
  `risk/legs/page.tsx` → 셋 다 `redirect('/risk/backtest')` 로 교체
- IA 에서 `subs` 셋 제거
- **`lib/risk.ts` 는 안 건드렸다** — `lossRows`·`hedgeRows`·`lossSentence` 가
  `curve/rates` 와 아침 브리프(`app/api/risk/route.ts`)를 먹인다 `[SPEC Q9 must-keep]`
- `lib/today.ts::GAP_OWNERS` 의 `risk.json` 주인을 `risk/paper` → **`curve/rates`** 로
  옮겼다(그 수가 실제로 서는 화면). 안 옮기면 `guards/gap-owners` 가 **죽은 주소**를
  잡는다 — 실제로 잡혔다
- 댕글링 import **0**(grep 확인). `lib/data.ts` 의 페이퍼 헬퍼 재수출 넷
  (`groupState`·`knobLine`·`legState`·`PAPER_STATE_LABEL`)은 **남겼다** — 이제 쓰는
  화면이 없지만 그 파일을 옆 세션이 같은 시각에 고치고 있었고, 죽은 재수출은
  고장이 아니다(§10 에 숙제로)

---

## 검증

### V1 — v2 시험 ✅

| | 결과 |
|---|---|
| 새 불변식 시험 | **19/19 통과** (`test_p1_scenario_split.py`) |
| 전체 | **1,862 통과** · 6 skip · 1 xfail · **5 실패** |

5 실패의 정체 — **셋은 내 것이었고 규약대로 고쳤다, 둘은 남의 것이다**:

| 실패 | 내 것? | 처리 |
|---|---|---|
| `test_backtest_characterization::test_payload_is_unchanged` | ✅ | 「새 키는 계약 변경이라 여기서도 실패해야 한다」가 그 시험의 설계다. `python -m tests.regen_characterization` 으로 재생성 — **기존 값은 하나도 안 움직였다**(의미 비교로 확인: 새 키를 떼면 HEAD 와 **완전히 같다**) |
| `test_simulate_api::test_response_matches_frontend_contract_shape` | ✅ | 이 리포의 규약(「목록에 이름을 올리는 것이 이 계약이 자라는 유일한 방법이고, 올리는 순간 **모양까지 못박는다**」)대로 `lines` 를 올리고 **항등식 넷을 그 자리에서 단언**했다 |
| `test_simulate_api::test_matches_source_backend_golden` | ✅ | `extras == {"lines"}` 로 **이름을 올렸다**. 골든 재캡처는 안 했다 — 움직인 것이 키 하나뿐이고 기존 키는 전부 딥-동일이다(바로 아래 비교가 지킨다) |
| `tests/engine/test_irs_curve::test_ou_fit_sane_and_json_locked` | ❌ 남의 것 | 「forecast 산출물이 **99일 낡았다** — 재베이크 필요」(문턱 90). 자료 신선도 게이트, P1 과 무관 |
| `test_mr_convention::TestAswAxis` | ❌ 남의 것 | 「2.5Y: 비교할 행이 **8개뿐**」(필요 10). 자료 커버리지, P1 과 무관 |

⚠ **전체 수집 때 한 파일이 거부된다** — `tests/test_static_agreement.py` 가
「쪽지의 PID 가 :8200 과 다르다」로 막는다. 살아 있는 :8200 이 **dev 표식 없이**
떠 있어서이고(V8 이 그것을 안 건드리는 까닭), 이것도 P1 과 무관하다.

### V2 — 동작 보존 ✅ **5/5 md5 일치**

수정된 엔진을 **자유 포트 :8277** 에 띄워 Book A 를 다시 돌리고, 새 키를 떼고
기준선 md5 와 비교했다.

| 응답 | 새 키 뗀 뒤 md5 | 기준선 md5 (Phase 0) | 일치 |
|---|---|---|---|
| backtest | `edf574c467af9e23d45dc07e30f3defb` | `edf574c467af9e23d45dc07e30f3defb` | ✅ |
| sim_base | `13a422166bbd3da72247fdd61a0243d4` | 〃 | ✅ |
| sim_bull | `804d319f3afeb2f6b218bc1b89952e85` | 〃 | ✅ |
| sim_bear | `318ce931dfe750c25fada5e080c66832` | 〃 | ✅ |
| sim_crisis | `1af6594a03fb1a3fc7fe39ce4fc0be2d` | 〃 | ✅ |

⚠ **뗀 키가 프롬프트의 목록보다 많다.** 프롬프트는 여덟을 적었는데 실제 추가는
**열셋**이다 — `max_drawdown_from`·`max_drawdown_to`·`min_depth_krw`·`lineParallel`·
`lineParallelCovered`·`componentDaily` 가 더 있다. 전부 새 키이므로 전부 떼고 비교했다.

### V3 — Argus 타입·린트·시험 ✅ / 빌드 ⛔

| | 결과 |
|---|---|
| 타입체크 | ✅ **내 파일 오류 0** (남의 머지 충돌 파일 셋 제외 — §8) |
| 린트 (biome) | ✅ 내 파일 **0 경고** |
| 시험 (vitest) | ✅ **1,183 전부 통과** (70 파일) |
| 빌드 (`next build`) | ✅ 성공 → ⛔ **그 뒤 남의 머지 충돌로 더는 못 돈다**(§8) |
| `pnpm verify` 게이트 | ⛔ 빨강 — **둘 다 내 것이 아니다**(아래) |

게이트 빨강 둘:
- `biome lint` — 경고 100 중 **98개가 내 빌드 산출물**(`.next-p1/types/validator.ts`)
  이었다. 그 디렉터리를 지워서 해소했다. 남은 둘은 옆 세션의 `cal/{moef,bok}/page.tsx`
- `check_dump_consumers.py` — `credit_curve.rangeRows3y` · `flow_credit.sectorTotal` ·
  `flow_daily.{tenorWindow,byYear}` · `flow_pd.exchangeGap` · `momentum_sleeve.scale`.
  **여섯 다 내가 안 건드린 덤프 키**다

**새 가드 넷이 내 첫 판을 빨갛게 만들었고, 넷 다 가드가 옳았다** — 고친 내용:
1. `calc-import` — 화면이 셈을 직접 import. ⇒ 누적을 **엔진으로 옮기고**, 순수 모듈
   셋을 리포의 문서화된 절차대로 `allowedImports` 에 **까닭과 함께** 올렸다
2. `direction-color` — 색 클래스를 리터럴로 박음. ⇒ `tintClass()` 로
3. `no-ellipsis` — JSX 본문에 마크다운 `**강조**`. ⇒ 뗐다
4. `gap-owners` — 죽은 주소를 주인으로. ⇒ `risk.json` 주인을 `curve/rates` 로

### V4 — 화면 ✅ 창 스크롤 0 / ◐ 측정기 오탐

엔진 base URL 덮어쓰기는 **있다**(`ARGUS_V2_BASE`, `[SPEC Step 0]`). 그래서 Argus 를
**:3178**(격리 prod · `ARGUS_DIST=.next-p1`)로 띄워 **:8277** 테스트 엔진을 보게 했다 —
`:3177`(옆 세션의 dev)과 `:8200`(라이브)은 **건드리지 않았다**.

| 화면 @ 뷰포트 | 창 스크롤 | 패널 | 판정 |
|---|---|---|---|
| backtest @ 1440×1000 | **0** | 6 | ✅ (1판은 **3개 잘림** → 고쳤다, 아래) |
| backtest @ 1920×1080 | **0** | 6 | ✅ |
| sim @ 1440×1000 | **0** | 6 | ✅ |
| sim @ 1920×1080 | **0** | 6 | ✅ |

스크린샷 넷: `docs/scenario_p1/{backtest,sim}_{1440x1000,1920x1080}.png` ·
측정값 `docs/scenario_p1/layout.json`.

⚠ **1판에서 진짜 결함 하나** — 백테스트가 1440×1000 에서 **아래 패널 셋이 잘렸다**.
까닭: `--panel-row-min` 이 316px 이라 그 높이에서는 **세 줄이 상한**(3×316 = 948)인데
북·결과를 각각 전폭으로 둬서 네 줄이 됐다. ⇒ 줄마다 `span 2 + span 1` 로 짝지어
여섯을 세 줄에 눕혔다.

⚠ **내 측정기의 오탐을 적어 둔다** — 고친 뒤 재측정에서 `clipped=2` 가 **1920 에서도**
떴는데, 같은 화면의 prod 빌드 측정에서는 0 이었다. 셀렉터
(`section, [class*="rounded-panel"]`)가 패널 **6개인 화면에서 7개**를 세고 있다 —
dev 오버레이를 같이 집는다. **눈으로 확인했다**(1920 스크린샷): 패널 여섯이 다 그려지고
잘린 것이 없다. ⇒ **창 스크롤 0 은 믿을 수 있고, `clipped` 수치는 믿지 마라.**

### V5 — 화면 위 대사 ✅ (Book A 가 아니라 **화면이 실제로 띄운 북**으로)

스크린샷의 북은 기본값 한 줄(`6M` 아웃라이트 100억, 진입 2025-11-11)이다. 그 화면의
수로 대사한다:

| 주장 | 수 | |
|---|---|---|
| KPI 총 손익 | **158** 만원 | |
| = 표 북 합계 「합계」 | **158** 만원 | ✅ |
| = 그림 「합계」 선의 끝값 배지 | **158만원** | ✅ |
| KPI 캐리+롤다운 + 금리 이동 | −97 + 255 = **158** | ✅ |
| 표: 캐리 157 + 롤다운 −251 + 평행 973 + 기울기 −718 + 잔차 −2 | = **159** → 반올림 전 **158** | ✅ (칸마다 만원 반올림) |
| 다리 합 = 줄 | 다리 하나짜리 줄이라 자명 | ✅ |
| 평행 + 기울기 = 금리 이동 | 973 + (−718) = **255** | ✅ |
| 최대 낙폭 | **−513** 만원 (낙폭 그림의 「최대 −513」과 같다) | ✅ |
| 낙폭 구간 | **「문턱보다 깊은 구간 없음」** — −513만원 < 문턱 −1억 | ✅ 정직 |

다리 둘인 줄의 대사는 엔진 수준에서 기계로 쟀다 — Book A 의 `3Y-10Y` 는
Σ다리 = 줄이 **Δ 5.2e-08**(§6).

### V6 — 삭제 ✅

- 세 주소 전부 `/risk/backtest` 로 되보냄(빌드 산출물에 `○ /risk/{paper,book,legs}` 확인)
- 지운 모듈을 import 하는 곳 **0**(grep)
- `lib/risk.ts` 소비자 그대로: `curve/rates` · `curve/_data.ts` ·
  `app/api/risk/route.ts` · `guards/curve-section.test.ts` — **시험 1,183 통과**가 그 증명

### V7 — git 위생 ◐ (v2 ✅ / Argus ⛔ **남의 머지 때문에 커밋 못 함**)

**v2 ✅**

```
before:  M BACKEND.md · M backend/app/issuance.py · M backend/refresh.ps1
         (+ 내가 고친 11 + 새 파일 1)
commit:  2ff692bd  "P1-A: 줄별·다리별 분해 + 낙폭 — 추가 전용"   (git commit --only, 12 경로)
after:   M BACKEND.md · M backend/app/issuance.py · M backend/refresh.ps1
```

→ **남의 세 파일은 before/after 가 같다.** 내 것만 담겼다.

**Argus ⛔** — §8 참조. 커밋하지 **않았다**.

### V8 — 라이브 엔진

**`:8200` 을 재시작하지 않았다.** 재시작 명령(`[SPEC Step 0]` · `backend/serve.ps1`):

```powershell
cd C:\Users\<user>\Desktop\Assistant\Project\02_apps\sauron-v2\backend
.\serve.ps1 -Local        # 개발용(쪽지 남김) · 공개 서비스면 -Local 없이
```

재시작 뒤 연기 점검 석 줄:

```bash
curl -s http://127.0.0.1:8200/api/market-data/range | head -c 120
curl -s "http://127.0.0.1:8200/api/backtest?positions=3Y,-1,10000000000,2025-11-11" | python -c "import json,sys;d=json.load(sys.stdin);print('lines',len(d['lines']),'maxdd',d['max_drawdown'],'pnl',d['pnl'])"
curl -s http://127.0.0.1:3177/risk/backtest -o /dev/null -w "argus %{http_code}\n"
```

⚠ 그 전에 **옆 세션의 Argus 머지를 먼저 끝내야 한다**(§8) — 안 그러면 셋째 줄이 빌드
오류로 500 이다.

**포트 확인** — 내가 띄운 것 전부 내렸다:

```
before:  3177(옆 세션 dev) · 8100(braveworld) · 8200(v2 라이브) · 8301(kbond)
내가 띄움: 8277(테스트 엔진) · 3178(격리 prod) · 3179(격리 dev)
after:   3177 · 8100 · 8200        ← 8277·3178·3179 전부 내려감
```

`:3100` · `:3200` 은 before/after 모두 **아무도 안 듣는다**. `:8100`·`:8200` 은 PID 가
안 바뀌었다(단, `:8200` 의 PID 는 세션 **중간**에 17964 → 32608 로 바뀌었다 — 내가 아니라
누군가가 재시작했다).

**정리한 산출물**: `.next-p1`·`.next-p1dev` 삭제 · `next-env.d.ts` 원복 ·
`tsconfig.json` 에서 **내 두 줄만** 제거(옆 세션의 `.next-check` 두 줄은 그대로 뒀다).

---

## §8 — 동시 작업 사고 **둘** (보고 의무)

### ① 내 변경이 남의 커밋에 쓸려 들어갔다

`apps/web/lib/ia.ts` 의 내 수정(탭 셋 제거 + 까닭)이 옆 세션의 커밋 **`a5a9b2f`
“수급 8탭 → 2탭 …”** 에 담겼다. 그 세션이 전체 스테이징으로 커밋한 것으로 보인다.
내가 막을 수 있는 자리가 아니었고, **내용은 온전하다**(HEAD 에 그대로 있다).
다만 **그 커밋 메시지는 이 변경을 설명하지 않는다.**

### ② Argus 가 **미해결 머지** 상태다 — 그래서 커밋을 안 했다

```
.git/MERGE_HEAD 존재 · HEAD 4bdb109
충돌(unmerged):  apps/web/app/(shell)/curve/credit/CreditTab.tsx
                 apps/web/app/(shell)/curve/rates/RatesTab.tsx
                 apps/web/app/(shell)/curve/spreads/SpreadsTab.tsx
세 파일 모두 <<<<<<< 마커가 남아 있다 — 내 파일이 아니다
```

결과: `next build` 가 그 셋에서 깨지고(`typescript.ignoreBuildErrors: false`),
**머지 중에는 `git commit --only` 가 부분 커밋을 거부한다.**

⇒ **Argus 작업은 커밋하지 않고 작업 트리에 두었다.** 세션 규칙(「남의 것을 스테이징·
리셋·스태시하지 않는다」)과 머지의 성질이 둘 다 커밋을 막는다. 옆 세션이 머지를
끝낸 뒤 **그때 커밋해야 한다**:

```bash
cd <repo-root>
git commit --only \
  "apps/web/app/(shell)/risk/_book/BookPanel.tsx" \
  "apps/web/app/(shell)/risk/backtest/Book.tsx" \
  "apps/web/app/(shell)/risk/backtest/page.tsx" \
  "apps/web/app/(shell)/risk/sim/Sim.tsx" \
  "apps/web/app/(shell)/risk/sim/page.tsx" \
  "apps/web/app/(shell)/risk/paper/page.tsx" \
  "apps/web/app/(shell)/risk/book/page.tsx" \
  "apps/web/app/(shell)/risk/legs/page.tsx" \
  apps/web/lib/scenariobook.ts apps/web/lib/scenariopnl.ts \
  apps/web/lib/simscenario.ts apps/web/lib/simbody.ts apps/web/lib/simbody.test.ts \
  apps/web/lib/today.ts apps/web/guards/calc-import-allowance.json \
  SCENARIO_SPEC.md docs/scenario_p1 \
  -m "P1-B: Scenario 두 탭 — 북 공유 · 줄별 분해 · 낙폭 · 탭 셋 은퇴"
# 삭제된 셋은 따로:
git rm --cached "apps/web/app/(shell)/risk/paper/_load.tsx" \
  "apps/web/app/(shell)/risk/paper/_cells.tsx" \
  "apps/web/app/(shell)/risk/paper/LiveMarks.tsx"
```

⚠ **그 전에 `git status` 로 내 파일 목록이 그대로인지 확인하라** — 옆 세션이 계속
커밋하고 있어서 §8① 이 또 일어날 수 있다.

---

## §9 — **v2 폐기 시 뒤집어야 할 것** (이 보고의 실질)

`[OWNER]` 「v2 내용을 그대로 Argus 로 받아오고 싶다」. 그러면 아래가 **거짓이 된다** —
이 리포가 반복해 겪은 「문서가 코드보다 낡으면 다음 사람이 문서를 믿고 되돌린다」가
정확히 이 모양이다.

| 자리 | 지금 적힌 것 | 이사 뒤 |
|---|---|---|
| `apps/web/lib/simscenario.ts` 머리 | 「정본은 v2 이고 **저쪽을 먼저** 고친다」 | Argus 가 정본 |
| `apps/web/lib/simbody.ts` 머리 · `buildSimulateBody` doc | 「정본: `sauron-v2/src/sim/scenario.ts`」 | 〃 |
| `apps/web/lib/scenariobook.ts` 머리 | v2 의 두 입력 타입을 가리킨다 | 〃 |
| `apps/web/lib/scenariopnl.ts` | 「엔진」이 `:8200` 을 가리킨다 | 내부 엔진 |
| `risk/sim/Sim.tsx` · `risk/backtest/Book.tsx` 머리 | 「v2 를 글자 그대로 옮겼다 / 저쪽을 먼저」 | 〃 |
| `SCENARIO_SPEC.md` 전체 | **「v2 = source of truth, Argus = deviations」** 틀 | 이사 **재고 목록**으로 읽어라 — 내용(모든 공식·엔드포인트·불변식)은 그대로 쓸 수 있다 |
| `app/api/v2/[...path]/route.ts` | `:8200` 프록시 + POST 허용목록 | 내부 백엔드를 가리키거나 사라진다 |
| `lib/ia.ts` 의 `source` 글자 | `:8200 GET /api/backtest` 등 | 새 주소 |

**이사의 크기 — 이 세션에 실제로 센 것:**

| | 수 |
|---|---|
| v2 백엔드 파이썬 | `backend/app` 40모듈 + `backend/irs_pricer` 68파일 **10,761줄** |
| v2 백엔드 시험 | 106파일 · **1,862 통과**(+골든·characterization 픽스처) |
| v2 화면 | 기능 9 · 화면 22 |
| 원천 | SQL `<dbname>` + `data/irsdata.xlsx` + ECOS |

⚠ **이사 전에 알아야 할 함정 하나** — `[SPEC Q8]`: **엔진이 이미 두 벌이다.**
`app/engine_port.py` ↔ `irs_pricer/engine/quant_engine.py` 가 부트스트랩·할인보간·
`IRS_Trade`·픽싱 선택을 **각자** 들고 있고, 백테스트는 앞쪽·시뮬은 뒤쪽을 쓴다.
공휴일 집합도 다르다(2016–2035 / 2020–2034, 그리고 `holidays` 누락 시 한쪽은
**죽고** 한쪽은 **조용히 주말만** 센다). **그대로 옮기면 그 중복도 같이 온다** —
합칠지 말지는 이사 계획의 첫 결정이다(리포는 "do not unify" 라 적어 뒀다).

✅ **이사의 안전망은 이미 있다** — 이 작업이 만든 md5 패리티 절차와 재생성한
characterization 픽스처가 「옮기고 나서도 같은 수가 나오나」를 증명한다.

---

## §10 — 남은 것 · 2단계 후보

**이번 단계에서 못 한 것**
1. ⛔ **Argus 커밋** — 남의 미해결 머지(§8②)
2. ◐ **1440×1000 재측정** — 레이아웃 수정은 코드에 들어갔고 **1판의 결함(잘림 3)은
   재현·수정**했지만, 수정본의 prod 빌드 재측정은 머지 충돌로 못 했다. dev 서버로
   잰 값은 측정기 오탐이 섞였고 **눈으로는 깨끗하다**(V4)
3. ◐ `lib/data.ts` 의 페이퍼 헬퍼 재수출 넷 — 이제 소비자가 없다. 옆 세션이 같은
   파일을 고치고 있어 안 건드렸다

**작업 중에 찾은 2단계 후보**
- **엔진 한계**: `shock_type="ramp"` + `simDays=0` → `_factor` 0 나눗셈
- **`swapContributions[].carry` 가 오해를 부른다** — 그 칸은 **마지막 날 증분**인데
  이름은 누적 버킷을 가리킨다(`[SPEC]` 에도 적었다). `lines[].carry` 가 올바른 값
- **A2 의 빈칸 넷을 메우기**: 다리별 평행 · 채권/선물 줄의 평행 · 잘린 대사 창 ·
  `with_krd=False`
- **A5 를 단일 종류 위임 경로까지**: `cashbond.run_backtest`·`futures.run_backtest`
  가 줄별 계열을 돌려주면 된다
- **백테스트에도 `decompositionDaily`** — 시뮬에는 있고 백테스트는 `componentDaily`
  (북 단위)뿐이다. 줄별 일별 경로가 생기면 그림에서 줄을 고를 수 있다
- `maxProfit`/`maxLoss` 를 화면에서 **낙폭과 다른 통계**로 라벨링(지금 백테스트 탭은
  둘을 아예 안 그린다)
- **측정기 고치기**: `shots.py` 의 패널 셀렉터가 dev 오버레이를 센다

---

## 스왑 전용 단서 — **해당 없음**

`[SPEC]` 과 프롬프트는 「MySQL 이 끊겨 스왑 경로만 잴 수 있다」고 적었지만, 이 작업
중에 **SQL 이 살아났다**(§0.3). 그래서 채권·선물도 실제로 돌렸다:

| 북 | 결과 |
|---|---|
| `CB:KTB:3Y` 현금채권 100억 | 줄 1 · 항등식 ✅ · 평행 null(민평 격자) · dd 기여 null(단일 종류 위임 경로) |
| `FUT:3Y` + `3Y` 혼합 | 줄 2 · 항등식 ✅ · **Σ dd 기여 = max_drawdown Δ 0.00e+00** |
| Book A(스왑+스프레드) | 줄 2 · 다리 1·2 · Σ다리−줄 **Δ 5.2e-08** · 4케이스 전부 Δ 0.00e+00 |

남은 미측정: **자산스왑(ASW)·퓨처스왑(FSW)** 의 다리별 분해 — 둘은 `legParts` 로
다리 둘을 내므로 경로는 있으나 이 세션에서 북을 안 세웠다.
