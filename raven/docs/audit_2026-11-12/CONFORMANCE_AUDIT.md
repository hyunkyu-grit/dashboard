# Argus 명세 적합성 감사 — 2026-11-12 (읽기 전용)

가지 `ui/interface-foundation` · HEAD `34d567e` · 감사 서버 `:3185`(빌드 폴더 `apps/web/.next-audit`, 감사 끝에 내림) · Playwright 1920×1080 + 1440×900 · 55 화면 × 2 폭 = 110건.

같이 있는 파일: `MEASUREMENTS.md`(M1~M12 교차표) · `<route>@<WxH>.json`(원자료 110) · `SUMMARY.json` · `shots/`(238장 — 화면 110 + 호버 128) · `git_status_mid.txt` · `git_status_after.txt`.

판정 낱말 — **PASS** 그대로 맞음 · **PARTIAL** 맞는데 어긋난 데가 있음(적음) · **FAIL** 안 맞음 · **N/A** 그 화면·기능이 없음(어디로 갔는지 적음) · **DEFERRED** 그 일을 맡은 세션이 안 끝남.

---

## 0. 한 장 요약

| 명세 | PASS | PARTIAL | FAIL | N/A | DEFERRED | 항목 |
|---|---|---|---|---|---|---|
| A home/now 수리 | 2 | 4 | 2 | 0 | 0 | 8 |
| B home/now 표 배치 | 1 | 1 | 1 | 0 | 0 | 3 |
| C Flow 재건 | 2 | 1 | 5 | 0 | 0 | 8 |
| D 커브 섹션 | 1 | 4 | 3 | 0 | 0 | 8 |
| E 차트 툴팁 | 0 | 0 | 0 | 0 | 6 | 6 |
| F 장전 공유 규칙 | 0 | 0 | 3 | 0 | 0 | 4 (F4 보고만) |
| **합** | **6** | **10** | **14** | **0** | **6** | **37 / 37 판정** |

**한 줄로**: 표 머리글이 전 화면에서 링크 파랑이고(980건), 변화 칸이 화면마다 다른 꼴(화살표 ↗↘ 39표 ↔ 부호 +/− 6표)이고, 커브 「커브」탭·크레딧 홈 패널·Flow 보유 화면은 명세 전과 같은 모양이며, 툴팁 패스는 **시작도 안 됐다**. 수급 음영은 1년의 43~73%를 칠해서 쓸모 기준(40%)을 넘는다.

### 0.1 말한 것 ↔ 잰 것 (「끝났다」고 적혔는데 FAIL·PARTIAL 인 것)

| 보고서가 적은 말 | 잰 것 | 판정 |
|---|---|---|
| `HOME_NOW_TABLE_DIAG.md:53-63` 「`.sr-table th { color: var(--color-accent) }` … 수식 클래스에서 머리는 둘째 글자색 … 으로 덮는다」 | `apps/web/app/globals.css:557` 에 그 줄이 **그대로** 있다. 1920 폭 전 화면 링크 파랑 글자 **980건**, `th.sr-num` 462 + `th` 254 | FAIL (B3·M3) |
| `HOME_NOW_TABLE_DIAG.md:68-70` 「열 폭 `table-layout auto` … 명세가 고정 폭을 못박는다」(고칠 것 표) | home/now 표 8개 중 7개 `table-layout: auto`(M7) | FAIL (B3) |
| `HOME_NOW_TABLE_DIAG.md:72` 「히트맵 토글 … 패널 머리 오른쪽으로」 | 머리 오른쪽에 `1M 3M 6M` 있음(`shots/home_now@1920x1080.png` 920~1030px) | PASS (A4) |
| `HOME_NOW_FIX_DIAG.md:136-142` 「Curve and Fly·Spread·Credit·Currency·Commodities 변화 칸 **회색**」 | 지금은 전부 색 있음 — M4 home/now 변화 칸 64건 색, 회색 0 | PASS (A8) — 보고서가 **낡은 쪽** |
| `HOME_NOW_FIX_DIAG.md:95` 「Credit — 1Y bp 는 1Y 테너 스프레드가 맞고 …」 | 명세 A5 는 `6M·9M·1Y·3Y` 네 테너를 요구. 화면은 `종별·1Y bp·수준·변화 bp·%` | FAIL (A5) |
| `HOME_NOW_FIX_DIAG.md:119-127` 「말풍선 — **없다** … `subscribeCrosshairMove` 0건」 | 이제 있다 — `components/charts/TimeSeries.tsx:502` · 호버 25%/85% 둘 다 `visx-tooltip` 한 상자(M10). 다만 명세 E2 의 **계열별 말풍선**이 아니라 **옛 한 상자**다 | PARTIAL (A6) |
| `FLOW_REBUILD_DIAG.md` 최종 보고 「Screen 1 — Panel A + 음영 그림 둘」 | Panel A 는 섰다. Panel B(σ 띠·롤 빗금·격차 칩·테너 토글)와 Panel C(크레딧 스프레드 vs 매수 주체)는 **없다** — 그 자리에 「누적 포지션」·「일별 흐름」 둘 | FAIL (C4·C5) |
| `FLOW_REBUILD_DIAG.md` 「신호는 음영 창으로만」 | 음영이 1년의 **43~73%**(국채선물 12계열) · 창 19~39개 · 중위 길이 2~3일 ⇒ 「늘 켜진 신호」 | FAIL (C6) |
| `CURVE_SECTION_DIAG.md §7` 「Tab 2·3·4 C+R·% 열 · 등급·섹터 간 · Tab 5 콘」 | 금리·스프레드·크레딧 열은 섰다(D3·D4·D6 PARTIAL). **「커브」탭(D2)은 손도 안 댔다** — 선 겹침 그림 + Δ 막대 판 + 1년 전 선 그대로 | FAIL (D2) |
| `PROMPT_next_2026-11-12_defs-lock-tooltip.md §6` 「세션 B(차트 툴팁·끝 라벨 §3)는 **안 했다**」 | 맞다. `docs/tooltip_pass/REPORT.md` 없음 · 커밋 없음 | DEFERRED (E) |
| `PROMPT_next_2026-11-12_cal-tabs.md §7` 「`cal/moef`·`cal/bok` 둘 다 200」 | 200 맞음. 단 둘 다 표가 패널 안에서 구른다(M2: moef 3개·bok 4개, 그중 하나 4,577px) | 범위 밖(보고만) |

### 0.2 화면 셋 이상에 되풀이되는 결함 — 건수 순

