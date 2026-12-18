# 인계 — ① `defs-lock` 가지 닫기 · ② 차트 툴팁·끝 라벨 패스 (2026-11-12)

커브 탭이 끝난 세션이 읽는다. **먼저 `PROMPT_next_2026-11-12_cal-tabs.md` §3** 을 읽고 거기 적힌
`:3179` 서버를 세운다 — 이 문서의 ①과 ②가 **둘 다 그 서버를 쓴다.** 순서는 §4.

| | |
|---|---|
| defs-lock 가지 | `defs-lock` @ `37784e0` · 기준 `ddfb5d7` · 워크트리 `02_apps/argus-defs-lock` · **머지 안 함 — §0 ② 로 머지 허락 떨어짐** |
| 그 원장 | `argus-defs-lock/DEFS_LOCK_REPORT.md` (Phase A 13항목 · Drift 6 · 결정 5 · 잔여 위험 7) |
| 진단서 | 메인 루트 `EXPLORE_SPEC.md` (미추적 · 1,507줄) — Step 3 만 읽으면 된다 |

---

## 0. ★★★ 오너 결정 넷 — 2026-11-12 받음. **다시 묻지 마라**

| # | 물음 | 결정 | 뜻 |
|---|---|---|---|
| ① | PCA 로딩·분해의 집 | **커브 섹션으로** | 탐색에서 뺀다. 입력이 IRS 커브라 원천상 거기. 커브엔 PCA 가 없어 중복 0 |
| ② | σ(ddof) 범위 | **Argus 만, 지금 상태로 머지** | `defs-lock` 은 §1.2 가 초록이면 **바로 머지**. v2 `mr.py::_bands` 는 **안 건드린다**(다음 패스). 제품 간 차이는 `lib/scan.ts` 머리·`DEFS_LOCK_REPORT` §잔여 ② 에 적힌 대로 두고, `imx-brief/brief/rv.py` 에 「Argus 는 표본 σ」 한 줄 주석만 |
| ③ | 「4탭」의 뜻 | **상단 4 × 안쪽 패널 전환** | 상단 탭 넷(RV · MR · Momentum · Rule Test), 각 탭 안에서 2~3 패널 **전환 또는 상자 안 스크롤**. **창 스크롤 0 유지.** 패널 부품은 지금 것 그대로 — 조합만 바꾼다. 내용은 안 지운다 |
| ④ | Calmar 선택 규칙 | **지금은 공개만, 결정은 미룬다** | D5 의 「인샘플 최적, N칸 중 1위」로 끝. `GRID_SPAN`·`PLAN_RANK_KEY` 안 건드린다 |

⑤ `EXPLORE_SPEC` ⑥(안 읽히는 양 60여 개)은 **안 물었다** — 4탭 접기는 「화면 지우기」라 그 양들을 안 건드린다. 접은 뒤 따로.

---

## 1. `defs-lock` — 끝났고 **하나만** 못 쟀다

### 1.1 무엇을 했나 (한 줄씩)
- **D1** 백분위 두 통계의 낱말을 갈랐다 — 랭크 백분위 「52주 순위%」 / min-max 「1년 범위 위치」.
  낱말·정의는 **`lib/format.ts` 한 곳**(`RANK_PCT_WORD`·`RANGE_POS_WORD` + `_DEF`). 라벨 자리 **여덟** 교체.
  tooltip 배관: `DataTable.help` · `DenseList.help` (각 `<th title>`).
- **D2** MR 의 z·%B 를 **표본 σ(ddof=1)** 로 — Argus 창구(`scan/_data.ts::mrBoard` · `lib/mrplan.ts::readMrPlan`)에서
  닫힌 식으로 환산. `triggers`·`state`·`levels` 는 **안 옮겼다**(엔진이 체결 판정한 선). 회귀 `lib/sigma.test.ts` 8건 +
  실측 고정본 BSS-3Y 1,683봉.
- **D3** `z (20일 · 2.0σ · 표본)` ↔ `z (계열별 창·밴드 · 표본)`. 통합 감시가 어느 판인지 적음.
- **D4** `lib/format.ts::costLabel()` — 비용 셋을 bp 왕복으로, 원 기준 괄호. 엔진 입력 불변.
- **D5** 1년 손익 머리 = 「인샘플 최적, N칸 중 1위」(N 은 `cond.cells` — 글자 아님) + 빠졌던 각주 tooltip 복원.

