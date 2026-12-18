# DEFS-LOCK — 같은 이름 / 다른 셈을 4탭 재설계 **전에** 잠근다

**정의와 라벨만 고쳤다.** 탭을 접지 않았고, 안 읽히는 양을 지우지 않았고, 파라미터 고르는
로직을 바꾸지 않았다.

## 기준

| | |
|---|---|
| **기준 커밋** | **`ddfb5d7cf0fea199aae7ecdfde20683698287543`** (`ddfb5d7` · 「흐름의 자리 — 누르면 분포가 뜬다」) |
| 가지 | `defs-lock` (워크트리 `02_apps/argus-defs-lock` · **머지·리베이스 안 했다**) |
| 떠 온 가지 | `ui/interface-foundation` (= 「지금 제품」 · `master` 는 뒤처져 있다) |
| 진단서 | `EXPLORE_SPEC.md` Step 3 (행렬 + §B 같은 이름 다른 셈 + §3.3 커브 중복) · Open questions ②③⑥ |
| 인용 표기 | `path:line@ddfb5d7` — 아래 모든 줄 번호는 **기준 커밋의 것**이다 |
| 경로 약칭 | `v2:` = 형제 리포 `02_apps/sauron-v2` · `res:` = `01_research` |

**격리 — 지킨 것**

- 워크트리 하나, 가지 하나. `git stash` 를 쓰지 않았다(공유 스택이라 금지).
- 포트: `lsof` 가 없는 환경이라 `netstat -ano` 로 먼저 쟀다. **`8107` 은 이미 묶여 있었다**(PID 5860) ⇒ 예시 포트를 쓰지 않고 **`3107`** 을 골랐다. 메인 `:3177` 은 **건드리지 않았다**(끝까지 살아 있음을 확인했다). 띄운 것은 끝에 전부 죽였다(`3107`·`3127` 리스너 0).
- 덤프·캐시를 **한 번도 쓰지 않았다** — `--write` 호출 0. `scan_ta.json` 등 공유 덤프 경로에 쓰지 않았다. 읽기만 했다.
- 네트워크는 **읽기 전용 GET 넷**: `:8200` 의 `/api/health` · `/api/mr/board` · `/api/mr/strategy?id=BSS-3Y` · `/api/mr/history/BSS-3Y`. 받은 JSON 은 **세션 스크래치패드**(리포 밖)에 뒀다.
- Phase A 경로 밖(`flow`·`calendar` 레인)을 **안 만졌다**.

---

## Phase A — 다시 확인 (고치기 전, 진단만)

`EXPLORE_SPEC.md` Step 3 §B 의 ★★★ 항목 **열셋**을 기준 커밋에서 전수 재확인했다.

