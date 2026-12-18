# SESSION PROMPT — Argus 커브 section (커브 | 금리 | 스프레드 | 크레딧 | 변동성)

Final prompt for the 커브 section. It replaces `SESSION_PROMPT_curve_section_koyfin_template.md`, `SESSION_PROMPT_curve_section_v2.md`, and Part D of `SESSION_PROMPT_argus_ui_consolidated.md`. The 전략 section (RV, 기술지표, 스크리너, 백테스트) is out of scope; do not touch it.

This session also absorbs two other areas into the 커브 section:
- The top-level 크레딧 section (스프레드 사다리, 등급 커브 · DTS, 발행사) moves into the 커브 section's 크레딧 tab. After this session the 크레딧 item is removed from the top navigation. 발행사 has no data (OpenDART not collected) and is hidden until it does. The 호가 두께 panel (kbond bid-offer for 국고, 통안, 국주) is not credit: move it unchanged to the 호가 section. The 두께 x 민평 대비 scatter (R² 0.024, n = 25) is removed from daily screens.
- The VaR and hedge panels of 위험 › 손실 · 헤지 · 팩터 move into the 금리 tab as a "100억 위험" view. The PCA panels of that page go to the 탐색 section (`SESSION_PROMPT_argus_strategy_section.md`), not here. 위험 › 페이퍼 북 is out of scope.

Scope: layout and presentation only. Reuse existing data sources and calculations. No new sources, no mock values. Missing values render "-".

## Step 0 — Diagnose (write `CURVE_SECTION_DIAG.md`, then continue without waiting)
1. Paths for every panel in the current 커브, 변화, 변동성 tabs, with data source and as-of date.
2. Map each current panel to its slot below, or to "removed (series now in list X)". Nothing may be dropped without a mapping line.
3. Read the existing good/bad color tokens from the theme. Record values. Do not invent new ones.
4. Credit sector codes in credit_matrix are SPB (공사), KDB (특은 = 산금), BD (은행), CARD (카드 AA+), OFB (캐피탈 AA- = 기타금융), CB1 (회사 AAA), MSB (통안). Confirm and use the source names if they differ. Record as-of dates of every credit panel: today the 3Y 보드 uses 2026-11-02 and DTS uses 2026-11-03, so 공사 3Y shows 36.7 and 36.1 on one page; the tab must use one date.
4b. Map every panel of the 크레딧 section and of 위험 › 손실 · 헤지 · 팩터 (VaR, hedge) to its new slot or "removed / moved to X".
5. Check whether an IRS level source and an FSW field exist. No IRS source: IRS level = KTB + BSS, IRS change "-".
6. List every number formatter used in these tabs.
7. Baseline: typecheck, lint, test counts, build. Branch `ui/curve-section`.

## Shared foundation (build first; components go in a shared folder, not inside the tab)
Color (app-wide tokens; replaces any red/blue default in earlier prompts)
- Existing good/bad axis (`--sr-good` green, `--sr-bad` red, 11-02 decision); do not flip screens or guards. Zero = neutral gray.
- Signed values (changes, curve and fly levels, spread-matrix cells, ranking tiles, Δ bars): yields and spreads rising = bad, falling = good; PnL, carry positive = good. Cell background alpha 0.12 to 0.45 scaled by |value| / panel max; text stays primary color.
- Unsigned values (yield levels, percentiles, 분포 자리): one neutral hue, intensity only, never red or green.
- Series colors: one fixed map in the theme, no red or green hues, same series same color on every tab.

Formatter (the only path to text, tooltips included)
- Yields 3 dp; spreads and bp changes 1 dp; futures price 2 dp; cheapness 3 dp; σ 1 dp; σ change 2 dp; percentiles 1 dp %.
- Negatives "-", never parentheses. Signed changes always carry + or -. No arrows. Units in column headers, not in every cell. No raw floats.

Components
- Panel: header with title left and one short meta right. Table names, API paths, file paths, and row counts go into an "i" tooltip, never on screen.
- DenseList: group header rows (name, short note, collapse, select-all); rows on one CSS grid `28px | name | level | chg | extra`; checkbox per row; checked row = 3px series swatch + tinted background; max 8 checked (9th disabled with tooltip); internal scroll only.
- PlotBox: `position: relative; flex: 1 1 auto; min-height: 120px`. One SVG `viewBox="0 0 100 100" preserveAspectRatio="none"` filling it; every stroke `vector-effect="non-scaling-stroke"`. No SVG text or circles: axis labels, end-value chips (right edge, series color), dots, bar values are HTML positioned by %. Yields in %, spreads in bp; when both are checked, bp left axis, % right axis.
- Matrix (signed or unsigned heat), RankingTiles, PeriodToggle (1D MTD 1M YTD 1Y), RangeButtons (MTD 1M QTD 3M 6M YTD 1Y 3Y 5Y), StaleChip.

