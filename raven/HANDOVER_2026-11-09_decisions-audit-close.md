# 인계 — 나라 수 가드 세 후속 + 2026-11-04 결정 다섯 job 전부 닫음 (2026-11-09)

가지 `ui/interface-foundation`. **원격 없음 · 푸시 안 함.** 이 문서와 리포만 있으면 된다.

**끝났다는 뜻**: 아래 두 묶음(derived-count 가드 세 후속, 2026-11-04 결정 job 1~5)
**전부** 닫혔다. 열린 것은 §6 하나뿐 — 호주 재포함 여부, 오너가 "일단 빼고 간다"로
답해 **그 자체로 닫혔다**(재작업 없음).

⚠ **날짜 라벨이 어긋나 있다.** 커밋 메시지는 전부 "job3/4/5 2026-11-06"이라 적었는데
실제 커밋 시각은 **2026-11-09**다(세션이 그만큼 길었다 — 작업은 11-06에 시작해
11-09에 끝났다). 커밋 메시지 안의 날짜를 신뢰하지 말고 `git log --format="%ai"` 를 봐라.

---

## 0. 지금 상태

```
tsc --noEmit       0줄
vitest run         52/52 파일 · 1037/1037 통과
tools/gate.py       초록 (허용 0건)
pnpm build          통과
git status          깨끗함 (예약 덤프는 전부 따로 커밋했다)
```

최근 커밋(최신 → 과거, 이 인계가 닫는 범위만):

| 커밋 | 무엇 |
|---|---|
| `b05e964` | 덤프(세션 중 돈 예약 Argus-dump) |
| `b5e37de` | **job5** negatives — `accounting()` 삭제 → `signed()`, 164개 호출부 |
| `a16c823` | **job4** PCA 셈 자리 문서 정정 (STATE.md·CLAUDE.md) |
| `2453070` | 덤프 |
| `22e345a` | **job3** 8개 은퇴 + 4개 라우트 변경 + `ia.ts` 10×24 재수 |
| `e780ffb` | **job2** 2026-11-04 결정 원장 전수 재대조 |
| `42ba214` | `--no-verify` 금지 + koNum.ts 제외 기록 + 허용목록 재분류 정정 |
| `87c74a1` | 덤프 격리 — 섞인 스테이지를 커밋 시점에 막는 pre-commit 훅 |
| `0d7c33f` | 덤프 |
| `27b045c` | **job1(나라 수 가드)** 범위 자동 포함 + 횟수 기반 허용목록 |

**job1(호주 측정)은 커밋이 없다** — 측정만 하고 보고했을 뿐, `COUNTRIES`·
`macro/dash/page.tsx:29`·`:133` 전부 미착수 그대로다(§6).

---

## 1. 묶음 A — 나라·지표 수 가드, 세 후속 (커밋 `27b045c`·`42ba214`)

오너가 짚은 세 가지:
1. **범위**: `SCOPE` 가 손으로 적은 10개 파일 목록이었다 → `FLOOR`(같은 10개, 바닥) ∪
   `app/`·`lib/` 아래 `flag`·`econCols`·`koNum` 을 import 하는 파일 자동 스캔으로 바꿨다.
   지금은 합집합 = 바닥(새로 찾은 파일 0개) — 자동 스캔은 **보험**이다.
2. **허용목록**: 17개 항목이 전부 `file:line` 으로 적혀 있었다(줄이 밀리면 허용이
   따라 밀리는 결함 + 같은 문단에 문구가 하나 더 와도 못 보는 더 나쁜 결함) →
   `(파일, 정확한 매치 글자) → 허용 횟수` 로 바꿨다. `six`/`history`/`thirdparty`/
   `other` 넷으로 분류(5/9/2/2). 플랜트로 "이미 허용된 문구가 한 번 더" 케이스를
   증명(sha256 바이트 복구 확인).