| # | 항목 | 지금 | 생산자 (백엔드) | 소비자 (부품 + 라벨 글자) |
|---|---|---|---|---|
| 1 | **백분위 두 통계** — 랭크 백분위 ↔ min-max 위치 | **있다 · 소비자가 진단서보다 많다** | `v2:rv.py::rank_pct:714-720@ddfb5d7` · `apps/web/scripts/dump_macro_common.py::range_pos:104-120@ddfb5d7` | 랭크: `scan/rv/RvTables.tsx:92@ddfb5d7` 「52주 자리」 · min-max **여덟 자리**: `scan/ta/page.tsx:107` · `curve/credit/CreditTab.tsx:108` · `curve/rates/RatesTab.tsx:124`·`:170` · `curve/spreads/SpreadsTab.tsx:139`·`:163` · `curve/curve/Spreads.tsx:181` · `macro/decomp/page.tsx:102` · `lib/curve.ts:396` |
| 2 | **동률 처리** — `rank_pct`(≤ 전부) ↔ `mid_rank_pct`(동률 절반) | **있다 · UI 노출 0** | `v2:rv.py:714-720` ↔ `:723-732@ddfb5d7` | `mid_rank_pct` 결과(`spreadVolPct`·`pctLastWeek`)는 **어느 화면도 안 그린다** ⇒ 사용자에게 충돌로 안 보인다 |
| 3 | **z 의 σ** — 모집단(ddof=0) ↔ 표본(ddof=1) | **있다** | `v2:mr.py::_bands:395-426@ddfb5d7`(특히 `:421-424`) ↔ `v2:rv.py::z_score:735-742@ddfb5d7` | MR: `RvTables.tsx:258`「z」·`plan/page.tsx:120`「z」 / RV: `RvTables.tsx:60`「z 절대」·`rv/page.tsx:127`(히트표 z52) |
| 4 | **z 의 창** — RV 252 고정 ↔ 보드 20 고정 ↔ 계획 계열별(20·60·120) | **있다** | `v2:rv.py:188`·`:572-575` ↔ `v2:mr.py:36-37` ↔ `v2:mrplan.py:457-467@ddfb5d7` | 같은 세 자리. 라벨에 창이 **한 글자도 없었다** |
| 5 | **%B** — 보드 밴드 ↔ 계획 격자 밴드 | **있다** | `v2:mr.py:512@ddfb5d7` (두 화면이 같은 식, **다른 밴드**) | `RvTables.tsx:266`「%B」· `plan/page.tsx:121`「%B」 |
| 6 | **「통합 감시」 수가 다르다** | **있다 · 같은 날 재측정으로 확인** | `v2:mrbook.py::watch:78-126@ddfb5d7` — **한 함수**인데 먹는 행의 밴드가 다르다 | 보드는 응답에만(화면에 패널이 없다) · 계획은 `plan/page.tsx:176-219@ddfb5d7` |
| 7 | **「손익분기」 두 축** — `bepBp`(금리 bp) ↔ `breakevenCostBp`(비용 bp) | **있다 · 충돌 아님** | `v2:rv.py:862@ddfb5d7` ↔ `v2:mrmetrics.py` 의 그 열쇠 | `bepBp` 는 `RvTables.tsx:193`「손익분기」로 **그려지고**, `breakevenCostBp` 는 **아무 화면도 안 그린다**(`scan/_data.ts:190` 에 타입만) ⇒ 한 화면에 같이 서는 일이 없다 |
| 8 | **「버퍼」의 축** — 스프레드축 → 아웃라이트 금리축 | **없다(역사)** | `v2:rv.py:1121-1127@ddfb5d7` 이 2026-08-20 에 **이미 통일**했다 | 지금 코드에 스프레드축 판이 없다 ⇒ **살아 있는 충돌이 아니다** |
| 9 | **비용 `0.5` 가 세 물건** | **있다** | `v2:mrplan.py:103`(bp/거래) ↔ `v2:ctabacktest.py:61-63`(틱/편도) ↔ `res:ktb-macro-ta/ta_classic.py:38`(bp/왕복) | 화면에 서는 것 **둘**: `plan/page.tsx:114`·`:356-357`. **슬리브 화면은 비용을 한 글자도 안 적는다** |
| 10 | **「모멘텀」 두 북** — `/sleeve`(지금) ↔ `/board`(내려갔는데 200) | **있다 · Argus 는 이미 바른 쪽** | `v2:sleeve.py` ↔ `v2:momentum.py` | `scan/_data.ts:257-272@ddfb5d7` 이 **경고와 함께** 죽은 쪽 함수를 남겨 뒀고 화면은 `/sleeve` 만 읽는다 |
| 11 | **「유지」 두 뜻** — 테마 부호 연속일 ↔ **룩백 20 신호**의 연속일 | **있다 · 안 적혀 있다** | `v2:sleeve.py:185` ↔ `v2:sleeve.py:172-173@ddfb5d7` | `sleeve/page.tsx:258`·`:307` 둘 다 「유지」 · 꼬리글(`:313-315`)이 **합성이 아니라는 사실을 안 적는다** |
| 12 | **신호 부호** — `signal`(+1 리시브) ↔ `rate`(= −signal) | **있다 · 이미 적혀 있다** | `v2:sleeve.py:164-166@ddfb5d7` | `sleeve/page.tsx:243`「부호 (북)」· `:265`·`:314` 가 규약을 **글자로** 적는다 ⇒ 라벨 결함이 아니다 |
| 13 | **Calmar 의 쓰임이 반대** | **있다** | `apps/web/lib/scan.ts:30-32@ddfb5d7`(「평가에 쓰고 **선택에는 쓰지 않는다**」) ↔ `v2:mrplan.py:76@ddfb5d7`(`PLAN_RANK_KEY = 'calmar'` 로 144칸을 고른다) | `plan/page.tsx:109`「괴리도 순위 — calmar 기준」·`:124` |

### Phase A 재측정 — 수

**6번(통합 감시)** 같은 날(2026-11-12) 같은 함수, 다른 밴드:

| | 밴드 | n | 밖(아래) | 밖(위) | 되들어오는 중 | 안쪽 | \|z\| 평균 | 가장 벌어진 것 |
|---|---|---|---|---|---|---|---|---|
| 보드 (`/api/mr/board` 라이브) | 20일·2.0σ 고정 | 9 | 0 | 0 | **2** | **7** | **0.66** | BSS 6M **+1.07** |
| 계획 (메인 체크아웃 덤프 `generated 2026-11-12T08:46`) | 계열별 격자 | 9 | 0 | 0 | **1** | **8** | **0.58** | BSS 3Y **−1.58** |

⇒ **같은 제목·같은 함수가 같은 날 다른 수를 적는다.** D3 이 이 자리를 라벨로 닫았다.

### `/api/rv/dts` 404 — 버그도 제거도 아니다

- `git log -S "rv/dts" -- backend/app/main.py` → **커밋 0건.** 그 경로는 **한 번도 존재한 적이 없다.**
- 실제 경로는 **`/api/lab/creditdts`** (`v2:backend/app/main.py:490-509`), 그리고 **Argus 코드는 바르게 부르고 있다**(`curve/credit/page.tsx:51@ddfb5d7` → `v2<DtsResponse>('lab/creditdts')`).
- 틀린 것은 **문서 한 줄**뿐이다: `apps/web/lib/ia.ts:154@ddfb5d7` 의 `source: ':8200 /api/universe · credit_curve.json · /api/rv/dts'`. 앞 세션이 `EXPLORE_SPEC.md` 를 쓸 때 그 줄을 믿고 그 URL 을 쳤고 404 를 받았다.
- **지시대로 고치지 않았다**(보고만). 고칠 자리는 그 한 줄이다.