검증: vitest 69/1137 초록(기준 68/1129) · tsc 0 · biome 0.

### 1.2 ⛔ 못 쟀다 — **`check_scroll` + 눈 확인**
워크트리의 `node_modules` 를 메인으로 가는 **정션**으로 걸어서 Turbopack 이 `next/package.json` 을 못 찾았다
(dev·build·`--webpack` 셋 다). 정션은 **지웠다**(메인 무사 — `rmdir` 로 링크만). 그래서 이 가지는 **브라우저에서
한 번도 안 떴다.**

**이 세션이 할 일 (cal-tabs §3① 서버에 같이 올려서):**
```
git -C 02_apps/argus checkout defs-lock          # 또는 워크트리에서 pnpm install 뒤 같은 명령
ARGUS_DIST=.next-check npx next dev --port 3179  # cal-tabs §3① 그대로 — :3177 은 죽이지 마라
ARGUS_SCROLL_BASE=http://127.0.0.1:3179 python tools/check_scroll.py
```
**눈으로 볼 자리 하나**: `/scan/plan` 괴리도 순위표의 **1년 손익 열 머리**가 길어졌다
(`1년 손익 (만원) — 인샘플 최적, 144칸 중 1위`). 줄을 한 줄 더 밀면 거기서 난다. 밀리면 머리를
`1년 손익 (만원)` 으로 줄이고 나머지를 tooltip(`PLAN_PNL_FOOTNOTE`)에만 둔다 — **D5 의 뜻은 tooltip 이 지킨다.**

그 외 `/scan/mr` · `/scan/rv` · `/scan/ta` · `/curve/{credit,rates,spreads,curve}` · `/macro/decomp` 가
200 이고 열 머리 글자가 바뀐 것만 확인하면 된다. 수는 안 바뀌었다(σ 환산만 — 아래 1.3).

### 1.3 결정은 났다 (§0 ②·④) — 이 세션이 할 일은 둘
- §1.2 가 초록이면 **`defs-lock` 을 `ui/interface-foundation` 에 머지한다**(`--no-ff`, 커밋 메시지에 §0 ② 인용).
  충돌 나는 파일은 일곱(`DEFS_LOCK_REPORT` §merge-risk) — 제일 뜨거운 `lib/ia.ts` 는 내 diff 가 **한 낱말**이다.
- `imx-brief/brief/rv.py` 머리에 한 줄: 「Argus `/scan/mr`·`/scan/plan` 의 z·%B 는 **표본 σ(ddof=1)** 로 환산한 수다 —
  이 브리프가 읽는 `/api/mr/plan` 원값(모집단 σ)과 `√(w/(w−1))` 배 다르다. 결정 2026-11-12 §0 ②.」
  **다른 리포다** — 그 레인 규율(원격 없음·`--only`)대로 한 줄만 커밋.

---

## 2. `:3177` 500 — 로그에 원인이 있다 (cal-tabs §3② 보정)

`apps/web/.next/dev/logs/next-development.log` 174회:
```
./apps/web/app/globals.css:607:31  Error: Parsing CSS source code failed
  606 |   .w-\[<NUL>wK\1f <NUL>wjR…\] {       ← Tailwind 가 **생성한** 유틸, 값이 바이너리
> 607 |     width: <NUL>wK…;
  609 |   .w-\[min\(92vw\,1100px\)\] {        ← Sheet.tsx:68 의 진짜 클래스
```
- **「디스크는 멀쩡」이 맞다** — 607행은 소스가 아니라 생성 CSS 다. `globals.css` 를 열어 봐도 없다.
- 타임스탬프 **`00:00:02.314` = 서버 뜬 2초 뒤** ⇒ 기동·컴파일 시점 조건. 요청(Playwright 게이트 등)이 원인이 **아니다.**
- 같은 소스가 `:3179`(`.next-check`)에서 200 이면 차이는 **빌드 디렉터리만** ⇒ **재시작만으론 안 풀릴 수 있다.
  `apps/web/.next` 를 지우고 재시작**이 맞다(오너 몫 · `:3177` 은 상시법).
