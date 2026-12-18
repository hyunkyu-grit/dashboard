## 진행 (갱신 2026-11-02)

| 단계 | 상태 |
|---|---|
| **0 동결** | ✅ **끝** — 아래 |
| 1 배관 | ⬜ 다음. 막는 것: kbond `:8301` 이 죽어 있다(작업은 rc 0, 재부팅 권고) |
| 2~5 | ⬜ |

**단계 0 에서 한 것**
- **방향색을 Argus 표면에서 다시 쟀다**(`tools/contrast_grid.py`). 물려받은 셋이 전부 떨어졌다 —
  v3 쌍 24칸 중 21칸 미달 · desk −10pt 9칸 · US 쌍 9칸. 표면을 안 건드리는 쌍 채택(worst 4.62).
- 토큰 셋(`theme/direction.css`·`motion.css`·`app/globals.css`). 간격 일곱·세로눈금 여섯·반지름 둘을
  **램프 밖이 존재하지 않도록** 못박았다(`--spacing: initial` 선행).
- Pretendard 자체 호스팅(`local()` 금지·`45 930`·`display: block`).
- Next 16.4.3 + Tailwind 4.3.3 빌드 통과 · 토큰 견본 페이지를 두 테마로 렌더해 **DOM 에서 재측정 0 미달**.
- 대사기 `tools/verify_plan.py` **15/15**, 심은 결함 **13/13 빨개짐**.
- 가드 이식 3(`no-ellipsis`·`no-midword-break`·`direction-color`) **13 검사 초록**,
  `guards/plant.py` 심은 결함 **12/12 올바른 가드에 잡힘**.
- `.claude/` 규칙 셋 + 토큰 드리프트 훅(결함 심어 우는 것 확인) · `.mcp.json` · `.gitattributes`.

**단계 0 에서 배운 것 둘** (둘 다 「초록은 아무것도 증명하지 않는다」의 사례)
1. `format.ts` 가 `` `sr-${d}` `` 로 클래스를 조립하고 있었다 → 소스 어디에도 「sr-up」 글자가 없어
   **grep 으로 출처를 못 찾는다.** 글자로 풀어 적었다.
2. 「DeltaCell 에 네 부품이 있나」 가드가 **import 줄 때문에** 통과하고 있었다. 부품을 지워도 초록이었다.
   「이름이 있다」와 「부른다」는 다르다 — 부르는 것만 세도록 고쳤다.

**⚠ 같은 폴더에 다른 세션이 있다.** `landing/`(랜딩 + 로그인 게이트)은 다른 Claude 세션의 것이고
오너가 따로 시킨 일이다. 포트가 겹쳐(3000) 서로의 dev 서버를 두드렸다 → Argus web 은 **:3100** 으로
옮겼다. `landing/` 은 건드리지 않는다. 토큰은 양쪽이 같은 오너 표에서 나와 색 충돌은 없다.

---

> **이 파일이 Argus 의 정본 설계문서다.** 2026-11-02 승인됨.
> 앞선 `Project/PLAN_argus_build_2026-11-02.md`(1판)와 `Project/DESIGN_onesite_2026-10-30.md` 는
> 이 문서가 대체한다 — 1판의 결정 넷이 조사로 뒤집혔다(마운트→include_router · 차트 단일→둘 ·
> 행 28→22/26 · JetBrains Mono→Pretendard 하나).
> 색·치수의 **값**은 여기 적지 않는다. 정본은 `apps/web/theme/direction.css` 와
> `apps/web/app/globals.css` 이고, 근거는 `tools/contrast_grid.py` 다.

# Argus — 설계·구축 계획 (plan mode, 2026-11-02)

## Context

오너(퇴사 예정, 후임이 이 PC 를 그대로 받음)가 흩어진 사내 도구 다섯(rateslab=sauron-v2 · kbond-web · desk · sauron-v3 · ops-board)과 33개 예약작업·텔레그램 봇·85개 리서치 레인을 **Argus 라는 웹사이트 하나**로 묶기로 했다. 참조는 StockEasy(IA·전략실) + Valley AI(도구 깊이) + yieldcurve.pro(금리 IA). 앱(Capacitor)과 공개판(kfi-public)은 폐기.

지금까지 확정된 것:
- 목업 `Project/MOCKUP_argus_2026-11-02.html` — 9 상위탭 · 20 하위탭 · 네이비 `#012A41`/골드 `#9B702A`/틸 `#067E92` 팔레트 · 방향색 한국식(부호 기준, +빨강 −파랑)
- MECE 검증 `Project/DESIGN_argus_IA-MECE_2026-11-02.md` — 살아있는 자산 전수가 정확히 한 탭에 감
- 1차 계획 `Project/PLAN_argus_build_2026-11-02.md` — 네 덩어리(web/api/live/jobs) · 6단계 · 촌스러움 진단 9

오너 결정(2026-11-02, 조사 뒤 셋 추가·하나 수정):
1. 백엔드 — sauron-v2 **흡수 + 리비전** (재작성 아님)
2. 프런트 — **shadcn 으로 「기깔나게」** · 베이스 **Radix**(`-b radix`; Valley AI 와 같음, Linear 는 Base UI — 공식 기본이 Base 로 바뀌었으나 오너 선택)
3. 인증 — **지금은 안 만든다**
4. 차트 — ~~단일~~ → **둘, 규칙은 x축**(시간이면 lightweight-charts, 범주·통계·3D 면 ECharts core; 조사가 「단일 불가」를 증명)
5. 이식 순서 — 오늘·커브 먼저
6. kbond — **Tailscale Funnel 유지 · 토큰 유지** → BFF 가 서버측에서 토큰을 붙이고 SSE 는 라우트 핸들러 pass-through

이 계획이 답하는 것: **(A) 연결할 외부 API·데이터·MCP**, **(B) Claude Code 를 더 잘 쓰기 위한 플러그인·스킬·훅·MCP**(ponytail 등), **(C) 디자인·엔지니어링 스택 최종안**, **(D) 단계별 실행 계획과 검증**. 조사 원문(R1~R7·E1~E3)은 부록.

---

# 최종 계획

## A. 아키텍처 — 네 덩어리, 경계는 프로세스

```
argus/                          새 리포 · 원격 없음 · pnpm + uv workspace · Turborepo 없음
├ apps/web      Next 16.4 App Router · Radix shadcn · Tailwind v4 · cacheComponents · compress:false
│   app/(shell)/[top]/[sub]/page.tsx      20 라우트 (9 상위 × 하위)
│   app/api/v2/[...path]/route.ts         → :8200 REST 프록시 (hey-api 클라이언트가 이걸 봄)
│   app/api/kbond/[...path]/route.ts      → :8301 REST 프록시 · ~/.secrets/kbond.env 토큰을 서버측 ?t= 로
│   app/api/kbond/events/route.ts         → :8301 SSE pass-through · force-dynamic · no-transform · x-accel-buffering:no
│   guards/   9 이식(as-is 2 · alias 5 · rewrite 2) + brand-color 확장 · measure/ CDP 하네스 이식
├ apps/api      FastAPI :8210(빌드 중) → :8200(전환 뒤)
│   legacy/     sauron-v2 backend/app 을 git subtree 로 이동 — include_router(legacy.router) · startup.install_all(app)
│   routers/    screener · calendar · research · ops · kbond_px_hist · jobs (신규 6, 전부 response_model)
│   mcp/        FastMCP 4.1 http_app → /mcp · 도구 5~10 (curve_spread · auction_calendar · job_status · quote_search …)
├ apps/live     kbond :8301 그대로 — 수정 4줄(/health api_version · Lane 에 dyn · 낡은 주석 2)
├ jobs/         Task Scheduler 33 그대로 + 각 잡 끝에 SQLite run_log 한 줄 + /jobs 가 COM 으로 읽음
└ packages/     argus-db(dbro 의 READ ONLY 가드 + mysqldb 의 풀) · argus-adapters(신규 원천 어댑터, collect 와 같은 store/ 규약)
```