---

## Drift — 진단서와 다른 것

| # | `EXPLORE_SPEC` 가 적은 것 | 기준 커밋의 실제 | 어떻게 했나 |
|---|---|---|---|
| D-1 | 「min-max 위치」 라벨 자리 **셋**(TA·일봉·커브) | **여덟 자리** — `curve/rates`·`curve/curve/Spreads`·`macro/decomp`·`lib/curve.ts` 가 빠져 있었다 | **전부 고쳤다.** 낱말을 `lib/format.ts` 한 곳에 두어 다음에 또 갈리지 않게 했다 |
| D-2 | BSS-3Y **2,958봉**(2026-09-02 사건의 길이) | **1,683봉 · 2020-01-02 ~ 2026-11-11.** 2026-09-22 에 국고 다리가 민평으로 바뀌어(`v2:mrseries.py::_merge_govt:194-254`) 그 전 구간이 빠졌다 | 「2,958봉 전부」는 **원리상 못 밟는다.** 지금 길이의 **실측 계열**로 사건의 꼴을 밟고 시험 머리에 그 사실을 적었다 |
| D-3 | 그 사건의 어긋난 봉 **9개** | **6개**(창 60·k 2.0 · 비교 가능한 1,623봉 중) — `2022-06-30 · 2022-07-05 · 2023-11-24 · 2024-01-05 · 2024-10-30 · 2026-07-22` | 시험은 **수를 못 박지 않는다**(`> 0`). 못 박으면 표본이 자라는 날 거짓이 된다 |
| D-4 | 계획 1위 `IRC-2Y-3Y` · `exitZ 0.0` | 워크트리의 **커밋된** `mr_plan.json` 은 `generated 2026-11-10T12:43` 이고 1위가 `IRC-1Y-3Y` · `exitZ 1.0` | 덤프는 **안 건드렸다**(공유 경로). 계획 쪽 수를 인용할 때 **어느 덤프의 어느 시각인지** 같이 적었다 |
| D-5 | 「`/api/rv/dts`」 | 그 경로는 없다(위 절) | 보고만 |
| D-6 | — (진단서에 **없던 것**) | ★★★ **`desk` 가 제 z·%B 를 따로 셈한다** — `02_apps/desk/src/lib/windows.ts:57-72` 가 `sd = sqrt(Σ(z−mean)²/n)`(모집단)으로 z 를 다시 내고 `%B` 를 **밴드가 아니라 이력 min-max** 로 짓는다 ⇒ **넷째 σ 규약 · 다섯째 %B 정의** | 이 패스 범위 밖(다른 리포). §잔여 위험에 올렸다 |

---

## Phase B — 결정 적용

### D1 — 백분위: 셈은 둘 다 남기고 **낱말을 가른다**

- 낱말·정의를 **한 곳에** 두었다 — `apps/web/lib/format.ts:364-399`(새 절):
  `RANK_PCT_WORD = '52주 순위%'` · `RANK_PCT_DEF` · `RANGE_POS_WORD = '1년 범위 위치'` · `RANGE_POS_DEF`.
  까닭을 그 자리에 적었다: 화면마다 적으면 **다음에 또 갈린다 — 그게 애초에 이 결함이 생긴 꼴이다.**
- **내부 필드명은 그대로다**(`pct`·`range1y.pct`·`range.pct`) — 지시대로.
- 라벨 여덟 자리 전부 교체 + **한 줄 정의를 tooltip 으로**:
  - `scan/rv/RvTables.tsx:95-100` (랭크 쪽, `help: RANK_PCT_DEF`)
  - `scan/ta/page.tsx:107` · `curve/credit/CreditTab.tsx:108` · `curve/rates/RatesTab.tsx:124`·`:170` · `curve/spreads/SpreadsTab.tsx:139`·`:163` · `curve/curve/Spreads.tsx:181-183` · `macro/decomp/page.tsx:102-104` · `lib/curve.ts:397`
- tooltip 배관을 **두 부품에 한 줄씩** 깔았다(새 부품 0):
  - `components/DataTable.tsx` — `ColumnBase.help?: string` + `<th title={col?.help}>`
  - `components/curve/DenseList.tsx` — 열 정의에 `help?`, 머리에 `title`

### D2 — σ: **표본 σ(ddof=1)** 로 통일 (MR 쪽을 옮긴다)

**어디서 옮겼나 — 백엔드가 아니라 Argus 의 자료 창구다.** 까닭을 코드에 적었다(`lib/scan.ts` §σ 규약):
`v2:mr.py::_bands` 를 고치면 ① 엔진 재현 계약(`mrbacktest.rolling_series`, PMS 적합성 벡터로 잠김)이 깨지고 ② 그 응답을 읽는 **다른 제품 넷**이 같이 움직인다(§잔여 위험의 목록). 이 패스의 격리 규칙 밖이다.

**환산은 닫힌 식이고 지어낸 수가 없다.** σ 둘은 같은 편차합을 다른 수로 나눈 것뿐이다:

```
c = √((w−1)/w)
z_표본   = z_모집단 × c
%B_표본  = 50 + (%B_모집단 − 50) × c     (%B = 50 + 50·z/k 라 k 가 약분된다)
밴드 반폭 = 원 반폭 ÷ c                   (중심선은 안 움직인다)
폭        = 원 폭 ÷ c
```

| 새 함수 | 자리 |
|---|---|
| `sampleSigmaZScale(window)` | `apps/web/lib/scan.ts:632-635` |
| `sigmaGapPct(window)` — 두 규약의 판정이 갈릴 수 있는 띠(%) | `lib/scan.ts:638-641` |
| `toSampleSigma(row, window)` | `lib/scan.ts:656-677` |
| `mrRowToSampleSigma(row, window)` | `lib/scan.ts:680-683` |

**거는 자리 둘** (창이 어디서 오는지가 다르다):

- 보드 — `app/(shell)/scan/_data.ts::mrBoard()`: 창은 응답의 `params.window` 하나.
- 계획 — `lib/mrplan.ts::readMrPlan()`: 창이 **줄마다 다르다**(`cond.lookback`) ⇒ 줄마다 옮긴다.

**옮기지 않은 것 — 치는 문턱** (`triggers[]` · `state` · 계획의 `levels[]` 진입·청산·손절).
그것은 **엔진이 체결을 판정한 선**이고, 조용히 옮기면 화면이 권하는 레벨과 그 계열의 백테스트
진입이 다른 자리를 가리킨다(`v2:mrplan.py:35-39` 가 「밴드를 여기서 다시 재지 않는다」라고
적은 그 자리 · D4 의 「엔진 입력은 그대로」와 같은 규율).

⇒ **그래서 한 줄 안에 두 규약이 산다. 숨기지 않고 글자로 적었다** — `상태`·`닿은 문턱` 열의
tooltip 이 「엔진 모집단 σ 그대로」와 **갈릴 수 있는 띠의 폭**(`sigmaGapPct`)을 수로 적는다.

**회귀 시험** — `apps/web/lib/sigma.test.ts` (8건) + 고정본 `apps/web/lib/__fixtures__/bss3y-sigma.json`
(실측 BSS-3Y **1,683봉** · `:8200 /api/mr/strategy?id=BSS-3Y` · 수를 한 자도 고치지 않았다).
단언 넷:
① 고정본의 엔진 z 가 **정말 모집단 σ** 다(1,624봉 전수, 4자리 일치) —
② 옮기기 전 **문턱 반대편에 서는 봉이 실제로 있다**(`> 0`; 실측 6개) —
③ 옮긴 뒤 보드 z 와 RV 규약 z 가 **전 봉에서 같은 쪽**이다(비교 1,623봉 · 어긋남 **0**) —
④ 띠 폭이 창마다 맞는다(20→2.5978% · 60→0.8439% · 120→0.4193% · 252→0.1990%) · 창이 안 서면 `null`.

### D3 — 보드 vs 계획: 창을 **합치지 않고** 라벨이 창을 진다

- 창이 하나인 화면: `bandStatLabel('z', w, k)` → **`z (20일 · 2.0σ · 표본)`** (`lib/scan.ts:694-696`).
  `scan/mr/page.tsx:39-48` 이 `params.window`·`params.k` 를 표에 넘기고, 열 정의가 상수에서
  **함수**(`mrColumns(window, k)`)로 바뀌었다(`RvTables.tsx:243`).
- 창이 줄마다 다른 화면(계획): 머리는 `bandStatLabelPerRow` → **`z (계열별 창·밴드 · 표본)`**,
  **줄별 창·밴드는 칸의 tooltip** 이 진다(`plan/page.tsx:120-131`·`:171-180` · 도우미 `rowBandHelp`).
- **「통합 감시」가 어느 판인지 적는다** — `plan/page.tsx:236-240`:
  「계열별 격자 밴드 위에서 센 수 — 보드의 고정 밴드판과 다른 수다」.
  ⚠ 보드의 `20일 · 2.0σ` 를 **글자로 적지 않았다** — 그 수는 이 화면의 payload 에 없고,
  적으면 D5 가 금지한 「상수로 적힌 조건」이 된다.
- 보드 패널 출처 줄도 규약을 적는다(`scan/mr/page.tsx:44`): `창 20일 · 밴드 2.0σ · z·%B 표본 σ · 밴드·상태는 엔진 모집단 σ · 25행`.

### D4 — 비용: 단위와 기준을 같이 적는다

- `costLabel(value, basis, {slopePxPerBp})` → `apps/web/lib/format.ts:400-461`.
  셋을 **bp 왕복** 한 자로 옮기고 원 기준을 괄호로 남긴다. **엔진 입력은 한 자도 안 바꿨다.**
- ★ **틱 → bp 는 계열을 알아야 한다** — 국채선물 틱(가격 0.01)이 몇 bp 인지는 그 종목의 기울기이고
  만기마다 다르다(3년 ≈ 2.77 · 10년 ≈ 7.93 — `scan_ta.json` 의 `md`). 기울기를 **안 주면 틱 그대로**
  적는다 — 지어낸 환산을 숫자처럼 보이게 하지 않는다.