- 긁힌 파일은 **못 집었다.** `.vitest-cache` 가설(그 안 4파일에 `w-[`+NUL 1,066개)은 Tailwind v4 가 `node_modules`
  를 빼서 **아니다.** 추적 파일 중 NUL 든 23개는 전부 woff2·png·parquet 라 확장자로 걸러진다. 여기까지.

---

## 3. 차트 툴팁 + 끝 라벨 패스 — 명세 (Koyfin 문법 · 작고 전역)

오너가 준 프롬프트의 뼈대는 그대로다. **이 리포에 맞게 자리를 박고, 어긋나는 둘을 고쳤다.**

### 3.1 ⚠ 원 프롬프트와 이 리포가 어긋나는 자리 — **리포가 이긴다**
| 프롬프트 | 리포 실측 | 따를 것 |
|---|---|---|
| 「Pretendard, tabular figures, 11px」 | **Paperlogy 자체 호스팅** — [OWNER 2026-11-02] Pretendard 에서 갈아탔다(`app/layout.tsx:5`). `tnum` 피처가 **없는데 숫자 글립 폭이 원래 전부 같다**(`globals.css:153`) | 서체 지정 안 한다 — `CHART_FONT`(`theme.ts`) 그대로. 11px 은 램프 `--text-label` |
| 「Balyasny 토큰에서 계열색」 | 계열색은 **`--color-series-1..N`**(`globals.css:344~`), 지도는 `components/charts/series.ts::seriesPalette`. Balyasny 색은 `bond_sheet` 것이고 Argus 엔 없다 | `seriesPalette` 만 쓴다. **hex 금지**(`rules/frontend.md`) |
| 「white fill」 | 흰색 hex 없다 | `var(--color-card)` |
| 「4px radius · padding 4px 6px · 6px swatch · 15px center gap」 | 램프: 반지름 4 = `rounded-control` ✓ · 간격 4·6 ✓ · 15px 는 레이아웃 수(토큰 아님) | 그대로 되되 **클래스/토큰으로**, `h-[15px]` 류 날 치수 금지 |
| 대비 ≥ 4.5:1 이면 백색 글자 | `tools/contrast_grid.py` 가 있다 | 그 자로 재서 표를 REPORT 에 |

### 3.2 Phase 0 — 반은 해 뒀다 (나머지는 확인만)
**래퍼 = `components/charts/TimeSeries.tsx`.** 지금 상태(줄은 `ddfb5d7` 기준, 커브 커밋 뒤 ±몇 줄):
- 크로스헤어 `CrosshairMode.Normal` (`:384`) — **가로선이 켜져 있다** → §1 에서 `horzLine.visible=false`.
- 끝 라벨: LWC 내장 `lastValueVisible` 이 **계열마다 다르다** — `:449` false / `:478` **true**. §4 에서 **전부 false** 로 끄고 우리 pill 로.
- 축 포맷터: `unitFormatter(unit, digits)`(`theme.ts`) · `tickMarkFormatter` (`:403`) · `tickSuffix`.
- 단위: `Series.unit?` · 상위 `unit` · `axes[]`(최대 2축, `:195`). **단위를 안 주는 호출부가 있으면** 축 포맷터로 미루어 표에 적는다(프롬프트 §5).
- 기존 툴팁: **없다**(LWC 쪽). `components/charts/ChartTip.tsx` 는 **visx 전용**(`TooltipWithBounds`) — 건드리지 마라, 다른 라이브러리다.
- 계열 토글(범례 칩) = `SeriesPane.tsx`(「표가 곧 범례」) — 숨긴 계열에 bubble 없음은 **여기 상태를 읽는다.**
- 고정 간격 날짜축은 `home/now/NormChart.tsx` 가 들였다 — 그 코드를 래퍼로 올리는 것이 §6.