| # | 결함 | 화면 수 | 건수 | 뿌리 (`file:line`) |
|---|---|---|---|---|
| 1 | **표 머리글·줄머리가 링크 파랑** | 55/55 | 980 (1920) | `apps/web/app/globals.css:557` `.sr-table th { color: var(--color-accent) }` — `th` 하나가 열 머리와 `scope="row"` 줄머리를 둘 다 칠한다 |
| 2 | **변화 칸이 두 꼴** — 화살표 `↗ 10.0`(39표) vs 부호 `+18,208`(6표: flow/recap·curve/*·scan/mr?v=plan) | 44표 | — | 화살표: `apps/web/lib/format.ts:110-111` → `components/DeltaCell.tsx`. 부호: `app/(shell)/flow/_parts.tsx`·`components/curve/*`. **같은 뜻의 칸이 부품 둘**이고 명세(C3·커브 결정 「No arrows」)는 부호 쪽 |
| 3 | **표가 `table-layout: auto`** | 54/55 | 108표 중 107 | `.sr-table` 에 `table-layout` 선언 없음(`globals.css:526-535` 근처) — 명세 B3 「fixed」 |
| 4 | **마지막 줄 밑선 1px** | 50/55 | 100+표 | `globals.css:566` `.sr-table td { border-bottom: … }` 에 `tr:last-child` 예외 없음 |
| 5 | **머리/몸통 정렬이 다른 글자 열**(`th` left ↔ `td` start) | 45/55 | 200+열 | `globals.css:558` `text-align:left` vs `td` 기본 `start` — 값은 같은 쪽이라 **눈엔 안 보임**, 자로는 다름. 고칠 것은 자(M7)쪽 |
| 6 | **패널 안 스크롤** | 27/55 | 97요소 | 허용 셋(대차 표·장전 글 열·Recap — Recap 은 지금 안 구름) 빼고 **90여 개**가 위반. 뿌리는 `components/ScrollPort.tsx`(모든 패널 몸통이 `overflow-auto`) — 표가 길면 늘 구른다 |
| 7 | **화면 위 개발자 글자** (`infomax_API.…`·`bbg_data.timeseries`·`.json`·`줄 15`·`음수 행`) | 33/55 | 86 | 패널 `source` 줄에 덤프 원천 이름을 그대로 적는 관행 — `components/PanelGrid.tsx` `source` prop 과 각 화면의 `source={…}`(예 `app/(shell)/flow/_Board.tsx:110`, `lib/home.ts:526`) |
| 8 | **FitChart y 눈금이 「위·중간·아래」 셋** (4/−17/−38) | 8그림 | 8 | `components/charts/FitChart.tsx:123-130` `ticks()` 가 `hi·mid·lo` 만 찍는다 — 「{1,2,5}×10ᵏ 등간격·0 포함」이 아예 없다 |
| 9 | **LWC x 축 서식 섞임** (`11-10 · 26-01 · 03-03`) | LWC 21그림 | — | `components/charts/TimeSeries.tsx:403` `tickMarkFormatter` 가 1월만 `YY-MM` |
| 10 | **끝 라벨이 플롯 안에 선다** (LWC 내장 last-value) | LWC 선 그림 | — | `components/charts/TimeSeries.tsx:478` `lastValueVisible: true` — 명세 E4 는 「내장 끄고 플롯 밖 알약」 |
| 11 | **옛 한 상자 툴팁** (계열별 말풍선 아님) | 9그림 호버 | — | `components/charts/ChartTip.tsx:33` `TooltipWithBounds` 한 상자 — 세션 B 미착수 |
| 12 | **체크박스 자리 제각각** — 체크→라벨 틈 12~20px | home/now 6표 | — | 라벨 쪽 `padding`/열 폭이 표마다 다름(`FiccTable.tsx` 열 폭 상수 없음, `GlobalYields.tsx:29` 만 `W`) |

### 0.3 고치는 묶음 — 폭발 반경 순

**묶음 1 — 공유 토큰·부품** (한 번 고치면 1·2·3·4·5·7·12 가 전 화면에서 같이 닫힌다)
- `apps/web/app/globals.css` — `.sr-table th` 색(557)·`table-layout: fixed`·`tr:last-child td { border-bottom: 0 }`·`th`/`td` `text-align` 통일.
- `apps/web/components/DeltaCell.tsx` + `apps/web/lib/format.ts:110-111` — 글리프를 부호로(명세 C3 · 커브 결정). ⚠ `guards/delta-shape*` 의 래칫이 **새 파일**만 재므로 옛 44표는 가드가 안 잡는다 — 래칫의 기준선을 같이 내려야 한다.
- `apps/web/components/PanelGrid.tsx` `source` — 화면 글자에서 원천 식별자를 빼고(툴팁·info 로) 각 화면의 `source={…}` 문자열 33곳.
- `apps/web/components/ScrollPort.tsx` — 기본을 `overflow: hidden` 으로, 허용 셋만 `scroll` 을 켠다(오너 11-03 「상자 안 스크롤 유지」와 명세 M2 가 **충돌** — 오너 결정 필요).
- 닿는 파일: `globals.css` · `DeltaCell.tsx` · `format.ts` · `PanelGrid.tsx` · `ScrollPort.tsx` · `guards/delta-shape-allowance.json`. 다른 세션과 겹치기 쉬운 파일은 `globals.css` 하나.

**묶음 2 — 차트 래퍼** (8·9·10·11, 명세 E 전부)
- `apps/web/components/charts/FitChart.tsx:123` `ticks()` → nice-step(1·2·5×10ᵏ, 0 포함).
- `apps/web/components/charts/TimeSeries.tsx:403`(x 서식 하나) · `:478`(`lastValueVisible:false` + 바깥 알약) · `:335/:502`(계열별 말풍선·35% 뒤집기·4px 떼기·단위 포맷터 공유).
- `apps/web/components/charts/ChartTip.tsx` — 한 상자 → 말풍선 목록(≤6)/목록(>6).
- 닿는 파일: `charts/FitChart.tsx` · `charts/TimeSeries.tsx` · `charts/ChartTip.tsx` · `charts/series.ts`(끝 라벨 색). 화면 파일은 안 건드린다.

**묶음 3 — 화면별 남는 것**
- home/now: `FiccTable.tsx`(Credit 열 6M·9M·1Y·3Y·변화·% · 부제) · `lib/home.ts:166-171`(`pctOfBp` 5bp 가드) · `GlobalYields.tsx`(머리 날짜 하나) · `FactorGrid.tsx`(머리 메타 한 줄 `<date> - 조달 CD 91일 - 3M - bp`).
- flow: `app/(shell)/flow/_Board.tsx`(Panel B σ띠·롤 빗금·격차 칩·테너 토글·범례 · Panel C 크레딧 vs 주체) · `lib/signal.ts`(문턱 — 음영 43~73% → 40% 아래로: 연속 ≥3 이 주범, 아래 C6) · `flow/holdings/page.tsx` 전면(KPI 4·열 8·토글·대차 그림).
- curve: `curve/curve/CurveTab.tsx`(range-dot · 1Y 자리 줄 · Δ 판 제거) · `curve/curve/Matrix.tsx` + `components/curve/HeatMatrix.tsx`(D5 행렬 규격·색 토글) · `curve/spreads/SpreadsTab.tsx`(PCA z 열) · `curve/credit/CreditTab.tsx`(기본 6열 · 순위 판 3열 라벨 막대) · `curve/factor/*`(공유 규칙).
- today/home: 공유 규칙만(F) — 묶음 1·2 가 닫으면 남는 것 없음.

---

## 1. Phase 0 — 재고

### 1.1 git

`git log --oneline -40` (HEAD `34d567e`):

```
34d567e P1-B: Scenario 두 탭 — 북 공유 · 줄별 분해 · 낙폭 · 탭 셋 은퇴
942dd34 인계문 둘 — §4.1·세션 A 끝남 · cal-tabs §3 닫힘 (2026-11-12 저녁)
b29972e GAP_OWNERS — risk_factor.json 주인을 curve/factor 로 (탐색 10→4 를 따라)
d06ad75 탐색 10 → 4 + PCA 는 커브로 ([OWNER 2026-11-12 §0 ①③] · defs-lock 인계문 §4.3 세션 A)
f0fc5f3 머지 defs-lock → ui/interface-foundation ([OWNER 2026-11-12 §0 ②] 「Argus 만, 지금 상태로 머지」)
4bdb109 진단서 둘 최종 보고 + 인계문 갱신 (2026-11-12 저녁)
18ef5e0 변동성 — 「콘」 보기 + 분포 자리 칸의 회색 음영 제거 (명세 Tab 5)
2bc7871 그 산출물 (스프레드 1Y·3Y 자리 포함)
65fa2b7 크레딧 — 1Y·3Y 를 **스프레드** 자리로, 「금리 3Y」 를 따로 (명세 Tab 4)
0b264fa C+R/σ — σ 단위(%→bp) 맞춤. 금리 탭에서 +106 이 섰다(눈으로 잡음) · 시험 추가
dfcfe70 커브 — 3M C+R · C+R/σ · % 열 + 「등급·섹터 간」 묶음 (명세 Tab 2·3·4)
a5a9b2f 수급 8탭 → 2탭 — 옛 주소 여섯 되보냄 · 대차 대사 → `/admin/data-status`
fd0a39f 수급 `/flow` — 명세 Screen 1 (Panel A + 음영 그림 둘)
dbca6f0 인계문 — 오너 결정 넷 + 병렬 실행 계획 (defs-lock·4탭·툴팁)
3c7dad3 인계문 — defs-lock 닫기 + 차트 툴팁·끝 라벨 패스 (2026-11-12)
2133e2f 인계문 — 캘린더 기재부·한국은행 두 탭 (2026-11-12)
37784e0 DEFS-LOCK — 같은 이름 / 다른 셈을 4탭 재설계 전에 잠근다
74ec174 캘린더 › 기재부·한국은행 두 탭 — 평면 표 둘을 2×2 틀로
ddfb5d7 흐름의 자리 — 누르면 분포가 뜬다
1cdddaf 커브 — 3년 자리 칸 (25년 이력을 실제로 쓴다)
fdf4f3d 수급 › 흐름의 자리 — 화면 신설
63317a5 SQL 레인 닫음 — 테이프 둘은 ③「매일 오나」에서 떨어진다
eeb0ca8 그 산출물 (6,400일 · 2001-01-02~)
cc2d215 크레딧 커브 — 원천을 25년짜리로 (값은 안 바뀐다 · 1,683→6,400일)
8ca0817 인계문 — ② 닫음 + SQL 전수 반영
e308de3 SQL 전수 조사 — 「23일뿐」 판정이 틀린 까닭
bf96ef2 Flow 자료 층 — Panel A 의 줄 (소비자 게이트 닫음)
d6926ad 그 산출물 (23일 × 섹터 9 × 주체 7)
50a7fd7 덤프 — 크레딧 섹터별 투자자 순매수 + 「특수채=공사채」 정정
56281ba 덤프 산출물 — flow_futures.json (1,683일 × 12계열 · 롤 28)
7bc7d41 덤프 — 국채선물 일별 투자자별 + 롤 달력 (아무도 안 읽던 표 둘)
096faff 장전 판 — **옛 브리프를 버리고 목업 v8 로**
d23a78c 공유 층 — Flow·커브 두 명세가 같이 쓸 셈·색 한 벌
643ec27 덤프 — BSS 에 6M·9M 셀 (bsw-6M-KTB · bsw-9M-KTB)
2a91b48 홈 — 오너 열한 항목 + 표 두 판 배치 · 칩 높이 40 → 28
52e95ff 셈 import **36 → 32** — `curve` 창구 (화면 빚은 **둘**만 남는다)
102c6e2 셈 import **57 → 36** · ★★★ **그중 일곱은 «없는 빚»이었다 — 가드가 잘못 세고 있었다**
ad5cf03 셈 import **59 → 57** + ★★★ **남은 빚의 일부는 빚이 아니다 — 클라이언트/서버 경계다**
83f3956 셈 import **69 → 59** — 창구는 **이미 서 있었고 화면이 안 지나고 있었다**
9a36a88 셈 import **79 → 69** — 고친 것은 화면 열이 아니라 **함수 하나의 자리**다
```

| 세션 | 커밋 있나 | 근거 |
|---|---|---|
| home/now 수리 패스 | **없음**(진단서만) | `HOME_NOW_FIX_DIAG.md`(11-11 17:07) 는 진단이고 「고친다」 커밋이 없다. 홈 관련 마지막 코드 커밋은 `2a91b48`(열한 항목 배치)·`643ec27`(BSS 6M·9M 덤프) |
| home/now 표 배치 | **없음** | `HOME_NOW_TABLE_DIAG.md`(11-12 09:33) §④ 「이 레인이 고칠 것」이 전부 **그대로** 남아 있다(위 0.1) |
| Flow 재건 | 있음 | `fd0a39f` `a5a9b2f` `bf96ef2` `d23a78c` + 덤프 넷 |
| 커브 섹션 패스 | 있음 | `dfcfe70` `0b264fa` `65fa2b7` `18ef5e0` `1cdddaf` `cc2d215` |
| 차트 툴팁 패스 | **없음** | `3c7dad3` 는 인계문뿐. `docs/tooltip_pass/REPORT.md` 없음 |
| defs-lock / cal-tabs / 접기 | 있음 | `37784e0` `f0fc5f3`(머지) · `74ec174`(cal) · `d06ad75` `b29972e`(10→4) |
| (다른 세션) Scenario | 있음 | `34d567e` — 이 감사 중에 올라옴 |

`git status --porcelain` — 감사 중간(`git_status_mid.txt`, 36줄)과 끝(`git_status_after.txt`)은 §5.

### 1.2 보고서의 주장

| 보고서 | 핵심 주장 | 감사에서 |
|---|---|---|
| `HOME_NOW_FIX_DIAG.md` ①~⑦ | ① 스왑 3Y 는 스프레드가 맞다 ② Global Yields 기준일은 원천 지체 ③ KTB 1Y 안 낡았다 ④ 히트맵 코드가 명세와 일치 ⑤ Credit 1Y bp 가 맞다 ⑥ 말풍선 **없다**·y/x 눈금 LWC 자동 ⑦ 다섯 패널 변화 칸 **회색** | ③④ 맞음 · ⑤ 명세 A5 와 어긋남 · ⑥⑦ 은 **낡음**(지금은 상자 하나 있고 회색 0) |
| `HOME_NOW_TABLE_DIAG.md` ①~④ | ③ 파랑의 뿌리 `globals.css:524`(지금 557) ④ 고칠 것 여섯(열 폭 auto · 토글 자리 · 범례 · 국기 · 뒤진 줄 날짜 · Panel 동작 칸) | 토글·범례·국기·날짜 **넷 고쳐짐**, 파랑·`auto` **둘 그대로** |
| `FLOW_REBUILD_DIAG.md` 최종 | Screen 1 = Panel A + 음영 그림 둘 · 8→2탭 · lendrecon → admin | A·탭·admin 맞음. **Panel B·C 는 명세 모양이 아님**(C4·C5) |
| `CURVE_SECTION_DIAG.md §7` | Tab 2·3·4 열 + 등급·섹터 간 + Tab 5 콘 | 맞음. Tab 1(커브)·행렬 규격(D5)·순위 판(D6)은 **안 적었고 안 했음** |
| `DEFS_LOCK_REPORT.md` | D1 낱말(1년 범위 위치 등)·`help` 툴팁 | 머리글 낱말이 명세 D3 의 「1Y 자리」와 다르다 — 머지로 **defs-lock 쪽이 이김**. 판정은 뜻으로 함 |
| `PROMPT_next_…defs-lock-tooltip.md §6` | 세션 A 끝 · **세션 B 안 함** | 맞음 ⇒ E 전부 DEFERRED |
| `PROMPT_next_…cal-tabs.md §7` | moef·bok 200 | 맞음(check_routes 50/50) |
| `INTERFACE_DIAG.md` §6 | 비어 있음 | 주장 없음 |

### 1.3 IA 가 명세 뒤에 바뀐 자리 (`apps/web/lib/ia.ts`)

| 명세가 가리키는 곳 | 지금 | 판정 자리 |
|---|---|---|
| `home/now` 「홈」 | 그대로 `home/now`(홈 탭) — 장전은 `today/home`(「오늘」탭) | A·B 는 `home/now`, F 는 `today/home` |
| Flow 8탭 | `flow/recap`·`flow/holdings` 둘(`ia.ts:317`) · 옛 여섯은 307 | C |
| 커브 5탭 | PCA·커브·금리·스프레드·크레딧·변동성 **여섯**(`ia.ts:119`, PCA 는 `d06ad75`) | D1·D8 |
| 탐색 10탭 | RV·MR·Momentum·Rule Test **넷**, 안쪽 전환 `?v=` | 범위 밖(M 측정에는 넣음) |
| lendrecon | `admin/data-status`(운영 탭 `ia.ts:736`) | C1 |

---

## 2. Phase 1 — 자동 측정 요약 (전문은 `MEASUREMENTS.md`)

| 측정 | 결과 | 어디 |
|---|---|---|
| M1 창 스크롤 | **0 / 110** 위반 | 전부 PASS |
| M2 패널 안 스크롤 | 97요소 / 27화면. 허용(대차 표 · 장전 글 열) 빼면 **~90 위반**. 최악 `cal/bok` 4,577px/354px | 뿌리 0.2-#6 |
| M3 링크 파랑 | **980**(1920) — `th.sr-num` 462 · `th` 254 · `span.text-title.text-[var(--color-accent)]`(패널 제목·「ARGUS」) 55 · `button.-mx-2.-my-1`(「그림에 올리기」 등) 122 | 뿌리 0.2-#1 |
| M4 변화 칸 밖 색 글자 | 거의 전부 M3 와 같은 파랑. 그 밖: `today/home` `Rationale I~III`·`Invalidation` `rgb(111,165,255)` = 다크 토큰 `--color-accent: #6fa5ff`(`globals.css:386`) | F4 |
| M5 변화 열 | 머리 낱말 **아홉 가지**(`변화 bp`·`10Y bp`·`5D Chg`·`Δ 1D bp`·`전일`·`전일 (bp)`·`전 영업일 (%)`·`직전 발표 대비`·`Δ MTD bp`) · 화살표 39표 / 부호 6표 · 소수 1~4자리 섞임 · `-` 가드는 `null` 일 때만 | 뿌리 0.2-#2 |
| M6 체크박스 | home/now: 왼끝 4px 고정 · **체크→라벨 틈 12·15·16·17·18·20px** 로 표마다 다름 · 세로 +2px. `risk/sim` 표 0 은 체크가 740px(오른쪽 열) | 0.2-#12 |
| M7 표 정렬 | `table-layout auto` 107/108표 · 마지막 줄 밑선 1px 100+ · 머리/몸통 정렬 다른 글자 열 200+ · 줄 높이 불균일: `flow/recap` 표 0 `[14,32,15]`(지문 줄), home/now 표 1·2 `[16,32,17]`(묶음 머리 줄) · 수 열 `tabular-nums` 없음 2열(`cal/issuance` 만기 · `cal/moef` 만기) | 0.2-#3·4·5 |
| M8 축 | FitChart 8그림 전부 y 눈금 **셋**(hi/mid/lo) — `today/home` `4,−17,−38` · `1,−7,−15` · `curve/spreads` `83.2,41.6,0.0`. LWC 는 DOM 에 눈금이 없어(캔버스) 스크린샷으로: `home/now` y 20bp 등간격·0 포함 ✓, x `11-10·26-01·03-03·05-04`(서식 섞임 ✗) | 0.2-#8·9 |
| M9 끝 라벨 | 겹침: `today/home` 그림 2 **2쌍** · 나머지 0. FitChart 는 플롯 밖 ✓ · LWC(`home/now`)는 플롯 안(`국고 3Y 86.6bp` 배지가 1352~1440px 로 축 왼쪽 플롯 위) | 0.2-#10 |
| M10 호버 | 툴팁 뜨는 그림 9(전부 `visx-tooltip` **한 상자**): `home/now`·`flow/holdings`×2·`flow/recap`×2(25%만)·`fx/basishist`·`fx/ccy`·`macro/decomp`×2. FitChart 8 + LWC 12 는 **안 뜸**. 85% 에서 옆으로 뒤집는지: 한 상자라 해당 없음. 크롭: `shots/<route>@<WxH>__hover25_<i>.png` / `__hover85_<i>.png` | E |
| M11 색 | 토큰 밖 상위: `rgb(0,0,0)` 13,570(svg 기본 `fill`/`stroke` — 글자가 아니라 속성값) · `rgb(143,173,214)` 2,468(FitChart 격자선) · `rgb(250,251,253)` 1,170(카드) · `color(srgb …)` 322/240/79(틴트 = color-mix 결과, 토큰 파생) · `rgb(97,76,49)`(계열 갈색) · `rgb(121,137,240)` 63 · 계열색 11. **좋/나쁨은 토큰 둘로만**(`7,102,61`·`171,26,40`) ✓ | — |
| M12 개발자 글자 | 86건 / 33화면. `infomax.국고통_{9주체}_잔고수량`(flow/holdings) · `infomax_API.check_fut_investor_daily`·`줄 15`(flow/recap) · `bbg_data.timeseries (MariaDB · dbro 읽기 전용)`(fx/* 7화면) · `risk.json::swap`·`:8200 universe · curve_hist · risk.json (swap 2673…`(curve/rates) · `03_data/krw-crs/out/…parquet`(fx/basis) · `여기서 잼 — scripts/dump_scan_ta.py::envelope`(scan/ta) · `음수 행`·`시작` 열(flow/holdings) | 0.2-#7 |

---

## 3. Phase 2 — 항목별 판정

근거 표기: `S:` 스크린샷 · `M:` 측정표/JSON · `F:` 파일:줄.

### A. home/now 수리 패스

| # | 요구 | 판정 | 근거 |
|---|---|---|---|
| A1 | BSS nY / FSW 이름 | **PARTIAL** | S `shots/home_now@1920x1080.png` Spread 패널: 묶음 머리 `BSS IRS−국고`·`FSW IRS−선물`, 줄 이름은 `6M·9M·1Y·3Y·5Y·10Y`/`3Y·10Y`(테너만). 그림 칩은 `BSS 3Y` ✓. 「줄마다 BSS nY」는 아님 |
| A2 | Global Yields 날짜 하나 · 뒤진 줄 인라인 · 3영업일 넘는 변화 깃발 | **PARTIAL** | S 같은 장 머리 `2026-11-09~2026-11-11`(**범위**, 하나가 아님). 뒤진 줄 `일본 11-10`·`유로존 11-10`·`영국 11-09` 흐린 인라인 ✓ (F `GlobalYields.tsx:72-75`, 11px `globals.css:106`). 3영업일 깃발은 `r.behind` 로 날짜를 달 뿐 변화 셈을 막는 코드는 못 찾음 — 영국(2일 뒤) `↗ 1.5` 가 그대로 셈됨 |
| A3 | KTB 1Y 지체 보고·파생 줄 깃발 | **PASS** | F `HOME_NOW_FIX_DIAG.md:59-74` ③ 「KTB 1Y 는 안 낡았다」 실측 보고. S 국고 1Y `3.632` 패널 날짜 11-11 과 같음 |
| A4 | 히트맵 3×3 분리 칸·4px 틈·4px 반지름·Short/Mid/Long+테너·1M/3M/6M 머리 토글·범례 문장 없음·info·부호색·틴트 4단·n<120 | **PARTIAL** | S 분리 칸 ✓ 틈 ✓(F `FactorGrid.tsx:112` `gap: var(--spacing-1)`=4px) 반지름 ✓(`rounded-control` = `--radius-control: 4px` `globals.css:191`) 라벨 두 줄 ✓ 토글 머리 오른쪽 ✓ 범례 문장 없음 ✓ ⓘ ✓ 부호색 ✓(전부 양수라 초록만). **틴트 4단은 화면에서 못 쟀다**(9칸 전부 양수·값 가까움) — 코드만(`FactorGrid.tsx:92 tint(cell.bp, share)`). `n<120` 은 `FactorGrid.tsx:96` 코드만(오늘 안 뜸). 시각 확인 못 한 둘 때문에 PARTIAL |
| A5 | Credit 열 `종목|6M|9M|1Y|3Y|변화 bp|%` · 부제 「동일 만기 국고 대비」 · 체크 → 3Y 스프레드 그림 | **FAIL** | S Credit 패널 열 `종별|1Y bp|수준|변화 bp|%`(5열, 6M·9M·3Y 없음). 부제는 패널 머리에 없고 `source` 문자열(F `lib/home.ts:526`)에만. 체크박스 있음 — 올리는 계열은 1Y(열이 그것뿐) |
| A6 | Normalized Chart — 크로스헤어 툴팁 · 끝 라벨 플롯 밖 · y 고정 step · x 고정 간격 한 서식 | **PARTIAL** | M10 `home/now` 25%/85% 둘 다 `visx-tooltip` ✓(한 상자, S `shots/home_now@1920x1080__hover85_0.png`). 끝 라벨 **플롯 안** ✗(S 배지 `국고 3Y 86.6bp` 가 축선 왼쪽). y `−40…140bp` 20 등간격·0 포함 ✓. x `11-10·26-01·03-03·05-04·07-01·09-01·11-02` — **서식 둘**(`26-01`) ✗ (F `TimeSeries.tsx:403`) |
| A7 | 모든 변화 줄에 절대+% · 스프레드형은 \|prev\|<5bp 면 `-` | **PARTIAL** | S 일곱 패널 전부 `변화 bp`+`%` ✓. 가드 ✗: Spread `9M 1.7bp ↗1.5 → ↗ 750.00%`(prev 0.2bp). F `lib/home.ts:166-171` `pctOfBp` 는 `prev === 0` 만 `null` |
| A8 | 회색 변화 칸 없음 · 오름 빨강/내림 초록 · 토큰 한 곳 | **PASS** | M4 home/now 변화 칸 64건 색, 회색 0. S `국고 ↗10.0` 빨강 · `USDKRW ↘6.50` 초록. 토큰: `theme/direction.css` `--sr-good/--sr-bad`, M11 해석 `--change-up`=`rgb(171,26,40)`=`--sr-bad`, `--change-down`=`--sr-good`(별칭) |

### B. home/now 표 배치

| # | 요구 | 판정 | 근거 |
|---|---|---|---|
| B1 | 히트맵 라벨 90px+3등분 · 칸 40px · 가운데 · 머리 메타 `<date> - 조달 CD 91일 - 3M - bp` | **PARTIAL** | F `FactorGrid.tsx:106,111` `90px repeat(3, minmax(0,1fr))` ✓ · `:91` 높이 `--row-colhead`(40) ✓ · 가운데 ✓(S). 머리 메타는 `2026-11-11 · 조달 CD / 91일` 로 **두 줄로 꺾이고** `3M - bp` 꼬리 없음(S 790~910px) |
| B2 | Global Yields 열 `나라|2Y|5Y|10Y|30Y|10Y bp|10Y %` · 폭 24/13/13 · 국기 없음 · 뒤진 라벨 11px 인라인·줄 높이 같음 | **PASS** | S 열 그대로 ✓. F `GlobalYields.tsx:29` `name 24% · tenor 12.5% · bp 13% · pct 13%`(테너 12.5 는 명세가 「나머지 나눔」이라 허용). 국기 0(`:24`) ✓. 11px `text-legal`(`globals.css:106`) ✓. M7 home/now 표 4 에 줄 높이 어긋남 없음 ✓ |
| B3 | 공유 표 규칙 — 전폭 구분선 · 센 머리선 · 마지막 줄 밑선 없음 · 링크 파랑 없음 · 표 숫자 · 고정 레이아웃 | **FAIL** | 전폭 구분선 ✓(S) · 머리선 ✓(`globals.css:561` `box-shadow … --color-line-strong`) · **마지막 줄 밑선 1px** ✗(M7 home/now 표 0·1·2·4·5·6·7) · **링크 파랑 44건** ✗(M3) · `sr-tnum` ✓ · **`table-layout auto`** ✗(M7 표 7개) |

### C. Flow 재건 (+ 오너 추가)

| # | 요구 | 판정 | 근거 |
|---|---|---|---|
| C1 | 하위 탭 둘 · 옛 주소 리다이렉트 · lendrecon → admin/data-status | **PASS** | F `lib/ia.ts:317` subs `[recap, holdings]` · `check_routes.log` 「나브에 안 뜨는 화면 21」= 307 껍데기(`flow/daily·intraday·path·pd·period·series`) · `admin/data-status` 200(S `shots/admin_data-status@1920x1080.png`) |
| C2 | Recap 열 `label|60일|누적|5D Chg|5D %|연속|1Y|3Y` · 회색 묶음 줄 · 「롤」은 지문 창과 겹칠 때만 · 틴트 4단 · 표 안 신호색·배지 없음 · 1Y/3Y 장식 막대 없음 | **PARTIAL** | M3 flow/recap 머리 `줄·60일 지문·누적·5D Chg·5D %·연속·1Y·3Y` ✓(첫 열 이름이 `줄`). 묶음 줄 ✓(S `shots/flow_recap@1920x1080.png`). 롤 F `lib/flowpanel.ts:284` `rolls.slice(from).some(Boolean)` = 지문 창 안 ✓. 틴트 F `theme/direction.css:124-131` 8/18/28/40% — 단마다 10pp ✓. 신호색·배지 없음 ✓(F `_Board.tsx:21`). **줄 높이 `[14,32,15]`** ✗(M7 — 지문 줄이 32, 나머지 14~15, 명세 「줄 높이 균일」) |
| C3 | 변화 칸 FLOW_BUY/SELL 양쪽 · 양수 검정 아님 | **PASS** | M5 flow/recap `5D Chg: +18,208, +2,514`(부호·글리프 없음) · M4 변화 칸 29건 색 · M11 `--flow-buy`=`rgb(7,102,61)`·`--flow-sell`=`rgb(171,26,40)` |
| C4 | Panel B — 기본 외국인 3선+10선+격차 칩 · ±1σ 띠 · 롤 빗금 · 음영 창+라벨 · 엑셀식 플롯 안 범례 · 출처 줄 · 「테너」 토글 | **FAIL** | S `shots/flow_recap@1920x1080.png`·`__hover85_0.png`: 선 **하나**(외국인 3선) · 격차 칩 ✗ · σ 띠 ✗ · 빗금 ✗ · 음영 ✓(라벨은 좁으면 생략, F `components/charts/zones.ts`) · 범례는 플롯 **위** 칩 ✗ · 출처 줄 ✓(F `_Board.tsx:110`) · 테너 토글 ✗. 7 중 2 |
| C5 | Panel C = 크레딧 스프레드 vs 매수 주체 | **FAIL** | 없음. 그 자리에 「일별 흐름」(고른 줄의 일별 막대, F `_Board.tsx` 둘째 그림). 까닭: 재건 세션이 Screen 1 을 Panel A 우선으로 내리고 B·C 는 「다음」으로 미룸(`FLOW_REBUILD_DIAG.md`). 크레딧 섹터 매수는 23일뿐이라 vs 스프레드 그림이 **얕다**는 자료 사정도 있음 |
| C6 | 음영 밀도 — 40% 넘으면 FAIL | **FAIL** | `lib/signal.ts::sideOf` 규칙을 그대로 옮겨 센 것(스크립트 `scratchpad/shade_density.py`, 덤프 `flow_futures.json` 1Y 창): 외국인 3선 **72%**·21창·중위 3일 · 금융투자 3선 73%·22창 · 은행 3선 62% · 투신 3선 43% · 보험+연금 3선 67% · 기타 3선 60% · 외국인 10선 65%·29창 · 금융투자 10선 60% · 은행 10선 56% · 투신 10선 62% · 보험+연금 10선 65% · 기타 10선 58%. **12/12 가 40% 초과.** 크레딧(23일 전부): 은행채·기타금융채 91%(한 창 21일). 주범은 `연속 ≥3`(일별 수급은 부호가 잘 안 바뀜) — 창 수 19~39·중위 2~3일 = 「늘 켜진 깜빡이」 |
| C7 | 보유 — KPI 4(Chg·%·1D) · 마지막 칸 3Y 백분위 · 메타 줄 없음 · 열 `주체|잔고|Chg|%|연속|1Y|3Y|비중`+1D/20D/60D 토글 · 대차 상위 12(유일한 안 스크롤) · 대차 그림(잔고 선+신규/상환 막대+3M/1Y+우위 음영) | **FAIL** | S `shots/flow_holdings@1920x1080.png`: KPI **5**(셋째 `은행 표의 음수 행 51.0%`) · 3Y 백분위 없음 · **메타 줄 있음**(`보유 2026-11-11 · 억원 · 보유 머리 조원 …`) · 열 `주체|누적 순매수|종목|최근일|5영업일|20영업일|60영업일|음수 행 (%)|시작`(F `holdings/page.tsx:94-97`) 토글 없음 · 대차 상위 12 ✓ 스크롤 ✓ — **보유 표도 구름**(M2 407/383) ✗ · 대차 그림 = 신규/상환 막대만, 잔고 선·토글·음영 ✗. 개발자 글자 `infomax.국고통_{9주체}_잔고수량`(M12) |
| C8 | 오너 추가 — 국고 현물 테너 칩(다중) · 왼쪽 체크박스 ≤6 같은 단위 · Recap 안 스크롤+고정 머리 | **FAIL**(예상대로) | 테너 칩 0 · 체크박스 0(M6 flow/recap 없음) · Recap 패널 스크롤 요소 0(M2 flow/recap 없음 — 표가 통째로 18줄, 폭 1440 에서도 안 구름). 현재 상태 기록 |

### D. 커브 섹션

| # | 요구 | 판정 | 근거 |
|---|---|---|---|
| D1 | 탭 묶음·틀(왼쪽 표 / 오른쪽 위 그림 / 오른쪽 아래 판) | **PARTIAL** | S 탭 `PCA·커브·금리·스프레드·크레딧·변동성`(`ia.ts:119-176`). 금리·스프레드·크레딧·변동성 넷은 틀 ✓(S `curve_rates`·`curve_credit@1920x1080.png`). **커브** 는 한 열(그림+Δ판+표) ✗ · **PCA** 는 옛 `FactorPanels` 격자 ✗ |
| D2 | 커브 탭 — range-dot(1Y 막대·오늘 점·1W 빈 점·1M 눈금·오늘 점 잇는 흐린 선) · 「1Y 자리」줄 · 1년 전 선 제거 · Δ 막대 판 제거(선택기는 표 머리로) | **FAIL** | S `shots/curve_curve@1920x1080.png`: 선 넷 겹침(오늘·1주·1개월·**1년 전** 노란 선 `2.975`) · range-dot 없음 · 「1Y 자리」줄 없음 · **Δ 판 있음**(`Δ vs 1주 전` 막대 7.1/4.5/…) · F `curve/curve/CurveTab.tsx:15` 「Overlay of 오늘, 1주 전, 1개월 전, 1년 전」= 11-04 명세 그대로 |
| D3 | 금리 탭 열 `이름|수준 %|1D bp|%|1Y 자리|3M C+R|C+R/σ` · Rate Matrix 코이핀식 | **PARTIAL** | S `curve_rates@1920x1080.png` 열 `이름·수준 %·Δ 1D bp·%·1년 범위 위치 %·3M C+R bp·C+R/σ` ✓(낱말은 defs-lock D1 머지 `f0fc5f3`). 행렬 있음 — 규격은 D5 에서 FAIL |
| D4 | 스프레드 탭 열 `…|3M C+R|PCA z` · Spread Matrix | **PARTIAL** | F `curve/spreads/SpreadsTab.tsx:151` `3M C+R bp` ✓ · **PCA z 열 없음** ✗(grep `PCA` 0건). 행렬 ✓(S `shots/curve_spreads@1920x1080.png`) |
| D5 | 행렬 — 등폭·줄머리 56px·surface-1 머리·값 가운데·단위 첫 줄만·0.5px 선·흰 칸 없음·색 토글 `색 없음/1D 변화/1Y 자리`·아래 빈 띠 없음 | **FAIL** | S `curve_rates@1920x1080.png` 금리 행렬: 등폭 ✓ · 줄머리 열 ≈90px ✗ · 머리 줄 흰 바탕+파랑 글자 ✗ · 값 **오른쪽** 정렬 ✗ · 단위 없음(첫 줄도) ✗ · 칸 선 없음 ✗ · **`IRS 1Y 3.595` 흰 칸** ✗ · 색 토글 없음(grep `색 없음` 은 `_parts.tsx:235` 출처 글자뿐) ✗ · 행렬 아래 **270px 빈 띠** ✗. 9 중 1 |
| D6 | 크레딧 열 `이름|스프레드 bp|Δ|%|1Y|3Y|금리 3Y` · 「등급·섹터 간」 묶음 · 순위 판(3열·정렬 라벨 막대·좁힘 위·틴트) | **PARTIAL** | S `curve_credit@1920x1080.png` 기본 `열 3/6`: `스프레드 bp·Δ MTD bp·벌어짐` — **1Y·3Y·금리 3Y 는 `6/6` 눌러야**(F `CreditTab.tsx:93,212` `wide=false` 기본) ✗. 「등급·섹터 간」 F `curve/credit/page.tsx` PAIRS ✓(표 아래, 스크롤 1600/898). 순위 판: **7열 타일**(섹터마다 4줄) ✗ 3열 아님·라벨 막대 아님 · 좁힘 위 ✓ · 틴트 ✓ |
| D7 | 변동성 — 만기별 σ/콘 토글 · 콘 · 「분포 자리 %」 회색 음영 제거 | **PASS** | F `curve/vol/VolTab.tsx:66`(segmented) · `:160`(콘 띠 P25~P75·중앙값) · 커밋 `18ef5e0` · M5 curve/vol `분포 자리 %: 61.2, 69.2, 75.8` 글리프 없음 · S `shots/curve_vol@1920x1080.png` |
| D8 | PCA 탭 — 공유 규칙만 | **FAIL** | M3 curve/factor **27건** 파랑(`요인·무엇인가·설명력·누적·요인 σ…`) · 판 몸통 설명 문장 ✓있음(S `shots/curve_factor@1920x1080.png`) · 장식 막대 ✓있음 · 끝 라벨 겹침 0 · LWC y `90.4%,6.9%,1.9%` 는 값 라벨이지 눈금이 아님(등간격 눈금 없음) |

### E. 차트 툴팁 패스 — 전부 **DEFERRED**

세션 B 는 `PROMPT_next_2026-11-12_defs-lock-tooltip.md §6` 이 「안 했다」고 적었고 `docs/tooltip_pass/REPORT.md`·커밋이 없다. 지금 상태만 기록:

| # | 요구 | 지금 |
|---|---|---|
| E1 | 래퍼가 툴팁 소유 | `TimeSeries.tsx:335,502` 만(LWC 선 그림 9). `FitChart.tsx`(8그림)·`fx/basis`·`macro/fomc`·`scan/ta?v=*`(LWC 12) 는 **없음**(M10 「없음」) |
| E2 | 계열별 말풍선·35% 뒤집기·4px 떼기·포인터·견본 | 한 상자(`ChartTip.tsx:33` `TooltipWithBounds`). S `shots/flow_recap@1920x1080__hover85_0.png` 「외국인 3선 │ 151,560계약」 |
| E3 | 7계열 이상 목록 | 없음 |
| E4 | 끝 라벨 알약·15px 간격·내장 last-value 끔 | `TimeSeries.tsx:478` `lastValueVisible: true`(내장 켜짐) · FitChart 는 제 알약(겹침 today/home 2쌍) |
| E5 | 단위 포맷터 공유 | `lib/format.ts` 는 있으나 축·말풍선·알약이 한 함수를 지나는지 — 래퍼가 없어 판정 보류 |
| E6 | 고정 간격 날짜축 | `TimeSeries.tsx:403` 서식만 바꿈(자리는 LWC) · FitChart `xTicks` 는 화면이 넘김 |

### F. 장전(`today/home`) — 공유 규칙

| # | 요구 | 판정 | 근거 |
|---|---|---|---|
| F1 | 축(M8) | **FAIL** | M8 DOM 눈금 `4, −17, −38`(그림 0) · `1, −7, −15`(그림 1) · `0.3, 0.1, 0.0`(그림 2) — hi/mid/lo 셋뿐. F `FitChart.tsx:123-130` |
| F2 | 끝 라벨 겹침(M9) | **FAIL** | M9 그림 2 겹침 **2쌍**(배지 9) · 그림 0·1 은 0 |
| F3 | 안 스크롤(M2) | **FAIL** | M2 `today/home` `brief-col-b` 패널 1920 에서 397/269 · 1440 에서 547/125·204/125 — 글 열은 허용 조건부(「명세가 막지 않으면」)이나 **1440 에서 125px 창에 547px** 은 읽을 수 없는 높이 |
| F4 | 남색 「RATES VIEW」 판 — 토큰과 맞나 | **보고만** | M4 `Rationale I~III·Invalidation` `rgb(111,165,255)` = `globals.css:386` **다크 테마 블록**의 `--color-accent: #6fa5ff`. 즉 판 하나가 다크 토큰 세트를 국소로 켠다(`today/home/*.tsx:228` 「Rates View 아래(남색)」). 토큰 밖 hex 는 아니지만 오너 결정 「라이트 고정·다크 없음」(CLAUDE.md 커브 결정)과는 결이 다르다 — 결정 사항 |

---

## 4. 덧 — 감사가 본 것 중 명세 밖

- `macro/moves` 그림 0 y 눈금 `0.0×6`·x `0.0×5`(M8) — 그림이 비어 있거나 축이 죽어 있다. `shots/macro_moves@1920x1080.png`.
- `fx/commodity` 표 1 `최대 일변화 (%) -306.0`(M5) — 수 자체 점검 필요.
- `cal/bok` 표 3 141줄·4,577px 가 354px 창에(1440) — 「양이 넘치면 탭을 늘린다」(오너 11-09) 쪽 후보.
- `scan/rv` 표 0 `52주 순위% 100.0%` 가 세 줄 연속(M5).

---

## 5. 검증

- **판정 수**: A 8 · B 3 · C 8 · D 8 · E 6 · F 4 = **37 / 37 판정**(E 6 은 DEFERRED, F4 는 보고만).
- **스크린샷**: `shots/` 238장 = 화면 55 × 폭 2 = 110 + 호버 크롭 128. 이름 규칙 `<route>@<W>x<H>.png`, `<route>@<W>x<H>__hover25_<i>.png`, `__hover85_<i>.png`(`route` 의 `/`→`_`, `?v=`→`_v=`). 전체 목록은 `shots/` 디렉터리 그대로(이 문서에 238줄을 옮겨 적지 않음). 원자료 JSON 110 + `SUMMARY.json`.
- **git status** — ⚠ 감사 시작 때 `--porcelain` 을 파일로 안 떠 뒀다(잘못). 대신 중간(`git_status_mid.txt`, 보고서 쓰기 직전)과 끝(`git_status_after.txt`, 서버 내린 뒤)을 둔다. 둘의 차이는 **없다**(아래 §5.1). 감사가 **리포에 남긴 흔적 둘**을 밝힌다:
  1. `apps/web/tsconfig.json` 에 `.next-audit/types/**` 두 줄, `apps/web/next-env.d.ts` 재작성 — **Next 가 dev 서버를 띄울 때 스스로 쓴다**(감사 서버 `ARGUS_DIST=.next-audit`). 「편집 금지」를 어긴 자리라 적어 둔다. `.next-check` 두 줄은 감사 전부터 있던 미커밋 변경. 되돌리는 것은 금지 규칙(reset 금지) 때문에 안 했다 — 오너가 `git checkout -- apps/web/tsconfig.json apps/web/next-env.d.ts` 하면 된다(단 `.next-check` 줄도 같이 사라진다).
  2. `docs/audit_2026-11-12/` 신설(이 폴더).
  - 그 밖의 `M apps/web/public/data/*.json` 25개·`diag/*.json` 둘·`?? EXPLORE_SPEC.md` 등은 **다른 세션·예약 덤프**(16:10 Argus-dump-evening)의 것이고 이 감사는 읽기만 했다.
- **서버**: `:3185`(PID 7152) 내림 — §5.1.

### 5.1 git status 중간 / 끝

(아래는 서버를 내린 뒤 붙인다)

```
# 중간 (git_status_mid.txt · 보고서 쓰기 직전)
 M apps/web/next-env.d.ts
 M apps/web/public/data/brief_intraday.json
 M apps/web/public/data/calendar.json
 M apps/web/public/data/calendar_tab.json
 M apps/web/public/data/credit_curve.json
 M apps/web/public/data/flow_credit.json
 M apps/web/public/data/flow_daily.json
 M apps/web/public/data/flow_futures.json
 M apps/web/public/data/flow_holdings.json
 M apps/web/public/data/flow_intraday.json
 M apps/web/public/data/flow_lending.json
 M apps/web/public/data/flow_pd.json
 M apps/web/public/data/fx_bbg.json
 M apps/web/public/data/issuance.json
 M apps/web/public/data/macro_bbg.json
 M apps/web/public/data/macro_core.json
 M apps/web/public/data/macro_econ.json
 M apps/web/public/data/macro_fx.json
 M apps/web/public/data/momentum_sleeve.json
 M apps/web/public/data/mr_plan.json
 M apps/web/public/data/news.json
 M apps/web/public/data/risk.json
 M apps/web/public/data/risk_factor.json
 M apps/web/public/data/scan_intraday.json
 M apps/web/public/data/scan_ta.json
 M apps/web/public/data/today_snapshot.json
 M apps/web/tsconfig.json
 M diag/scroll_audit.json
 M diag/text_guard.json
?? EXPLORE_SPEC.md
?? PROMPT_next_2026-11-10_tooling-backlog.md
?? PROMPT_next_2026-11-12_today-pre-gaps.md
?? apps/web/public/data/today_cards/20261111.json
?? apps/web/public/data/today_cards/20261112.json
?? docs/Argus_mockups_2026-11-12_True.pdf
?? docs/audit_2026-11-12/

# 끝 (git_status_after.txt · :3185 내린 뒤)
﻿ M apps/web/next-env.d.ts
 M apps/web/public/data/brief_intraday.json
 M apps/web/public/data/calendar.json
 M apps/web/public/data/calendar_tab.json
 M apps/web/public/data/credit_curve.json
 M apps/web/public/data/flow_credit.json
 M apps/web/public/data/flow_daily.json
 M apps/web/public/data/flow_futures.json
 M apps/web/public/data/flow_holdings.json
 M apps/web/public/data/flow_intraday.json
 M apps/web/public/data/flow_lending.json
 M apps/web/public/data/flow_pd.json
 M apps/web/public/data/fx_bbg.json
 M apps/web/public/data/issuance.json
 M apps/web/public/data/macro_bbg.json
 M apps/web/public/data/macro_core.json
 M apps/web/public/data/macro_econ.json
 M apps/web/public/data/macro_fx.json
 M apps/web/public/data/momentum_sleeve.json
 M apps/web/public/data/mr_plan.json
 M apps/web/public/data/news.json
 M apps/web/public/data/risk.json
 M apps/web/public/data/risk_factor.json
 M apps/web/public/data/scan_intraday.json
 M apps/web/public/data/scan_ta.json
 M apps/web/public/data/today_snapshot.json
 M apps/web/tsconfig.json
 M diag/scroll_audit.json
 M diag/text_guard.json
?? EXPLORE_SPEC.md
?? PROMPT_next_2026-11-10_tooling-backlog.md
?? PROMPT_next_2026-11-12_today-pre-gaps.md
?? apps/web/public/data/today_cards/20261111.json
?? apps/web/public/data/today_cards/20261112.json
?? docs/Argus_mockups_2026-11-12_True.pdf
?? docs/audit_2026-11-12/
```

`docs/audit_2026-11-12/` 줄을 빼면 두 목록은 **같다**(`diff` 0줄). `:3185` 는 `next dev --port 3185`(PID 7152 와 그 부모) 둘 다 내렸고 `netstat` 에 없다.

---

## 6. 재판정 — 2026-11-13 (수리 뒤 · 같은 자로 110건 다시 잼)

커밋 여섯: `88c5653`(묶음 1) · `f9f4df6`(묶음 2) · `3715067`(3c 홈·장전) · `bc77bb9`(3a 커브) · `5de08ef`+`3b69534`(3b Flow + 덤프). 전 라우트 재측정 원자료는 `scratchpad/final_all/`(리포 밖), 요약은 `COMPARE_2026-11-13.md`.

### 6.1 자동 측정 전후 (110건 합)

| 자 | 감사 11-12 | 수리 후 11-13 |
|---|---|---|
| M1 창 스크롤 화면 | 0 | 0 |
| M3 링크 파랑 글자 — 워드마크·켜진 토글 빼고 | 1,538 | **0** |
| M5 화살표 글리프 쓰는 표 | 100 | **0** |
| M7 마지막 줄 밑선 있는 표 | 198 | 8 (LWC 내부 표) |
| M7 `table-layout: auto` | 204 | 174 — 고정은 `<colgroup>` 준 표만(등분 부작용 때문, §6.3) |
| M9 끝 라벨 겹침 쌍 | 4 | **0** |
| M12 개발자 글자 | 190 | 100 (남은 것은 §6.3) |
| M10 툴팁 | 한 상자 9그림 | 계열별 말풍선 — 자동 자(`visx-tooltip` 클래스)가 새 말풍선을 못 세므로 **0 으로 찍힘** · 스크린샷으로 확인(`after2/shots/home_now@1920x1080__hover25_0.png`·`__hover85_0.png`) |
| C6 음영 밀도(국채선물 12계열 중위) | 62% · 27창 | **30% · 12창** (`apps/web/tools/check_shade_density.py` 가 40% 를 지킨다) |

### 6.2 항목 재판정

| 항목 | 전 | 후 | 근거 |
|---|---|---|---|
| A1 BSS/FSW 줄 이름 | PARTIAL | **PASS** | `BSS 6M … FSW 10Y`(`lib/home.ts:409-410`) |
| A2 머리 날짜 하나·2영업일 깃발 | PARTIAL | **PASS** | `GY_STALE_DAYS=2` 넘으면 변화 `-` · 머리 `2026-11-12` 하나 |
| A4 히트맵 | PARTIAL | PARTIAL | 틴트 4단·`n<120` 은 오늘 자료로 여전히 못 봄 |
| A5 Credit 열 | FAIL | **PASS** | `종별|6M|9M|1Y|3Y|변화 bp|%` + 부제 |
| A6 Normalized Chart | PARTIAL | **PASS** | 말풍선·알약 플롯 밖·x 서식 하나 |
| A7 5bp 가드 | PARTIAL | **PASS** | `PCT_MIN_PREV_BP` (`9M` 이 `-`) |
| B1 히트맵 머리 | PARTIAL | PARTIAL | 메타 한 줄은 1920 OK · **1440 에서 접힘**(가드가 조달 이름을 요구, 패널 폭 부족) |
| B3 공유 표 규칙 | FAIL | **PASS** (홈 표) | 파랑 0 · 밑선 0 · `colgroup` 고정 · tnum |
| C2 Recap 표 | PARTIAL | PARTIAL | 묶음 머리줄(14px)과 몸통(32px) 높이가 다른 것은 설계 |
| C4 Panel B | FAIL | **PASS** | 3선+10선·격차 칩·σ 띠·롤 빗금·플롯 안 범례·테너 토글 |
| C5 Panel C | FAIL | **PASS** | 섹터 3Y 스프레드(bp) vs 1위 주체 일별 순매수(억원) · 자료 24일 |
| C6 음영 밀도 | FAIL | **PASS** | 30% |
| C7 보유 화면 | FAIL | **PARTIAL** | KPI 넷·열 여덟·토글·대차 그림·메타 줄 제거 ✓ · **3Y 백분위가 대부분 `-`**(덤프 이력 750일인데 주체별 결측이 있어 창이 안 참 — 덤프 쪽 확인 필요) |
| C8 오너 추가 | FAIL | FAIL | 안 했음(테너 칩·체크박스 다중 선택) |
| D2 커브 탭 | FAIL | **PASS** | range-dot · 1Y 자리 줄 · Δ판 제거 |
| D4 PCA z | PARTIAL | **PASS** | IRS 3인자 잔차 z |
| D5 행렬 | FAIL | **PARTIAL** | 56px·0.5px·단위 첫 줄·색 토글 ✓ · 값이 **오른쪽 정렬**(가운데 아님) |
| D6 크레딧 | PARTIAL | **PASS** | 기본 6/6 · 순위 목록 막대 |
| D8 PCA 탭 | FAIL | **PARTIAL** | 파랑 0 · 설명 문장은 표 열로 남음 |
| E1~E6 툴팁 | DEFERRED | **PASS**(E1·E2·E4·E6) / PARTIAL(E3 목록 모드 미확인 · E5 포맷터는 기존 `unitFormatter` 공유) | `TimeSeries.tsx` |
| F1·F2 | FAIL | **PASS** | 눈금 등간격 · 겹침 0 |
| F4 남색 판 | 보고 | **제거**(오너 11-13) | `_morning.tsx` |

### 6.3 남은 것 (다음 세션)

- M12 100건: `news/*` 의 피드 id(`fed_feds_wp`) 는 **내용**이라 둠 · `scan/ta` 「여기서 잼 — scripts/…」 본문 글 · `fx/basishist` parquet 경로(EmptyState) · `fx/*` watch.why 문장 — 화면 글자를 손봐야 함.
- `table-layout: fixed` 를 전 표로 넓히려면 표마다 `<colgroup>` 이 필요(등분 부작용).
- C8 오너 추가(테너 칩·다중 선택) · C7 3Y 백분위 결측 · D5 값 가운데 정렬 · B1 1440 접힘.
- 자동 자 `audit_measure.py` 의 툴팁 탐지를 새 말풍선 클래스에 맞출 것.

### 6.4 남은 것 넷 — 2026-11-13 오후 처리

| 항목 | 한 것 | 남은 것 |
|---|---|---|
| C8 오너 추가 | 국고 현물 **테너 칩**(전체·2Y·3Y·5Y·10Y·20Y·30Y·50Y·통안, 다중) — 덤프 `flow_daily.byTenor`(8×11×250일) → 켠 테너마다 주체 다섯 줄 · **체크박스 ≤6·같은 단위**(다른 단위·일곱째는 꺼진 상자) → Panel B 에 같이 선다 · Recap 패널 스크롤+고정 머리는 CSS 가 이미 함 | 테너 줄의 은행·금융투자는 PD 보정 없음(총량에만 있음) |
| C7 3Y 백분위 | 휴일 한 칸(750일 중 1)이 창을 비웠다 → 잔고는 재고라 **앞값 잇기**(`ffill`) | — |
| M12 개발자 글자 | scan/ta 출처 열은 종류만(경로는 title) · fx parquet 경로·창고 이름 걷음 · 7화면 재측정 0 | `scan/ta` 원천 표(`infomax.daily_*`)는 **내용**이라 둠 · `news/*` 피드 id 도 내용 |
| D5 값 정렬 | `.sr-matrix td { text-align: center }` 가 이미 있다 — 감사의 「오른쪽」 판정은 단위 꼬리 때문에 잘못 본 것. **PASS 로 정정** | — |
| 자동 자 | 말풍선에 `sr-tip` 이름표 → `audit_measure.py` 가 센다(home/now 호버 2/2 · flow/recap 4/4) | — |
| `table-layout: fixed` 전 표 | **안 함** — 표마다 `<colgroup>` 이 있어야 등분 부작용이 없다(§6.3). 홈 표·보유 표만 고정 | 나머지 표 |