- 거는 자리 둘(화면에 비용이 서는 전부): `plan/page.tsx:114-119` 메타줄 →
  **`비용 1.00bp 왕복 (거래 한 번 0.50bp)`** · `plan/page.tsx:356-359` 1위 꼬리 → 같은 꼴.
- ⚠ **슬리브 화면은 비용을 안 적는다**(기준 커밋에서도 그렇다) ⇒ 틱 기준이 **화면에 서는 자리가 없다.**
  `costLabel` 의 틱 갈래는 그 자리가 생길 때를 위해 지어 두고 시험으로 덮지 않았다 — §잔여 위험 ④.

### D5 — Calmar 공개 (고르는 로직은 **이 패스에서 안 바꿨다**)

1. **진입·청산·손절 라벨이 계열별 파라미터를 읽는다** — 기준 커밋에서 **이미 그랬다**
   (`plan/page.tsx:225@ddfb5d7` = `조건 lb ${top.cond.lookback} · 진입 ${top.cond.entryZ}σ …`).
   확인하고 **그대로 두었다.** 대신 내가 D3 에서 넣으려던 `'20일 · 2.0σ'` 상수를 스스로 발견해
   **지웠다**(위 D3 ⚠) — 그 한 줄이 이 조항을 어겼을 자리였다.
2. **1년 손익 열 머리** — `plan/page.tsx:181-187`:
   **`1년 손익 (만원) — 인샘플 최적, 144칸 중 1위`**.
   ⚠ **「144」를 글자로 안 적었다** — `top.cond.cells` 를 읽는다(`plan/page.tsx:104`). 격자 구성이
   바뀌면 손으로 적은 수가 조용히 낡는다(`EXPLORE_SPEC` ①의 그 결함). 타입에 `cond.cells` 를 더했다(`lib/mrplan.ts:98-107`).
3. **빠졌던 각주를 열 tooltip 으로 되살렸다** — `PLAN_PNL_FOOTNOTE`(`plan/page.tsx:21-23`):
   「조건을 고른 창과 성과를 잰 창이 **같다**(둘 다 1년). 그래서 이 수는 격자에서 가장 좋았던 칸의
   값이고 **성과가 아니라 선택의 산물**이다. 표본밖 기대값이 아니다.」
   (백엔드가 `v2:mrplan.py:87-91` 에서 「화면 각주가 그 사실을 적는다」라 적어 뒀는데 이관에서 빠져 있었다.)
4. **Open questions 항목**은 아래 §열린 물음 ①. **구현하지 않았다.**

---

## Phase C — 검증

### 1. 시험 · 타입 · 린트

```
Test Files  69 passed (69)
      Tests  1137 passed (1137)     ← 기준선 68파일 / 1129건 (+1파일 · +8건 = D2 회귀)
tsc --noEmit : 0 errors
biome check . : Checked 292 files in 95ms. No fixes applied. Found 1 info.
```
`biome` 의 `1 info` 는 **기준 커밋에도 있던** 설정 이관 안내(`biome.jsonc` → `biome migrate`)이고 내 변경과 무관하다.

⛔ **못 돈 검사 하나 — 정직하게 적는다.** `pnpm verify`(게이트 9검사)에서 **`check_scroll.py` 를 이 워크트리에서 못 쟀다.**

- 그 도구는 **`:3177` 을 잰다**(`tools/check_scroll.py:154`) 그리고 그 서버는 **메인 체크아웃을 서빙한다** — 도구 자신이 그 함정을 적어 뒀다(`:150-152` 「워크트리에서 게이트를 돌리면 제 코드가 없는 서버를 재므로 **결과가 뜻이 없다**」). 내가 처음 돌린 게이트가 바로 그것을 쟀고, 거기서 나온 빨강 1칸(`curve/rates@1920x1080` 「가짜 0」)은 **내 변경과 무관하다**(내 코드가 그 서버에 없다).
- 그래서 **제 코드를 서빙하는 서버를 띄우려 했고 실패했다.** 원인은 환경이고 코드가 아니다 — 워크트리의 `node_modules` 가 메인으로 가는 **정션**이라 Turbopack 이 `next/package.json` 을 못 찾는다:
  `Error: Could not find the Next.js package (next/package.json) · Resolved from: …argus-defs-lock/apps/web/app`.
  `next dev`(ENOENT `pages/_app/build-manifest.json`)·`next build`(위 오류)·`next dev --webpack` 셋 다 같은 뿌리다.
- **다시 재는 법**(워크트리에서 진짜 `pnpm install` 을 하거나, 메인 체크아웃에서 이 가지를 꺼내서):
  ```
  cd apps/web && pnpm install          # 정션 대신 제 node_modules
  ARGUS_PROJECT_DIR=… ARGUS_APPS_DIR=… npx next dev --port 3107
  ARGUS_SCROLL_BASE=http://127.0.0.1:3107 python tools/check_scroll.py
  ```