3. **덤프 격리**: 예약 덤프가 세션 중 돌아 코드 커밋에 데이터가 섞이는 사고가 이
   세션에서 **두 번** 났다(`1cff484` 류). `git worktree` 안과 `pre-commit` 훅 안 중
   **훅을 골랐다** — 덤프와 :3178 프로덕션이 둘 다 `apps/web` 를 작업 디렉터리로
   물리적으로 공유해서, worktree 로 떼면 덤프가 라이브 화면에 안 닿는다. 훅은
   `tools/check_commit_scope.py` + `.git/hooks/pre-commit` — **새 clone 마다
   `python tools/check_commit_scope.py --install` 로 다시 걸어야 한다**(`.git/hooks`
   는 버전관리 밖). `--no-verify` 로 건너뛰지 않는다(CLAUDE.md·DECISIONS.md 에 적음).

---

## 2. 묶음 B — 2026-11-04 결정 원장의 다섯 job (전부 닫힘)

오너가 "11-04 에 결정된 게 흩어져 있고 두 번 다시 안 적용된 게 있더라" 로 시작한
감사. **job1(측정) 하나만 빼고 나머지 넷은 전부 적용까지 끝냈다.**

### job1 — 호주, **측정만, 미적용**
13칸 중 **6칸만** 찬다(명목GDP·정책금리·국채10년·정부부채·경상수지·인구). 나머지
7칸(GDP 전기/전년·물가·근원·소매·산업생산·실업률)은 이 PC 의 원천에 없다.
`scripts/dump_macro_econ.py::build()` 를 메모리에서만 호주 한 줄 더해 **직접 재실행**해
확인했다(기존 주석의 6/13 과 일치) — 파일은 안 건드렸다. **오너 답: 제외 유지.**
`lib/flag.ts::COUNTRIES`·`macro/dash/page.tsx:29` 주석·`:133` 문자열 **셋 다 그대로**다.

### job2 — 2026-11-04 결정 원장, 전수 재대조 (커밋 `e780ffb`)
기존 원장이 CLAUDE.md 두 표 + CURVE_SECTION_DIAG.md 일부만 돌아 **~25행**이었다.
`HANDOVER_2026-11-04_brief_curve.md`·`HANDOVER_2026-11-04_curve_guards.md` 와
인라인 `[OWNER 2026-11-04]` 주석 **118곳**(추정 ~60의 두 배)을 전부 대조해 **11줄**을
더하고 **버그 하나**를 고쳤다 — 기존 원장이 오너의 "KDB shows 특은채" 인용 바로
뒤에 "뒤집어 KDB 는 산금채 AAA" 라고 반대로 적어 뒀다. 코드(`lib/sectors.ts`)
대조 결과 **특은채가 맞다**.

### job3 — 8개 은퇴 + 4개 라우트 변경 + `ia.ts` 10×24 (커밋 `22e345a`)
**은퇴 8개**(디렉터리·`ia.ts` 항목·죽은 import·유일 소비자였던 lib 헬퍼까지 삭제):
`quotes/{feed,bonds,fills}` · `flow/{intraday,offshore}` · `news/sentiment` ·
`equities/soon` · `ai/soon`. 대신할 라우트가 없어 **404**(되보내지 않는다 — kbond
백엔드 자체가 은퇴했거나 지어낸 화면이라 되보낼 곳이 없다).

**라우트 변경 4개**:
- `risk/loss` nav 에서 뺌. `/curve/rates` 로 307 — VaR·헤지(`lossRows`·`hedgeRows`)는
  **2026-11-04 에 이미** 거기서 같은 함수를 부르고 있었다(이 라우트가 중복이었다).
  `lib/risk.ts` 계산과 `app/api/risk/route.ts` 는 안 건드렸다(브리프·봇이 먹는다).
- PCA 분해 세 패널(`FactorPanels.tsx`)을 `risk/loss` → `scan/rv` 로 **파일 이동**
  (셈·import 그대로, 마운트되는 화면만 바뀜).
- `위험` 탭 → **Scenario**, `risk/paper` 하나만 남음.
- `cal/{events,auction,policy}` 세 라우트 → `cal/events` 하나. 입찰 예정·정책
  회의는 주 격자에 **칩**으로(`lib/calendar.ts::withCalExtras`, `EconDay.extra`) —
  `EconCard` 를 재사용하지 않은 게 설계의 핵심이다: 실제·컨센서스·전기가 **구조적으로
  없는** 사건에 그 셋을 null 로 채우면 "아직 못 쟀다"로 읽혀 거짓말이 된다. 깊은
  역사(경쟁입찰 결과·통안·RP·미 재무부·정책금리·FedWatch·결정 이력·FOMC 세부·
  가이던스)는 격자 아래 패널로 그대로 옮겼다 — 지운 정보 없음.