**인벤토리 씨앗 — `<TimeSeries|<SeriesPane|<CurveChart|<Candles` 를 그리는 파일 24개:**
```
curve/_parts.tsx · curve/curve/CurveRows.tsx · curve/curve/Spreads.tsx
flow/_Board.tsx · flow/intraday/Tiles.tsx · flow/path/PathBoard.tsx · flow/pd/Charts.tsx · flow/series/Picker.tsx
fx/basis · fx/basishist · fx/ccy (page.tsx 셋)
home/now/NormChart.tsx
macro/_parts.tsx · macro/dash/EconTable.tsx · macro/decomp/AcmPanels.tsx · macro/decomp/page.tsx
macro/fomc · macro/moves · macro/policy (page.tsx 셋)
scan/bars/page.tsx · scan/intraday/page.tsx · scan/rv/FactorPanels.tsx
components/charts/SeriesPane.tsx · app/mock/home/page.tsx
```
표 열(route · 부품 · 래퍼 경유? · 계열 수 · y 단위 · 달력 공유? · 지금 hover)은 **이 세션이 채운다** — 나는 열지 않은 파일을 안 적는다.

**범위 밖 — 이유까지 미리:**
| 부품 | 왜 밖인가 |
|---|---|
| `CurveChart.tsx` (`curve/_parts` · `scan/rv/FactorPanels`) | 가로축이 **만기**(`createYieldCurveChart`)라 시계열 아니다. 크로스헤어 날짜 pill 이 뜻이 없다 |
| `Candles.tsx` (`scan/bars` · `scan/intraday`) | OHLC — bubble 이 「값 하나」를 전제한다. 캔들은 네 수 |
| `curve/curve/CurveRows.tsx` | **LWC 직접**(`:17` 「점마다 값 — 2026-11-09 버렸다」). 페이지 파일이고 레이아웃이 걸린다 — 드롭인 아니면 밖 |
| `FitChart.tsx` (브리핑 두 판) | 손수 SVG · 늘어나는 좌표계. 라이브러리 아님 |
| `Scatter` · `DivergingStack` | visx. 툴팁은 `ChartTip` 이 이미 한다 |

**스크린샷 6장 자리**(프롬프트의 이름 → 실제 라우트): `home/now` → `/home/now` · `curve/curve` → `/curve/curve`
(`Spreads.tsx` 의 시계열) · `curve/spreads` → `/curve/spreads` · `flow/daily` → **`/flow/series`**(일별 주체 추이 · 결정
2026-11-10) · `macro/global` → `/macro/global`(`macro/_parts`) · `fx/fx` → **`/fx/ccy`**. `docs/tooltip_pass/before/`.

### 3.3 Phase 1 — 래퍼 안에서 (프롬프트 §1~§8 그대로, 여기 적는 건 **이 리포의 고정점**만)
- 포맷터 **하나**: `theme.ts::unitFormatter` 를 넓혀 쓴다. 새로 짓지 마라 — 축·bubble·pill·list 가 같은 수를 찍어야 한다
  (프롬프트 §5의 소수 규칙은 **`lib/format.ts` 의 오너 결정과 같다**: 금리 3 · bp 1 · 가격 2).
- 겹침 풀기(bubble 4px · pill 15px)는 **순수 함수**로 `theme.ts` 옆에 두고 시험을 붙인다 — 선례
  `theme.ts::stackBadges`·`stackPointLabels`·`placeLabels` 가 **정확히 그 일**을 ECharts 때 했다. 고쳐 쓸 수 있으면 고쳐 쓴다.
  ⛔ 라이브러리에 겹침을 맡기지 않는다 — 밀 자리 없으면 **조용히 숨기는** 전례가 이 리포의 ⛔ 다(`rules/frontend.md` §그림).
- 「계열의 제 날짜」(line 2)는 **같거나 앞인 마지막 점** — 보간 금지. 이 규율은 `universe._align`·`aligned_spread` 와 같은 것이다.
- `requestAnimationFrame` 스로틀 · DOM 재사용 · 2,500점 × 6계열에서 **4ms 를 잰다**(`performance.now()`, REPORT 에 수).
- `aria-live="off"` · 포커스 안 받는다.

### 3.4 Phase 2 — 호출부 한 줄 opt-in
- `derived`(시작 대비 Δbp): `curve/curve/Spreads.tsx` · `flow/*`.
- 달력 섞인 그림(`macro/_parts` · `fx/*`): 비거래일에 line 2 가 뜨는지 **스샷으로**.
- 7계열 이상: list 모드 자동 — 어느 화면이 걸리는지는 인벤토리가 말한다.