- **남는 위험**은 §잔여 위험 ① 에 올렸다. 내 변경은 열 머리 글자와 tooltip 이라 **줄 높이에 닿지 않는다**(라벨이 길어진 열 넷은 전부 `width` 가 `ch` 로 고정된 열이거나 `sr-num` 머리다) — 그래도 **쟀다고 말하지 않는다.**

### 2. D2 회귀 시험

```
✓ 고정본이 실측이고 비어 있지 않다
✓ ① 엔진 z 는 모집단 σ 다 — 우리가 적은 식과 전 봉이 맞는다
✓ ① 표본 σ 로 재면 다른 수다 — 배수가 정확히 √(w/(w−1))
✓ ② 옮기기 전 — 두 규약이 문턱 반대편에 서는 봉이 실제로 있다 (사건 재현)
✓ ③ 옮긴 뒤 — 보드 z 와 RV 규약 z 가 전 봉에서 같은 쪽이다
✓ ③ 같은 단언을 행 환산기(mrRowToSampleSigma)로도 — 화면이 쓰는 그 길
✓ ④ 남는 틈을 수로 적는다 — |z| ≥ k 와 「밴드 밖」이 갈릴 수 있는 띠
✓ 못 잰 칸은 0 으로 메우지 않는다
 Test Files  1 passed (1)   Tests  8 passed (8)
```

실측 사건 재현 — 창 60 · k 2.0 · 비교 1,623봉:
`밴드 밖` **모집단 σ 193봉 ↔ 표본 σ 187봉** · **문턱 반대편에 선 봉 6개**
(`2022-06-30 −2.0100/−1.9932` · `2022-07-05 −2.0047/−1.9879` · `2023-11-24 +2.0163/+1.9995` ·
`2024-01-05 +2.0010/+1.9842` · `2024-10-30 +2.0020/+1.9853` · `2026-07-22 −2.0074/−1.9906`).

### 3. grep — 맨 낱말이 남았나

**(a) 바른 낱말이 선 자리** — 전부 `lib/format.ts` 한 곳에서 온다:
```
curve/credit/CreditTab.tsx:9,108      curve/curve/Spreads.tsx:20,182
curve/rates/RatesTab.tsx:8,124,170    curve/spreads/SpreadsTab.tsx:15,139,163
macro/decomp/page.tsx:7,103           scan/rv/RvTables.tsx:5,99
scan/ta/page.tsx:5,107                lib/curve.ts:10,397
```

**(b) 남은 맨 낱말 — 코드에**
```
$ grep -rn "'52주 자리'|\"52주 자리\"|>52주 자리|'1년 자리|\"1년 자리|>1년 자리|1년 자리 %" --include=*.tsx --include=*.ts apps/web
  (없다)
```

**(c) 라벨 없는 `z` / `%B` / `비용` — 내가 만진 부품 안**
```
$ grep -rn "header: 'z'|header: '%B'|>z<|>%B<|{signed(params.costBp, 2)}bp" \
    scan/rv/RvTables.tsx scan/mr/page.tsx scan/plan/page.tsx
  (없다)
```

⚠ 남아 있는 「1년 자리」 글자 **여섯**은 전부 **코드가 아니다** — 주석 넷(`curve/credit/page.tsx:11` ·
`curve/rates/page.tsx:17` · `RvTables.tsx:97` 의 왜 갈랐나 · `lib/format.ts:369` 의 정의) ·
시험 이름 하나(`guards/spread-matrix.test.ts:84`) · `lib/ia.ts:138` 은 **고쳤다**(`what` 은 화면에
그려진다 — `app/(shell)/[top]/[sub]/page.tsx:38`).

### 4. 라이브 끝점 — ddof 변경의 **크기**

`GET :8200/api/mr/board` (읽기만 · `asof` BSS·선물·IRS 모두 `2026-11-11` · `params: window 20 · k 2.0` · 25행)
`c = √(19/20) = 0.9746794345` · 밴드 반폭 배수 `1/c = 1.0259783521` (**+2.5978%** — 창 20 이라 가장 큰 경우다)

| 계열 | 수준 | z 전(모집단) | z 후(표본) | Δz | %B 전 | %B 후 | 위밴드 전 | 위밴드 후 | 폭 전 | 폭 후 |
|---|---|---|---|---|---|---|---|---|---|---|
| IRS 2Y-3Y | 2.00 | −1.7000 | **−1.6570** | +0.0430 | 7.6 | **8.7** | 8.6745 | 8.7683 | 7.224 | 7.412 |
| IRS 2Y-5Y | 5.00 | −1.6300 | **−1.5887** | +0.0413 | 9.1 | **10.1** | 16.6474 | 16.8139 | 12.820 | 13.153 |
| IRS 2Y-5Y-10Y | 2.25 | −1.6200 | **−1.5790** | +0.0410 | 9.6 | **10.6** | 11.9547 | 12.0941 | 10.734 | 11.013 |

**안 옮긴 것이 그대로 나가는 것을 같이 확인했다**:
`IRS 2Y-3Y` 상태 `reentry-low 4` · 문턱 `[8.6745, 1.4505]` ·
`IRS 2Y-5Y` 상태 `inside` · 문턱 `[16.6474, 3.8276]` ·
`IRS 2Y-5Y-10Y` 상태 `reentry-low 1` · 문턱 `[11.9547, 1.2203]`.
⇒ 문턱 레벨이 **옮기기 전 위밴드와 같은 수**다(설계대로 — 엔진 밴드 그대로).