Layout rules (every tab)
- Top bar: ARGUS | tabs 커브 금리 스프레드 크레딧 변동성 | spacer | one as-of chip ("기준 {date} - {source}").
- Root `height: 100vh; min-height: 640px`, flex column. Body row `flex: 1 1 auto; min-height: 0; flex-wrap: nowrap; align-items: stretch`, wrapping only under `@media (max-width: 1279px)`.
- No page scroll at 1440x900 and 1920x1080. Panels in the same row end at the same bottom edge within 1px. No panel shows more than 24px of empty space below its content, except internally scrolling ones. No horizontal page scroll down to 375px.

Data rules
- One as-of date per tab. A series with a different latest date gets a StaleChip on its list row and is left out of the bottom panel.
- Each series appears once per tab in the list; chart and bottom panel show other cuts only.
- Removed: the 변화 tab (its content = PeriodToggle + rankings), KPI cards, standalone BSS chart, standalone 국채선물 panel, 18-tile sparkline grid, 규약 panel (moves to an "i" tooltip).

## Visual spec (owner decisions 11-04; the interface foundation session will reshape shared components later, so keep styling in tokens and shared components)
- Light-fixed theme, no dark mode, no toggle, no new hex values. Existing tokens only; a role with no token reuses the nearest and is listed in diag. Stale chip uses the existing warning token.
- Series colors from the existing series palette (minus red/green), fixed per series and recorded in the theme. 커브 tab: 오늘, 1주 전, 1개월 전, 1년 전 take the first four. Credit sectors keyed by code (MSB, SPB, KDB, BD, CARD, OFB, CB1), one map shared with 탐색.
- Paperlogy (self-hosted), existing ramp plus 13 and 15. Panel title 15 / 700; body cells 13; column and group headers 11; axis labels, end chips, buttons, as-of chip 11; Latin unit suffix (%, bp, x) 9; any Hangul text at least 11. Tabular numbers on the page root.
- Rows 26px, panel gutter 8px, panel radius 2px, 1px border. Column widths: 28px checkbox, name `minmax(0, 1fr)`, number columns sized to their widest formatted value (`ch`-based), never truncated.
- Chart strokes: main series 1.6 to 2px, reference lines 1 to 1.6px, P10/P90 dashed `4 3`.
- Sector display labels (one code-to-label map used by every screen, brief scoreboard included): MSB 통안, SPB 공사채, KDB 특은채, BD 은행채, CARD 카드AA+, OFB 캐피탈AA-, CB1 회사채AAA. Do not show dump names such as 「산금채 AAA」.

## Template (금리, 스프레드, 크레딧, 변동성)
- DenseList `flex: 3 1 380px`, header = title + PeriodToggle.
- Right column `flex: 7 1 640px`, flex column, gap 10px:
  - Chart panel `flex: 6 1 0; min-height: 240px`: title + RangeButtons; chip row (one chip per checked series with an x button, plus one helper text such as the 1Y range); PlotBox; one note line.
  - Bottom panel `flex: 4 1 0; min-height: 200px`: matrix, rankings, or table. Clicking a cell or tile toggles that series on the chart.
- Under 1280px the right column wraps under the list (list max-height 50vh).

## Tabs
커브 (no list)
- One panel, `flex: 1`. Overlay of 오늘, 1주 전, 1개월 전, 1년 전, plus a "+ 커브 추가" button, on equal-spaced tenors 1Y 2Y 3Y 5Y 10Y 20Y 30Y 50Y. Dots on every point, end chips at 50Y; when two chips are within 14px, offset them so they do not overlap.
- Under the plot, an 84px Δ strip: compare-curve select (default 1주 전), signed bars in bp with value labels, tenor ticks.
- Under that, the curve table: one row per curve (swatch, name, date, 8 tenors at 3 dp) and a Δ row in bp.

금리
- List groups: 국고 (6M 9M 1Y 1.5Y 2Y 3Y 5Y 7Y 10Y; level, chg bp, 1Y 자리 % with bar), IRS (same tenors), 국채선물 (3년 and 10년: price, implied yield, cheapness).
- Default checked: 국고 3Y, 국고 10Y. Chip helper text: 1Y range of the first checked series.
- List header gets a view toggle 변화 | 100억 위험 next to the PeriodToggle. 변화 view = the columns above. 100억 위험 view (from 위험 › 손실 · 헤지 · 팩터; tooltip on the toggle: 명목 100억 매수, lookback, tail count) swaps the extra columns to Level | 주간 1σ 만원 | CVaR95 만원 | 꼬리 (CVaR / 1σ, 2 dp + "x") | 헤지 후 (% of weekly risk left after hedging with KTB futures, β 26주). VaR columns fill the tenors they exist for (today IRS 6M to 10Y); 헤지 후 fills 국고 3Y and 10Y; everything else "-". The VaR page's 수준 and 캐리 columns are dropped (already in the list), which also removes the second carry definition (CD 91D) from the screen.
- Bottom: Yield Matrix, rows 1Y 3Y 5Y 10Y, columns 국고 IRS 공사 특은 은행 카드 AA+ 캐피탈 AA- 회사 AAA, 3 dp, unsigned heat. Header meta: "IRS = 국고 + BSS, 크레딧 = 국고 + 섹터 스프레드" when derived.