- **흡수는 `include_router` 지 `mount` 가 아니다** — 서브앱 lifespan 이 안 돌고(Starlette #3739) OpenAPI 가 둘로 갈린다. 리비전 #1(lifespan→`startup.install_all`)이 전제.
- **REST 는 BFF, RSC 는 FastAPI 직접 fetch, SSE 는 pass-through** — `rewrites()` 는 스트림을 버퍼링한다. 토큰이 브라우저에 안 나간다. clients≥1 이 엔진 굽기를 유지하므로 pass-through 가 탭당 1 업스트림 연결을 연다. 클라이언트에 재연결·백오프(현 kbond-web 은 없음).
- **라이브 책은 메모리뿐** → `/feed.json` `/api/view` `/api/alarms` `/events` 는 터널, **`/api/px_hist` 만** parquet 에서 Argus api 가 직접. 재구현 금지(「한 글자도 다르면 안 된다」 네 번째 사본).
- **상황판은 `status.json` 을 읽는다**, 재수집은 예약작업(`refresh.ps1` 등록). `collect_status.tasks()` 는 PowerShell 180초라 동기 라우트 금지.
- **분석 질의는 DuckDB 2.0 + mysql 확장**(`ATTACH … READ_ONLY`)으로 MySQL + parquet 한 SQL. 반복은 `CREATE TABLE AS` 로컬 복제. ⚠ Windows 확장 바이너리는 단계 1 에서 `INSTALL mysql` 1회 확인.
- 캐시 cachetools(TTL) + diskcache(잡↔API 파일). Redis 없음. 서버 uvicorn 단일 프로세스 `loop="asyncio"`. 로그 structlog JSON + Bugsink(pip·SQLite).

## B. 디자인 시스템 — 캐논이 이긴다

| 층 | 결정 | 근거 |
|---|---|---|
| 베이스 | `npx shadcn init -b radix --preset <tweakcn url>` · 스타일 **Rhea**(compact) | 오너 결정 ② · Kibo UI(Radix) 그대로 |
| 토큰 | 방향축 이름 **그대로**(`--sr-up/--sr-down/--sr-surface`, 가드가 정규식으로 읽음) · 표면 `--color-bg/-fg` 유지 + `-card/-surface-2/-surface-3/-control/-hairline/-line-strong/-fg-muted/-fg-secondary` · **`--color-line` 금지어 유지** · 타이포 `--text-title…micro`(14/12/12/11/10/9) + 신규 `--text-stat/-lg/-display`(16/24/32) · 밀도 `--spacing-*`(0·2·4·6·8·12·16, `--spacing: initial` 선행) · **`--row-*` 40·32·26·22·20·18** · `--radius-control/-panel` **4/6** · 모션 120/220/160ms · 곡선 하나 | E3 토큰표. **행 28/반지름 8 은 철회**(캐논 STEP 측정 결정, 「여섯째 눈금이 필요해 보이면 안 맞춘 것」) |
| 방향색 hex | **단계 0 에서 Argus 표면(`#F2F2F2`·`#011927`) 위 8조합 재측정 → `contrast.test.ts` 가 고른다.** desk 쌍(`#b81d29/#125bc9`)이 될 가능성 큼 | 회색 표면이 정확히 이 쌍이 깨지는 자리(v2·v3 실측) |
| 브랜드 | 네이비 `#012A41` 은 **표면**(`--color-bg/-card/-sidebar`) · 골드 `#9B702A/#9C6E02` = `--primary/--ring`(선택·포커스·콜아웃 하나) · 틸 `#067E92` = `--accent/--chart-1` · **브랜드색 숫자 금지**(direction-color 가드 확장) | 오너 표 · IA-MECE §5 의 골드만 블루는 **고친다** |
| 폰트 | **Pretendard SR**(`PretendardVariable.woff2` 자체 호스팅, `font-weight: 45 930`, `font-display: block`, **`local()` 금지**) · 숫자는 **Pretendard tnum**(`.sr-tnum/.sr-num`) · `ui-monospace` 는 식별자(코드·ISIN)만 | `type.css` 측정 논증(두 서체 = 두 베이스라인·열 폭 붕괴). R3 의 Geist Mono 는 철회 |
| 아이콘 | Lucide + Tabler 보충, 16px 스트로크 1.5~1.75 | |
| 표 | 17화면 **shadcn data-table = TanStack v9** (+Virtual 1k행↑) · 10Hz 3화면(호가 피드·종목·크레딧) **AG Grid Community**(Theming API 에 shadcn 변수 주입, `enableCellChangeFlash` 300/700) | 두 체계 같은 변수로 칠해 드리프트 방지 |
| 차트 | **LWC 5.2**(시간축·SSE·캔들·마커) + **ECharts 6.1 core**(커브 category·히트맵·발산막대·산점·히스토그램·서피스) · 스파크라인 inline SVG path · 3D 는 `dynamic(ssr:false)` 격리 + 2D 폴백 · `useChartTheme()` 한 훅 · **LWC NOTICE + tradingview.com 링크 의무** | 오너 결정 ④. Recharts 는 들이지 않는다 |
| 셸 | Sidebar(`collapsible="icon"`, 9탭, Cmd+B) + Command(cmdk: 탭 1~9·종목/테너·이벤트·전략번호·frecency, 단축키 노출) + react-resizable-panels v4 · Dockview 는 워크스페이스 1화면 플래그 뒤 | |
| 규칙 | 「기깔나게」 8(그림자 금지·헤어라인 8%·위계·색은 신호에만·숫자 규율·아이콘 단일·radius 작게·키보드) + UX 10(as-of 전부·**「없다」 셋 분리**·bp 는 레벨 옆·−기호·플래시 배경만·딜러태그/갱신시각 열·**전략 상태기계 1급**·팔레트·캘린더 행 규격·빈 상태 규격) + 한국 기대 5(적상승/청하락·채권은 수익률+가격·**민평 열**·억/조 열 머리·D-n) | R3·R6. 캐논 10 과 충돌 0 |
| 벤더 대조 | shadcn 복사본에서 `truncate`·`line-clamp` 를 **근원에서 지운다**(salt 교훈 ②) · 등고는 전역으로 덮지 않는다 · `widths.mjs` 이식 | |

「오늘」 홈 = 카드 8(as-of 띠 → 레벨+bp → 커브+체제 → 타임라인 → 수급 → D-n 이벤트 → 전략 상태 → 최신 호가 3+stale).

## C. 데이터 원천 — 추가 순서

**지금(무료·키 있음·검증됨)**: ① 금융위 4(대차·REPO·권리일정·발행정보) ② OpenDART 3(`bdRs`·`detScritsIsuAcmslt`·`cprndNrdmpBlce`) ③ Eris FTP SOFR 할인커브(2013~) ④ Fiscal Data `auctions_query`(81필드) ⑤ 커브 3(Bundesbank BBSIS·MOF JGB·BoE zip) ⑥ O/N 3(BOJ 신 API TONA·ECB €STR·BoE SONIA) ⑦ Massive Futures Basic(ZQ 등 5심볼) → FedWatch 자체계산 ⑧ **FRED ICE BofA 일별 적재 전환**(3년 롤링 보존) + `^MOVE` 월봉 백필 ⑨ 재정경제부 XLSX(15123039)로 입찰 월 1회 대사.
**재지정 3(🔴→🟢, 새 수집 0)**: 매크로 대시보드 ← `store_clean/oecd_vintage.parquet` · NEER ← `ecos.parquet`+`bis_eer.parquet` · 입찰 금리 반쪽 ← `ecos.parquet`.
**오너 결정(유료·계좌)**: EODHD $99.99(컨센서스 2020~+USDKRW intraday, 한국 포함 확인) · CME FedWatch $25(메모 「무조건 FedWatch」) · KIS(약관 재배포·상품선물 코드) · LS(계좌·국채선물 TR) · Twelve Data Basic 1회 실측.
**빈칸으로 정직하게**: ICE BofA 1996~2023 · MOVE 일별 · 컨센서스 2020 이전·CESI · 한국판 FedWatch(IMDH OIS 덤프 자체계산) · 진짜 auction tail(프록시라고 화면이 말한다).
**닫힌 것**: IMF 구 API(2025-11 폐기 → `imfp` 마이그레이션 확인) · Nasdaq USTREASURY 404 · KRX 비로그인 전면 거부(2026-09) · 벤더 단말 공개 API 없음 · 금투협 셋 다 · SEIBro.
MCP 는 런타임 0, 개발용 OpenBB MCP + FRED 커뮤니티 MCP + 한국 셋(`datagokr-mcp`·`ecos_mcp`·`korean-dart-mcp`).

## D. 단계 — 여섯, 각 단계 끝에 «눈으로 본다»

| 단계 | 하는 것 (핵심 파일) | 끝의 증거 |
|---|---|---|
| **0 동결** (3일) | `DESIGN_argus_IA-MECE` §5 팔레트 교체 · **Argus 표면 위 대비 8조합 재측정 → 방향 hex 확정** · `@theme` 토큰 파일(E3 표 그대로) + Pretendard woff2 + tweakcn 프리셋 · API 계약(legacy OpenAPI + 신규 6 라우터 pydantic 스키마) · `.claude/` 배치(R7) + `.mcp.json`(7) + 플러그인 10 설치 + `hook-doctor.ps1` · `.gitattributes`/`.npmrc`/`UV_CACHE_DIR` · `verify_plan.py` | 설계문 1장 + 검증기 초록 + 토큰 파일 |
| **1 배관** (1주) | sauron-v2 안에서 **리비전 #1·#4·#9**(lifespan 추출·로깅 분리·pytest.ini; pytest 99 초록 유지) → `git subtree split` → `argus/apps/api/legacy` · api 뼈대 `:8210` + `include_router` + `startup.install_all` · `INSTALL mysql` 확인 · web 뼈대(Sidebar·Command·Tape·Panel·프록시 3 라우트) + `@hey-api/openapi-ts` 코드젠 · **가드 9 이식 + 심은 결함 8 발화** · measure 하네스 이식(7곳 수정) · **커브/커브 화면 끝까지**(`mkt_irs_close`→legacy `/api/series`→BFF→ECharts category + LWC series) | 커브 한 장이 실데이터로 · `:8200` 대 `:8210` byte-diff 0 · 가드 초록 · 하네스 1152/1280/1600×light/dark 초록 |
| **2 이식** (3~4주) | 오늘 → 시장 → **호가(SSE pass-through, AG Grid)** → 전략실 → 도구 → 매크로 → 캘린더 → 리서치. 화면마다: E2/E3 출처표 → 패널 → 클라이언트 계산 12 복제(kbond-web) → measure → 심은 결함 1. 병행 **리비전 #2·#8·#3**(prefix·settings·`app.state` — #3 은 분수령, 테스트로 둘러싸고 한 번에) | 20화면 · 각 화면 Playwright + measure 초록 |
| **3 신규** (2주) | `routers/{screener,calendar,research,ops,kbond_px_hist,jobs}` · FastMCP `/mcp` 5~10 툴 → `.mcp.json` `argus` 활성 · 새 어댑터 ⑨개(C) · 재지정 3 · run_log · 병행 **리비전 #5·#6·#7**(main.py 분리, 본문 0줄 수정) · **#10**(response_model 4 + 코드젠으로 `api.ts` 999줄 교체) | 셋 다 라이브 자료 · Claude Code 에서 「3s10s 오늘?」 답 |
| **4 수락** (1주) | 가드 전수 + brand-color 가드 · 하네스 폭 3×모드 2 · 키보드 전수 · 빈 상태 넷(없음/다운/미계산/stale) · LWC NOTICE · `/code-review` · 변이 테스트 1회 | 수락 문서 + 심은 결함 전부 red 확인 |
| **5 전환** | `:8210→:8200` · rateslab·kbond-web·desk·sauron-v3·ops-board → `_archive` · 예약작업: `KBondAppBuild` 삭제, `LaneBoardBake`·`refresh.ps1` 등록, 산출물 경로 재지정(E2 리스크 ④ 목록) · 리비전 #11 diff 측정 후 판정 · 인계문 + 검증기 | 상황판에 Argus 한 줄 · 옛 다섯은 `_archive` |

**재사용(새로 짓지 않는다)**: `sauron-v2/backend/app/*` 60모듈 · `kbond_view.py`(순수 모듈, 터널 뒤에서 그대로) · `kbond_schema.py` · `kbond-web/src/lib/{tint,alarms,pxTape,columns,watch}.ts`(계산 12) · `desk/guards/*` 9 · `sauron-v2/measure/{measure,cdp,probe}` + `sauron-v3/docs/{selftest,plant,widths}` · `ops-board/collect_status.py`(함수 6) · `collect/dbro.py` 가드 + `mysqldb.py` 풀 · `collect/core.py` store 규약 · `brief/metrics.py` 레지스트리 · `brief/ondemand.py` 규율 · `direction.css`·`motion.css` 값 · `size.ts` 램프.

## E. 남은 오너 결정 (단계 0 전)
1. **죽은 피드 둘**(`infomax.matrix_*` 2026-01-23 · `infomax.기준금리` 2026-03-21): 화면에 「원천 멈춤 YYYY-MM-DD」 표시(권고) vs ECOS 폴백 교체.
2. **유료·계좌 원천**(C): EODHD · CME FedWatch · KIS · LS — 각각 예/아니오.
3. **재정경제부 입찰**: 수동 투입 유지 vs data.go.kr XLSX 자동(기재부 robots 두 문서 상충을 우회).
4. **예약작업 등록**: `refresh.ps1`(상황판) · `LaneBoardBake-0850` · `mpc_watch.py`.
5. **ponytail lite** 2주 시험 뒤 유지/삭제.

## F. 검증 — 각각 무엇으로 재나
- **숫자 불변**(리비전 전부): `backend/tests` 99 + `guards/` 2,145 + `/api/wall/summary`·`/api/mr/board`·`/api/paper` **byte-diff**(`:8200` 레거시 vs `:8210` Argus). 한 바이트 다르면 실패.
- **화면**: 화면마다 Playwright(라우트 로드·콘솔 오류 0·가로 넘침 0) + measure(과녁 24·대비 8조합·잘림·겹침·keep-all·배율) × 폭 3 × 모드 2. **흰↔검=21 자기검사 먼저.**
- **가드**: 이식 직후 심은 결함 8(DOM) + 8(소스) 전부 red → 복구 후 green. 「한 번도 울린 적 없는 가드」 목록 0.
- **SSE**: Argus 에서 호가 피드 하트비트 15초 내 · 엔진 `clients≥1` 유지 · 업스트림 끊김 시 재연결 · `compress:false` 없이는 실패하는 것 확인(음성 대조).
- **토큰**: BFF 없이 `/api/view` 401, BFF 경유 200 · 브라우저 네트워크 탭에 `t=` 0건.
- **데이터**: 새 어댑터마다 `store_clean` 행 수·날짜 범위·`runlog.jsonl` 성공 · 빈칸 자리에 「미수집/프록시」 문구 존재.
- **MCP**: Claude Code 에서 `argus` 서버 도구 목록 ≥5 · 「3s10s 오늘?」 가 숫자+as-of 로 답.
- **계획 자체**: `verify_plan.py` — 이 문서가 책임지는 사실(포트·경로·파일 존재·태스크 이름)을 기계로 대조.

## G. 주간 리포트 차트 폼 10 → 컴포넌트 6 (오너 제공 카탈로그, 2026-11-02)

트레이더가 매주 읽는 데스크 주간 FI 리포트의 차트 형태. 「형태만」이다 — **색은 전부 Argus 토큰에서**(카탈로그는 역할명만: series 1..n · total marker · negative), **수는 하드코딩 0**(전부 데이터 구동 함수), **반복 패널은 한 컴포넌트**. (카탈로그의 「Ares」= Argus.)

### 폼 → 라이브러리 배정 (A·B 의 「x축 규칙」을 이 카탈로그가 다듬는다)
| 폼 | 형태 | x축 | 배정 | 왜 |
|---|---|---|---|---|
| 1 커브 변화 패널 | 막대(bp, 좌) + 선 2(%, 우, 마커) · 섹터별 1패널 · 스프레드 표 블록 옆에 세로 스택 | 범주 테너 9 | **ECharts** | 범주·듀얼축·막대+선 |
| 2 종목별 레벨·변화 | 선 2(%, 좌, 값 라벨) + 막대(bp, 우, 「-8.10bp」 라벨, **우축 0 을 위로 올려 막대가 아래로 매달림**) · 제목 「{cur} vs {prev} 민평 변화 (RHS)」 | 종목 ~60(만기순, 45°) | **ECharts** | 범주·축 오프셋 |
| 3 시계열 선 패널 | 얇은 선·마커 없음·단위 1/패널·단일계열은 범례 안쪽 위 · 3열 1행(같은 가족·같은 x범위) 또는 세로 2 | 일별 (1년: YYYY-MM 분기 / 다년: YY/M 6개월) | **LWC** | 연속 시계열·패널 간 x 동기 |
| 4 듀얼축 시계열 | 3 + 좌/우 분리, 우축 계열은 범례에 「(R)」, 초점 계열 굵게 | 일별 | **LWC** | 좌/우 price scale 내장 |
| 5 주간 발행·만기 | 클러스터 막대 3(순발행·발행·만기(음수), 억원 좌) + 선 1(잔존액 조원 우, **오늘에서 멈춤**) · 12개월 뒤~3개월 앞(미래는 만기만) · 3×2 | 주간 버킷 (MM-DD, 90°) | **ECharts** | 클러스터 막대는 LWC 불가·미래 버킷 |
| 6 테너별 발산 스택 + 합계 마커 | 양수 위/음수 아래 스택, 0 은 「.」, 합계는 **삼각 마커(선 없음)+굵은 라벨**, 제목 「{investor} 주간순매수 {total}억」 · 1×4 또는 3×2 | 테너 버킷 | **ECharts** | 음수 스택·markPoint |
| 7 투자자별 발산 스택(포지셔닝) | 6 과 같되 x=투자자 10, 스택=테너 13(선물 3YF·10YF 별도 버킷), 합계는 **라벨만**(양이면 위·음이면 아래), 범례 박스 2행 위, 주석 줄(입찰 배분 가정) · 수량(억)·듀레이션 델타(백만) 2패널 | 투자자 | **ECharts** | |
| 8 수급 추세 콤보 | 주별 클러스터 막대(투자자 5, **우축**, 라벨·음수는 괄호) + 「전체 (LLHS)」 선(**맨 왼쪽 별도 축**, 마커, 채운 콜아웃 박스 안 굵은 라벨) | 주간 | **ECharts** | 3축·콜아웃 |
| 9 전치 수급 막대 | 8 과 같은 자료, x=투자자, 그룹 안 주별 막대(최근 먼저) | 투자자 | **ECharts** | |
| 10 이벤트 스터디 | 사건별 얇은 선 + 굵은 중앙값 선, day 0 에서 0 으로 재기준 | 상대 일수 | **ECharts** | 숫자축(시간 아님) |

**규칙 다듬음**: 「x축이 시간」→ **「연속 일별·틱 시계열(스트리밍·크로스헤어·페인)」만 LWC**. 주간 버킷·범주·스택·클러스터·다축 막대·상대일수는 전부 ECharts. 결과 **9/10 폼이 ECharts** — LWC 의 자리는 폼 3·4 + 라이브(호가 시세 테이프·캔들·커브 이력 크로스헤어)로 좁혀진다. 두 라이브러리 옵션에 같은 `useChartTheme()` 토큰.

### 컴포넌트 6 (이름 카탈로그 그대로, §B 의 generic `CurveChart/SeriesChart` 를 대체)
| 컴포넌트 | 폼 | 옵션 | 데이터 모양(= 신규 라우터 response_model) |
|---|---|---|---|
| `CurveChangePanel` | 1 · 2 | x=tenor \| issue · 라벨 on/off · 우축 0 오프셋 | `group, tenor|issue_code, maturity?, value_cur, value_prev` (bar = cur−prev bp) |
| `TimeSeriesPanel` | 3 · 4 | 우축 optional · 초점 계열 · 범례 안/밖 · 날짜 포맷 자동(1년/다년) | `date, series_id, value, axis(L\|R)?` |
| `IssuanceMaturityPanel` | 5 | 미래 구간·잔존액 선 끝점=today | `sector, week_end, issue, maturity, outstanding\|null` |
| `DivergingStackChart` | 6 · 7 | x=tenor \| investor · 합계=marker \| label-only · 범례 위 박스 · 주석 줄 | `investor, tenor_bucket\|bucket, category, net_buy\|qty\|delta` |
| `FlowTrendCombo` | 8 · 9 | transposed · LLHS 전체선 · 콜아웃 | `week_end, investor, net_buy` |
| `EventStudyChart` | 10 | 중앙값 강조 | `event_id, day_offset, value` |

### 표 규약 (카탈로그 ↔ 캐논 — **두 레지스터**)
- **리포트 레지스터**(주간 리포트 성격 화면): 변화 셀 발산 채움(up/down 토큰, 크기에 따라 진하기) · 백분위 행(2Y min–max 내 위치) 단일 색상 진하기 · **음수는 괄호+천단위**(`negative-text` 토큰) · 선도 매트릭스 = 행 시작테너 × 열 선도기간 + 키 셀 강조 + 「지난주」「변화」 열 · 섹션마다 **코멘트 박스**(평문 불릿) 위, 차트 탭 라벨 「그림1·그림2…」.
- **라이브 레지스터**(호가·변화 셀): 캐논 `DeltaCell` 네 부품(틴트+방향색+글리프+무부호) · −기호(R6). 
- ⚠ 괄호 vs −기호가 충돌 → **화면 성격으로 가른다**: 주간/리서치 성격은 괄호(트레이더가 매주 읽는 형태), 장중 데스크는 캐논. `direction-color` 가드에 레지스터 속성(`data-register="report|live"`)을 더해 섞임을 잡는다. (오너 확인 §E-6)

### IA 반영
폼들이 사는 자리: 커브/커브(1·선도 매트릭스) · 호가/종목(2 민평 변화) · 시장/무브·수급(3·6·7·8·9) · 매크로(4 펀드 플로우) · 캘린더/발행·입찰(5) · 리서치(10·코멘트 박스). + **신규 하위탭 「리서치 › 주간」** — 10 폼을 리포트 순서로 한 화면에 합성(코멘트 박스 + 그림 탭), 같은 컴포넌트 재사용. 20 → **21 화면**. (오너 확인 §E-7)

### 수락 검사 (카탈로그 명시 4 → §F 에 추가)
① 각 폼이 샘플 데이터로 오류 없이 렌더 + **`grep` 으로 새 hex 0건**(토큰만) ② 발산 스택: 양수는 0 위·음수는 0 아래, **합계 마커 = 스택의 대수합**(심은 결함: 부호 하나 뒤집어 red 확인) ③ 듀얼축: 각 계열이 명시된 축에(L/R 바꿔 심어 red) ④ 반복 패널 가족은 **한 컴포넌트·동일 스타일**(소스 가드: 같은 폼에 두 구현 금지).

### §B·§D·§E·§F 에 반영되는 것
- §B 차트 행: 「LWC = 연속 시계열·라이브 / ECharts = 나머지 전부(폼 1·2·5~10)」로 바꿈. 컴포넌트 12 중 차트 둘 → 위 6.
- §D 단계 1 「커브 한 장」= `CurveChangePanel`(폼 1) + `TimeSeriesPanel`(폼 3, IRS 커브 스프레드) 둘을 끝까지 — ECharts·LWC 양쪽 배관이 한 번에 선다. 단계 2 에 「리서치 › 주간」 추가(마지막). 단계 3 신규 라우터의 response_model 은 위 데이터 모양 6개.
- §E 추가: 6. 표 레지스터 둘(괄호/−기호) 승인 · 7. 「리서치 › 주간」 하위탭 추가 승인.
- §F 추가: 위 수락 검사 4 + 심은 결함 2(부호·축).

---

# 부록 — 조사 원문 (R1~R7 · E1~E3, 도착 순)

## 조사 갈래

| # | 갈래 | 상태 |
|---|---|---|
| R1 | 한국 금융 데이터 API (KIS·키움·DART·금융위·예탁원·벤더 단말·KRX·MCP) | 완료 |
| R2 | 글로벌 금리·매크로 API + 금융 MCP (FRED·OpenBB·Databento·DBnomics·서프라이즈) | 완료 |
| R3 | shadcn 생태계 (MCP·레지스트리·데이터테이블·tweakcn·디자인 레퍼런스) | 완료 |
| R4 | 차트 라이브러리 비교 (lightweight-charts 단일 가능한가) | 완료 |
| R5 | Next BFF + FastAPI 엔지니어링 + 개발 MCP | 완료 |
| R6 | 트레이딩 데스크 UX 패턴 | 완료 |
| R7 | Claude Code 생산성 (ponytail·플러그인·스킬·훅·메모리·리뷰) | 완료 |
| E1 | sauron-v2 백엔드 해부 — 리비전이 무엇인가 | 완료 |
| E2 | kbond·imx-brief·ops 계약 | 완료 |
| E3 | 디자인 캐논·가드 이식성·데이터층 | 완료 |

## E1 결과 — sauron-v2 흡수+리비전이 구체적으로 무엇인가

**흡수를 막는 사실 넷** (전부 `02_apps/sauron-v2/backend/app/`):
1. **`import app.main` 이 DB 를 때린다** — `main.py:359-396` 이 import 시점에 `load_dataset_merged()` → MySQL 왕복 + 커브 부트스트랩 + 디스크 캐시(수십 초). Argus 가 `from app.main import app` 하는 순간 Argus 의 import 가 DB 에 묶인다.
2. **`app.mount()` 로 올리면 서브앱 lifespan 이 안 돈다** (Starlette 규약) — `main.py:170-224` 의 캐시 4종 install(`curve_cache`·`schedule_cache`·`calendar_cache`·`df_cache`) + provider 2종(`bond_roll.set_sector_curve_provider`, `irsdata_loader.set_dataset`) + `dev_marker` 가 **조용히 소실**. 시뮬 1409s→118s 메모가 사라지고, 시뮬이 엑셀 워크북으로 회귀한다(감사록 F2 가 고친 병 재발). 순서도 load-bearing(`df_cache` 는 `engine_port`·`quant_engine` import 뒤에만).
3. **로깅이 import 부수효과** — `main.py:36-59` `dictConfig` 가 루트 로거를 덮고 uvicorn 핸들러까지 교체. 상위 앱 로깅을 말없이 뒤엎는다.
4. **경로가 리포 밖·프런트 트리를 가리킨다** — `policy.py:85` 가 **프런트 `src/data/calendar.json`** 을 읽는다 · `issuance.py:74` 가 루트 정션 `apps` 를 탄다(정션 없는 클론에서 조용히 빈 화면) · `serve.ps1:49` `C:\Users\<user>\Miniconda3\python.exe` 하드코딩.

**구조 사실**: `main.py` 4,451줄 = MR 2,274줄(51%, 라우트 8 + 헬퍼 25) + paper 946줄 + 나머지. 56 라우트 전부 `/api/...` 를 경로에 직접 박음(prefix 없음). `response_model` 은 `irs_pricer` 라우터 3개뿐, 나머지 56개는 `-> dict` → **프런트 `src/lib/api.ts` 999줄이 손으로 쓴 거울**(코드젠 0, 필드명 바꾸면 런타임에만 터짐). port 사본이 **2벌**(`app/engine_port.py` ↔ `irs_pricer/engine/quant_engine.py`)이고 2026-08 이후 **실제로 갈렸다**. 죽은 피드 둘 위에 화면이 서 있다(`infomax.matrix_*` 2026-01-23 멈춤 · `infomax.기준금리` 2026-03-21 멈춤 — 주석에만 있음). TODO 마커 0건(부채를 `[미해결]` 산문으로 적는 리포).

**테스트 자산** (리비전의 수락 기준이 된다): 백엔드 pytest 99파일(기본 DB 안 때림, autouse 픽스처 6개가 전역 상태를 내림) · 프런트 vitest 가드 126파일/2,145검사 · Playwright e2e 1 · CDP measure 하네스(의존성 0, 폭·틈·대비 실측). **pytest.ini 가 없고** `conftest.py:12` 의 「cd backend 가 sys.path 를 세운다」 암묵 규약에 의존 → 옮기면 깨진다.

### 리비전 11 — 숫자 불변이 수락 기준 (순서: 1→4→9→2→8→3→5→6→7→10, 11 보류)

| # | 리팩터 | 리스크 | 요지 |
|---|---|---|---|
| 1 | `lifespan` → `app/startup.py::install_all(app)/shutdown_all()` 추출, 순서를 assert 로 고정 | 최저 | **단독 선행.** 안 하면 나머지가 의미 없다 |
| 4 | 로깅 설정을 `app/logging_setup.py::configure()` 로 분리, 진입점에서만 호출 | 최저 | 기계적 이동 |
| 9 | `pytest.ini`(`pythonpath=.`) 신설 + **import-time 의존을 세는 가드**(requirements 3번 재발 봉인) | 최저 | 패키지 이동의 전제 |
| 2 | 56 라우트의 `/api` 를 떼고 `APIRouter(prefix="/api")` 1곳으로. 정적 트리·`staticPaths.ts` 는 그대로(= Argus 는 prefix 를 다시 안 붙인다) | 낮 | prefix 결정이 한 줄이 된다 |
| 8 | 경로 15개를 `app/settings.py`(pydantic-settings) 로. `policy.py:85` 의 프런트 트리 읽기는 `backend/data/` 로 복사·이전 + 동일성 가드 | 낮 | 흡수 즉시 깨질 자리 |
| **3** | import-time 스타트업 블록을 `build_state()` → `app.state.sauron`. 전역 `_dataset` 등 10개 제거, 엔드포인트는 `request.app.state` | **중** | **분수령.** 56 라우트 + payloads 호출부 전부. 테스트로 둘러싸고 한 번에 |
| 5 | MR 2,274줄 → `routers/mr.py`(라우트 8) + `mrroutes_calc.py`(헬퍼 25). 본문 한 줄도 안 고침 | 중 | import 순환 주의(`paper.py` 가 main 의 `_mr_*` 참조) → 공유 헬퍼를 `mrcore.py` 로 먼저 |
| 6 | paper 946줄 → `routers/paper.py` | 중 | #5 패턴 재사용 |
| 7 | 잔여를 `routers/{curve,backtest,cashbond,rv,momentum,flow,scenario,issuance,universe}.py`. 목표 `main.py` ≤ 250줄 | 낮 | 기계적 |
| 10 | `response_model` 4개(wall/summary·series·health·paper)부터 pydantic `extra="allow"` + **OpenAPI → TS 코드젠**으로 `api.ts` 999줄 교체 | 중상 | 모델이 필드를 떨구면 숫자가 바뀐다 → byte-diff 테스트 필수. #1~9 뒤 |
| 11 | port 사본 2벌 → 1벌 | **상** | **보류.** 먼저 양쪽 diff 전수 측정, 0 이 아니면 안 한다 |

**하지 말 것**: `engine_port.py`/`valuation_port.py` 본문(동결 소스 대조 테스트가 즉시 빨개짐) · `cache.SCHEMA_VERSION` 올리기 · `paper.py STORE` DB 화(운영 문제, 흡수와 직교). 덤으로 지울 죽은 것: `irs_pricer/api/routers/positions.py`(미등록) · `/api/cdlayer` 참조(`src/lab/scenario/combine.ts:21`) · `/api/regret`(`page.tsx:676`).

**Argus 에 주는 함의**: ① 흡수는 `app.mount()` 가 아니라 **`include_router` + Argus lifespan 에서 `install_all()` 호출** ② 리비전 1·4·9 (하루치) 만 끝나도 Argus 에서 import 가능 ③ 신규 라우터 5개는 처음부터 `response_model` + 코드젠 ④ **죽은 피드 둘**(`matrix_*`·`기준금리`)은 Argus 화면에 「원천 멈춤 2026-03-21」 로 정직하게 표시하거나 ECOS 폴백 확인 — 오너 결정.

## R7 결과 — Claude Code 를 더 잘 쓰기 위한 것 (ponytail 포함)

**이미 깔린 것**(중복 설치 금지): context7 · context-optimizer · impeccable · ui-ux-pro-max · vercel 플러그인(nextjs/shadcn/react 스킬) · figma · claude-in-chrome · systematic-debugging/TDD 스킬 · 번들 `/code-review` `/simplify` `/security-review` `/verify` `/loop` `/skill-doctor` `/doctor prompt-audit`.

**ponytail = `DietrichGebert/ponytail`** (플러그인: 스킬 1 + 훅 2 + statusLine 띠 + `/ponytail [lite|full|ultra|off]` `/ponytail-review` `/ponytail-audit` `/ponytail-debt`). 코드 쓰기 전 「이미 있나?」 사다리(기존 코드→stdlib→플랫폼→의존성)를 강제하고 분기·루프엔 소형 테스트를 붙인다. 저자 주장 −53% 코드·−26% 비용, **독립 측정(JetBrains 2026-07, 80쌍)은 중위 −15% 코드·−10% 비용**. 상시·매 턴·모든 서브에이전트에 붙어 컨텍스트 비용 있음. Windows 띠 결함은 5.3.1 에서 수정. 설치 `/plugin marketplace add DietrichGebert/ponytail` → `/plugin install ponytail@ponytail`. **판정: lite 로 try** — 이 리포의 반복 사고가 「제품 미열람·중복 구현」이라 사다리 자체는 맞는 약. 2주 뒤 `/skill-doctor`·`/usage` 귀속으로 유지/삭제.

### 지금 설치 10 (전부 무료·Windows 동작 확인)
| # | 것 | 왜 | 설치 |
|---|---|---|---|
| 1 | **typescript-lsp + pyright-lsp** (공식 플러그인) | 편집 직후 타입 진단 — 「그럴듯한데 틀린」 코드의 첫 필터 | 바이너리 먼저 `npm i -g typescript-language-server typescript` · `pip install pyright` → `/plugin install typescript-lsp@claude-plugins-official` 외 |
| 2 | **next-devtools-mcp** (Vercel 공식) | Next 16 dev 서버의 실제 에러·로그·라우트 + **설치된 버전의 문서**(`nextjs_docs`) | `claude mcp add next-devtools npx next-devtools-mcp@latest` |
| 3 | **shadcn MCP** (공식, 읽기 전용 7툴) | registry 정확 설치·예제·audit 체크리스트. 훈련데이터 API 혼동 차단 | `npx shadcn@latest mcp init --client claude` |
| 4 | **security-guidance** (공식 훅) | 25패턴 실시간 경고, 상시 무료 | `/plugin install security-guidance@claude-plugins-official` |
| 5 | **code-review** 플러그인 + `/verify` 습관 | 커밋 전 로컬 5병렬 리뷰 · 앱을 띄워 관찰(= 메모의 「끝까지 돌려라·눈으로 봐라」) | `/plugin install code-review@claude-plugins-official` |
| 6 | **Playwright MCP** (MS 공식, ★39k) | 접근성 트리 스냅샷(토큰 절약)·콘솔·네트워크. 서브에이전트에 넘겨 컨텍스트 보호 | `/plugin install playwright@claude-plugins-official` |
| 7 | **hookify** (공식) | 반복 교정(백슬래시·BOM·CRLF·heredoc)을 산문이 아니라 훅으로 생성 — 「산문 규칙은 썩고 훅은 안 썩는다」 | `/plugin install hookify@claude-plugins-official` |
| 8 | **ccusage** | Max 5시간 창 가시화 · statusline | `npx ccusage@latest blocks` |
| 9 | **네이티브 워크트리** `claude --worktree` + `.worktreeinclude` | 추가 설치 0 · Windows 동작 · Conductor 대체 | 이미 있음 |
| 10 | **ponytail lite** | 위 | 위 |

**try**(둘째 주): context-mode(툴 출력을 SQLite 로 보내 요약만 — Playwright 스냅샷·pytest 로그에 효과) · chrome-devtools-mcp(성능 트레이스) · DeepWiki MCP(낯선 리포 구조) · `a11y-mcp`(axe) · 변이 테스트 월 1회 손판(Stryker/mutmut — 메모의 「심은 결함」 관행과 같은 것) · FastAPI 스킬팩 하나(`MajorAbdullah/fastapi-pro-toolkit` 또는 `alefiengo/fastapi-tools`, 별 미확인) · 21st.dev Magic MCP(API 키, 테이블·차트 중심 UI 라 효과 한정).

**skip + 까닭**: superpowers(상시 ~3.3k 토큰, 스킬 일부 이미 있음) · frontend-design(impeccable 과 겹침) · github MCP(`gh` CLI 가 더 쌈) · serena(LSP 와 겹침) · ralph-loop(플랜 소진 보고) · **Conductor/Claude Squad/vibe-kanban**(Mac 전용/비공식 Windows/폐업 — 네이티브 워크트리가 같은 일) · **claude-code-router**(구독엔 무의미) · **Mem0/Graphiti/Zep**(Neo4j·월 $25+, 솔로 1리포엔 과함 — 내장 auto memory + `.claude/rules` + 운용 중인 MEMORY.md 로 충분) · vibe-check(유지보수 종료) · tweakcn MCP(Pro 유료 — 테마 CSS 내보내기만 무료) · Ref/Exa/Perplexity(내장 WebSearch·Context7 로 충분).

### Argus 리포 `.claude/` 배치 (권고)
```
argus/
├ CLAUDE.md              <200줄: 명령·레이아웃·「항상 X」만. 절차는 skills 로
├ .worktreeinclude       .env .env.local
├ .gitattributes         *.sh text eol=lf / *.ps1 text eol=crlf
├ .mcp.json              shadcn · next-devtools · playwright · context7
└ .claude/
  ├ settings.json        hooks + permissions(/fewer-permission-prompts 결과) + effortLevel
  ├ rules/               frontend.md(paths: web/**) · backend.md(paths: api/**) · windows.md
  ├ hooks/               pre-bash-guard(heredoc 백슬래시 기존 + pwsh -Command 차단) ·
  │                      filter-test-output(FAIL 만) · post-edit-format.ps1(ruff/prettier, BOM·UTF-8)
  ├ skills/              run-argus(기동 절차, /verify 가 씀) · ship(테스트→리뷰→커밋, disable-model-invocation) ·
  │                      ui-audit(context: fork, Playwright+impeccable) · planted-defect(가드 발화 확인)
  ├ agents/              reviewer(opus, 읽기 전용) · ui-verifier(sonnet, Playwright, isolation: worktree) ·
  │                      test-runner(haiku, pytest/vitest 만)
  └ workflows/           저장한 ultracode 스크립트(route-audit 등)
```

**Windows 훅 함정 9** (반드시 `hook-doctor.ps1` 60초 점검): 매처 대소문자 `Bash` · PowerShell 매처 누락 · `"Bash,PowerShell"` 는 v2.1.191+ · `.cmd` 심(npx) exec 폼 실패 · **exit 1 은 비차단, 차단은 exit 2** · 프로필 echo 가 JSON 앞에 섞이면 무시 · 백슬래시 경로 비교 · `allowManagedHooksOnly` · PowerShell 자식 stdin OEM 코드페이지(`[Console]::OutputEncoding = UTF8`). + `.ps1` BOM 필수(메모) · 샌드박싱은 WSL2 만 · 예약 태스크는 `conhost --headless`(메모).

**비용 위생**: `/usage` 로 스킬·MCP 귀속 보고 안 쓰는 MCP 끄기(캐시를 깨는 건 CLAUDE.md 편집·MCP 툴셋 변경·1h 공백) · `opusplan` + 서브에이전트 `model: haiku` · `/clear` 전 `/rename`.

## R2 결과 — 글로벌 금리·매크로 API + 금융 MCP

**결론**: 금융 데이터 MCP 는 **Argus 런타임에 하나도 안 들어간다**(런타임은 어댑터 → 파일/DB → API). 쓸모는 개발 워크플로에서 「원천 탐색·참조구현」 — **OpenBB MCP**(공식, Platform V5 2026-09, `fixedincome.government.yield_curve`·`svensson_yield_curve`=Fed GSW·`treasury_auctions`, 무료 provider 만으로 동작)와 **FRED 커뮤니티 MCP**(공식 없음, `cfdude/mcp-fred` 39툴) 둘만 개발용으로.

### 추가할 원천 Top-7 (무료 우선 · 검증=직접 fetch 확인)
| # | 원천 | 무엇 | 비용 | 판정 |
|---|---|---|---|---|
| 1 | **Eris FTP** `files.erisfutures.com/ftp/` (검증·익명) | `Eris_YYYYMMDD_EOD_DiscountFactors_SOFR.csv` + Settles, **2013-10~2026-10-30** — 유일한 무료 일별 **USD SOFR OIS 할인커브** | 0 | **지금** |
| 2 | **Fiscal Data `auctions_query`** (검증) | 미국채 입찰 **81필드**(bid-to-cover·high_yield·indirect/direct/PD 낙찰·avg/median) 1979~, 11,154건 | 0 | **지금** — TreasuryDirect 보다 풍부 |
| 3 | **Massive(구 Polygon) Futures Basic** (검증) + **Databento 종량**($125 크레딧) | ZN/ZF/TU/SR3/**ZQ** 일봉 2년 무료(5req/분) · Databento 는 10년 OHLCV 백필이 센트 단위 → **ZQ+EFFR 로 FedWatch 자체 계산**(`pyfedwatch`) | 0 / 센트 | **지금** — 단 메모 「선물확률은 무조건 FedWatch」 ⇒ 공식 수치 필요하면 CME FedWatch EOD API $25/월(미검증) |
| 4 | **커브 3종**: Bundesbank BBSIS Svensson(SDMX, 검증 10Y 3.40%) · MOF JGB `jgbcme_all.csv`(1974~, 15노드) · BoE zip(`glcnominalddata.zip` 1985~ + `oisddata.zip`, API 없음 명시) | kfi 문서의 「새 어댑터 다섯」 중 JGB/BoE/분데스방크 | 0 | **지금** — 한 스프린트 |
| 5 | **O/N 3종**: BOJ Time-Series API(**2026-02-18 신설**, TONA `FM01'STRDCLUCON`, 키 요구 미검증) · ECB `EST/B.EU000A2X2A25.WT`(€STR) · BoE IADB `IUDSOIA`(SONIA) | | 0 | **지금** |
| 6 | **EODHD ALL-IN-ONE** $99.99/월 (또는 Fundamentals $59.99) | 컨센서스 estimate/actual **2020~** + USDKRW intraday + 공식 MCP 한 구독 | 유료 | **나중** — 한국 포함 여부 확인 후 (오너 결정) |
| 7 | **FRED ICE BofA 일별 적재 전환** + Yahoo `^MOVE` 월봉 백필(2002~) | FRED 가 2026-04 부터 **3년 롤링**(검증) → 지금부터 매일 쌓아야 이력이 남는다 | 0 | **지금** |

### 무료 원천이 없는 공백 3 (정직하게 빈칸)
① **ICE BofA OAS 1996~2023 전체 이력** — FRED 절단 확정, ICE Index Platform 은 회사이메일·승인제. 처방: 매일 적재 + 로컬 과거분 병합. ② **MOVE 일별 전체** — Yahoo 월봉만, 일별은 Barchart Premier/ICE 유료. ③ **컨센서스 2020 이전 + CESI 류** — 무료 0. Trading Economics 는 가격이 두 출처에서 상충($149~399, 무료 티어 2026-07 폐지). 한국 컨센서스는 사내 Infomax 8808 UIA 읽기(기존 레인)만.

### 닫힌 것·바뀐 것
- **IMF 구 API `dataservices.imf.org` 2025-11-05 폐기(NXDOMAIN)** → `api.imf.org/external/sdmx/3.0` + `imfp` 2.1.1. collect 에 IMF 코드가 있으면 **마이그레이션 필수**(확인 항목).
- Nasdaq Data Link `USTREASURY` 404 — 금리에 남은 건 CFTC 뿐(이미 보유). skip.
- Tradier 는 선물 API 없음. Dukascopy 에 USD/KRW 없음. Financial Datasets·Finnhub·SEC EDGAR MCP 는 금리 무관.
- **USDKRW 인트라데이**: Twelve Data Basic(800/일)에 USD/KRW 「Exotic」이 있으나 무료 티어 포함 여부 **미검증** → 키 발급 후 1회 실측. 안 되면 사내 Infomax 가 정답.
- OECD SDMX 는 60 다운로드/시간/IP 스로틀 → 배치 캐시 필수. DBnomics(94 provider)는 BOK 없음, BOJ/BUBA/BOE 우회로로만.

## R5 결과 — 엔지니어링 스택 (내 1차 가정 둘을 뒤집음)

**뒤집힌 것 ①: SSE 는 BFF 를 안 거친다.** Next `rewrites()` 는 외부 목적지 스트리밍을 **버퍼링**한다(실측 보고 둘). 라우트 핸들러 pass-through 는 되지만 `compress:false` + `no-transform` + `x-accel-buffering:no` 를 다 맞춰야 한다. 인증이 없으니(오너 결정 ③) **브라우저가 :8301 에 직접 붙고 CORS 허용목록에 Argus 오리진 하나**가 가장 튼튼하다(kbond_api 는 10-30 에 환경변수 탈출구가 고쳐져 있음). REST 는 BFF 라우트 핸들러, RSC 는 FastAPI 를 **직접** fetch(Next 공식 BFF 가이드).

**뒤집힌 것 ②: `openapi-typescript` 는 2026-09-19 유지보수 모드 선언(보안 패치도 없음).** 타입 클라이언트는 **`@hey-api/openapi-ts` 0.99** 하나로 SDK + Zod 4 + TanStack Query 옵션을 생성(`plugins: ['@hey-api/client-fetch','@hey-api/sdk','zod','@tanstack/react-query']`). sauron-v2 `api.ts` 999줄 교체의 도구가 이것.

**흡수 방식 확정** (E1 과 일치): `app.include_router(legacy.router, prefix=...)` — mount 는 서브앱 lifespan 이 안 돌고(Starlette PR #3739 미해결) OpenAPI 가 둘로 갈려 hey-api 입력이 둘이 된다. 예외 핸들러·lifespan 은 루트로 이전(= 리비전 #1).

### 최종 스택 15줄
| 층 | 선택 | 2026 근거 |
|---|---|---|
| 프런트 | **Next 16.4** App Router · `cacheComponents: true` · `proxy.ts`(middleware 개명, Node 고정) · `compress:false` | 16.4(2026-10-06)부터 `'use cache'`+`cacheLife()` 가 기본, `revalidate` 옵션 대체. 기본은 **아무것도 캐시 안 함** |
| 상태 | React 19.3 · **TanStack Query 5.105** · **nuqs 2.10**(URL 상태) · Zod 4 | `streamedQuery` 는 아직 experimental → 호가는 `useEffect`+EventSource 로 받고 `setQueryData`, 테너별 100~250ms 스로틀 |
| 타입 | **@hey-api/openapi-ts** ← FastAPI `/openapi.json` | 위 |
| 백엔드 | **FastAPI 0.162 · Pydantic 2.14** · `ORJSONResponse` **쓰지 않는다** | FastAPI 0.131(2026-02)에서 ORJSON/UJSON 공식 deprecated — `response_model` 있으면 pydantic-core 가 Rust 로 직렬화 |
| 서버 | **uvicorn 0.54** 단일 프로세스 · `uvicorn.run(loop="asyncio")` 명시 · 선택 `winloop` | 0.36+ 에서 코드의 `set_event_loop_policy` 무시됨. granian/hypercorn 바꿀 이유 없음 |
| 라이브 | **sse-starlette 3.6**(2026-10-25, py≥3.11) · 브라우저 직결 | kbond 가 2.x 면 3.x API 변화 확인 |
| 분석 | **DuckDB 2.0 + mysql 확장**(`ATTACH ... READ_ONLY`) + **Polars 2.1** | MySQL 원격 + 로컬 parquet 을 **한 SQL** 로. 반복 질의는 `CREATE TABLE AS` 로컬 복제. ⚠ Windows 확장 바이너리 **미검증** → 단계 1 에서 `INSTALL mysql` 1회 |
| 캐시 | **cachetools**(TTL, 인프로세스) + **diskcache**(파일, 잡↔API 공유) · Redis 없음 | Memurai Dev 는 10일 가동 제한·프로덕션 금지, Dragonfly 는 Windows 없음 → 1인 앱에 근거 0. diskcache 는 2023-08 이후 멈췄으나 SQLite 기반·Windows 테스트·프로세스 안전 |
| 잡 | **Task Scheduler 33 유지** + FastAPI 가 COM(`Schedule.Service`)으로 `LastTaskResult/LastRunTime/NextRunTime` 읽는 `/jobs` + 각 잡 끝에 SQLite `run_log` 한 줄 + (선택) Healthchecks pip | **APScheduler 4 는 아직 4.0.0a6 알파(프로덕션 금지 명시)**, Dagster 는 WSL 요구. 인프로세스 스케줄러는 11-02 같은 커널 갇힘 때 서버까지 끌고 들어간다 |
| MCP 서버 | **FastMCP 4.1** `mcp.http_app()` 을 `/mcp` 에 마운트, 도구 5~10개 손으로(`curve_spread`·`auction_calendar`·`job_status`…) | **30줄.** ⚠ `lifespan` 을 안 넘기면 세션 매니저 미초기화(공식 CRITICAL). `from_fastapi()` 로 55개 전부 노출은 모델에 나쁨. 선례 gs-quant `gs_quant/mcp`·OpenBB. `fastapi_mcp` 는 2025-07 이후 멈춤 → 금지 |
| 관측 | **structlog 26.1**(JSON, contextvars request_id) → 회전 파일 + **Bugsink**(`pip install bugsink`, SQLite, Docker 불필요, Sentry SDK 호환) + `/status` 한 장 | GlitchTip 은 Docker+Postgres+Redis, Sentry 셀프호스트는 16GB |
| 모노리포 | pnpm workspace(`apps/web`) + **uv workspace**(`apps/api`·`apps/live`·`packages/*`, 단일 `uv.lock`) · **Turborepo 없음** | 1인·앱 2개 |
| 린트·테스트 | **Biome 2.6**(ESLint+Prettier 대체, `next` 도메인 자동) · **Vitest 4** · Playwright | Biome 2.0 부터 타입 인식 규칙(ts-eslint ~85%) |
| 파일 규약 | `.gitattributes * text=auto eol=lf` + `*.ps1 text eol=crlf`(BOM) · `.npmrc node-linker=hoisted` · `UV_CACHE_DIR` 리포 드라이브 | 아래 함정 |

### Windows 함정 5 (단계 0 에서 전부 선제 처리)
1. **npx 기반 stdio MCP 는 `"command":"cmd","args":["/c","npx",...]` 래퍼 필수** — 안 하면 `claude mcp list` 엔 보이는데 영영 연결 안 됨. `uvx.exe` 는 불필요.
2. uvicorn 0.36+ 이벤트 루프: `--loop asyncio` 또는 `uvicorn.run(loop=)`. 단일 프로세스는 Proactor 라 `add_reader` 드라이버 충돌.
3. CRLF: `autocrlf=true` + Biome `lineEnding:"lf"` 면 전 파일 포맷 실패 → `.gitattributes` 로 고정. `.ps1` 은 반대로 BOM(메모).
4. pnpm + `output:'standalone'` 은 symlink `EPERM` → `node-linker=hoisted`. 경로 260자 → `LongPathsEnabled=1` + `core.longpaths`.
5. uv 캐시와 리포가 다른 드라이브면 매 sync 전체 복사 → `UV_CACHE_DIR` 같은 드라이브.

### `.mcp.json` (프로젝트 루트) — 7개
```json
{ "mcpServers": {
  "next-devtools":  { "command":"cmd","args":["/c","npx","-y","next-devtools-mcp@latest"] },
  "chrome-devtools":{ "command":"cmd","args":["/c","npx","-y","chrome-devtools-mcp@latest","--autoConnect"] },
  "playwright":     { "command":"cmd","args":["/c","npx","-y","@playwright/mcp@latest","--browser","chromium"] },
  "shadcn":         { "command":"cmd","args":["/c","npx","-y","shadcn@latest","mcp"] },
  "duckdb":         { "command":"uvx","args":["mcp-server-motherduck","--db-path",":memory:","--read-write","--allow-switch-databases"] },
  "context7":       { "type":"http","url":"https://mcp.context7.com/mcp" },
  "argus":          { "type":"http","url":"http://127.0.0.1:8000/mcp/mcp" }
}}
```
`shadcn` 은 `npx shadcn@latest mcp init --client claude` 가 생성하는 것 우선 · `chrome-devtools --autoConnect` 는 Chrome 144+ · `context7` 은 이미 설치돼 있으면 뺌 · `argus` 는 FastMCP 구현 뒤 활성 · DuckDB MCP 는 parquet 직접 질의·수치 대사용(**MCP 안에서 `INSTALL mysql` 허용 여부 미검증**). MySQL MCP 는 보류(Oracle 것은 PoC 명시, 커뮤니티 `benborla` 는 DuckDB 로 대체 가능). Vercel MCP 비활성 권고(배포 안 함). Storybook MCP 는 Storybook 도입 시만.

## R1 결과 — 한국 금융 데이터 API

**결론**: 채권 전용 MCP 는 0개 → Argus 배관은 REST 직결, MCP 는 연구 세션 보조. 추가 가치 순:

| # | 원천 | 무엇 | 전제·한도 | 판정 |
|---|---|---|---|---|
| 1 | **금융위 공공데이터 4종** (이미 키 보유) — `채권대차거래정보` 15124889(종목별·시장추이·**참여자별**) · `REPO거래정보` 15059598 · `채권권리일정정보` 15059611(이자지급·만기·권리기준일) · `채권발행정보` 15043421(발행자별·종류별만기·원리금) | 수급·캘린더 공백을 즉시 메움 | 개발 10,000/일 · 운영 100,000/일 · 갱신 다음 영업일 13시 · 원천 KSD 라 **상업 이용은 별도 계약**(사내 비영리 해석 주의) | **지금** — kfi 문서의 「새 어댑터 다섯」 중 금융위 발행·대차 |
| 2 | **OpenDART 3종** (키 `apps/rawdata/.env` 에 있음) — `bdRs.json`(채무증권 신고서: 발행조건·**신용등급 스냅샷** `cdrt_int`·인수인) · `detScritsIsuAcmslt.json`(발행실적) · `cprndNrdmpBlce.json`(**회사채 미상환 잔액 만기벽** 1Y~10Y 버킷) | 회사채 발행 파이프라인·등급·만기벽 = 크레딧 RV 입력 | 일 20,000건 · corp_code 단위(전수는 루프) · 등급은 신고 시점 스냅샷(이력 없음) | **지금** |
| 3 | **KIS Developers** — 장내채권 **실시간 3종**(체결가·호가·채권지수) + 상품선물 실시간(`H0CFCNT0`) | 무료 실시간 소스가 이것 하나. 단 **장외채권 없음**(메신저 호가가 장외라 kbond 와 겹치지 않음) · 선물 투자자별 없음 · 채권 모의 없음 | 계좌 필수 · 20 TPS · **재배포 약관 미확인** · **상품선물에 국채선물 포함 여부 미확인**(종목마스터로 확인) · 공식 MCP 2종 + quant plugin | **조건부 나중** — 약관·코드마스터 확인 뒤. kfi 문서 판정(「틱은 사내에 있어 0」)은 국채선물 얘기고, 장내채권 실시간은 새 것이나 데스크 가치는 한정 |
| 4 | **LS증권 OpenAPI** — 「상품선물투자자매매동향(실시간)」 TR | **국채선물 투자자별을 장중에** 받을 유일 후보(KRX 스크래핑 대체) | 계좌 개설 · 국채선물 명시 없음(종목코드로 확인) | **조건부 나중** |
| 5 | **CME FedWatch 공식 API** $25/월 | 2015~ EOD 이력 · 메모 「선물확률은 무조건 FedWatch」 | OAuth2 | **오너 결정** (R2 의 ZQ 자체계산과 양자택일) |

**바뀐 것·닫힌 것**
- **KRX**: 정보데이터시스템 → **Data Marketplace 2025-12-27, 로그인 의무**(네이버/카카오) · **2026-09 부터 비로그인 요청 전면 거부**(HTTP 400 "LOGOUT") · pykrx 1.2.8 의 `KRX_ID/KRX_PW` 세션은 **로그인 실패가 조용히 True 반환**(FinanceData 캐시 2026-09-17 정지). OpenAPI 약관 2025-12-26 시행: 비상업·제3자 제공 금지·키당 10,000/일·1년 후 재신청. **투자자별은 OpenAPI 에 없음** → 국채선물 투자자별 스크래핑은 깨지기 쉬움(→ #4 LS 가 대체).
- **기획재정부 → 재정경제부** 조직개편. `ktb.moef.go.kr` API 없음(JS 다운로드). data.go.kr `재정경제부_국채시장_국고채입찰결과` 15123039 **XLSX 수시 갱신(2026-07-01)·이용제한 없음** → ktb-supply 스크래핑 유지 + XLSX 로 월 1회 대사. kfi 문서의 「기재부 robots 두 문서 상충」 결정은 이 XLSX 로 우회 가능.
- **벤더 단말**: 공개 REST/Python API **없음**(한·영 검색 0건). B2B 피드는 영업 계약·가격 비공개. IMDH 엑셀 애드인이 유일 경로, 재배포 불가.
- **한국판 FedWatch 없음**. KOFR OIS 는 KRX 청산 의무화(2025-10)지만 커브 비공개 → IMDH 로 CD IRS/KOFR OIS 덤프 → 금통위 일정 × OIS 포워드로 **자체 계산**.
- 키움 REST(주식만) · NH PLUG(채권 선언했으나 SDK 는 주식만, 명세 미확인) · 미래에셋(가상자산 API 만) · 신한(COM 만) · 메리츠(주식만) · 예탁원 SEIBro(법인 전용, 운영 여부 미확인, 금융위 경로가 같은 KSD 자료를 줌) → 전부 **불필요**.
- ECOS: 2026 신규 엔드포인트 없음. 뉴스심리지수 코드 변경(2026-09-01)·속보/잠정 표기 신설(2026-08)만 추적.
- 한국 MCP 지도: 공식 벤더 MCP 는 KIS·키움·NH·메리츠. 공공은 `kloud80/datagokr-mcp`(96k 데이터셋 인덱스) · `kgy0617/ecos_mcp` · `chrisryugj/korean-dart-mcp` · `kyo504/krx-cli` — 연구 세션용으로 셋 정도.

## E2 결과 — kbond · imx-brief · ops 계약 (내 1차 계획을 셋 고침)

**고침 ①: `routers/kbond_read.py` 구상은 반쯤 틀렸다.** 라이브 책은 **메모리에만** 있다(`kbond_live.py:13-15` 「parquet 을 읽지도 쓰지도 않는다」). `/api/view`·`/api/alarms` 가 내는 TTL 필터·`uncross`·`best_of`·`peer_rank(pmed/padj)`·`ob_ladder`·`curve_move` 는 **장중 도착 시각 기반 상태**라 원장 parquet 에 없다. DB 로 서빙 가능한 건 **`/api/px_hist`(parquet 전용) 하나**. 나머지 넷(`/feed.json` `/api/view` `/api/alarms` `/events`)은 **터널**. 재구현하면 `kbond_view.py:22-27` 「한 글자도 다르면 안 된다」 규약의 네 번째 사본(파이썬·JS·TS·Argus) — 이 리포가 반복해서 앓은 병.

**고침 ②: 토큰은 켜져 있다.** `ops-board status.json` gate = `no_token=401, with_token=200`. 그런데 `kbond_api.py:153`·`kbond-web/src/lib/api.ts:7` 주석은 「꺼져 있다」 — **낡은 주석**. BFF 가 토큰 없이 붙으면 `/health` 는 `{"ok":true}` 만 주고(성공처럼 보임) `/api/view` 는 401 → 조용히 빈 화면. 비밀값 자리 `~/.secrets/kbond.env` 하나. `KBOND_ALLOWED_ORIGINS` 는 **더하기**(대체 아님, `kbond_live.py:2575`).

**고침 ③: SSE 접속 수가 엔진 생사를 가른다.** `STATE["clients"]==0` 이면 엔진이 **굽지 않는다**(`kbond_live.py:2897-2922`). 폴링만 하면 매 요청이 강제 publish(책 전체 직렬화 38.7ms). 현 클라이언트는 `es.onerror=()=>es.close()` 로 **자동 재연결 없음** → Argus 가 재연결·백오프를 직접 짠다.

### kbond 계약 핵심
- 기동: `KBondLive` = `conhost --headless python -m uvicorn kbond_api:app --port 8301`(독스트링의 8302 는 낡음). 라우트 11: `/health` `/book.json`(1.2~1.45MB) `/feed.json?since&limit` `/api/view?lane=ktb|msb|nhb|cr|muni|dyn&ttl&cls&rt&code&agg` `/api/alarms` `/api/px_hist?code&days&before` `/events?lite=1`(SSE: 무명 이벤트=스냅샷, `hb`=하트비트 1초) `/desk/_gate` `/desk/{path}`(sauron-v2 프록시, **프런트에서 부르는 곳 0**).
- 정본 스키마 `kbond_schema.py`(685줄, 행 8종 + 뷰 30여 종, **모든 필드 Optional** — 「없으면 없다고 보이게」). 주 호가 행 = `FeedRow`: `k`(QUOTE·AXE·CONFIRM·INQUIRY…) `n/code/sec` `mat` `ttm`(결제일 기준) `s`(S/B) `p/d/h/bk` `mp` `a/asrc` `y/bp/lvl` `px/won/chk` `i`(**화면이 이걸로 이어 붙임**) `t` `r`. 크레딧 bp 계보 `bp→dbp→bpe→bpc(닻 둘 미만이면 None, 0 아님)→cmv`.
- 알람: `ALARM_N_BP=3.0`·`ALARM_MAX_AGE=60`·**상태 없는 순수 함수** → 같은 도착이 창 동안 여러 번 실림, 소비자가 `딜러|종목|도착초` 로 접는다. **빈 목록 = 「창 안에 안 왔다」지 「없다」가 아님 → Argus 가 쌓아야 한다**(`lib/alarms.ts mergeAlarms` KEEP=12·SHOW=4).
- 민평 출처 = MySQL `infomax`(`국고통_민평`·`ontherun_schedule`·`국채_발행정보`·`국채_입찰`·`통안채_발행정보`) + `<dbname>.credit_matrix`. ⚠ `mkt_curve_load.py`(국민주택 민평, `06_worksheets/documents/국고채권포함.xlsx`)는 **예약작업 없음 — 손으로 돈다**.
- 계약 문서 셋이 갈려 있음: `openapi.json` 에 `/desk/*` 누락·version 0.1.0 · `/health` 에 **버전 필드 없음**(`ver` 는 재기동 시 0 리셋되는 카운터) · `lane=dyn` 이 스키마 `Lane` 에 없는데 뷰·프런트가 씀(`api.ts:113` 은 다른 유니온). → Argus 단계 1 에서 `/health` 에 `api_version` 추가 + `Lane` 에 `dyn` 반영(kbond 쪽 수정 2줄).

### kbond-web 에서 Argus 가 복제할 클라이언트 계산 12 (전부 `02_apps/kbond-web/src/`)
히트맵 칸 키 `cls|rt|bucket` 과 `cls|*|bucket` 분리(`Heat.tsx:39`, 중앙값은 못 합침) · 진하기 분모는 **지금 그리는 칸만**(`:43-50`) · 틴트 `FLOOR=0.5 CEIL=10 alpha=0.06+t*0.14`(`lib/tint.ts`) · 방향 `directionClass/Glyph/unsignedDelta`, **레벨은 잉크**(`:31-61`) · 나이 문턱은 **서버가 준다**(`age_steps`, 폴백 `[60,300]`) · 알람 접기 · 시세 테이프 잇기(`lib/pxTape.ts` 196줄: 장시간 1분 자리·호가는 다음 호가까지 계단·KST 벽시계를 UTC 로 흘린 에포크) · 영업일 수 `1d=1 1w=5 1m=22 3m=66 1y=260` · 피드 필터 호가=`QUOTE` **만**(AXE 넣었다가 2,760 vs 2,491 어긋난 전례) · `i` 중복 제거는 **갱신 함수 안에서** · 열 폭 `CH_PX=7.15 HANGUL_PX=12`(서식 최대치에서) · 크레딧 「싼 것부터」는 보기지 거르기 아님(서버로 안 보냄) · 관심종목은 켠 뒤 **새 `i` 만**.

### imx-brief — HTTP 서버 없음, 파일이 계약
- `out/` 은 사실상 빈 폴더. 진짜 산출물 = **`data/YYYYMMDD/`**: `brief_final.txt`(★아카이브 원재료) · `sent.json` · `chart1/2.png` · `table.png` · `global_raw.json` · `global_ko.json`(번역 캐시) · `done.flag`. + **`data/research.db`**(SQLite: `items(url PK, source_id, category, title, published…)` · `health` · `kb_queue` · `discovery`) = 리서치 아카이브 정본. 원천 `research/sources.yaml`.
- **캘린더 원재료는 imx-brief 밖**: `03_data/collect/out/econ_calendar.csv`(±7일, TE+Investing) · `px_panel.csv`. 8808 UIA 읽기는 2026-10-16 폐기 → Argus 는 CSV 만. 발행·입찰은 `apps/rawdata/data/{ktb_auction,ktb_schedule,omo,omo_pre}.csv`(국고·통안·RP 만, 회사채 금지 [OWNER 10-16], 억원 저장).
- 잡 12개(`register_*.ps1`): 발송 잡은 `-StartWhenAvailable` **금지**, 점검 잡은 따라잡기. 봇은 `pythonw`(sweep 가 07:00~07:35 새 창을 닫는다). 사용자 설정 `data/bot_users.json`(원자적 쓰기). 오너 = env `TELEGRAM_CHAT_ID`.
- **`brief/live.py` 가 이미 K-Bond 를 소비한다**(규율: 수준은 안 갈아끼우고 Δ만 얹는다, 민평 마크 편향 2.18bp). `brief/metrics.py` = 정본 지표 레지스트리(값마다 `source`·`date`, 모델은 `{TOKEN}` 만). **`ondemand.py` 규율 넷 = Argus 도 받는다**: 사전에 있는 이름만·추측 금지·못 찾은 건 로그·실패가 화면을 막지 않는다.

### ops-board — import 가능하나 동기 라우트로 만들면 상황판이 상황판을 죽인다
`collect_status.py` 는 모듈 부수효과 0, 구역 6개가 독립 함수(`tasks() feed() backend() gate() web() survival()` → dict). 단 `tasks()` 가 **PowerShell 서브프로세스 180초**, `web()` 이 외부 HTTP ×2(~80초), `backend()` 가 `/book.json` 1.2MB, 상수 4개 하드코딩(`:39-43`). → **라우터는 캐시된 `status.json` 을 읽고, 재수집은 예약작업(`refresh.ps1` 등록 — 지금 미등록, 오너 결정 대기)**. 설계 전제 「초록 신호가 거짓일 수 있다」(데이터 비면 빨강·못 물어본 건 초록 아님·모름은 노랑) 는 Argus 상황판이 그대로 상속.

### Argus 20화면 → 출처 (kbond 전적 4 · 혼합 3)
| 화면 | 출처 |
|---|---|
| 오늘/오늘 | `brief_final.txt`+`sent.json`+차트 3장 · `status.json` 한 줄 · kbond `/health`+`view?lane=ktb` counts |
| 오늘/상황판 | `status.json` 6구역 |
| **시장/무브** | kbond `view?lane=dyn`(`pulse` `events` `curve_today` `leaderboard` `aggr`) + `lane=ktb`(heat) · v2 `/api/series` |
| 시장/수급 | v2 `/api/flow/*`(234KB, gzip 필수) · flow-note 레인 |
| 커브/커브 | v2 `universe`·`series`·`forwards` + kbond `view?lane=cr` 의 `curve`·`curve_move`·`grade_curve` |
| 커브/서피스 | v2 `surface`·`surface3d`·`volatility` |
| 매크로/대시보드 | `collect/out/econ_calendar.csv`+`px_panel.csv` · `brief/metrics.py` · sauron-v3 패널 |
| 매크로/전이 | 레인 셋 산출물 |
| **호가/피드** | kbond `/feed.json` + **SSE `/events?lite=1`** |
| **호가/종목** | kbond `view?lane=ktb|msb|nhb&code&agg` + `px_hist` |
| **호가/크레딧** | kbond `view?lane=cr&cls&rt` |
| 도구/RV·스크리너 | v2 `rv/*`·`lab/creditdts` · 신규 screener(kbond `peer_rank` 입력) |
| 도구/MR·모멘텀 | v2 `mr/*`·`momentum/*` · ktb-macro-ta 정본 |
| 도구/백테스트·시뮬 | v2 `backtest`·`scenario` (쓰기 자리는 `DESK_DENY`) |
| 도구/현물채·티켓 | v2 `cashbond`·`futures`·`dv01` · macro-lens |
| 전략실/보드 | v2 `wall/summary`·`mr/board` · laneboard |
| 전략실/페이퍼 | v2 `paper/live`(3.08s)·`paper/risk`·`settings/funding` — GET 만 |
| 캘린더 | `econ_calendar.csv` + `rawdata/data/*.csv` + v2 `issuance/*` + `bok/fed/bls_schedule` |
| 리서치/아카이브 | `research.db` + `sources.yaml` + `brief_final.txt`·`global_ko.json` |
| 리서치/금통위 | `policy-season/out/policy.json` + `features/*.md`(읽기만) · bok-mpc-sentiment |

### 통합 리스크 5 → 처방
① 메모리 책 재현 불가 → **터널**(위). ② 토큰 켜짐·주석 낡음 → BFF 가 `~/.secrets/kbond.env` 읽기 + 오리진 더하기 + **낡은 주석 2곳 고침**. ③ SSE clients 게이트·재연결 없음 → Argus 클라이언트에 재연결·백오프, 또는 BFF 가 SSE 1연결 팬아웃. ④ 입력원 리포 밖 하드코딩(`~/Documents/K-Bond Messenger Chat` · `03_data/kbond/*.parquet` · `BW_MYSQL_*` 없으면 `sys.exit` · `collect/out` · `rawdata/data` · `policy-season/out` · 손으로 도는 `mkt_curve_load`) → 단계 5 경로 재지정 목록이 이것. `collect_status.feed()` 72시간 경계가 유일한 그물. ⑤ 계약 문서 세 곳 갈림 → `/health` 에 `api_version`, `openapi.json` 재생성, `Lane` 에 `dyn`.

## R3 결과 — shadcn 생태계 (2026 변경 둘이 결정을 가른다)

**변경 ①: shadcn 기본이 2026-07 부터 Base UI** (`npx shadcn init --base base`; Radix 는 `-b radix` 로 유지, 폐기 아님). 3rd-party 레지스트리가 둘로 갈려 있다 — Kibo UI(Radix) vs coss ui(前 Origin UI, Base UI). **한 리포에 둘 섞으면 `asChild` vs `render`·접근성 레이어가 갈린다** → 단계 0 에서 `--base` 를 정하고 레지스트리를 그 기준으로 거른다. **권고: `--base base`**(공식 기본·coss ui 500+ 부품·Cal.com 디자인시스템).
**변경 ②: shadcn data-table 이 2026-08 TanStack Table v9 로** (`useTable({features})`, v8 호환은 `useLegacyTable`). changelog 공지 없이 바뀌어 **웹 예제 대부분이 v8 — 그대로 붙이면 안 돈다**.

**CLI v4 타임라인**: 2025-08 CLI 3(MCP·네임스페이스·사설 레지스트리) → 2025-12 `shadcn create`(스타일 프리셋 Vega/Nova/Maia/Lyra/**Mira=dense**) → 2026-03 **CLI v4**(`--preset`·`--dry-run/--diff`·`shadcn docs`·폰트가 레지스트리 타입·shadcn/skills) → **2026-05 Rhea(compact, denser surfaces)** → 2026-06 GitHub 리포가 곧 레지스트리(`npx shadcn add user/repo/item`) → 2026-07 Base UI 기본. 디렉토리 525 레지스트리. ⚠ `shadcn.io` 는 비공식.

### 선택 (use / consider / skip)
| 층 | 선택 | 근거 |
|---|---|---|
| 시작 | `npx shadcn init --base base --preset <tweakcn url>` · 스타일 **Rhea**(compact) | 데스크 밀도 |
| 토큰 | **tweakcn**(hex→OKLCH, globals.css import, MCP 는 유료라 CSS 내보내기만) | 손 변환 금지 |
| 표(일반 17화면) | **shadcn data-table = TanStack Table v9** + TanStack Virtual(1k행 넘을 때만) | DOM 이라 한글·tabular-nums 완벽. 셀 플래시·키보드는 직접 |
| 표(실시간 10Hz 2~3화면: 호가 피드·종목·크레딧) | **AG Grid Community**(MIT, v36.2, React 19.2) — `enableCellChangeFlash`·트랜잭션 API·열 고정·가상화 전부 무료. **Theming API 가 `var(--background)` 를 받아 shadcn 토큰으로 바로 스킨** | Glide 는 21개월 안정판 없음 → skip. ⚠ 표 두 체계 시각 드리프트 → 같은 CSS 변수로 칠한다 |
| 차트(정적 ≤2k 점) | shadcn charts = Recharts 3(`--chart-1..5`, SSR `initialDimension`) | 10Hz 틱은 부적합 → R4 결론 |
| 폰트 | **Pretendard Variable**(`next/font/local`, 45~920) + **Geist Mono**(`geist` 패키지) · 숫자 칸 `font-mono tabular-nums slashed-zero` | Pretendard 가 Inter 계열이라 Geist Mono 가 JetBrains 보다 자연스럽게 붙음. 숫자열에 한글 섞이는 칸(종목명)만 **Jetendard**(JetBrains Mono+Pretendard 합성, OFL woff2) |
| 아이콘 | **Lucide** 단일(`chart-candlestick`·`landmark`·`calendar`·`alarm-clock` 확인) + 빈칸 Tabler 보충(같은 24-grid 2px) | 「bond」 전용 아이콘은 어느 세트에도 없음 → landmark 대체 |
| 셸 | shadcn **Sidebar**(`collapsible="icon"`, sidebar-07 블록, Cmd+B) + **Command**(cmdk 1.1) + **react-resizable-panels v4**(Group/Panel/Separator, 레이아웃 저장, `Workspace` 탭 드래그) | 20화면은 **고정 그리드 + 리사이즈 패널**로 출하. Dockview(MIT, v8.8)는 「워크스페이스」 1화면에만 플래그 뒤로. GoldenLayout(2024-09 멈춤)·FlexLayout skip |
| 부품 | **Kibo UI**(Ticker·Status·Mini-calendar — ⚠ Radix 기반, Base 선택 시 포팅 확인) · **coss ui**(number input·select·tabs·table 셀) · Motion Primitives(숫자 플립 1~2개) | Tremor 는 Tailwind v3 의존 레거시(차트 레시피 참고만) · Aceternity 라이선스 미기재 skip · Magic/Cult skip |
| 디자인→코드 | Figma MCP(이미 설치) use · Google Stitch(공식 MCP, HTML/Tailwind)·Paper(캔버스 양방향)·v0(1~2화면 초안) consider · Lovable/Bolt skip | |

### 디자인 토큰 매핑 (Tailwind v4 `@theme`, 다크 우선 `next-themes defaultTheme="dark"`)
- **navy 는 `--primary` 가 아니라 표면**(`--background/--card/--sidebar`)에 · **gold = `--primary`/`--ring`**(상호작용·선택·포커스) · **teal = `--accent`/`--chart-1`** · **up/down 은 새 토큰**(`--up #DE2B39`·`--down #2171EB`, shadcn 시맨틱에 없음) · 표면 3단 OKLCH L +0.03 씩 · `--border: oklch(1 0 0 / 8%)`.
- `@theme inline { --color-up: var(--up); --color-down: var(--down); --font-sans: var(--font-pretendard); --font-mono: var(--font-geist-mono); }`

### 「기깔나게」 규칙 8 (Linear·Raycast·Koyfin·Kalshi Pro 실측에서)
1. **그림자 금지, 명도 단차로 층** — 캔버스/카드/팝오버 L 0.03 씩. 2. **헤어라인 1px white 8%**, 채도 있는 테두리 금지, 표 안은 가로선만. 3. **13px/1.45 본문·12px 셀·4px 그리드·행 28~32**, 레이블 11px 대문자 자간 +0.04em. 4. **색은 신호에만** — gold 1색(선택), teal 보조, 적/청 방향 전용, 제목·아이콘에 색 금지. 5. **숫자 규율** — 모노·우측정렬·소수 고정·부호 항상·단위 muted·플래시 300ms 후 페이드. 6. **아이콘 16px 스트로크 1.5~1.75 단일 세트**, 상태는 아이콘 대신 2px 점. 7. **radius 작게** — 컨트롤 4·카드 6·셀 0, 빈 상태·스켈레톤도 같은 행 높이. 8. **키보드 우선** — Cmd+K·Cmd+B·sticky 헤더+첫 열·포커스 링 gold.

오픈소스 참고 5: midday(15.1k★ 금융 SaaS) · Kiranism/next-shadcn-dashboard-starter(7.2k) · arhamkhnz/next-shadcn-admin-dashboard(3.2k, Finance 프리셋) · **OpenTerminalUI**(380★, lightweight-charts v5 멀티패널) · shadcn-fintech(101★, 라이브 티커).

## R6 결과 — 데스크 UX 패턴

**「오늘」 홈 카드 8 (순서 = 변화→원인→흐름→일정→내 것)**
1. **기준시각·소스 상태 띠** — yieldcurve.pro 「Data as of」 + Hyperliquid 4상태 `LIVE/STALE/RESYNCING/DISCONNECTED`. 첫 줄에 「언제 것인가」 없으면 아래 전부 못 믿는다.
2. **레벨+bp변화 스트립** (국고 3/10Y·IRS 1/3/5Y·KTB 선물·UST 10Y·USDKRW, 스파크) — Bloomberg WB 「레벨 옆에 변화」.
3. **커브 요약 + 체제 라벨** (3s10s·2s10s·스왑스프레드·「Bear Steep」 한 단어).
4. **왜 움직였나 타임라인** (시각순 3~5줄 + 글로벌 1줄: 주식→채권→FX→상품 순, Markets Wrap).
5. **수급** (투자자별·외인 선물·발행/만기 오늘분).
6. **다음 이벤트 D-n 카드** (금통위·FOMC·입찰·CPI: 컨센·이전·중요도 막대·FedWatch 확률 **크게**).
7. **전략실 상태 요약** (진행 n·다음 판정일·**미판정은 회색 잠금, 수익률 색 없음**).
8. **최신 메신저 호가 3건 + stale 배지** — ALLQ 「갱신시각 열」 + 20초 규칙.

**UX 규칙 10**: ① 모든 카드·표에 as-of, 20초/1영업일 넘으면 디밍+stale(숫자는 안 지움) ② **「없다」 셋 분리** — 데이터 없음(쿼리 성공)/소스 다운(실패)/아직 계산 안 함(사전등록) (Grafana No Data≠Error) ③ 브랜드 1색, 방향색 저채도, 표면 α 3~4단 ④ **bp 변화는 레벨 바로 오른쪽**, 탭숫자·우정렬·**−기호(괄호 금지)**, 행 28 ⑤ 플래시 300/페이드 700 배경만, `prefers-reduced-motion` 존중, 행 재정렬은 스프링 ⑥ 호가는 **딜러 태그·갱신시각·firm/indicative 를 열로**, 디밍 > 숨김 ⑦ **전략 상태기계를 1급 UI 로** — 등록(해시·동결일)→진행(D-n)→판정(통과/기각/판정불가), 라이브 실선·백테스트 점선·벤치마크 파선(Composer), 재배포 시 통계 리셋·로그 보존(QuantConnect). **조사한 어느 제품도 「사전등록→판정일→미판정」을 1급 UI 로 두지 않는다 → Argus 가 직접 설계** ⑧ `/`·Ctrl+K 팔레트 = 탭 1~9·종목/테너 점프·날짜/이벤트 점프·명령·전략 번호·frecency, 쓸 때마다 단축키 노출(Superhuman), 빈 입력 Backspace=상위 ⑨ 캘린더 행 = 중요도 막대·이벤트·기간·컨센·이전(개정)·실제·**서프라이즈 z(롤링 3년 σ)·반응 bp(±30분)** — 입찰도 같은 표(Bloomberg ECO) ⑩ 빈 상태 = 제목 1줄 + 설명 1문장 + CTA ≤1(동사+명사), 위젯 제목은 남긴다(Vercel Geist).

**서구 참고가 틀리는 한국 기대 5**: ① 상승 빨강/하락 파랑, 매수 빨강 바탕/매도 파랑 바탕 ② 호가 10단계·잔량 막대·좌우대칭형, **채권은 수익률과 가격 둘 다**(영웅문 1548) ③ **민평이 기준선**(3사→4사 평균, 민평수익률·민평가격·전일대비 열) — 서구 UI 에 자리 없음 ④ **억/조, 열 머리에 단위, 셀은 정수+콤마**(네이버·콕스톡) — K/M/B 축약 안 읽힘 ⑤ **D-n 카운트다운 + 한 단어 무드 라벨**(스탁이지 「오늘의 시장 보통이에요」).

표 수치: 행 **28 기본/24 밀집**(Carbon xs 24·sm 32, AG Grid 기본 42 는 너무 큼) · 플래시 AG Grid 기본 500/1000 → **300/700** · 호버/선택 있는 표는 지브라 금지, 헤어라인+호버 · sticky 첫 열은 **불투명 배경 필수** · 1280px 에서 8~10열 넘으면 첫 열 고정+가로 스크롤.

## R4 결과 — 차트 (⚠ 오너 결정 ④ 「단일 라이브러리」를 뒤집는다)

**「lightweight-charts 단일」은 틀렸다.** 필요한 10종 중 **6종에서 틀린다**: 등간격 범주 수익률곡선(v5 `createYieldCurveChart` 는 **선형 월축**이라 1Y~3Y 가 전체 폭의 7% 에 몰림 — 등간격은 `createChartEx`+`IHorzScaleBehavior` ~90줄 커스텀) · 히트맵(테너×섹터, 예제는 시간×가격 전용) · 서피스(없음) · 발산막대(시간축 전용) · 산점+회귀(산점 시리즈 없음) · 스파크라인 ×수백(인스턴스 과중). 단일로 가능한 유일 후보는 **ECharts 6**(10종 전부 내장, core 트리셰이킹 225KB gz, 3D 는 echarts-gl 리스크) — 단 캔들 UX·`update()` 스트리밍·번들에서 LWC 에 진다. ⚠ **ECharts 한국어 공식 문서는 없다**(zh/en 만 — 내 전제가 틀렸음).

### 채택: **최소 쌍 LWC 5.2 + ECharts 6.1(core)** + 스파크라인은 라이브러리 없이
| 규칙 | 간다 |
|---|---|
| x축이 **시간** · SSE append · 크로스헤어 동기 · 멀티페인 · 캔들+거래량 · 이벤트 마커(`createSeriesMarkers`+`vertical-line` 공식 플러그인) | **LWC** (61.6KB gz · 5.1 데이터 컨플레이션 · `addPane`) |
| **범주·통계·행렬·3D** — 수익률곡선(category 축, 코드 0) · 히트맵(`visualMap` 발산) · 발산/스택막대 · 산점+회귀(회귀는 앱에서 계산) · 히스토그램 · 서피스 | **ECharts** (`echarts/core` 트리셰이킹 · 6.0 다크 동적 전환) |
| **표 셀 안 스파크라인 ×수백** | **inline SVG `<path d>`** — `d` 를 렌더 밖(useMemo/워커)에서 미리, 고정 크기·`preserveAspectRatio="none"`·TanStack Virtual 로 보이는 행만. 보이는 패스 ~1,000 넘으면 uPlot(`dom.uplot:false`, 150×30). **LWC·ECharts 인스턴스를 셀마다 만드는 것 금지** |
| **3D 서피스** | 격리: `next/dynamic({ssr:false})` 지연 로드 라우트 하나. echarts-gl 2.1.0(ECharts 6 호환 선언, 단 issues 359·README 낡음) 우선, 회전 품질 문제면 `plotly.js-gl3d-dist-min`(568KB) 교체. **2D 히트맵 폴백 항상** |

- 둘 다 클라 전용 → 공통 `ChartClient` 경계(`'use client'` + `next/dynamic ssr:false`). 테마는 **`useChartTheme()` 한 훅**이 CSS 변수를 `getComputedStyle` 로 한 번 풀어 두 라이브러리 옵션 객체에 같은 토큰 주입(다크 토글 시 재해석).
- 수익률곡선은 경계 사례: 기본 **ECharts category**. LWC 페인과 크로스헤어·스타일을 맞추고 싶으면 `IHorzScaleBehavior` ordinal 구현 1개를 공용화(한 번 쓰고 재사용).
- **라이선스 할 일**: LWC 는 Apache-2.0 **+ NOTICE 문구·tradingview.com 링크 의무**(`attributionLogo:false` 로 로고를 꺼도 의무는 남음). ECharts 는 NOTICE 만.
- **버리는 것**: Recharts(10k+ 시계열 불가 — shadcn 기본값이라는 이유로 들이지 말 것, R3 의 「정적 ≤2k 점은 Recharts」 도 **ECharts 로 통일**해 라이브러리 셋을 둘로 묶는다) · Nivo(17개월 무출시) · Plotly 전체(1MB gz) · 상용 3종(AG Charts Enterprise $499·Highcharts $366/seat·SciChart $1,349 — 필요 기능 전부 OSS 쌍으로 충족) · uPlot+visx(22+50KB 로 가볍지만 툴팁·범례·캔들을 전부 손으로).
- shadcn 레지스트리 차트 키트: 공식은 Recharts 뿐. ECharts 용 `@devstool/shadcn-echarts`(★16, `resolveOptionColorTokens` 패턴만 참고) · `axicharts`(uPlot+ECharts 혼합) · **LWC 용은 없음**. TanStack Charts(v1.1, 43~50KB) 관찰 대상.
- 실례: TradingView 공식 「Yield Curve with Update Markers」(곡선 2겹, `createUpDownMarkers`) · `treasury-yield-summarizer`(Next 15.5+shadcn+Recharts category) · `yield-visualizer`(LWC 에 가짜 time=연수 넣고 축 숨김 — **전형적 꼼수, 하지 말 것**) · OpenBB Workspace(백엔드 Plotly JSON 렌더).

**→ 결정 ④ 수정안**: 「단일」 대신 **「둘, 규칙은 x축」**. 오너 재확인 필요(§오너 결정).

## E3 결과 (후반) — 캐논과 두 설계문서의 모순 넷 + 데이터 신선도

### `@theme` 동결 전에 정할 모순 넷 (읽어서 풀 수 없는 것, 측정이 정한다)
| # | 모순 | 어디 | 처방 |
|---|---|---|---|
| 1 | **방향색 hex** — `PLAN_argus_build` §2 는 `#DE2B39/#2171EB`(v3 P0 수락 값, CDS 표면에서 worst 4.66/4.54), `desk/theme/direction.css` 는 **`#b81d29/#125bc9`**(−10pt 재수정, **선택 행 틴트 위에서** 측정, worst 4.67). Argus 라이트 표면은 **`#F2F2F2` 이지 흰색이 아니다** — v2·v3 둘 다 **회색 표면이 정확히 이 쌍이 깨지는 자리**라고 쟀다(`bgAlternate #eef0f3`: up 4.08 / down 3.98 수리 전) | 두 문서 + 두 CSS | ✅**닫힘 2026-11-02** — `tools/contrast_grid.py` 로 Argus 표면에서 다시 쟀다. ⛔**물려받은 셋이 전부 떨어졌다**: v3 쌍 24칸 중 21칸 미달(worst 3.25) · desk −10pt 9칸 미달 · US 쌍 9칸 미달. 「desk 쌍이면 될 것」이라던 내 예상도 틀렸다. 통과안 셋 중 **표면을 안 건드리는** 쌍 채택(worst 4.62). 값은 `apps/web/theme/direction.css` 가 정본이고 여기 적지 않는다 |
| 2 | **브랜드 팔레트** — `DESIGN_argus_IA-MECE` §5 는 골드만 블루(`#7399C6/#1F4E8C/#0B1F3A/#061225/#0D2240`), `PLAN_argus_build` §2 는 네이비/골드/틸. **두 체계** | 두 문서 | ✅**닫힘 2026-11-02** — IA-MECE §5 를 네이비·골드·틸로 교체하고 §0 요약은 값을 빼고 §5 를 가리키게 고쳤다. 덤: 골드는 빨강·파랑과 색상이 아예 달라 **브랜드색↔하락 파랑 충돌 자체가 사라졌다** |
| 3 | **행 28 / 반지름 8** — `PLAN_argus_build` §2 가 적었으나 캐논 `STEP` 은 **22(읽기)/26(클릭)** 이고 「**여섯째 세로 눈금이 필요해 보이면 대개 안 맞춘 것**」, v3 는 CDS 기본 8 대 Advanced 6 을 재서 **6 을 골랐다** | 캐논 vs 내 계획 | **22/26 + radius 4/6 유지**. 28/8 로 가려면 램프를 다시 유도하고 **이유를 주석에**(「벗어나야 하면 왜인지를 남긴다」). R3·R6 의 「행 28」 권고는 캐논 측정 앞에서 물러남 |
| 4 | **둘째 서체** — 계획은 JetBrains Mono(R3 는 Geist Mono)를 숫자에. 그러나 **`10_tools/` 에 없고**, `type.css` 머리가 반대를 길게 논증: 한 칸에 라틴/한글 섞이는 게 보통이라 「**두 서체 = 두 베이스라인·두 메트릭, 서식 최대치로 잰 열 폭이 절반의 문자열에서 안 맞는다**」. Pretendard 가 이미 tabular(`.sr-tnum`). desk 캐논은 모노를 **기계 식별자에만**(`.sr-mono`, weight 400: 「한글 하한 500 은 한글 획 규칙이고 여기 서는 건 ASCII 식별자」) | 캐논 vs R3 | **숫자는 Pretendard tnum, `ui-monospace` 는 식별자(코드·ISIN·해시)에만.** R3 의 Geist Mono 권고는 미적 근거, type.css 는 측정 근거 → 캐논이 이긴다 |

+ 이식이 강제하는 결정 하나: **`--color-line` 은 `align-scale.test.ts` ⑥ 의 금지 문자열**(존재하지 않는 CDS 이름을 사람들이 자꾸 써서). Argus 헤어라인은 **`--color-border`** 로 이름 짓고 금지는 유지.

### 데이터 신선도 — 화면 37칸 중 🟢22 · 🟡7 · 🔴5 · ⚪3
**🔴 6주 넘게 멈춘 5**: 매크로›지표 대시보드(`krw-macro-vintage/out/*.csv` 2026-09-16) · 매크로›FX·CRS(`krw-crs` 09-07 — 수동 Infomax `ratesplus.csv` cp949 115열 / `krw-neer` 09-08) · 캘린더›발행·입찰 **KR 쪽**(`ktb-supply` 09-08 / `auction` 08-04 — **재정경제부 robots.txt 가 스크래핑 금지 → 수동 투입**; US 쪽은 🟢) · 리서치›금통위(`bok-mpc-sentiment` 09-18, `mpc_now.py`·`mpc_watch.py` 는 있으나 미등록) · 전략실›레인 보드(`\Troika\LaneBoardBake-0850` 이 **문서엔 있고 작업 목록엔 없다** → 사실상 수동).
**재지정 셋으로 🔴→🟢 (새 수집 0)**: ① 지표 대시보드 빈티지를 `store_clean/oecd_vintage.parquet`(live, 10시)에서 ② NEER 를 `store_clean/ecos.parquet`(9·17시) + `bis_eer.parquet` 로 재구성 ③ 입찰 화면의 금리 반쪽을 `store_clean/ecos.parquet` 에서. **입찰 표 자체는 라이브 경로 없음 → 수동 유지**, 화면 stale 칩은 사실만(「수동 투입 대기」), 원인 추정 금지(캐논 §오류 문구).
**입찰 화면 규약(레인에서 상속)**: `surprise_std` **양수 = 약세** · z 는 테너별 730일 롤링·**closed-left**(당일 제외)·min 8·ddof=1 · 같은 날 같은 테너 다른 회차는 **dual tranche 지 중복 아님** · `mmp_yield_pct`/`tail_vs_mmp_bp` 는 **의도적 NULL** · 「진짜 auction tail(낙찰−1pm WI)은 무료 소스에 없음」 → `btc_z`/`dealer_takeup_z` 는 프록시라고 화면이 말해야 한다(「0 과 아직 못 잰다 를 섞지 않는다」). ⚠ IA 문서의 「993건」 vs 파일 2,245/2,030행 + 별도 워크북 — 대사 필요.
**금통위 화면 규약**: `features_X.csv` 299행(286 완결, 톤 `S`·`S_rung`·`hawkB`…) · 톤 방법이 Lee–Kim–Park(2019)에서 **문서화된 이탈 둘**이고 부호만 변형 `TONE_sign` 을 나란히 계산 → **`TONE` 만 보여주면 이탈을 숨긴다, 둘 다** · 레인은 **동결 사전등록**(`PHASE1_PREREG01.md`, 「§5 검정 실행은 오너가 승인 을 치면」) → 미승인 검정 결과를 발견처럼 내면 안 된다.
**🟡 레인 구동 7**: MR 격자(ktb-macro-ta) · 국면 · 전이 경로 · 서프라이즈 베타 · 커브 스코어러 · 매크로 티켓(`macrolens.{query,analogs,expression,timing,sizing,risk,postmortem,ticket,render}` import 가능, 대화형) · 선물 틱·플로우. 전략실›BSS 페이퍼는 🟢(`KrwBssPaper` 08:15). 리서치›글로벌 뉴스 🟢(`imx-globalfin-tick` 06:55/18:25, SQL `bbg_data.timeseries` — `inserted_at` UTC·`trade_date` 어제). 캘린더›지표 🟢(`bok_schedule.parquet` 의 `publict_at_kst` 가 **유일한 국내 분 단위 공표시각**).

## E3 결과 (전반) — 캐논·가드 이식·토큰·하네스·데이터층

### 캐논 10 (`desk/CLAUDE.md`, 원문은 `sauron-v2/CLAUDE.md` 에서 옮김 — 「규칙이 다른 리포에만 있으면 없는 규칙」)
크기 체계(모든 치수가 램프에서, 「까닭 없는 수는 결함」, `caption` 금지, 한글 10px↓은 500↑) · 얼라인 8조(컨트롤 등고 32·라벨 위·바닥 정렬·숫자 우측 tabular·같은 위계 같은 패딩·「스크린샷은 가드가 아니다」·가로도 잰다·같은 것은 한 번만) · **방향색은 변화분에만**(DV01·캐리·포지션·z 는 방향 아님, 변화 셀은 네 부품 한 벌, KR/US 스위치는 색만) · **말줄임 절대 금지**(「허용 목록은 없다」, 겹침도 같은 등급) · 낱말 중간 줄바꿈 금지(`body{word-break:keep-all}` 한 번) · 키보드(「마우스로 되는 건 키보드로도」, 과녁 24px 판정만 넓힘, 「소스 주석에만 있는 단축키는 없는 기능」) · **화면은 셈하지 않는다**(`reduce` 는 `lib/windows.ts` 한 곳, 「0 과 아직 못 잰다를 섞지 않는다」) · 그려 봐야 아는 것(가드는 글자를 본다 → 하네스, 「재는 쪽이 틀린 것」 4중 3, **새 검사는 심은 결함에 빨개지는지 먼저**) · 오류 문구(404 가 말하는 사실은 하나) · 가드 범위(좁게 잡지 않는다 — 세 번 재발).

### 가드 9 이식 판정 (전부 정적 소스 grep + CSS 읽기, node env, jsdom 없음)
| 가드 | 의존 이름 | 판정 |
|---|---|---|
| `_source.ts` · **no-midword-break** | `body`, globals.css | ✅ as-is (+`break-all`·`wrap-anywhere` 유틸 패턴 추가) |
| **no-ellipsis** | — | ⚠ alias — **`truncate`·`line-clamp-N` 유틸 패턴 추가 필수**(shadcn 예제 절반이 `truncate`) |
| **no-screen-arithmetic** | `lib/windows.ts`·`format.ts`·`panels/` | ⚠ alias(경로만) |
| **direction-color** | **`--sr-up` `--sr-down`**, `[data-conv='us']`, `sr-up/-down/-tint`, `lib/format.ts`, `DeltaCell.tsx` | ⚠ alias(이름 유지) + **브랜드색 숫자 금지 확장** |
| **table-style** | `sr-table`·`sr-table-pick`·`sr-num`·`sr-tnum` | ⚠ alias — shadcn 은 진짜 `<table>` 이라 파서 유지, `<TableHead/Cell>`·`text-right`·`p-N` 패턴 추가 |
| **keyboard** | `sr-table-pick`·`sr-a11y-only`·`aria-current`·`lib/shortcuts.ts` | ⚠ alias — canvas 차트라 `aria-live` 가 더 중요, Radix/Base Tabs 는 네이티브 |
| **align-scale** | `STEP`(TS 파싱)·`minHeight` 금지·**`--color-line` 금지어** | 🔧 **rewrite ~60%** — TS `export const STEP` 파싱 → CSS `--row-*` 파싱, `h-N`/`h-[Npx]`/`min-h-` 추가, CDS 금지어 삭제. ⚠ 4번 테스트가 `SCALE.panelHead` 를 찾는데 이름이 없어 **지금 공허하게 통과** |
| **size-system** | `STEP/SPACE/TYPE/…`(TS import)·`sr-axis`·`measure/*` 존재 | 🔧 **rewrite ~50%** — CSS var 파싱, 「테마가 램프를 먹음」→「`@theme` 가 Tailwind 기본 `--text-*`/`--spacing` 을 `initial` 로 지움」, viewBox 검사는 canvas 라 하네스로 |
| **contrast** | `--sr-up/-down/-surface/--color-fg/-bg`, 네 선택자, 8조합 ≥4.5 | ⚠ alias + **재측정 필수** — `SURFACE/FG` 가 CDS 실측 하드코딩(`#fff`/`#0a0b0d`), Argus 바닥 `#F2F2F2` → 8조합 다시. Tailwind 에선 소스에서 읽을 수 있어 하드코딩 한계가 사라짐 |

### 토큰 매핑 (옛 → `@theme`) — 방향축은 **이름 그대로**(가드가 정규식으로 읽는다)
- `--sr-up/--sr-down/--sr-surface` **유지** · `[data-conv='us']` 블록은 일반 CSS 로 유지(`#087245/#bf1d2c`) · `.sr-up/.sr-down/.sr-*-tint` 클래스명 유지(틴트 = `color-mix(in srgb, var(--sr-up) 11%, var(--sr-surface))`) · 참조선 `--sr-ref*`·수급 `--sr-flow-1..4`·객체 `--sr-obj-*`(7) 동일.
- 표면·잉크: `--color-bg`(`#F2F2F2`/`#011927`) `--color-fg`(`#0D2240`/`#FFF`) **유지** + 신규 `--color-card`(`#FFF`/`#012A41`) `--color-surface-2`(`#EEE`/`#023346`) `--color-surface-3`(`#DFE9F1`) `--color-control` **`--color-hairline`**(`#D9D9D9`/`#0F4258` — `--color-line` 은 금지어) `--color-line-strong`(`#ACACA9`) `--color-fg-muted`(`#7F7F7F`) `--color-fg-secondary`(`#404040`) `--color-popover`·`--shadow-popover`·`--color-scrim`.
- 타이포(`TYPE` + v3 ADVANCED_SCALE): `--text-title` 14/18/600 · `--text-strong` 12/16/600 · `--text-body` 12/16/400 · `--text-label` 11/14/400 · `--text-legal` 10/14/**500** · `--text-micro` 9/12/500 + 신규 `--text-stat/-lg/--text-display` 16/24/32 · `--font-weight-regular/medium/strong` 400/500/600.
- 밀도: `--spacing-0/0.5/1/1.5/2/3/4` = 0·2·4·6·8·12·16 (**`--spacing: initial` 선행**) · `--row-head/-control/-pick/-body/-colhead/-grid` = 40·32·26·22·20·18 · `--radius-control/-panel` 4/6 · `--mark-hair/-line/-dot` 1/2/3(간격과 분리 — 「간격은 비움, 이건 그음」) · `--rail-width` 88 · `--topbar-height` 48(+1) · `--chart-*`(520·176·88·32·48·8·24·3·12·2/1).
- 모션(`motion.css` 그대로): `--duration-fast/-base/-exit` **120/220/160ms**(퇴장<등장) · `--ease-out: cubic-bezier(0.32,0.72,0,1)` **곡선 하나뿐** · 누름 `button:active{transform:scale(0.97)}` 요소 선택자 하나 · 감속은 두 겹(`0.01ms !important` + 토큰 0ms — `0` 이면 `transitionend` 안 옴).
- 폰트: `10_tools/Pretendard-1.3.9/web/variable/woff2/PretendardVariable.woff2` **있음** → `public/fonts/`, 패밀리명 **`Pretendard SR`**(`Pretendard` 아님), `font-weight: 45 930`(**실측 축**, `100 900` 아님), `font-display: block`(swap 은 열 폭이 튄다), **`local()` 절대 금지**(「이 데스크에 Pretendard 가 없어 `local()` 전부 미스 → 몇 달간 조용히 Malgun」·「Malgun 은 3중량이라 550/600/650 이 같은 Bold 로 스냅」). 모노 `ui-monospace` 식별자만.

### measure 하네스 (CDP over WebSocket, 의존성 0 — Playwright 아님)
`pnpm dev` + `chrome --headless=new --remote-debugging-port=9222` + `pnpm measure` · env `SAURON_URL/CDP_PORT/SAURON_PATHS/SAURON_W="1600,1280,1152"/SAURON_MODE="light,dark"`. 재는 것: 폭 셋 기본(「옵션으로 두면 다음 사람도 기본만 돌린다」) · 라이트+다크 둘 다 · **24px 과녁 + 간격 예외**(지름 24 원이 이웃과 안 겹치면 통과) · 대비 8조합 ≥4.5 **+ 흰↔검=21 자기검사 먼저**(`color(srgb)` 0~1 vs 0~255 오독 **3회 재발**) · 잘림·겹침·낱말 쪼개는 선언·`body` keep-all·화면밖·빈 표면 · 앉음 판정 = 보이는 요소 수 2회 연속 같을 때. **Argus 로 돌리려면 바꿀 것 7**: ready gate · 표면 목록(29→20 라우트, 더 단순) · 램프 리더(TS→CSS 변수) · **차트 검사**(canvas 라 viewBox 무의미 → 컨테이너 폭 ↔ 차트 보고 폭) · 테마 스위치 구동 · 프로브 선택자 · 클래스명. ⚠ 「dev 서버 CSS 는 조용히 낡는다 — 재기 전 `.next` 삭제」(3회). **심은 결함**: `sauron-v3/docs/selftest.mjs` DOM 플랜트 8건(`String.raw` 필수 — 3회 밟음) · `plant.py` 소스 플랜트 8건. `widths.mjs`(열 고유 필요폭 실측)는 통째로 가져올 가치.

### salt-mockup 교훈 (JPM Salt DS 1.73 실험 → shadcn 에 주는 것 5)
간격 램프 통째로 같고 타이포 5중 4 같았음 = **캐논은 이식 가능**. 그러나 **제공자도 캐논에서 면제 아님**(Salt `Dropdown` 이 ellipsis, 표 패딩 5px 램프 밖). 다섯 결함은 **소스로는 안 보였다**(런타임 주입 CSS·`inline-flex` 베이스라인 1px·`border-collapse` 반픽셀·`content-box` 패딩 두 번) — 「눈으로만」. → ① 벤더 CSS 를 캐논에 먼저 대조(shadcn 예제 절반이 `truncate`, 여러 컴포넌트가 `line-clamp`) ② **shadcn 이 Salt 보다 유리** — 복사해 오는 소스라 「나중에 와서 못 덮는다」가 사라지고 `truncate` 를 근원에서 지운다 ③ **밀도가 남의 시스템이 틀리는 단 하나**(Tailwind 기본은 Salt high 보다 헐렁) ④ 등고를 전역으로 덮지 말고 표 행 높이는 제 토큰에서 ⑤ `widths.mjs` 이식.

### 데이터층
- **collect 29소스** → `store/<id>/<id>.parquet`(원장+raw 바이트+`runlog.jsonl`) → **`store_clean/<id>.parquet`**(+보간층 5개 `*_analysis_interp`, 전 행 `pit_safe=false`). KR 시장 6(`krx_*` 19·22시, `fsc_*` 9·19시) · `ecos`(9·17, **`bok_schedule.publict_at_kst` 조인 없이 쓰면 엠바고 위반**) · `bok_schedule`(7시) · 해외 8(`treasury_curve`·`fred`·`nyfed_acm`·`ecb_curve`·`cboe`·`nyfed_sofr`·`fiscal_dts`·`treasury_announced`) · 주간/월간 8(10시) · 일정 3 · 사내 DB 3(`db_flow_ktb`·`db_flow_recon`·`db_foreign_holdings`, 22·8시, `BW_MYSQL_*` 없으면 **조용히 SKIP**). `catalog.toml` 은 **생성물**(원본 `config/cleaning_rules.toml`·`collect_schedule.toml`·`sources_{kr,gl,db}.py`).
- `keys.py` 사슬: `os.environ` → `03_data/.env`(KRX) → `01_research/project_bigfoot/.env`(ECOS·FRED) → `02_apps/rawdata/.env`(DATAGO·DART, **BOM** → `utf-8-sig`). 「키는 절대 출력하지 않는다」.
- **MySQL**: 세 리포가 같은 규율·독립 코드(`mysqldb.py`·`collect/dbro.py`·`ktb-macro-ta/sqlsrc.py`, 「리포 둘 이상을 import 로 엮지 않는다」). env `BW_MYSQL_{HOST,PORT,USER,PASSWORD,DB}` 다섯·기본값 없음·죽는 시점은 첫 연결. 읽기 전용 두 겹 = 정규식(`SELECT|SHOW|DESCRIBE|EXPLAIN|WITH` + 복문 거부) + **`SET SESSION TRANSACTION READ ONLY`**(dbro/sqlsrc). **Argus 권고 = dbro 의 가드 + mysqldb 의 풀**(`pool_size=5, max_overflow=5, pool_recycle=1800, pool_pre_ping=True` — 원격 MariaDB 유휴 연결이 죽는다).
- 스키마 생사: `bbg_data.timeseries` **유일하게 살아있는 글로벌 창고** · `ydb.global_rates` **사망 2025-11-26** · `infomax.ust_intra` **사망 2026-02-13** · `<dbname>.mkt_irs_close`(IRS 종가 정본, PK·인덱스·`updated_at` 없음) · `` `DB_FI(by ky)` `` 는 백틱 필수. 규약: KRW IRS 할인은 **`df_linear_rate`**, `df()` 신규 금지, 별칭 import 금지.
- 화면 앞 절반(오늘·시장·커브·호가 9칸) 전부 🟢. 수급 정본 = `db_flow_ktb.parquet`(8.38MB, **2001~, 주체 11분류**).