### 5. `git status` — 만진 파일만

```
 M apps/web/app/(shell)/curve/credit/CreditTab.tsx
 M apps/web/app/(shell)/curve/curve/Spreads.tsx
 M apps/web/app/(shell)/curve/rates/RatesTab.tsx
 M apps/web/app/(shell)/curve/spreads/SpreadsTab.tsx
 M apps/web/app/(shell)/macro/decomp/page.tsx
 M apps/web/app/(shell)/scan/_data.ts
 M apps/web/app/(shell)/scan/mr/page.tsx
 M apps/web/app/(shell)/scan/plan/page.tsx
 M apps/web/app/(shell)/scan/rv/RvTables.tsx
 M apps/web/app/(shell)/scan/ta/page.tsx
 M apps/web/components/DataTable.tsx
 M apps/web/components/curve/DenseList.tsx
 M apps/web/lib/curve.ts
 M apps/web/lib/format.ts
 M apps/web/lib/ia.ts
 M apps/web/lib/mrplan.ts
 M apps/web/lib/scan.ts
?? apps/web/lib/__fixtures__/
?? apps/web/lib/sigma.test.ts
```
**17 수정 · 2 신규**(시험 하나 + 고정본 하나). 574 삽입 / 125 삭제.

⚠ **하네스가 쓴 파일 둘을 되돌렸다** — `apps/web/next-env.d.ts`(Next 가 재생성) ·
`diag/scroll_audit.json`(게이트의 `check_scroll` 이 기록). 내 변경이 아니라서 `git checkout --` 했다.
⚠ `.next`·`.next-defslock` 빌드 산출물은 지웠다(gitignore 라 목록에 없다).

### merge-risk — 지난 2일 `ui/interface-foundation` 54커밋과 겹치는 파일 **7**

| 파일 | 2일 커밋 | 내 diff | 완화 |
|---|---|---|---|
| `lib/ia.ts` | **5** (`fdf4f3d`·`73ad136`·`c021235`·`0f6ee6a`…) | **1줄**(낱말 하나) | 가장 뜨거운 파일 — 한 낱말만 바꿨다 |
| `curve/credit/CreditTab.tsx` | 3 (`1cdddaf`·`2a91b48`·`66cbb02`) | 2줄 | 라벨 한 줄 + import |
| `components/DataTable.tsx` | 2 (`2a91b48`·`3146dec`) | +13줄 | 타입에 한 필드, `<th>` 에 한 속성 |
| `macro/decomp/page.tsx` | 1 (`83f3956`) | 3줄 | |
| `scan/_data.ts` | 1 (`ad5cf03`) | +28줄 | `mrBoard()` 가 `async` 가 됐다 — 호출부는 이미 `await` |
| `scan/ta/page.tsx` | 1 (`ad5cf03`) | 4줄 | |
| `lib/format.ts` | 1 (`9a36a88`) | +100줄 **전부 파일 끝에 덧붙임** | 충돌 면이 사실상 없다 |

겹치지 않는 것 열하나는 그대로 두었다.

---

## 잔여 위험

① ★★★ **브라우저 렌더·창 스크롤을 못 쟀다.** 시험·타입·린트는 초록이지만 `check_scroll` 과
눈 확인이 **빠졌다**(Phase C 1 의 그 까닭 — 워크트리 정션 + Turbopack). 내가 늘린 것은 열 머리
글자뿐이고 폭이 `ch` 로 고정된 열이 대부분이지만, **「길어진 머리가 줄을 한 줄 더 밀지」는 안 쟀다.**
머지 전에 메인에서 한 번 재야 한다. 특히 계획면 1년 손익 머리가 길다(`1년 손익 (만원) — 인샘플 최적, 144칸 중 1위`).

② ★★★ **σ 를 Argus 에서만 옮겼으므로 제품 사이가 갈렸다.** 같은 `/api/mr/board`·`/api/mr/plan` 을
읽는 다른 소비자는 **여전히 모집단 σ** 다 — 「ddof 변경에 걸리는 소비자」 전수:

| 소비자 | 자리 | 무엇을 읽나 |
|---|---|---|
| v2 자신의 MR 화면 | `sauron-v2/src/mr/api.ts:57,59,112,113` · `src/mr/MrPage.tsx` | `z`·`pctB` 를 **그대로** 그린다 ⇒ **같은 날 같은 계열이 Argus 와 다른 z 를 적는다** |
| v2 PM/페이퍼 레인 | `sauron-v2/src/pm/api.ts:317-319` | 계획의 `z`·진입일 z |
| v2 터미널 셸 | `sauron-v2/src/terminal/useTermData.ts:8,87` | 보드 행 |
| **텔레그램 아침 브리프** | `imx-brief/brief/rv.py:5,11-15,117,195` | `/api/mr/plan` 의 z — **그리고 이미 「두 z 는 같은 자가 아니다」를 적어 두고 `z(비율)` 로 라벨을 가르고 있다.** 채널로 나가는 수다 |
| **`desk`** | `desk/src/lib/windows.ts:57-72` | ★ **제 z·%B 를 따로 셈한다**(모집단 σ + 이력 min-max %B) ⇒ **넷째 규약** (Drift D-6) |
| `kbond` | `kbond/kbond_api.py:370` | 성능 주석뿐 — **소비자 아니다** |