### 3.5 이 리포에서 걸리는 것 — 꼭
- **커밋은 `git commit --only <paths>`.** Flow·Curve 세션이 같은 트리에서 일한다. stage·reset·stash·clean 금지
  (stash 스택은 공유다 — 다른 세션 것을 pop 할 수 있다).
- **pre-commit 훅** `tools/check_commit_scope.py` — 덤프(`public/data`)와 코드를 한 커밋에 못 섞는다. `--no-verify` 금지.
- **히어독에 역슬래시 금지** — 훅이 막는다. 파일은 Write 로.
- 게이트 `check_scroll` 은 **`:3179` 를 보게** `ARGUS_SCROLL_BASE` 를 준다(§1.2). 새 라우트 404 는 커브 탓 아님(cal-tabs §3①).
- `calc-import-allowance.json` 의 `rounds` 줄 **지우지 마라**(cal-tabs §3③).
- 1920×1080 · **1440×1000**(프롬프트) — 리포 게이트는 1440×**900** 도 잰다(`check_scroll.py:73`). 둘 다 본다.

### 3.6 REPORT — `docs/tooltip_pass/REPORT.md`
프롬프트의 여섯 절 + **3.1 의 어긋남 표를 첫 절에**(오너가 준 글과 다르게 한 자리는 까닭과 함께 맨 위에).

---

## 4. ★ 빠르게 — 순서 하나 + 세션 둘 나란히

**재진단 금지.** `EXPLORE_SPEC` · `DEFS_LOCK_REPORT` · 이 문서에 다 있다. 탭 열 개를 다시 열어 보는 세션은 늦는 세션이다.

### 4.1 먼저, 혼자 — 10분
cal-tabs §3① 서버 → `defs-lock` 체크아웃 → §1.2(스크롤 + 계획면 머리) → 초록이면 **머지**(§1.3). 아래 A 는 **이 위에서** 시작한다 —
라벨·σ 가 잠긴 상태에서 접어야 재설계가 같은 함정에 안 빠진다.

### 4.2 그다음, 둘 나란히 — 파일이 안 겹친다

| | **세션 A — 탐색 4탭 접기** | **세션 B — 차트 툴팁·끝 라벨 (§3)** |
|---|---|---|
| 만지는 자리 | `app/(shell)/scan/**` · `lib/ia.ts` **탐색 절만** · `curve/**` 에 PCA 받는 자리 하나 | `components/charts/TimeSeries.tsx` + 헬퍼 · 호출부 **한 줄씩** |
| 겹침 | **0** — B 의 호출부(`curve/Spreads`·`flow/*`·`macro/_parts`·`fx/*`)에 `scan/` 이 없고 B 는 `ia.ts` 를 안 만진다 | |
| 빌드 자리 · 포트 | `ARGUS_DIST=.next-a` · `--port 3181` | `ARGUS_DIST=.next-b` · `--port 3183` |
| 커밋 | `git commit --only` · **`ia.ts` 변경은 한 커밋으로 짧게**(이틀 5커밋 — Flow 가 같은 파일을 만진다) | `git commit --only` |

⛔ 둘 다 `:3177` 안 죽인다 · `.next` 를 **공유하지 않는다**(이번 500 이 거기서 났다) · stash 안 쓴다.

### 4.3 세션 A 명세 — 탐색 10 → 4 (§0 ①③)

**지우기다, 짓기가 아니다.** 패널 부품이 전부 있다(`RvTables` 넷 · `FactorPanels` · `MrBoardTable` · `Candles` · 지표표). 페이지 **조합**과 `ia.ts` 만 바뀐다.

| 상단 탭 | 안쪽 패널(전환) | 지금 어느 화면에서 오나 | 창구 |
|---|---|---|---|
| **RV** | ① 싼 쪽·비싼 쪽 + 섹터×테너 z ② 산점 + 스왑포인트 + 캐리·롤 후보 | `scan/rv` · `scan/carry` — **한 응답** `rvAnalysis()` 한 번만 부른다 | `scan/_data.ts` |
| **MR** | ① 보드 ② 계획(순위·1위 상세·1년 성적·통합 감시) | `scan/mr` · `scan/plan` | 같음 |
| **Momentum** | 슬리브 네 패널 그대로 | `scan/sleeve` | 같음 |
| **Rule Test** | ① 지표 51종 ② 일봉 ③ 분봉 | `scan/ta` · `scan/bars` · `scan/intraday` — ①②는 `readScanTa()` 한 번 | 같음 |
| (커브로) | PCA 로딩 · 분해 | `scan/factor` · `scan/decomp` → `curve/` 새 서브탭 하나(`FactorPanels` 그대로 마운트) | `curve/_data.ts` 경유 |