`ia.ts` 머리말의 화면 수가 **두 번 낡아 있었다**: 1판 "39"(디스크 38) → 2판
"13×36"(그 시점 실제는 13×35, 하위만 하나 낡음) → 지금 **10×24**(실측 코드로 확인,
CLAUDE.md 도 맞췄다).

**명시적으로 안 건드린 것**: `app/api/kbond/*` 와 `lib/kbond.ts::KBOND_BFF` 는 이제
소비자가 없지만 job3 가 이름으로 지정한 범위(디렉터리·`ia.ts`·lib 헬퍼) 밖이라
안 지웠다. API 경계를 지우는 것은 더 큰 결정이라 **다음 세션이 별도로 묻는다.**

### job4 — PCA 셈 자리 문서 정정 (커밋 `a16c823`)
STATE.md·CLAUDE.md 가 "PCA 를 `:8200` 이 덤프 시각에 셈한다"고 적고 있었는데 틀렸다.
`scripts/dump_risk_factor.py:115::pca()` 가 numpy 로 **로컬에서** 셈한다. `:8200`
의 `/api/surface3d` 는 **수준(레벨)만** 준다. 문서만 고쳤다.

### job5 — negatives, `accounting()` 삭제 (커밋 `b5e37de`)
`docs/DECISIONS.md` 의 "38개 호출부" 추정이 **틀렸다** — `grep` 으로 재서 보니
**164개(29개 파일)**. `lib/format.ts::accounting()`(음수 → 괄호)을 지우고
`signed()`(음수 → 빼기표)로 바꿔 한 판에 전환. `bp()`·`eokman()` 은 내부에서 그
함수를 불러 **이름은 안 바뀌어도 출력이 바뀐다**. `DataTable.tsx` 의
`DataNumFormat = 'accounting' | 'level'` **태그 이름은 일부러 안 바꿨다**(호출부
수백 곳이 그 글자를 쓴다 — 태그는 "기본 서식"이라는 뜻만 남고 음수 괄호라는 뜻은
없어졌다).

**찾아낸 load-bearing parens 자리**: `guards/spread-matrix.test.ts` 에 "리포
정본은 그대로 괄호다" 시험이 **정확히 이 변경을 막으려고** 2026-11-04 에 지어져
있었다. 지금은 뒤집어 `curve/curve/Matrix.tsx` 의 로컬 `bpMinus()` 와 `signed()`/
`bp()` 가 **일치하는지**를 지키는 시험으로 바꿨다.

`docs/RULE_CHANGES.md` 에 기대 차이를 **먼저** 적고 실측으로 맞췄다: 음수 표기로만
바뀐 칸 **113개**(덤프 `b1078994f42d5eb2` 고정, 자료는 안 바뀜). 같은 두 실측
사이에 **72개가 더** 바뀌었는데 음수 표기와 무관한 **값 드리프트**였다(`curve/rates`·
`today/home` 등, 측정 사이 시계가 흘러 실제로 움직인 수) — `measure/live_screens.json`
을 job3 에서 지우면서 그 화면들의 변동성 선언도 같이 빠져 "흔들린다고 선언된 수 4"
보다 실제 흔들리는 수가 많다. **이것도 다음 세션에 넘긴다**(§5).

---

## 3. 이번 묶음에서 나온 일반 규칙 (CLAUDE.md·DECISIONS.md 에 이미 반영됨)

- **pre-commit 훅을 `--no-verify` 로 건너뛰지 않는다.** 막히면 커밋을 쪼갠다.
- **새 clone 은 `python tools/check_commit_scope.py --install` 이 필요하다.**
- **라우트 은퇴는 둘 중 하나다**: 같은 제품 안에서 내용이 다른 곳으로 옮겨 갔으면
  307 로 되보낸다(옛 주소를 404 로 만들지 않는다). 대신할 곳이 **없는** 은퇴(백엔드
  자체가 없어짐, 애초에 지어낸 화면)는 404 로 둔다 — 되보내는 게 오히려 거짓말이다.