스프레드
- List groups: 커브 (3s10s 2s10s 5s10s 10s30s 3s5s 2s5s 2s3s, each with its "10Y vs 3Y" style description), 플라이 (1s2s3s 2s3s5s 2s5s10s 3s5s10s 5s10s30s), 본드스왑 BSS (1Y 2Y 3Y 5Y 10Y), 퓨처스왑 FSW (3Y 10Y). Columns: level bp, chg, 1Y 자리.
- Default checked: 3s10s, 2s10s.
- Bottom: the existing 스프레드 행렬 (rows 10Y vs 3Y, 10Y vs 2Y, 10Y vs 5Y, 30Y vs 10Y, 5Y vs 3Y, 5Y vs 2Y, 3Y vs 2Y; columns 국고 통안 공사 AAA 산금 AAA 은행 AAA 카드 AA+ 캐피탈 AA- 회사 AAA), signed heat, "-" cells gray.

크레딧
- List groups (7, each header shows a sector color dot and the source code): 통안, 공사 AAA, 특은 (산금) AAA, 은행 AAA, 카드 AA+, 캐피탈 AA-, 회사 AAA; rows 1Y 3Y 5Y 10Y. Default columns: Spread bp | Chg | 벌어짐 (the DTS measure "(지금 - 평소) / 지금, 252일", 3 dp, signed; renamed from z because it is not a z-score). Column picker ("열 3/6") adds Yield %, 1Y 레인지 자리, 평소 bp. PeriodToggle 1D | 5D | 21D | MTD (default MTD); 1D/5D/21D replace the old 3Y 보드 change columns.
- Sector colors: from the shared code-keyed map in the Visual spec.
- Chart "등급 커브": view tabs 시계열 | 단면 (만기별), default 단면; metric toggle 국고 대비 bp | 수준 %. 단면 = one line per sector across 3M 6M 9M 1Y 1.5Y 2Y 2.5Y 3Y 5Y 7Y 10Y (equal spacing) from the DTS "지금 bp" values; sectors without full tenors (통안) are left out with a note. End chips at 10Y sorted by value and pushed apart so they never overlap. This one chart replaces the old 등급 커브 수준 and 국고 대비 스프레드 charts. 시계열 = checked rows over time.
- Bottom: RankingTiles, one column per sector (7), tiles sorted by chg ascending (most tightening on top), signed heat (bad for widening, good for tightening); the window follows the list PeriodToggle. This replaces 3Y 변화 순위, whose "좋은가" coloring and its explanation paragraph are removed.
- Header "i" tooltip: sources used (8 of 12; 회사채 AA+, AA, AA-, A excluded), unmeasured cells (17,608 of 174,304, 10.1%, "원천 0.000 = 못 잼"), DTS window 252일 and floor 5.0bp, dump time.

변동성
- List groups: σ20 (6M 9M 1Y 1.5Y 2Y 3Y 5Y 10Y; level, 1D chg, 분포 자리) and σ250 (level only).
- Chart: cross-section by tenor, not time. σ20 line with dots, median line, P10 to P90 band with dashed edges. Header: σ20 | σ250 toggle and an "i" button whose tooltip holds the current 규약 text.
- Bottom: table 만기 σ20 전일대비 σ250 P10 중앙값 P90 분포자리, unsigned heat on 분포 자리.

## Verify (all in this session)
- Typecheck, lint: no new errors vs baseline. Tests: baseline + new, 0 failures.
- New tests: theme tokens match the Visual spec values; text colors pass 4.5:1 on their backgrounds; formatter (negatives, dp per unit, no raw floats); signed heat follows the good/bad metric mapping; unsigned panels use no good/bad color; series map has no red or green hue; max 8 series; PeriodToggle drives Chg and rankings; rankings sort order; stale chip and bottom-panel exclusion; one-series-once per tab; Δ row equals 오늘 minus the compare curve; 크레딧 nav item gone and its old routes redirect to the 커브 › 크레딧 tab; 호가 두께 renders in the 호가 section; 100억 위험 view values equal the old VaR and hedge tables; 크레딧 단면 end chips never overlap; every credit panel shows one as-of date.
- Playwright at 1440x900 and 1920x1080 on all 5 tabs: no page scroll; list bottom equals bottom-panel bottom within 1px; each chart SVG box equals its PlotBox within 1px. At 375 width: no horizontal scroll.
- Screenshots `artifacts/curve_{tab}_1920.png`.
- Append to `CURVE_SECTION_DIAG.md`: branch, commits, test counts, panel mapping as built, color tokens used, sector mapping result, IRS/FSW source result, stale series, rows still "-", screenshot paths.