규율:
- **창 스크롤 0** — 안쪽 전환은 `RangeTabs` 류 기존 손잡이나 상자 안 스크롤. 새 부품 금지. `tools/check_scroll.py` 가 자다.
- **옛 주소 열 개는 307** — `docs/DECISIONS.md` 「내용이 옮겨 갔으면 307」. 404 는 칩 체계처럼 **대신할 화면이 없을 때**만이다.
- **`calc-import` 래칫** — 새 페이지는 `scan/_data.ts` 창구만. 허용량은 줄기만 한다.
- **라벨은 `defs-lock` 것 그대로** — `RANK_PCT_WORD`·`bandStatLabel`·`costLabel` 을 쓴다. 글자를 다시 적으면 잠근 걸 푸는 것이다.
- `ia.ts` 탐색 절 `subs` 10 → 4 + 커브 절에 PCA 하나. `what`·`source` 는 지금 글을 **옮겨 붙인다**(「30종」 같은 낡은 수는 그 자리에서 `families` 로).
- 끝에 `python tools/check_routes.py`(새 주소 전부 200 · 옛 주소 전부 307).

### 4.4 끝
A 가 끝나면 Argus 는 지금 범위에서 **닫힌다**. 남는 건 §0 ⑤와 cal-tabs §6(자료 레인) — 「더할 것」이 아니라 「오너가 열 것」.

---

## 5. 이 문서가 **아닌** 것
- `EXPLORE_SPEC.md` Open questions ⑥(안 읽히는 양 60개)의 삭제 — 아니다.
- ADF·반감기·피봇 — 아니다.
- `lib/ia.ts:154` 의 `/api/rv/dts` 오기(실제 `/api/lab/creditdts`) — **고치면 한 줄**인데 지시가 「보고만」이었다. 오너에게 물어 고친다.
- PCA 둘의 집 — **결정 났다**(§0 ① 커브 섹션). 세션 A 가 한다(§4.3).

---

## 6. ✅ 2026-11-12 저녁 — §4.1 과 세션 A 가 끝났다 (같은 세션이 Flow·커브 뒤에 이어서)

| | 커밋 | 무엇 |
|---|---|---|
| §4.1 | `f0fc5f3` | `defs-lock` → `ui/interface-foundation` **머지**(`--no-ff`). 충돌 셋(커브 탭 열 — 내가 같은 날 C+R·스프레드 자리 열을 더한 자리) — 내 열은 두고 D1 낱말·`help` 툴팁을 입혔다. 시험 1,194 · tsc 0. §1.2 눈 확인: `/scan/plan` 1년 손익 머리 한 줄에 든다(스크린샷 `~/diag/after/scan-plan-defslock.png`) |
| §1.3 | imx-brief `1701d69` | `brief/rv.py` 머리 한 줄(Argus 는 표본 σ) — `--only` |
| §4.3 세션 A | `d06ad75` · `b29972e` | **탐색 10 → 4** + PCA 는 `curve/factor`. 안쪽 전환은 `?v=` + 링크 줄(`scan/_parts.tsx::InnerTabs`, 새 위젯 없음). 옛 주소 여섯 **307** 실측. 가드 둘·`GAP_OWNERS` 따라 옮김 |
| 끝 | `check_routes` | IA **50/50 200**. 「나브에 안 뜨는 화면 21」은 전부 **307 껍데기**(credit/* · curve/change · flow/* · scan/* · risk/loss·paper) — 이 자가 원래 세던 범주이고 새 빨강이 아니다 |

세션 B(차트 툴팁·끝 라벨 §3)는 **안 했다** — 이 세션의 범위가 아니었다. §4.4 대로 Argus 는
A 까지로 지금 범위에서 닫힌다. 남는 건 §0 ⑤와 cal-tabs §6.