- **셈이 구조적으로 없는 사건을 기존 카드 타입에 억지로 끼우지 않는다.** "못 쟀다"
  (null)와 "그 칸 자체가 없다"는 다른 사실이고, 같은 모양으로 적으면 거짓말이 된다
  (`cal/events` 의 `EconDay.extra` 가 그 예).
- **"N개 호출부"·"N× M 화면" 같은 손으로 적은 수는 세션이 길어질수록 낡는다.** 이번에
  "38개"(실제 164)·"13×36"(실제 13×35, 그다음 10×24) 둘 다 틀려 있었다. **적기 전에
  `grep -c` 로 세라.**

---

## 4. 측정 산출물 (일회성, 지웠음)

job5 의 기대 차이를 실측하려고 `diag/numbers_before_negatives.json`·
`numbers_after_negatives.json` 을 떴다가 **다 쓰고 지웠다** — 이름에 `base`가 아닌
`before_negatives`/`after_negatives` 가 들어간 일회성 비교용이었다. 영구 기준선이
필요하면 다시 떠라(`python apps/web/measure/numbers.py --tag <이름>`).

---

## 5. 다음 세션이 볼 것 — 순서 없음, 오너가 고른다

1. **호주 재검토 트리거** — 새 원천(RBA/ABS)이 들어오면 §2 job1 을 다시 본다.
   지금은 **닫힘**, 재작업 불필요.
2. **`app/api/kbond/*` 정리 여부** — job3 가 고의로 안 건드렸다. 지우거나,
   살려 둘 다른 소비자가 생기지 않는 한 영구히 죽은 코드다.
3. **`measure/live_screens.json` 재구축** — job3 가 지웠다(quotes 은퇴로 선언 내용이
   비어서). 그런데 `curve/rates`·`today/home` 등 **다른** 화면이 실측에서 흔들리는
   게 잡혔다(job5 §2, 72칸). 그 화면들이 진짜 라이브 원천을 물고 있는지 확인하고,
   맞으면 새 선언 파일을 만든다.
4. **Curve 탭 마이그레이션** — 이 리포 더 이전 인계문들이 "다음 세션은 커브 탭
   하나"라고 적어 뒀다. 이번 세션은 그 대신 derived-count 가드 + 2026-11-04
   감사를 했다. **아직 시작 안 함.**
5. **`REVIEW_FINDINGS.md`** — 외부 리뷰 텍스트를 오너가 아직 안 줬다. **건드리지
   않는다**(오너가 텍스트를 줄 때까지).
6. **`accounting`/`cv*` 서식기 중복** — job5 가 `signed()` 와 `fixed()`/`cv*` 가
   이제 **같은 규약(빼기표)을 두 벌로 짠 것**이라고 적어 뒀다(`lib/format.ts`
   머리말). 합칠지는 **오너 결정**(이미 `CURVE_SECTION_DIAG.md` 에 적힌 미결 사항).
7. **`curve/curve/Matrix.tsx::bpMinus()` 를 `signed()` 로 흡수할지** — 같은 종류의
   중복, 같은 오너 결정 대기.

## 6. 안 한 것 · 안 건드린 것

- **푸시 안 했다.** 원격이 없다 — `master` 는 여전히 뒤처진 가지다.
- `:3177` dev 서버 살아 있다. 안 죽였다.
- `app/api/kbond/*`·`lib/kbond.ts`·`scripts/dump_fills.py`·`scripts/dump_flow_intraday.py`
  ·`scripts/dump_flow_offshore.py` 등 **은퇴한 화면의 덤프 스크립트 자체**는 안
  건드렸다 — 예약작업이 그대로 돌고 아무도 안 읽는 JSON 을 계속 쓴다(이번 세션
  중에도 `flow_intraday.json` 이 갱신되는 것을 실측했다). 지울지는 §5-2 와 같은
  층의 결정이다.