⇒ **오너 결정이 필요하다**: ㉮ `v2:mr.py::_bands` 를 표본 σ 로 옮기고 엔진 재현 계약을 다시 보나,
㉯ Argus 만 옮긴 채로 두고 **제품 간 차이를 문서로 못 박나**. 지금 코드는 ㉯ 이고 그 사실이
`lib/scan.ts` 머리에 적혀 있다.

③ **한 줄 안에 두 규약이 산다** — `z`·`%B`·밴드는 표본 σ, `상태`·`닿은 문턱`은 엔진 모집단 σ.
`|z| ≥ k` 와 「밴드 밖」이 **창 20 에서 2.60% · 60 에서 0.84% 폭의 얇은 구간**에서 갈릴 수 있다.
tooltip 이 그 수를 적지만 **결함을 없앤 것이 아니라 공개한 것**이다. 없애려면 `state` 를
history 로 다시 세워야 하는데 계획 덤프에 `history` 가 **없다**(`mr_plan.json` 행 키 전수 확인) ⇒
그 길은 덤프 변경이 먼저다.

④ **`costLabel` 의 틱 갈래는 화면에 서는 자리가 없다** — 슬리브가 비용을 안 적기 때문이다.
시험으로 안 덮었고(쓰이지 않는 분기), 쓰기 시작할 때 기울기 인자(`slopePxPerBp`)를 **반드시**
줘야 한다. 안 주면 틱 그대로 적는다(지어내지 않는다).

⑤ **「유지」(Phase A 11번)는 안 고쳤다** — D1~D5 목록 밖이다. 슬리브의 추세 표 「유지」가
합성이 아니라 **룩백 20 하나**의 연속일인데 화면이 그 사실을 안 적는다(`v2:sleeve.py:172-173`).
다음 패스 후보.

⑥ **계획 쪽 덤프가 기준 커밋에서 2일 낡았다**(`generated 2026-11-10T12:43`). 내 환산은 줄의
`cond.lookback` 을 읽으므로 덤프가 갱신돼도 맞지만, **보고서의 계획 쪽 수는 그 덤프의 것**이다.

⑦ **`lib/registry.json` 으로 안 내렸다.** 백분위 두 낱말은 지금 `lib/format.ts`(TS)에 있다 —
파이썬 브리프는 TS 를 import 할 수 없다(CLAUDE.md §값 하나의 정의). 브리프가 이 두 수를
**아직 글자로 안 적어서** 미뤘다. 적기 시작하면 `registry.json` + `tools/registry.py` 로 내려야 한다.

---

## 열린 물음 (구현하지 않았다)

① ★★★ **Calmar 규율이 두 자리에서 반대다.**
- `apps/web/lib/scan.ts:30-32@ddfb5d7` — 「Calmar 는 **평가에 쓰고 선택에는 쓰지 않는다** — MDD 가
  분모라 낙폭이 운 좋게 작았던 후보가 1등이 된다」. 그래서 프런트에 Calmar 정렬 함수를 두지 않는다.
  근거 `res:ktb-macro-ta/refine.py:131` §②.
- `v2:mrplan.py:76@ddfb5d7` — `PLAN_RANK_KEY = 'calmar'` 가 **144칸을 고른다**. 근거
  [OWNER 2026-10-15] 「이제 우선순위는 PnL과 MDD야」 + 2026-10-15 전수조사(1년 창에서 채택된
  조건의 6/25 가 사건 하나 위에 서 있어 CDaR 도 사실상 단일관측).
- **오너는 `scan.ts` 쪽으로 기운다** — 고정 규칙 기준선 + **워크포워드 OOS**. 그러려면
  `GRID_SPAN`(`v2:mrplan.py:92`)을 채점 창과 **분리**해야 하고(지금은 둘이 같아서 1년 손익이
  선택의 산물이다), 그건 **파라미터 고르는 로직**이라 이 패스의 범위 밖이다.
- 이 패스가 한 것은 **공개**뿐이다(D5): 열 머리가 「인샘플 최적, N칸 중 1위」라 적고 tooltip 이
  까닭을 적는다.

② `/api/rv/dts` 오기 한 줄(`lib/ia.ts:154`) — 지시대로 **안 고쳤다**. 고칠 값은 `/api/lab/creditdts`.

③ Phase A 2번(`mid_rank_pct`)과 7번(`breakevenCostBp`)은 **UI 노출이 0** 이라 라벨로 할 일이 없다.
그 양들을 화면에 올리는 날 **같은 규율을 적용해야 한다**(`EXPLORE_SPEC` ⑥ 의 그 목록).

---

## 커밋

가지 `defs-lock` 에 한 커밋. **머지하지 않았다.**
