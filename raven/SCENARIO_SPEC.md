# SCENARIO_SPEC — Backtest + Simulation, as they actually compute today

Read-only spec extraction across **Argus** and **sauron-v2 (rateslab)**. Nothing in either
repo was changed. v2 is treated as the reference implementation; Argus is described as
deviations from it.

---

## Header

| Fact | Value |
|---|---|
| **Latest available data date (used for every example below)** | **2026-08-19** |
| Argus HEAD | `1cdddaf` · branch `ui/interface-foundation` · 34 dirty entries **before** this session |
| v2 HEAD | `dca65a94` · branch `master` · 3 dirty entries (`BACKEND.md`, `backend/app/issuance.py`, `backend/refresh.ps1`) |
| v2 remote | `origin https://github.com/<personal>/rateslab.git` (also `dashboard → hyunkyu-grit/dashboard.git`) |
| Argus remote | none (`git remote -v` prints nothing) — matches the standing note that Argus/imx-brief are PC-only |

### ⚠ Why the date is 2026-08-19 and not 2026-11-11

MySQL (`<dbname>` @ `<mysql-host>:<port>`) is **unreachable from this machine right
now**, so the v2 backend fell back to its xlsx dataset:

```
WARNING app.dataset: [dataset] SQL 로드 실패, 엑셀 폴백 시도:
  (pymysql.err.OperationalError) (2003, "Can't connect to MySQL server on '<mysql-host>' (timed out)")
WARNING app.dataset: [dataset] last observation 2026-08-19 is 85 days old
```

Measured consequences today, on **both** the live `:8200` and my own instance:

| What the brief says | What is true today |
|---|---|
| `기준일 2026-11-11` | `GET /api/market-data/range` → `max_date 2026-08-19` (min `2016-01-19`, 2,606 dates) |
| `상품 281` | `GET /api/instruments` → **106** (outright 13 · spread 28 · fly 56 · forward 9; **cashbond/assetswap/futures/futuresswap all 0**) |

The 175 missing instruments are exactly the SQL-backed groups (민평 `creditmatrix`, 선물
`mkt_futures_investor_close`). `[V2] backend/app/instruments.py:182-215` and `:105-125`
both swallow the load failure and return an empty list on purpose ("스왑 목록까지 같이
죽는 것보다 낫다"). So Argus's header today reads `기준일 2026-08-19 · 상품 106`.
The prompt's 2026-11-11/281 figures were true on a day SQL was up.

---

## Step 0 — Locate and map

### 0.1 Where the repos are

`C:\Users\<user>\Desktop\Assistant\Projects_AS\` **exists but is empty** — it is the husk
left by the 2026-09-01 move. Both repos live under the canonical root:

- Argus — `<repo-root>`
- v2 — `C:\Users\<user>\Desktop\Assistant\Project\02_apps\sauron-v2` (git remote `origin` ends in `rateslab`, confirmed)

### 0.2 v2 map

| feature/tab | route or page | front-end component(s) | API endpoint(s) | backend module(s) and function(s) | data source(s) |
|---|---|---|---|---|---|
| **Backtest** (floating window, URL `?bt=<book>`) | `src/app/page.tsx:855-873` | `src/backtest/BacktestWindow.tsx` · `book.ts` · `recon.ts` · `legRows.ts` · `LinkedCharts.tsx` | `GET /api/backtest?positions=…&basis=…&spreadBp=…` | `app/main.py:599 backtest()` → `main.py:659 _book_result()` → `app/mixedbook.py:234 run_backtest()` → `app/backtest.py:1025 run_backtest()` / `:401 _run_one()` ; recon `app/backtest.py:1101 book_recon()` → `:770 _book_recon()` ; bonds `app/cashbond.py:497 run_bond_position()` ; futures `app/futures.py run_one()` | IRS par: `app/dataset.py load_dataset_merged` (SQL `mkt_irs_close`, xlsx fallback) · 민평: `app/creditmatrix.py` (SQL `credit_matrix`) · 선물: SQL `mkt_futures_investor_close` · 조달: `app/funding.py` (ECOS base rate / `mkt_irs_close.call_rate`) |
| **Simulation** (full page + results window, URL `?sim=1`) | `src/app/page.tsx:614-630` | `src/sim/SimulationPage.tsx` · `scenario.ts` · `api.ts` · `CurvePreview.tsx` · `ResultsWindow.tsx` | `GET /api/instruments` · `POST /api/instruments/expand` · `POST /api/simulate` | catalog `app/main.py:3450` → `app/instruments.py:70 catalog()` ; expand `app/main.py:3461` → `app/instruments.py:470 expand()` ; run `irs_pricer/api/routers/simulate.py:405 simulate()` → `irs_pricer/services/simulation/orchestrator.py:29 run_simulation()` → `.../chart.py:107 build_chart_data()` | IRS par snapshot: `irs_pricer/services/market_data_service.load_snapshot(base_date)` (its **own** store) · CD fixings: `market_data_service.load_fixings()` · 민평 롤 커브: `bond_roll.set_sector_curve_provider` registered by `app/main.py:202` · 조달: `irs_pricer/services/funding_basis.py` (BOK base-rate series + 10bp) |
| 금리 경로 시나리오 (Lab › 시나리오) | Lab section | `src/lab/scenario/{combine,assemble,presets,ModelChart,ModelExplainer}.ts(x)` | `GET /api/labscenario` anchors | `app/labscenario.py:130 build_anchors()` + frozen BIGFOOT basis `src/lab/scenario/basis.json` | IRS dataset + policy payload. **No positions, no P&L** — see Q6 |

### 0.3 Argus map

| feature/tab | route | front-end component(s) | API endpoint(s) | backend module(s) and function(s) | data source(s) |
|---|---|---|---|---|---|
| **백테스트** | `/risk/backtest` | `app/(shell)/risk/backtest/page.tsx` + `Book.tsx`; rules in `lib/booktest.ts`, labels in `lib/simbody.ts` | `GET /api/v2/backtest` (BFF) | **none of its own** — `app/api/v2/[...path]/route.ts:69 GET()` proxies to v2 | v2 `:8200` only |
| **시뮬레이션** | `/risk/sim` | `app/(shell)/risk/sim/page.tsx` + `Sim.tsx`; payload in `lib/simbody.ts` | `GET /api/v2/instruments` (server-side via `lib/v2catalog.ts`), `POST /api/v2/instruments/expand`, `POST /api/v2/simulate` | **none of its own** — same BFF | v2 `:8200` only |
| 페이퍼 북 | `/risk/paper` | `risk/paper/page.tsx` + `_load.tsx` + `_cells.tsx` | `GET /api/v2/paper`, `GET /api/v2/settings/funding` | `lib/risk.ts::groupState/toManwon` (presentation only) | v2 `:8200` |
| 등록 · 진행 | `/risk/book` | `risk/book/page.tsx` (imports `../paper/_cells`, `../paper/_load`) | `GET /api/v2/paper` | `lib/risk.ts::groupState/knobLine` | v2 `:8200` |
| 다리 · 마크 | `/risk/legs` | `risk/legs/page.tsx` (imports `../paper/LiveMarks`, `_cells`, `_load`) | `GET /api/v2/paper`, `/api/v2/paper/risk`, `/api/v2/paper/live` | `lib/risk.ts::legState/toManwon` | v2 `:8200` |
| (`/risk/loss`) | redirect | `risk/loss/page.tsx:20` → `/curve/rates` | — | — | — |

### 0.4 Does Argus call the v2 backend? — **Yes. Argus has no scenario engine of its own.**

The engine base URL is set in exactly two places, both as `ARGUS_V2_BASE ?? 'http://127.0.0.1:8200'`:

- `[A] apps/web/lib/v2catalog.ts:10` — server-side only, for the catalog + last observation.
- `[A] apps/web/app/api/v2/[...path]/route.ts:21` — the browser-facing BFF.

The BFF is a byte-transparent proxy: `[A] route.ts:83-90` returns the upstream body
verbatim for GET, and `[A] route.ts:154-161` streams the request body through for POST
without re-serialising ("우리가 모르는 필드를 떨어뜨린다"). POST is allow-listed to
exactly three compute-only routes — `[A] route.ts:46-50` `instruments/expand`, `simulate`,
`credit-curve/series` — with a stronger deny-prefix list `[A] route.ts:65`
`['paper/', 'market-data/live']` that outranks the allow-list `[A] route.ts:117-126`.

**Measured proof of pass-through (2026-08-19 data):**

```
# direct to my own v2 instance on :8277
GET /api/backtest?positions=3Y,-1,10000000000,2025-11-11   → 200, 128,342 bytes
# through the Argus BFF on :3177 (→ live :8200)
GET /api/v2/backtest?positions=3Y,-1,10000000000,2025-11-11 → 200, 128,342 bytes
md5 841ea3ef92cc1ffd1966a5b7e1e0101e == 841ea3ef92cc1ffd1966a5b7e1e0101e   # IDENTICAL
POST /api/v2/paper/trade → 403 {"error":"post_forbidden", …}               # deny-prefix works
```

What **is** copied into Argus is not computation but the *client-side rules*, deliberately
and with the copy declared in the source:

- `[A] lib/booktest.ts:5` — "★ v2 `src/backtest/book.ts` + `src/lib/api.ts::encodePositions` 의 규칙을 옮겼다. ⛔ **두 번째 판본 금지**"
- `[A] lib/simbody.ts:10` — "정본: `sauron-v2/src/sim/scenario.ts::generateShockCurves` · `buildSimulateBody` ⛔ **두 번째 판본 금지** … 고칠 일이 있으면 **저쪽을 먼저** 고친다."

### 0.5 Per-feature classification

| Thing | Classification | Note |
|---|---|---|
| Backtest **engine** | **call into v2** | Argus holds zero valuation code; response is byte-identical |
| Simulation **engine** | **call into v2** | same |
| Product catalog | **call into v2** | `[A] lib/v2catalog.ts:26 fetchCatalog()` flattens v2's grouped payload but keeps `kind` |
| Book row shape + `encodePositions` | **diverged copy** | `[A] lib/booktest.ts:56` vs `[V2] src/lib/api.ts:693`. Diff: v2 filters `v !== ""`, Argus filters `typeof v === 'string' && v !== ''` (same effect); Argus's `BookRow.key` is `number`, v2's is `string`; v2 adds `MAIN_TO_BOOK_ID` (`[V2] src/backtest/book.ts:53`) which Argus deliberately drops because the catalog already speaks engine ids (`[A] lib/booktest.ts:21`) |
| `runnable()` | **diverged copy** | v2 `[V2] src/backtest/book.ts:203` rejects `eok === 0`; Argus `[A] lib/booktest.ts:72` requires `eok > 0` **and** checks `BOOKABLE_KINDS` from the live catalog kind |
| `yearBefore()` default entry | **diverged copy, Argus is the better one** | `[V2] src/backtest/book.ts:118` goes through `new Date()` + `toISOString()`; `[A] lib/booktest.ts:92` handles the date as a *string* after losing a day to the KST/UTC mix on 2026-11-10 (the bug is written up in the source) |
| `directionLabel()` | **diverged copy** | `[V2] src/backtest/book.ts:176` resolves kind via `bookKindOf(id)`; `[A] lib/simbody.ts:161` takes `kind` from the catalog. Same rules, same words |
| `generateShockCurves()` | **near-identical copy** | `[A] lib/simbody.ts:57` vs `[V2] src/sim/scenario.ts:463` — same 11 nodes, same arithmetic, same `국채` key |
| `buildSimulateBody()` | **narrowed copy** | `[A] lib/simbody.ts:100` fixes anchor 3Y, spreads 0, no events, no waypoint grid; `[V2] src/sim/scenario.ts:736` carries all four. See A-Simulation below |
| 페이퍼 북 / 등록·진행 / 다리·마크 | **independent presentation of v2 data** | Argus renders `/api/paper*`; v2's own equivalent is `src/pm/PortfolioPage` (`[V2] src/app/page.tsx:638`) |

---

## Step 1 — Per-feature spec

### V2-Backtest

**Purpose.** Enter a book of positions on past dates and revalue every one of them on every
business day since, in full, so the published line carries carry and roll-down rather than a
first-order rate move. `[V2] backend/app/backtest.py:1-51`.

#### Inputs

The wire is one query string; the window is what shapes it.

| Field | Type | Unit | Default | Validation | Allowed values |
|---|---|---|---|---|---|
| `positions` | string | — | required | `;`-split, each `id,direction,notional,entry[,exit]`, 4 or 5 fields `[V2] main.py:633-654`; ≤ **12** rows `[V2] backtest.py:111 MAX_POSITIONS`, enforced `[V2] backtest.py:1035` | see below |
| ↳ `id` | string | — | — | must be a known derived or dataset series `[V2] backtest.py:163-165`; every leg tenor must be in `TENOR_T` `[V2] backtest.py:166-168` | **today 97 bookable of 106 catalog rows**: outright 13, spread 28, fly 56 (`forward` 9 excluded). With SQL up, + cashbond/assetswap/futures/futuresswap |
| ↳ `direction` | int | — | — | `±1` only `[V2] backtest.py:159`; bonds reject `-1` `[V2] mixedbook.py:295-298` | `+1` / `-1` |
| ↳ `notional` | float | **원** (UI holds 억) | 100억 `[V2] src/backtest/book.ts:149` | `> 0` `[V2] backtest.py:161` | `eok * 1e8` `[V2] src/lib/api.ts:696` |
| ↳ `entry` | ISO date | — | swap: `asOf`; bond: `yearBefore(bondAsOf)` `[V2] src/backtest/book.ts:137` | snapped to the first row **on or after** `[V2] backtest.py:205`; 422 if after the last observation `[V2] backtest.py:145` | ≤ `asOf` (`≤ cashbondAsOf` for bonds) `[V2] BacktestWindow.tsx:864` |
| ↳ `exit` | ISO date or empty | — | empty = "데이터 끝까지" `[V2] BacktestWindow.tsx:1006` | empty ⇒ last row `[V2] backtest.py:206`; must not precede entry `[V2] backtest.py:210`; **always capped at the swap's own maturity** `[V2] backtest.py:214-231` | — |
| `basis` | string | — | `"base"` `[V2] funding.py:65` | `base`\|`call` `[V2] funding.py:89` | 기준금리 / 콜금리 |
| `spreadBp` | float | bp | `10.0` `[V2] funding.py:66` | `-500 … 500` `[V2] funding.py:94` | — |

Direction wording — `+1` is always "long the quoted value", and the word differs per kind
(`[V2] src/backtest/book.ts:176-199`): outright **페이/리시브**, spread
**스티프너/플래트너** with the legs spelled out, fly **no invented word, legs only**
("TraditionData … 다리를 명시하지 않는 한"), futures **매수/매도**, futuresswap
**IRS 페이 · 선물 매수 / IRS 리시브 · 선물 매도**, bonds **매수** only
([OWNER 2026-08-14] "국고채는 매도는 없는거고").

Funding basis is read from `localStorage` (`[V2] src/state/funding.ts:52`) and shown in the
window footer `[V2] BacktestWindow.tsx:1136-1138`. It applies to **bond legs only** —
`app/backtest.py` never imports `funding.py` `[V2] funding.py:40-44`.

#### Book object

The book is a **query string**, by design ("a book is a URL somebody can paste to a
colleague" `[V2] main.py:612-615`). Real request for the run example:

```
GET /api/backtest?positions=3Y%2C-1%2C10000000000%2C2025-11-11
```

Front-end type: `[V2] src/lib/api.ts:681 PositionInput {id, direction, eok, entry, exit}` with
`BookRow extends PositionInput {key: string}` `[V2] src/backtest/book.ts:125`.
**Backtest and Simulation do NOT share a book type**: Simulation's row is
`[V2] src/sim/scenario.ts:124 SimRow {key, seriesId, direction, eok, rateOverrides?}` — no
`entry`, no `exit`, plus per-leg rate overrides. That is the single biggest obstacle to the
"one shared book input" redesign.

#### Engine computation

1. **Leg construction**, DV01-neutral at the **entry** curve — `[V2] backend/app/backtest.py:265 _build_legs()`:
   - `_legs_for` `[V2] backtest.py:128-139`: outright `[(A,+1)]`; spread `A-B` → `[(B,+1),(A,-1)]` (quoted `r_B − r_A`); fly `A-B-C` → `[(B,+1),(A,-1),(C,-1)]` (2·belly vs wings).
   - Per-leg `dv01 = pv01(zc, TENOR_T[tenor])` `[V2] backtest.py:285`, where `pv01` is the **par-swap annuity** off the bootstrapped zero curve, quarterly, `[V2] app/dv01.py:42-49`; below 0.25Y it collapses to a money-market accrual.
   - Weighting `[V2] backtest.py:292-298` — the reference leg (first, i.e. the long leg of a spread / the belly of a fly) takes the user's notional; the others get `notional = ref_dv * share / leg.dv01`, `share = 0.5` for a fly, `1.0` otherwise.
   - **This is the "다리 가중은 기준일 커브에서 DV01 중립" code the Argus UI note points at**, and `/api/instruments/expand` reuses the same function (`[V2] app/instruments.py:504 legs = _build_legs(...)`). It is **not** in any 다리·마크 code.
2. **Curve**: one bootstrapped zero curve per date, per run, cached per request only
   (`[V2] backtest.py:235-249` — "a module-level cache would survive a data refresh and
   serve yesterday's curve"). Bootstrap = `[V2] app/engine_port.py:137`; discount
   interpolation = `df_linear_rate` (**linear-on-rate**, per the KRX 2019 clearing paper)
   `[V2] app/engine_port.py:231`, enforced in `[V2] app/dv01.py:28-39`.
3. **Valuation**: `value_booked_trade(VanillaSwap, CurveBundle, fixings)`
   `[V2] backtest.py:302-350` → ported engine `[V2] app/valuation_port.py`. Returns
   `clean_npv` and `accrued_interest` **split** so the P&L can be read as 평가 + 캐리
   `[V2] backtest.py:311-316`. Spot start is T+1 KR business day; raw termination is
   `next_kr_business_day(entry) + round(years*365)` calendar days `[V2] backtest.py:171-180`.
   `tenor_years` must stay the **unrounded float** — obeying the `int` annotation once
   repriced 1D/3M/6M/9M as 1Y swaps `[V2] backtest.py:334-345`.
4. **Fixing**: floating periods take the **CD91** print at `reset − 1 Seoul business day`
   (`CD_FIXING_LAG_SEOUL_BDAYS = 1` `[V2] valuation_port.py:64`) through `select_fixing`,
   which refuses a fixing dated after the valuation date; the fixing dict is additionally
   truncated at the valuation index — "two guards are better than one"
   `[V2] backtest.py:252-262`. CD91 **is** the 3M curve node `[V2] backtest.py:68-70`.
5. **P&L basis**: `pnl = (clean_t − clean_0) + (accrued_t − accrued_0) + settled_cash`
   `[V2] backtest.py:513-514`. Dirty + settled cash, not NPV alone, so coupon dates do not
   draw a sawtooth `[V2] backtest.py:32-38`.
6. **Daily loop** — `[V2] backtest.py:489-540`. Valued on the sampled dates inside the
   position's own life, **plus its exit, plus the business day before each published point**
   so `d` is always a real one-day change `[V2] backtest.py:456-469`. A position contributes
   0 before entry and is **frozen** at its closing P&L after exit `[V2] backtest.py:542-547`
   ("one that kept marking after it was closed is the classic way a backtest flatters itself").
7. **Four-way split** (this is the split, and it is exact, not an attribution model):
   - **캐리** `= accrued_t − accrued_0 + settled_cash` `[V2] backtest.py:514` — textbook cash carry.
   - **롤다운** = chained unchanged-term-structure revaluation: value today's (shorter) swap on the **previous valued date's** curve **and that date's fixings**, accumulate `clean_frozen − prev_clean` `[V2] backtest.py:515-526`. Freezing the fixings too is deliberate: a fresh CD print is not "what we knew yesterday", so its surprise falls into 평가 `[V2] backtest.py:516-522`.
   - **평가** = `(clean_t − clean_0) − roll_cum − startup` `[V2] backtest.py:531` — what the curve moving did.
   - **개시** = the trade-date→effective-date night, a fourth bucket because the swap has not started so nothing accrues and the whole theta would otherwise land in 롤다운 `[V2] backtest.py:424-454` (measured: 3Y/10Y first-night roll medians were −91,802 / −155,294 worse than later nights, 24–26% of a 10-day roll-down).
   - They sum to `pnl` by construction `[V2] backtest.py:581-595`.
8. **Multi-leg output**: `record["legs"]` describes the *instrument* legs (tenor, side,
   notional, entryRate, dv01) `[V2] backtest.py:563-573`; `record["legParts"]` is
   **one row named "IRS"** even for a 3s10s — "스왑 줄은 **다리가 하나**다"
   `[V2] backtest.py:597-615`. Per-leg money appears only where the *trade* has two asset
   kinds (assetswap, futuresswap) — `[V2] mixedbook.py:664-681`.
9. **Cash bonds** (`CB:`/`ASW:`) — `[V2] app/cashbond.py`: coupon = entry-date 민평, discount
   by a **single interpolated 민평 매매수익률** (not a zero curve — "민평은 par 호가가
   아니라 매매수익률" `[V2] cashbond.py:19-24`), quarterly coupons `FREQ = 4`
   `[V2] cashbond.py:63`, idealised schedule (no business-day roll, no stub)
   `[V2] cashbond.py:26-33`. Entry price is **exactly par** `[V2] cashbond.py:15-17`. Split is
   **five** buckets: 평가 / 캐리 / 롤다운 / **풀투파** / 조달 `[V2] cashbond.py:367-386`
   (풀투파 was pulled out of 롤다운 on 2026-09-28). Funding is charged on long positions
   only `[V2] cashbond.py:344-348` and is already **negative** in the payload
   `[V2] cashbond.py:383`.
10. **Futures** — `[V2] app/futures.py`. Price source is the **roll-gap-adjusted** continuous
    series `<dbname>.mkt_futures_investor_close` and the module states the gap disease
    was **measured absent** (roll-week |Δimplied| statistically identical to ordinary days;
    3Y mean 3.19 vs 3.05bp, p95 9.05 vs 9.16) so close-to-close changes are booked directly
    `[V2] futures.py:5-11`. P&L `= direction × 액면/100 × Δclose` `[V2] futures.py:14-18`.
    Implied yield is the **vendor's** number for levels (`infomax.daily_ktb_price` /
    `daily_lktb_price` `[V2] futures.py:85`), bisected from price only where a price is given
    (`implied_yield`, 60 bisections on `[-0.05, 0.30]`
    `[V2] irs_pricer/services/simulation/futures_pricing.py:43-56`). **Levels are the vendor's,
    P&L is the adjusted series' difference** `[V2] app/instruments.py:388-391`. Carry,
    funding and roll-down do not exist for futures — the synthetic bond does not age
    `[V2] futures_pricing.py:16-20`.
11. **Mixed books** — `[V2] app/mixedbook.py`. A single-kind book is delegated untouched
    `[V2] mixedbook.py:258-272`. A mixed book is summed on **one calendar = the
    intersection** of the relevant calendars `[V2] mixedbook.py:24-26, 472`; days present in
    only one calendar are dropped and counted for the screen (`calendar.dropped`); the `d`
    column falls back to "previous common business day" where the two engines' yesterdays
    differ `[V2] mixedbook.py:28-32, 335-338`. Lines living past the book window are
    **clipped to it** and carry `clippedTo` `[V2] mixedbook.py:314-331` (the alternative — a
    headline mixing two dates — was rejected).
12. **Daily reconciliation** — `[V2] backtest.py:770 _book_recon()`, served as a second pass
    because the KRD bump costs more than the backtest itself `[V2] backtest.py:1117-1121`.
    Per business day: per-tenor **start-of-day (yesterday's) KRD** so `krd × dbp = est`
    closes inside one row `[V2] backtest.py:795-799`; the **actual** per-tenor par move
    (real quotes, not a scenario) `[V2] backtest.py:957-963`; the P&L-explain estimate
    `est = −prev_krd × Δbp` `[V2] backtest.py:963`; and the day's money split
    평가(backward) + 캐리·롤다운(forward) + 개시 `[V2] backtest.py:965-978`. KRD is measured
    on the **T+1 settlement revaluation** `[V2] backtest.py:938-943`. Residual is explicitly
    `평가 − estTotal` only — theta is not mixed in `[V2] backtest.py:988-990`. Window is the
    last `RECON_MAX_DAYS = 250` business days `[V2] backtest.py:721`, shrunk further by a
    `RECON_VALUATION_BUDGET = 12_000` bump budget `[V2] backtest.py:726, 845-848`. A final
    **carry-over anchor row** holds the closing KRD with every money field `null`
    `[V2] backtest.py:995-1016`.

#### Outputs

`[V2] backtest.py:1086-1098` + `[V2] mixedbook.py:380-401`:

| Field | Unit | Sign convention |
|---|---|---|
| `positions[]` | — | one per book row; `kind` says what it is `[V2] mixedbook.py:141-146` |
| ↳ `pnl`, `valuation`, `rolldown`, `carry`, `startup`, `cash` | 원 | positive = the desk made money |
| ↳ `pullToPar` | 원 or `null` | `null` for a pure swap — "0 이 아니라 없다" `[V2] backtest.py:590-591` |
| ↳ `funding` | 원, **already negative** | `null` for swaps/futures `[V2] mixedbook.py:154,160` |
| ↳ `legs[].dv01` | per unit notional, 6dp | par-swap annuity; **positive always** (it is an annuity) |
| ↳ `legs[].side` | `pay`/`receive` | `sign > 0` after `leg.sign *= direction` ⇒ `pay` `[V2] backtest.py:418, 566` |
| ↳ `entryValue`/`exitValue` | % (outright) or bp (spread/fly) | display only, never used to compute `[V2] backtest.py:1142-1146` |
| ↳ `closed` / `matured` / `clippedTo` | — | three different facts `[V2] backtest.py:559-562`, `mixedbook.py:488-493` |
| `from`,`to`,`complete` | — | `complete=false` ⇒ the line is thinned (≤ `MAX_POINTS = 400` `[V2] backtest.py:107`) |
| `points[] {t, pnl, d}` | 원 | `d` is always a **one-business-day** change, differenced server-side `[V2] backtest.py:1070-1083`; `null` on the first point |
| `pnl`, `maxProfit`, `maxLoss` | 원 | **max/min of the cumulative P&L level — not a drawdown** |
| `funding` | — | `fd.provenance(spec)`; `null` on books with no bond leg |
| `calendar {basis, dropped, clippedFrom}` | — | mixed books only |
| `recon {swap, bond, futures}` | — | each block or `null` `[V2] mixedbook.py:632-636` |

#### Run example — V2 Backtest

Book: **3Y IRS receive 100억, entry 2025-11-11, exit empty (to the end)**.
`receive` ⇒ `direction = -1` (because `+1` is 페이).

```
GET http://127.0.0.1:8277/api/backtest?positions=3Y,-1,10000000000,2025-11-11
→ 200 · 128,342 bytes · 1.877 s
```

```json
{ "from":"2025-11-11", "to":"2026-08-19", "complete":true,
  "pnl":-213583708.0, "maxProfit":0.0, "maxLoss":-289765395.0,
  "points":[{"t":"2025-11-11","pnl":0.0,"d":null}, … 191 points …,
            {"t":"2026-08-19","pnl":-213583708.0,"d":257942.0}],
  "positions":[{
    "kind":"swap","label":"3Y","id":"3Y","direction":-1,"notional":1.0e10,
    "entry":"2025-11-11","exit":"2026-08-19","closed":false,"matured":false,
    "entryValue":2.77,"exitValue":3.8875,
    "legs":[{"tenor":"3Y","side":"receive","notional":1.0e10,"entryRate":2.77,"dv01":2.872311}],
    "pnl":-213583708.0,
    "valuation":-278683337.0, "rolldown":59303127.0, "carry":5701370.0,
    "startup":95132.0, "cash":6008219.0, "pullToPar":null, "funding":null,
    "legParts":[{"name":"IRS","valuation":-278683337.0,"rolldown":59303127.0,
                 "pullToPar":null,"carry":5701370.0,"startup":95132.0,
                 "funding":null,"pnl":-213583708.0}]}],
  "recon":{"swap":{"tenors":["1D","3M","6M","9M","1Y","1.5Y","2Y","3Y","4Y","5Y","6Y","7Y","8Y","9Y","10Y"],
                   "rows":[192 rows],"truncated":false},
           "bond":null,"futures":null} }
```

Identity check: `−278,683,337 + 59,303,127 + 5,701,370 + 95,132 = −213,583,708` ✅ exactly `pnl`.
The loss is real: 3Y par went 2.77% → 3.8875% over the window and this is a receive.

Recon first row (entry day) and carry-over anchor:

```json
{"t":"2025-11-11","actual":95132,"valuation":0,"rolldown":0,"carry":0,"startup":95132,
 "krd":{… all 0 …}, "dbp":{"1D":-2.2,"3M":0.0,"6M":-2.0,…,"10Y":-4.25}, "est":{… all 0 …}}
{"t":"2026-08-20","actual":null,"valuation":null,"rolldown":null,"carry":null,"startup":null,
 "carryover":true,
 "krd":{"1D":-17786,"3M":-211482,"6M":-1166,"9M":-2102,"1Y":-4299,"1.5Y":-14486,
        "2Y":1623613,"3Y":511038,"4Y":0,…,"10Y":0},
 "dbp":{}, "est":{}, "estTotal":null,"residual":null}
```

---

### V2-Simulation

**Purpose.** Start at today's curve, impose a designed forward rate path, and revalue the
book every business day to the horizon — forward-looking, where Backtest is backward-looking.
`[V2] src/sim/scenario.ts:1-7`.

#### Inputs

**Per row** (`SimRow`, `[V2] src/sim/scenario.ts:124-155`), max **8** rows
`[V2] scenario.ts:195 MAX_ROWS` (tighter than Backtest's 12 because each row costs an
expand request):

| Field | Type | Unit | Default | Validation | Allowed |
|---|---|---|---|---|---|
| `seriesId` | string | — | `"3Y"` `[V2] scenario.ts:197` | non-empty `[V2] scenario.ts:212` | the whole catalog **including `forward`** (9 ids such as `1Yx1Y`) — simulation can price a forward-start swap, Backtest cannot `[V2] app/instruments.py:22-26` |
| `direction` | `1 \| -1` | — | `1` | — | `+1` = long the quoted value; bonds are **buy only** and the control is not drawn `[V2] scenario.ts:73-79` |
| `eok` | number | 억원 → `×1e8` on the wire `[V2] scenario.ts:206` | `100` `[V2] scenario.ts:198` | `> 0` `[V2] scenario.ts:213` | — |
| `rateOverrides` | `{legId: pct}` | % | — | per **leg** (`3Y-10Y#0`), cleared when the instrument changes | off-market entry is honest, and the screen says so `[V2] scenario.ts:140-154` |

**Per scenario** (`Scenario` + four `ScenarioCase`, `[V2] scenario.ts:317-380`):

| Field | Unit | Default | Validation |
|---|---|---|---|
| `days` | calendar days | **180** | integer ≥ 1 `[V2] scenario.ts:554` |
| `shape` | `ramp`\|`step` | `ramp` | — `[V2] scenario.ts:362-369` |
| `anchorTenor` | — | `3Y` | `1Y`\|`3Y`\|`5Y`\|`10Y`; non-3Y anchors are **blocked** when the 3Y conversion falls under `ANCHOR_FLOOR_BP = 0.5` `[V2] scenario.ts:411-430` |
| `cases.{base,bull,bear,crisis}.shockBp` | bp at the anchor | **+30 / −50 / +100 / +250** `[V2] scenario.ts:346-351` | — ("불은 금리 하락" — bond-market convention, opposite to equities) |
| `.spread1y`, `.spread10y` | bp vs 3Y | 0 | s(3Y) ≡ 0 by definition |
| `.events[]` | `{date, shiftBp, cdSpreadBp}` | seed `−25 / 0` `[V2] scenario.ts:266` | must have a date and fall inside `[0, days]`, else refused **before** the request with the case named `[V2] scenario.ts:565-574` |
| `.waypoints` | `{day: bp}` | untouched | grid = 30-day **midpoints only** `[V2] scenario.ts:311-315`; clamp `±max(\|target\|+50, 100)` `[V2] scenario.ts:297`; pruned when `days` changes `[V2] scenario.ts:699-707` |

The one subtle rule: **untouched waypoints are not sent.** The screen shows the on-the-line
default rounded to 0.1bp (`lerpDefaultBp` `[V2] scenario.ts:303`) but shipping that rounded
point changes the answer — measured −50/+100/+250bp runs moved by +1.50% / −2.91% / −2.39%,
because the engine's "is this path a straight line" test is `1e-9`
`[V2] scenario.ts:637-659`.

#### Book object

```ts
SimulateBody  // [V2] src/sim/scenario.ts:709-724
{ positions: EngineLeg[]          // the expand output, verbatim
  shockCurves: {bondCurves: {국채: ShockNode[]}, swapCurve: ShockNode[]}
  dailyShockCurves: {bondCurves:{}, swapCurve:[]}
  fundingEvents: {date, shiftBp}[]            // shiftBp = 기준금리 변동 + CD 추가
  simDays, shockType, shockMode:'matrix', baseShockBp, baseDate
  irsCurves: []                               // empty on purpose — backend reads its snapshot
  customPath: {day, bp}[]
  sigma_bp: 2.0, fundingStepping: false, includeDistribution: false }
```

Three constants are load-bearing and documented as such
(`[V2] src/sim/scenario.ts:9-30, 777-802`):
- `shockMode: 'matrix'` **always** — `parallel` throws `swapCurve` away and claims the
  overnight moved too, which in KRW means the MPC moved. Measured difference on a 3Y pay
  100억 / 90d / +50bp book: 100,058,141 vs 99,869,511 (189k원).
- `irsCurves: []` — the browser must not ship a par curve or market data has two sources.
- Legs come from the server, because DV01-neutral weighting needs a curve and §16 says the
  browser computes nothing.

**Backtest and Simulation share no book type.** `SimRow` has no entry/exit; `BookRow` has no
`rateOverrides`; what reaches the simulate engine is `EngineLeg[]`
(`[V2] scenario.ts:224-238`), which is a *leg* list, not a *row* list.

#### Engine computation

Order of operations — `[V2] irs_pricer/services/simulation/orchestrator.py:114-250`:

1. **Swap market data** `[V2] swap_inputs.py:34-88`. `irsCurves` empty + swaps present ⇒
   `market_data_service.load_snapshot(base_date)` for **that day's** par quotes. No quotes
   that day ⇒ **no fallback snapshot and no silent zero**: the swaps are dropped and an
   `exclusions` entry says `"당일 IRS 호가 없음"` `[V2] swap_inputs.py:31, 81-87`. Then
   `remainingDays` / `nextFixingDate` / `currentFloatRate` are filled from the same ISDA
   schedule and the same `select_fixing` the real MtM path uses `[V2] swap_inputs.py:91-155`.
2. **Curve maturity dates** `[V2] kr_calendar.py:90-111` — tenor labels get a real
   Modified-Following KR maturity, which beat label-T by up to 4 days and improved NPV recon
   ~16%.
3. **Shock curve build** `[V2] orchestrator.py:128-138` — matrix mode parses `swapCurve` to
   `(t, bp)` pairs; `val` is already an absolute bp so it is **not** multiplied by
   `baseShockBp` `[V2] chart.py:93-95`.
4. **Enrich** — `pvbp`, `krdMap`, `expectedThetaPnL` for swaps from `quant_engine`
   `[V2] enrichment.py:84-123`, measured at the **T+1 settlement date**
   `[V2] enrichment.py:50`; bond `pvbp` re-derived on the same single derivation point Home
   and recon use `[V2] enrichment.py:135-199`; futures `pvbp` passes through because expand
   already set it from the KRX closed form `[V2] enrichment.py:169-174`.
5. **Daily loop** `[V2] chart.py:448-567`, over `build_bizday_schedule` (weekends + KR
   holidays removed, carrying `cal_day` and `dt_cal` so a Monday bears three days)
   `[V2] kr_calendar.py:114-137`:
   - path factor `_factor(t)` `[V2] chart.py:190-203` — waypoint interpolation if a custom path was sent, else `t/simDays` for `ramp` or a step for `step`.
   - **bonds** `calculate_daily_mtm` `[V2] daily_valuation.py:93-192`: `pvbp` decays linearly with remaining days, `MTM = current_pvbp × (−shock_bp)`, and the shock is read at the **remaining** tenor. Remaining < 3M follows the BOK step, 3M–1Y blends linearly into the waypoint path, ≥ 1Y follows the path `[V2] daily_valuation.py:146-160`. Credit spread is split off so the BOK step only scales the KTB component `[V2] daily_valuation.py:174-180`.
   - **swaps**: full revaluation, precomputed once per swap before the loop via `qe.simulate_irs_path_fm` `[V2] chart.py:247-264`; the loop just indexes `irs_fm_mtm[t]` `[V2] chart.py:456`.
   - **futures** `[V2] daily_valuation.py:112-135`: fixed listed-maturity horizon (the synthetic bond does not age), P&L = KRX closed-form reprice difference including convexity, `synth_price(y0 + shock/100) − synth_price(y0)`.
   - **bond carry** `[V2] daily_valuation.py:195-235`: **coupon-fixed** (`mtmYield`), not shock-added — the shock-added version invented `s × 평가금액 × t/365` (measured +61.7M원 on 180d/+250bp). Matured bonds keep paying funding on notional `[V2] daily_valuation.py:219-220`.
   - **funding** `[V2] daily_valuation.py:238-262` on evaluation amount (or notional after maturity), ACT/365 calendar days, rate from `funding_basis.funding_rate_at` (BOK actual within coverage, policy constant 2.75% + 10bp beyond the 2026-07-16 join) `[V2] funding_basis.py:90-104`.
   - **bond roll-down** `[V2] bond_roll.py:87-115`: `roll = pvbp(remaining_t) × −(y(remaining_t) − y(remaining_prev)) × 10_000` on the **base-date-frozen** 민평 sector curve, individual spread unchanged. Added 2026-08-25 because the bond leg had been on `unchanged-yields` while the swap leg was on `unchanged-term-structure` — two assumptions in one book. If the curve provider is absent the roll is 0 and `rollBasis.provenance` says so `[V2] bond_roll.py:118-135`.
6. **Carry / roll-down separation for swaps** — `[V2] carry_split.py`. The engine's theta
   trajectory (curve frozen at `base_date`, time only) is the textbook carry+roll bucket;
   `base_cash_carry_path` rebuilds the **frozen-curve net accrual + settled CF** path outside
   the engine, with the same schedule and the same refixing physics
   (`forward_rate_simple(0, stub, zc_base)`) `[V2] carry_split.py:40-120`. Then
   `[V2] chart.py:518-524`:
   ```
   swapThetaPnL      = irs_fm_mtm_theta[t] + cumulative_irs_carry
   swapValuationPnL  = swapPnL − swapThetaPnL
   swapCashCarryPnL  = irs_fm_carry_cash[t] + cumulative_irs_carry
   swapRolldownPnL   = swapThetaPnL − swapCashCarryPnL
   ```
   The module states this is **the same definition as the backtest's three-way split** so the
   two tabs say the same thing `[V2] carry_split.py:25-26`, `[V2] chart.py:649-657`.
7. **Accumulators / identity** `[V2] chart.py:661-677`:
   `bondMtm + bondCarry + bondRolldown + fundingCost + futMtm + swapMtm + swapCarry + swapRolldown == total`
   as a float identity (all from the same accumulators), pinned to ±₩1 by tests.
8. **Distribution fan** — 4 extra full engine runs at `z_p · σ · √(biz days)` parallel
   offsets, `σ = 2.0 bp/√biz day`, percentiles 5/25/50/75/95, p50 reusing the base run
   byte-identically `[V2] distribution.py:30-33, 111-139`. Each band is **pinned to the
   scenario that generated it**, never re-sorted per day — crossing bands are information
   `[V2] distribution.py:23-28`. It was 82.8 s of a 109.9 s run, so both front ends send
   `includeDistribution: false` `[V2] simulate.py:74-87`.

#### Simulation-specific answers

**기간 (일)** → `simDays`, a **calendar** count; the engine converts to KR business days
(`build_bizday_schedule` `[V2] kr_calendar.py:114`) and indexes the shock path by cumulative
**calendar** day `cal_day`, so a Monday jumps three days of path at once.

**목표 변동 (bp · 3Y)** → the anchor-tenor target. It becomes `baseShockBp` after
`toWireBp` (identity when the anchor is 3Y) `[V2] scenario.ts:407-409`, then fills the
11-node shock curve.

**경로 서서히 / 첫날 한 번에** → `shockType: 'ramp' | 'step'`, consumed by `_factor`
`[V2] chart.py:203`. `ramp` additionally ships `customPath`; `step` ships an **empty**
path, because sending both makes the engine follow the path and ignore the step
`[V2] scenario.ts:788-789`.

**Is only the 3Y tenor shocked? — No. The whole curve moves; 3Y is only where the number is
*quoted*.** `generateShockCurves` `[V2] src/sim/scenario.ts:463-512` builds **eleven nodes**
and the engine interpolates each position at its own remaining tenor
(`interpolate_curve_shift` `[V2] daily_valuation.py:38-54`, linear with flat ends). The
coefficients, with `base = baseShockBp`, `short = shortEndBp − base`, `cd = short + cdSpreadBp`:

| t (years) | swapCurve `val` | bondCurves.국채 `val` |
|---|---|---|
| 1/365 | `base + short` | `base + short` |
| 0.25 | `base + cd` | `base + short` (3M follows 기준금리, not CD) |
| 0.5 | `base + cd + (s1y − cd)·(0.25/0.75)` | `base + short + (s1y − short)·(0.25/0.75)` |
| 1 | `base + s1y` | same |
| 2 | `base + s1y·(1/2)` | same |
| **3** | **`base`** (s(3Y) ≡ 0) | **`base`** |
| 5 | `base + s10y·(2/7)` | same |
| 7 | `base + s10y·(4/7)` | same |
| 10 | `base + s10y` | same |
| 20 | `base + s10y + (s30y − s10y)·0.5` | same |
| 30 | `base + s30y` (`s30y = s10y` — no 30Y knob) | same |

So it is **neither beta nor PCA**: it is a hand-specified piecewise-linear shape pivoting on
3Y, parameterised by two slope knobs and a short-end step. With `spread1y = spread10y = 0`
**and no rate events** it is a parallel shock **from 1Y out**, while 1D and 3M stay at **0** —
"기본 시나리오는 '기준금리는 그대로인데 3Y 가 30bp 오른다' 이지 커브 전체의 평행이동이
아니다" `[V2] scenario.ts:440-447`. Coefficients for the latest date (2026-08-19, +30bp,
spreads 0, no events) are in the measured payload below: `[{t:0.00274,val:0},{t:0.25,val:0},
{t:0.5,val:10},{t:1,val:30},{t:2,val:30},{t:3,val:30},{t:5,val:30},{t:7,val:30},{t:10,val:30},
{t:20,val:30},{t:30,val:30}]`. (The coefficients are **pure constants**, not fitted to the
date — nothing in `generateShockCurves` reads market data.)

One documented catch: on the **terminal** curve `cdSpreadBp` only reaches the 3M node, but
the engine's daily path reads `τ ≤ 0.25` from the `fundingEvents` cumulative step, which
carries 기준금리 변동 **+** CD 추가 — so the screen shows the overnight moving too
(measured: CD +10 on a −25 day put both 1D and 3M at −15.00) `[V2] scenario.ts:472-482`.

**Base path: the curve is held fixed, not rolled to forwards.** The shock is applied *on top
of* the base-date curve, and the theta trajectory is explicitly "커브는 base_date 시점에
고정(zc_base), 시간만 경과" `[V2] chart.py:221-222`; `carry_split` bootstraps `zc_base`
once and refixes off **that** frozen curve `[V2] carry_split.py:65-69`; bond roll uses the
base-date-frozen 민평 curve `[V2] bond_roll.py:11-15`. There is **no** forward-rolled base
path option anywhere (see Q7).

**"이 판이 아직 안 받는 것 4" — full list and source.** This is an **Argus** string, not a v2
one. Source: `[A] apps/web/lib/simbody.ts:132-137 SIM_NOT_YET`, rendered by
`[A] risk/sim/Sim.tsx:211-220`:

1. `앵커 테너 (3Y 고정 — 다른 앵커는 환산이 무너지는 하한이 있다)`
2. `커브 스프레드 (1Y·10Y — 지금은 평행 쇼크)`
3. `기준금리 이벤트 (날짜별 계단)`
4. `경유지 격자 (30일 간격 — 지금은 직선)`

All four exist in v2: ① `[V2] scenario.ts:274-275 ANCHOR_TENORS` + `:413 ANCHOR_FLOOR_BP`,
② `[V2] scenario.ts:322-323`, ③ `[V2] scenario.ts:253-267 RateEvent`,
④ `[V2] scenario.ts:311-315 waypointGrid` + `:660 buildWaypoints`. A fifth thing Argus also
does not have, and does **not** list: the **four cases** (Base/Bull/Bear/Crisis)
`[V2] scenario.ts:282-287`.

#### Outputs

`SimulateResponse` — `[V2] irs_pricer/api/routers/simulate.py:354-379`. Every field, with units:

| Field | Unit | Notes / sign |
|---|---|---|
| `status` | — | `"ok"` |
| `chartData[]` | 원, rounded int | open row (`extra="allow"`) `[V2] simulate.py:90-97`. Keys: `day`, `mtmPnL` (bond), `cumulativeCarry` (bond), `swapPnL`, `totalPnL`, `swapThetaPnL`, `swapValuationPnL`, `swapCashCarryPnL`, `swapRolldownPnL`, `bondRolldownPnL`, `futPnL`, and `bokBreakdown` on MPC days only `[V2] chart.py:530-565` |
| `summary` | 원, int | `finalMTM` (**bond** mark), `finalCarry` (**bond** carry), `finalSwap`, `finalFut`, `finalTotal`, `breakEvenDay` (**−1 = never**, not 0 `[V2] src/sim/scenario.ts:815`) |
| `pvbpSensitivity[]` | **원/bp** | sector × tenor KRD grid + `합계`. Columns are `qe.KRD_NAMES` (15: 1D…10Y) **plus any tenor a position actually holds** `[V2] aggregates.py:37-47` — added after a 국고채 30Y 100억 line showed its 15,965,062원/bp as **0** |
| `bookDailyPnLs[]` | 원/day, int | per `book` + `Total`: `dailyCarry`, `fundingCost`, `bondValuation`, `futuresValuation`, `swapValuation`, `swapThetaPnL`, `totalDailyPnL` `[V2] aggregates.py:119-128`. Linear estimate (`pvbp × −Δbp`) for every asset class |
| `irsSettlementEvents[]` | 원 | refixing settlement days, `settledCf` rounded `[V2] chart.py:309-321` |
| `irsDailyReconciliation[]` | 원 / bp | `pvbp` = **yesterday's (start-of-day) KRD** so `pvbp × dailyDbp = pnl` closes in-row; `cumulativeBp`, `dailyDbp`, per-tenor `pnl`, `totalEstPnl`, `totalActual`, `settleCf`, `npvChange`, `residual`, `thetaPnl`, `valuationPnl`, `carryPnl`, `rolldownPnl` (`carry + rolldown == theta`), final `carryover:true` row with all money `null` `[V2] simulate.py:138-165` |
| `bondDailyReconciliation` | 원 / bp | own table: 평가 backward, 캐리·롤다운·조달 forward, so `평가+캐리+롤다운+조달 = actual` per row; `funding` **already negative**; `rollBasis {applied, missing}` `[V2] simulate.py:168-213` |
| `futuresDailyReconciliation` | 원 / bp | same row contract, but 캐리·롤다운·조달 are `null` **on every row** — non-existent components, blank policy. Residual = convexity `[V2] simulate.py:216-222` |
| `fundingCurve[]` | decimal / bp | `fundingRate` (0.0285 = 2.85%), `positionRate`, `carryBp`; the last two are `null`, not 0, when no live bond `[V2] simulate.py:225-232` |
| `distribution` | 원 / bp | `sigmaBpDaily`, `sigmaTerminalBp`, `percentiles`, `method:"quantile-scenario"`, `bands[]`, `ratePaths[]` (never cross) `[V2] simulate.py:235-259`; `null` when opted out |
| `exclusions[]` | — | `{assetClass, reason, asOf}`; excluded ⇒ render blank, **not 0** `[V2] simulate.py:262-268` |
| `totalReturnDecomposition` | 원, **unrounded float** | `bondMtm, bondCarry, bondRolldown, fundingCost (negative), futMtm, swapMtm, swapCarry, swapRolldown, total` `[V2] simulate.py:271-299` |
| `decompositionDaily[]` | 원, float | the same accumulators as a daily **cumulative** path; swap components `null` when swaps were excluded `[V2] simulate.py:302-319` |
| `fundingBasis` | — | `{seriesStart, joinDate, seriesLatestRate, policyRate, spreadBp, stale, applied}` `[V2] simulate.py:322-333` |
| `swapContributions[]` | 원, float | **per-position** terminal contribution: `{positionId, positionName, book, notional, direction, fixedRate, maturityDate, mtm, carry, total}` `[V2] simulate.py:336-351` |

**Sign conventions.** For swaps, `pvbp`/`krdMap` follow the **DV01 convention: receive-fixed
is positive**, and `MTM = pvbp × (−Δbp)` `[V2] daily_valuation.py:184-185`. Bonds: `pvbp`
positive when long, same formula `[V2] app/instruments.py:287-288`. Futures: `pvbp` positive
when long (price long) `[V2] futures_pricing.py:59-65`. At the **instrument** layer, `+1` =
long the quoted value, and the flip to the swap leg's sign happens in exactly one place —
`[V2] app/instruments.py:510 swap_dir = direction * leg.sign * -1` (so an outright `+1`, a
"10Y long", is **pay fixed**, `[V2] app/instruments.py:28-32`).

#### Run example — V2 Simulation

Book: **3Y IRS receive 100억** (instrument `direction = -1`), base date **2026-08-19**,
**180 days, +30bp, gradual (ramp)**.

Step 1 — expand (0.059 s):

```json
POST /api/instruments/expand
{"seriesId":"3Y","direction":-1,"notional":1.0e10,"baseDate":"2026-08-19"}
→ {"seriesId":"3Y","kind":"outright","legs":[{
     "id":"3Y#0","name":"3Y · 3Y","book":"직접입력","bondType":"swap","sector":"IRS",
     "maturityDate":"2029-08-19","couponRate":3.8875,"frequency":4,"notional":1.0e10,
     "entryYield":0.0,"entryYieldPurchase":0.0,"evaluationAmount":0.0,"duration":0.0,
     "pvbp":0.0,"tenor":"3Y","remainingDays":0.0,"durationWeight":0.0,"krdMap":{},
     "direction":1,"currentFloatRate":0.0,"startDate":"2026-08-19"}]}
```

Note the flip: instrument `-1` → leg `direction: 1` (**receive fixed**), and the derived
fields come back as `0` on purpose — the backend fills them `[V2] app/instruments.py:474-479`.

Step 2 — simulate (**1.781 s**, 169,394 bytes):

```json
POST /api/simulate
{"positions":[<the leg above>],
 "shockCurves":{"bondCurves":{"국채":[{"t":0.0027397260273972603,"val":0.0},{"t":0.25,"val":0.0},
   {"t":0.5,"val":10.0},{"t":1,"val":30.0},{"t":2,"val":30.0},{"t":3,"val":30.0},{"t":5,"val":30.0},
   {"t":7,"val":30.0},{"t":10,"val":30.0},{"t":20,"val":30.0},{"t":30,"val":30.0}]},
  "swapCurve":[<same eleven>]},
 "dailyShockCurves":{"bondCurves":{},"swapCurve":[]},"fundingEvents":[],
 "simDays":180,"shockType":"ramp","shockMode":"matrix","baseShockBp":30.0,
 "baseDate":"2026-08-19","irsCurves":[],
 "customPath":[{"day":0,"bp":0},{"day":180,"bp":30.0}],
 "sigma_bp":2.0,"fundingStepping":false,"includeDistribution":false}
```

Response (trimmed):

```json
{"status":"ok",
 "summary":{"finalMTM":0,"finalCarry":0,"finalSwap":-9711370,"finalFut":0,
            "finalTotal":-9711370,"breakEvenDay":-1},
 "totalReturnDecomposition":{"bondMtm":0.0,"bondCarry":0.0,"bondRolldown":0.0,
   "fundingCost":-0.0,"futMtm":0.0,
   "swapMtm":-71442527.41031432,"swapCarry":47170008.21162658,
   "swapRolldown":14561149.560475826,"total":-9711369.638211913},
 "chartData":[{"day":0,…all 0…}, … 121 rows …,
   {"day":180,"mtmPnL":0,"cumulativeCarry":0,"swapPnL":-9711370,"totalPnL":-9711370,
    "swapThetaPnL":61731158,"swapValuationPnL":-71442527,"swapCashCarryPnL":47170008,
    "swapRolldownPnL":14561150,"bondRolldownPnL":0,"futPnL":0}],
 "decompositionDaily":[121 rows; last == totalReturnDecomposition],
 "fundingCurve":[{"day":0,"date":"2026-08-19","fundingRate":0.0285,
                  "positionRate":null,"carryBp":null}, … 121 …],
 "pvbpSensitivity":[… 11 rows; only IRS and 합계 non-zero …
   {"sector":"IRS","tenors":{"1D":-685.04,"3M":-246615.53,"6M":24.35,"9M":-22.05,
     "1Y":-10.89,"1.5Y":424.58,"2Y":-28325.12,"3Y":2857125.87,"4Y":0.0,…,"10Y":0.0,
     "합계":2581916.18},"total":2581916.18}],
 "irsSettlementEvents":[{"day":91,"date":"2026-11-18","positionName":"3Y · 3Y",
   "positionId":"3Y#0","notional":1.0e10,"direction":1,"fixedRate":3.8875,
   "settledCf":24134247}],
 "irsDailyReconciliation":[122 rows],
 "bondDailyReconciliation":null,"futuresDailyReconciliation":null,
 "bookDailyPnLs":[{"bookName":"직접입력","dailyCarry":0,"fundingCost":0,"bondValuation":0,
   "futuresValuation":0,"swapValuation":0,"swapThetaPnL":360097,"totalDailyPnL":360097},
   {"bookName":"Total", … same …}],
 "swapContributions":[{"positionId":"3Y#0","positionName":"3Y · 3Y","book":"직접입력",
   "notional":1.0e10,"direction":1,"fixedRate":3.8875,"maturityDate":"2029-08-19",
   "mtm":-9711369.638211913,"carry":0.0,"total":-9711369.638211913}],
 "distribution":null,"exclusions":[],
 "fundingBasis":{"seriesStart":"2016-01-01","joinDate":"2026-07-16",
   "seriesLatestRate":0.0275,"policyRate":0.0275,"spreadBp":10,"stale":false,"applied":true}}
```

Identity check: `−71,442,527.41 + 47,170,008.21 + 14,561,149.56 = −9,711,369.64` ✅ `total`.

Three things worth flagging from this run:
- `summary.finalMTM` and `finalCarry` are **0** because they are the *bond* buckets. On a
  pure swap book the headline must be `finalTotal` — Argus already learned this
  (`[A] risk/sim/Sim.tsx:336-338`, measured: a 6M/180d run showed head 0 against a
  −3,967,078 component).
- `swapContributions[0].carry = 0.0` while the decomposition says `swapCarry` is +47.2M.
  The row's `carry` is `_last(carry_arr)` — the **last day's** carry from the FM engine, not
  the cumulative `cumulative_irs_carry` `[V2] chart.py:278-290`. The row's `total` therefore
  equals its `mtm` and matches the book total by accident on a one-line book. Do not read
  that column as the carry bucket.
- `irsDailyReconciliation` has **122** rows for 121 chart days: the extra is the carry-over
  anchor dated 2027-02-16 with every money field `null`.

---

### A-Backtest — as deviations from V2-Backtest

**Same.** The engine, every formula, every number: Argus issues one `GET /api/v2/backtest`
and the response is byte-identical (md5 verified above). `MAX_POSITIONS = 12`
`[A] lib/booktest.ts:13`. `encodePositions` `[A] lib/booktest.ts:56` produces the same string,
including **omitting an empty exit entirely** rather than sending a blank field
(`[A] lib/booktest.ts:54` — "빈 칸을 보내면 엔진이 날짜로 읽는다"). Bonds buy-only, positive
size `[A] lib/booktest.ts:77`. Direction wording identical `[A] lib/simbody.ts:161-176`,
including the futuresswap sign flip of 2026-09-22. The 12-line cap is enforced on the
"+ 줄 더하기" button `[A] risk/backtest/Book.tsx:236`. The footer states the rules verbatim:
"청산일을 비우면 끝까지 들고 간다 · 포워드는 엔진이 안 받아 고르개에 없다 · 채권은 매수만 ·
저장 없음" `[A] Book.tsx:263-266`.

**Changed.**

| # | v2 baseline | Argus | Verdict |
|---|---|---|---|
| 1 | Base date = the **IRS dataset's** `summary.asof` `[V2] src/app/page.tsx:863` | Base date = **`/api/market-data/range`.max_date**, i.e. the **irs_pricer simulation snapshot store** `[A] lib/v2catalog.ts:53-65`, used for both tabs `[A] risk/backtest/page.tsx:24` | **Drift with a real failure mode.** Two different stores. They agree today (both 2026-08-19) but nothing makes them agree. The backtest engine clamps `entry`/`exit` against `dataset.dates`, not against this date |
| 2 | Bookable set = a static list of table groups `[V2] src/backtest/book.ts:28-30` + `MAIN_TO_BOOK_ID` to translate futures ids | Bookable set = `BOOKABLE_KINDS` filtered against the **live catalog's own `kind`** `[A] lib/booktest.ts:24-32`, `[A] Book.tsx:85-88`; no translation dictionary needed | **Keep** — one fewer vocabulary, and the catalog is the authority |
| 3 | `yearBefore` goes through `Date`/`toISOString` `[V2] src/backtest/book.ts:118` | string arithmetic, leap-day aware `[A] lib/booktest.ts:92-104` | **Keep** — fixes a measured one-day loss |
| 4 | Funding basis selectable (Setting tab, localStorage), shown in the footer, passed as `basis`/`spreadBp` | **Not sent at all.** The engine therefore uses its defaults `base + 10bp` `[V2] main.py:602-603` | **Missing.** Harmless while every book is swaps-only; the moment a `CB:`/`ASW:` line is bookable (SQL up) the funding knob is silently unavailable |
| 5 | Daily reconciliation rendered as three tables with per-leg rows `[V2] BacktestWindow.tsx:749-830` | `recon` arrives in the response and **is never read** — the `Result` type stops at `points`/`positions` `[A] Book.tsx:54-63` | **Missing** (the most valuable missing piece — see Q2) |
| 6 | Per-position `valuation`/`rolldown`/`carry`/`startup`/`cash`/`pullToPar`/`funding` + `legParts` rendered | `Position` type declares `valuation`/`rolldown` but the 줄별 table prints only `label`, `entryValue → exitValue`, `pnl` `[A] Book.tsx:338-373` | **Missing** |
| 7 | Entry-level preview before running, instrument-kind-aware unit (`%`/`bp`) `[V2] BacktestWindow.tsx:859-863, 1009` | none | Missing (cosmetic) |
| 8 | Book lives in the URL (`?bt=`) + module memory, decodable round-trip `[V2] src/backtest/book.ts:221-282` | `useState` only; "저장 없음" in the header `[A] risk/backtest/page.tsx:44` | Deliberate, see Q10 |
| 9 | Results `maxProfit`/`maxLoss` plus the chart's own overlays and `LinkedCharts` | headline table: 손익 / 최대 이익 / 최대 손실 / 날 / 구간(온전·불완전) `[A] Book.tsx:284-315` + one `TimeSeries` of `points.pnl` `[A] Book.tsx:318-336` | Same data, smaller surface |

**Nothing Argus adds** to Backtest beyond items 2 and 3.

#### Run example — A-Backtest

```
GET http://127.0.0.1:3177/api/v2/backtest?positions=3Y%2C-1%2C10000000000%2C2025-11-11
→ 200 · 128,342 bytes · 3.981 s wall (BFF hop + live :8200)
```

Payload md5 `841ea3ef92cc1ffd1966a5b7e1e0101e` — identical to the V2 run above, so every
number in that block is also the Argus answer. What the Argus screen shows from it:
손익 `-213,583,708` · 최대 이익 `0` · 최대 손실 `-289,765,395` · 날 `191` · 구간 `온전` ·
줄별 `3Y | 2.770 → 3.888 | -213,583,708`. 평가/롤다운/캐리/개시 and the whole recon block
are in the response and on the floor.

---

### A-Simulation — as deviations from V2-Simulation

**Same.** The engine, and the request arithmetic: `[A] lib/simbody.ts:57-91
generateShockCurves` is `[V2] src/sim/scenario.ts:463-512` transcribed, same eleven nodes,
same `국채` key, same 3M-follows-기준금리 bond adjustment. `shockMode: 'matrix'` always
`[A] lib/simbody.ts:116`, `irsCurves: []` `[A] lib/simbody.ts:120`, `sigma_bp: 2.0`,
`fundingStepping: false`, `includeDistribution: false` `[A] lib/simbody.ts:123-127`. Legs come
from `POST /api/v2/instruments/expand`, one request per row, never built in the browser
`[A] risk/sim/Sim.tsx:90-118`. Direction wording and bond buy-only are shared with Backtest
through `[A] lib/simbody.ts:161`.

**Changed / missing.**

| # | v2 baseline | Argus | Verdict |
|---|---|---|---|
| 1 | `anchorTenor` ∈ {1Y,3Y,5Y,10Y} with an `ANCHOR_FLOOR_BP` guard | **fixed 3Y**; `toWireBp` is the identity so no conversion can break `[A] lib/simbody.ts:16-18` | Declared in `SIM_NOT_YET`. Deliberate narrowing |
| 2 | `spread1y` / `spread10y` curve-slope knobs | **fixed 0** ⇒ parallel from 1Y out `[A] lib/simbody.ts:111` | Declared |
| 3 | `RateEvent[]` (기준금리 step + CD add-on), window-validated | **none**; `fundingEvents: []` `[A] lib/simbody.ts:113`. Consequence: the 1D and 3M nodes stay at exactly 0 in every Argus run | Declared |
| 4 | 30-day waypoint grid, edit-tracked, clamped, pruned | **two-point straight line** `{day:0,bp:0},{day:simDays,bp:shockBp}` `[A] lib/simbody.ts:122` | Declared. And this is the *safe* choice: the v2 note shows the 0.1bp-rounded grid moved answers by up to 2.9% |
| 5 | **Four cases per run** (Base/Bull/Bear/Crisis), fired as four parallel `POST /api/simulate` calls, all-or-nothing `[V2] SimulationPage.tsx:387-394` | **one case per run** `[A] risk/sim/Sim.tsx:121-131` | **Missing, and not declared in `SIM_NOT_YET`** |
| 6 | Per-leg fixed-rate overrides (`rateOverrides`) with an entry-MtM warning `[V2] scenario.ts:140-171` | none | Missing, not declared |
| 7 | `MAX_ROWS = 8` enforced | **no row cap at all** — "+ 줄 더하기" `[A] Sim.tsx:298-314` has no `disabled` | **Drift (a real defect in miniature).** Nothing stops a 20-row book; the engine has no row cap on `/api/simulate` either, so it just gets slow |
| 8 | `preRunErrors` names the row/case before the request goes out `[V2] scenario.ts:547-576` | silent `continue` on `!r.seriesId || !(r.eok > 0)` `[A] Sim.tsx:100`, then a generic "다리가 하나도 없어요" `[A] Sim.tsx:119` | **Missing** — exactly the "조용히 빠지는 것들" class v2 wrote a validator for |
| 9 | Curve preview (`CurvePreview.tsx`), results window with component hero curves, recon tables, contribution table (`ResultsWindow.tsx`, 844 lines) | headline `finalTotal` + 평가/스왑/캐리 line + a generic key→value dump of `totalReturnDecomposition` `[A] Sim.tsx:339-374` | Missing. The dump prints raw engine keys (`swapMtm`, `bondRolldown`, …) as labels |
| 10 | `days` has no explicit max | `min 1 max 3650` on the input `[A] Sim.tsx:160-167` | Keep (trivial) |
| 11 | Expand results memoised per `(baseDate, seriesId, direction, eok)` `[V2] SimulationPage.tsx:110-123` | re-expanded on **every** run, sequentially `[A] Sim.tsx:99-118` | Drift; harmless at this size (0.06 s/leg measured) |
| 12 | Base date = IRS dataset `asof` | Base date = `market-data/range.max_date` | Same item as A-Backtest #1 — but here it is the **right** store, because `/api/simulate` reads its snapshot by `baseDate` |

**What Argus adds:** the honest "이 판이 아직 안 받는 것 4" disclosure
`[A] Sim.tsx:211-220` — v2 has no equivalent — and the `finalTotal`-not-`finalMTM` headline
choice `[A] Sim.tsx:336-338`.

#### Run example — A-Simulation

Same book, base date 2026-08-19, 180 days, +30bp, ramp. The Argus body was reproduced
field-for-field from `[A] lib/simbody.ts:100-128` (see the V2 block for the exact JSON — it
is the same bytes) and sent both directly and through the Argus BFF:

```
POST http://127.0.0.1:8277/api/simulate            → 200 · 169,394 B · 1.781 s
POST http://127.0.0.1:3177/api/v2/simulate (→:8200)→ 200 · 169,510 B · 3.678 s
   summary        {"finalMTM":0,"finalCarry":0,"finalSwap":-9711370,"finalFut":0,
                   "finalTotal":-9711370,"breakEvenDay":-1}            # identical
   decomposition  swapMtm -71,442,527.41 · swapCarry +47,170,008.21
                  · swapRolldown +14,561,149.56 · total -9,711,369.64   # identical
POST /api/v2/instruments/expand → 200 · 0.036 s · identical legs
```

(The 116-byte difference is the leading whitespace keepalive byte of the streaming response
plus header framing, not content — `[V2] simulate.py:429-453`.)

What the Argus screen shows: head `-9,711,370` 손익 합계 (원), then
`평가 0 · 스왑 -9,711,370 · 캐리 0`, then a nine-row 성분 table of the raw decomposition
keys, then `기간 180일 · 목표 +30bp · 서서히`.

---

## Q1–Q13

### Q1. Can the engine return P&L split into carry, roll-down and rate move **per line**?

**Per asset class: yes, in both. Per line: no, in neither — with two partial exceptions.**

- **v2 Backtest — per line, YES.** Each `positions[]` record carries the exact four-way split
  `valuation` / `rolldown` / `carry` / `startup` (+ `pullToPar`, `funding` for bonds), summing
  to that line's `pnl` by construction `[V2] backend/app/backtest.py:581-595`, and
  `[V2] cashbond.py:367-386` for bonds. This is already per-line. **Argus Backtest receives
  it and does not render it** (`[A] Book.tsx:54-63` types `valuation`/`rolldown` but
  `[A] Book.tsx:338-373` prints only `pnl`).
- **v2 Simulation — per book only.** The split lives in
  `totalReturnDecomposition` / `decompositionDaily` (`[V2] chart.py:661-677`,
  `[V2] chart.py:549-562`), which are **portfolio accumulators over asset-class buckets**:
  bond MtM/carry/roll, funding, futures MtM, swap MtM/carry/roll. The only per-position
  output is `swapContributions[]` and it carries just `mtm` / `carry` / `total`
  `[V2] chart.py:279-290` — no roll-down, and (see the run example) its `carry` is the last
  day's increment, not the cumulative bucket.

**Minimal place to add a per-line split to Simulation.** The data already exists per swap
inside the loop; it is summed and thrown away:

1. `[V2] chart.py:265-266` already has `mtm_arr`, `carry_arr` **per swap** before
   `irs_fm_mtm += mtm_arr`. Keep the per-swap arrays instead of only `_last()`.
2. `[V2] chart.py:295-300` reconstructs the per-swap **theta** trajectory `_mtm_b` and
   discards it into `irs_fm_mtm_theta`. Keep it.
3. `[V2] carry_split.py:123-134 base_cash_carry_paths` already loops swap-by-swap and sums;
   return the per-swap paths (one extra list, no extra bootstrap).
4. Then the four lines of `[V2] chart.py:518-524` run per position instead of per book, and
   `swapContributions` grows `valuation` / `carry` / `rolldown` columns. **No new
   valuation call.** Bonds are the same shape: `[V2] bond_roll.py:87-115 step_roll` already
   iterates positions and sums — return a dict keyed by position instead.

That is ~30 lines in two files, and it would make Backtest and Simulation say the same
per-line sentence, which `[V2] carry_split.py:25-26` says is the intent.

### Q2. Can the rate move be split further into parallel and slope (or by tenor key-rate)? What per-tenor DV01 does the engine already compute?

**No parallel/slope split exists anywhere. A full key-rate split already exists in both
engines and is one subtraction away from a parallel/slope split.**

Per-tenor DV01 already computed:

| Where | Grid | Citation |
|---|---|---|
| v2 Backtest recon | 15 tenors = `list(TENOR_T)` = 1D, 3M, 6M, 9M, 1Y, 1.5Y, 2Y, 3Y, 4Y, 5Y, 6Y, 7Y, 8Y, 9Y, 10Y | `[V2] backtest.py:804`, bump `[V2] backtest.py:742-767 bumped_par_curve`, accumulate `[V2] backtest.py:944-952` |
| v2 Simulation `pvbpSensitivity` / `krdMap` | `qe.KRD_NAMES` — the **same 15 labels** `[V2] irs_pricer/engine/quant_engine.py:42` — plus any extra tenor a position holds `[V2] aggregates.py:37-47` | `[V2] enrichment.py:98-110`, `[V2] aggregates.py:20-70` |
| v2 Simulation recon | same grid, with the per-tenor `pnl` already computed as `pvbp × dailyDbp` | `[V2] simulate.py:146-149` |
| Bond KRD | 민평 grid (`cm.TENOR_YEARS`, includes 2.5Y/20Y/30Y) — **a different grid**, which is why `aggregates.py` had to widen the columns | `[V2] app/instruments.py:218-244 _bond_krd` |

So the per-tenor attribution is already in both payloads:
Backtest `recon.swap.rows[].est[tenor] = −prev_krd[tenor] × Δbp[tenor]`
`[V2] backtest.py:963`; Simulation `irsDailyReconciliation[].pnl[tenor]`.

The minimal parallel/slope split is therefore arithmetic on data already shipped, in the
browser or in one helper: `parallel = (Σ_t krd_t) × mean_or_level(Δbp)` and
`slope = Σ_t est_t − parallel`. There is no such code today in either repo
(searched: no `parallel`/`slope`/`level` decomposition in `app/backtest.py`,
`services/simulation/*`, `src/backtest/*`, `src/sim/*`).

### Q3. Does the engine return per-leg results for multi-leg lines, or only line totals?

**Line totals, with the instrument legs *described* but not *valued* separately — except for
two-asset-kind trades.**

- v2 Backtest: `record["legs"]` gives per-leg `tenor`/`side`/`notional`/`entryRate`/`dv01`
  `[V2] backtest.py:563-573`, but `record["legParts"]` is deliberately **one row** for a
  spread or fly: "커브·플라이도 하나로 센다: 3s10s 는 상품 다리가 둘이어도 «IRS 포지션
  하나»" `[V2] backtest.py:597-604` [OWNER 2026-09-23].
- Exceptions, where the trade genuinely has two asset kinds: **assetswap** (bond + IRS) and
  **futuresswap** (futures + IRS) split into legs **inside their own table**, seven rows a
  day `[V2] mixedbook.py:40-47`, `[V2] mixedbook.py:641-681`. Those are the only per-leg money
  rows in the product.
- v2 Simulation: `expand` turns one line into N `EngineLeg`s and the engine then treats them
  as **independent positions** — so there is per-leg *input* but the outputs
  (`totalReturnDecomposition`, `chartData`) are book-level. `swapContributions` is per **leg**
  (`positionId` is `3Y-10Y#0`, `#1`), which is in fact finer than per line, but it loses the
  line grouping and carries no roll-down.
- Argus: renders neither.

### Q4. Any benchmark series (e.g. futures with the same DV01)? Any drawdown or drawdown-period calculation?

**No to both, in all four surfaces.**

- **Benchmark:** nothing. A full-text search for `benchmark` / `same dv01` / `헤지` / `hedge`
  across `[V2] src/backtest/`, `[V2] src/sim/`, `[V2] backend/app/backtest.py`,
  `[V2] backend/app/mixedbook.py`, `[V2] backend/irs_pricer/services/simulation/` returns
  **zero hits**. Argus: zero hits in `risk/backtest`, `risk/sim`, `lib/booktest.ts`,
  `lib/simbody.ts`. (Argus *does* have DV01-matched hedge rows — `lib/risk.ts::hedgeRows`,
  rendered on `curve/rates` `[A] app/(shell)/curve/rates/page.tsx:64-65` — but that is a
  different lane reading `risk.json`, not the scenario engines.)
- **Drawdown:** the Backtest's `maxProfit` / `maxLoss` are `max()` / `min()` of the
  **cumulative P&L level** `[V2] backtest.py:1096-1097`, `[V2] mixedbook.py:387-388`,
  `[V2] cashbond.py:491-492`, `[V2] futures.py:814-815` — not peak-to-trough. Simulation has
  neither. Real MDD code exists elsewhere in v2 and was **not** reused here:
  `[V2] app/mrbacktest.py:566`, `[V2] app/momentum.py:387-400`,
  `[V2] app/ctabacktest.py:211-221`, `[V2] app/flowlab.py:100-111` (the last one also
  computes Calmar). A peak-to-trough pass over `points[].pnl` is ~5 lines.

### Q5. Can Simulation run several scenarios in one call, or only one at a time? Runtime per scenario?

**One scenario per call** — `SimulateRequest` carries exactly one `shockCurves` /
`baseShockBp` / `customPath` `[V2] simulate.py:42-87`.

- **v2** fires **four calls in parallel per run**, one per case, and fails the whole run if
  any case fails: `await Promise.all(SIM_CASES.map(...))` `[V2] SimulationPage.tsx:387-394`
  ("셋만 있는 결과 화면은 '비교' 라는 이 화면의 목적을 반쪽으로 만든다"
  `[V2] scenario.ts:277-281`).
- **Argus** fires **one** `[A] risk/sim/Sim.tsx:124-128`.
- The engine *internally* runs 5 scenarios when `includeDistribution` is on — the base plus
  four percentile offsets `[V2] distribution.py:111-139` — but those are fixed parallel
  offsets, not user scenarios.

**Measured runtime (2026-08-19, 1 swap leg, 180 days, `includeDistribution: false`):**
`POST /api/simulate` **1.781 s** direct, **3.678 s** through the Argus BFF to the live
`:8200`; `POST /api/instruments/expand` **0.036–0.059 s**. v2's own notes put the fan at
**82.8 s of a 109.9 s** run when it is on `[V2] simulate.py:84-86`, and the first v2
measurement of a single 3Y leg at **1.7 s** `[V2] scenario.ts:729-731` — matching what I
measured. So a v2 four-case run is ~2 s wall (parallel), a 12-leg book proportionally more.

### Q6. Any "historical period replay" (applying a past date range's actual curve changes to the current book)? Does v2 have the "금리 경로 시나리오 시뮬레이션" Argus is missing?

**There is no historical replay in either repo, in either feature.** Simulation always starts
at `baseDate` and imposes a *designed* path; Backtest always starts at a past entry date and
uses the *actual* history, but it cannot take a past window's Δcurve and lay it on a book
struck today. Searched for `replay`, `과거 경로`, `historical path` across both repos'
scenario code; the only hits are unrelated (`app/events.py` event replay, `app/cache.py`
regret replay) or the Lab module below.

**v2 does have a "금리 경로 시나리오", and it is a different animal.** Lab › 시나리오:

- Front: `[V2] src/lab/scenario/combine.ts` + `assemble.ts` + `presets.ts` + `ModelChart.tsx`
  + `ModelExplainer.tsx` (1,361 lines) with a **baked linear basis** `basis.json`.
- Back: `[V2] backend/app/labscenario.py:130 build_anchors()`.
- What it is: a **macro model**. The user draws a policy-rate path as **8 quarterly levels**
  (levels, not steps — `[-25, 0, …]` is a cut then a reversal, not two cuts
  `[V2] combine.ts:37-41`); the baked BIGFOOT basis
  (`project_bigfoot/bigfoot/scenario_basis/replay_ref.py`, ported as the third
  implementation and pinned to the Python reference at 1e-9 by
  `[V2] guards/scenario-parity.test.ts`, 52 tests) turns that into **bp deviation paths** for
  IRS 1Y/2Y/3Y/5Y/10Y and KTB 3Y/10Y over 13 frames at 30-day steps
  `[V2] combine.ts:49-57`.
- What it answers: `Δ vs 시장` — the model's 12-month move **minus the carry the curve
  already prices** `[V2] assemble.ts:16-26`. "전망이 맞아도 시장이 이미 그만큼 프라이싱했으면
  포지션이 없다."
- What it is **not**: there is no book, no notional, no P&L, no DV01. It never touches
  `/api/simulate`. 10Y has no fifth column at all because the IRS curve ends at 10Y and the
  module refuses to extrapolate `[V2] labscenario.py:29-41`.

So the honest statement for the redesign: **v2's "금리 경로 시나리오" is not a missing piece
of Argus's Simulation tab.** It is a separate Lab product. The thing Argus's Simulation is
actually missing from v2's Simulation is the four-case comparison, the anchor/spread/event/
waypoint path designer, and the results surface — all enumerated in A-Simulation above.

### Q7. Is there a "forward-realized" vs "curve-unchanged" base path option anywhere?

**No option. Both engines are hard-wired to curve-unchanged (Tuckman
unchanged-term-structure), and say so.**

- Backtest roll-down: value today's shorter swap on the **previous valued date's** curve
  `[V2] backtest.py:318-324`, "an older curve at a later date is exactly the
  unchanged-term-structure (constant-maturity) assumption".
- Simulation swap theta: "커브는 base_date 시점에 고정(zc_base), 시간만 경과"
  `[V2] chart.py:221-222`; the carry leg refixes off that frozen curve
  `[V2] carry_split.py:65-69`.
- Simulation bond roll: frozen base-date 민평 curve `[V2] bond_roll.py:11-15`. This module
  exists **because** the bond leg used to be on `unchanged-yields` while the swap leg was on
  `unchanged-term-structure` `[V2] bond_roll.py:1-7` — i.e. the only "alternative base path"
  this product has ever had was a bug, and it was removed.
- Forward par rates **are** computed in v2, but for other purposes:
  `[V2] app/instruments.py:517-538 _forward_par` (pricing a forward-start swap) and
  `[V2] app/labscenario.py:115-127 _carry_bp` (the Lab "market carry" column). Neither is
  wired to a base-path toggle.

### Q8. Every place Backtest and Simulation duplicate logic

The duplication is deeper than the two features: **the entire quant engine exists in two
copies**, `app/engine_port.py` (Backtest) and `irs_pricer/engine/quant_engine.py`
(Simulation), and the repo documents this as intentional ("do not unify" —
`[V2] kr_calendar.py:5-12`).

| Logic | Backtest | Simulation | Note |
|---|---|---|---|
| Zero-curve bootstrap | `[V2] app/engine_port.py:137 bootstrap_zero_curve` | `[V2] irs_pricer/engine/quant_engine.py:180 bootstrap_zero_curve` | two copies of a ported body |
| Discount interpolation | `[V2] app/engine_port.py:231 df_linear_rate` | `[V2] quant_engine.py:274 df_linear_rate` | two copies |
| Swap object | `[V2] app/engine_port.py:292 class IRS_Trade` | `[V2] quant_engine.py:968 class IRS_Trade` | two copies |
| CD fixing selection | `[V2] app/valuation_port.py:108 select_fixing` | `[V2] irs_pricer/engine/fixings.py:100 select_fixing` | two copies |
| Next KR business day | `[V2] app/engine_port.py:99` | `[V2] quant_engine.py:131` **and** `[V2] services/simulation/kr_calendar.py:26` | **three** copies |
| KR holiday set | `[V2] app/engine_port.py:27` years **2016–2035**, raises if the lib is missing | `[V2] quant_engine.py:31` and `[V2] kr_calendar.py:21` years **2020–2034**, degrade to **empty set** | see Q11 — a real mismatch |
| **Curve source** | `app/dataset.py` (SQL `mkt_irs_close` / xlsx) → `[V2] app/curves.py:52 par_rates_at_index` → `[V2] backtest.py:235 _curve_at` | `irs_pricer` snapshot store → `[V2] swap_inputs.py:63 load_snapshot` → `[V2] quant_engine.py:1600 parse_irs_curves` | **two independent market-data stores** |
| Tenor→years table | `[V2] app/curves.py:19 TENOR_T` (15, `1D=1/365`, `3M=91/365`) | `[V2] quant_engine.py:41 KRD_TENORS` (15, same values) + `[V2] kr_calendar.py:62 _TENOR_MONTHS` (14 labels, month-based) + `[V2] daily_valuation.py:27 parse_tenor_to_years` (a parser) | four spellings of the same table |
| DV01 / PV01 | `[V2] app/dv01.py:42 pv01` (par annuity) + `[V2] backtest.py:742 bumped_par_curve` (key-rate bumps) | `[V2] quant_engine.py compute_irs_pvbp` / `compute_irs_krd_map` via `[V2] enrichment.py:84-110`; bonds via `[V2] services/bond_risk.bond_dv01` `[V2] enrichment.py:181-194`; futures via `[V2] futures_pricing.py:59 synth_pvbp` | four derivation points |
| DV01-neutral leg weights | `[V2] backtest.py:265 _build_legs` | **the same function** — `[V2] app/instruments.py:504` and `:441` call it | ✅ *not* duplicated, by design |
| Book parsing | `[V2] app/main.py:633-654` (query string → `MixedPosition`) | `[V2] app/main.py:3469-3480` (JSON `{seriesId,direction,notional,baseDate}`) | two wire grammars for one concept |
| Front-end book type | `[V2] src/lib/api.ts:681 PositionInput` + `src/backtest/book.ts:125 BookRow` | `[V2] src/sim/scenario.ts:124 SimRow` | disjoint types |
| Front-end kind-from-id | `[V2] src/backtest/book.ts:88 bookKindOf` | `[V2] src/sim/scenario.ts:111 kindOf` | two copies of the same prefix rules (both say so) |
| Product master | `[V2] app/instruments.py:70 catalog()` | same | ✅ shared — but the Backtest window reads the **main table's** rows and needs `[V2] src/backtest/book.ts:53 MAIN_TO_BOOK_ID` to translate futures ids, a second vocabulary |
| Day-count / calendar | `[V2] app/engine_port.py` | `[V2] kr_calendar.py` | see Q11 |
| Argus book parsing | `[A] lib/booktest.ts:56 encodePositions` | `[A] lib/simbody.ts:100 buildSimulateBody` | disjoint; `BookRow` has entry/exit, the sim row has none |
| Argus direction labels | shared ✅ — both import `[A] lib/simbody.ts:161 directionLabel` | same | the one thing Argus already unified |

For the redesign this is the load-bearing finding: **a single shared book input is a
front-end change only.** Both engines already accept the same instrument ids
(`[V2] app/instruments.py:128 kind_of` == `[V2] src/sim/scenario.ts:111 kindOf` ==
`[A] lib/booktest.ts` kinds) and the same DV01-neutral leg machinery. What differs is
entry/exit (Backtest needs them, Simulation ignores them) and `rateOverrides` (Simulation
only). A shared row type with optional fields covers both.

### Q9. Dependencies of the tabs to be deleted (페이퍼 북, 등록·진행, 다리·마크)

**Reads (all GET, all through the BFF):**

| Tab | Endpoints | Files | Writes |
|---|---|---|---|
| 페이퍼 북 `/risk/paper` | `GET /api/v2/paper` `[A] risk/paper/_load.tsx:20`, `GET /api/v2/settings/funding` `[A] risk/paper/page.tsx:39` | `page.tsx`, `_load.tsx`, `_cells.tsx`, `LiveMarks.tsx` | **none** |
| 등록 · 진행 `/risk/book` | `GET /api/v2/paper` (via `loadPaper`) `[A] risk/book/page.tsx:21` | `page.tsx` | **none** |
| 다리 · 마크 `/risk/legs` | `GET /api/v2/paper`, `GET /api/v2/paper/risk` `[A] risk/legs/page.tsx:26-29`, `GET /api/v2/paper/live` `[A] risk/paper/LiveMarks.tsx:31` | `page.tsx` | **none** |

**No DB tables, no files, no localStorage.** Argus uses `localStorage`/`sessionStorage`
**nowhere** in `apps/web` (searched). All three are `dynamic = 'force-dynamic'` server
components reading live v2 state. Argus never POSTs to `paper/*` — the BFF refuses it in
code, above the allow-list `[A] app/api/v2/[...path]/route.ts:65, 117-126`.

**What Backtest or Simulation import from them: nothing.** `risk/backtest/{page,Book}.tsx`
and `risk/sim/{page,Sim}.tsx` import only from `@/components/*`, `@/lib/booktest`,
`@/lib/simbody`, `@/lib/format`, `@/lib/data`. The dependency arrows run the other way
(`risk/book` and `risk/legs` import from `risk/paper/`).

**Is the DV01-neutral leg splitting inside 다리·마크 code? — No.** It is
`[V2] backend/app/backtest.py:265-299 _build_legs()`, served to Simulation through
`[V2] backend/app/instruments.py:504` (and `:441` for futuresswap). `/risk/legs` only renders
`pos.legs` rows that `/api/paper` already computed `[A] risk/legs/page.tsx:60-81`; it
contains no weighting arithmetic. The UI note "다리 가중은 기준일 커브에서 DV01 중립으로
저쪽이 푼다" `[A] risk/sim/Sim.tsx:316` is literally true — 저쪽 is v2.

**Safe-deletion list** (deleting these three tabs):

- `apps/web/app/(shell)/risk/paper/page.tsx`
- `apps/web/app/(shell)/risk/paper/_load.tsx`
- `apps/web/app/(shell)/risk/paper/_cells.tsx`
- `apps/web/app/(shell)/risk/paper/LiveMarks.tsx`
- `apps/web/app/(shell)/risk/book/page.tsx`
- `apps/web/app/(shell)/risk/legs/page.tsx`
- the three `subs` entries `[A] apps/web/lib/ia.ts:353-373`
- the `lib/risk.ts` exports **used only by these pages** — `groupState`, `knobLine`,
  `legState`, `PAPER_STATE_LABEL`, and the types `Paper`, `PaperGroup`, `PaperLeg`,
  `PaperRisk`, `PaperState`, `PaperLive` — plus their re-exports at
  `[A] lib/data.ts:189-196`, plus their cases in `[A] lib/risk.test.ts:831-862`.
  ⚠ `toManwon` is also exported there and is **used by `risk/paper` and `risk/legs` only** in
  the current tree — grep before removing it.

**Must-keep list:**

- `[A] app/api/v2/[...path]/route.ts` — both surviving tabs run through it. Keep
  `POST_NEVER` **including the `paper/` prefix** even with no paper screen: it is the guard
  that stops a future hand from opening a write route, and `[A] guards/v2-post.test.ts`
  counts it (5 tests, passing).
- `[A] lib/v2catalog.ts` (catalog + `lastObservation`) and `[A] lib/booktest.ts`,
  `[A] lib/simbody.ts`.
- `[A] lib/risk.ts::lossRows`, `hedgeRows`, `lossSentence`, `factorSentence` — **nothing to
  do with the paper book.** They feed `[A] app/(shell)/curve/rates/page.tsx:64-65`,
  `[A] app/(shell)/curve/_data.ts:17-18,55-56` and `[A] app/api/risk/route.ts:5-7,50-60`
  (brief + bot), and `[A] guards/curve-section.test.ts:402-403` asserts `curve/rates` calls
  them. Deleting `lib/risk.ts` wholesale would break the morning brief.
- `/risk/loss` → `/curve/rates` redirect `[A] risk/loss/page.tsx:20` (bookmarks).
- Decide what `/risk/paper` becomes: it is currently the **first** tab of the section, so
  removing it leaves a dangling default. `[A] lib/ia.ts:313-314` states this repo's rule —
  "내용이 옮겨 갔으면 307, 대신할 화면이 없으면 404". Since nothing replaces the paper book,
  404 is the documented choice; if a redirect is wanted, `/risk/backtest` is the only
  candidate and it answers a different question.

### Q10. Persistence — what "저장 없음" means in each repo

| | v2 | Argus |
|---|---|---|
| Backtest book | **URL** `?bt=<encoded book>` `[V2] src/app/page.tsx:343-353`, decodable round-trip `[V2] src/backtest/book.ts:221-254` (a guard asserts the round-trip), **plus** a module-level `Map` holding book **and last result** `[V2] src/backtest/book.ts:265-282` — survives closing/reopening the window inside one session, dies on reload, explicitly **not** `localStorage` ("어제의 질문이 오늘 창을 열자마자 떠 있으면 그건 남의 답이다") | `useState` only `[A] risk/backtest/Book.tsx:94-101`. No URL, no storage. Header literally says `저장 없음` `[A] risk/backtest/page.tsx:44` |
| Simulation scenario / rows / results | React state in `page.tsx` (`simRuns`), URL `?sim=1` carries **open/closed only** `[V2] src/app/page.tsx:428-429` | `useState` only `[A] risk/sim/Sim.tsx:66-74`. Header says `저장 없음` `[A] risk/sim/page.tsx:64` |
| Funding basis | `localStorage` via `[V2] src/state/funding.ts:52,81` | not sent at all |
| Run id / input snapshot / result stored server-side | **none.** `/api/backtest` is a GET and is documented as live-only with no static twin `[V2] main.py:617-621`; `/api/simulate` computes and returns `[A] app/api/v2/[...path]/route.ts:10-15` ("그 엔드포인트가 아무것도 안 바꾸기 때문이다") | none |
| Any write path at all | the only write routes in v2 are `paper/{enroll,retire,trade,leg,…}` and `market-data/live` `[A] route.ts:31-37` — **neither Backtest nor Simulation writes anything** | none; the BFF refuses every write `[A] route.ts:65` |
| Disk cache | `backend/.cache/*.json` (gitignored) is written by `[V2] app/cache.py:291 cached()`, used by the sleeve/MR/forwards/surface routes. **None of `/api/backtest`, `/api/instruments`, `/api/instruments/expand`, `/api/simulate`, `/api/market-data/range` goes through it** (verified by reading each handler) | — |

So in Argus "저장 없음" is literal and total: no server state, no browser state, not even a
shareable URL. In v2 it means "no server state", while the browser keeps the book in the URL
and the session.

### Q11. Calendar and conventions — where KRX business days, holidays, CD91 fixing dates and day count are defined. One module or several? Do Backtest and Simulation use the same one?

**Several. Backtest and Simulation do NOT use the same calendar module, and the two holiday
sets differ.**

| Convention | Backtest | Simulation |
|---|---|---|
| KR holidays | `[V2] app/engine_port.py:25-32` — `holidays.KR(years=range(2016, 2036))`, and a **missing `holidays` package raises** ("refusing to degrade to weekends-only") | `[V2] quant_engine.py:26-31` and `[V2] kr_calendar.py:19-23` — `holidays.KR(years=range(2020, 2035))`, and on `ImportError` **silently becomes an empty set** `[V2] kr_calendar.py:22-23` (the fallback is documented as structurally preserved from the original) |
| Business-day roll | `next_kr_business_day` `[V2] app/engine_port.py:99` (T+1 spot) | `next_kr_business_day` `[V2] kr_calendar.py:26` + `modified_following_kr` `[V2] kr_calendar.py:38` for curve tenor maturities |
| Business-day schedule | implicit: the dataset's own rows are the trading days (`dataset.dates`), with non-business-day rows **dropped** at load `[V2] app/dataset.py` ("휴일 행은 전영업일 커브의 복사본") | explicit: `build_bizday_schedule(base_date, sim_days)` `[V2] kr_calendar.py:114-137`, carrying `dt_cal` so a Monday bears 3 days |
| Swap maturity | `next_kr_business_day(entry) + round(years*365)` calendar days `[V2] backtest.py:171-180` | `_TENOR_MONTHS` + `relativedelta` + Modified Following `[V2] kr_calendar.py:69-87`; plus `_add_years` (month arithmetic, 2/29 → month end) for `expand` `[V2] app/instruments.py:459-467` |
| Day count | swap accrual ACT/365 inside the ported `IRS_Trade`; carry_split uses `DT = 1/365` explicitly `[V2] carry_split.py:37, 97`; bond funding ACT/365 **calendar** days, "레포는 주말에도 돈다" `[V2] app/funding.py:46-50`; bond price discounting is quarterly compounding `(1+y/4)^(−4τ)` `[V2] app/cashbond.py:120, 147-157` | same families: `dt_cal/365.0` for carry and funding `[V2] daily_valuation.py:220, 234, 259`; `DT = 1/365` `[V2] carry_split.py:37` |
| CD91 fixing | `select_fixing` with `CD_FIXING_LAG_SEOUL_BDAYS = 1`, i.e. `F(R) = reset − 1 Seoul business day`, and it **refuses a fixing dated after the valuation date** `[V2] app/valuation_port.py:64, 108`; the fixing dict is additionally truncated at the valuation index `[V2] backtest.py:252-262`. CD91 **is** the 3M curve node `[V2] backtest.py:68-70` | `select_fixing` from `[V2] irs_pricer/engine/fixings.py:100` with `market_data_service.load_fixings()`, applied in `[V2] swap_inputs.py:142-152`; the frozen-curve carry path refixes with `forward_rate_simple(0, stub, zc_base)` instead `[V2] carry_split.py:69, 84, 113` |
| Discount interpolation | `df_linear_rate` — **linear-on-rate per KRX** `[V2] app/engine_port.py:231`, mandated at `[V2] app/dv01.py:29-35` [OWNER 2026-10-27 "룰은 항상 KRX에 맞춰야 함"]. One call site was still on log-linear-DF until 2026-10-27 `[V2] app/instruments.py:523-528` | `qe.df_linear_rate` `[V2] quant_engine.py:274`, passed explicitly as `df_fn` `[V2] enrichment.py:94` |

**Practical consequence of the holiday-year mismatch:** a simulation whose horizon crosses
2035 (e.g. a 10-year `simDays`) silently loses KR holidays past 2034 in
`[V2] kr_calendar.py:21`'s module-level set — though `next_kr_business_day` and
`build_bizday_schedule` both rebuild per-call for the needed years
(`[V2] kr_calendar.py:29, 126`), so the module-level set is only the fallback. The
**ImportError divergence is the sharper one**: the same missing dependency makes Backtest
refuse to start and makes Simulation quietly count Chuseok as a business day.

### Q12. Data freshness — how each feature picks its "기준일", and what happens when a curve point is missing or stale

**Two different stores, picked two different ways.**

| | Source of 기준일 | Mechanism |
|---|---|---|
| v2 Backtest | `data.summary.asof` — the **IRS par dataset** `[V2] src/app/page.tsx:863` | `Dataset.asof` = the last row `[V2] app/dataset.py:164`. The loader drops non-business-day rows so a holiday copy cannot become `asof` `[V2] app/dataset.py:348-379`; it merges SQL and xlsx and degrades loudly `[V2] app/dataset.py:706-765`; and it logs staleness ("last observation 2026-08-19 is 85 days old") |
| v2 Simulation | the same `summary.asof` `[V2] src/sim/SimulationPage.tsx:254` | — |
| **Argus (both tabs)** | `GET /api/market-data/range`.`max_date` — the **irs_pricer snapshot store** `[A] lib/v2catalog.ts:53-65`, `[A] risk/backtest/page.tsx:24`, `[A] risk/sim/page.tsx:36` | and it refuses to invent one: on failure it returns `null` and the screen says so `[A] lib/v2catalog.ts:46-52` — "⛔ 실측 2026-11-10: 오늘(11-10)을 기준일로 보냈더니 엔진이 「2026-11-10 is after the last observation (2026-11-09)」로 거절했다 ⇒ ★ 날짜를 지어내지 마라" |

Today both read 2026-08-19, so the divergence is latent. It is still a divergence: the
Backtest engine validates dates against `dataset.dates` `[V2] backtest.py:142-153`, and Argus
is capping the date pickers with a number from a different store
(`max={asof}` `[A] risk/backtest/Book.tsx:206,216`).

**Missing or stale points:**

- **Backtest, missing tenor on the entry date** → hard 422: `"no {tenor} rate on {date}"`
  `[V2] backtest.py:276-278`.
- **Backtest, missing KRD node on a day** → that tenor's KRD is 0 for that row, not an error
  `[V2] backtest.py:758-762` ("no node that day — KRD 0, like the sim's partition").
- **Backtest, dates out of range** → 422 naming the boundary `[V2] backtest.py:145, 152`.
- **Backtest, calendars disjoint in a mixed book** → `MixedBookError` rather than picking a
  date `[V2] mixedbook.py:204-207`; partial overlap is reported as
  `calendar.dropped` / `clippedFrom` `[V2] mixedbook.py:391-400`.
- **Simulation, no IRS quotes on `baseDate`** → swaps are **removed** and `exclusions` says
  `"당일 IRS 호가 없음"`; bonds still compute `[V2] swap_inputs.py:81-87`. The front end must
  render blank, not 0 `[V2] simulate.py:262-268`, and `orchestrator.py:197-213` sets the swap
  components to `null` rather than 0.
- **Simulation, non-business `baseDate`** → `NonBusinessDayError`, surfaced as a
  `{"detail": …}` payload inside the already-started 200 stream
  `[V2] simulate.py:441-450` (because the headers are gone by then).
- **Simulation, missing 민평 roll curve** → roll is 0 and `rollBasis {applied:false, missing:[…]}`
  carries the fact `[V2] bond_roll.py:49-61, 118-135`. "500 으로 세우면 스왑만 북까지 같이 죽는다."
- **Simulation, missing CD fixing** → the field stays unresolved and a warning is logged
  `[V2] swap_inputs.py:117-119, 153-154`.
- **Funding series stale** → `funding_basis.is_stale()` compares the series' latest value to
  the policy constant and the join stays at the last series date
  `[V2] funding_basis.py:83-98`; the fact ships in `fundingBasis.stale`. The Backtest's
  separate funding module has a hard **10-business-day** freshness gate that **fails** rather
  than flat-extending `[V2] app/funding.py:70-73, 118`.
- **Argus, upstream unreachable** → `502 {"error":"upstream_unreachable"}` and the screen
  prints the upstream's own words, never a 0: `[A] route.ts:91-98`,
  `[A] risk/sim/Sim.tsx:132-136` ("0 을 그리면 「손익이 0」으로 읽힌다 — 그건 거짓이다").
- **Argus, empty catalog / no last observation** → named errors in the header
  `[A] risk/backtest/page.tsx:28-38`.

### Q13. Tests covering these engines, and the result of running them read-only

**13/13 — see the "13/13 answered" line in Verification.**

**v2 backend (pytest), 22 files covering the two engines:**

```
tests/test_backtest.py  test_backtest_characterization.py  test_backtest_edges.py
test_backtest_magnitude.py  test_backtest_neutrality.py  test_backtest_recon.py
test_backtest_theta.py  test_backtest_validation.py
test_simulate_api.py  test_simulate_carry_split.py  test_simulate_distribution_optout.py
test_simulate_errors.py  test_simulate_harden1.py  test_simulate_mixed_recon.py
test_simulate_s15.py  test_simulate_s18.py  test_simulate_sim2.py
test_simulate_sql_snapshot.py
test_instruments.py  test_mixedbook.py  test_carryroll.py  test_dv01.py
```

Command (no snapshot updates, pytest cache disabled):

```
cd backend && python -m pytest -p no:cacheprovider -q --no-header <the 22 files above>
```

**RUN, ALL PASS — `230 passed, 2 warnings in 154.55s`** (exit 0). The two warnings are
dependency deprecations (`starlette.testclient` + httpx, and a class-scoped fixture in
`test_mixedbook.py`), not failures. Nothing was skipped or xfailed. Note that this is the
**xlsx-fallback** data path: `test_simulate_sql_snapshot.py` passed with MySQL unreachable,
so the SQL-backed assertions are exercising their degradation branches, not their SQL
branches.

**v2 front-end guards (vitest), 11 files — RUN, ALL PASS:**

```
cd sauron-v2 && npx vitest run guards/backtest-book.test.ts guards/backtest-recon-map.test.ts \
  guards/backtest-startup.test.ts guards/simulation.test.ts guards/sim-recon-map.test.ts \
  guards/sim-cashbond.test.ts guards/scenario-assemble.test.ts guards/scenario-decompose.test.ts \
  guards/scenario-parity.test.ts guards/scenario-retired.test.ts guards/cashbond-book.test.ts

 ✓ backtest-recon-map (15)   ✓ backtest-startup (5)    ✓ sim-cashbond (8)
 ✓ scenario-decompose (13)   ✓ scenario-assemble (18)  ✓ scenario-retired (11)
 ✓ scenario-parity (52)      ✓ simulation (73)         ✓ cashbond-book (18)
 ✓ backtest-book (40)        ✓ sim-recon-map (11)
 Test Files  11 passed (11)        Tests  264 passed (264)        Duration 8.71s
```

(Others exist but were not in scope: `guards/paper-suggest.test.ts`,
`guards/recon-stack*.test.tsx`, `guards/theta-column.test.tsx`,
`guards/sim-bond-parts.test.tsx`, `guards/sim-hover.test.ts`,
`guards/funding-setting.test.ts`, `guards/linked-charts.test.ts`, and
`backend/tests/test_cashbond.py`, `test_futures.py`, `test_backtest_recon.py`'s siblings.)

**Argus (vitest), 3 files — RUN, ALL PASS:**

```
cd apps/web && npx vitest run lib/booktest.test.ts lib/simbody.test.ts guards/v2-post.test.ts

 ✓ guards/v2-post.test.ts (5)   ✓ lib/booktest.test.ts (9)   ✓ lib/simbody.test.ts (11)
 Test Files  3 passed (3)       Tests  25 passed (25)        Duration 492ms
```

That is the whole of Argus's scenario-section test coverage: 25 assertions on pure functions
plus the BFF allow-list. There is **no** Argus test that renders `Book.tsx` or `Sim.tsx`, and
none that touches a response shape.

---

## Step 3 — Cross-repo summary

### 3.1 Capability matrix

`yes` = implemented and reaching the screen · `engine-only` = computed and returned but not
rendered · `partial` = narrowed · `no` = absent.

| Capability | Argus Backtest | Argus Simulation | v2 Backtest | v2 Simulation |
|---|---|---|---|---|
| Book input, hand-typed | yes (`Book.tsx:150-232`) | yes (`Sim.tsx:230-297`) | yes (`BacktestWindow.tsx:847-1008`) | yes (`SimulationPage.tsx` rows) |
| Entry / exit dates per line | yes (`booktest.ts:34-45`) | **no** (concept absent) | yes (`src/lib/api.ts:681`) | **no** |
| Row cap enforced | yes 12 (`Book.tsx:236`) | **no** (`Sim.tsx:298`) | yes 12 (`src/backtest/book.ts:15`) | yes 8 (`src/sim/scenario.ts:195`) |
| Per-leg fixed-rate override | no | no | no | yes (`scenario.ts:140-171`) |
| Multi-leg DV01-neutral split | yes, server-side (`backtest.py:265`) | yes, server-side (`instruments.py:504`) | yes (`backtest.py:265`) | yes (`instruments.py:504`) |
| carry / roll / rate-move split — book level | engine-only (`backtest.py:581`) | yes (`Sim.tsx:353-374`) | yes (`BacktestWindow.tsx` sheet) | yes (`chart.py:661`) |
| carry / roll / rate-move split — **per line** | **engine-only** (`backtest.py:588-595`) | **no** | **yes** (`backtest.py:588-595`) | **no** (only `swapContributions.mtm/carry`, `chart.py:279`) |
| parallel / slope split | no | no | **no** | **no** |
| per-tenor key-rate DV01 | engine-only (`backtest.py:944-952`) | engine-only (`aggregates.py:20`) | yes (recon grid, `BacktestWindow.tsx:772-830`) | yes (`pvbpSensitivity`, recon) |
| per-leg output for multi-leg lines | no | no | partial — `legs` described, `legParts` one row (`backtest.py:597`); real per-leg only for ASW/FSW (`mixedbook.py:641`) | partial — per **leg** in `swapContributions` (`chart.py:279`) |
| Benchmark series | **no** | **no** | **no** | **no** |
| Drawdown / drawdown period | **no** (`maxLoss` is a level, `backtest.py:1097`) | **no** | **no** | **no** |
| Multi-scenario in one run | n/a | **yes — 네 케이스**(2026-11-25 실측) | n/a | yes — 4 cases, 4 calls (`SimulationPage.tsx:387`) |
| Multi-scenario in one **call** | n/a | no | n/a | **no** (`simulate.py:42`) |
| Linked tenor shock (whole curve moves with the quoted node) | n/a | yes, but parallel-only from 1Y out (`simbody.ts:57`) | n/a | yes, 11 nodes + 2 slope knobs + short-end step (`scenario.ts:463`) |
| Rate-event (MPC) steps | n/a | **yes**(2026-11-25 실측 — 「기준금리 이벤트」) | n/a | yes (`scenario.ts:253`) |
| Waypoint path designer | n/a | **yes — 경유지 다섯**(2026-11-25 실측) | n/a | yes (`scenario.ts:660`) |
| Anchor tenor choice | n/a | **yes — 고르개**(2026-11-25 실측 · 기본 3Y) | n/a | yes (`scenario.ts:274`) |
| Historical period replay | **no** | **no** | **no** | **no** |
| Forward-rolled base path option | **no** | **no** | **no** (frozen curve, `backtest.py:318`) | **no** (frozen `zc_base`, `chart.py:221`) |
| Hedge line | no | no | no | no |
| Daily reconciliation table | **yes — 격자 하나 + 커브 보기**(2026-11-25 실측 · `risk/_book/ReconTable.tsx`) | engine-only | yes, three tables (`BacktestWindow.tsx:749-830`) | yes, three tables (`ResultsWindow.tsx`) |
| Distribution fan | no (opted out) | no (opted out) | n/a | engine capability, opted out (`scenario.ts:802`) |
| Funding basis selector | **no** | n/a (fixed-mode) | yes (`state/funding.ts`) | n/a (fixed-mode, `funding_basis.py`) |
| Shareable book URL | **no** | **no** | yes `?bt=` (`page.tsx:343`) | partial `?sim=1` (open only) |
| Pre-run validation naming the row | partial (`booktest.ts:72`) | **no** (`Sim.tsx:100`) | yes (`src/backtest/book.ts:203`) | yes (`scenario.ts:547`) |

### 3.2 Deviation list, v2 as baseline

> ⚠ **2026-11-25 에 다시 쟀다** (MUNINN 레인 1 #14). 아래 표가 `missing` 으로 적어 둔 것 중
> **여섯**이 그 사이에 지어졌다 — 네 케이스 · 앵커 고르개 · 1Y/10Y 기울기 손잡이 ·
> 금통위 이벤트 · 경유지 격자 · 일별 대사. 고친 줄마다 「지어졌다 — 2026-11-25 실측」을
> 적었다. **낡은 명세는 다음 사람이 되돌리게 만든다** — 이 리포가 `STYLE_CONTRACT §9`
> 에서 이름 붙인 그 사고다.

**Every v2 Backtest capability, marked in Argus:**

| v2 capability | Argus |
|---|---|
| Engine, formulas, every number | **same** (byte-identical response) |
| 12-row cap, bonds buy-only, forwards excluded, empty-exit omitted | **same** |
| Direction wording incl. fly "legs not words" and the 2026-09-22 FSW flip | **same** |
| Default entry = 1 year before | **changed** — Argus does it in strings (better) |
| Bookable-kind derivation | **changed** — from the live catalog, no translation table (better) |
| Per-position four-way split rendered | **missing** |
| Daily reconciliation (3 tables, per-tenor KRD/Δbp/est/residual) | **지어졌다 — 2026-11-25 실측.** 마법사 4걸음 `대사` 가 `Reconciliation by tenor (만원)` 를 세운다: 하루가 **세 줄**(KRD · Δbp · 추정)이고 묶음마다 `Σ추정 + 잔차 = 평가`, 전 테너 열이 0 이어도 선다(`risk/_book/ReconTable.tsx`). 보기 셋 `안 돌림 · 대사 · 커브`. ⚠ v2 는 **표 셋**이고 이쪽은 **격자 하나 + 커브 보기**다 — 수는 같고 꼴이 다르다 |
| Funding basis selector + provenance line | **missing** |
| Entry-level preview with kind-aware units | **missing** |
| Book in the URL, round-trip decodable | **missing** (deliberate) |
| Mixed-book calendar banner (`dropped`, `clippedFrom`, `clippedTo`) | **missing** (unreachable today — no bond/futures instruments without SQL) |
| Base date from the IRS dataset | **changed** — from the simulation snapshot store |

**Every v2 Simulation capability, marked in Argus:**

| v2 capability | Argus |
|---|---|
| Engine, formulas, every number | **same** |
| 11-node shock curve arithmetic | **same** |
| `shockMode:'matrix'`, `irsCurves:[]`, `includeDistribution:false`, `sigma_bp:2.0` | **same** |
| Server-side leg expansion (DV01-neutral) | **same** |
| `ramp`/`step` | **same** |
| `days` / target bp | **same** (Argus adds `max 3650`) |
| Four cases per run | **지어졌다 — 2026-11-25 실측.** `Scenarios` 판에 Base·Bull·Bear·Crisis 넷이 서고 `켬` 칸으로 한 실행에 나란히 돈다(「4 / 4 켜짐 · 한 실행에 나란히」) |
| Anchor tenor choice + floor guard | **지어졌다 — 2026-11-25 실측.** `Edit, Base` 에 `앵커` 고르개가 섰다(기본 3Y). ⬜ 바닥 가드는 이 판에서 못 봤다 |
| 1Y/10Y slope knobs | **지어졌다 — 2026-11-25 실측.** `1Y 스프레드 (bp)` · `10Y 스프레드 (bp)` 두 칸 |
| MPC rate events + CD add-on | **지어졌다 — 2026-11-25 실측.** 「기준금리 이벤트 N」과 `+ 이벤트 (기준금리 bp · CD 추가 bp)` |
| 30-day waypoint grid | **지어졌다 — 2026-11-25 실측.** 「경유지 격자 5 · 한 칸은 5bp 씩 움직인다」 D+30·D+60·D+90·D+120·D+150 |
| Per-leg rate overrides | **missing** |
| `MAX_ROWS = 8` | **missing** (no cap at all) |
| `preRunErrors` naming the row/case | **missing** |
| Curve preview | **missing** |
| Results surface: component hero curves, 3 recon tables, contributions, exclusions, fundingBasis provenance | **missing** (a raw key→value dump instead) |

**What Argus has that v2 lacks — judged:**

| Argus-only | Verdict |
|---|---|
| `SIM_NOT_YET` — the screen writes down what this version cannot do (`lib/simbody.ts:132`) | **Keep.** This is the one place Argus is better than its reference, and it belongs in the redesign |
| `finalTotal` as the headline instead of `finalMTM` (`Sim.tsx:336-338`) | **Keep.** Measured: `finalMTM` reads 0 on any swap-only book |
| String-based `yearBefore` (`lib/booktest.ts:92`) | **Keep.** Fixes a measured one-day loss |
| Bookable kinds from the live catalog, no `MAIN_TO_BOOK_ID` (`lib/booktest.ts:21`) | **Keep.** One vocabulary instead of two |
| `days` input bounded 1–3650 (`Sim.tsx:160-167`) | Keep (trivial) |
| BFF with an allow-list + a stronger deny-prefix and a guard test (`route.ts:46-65`) | **Keep.** v2's front end talks to its backend directly and has no equivalent |
| No row cap on Simulation | **Drop** — this is drift, not an improvement |
| Re-expanding legs on every run (`Sim.tsx:99-118`) | **Drop** — v2 memoises; harmless now, wrong at 8 rows |
| Silent skip of half-filled rows (`Sim.tsx:100`) | **Drop** — port `preRunErrors` |
| Raw engine keys as component labels (`Sim.tsx:362-371`) | **Drop** — give them Korean names |
| Base date from `market-data/range` for the **Backtest** tab | **Drop** — the backtest engine's calendar is the IRS dataset; use the dataset's asof there |

### 3.3 Naming and sign-convention mismatches between the two repos

1. **`BookRow.key` type.** `number` in Argus `[A] lib/booktest.ts:36`, `string` in v2
   `[V2] src/backtest/book.ts:128`. Same purpose, incompatible types — relevant if the
   redesign ports v2 components.
2. **Kind name for asset swaps.** The catalog and both repos' `kindOf` say **`assetswap`**
   (`[V2] app/instruments.py:481`, `[A] lib/booktest.ts:29`), but v2's front-end `Group`
   vocabulary uses **`asw`** `[V2] src/backtest/book.ts:29`. Two spellings of one kind inside
   v2.
3. **Futures ids.** `FUT-KTB3` / `FUT-KTB3-IY` / `FSW-KTB3` in v2's main table versus
   `FUT:3Y` / `FSW:3Y` in both engines, bridged by `MAIN_TO_BOOK_ID`
   `[V2] src/backtest/book.ts:53-60`. Argus has only the engine spelling. The two are
   **different series** (vendor contract price vs roll-adjusted price), not a formatting
   difference — do not "unify" them.
4. **`direction` means two things one layer apart.** Instrument layer: `+1` = long the quoted
   value. Swap-leg layer: `+1` = **receive fixed**. The flip happens in exactly one place
   `[V2] app/instruments.py:510`, and both repos warn about it
   (`[V2] src/sim/scenario.ts:130-136`, `[A] lib/simbody.ts:141-146` — Argus got it backwards
   once and found out because a 3Y `+1` **made** money as rates rose, +55,032,730원). The
   payload proves it: instrument `-1` in, leg `direction: 1` out.
5. **`pvbp` sign, three conventions coexisting.** IRS: DV01 convention, **receive-fixed
   positive** `[V2] daily_valuation.py:184`. Bonds and futures: **long positive**
   `[V2] app/instruments.py:287`, `[V2] futures_pricing.py:60`. Backtest `legs[].dv01`:
   **always positive** (it is an annuity, unsigned) `[V2] app/dv01.py:42`. Three different
   sign stories under one word.
6. **`funding` sign.** Already negative in both the backtest bond record
   `[V2] cashbond.py:383` and the simulation bond recon `[V2] simulate.py:175` — and both
   comments say "화면에서 부호를 다시 주지 않는다". But `fundingCost` in
   `totalReturnDecomposition` is **also** negative while
   `calculate_daily_funding_cost` returns it **positive** `[V2] daily_valuation.py:245`.
   The flip is at `[V2] chart.py:668`.
7. **`finalMTM` / `finalCarry` are bond-only buckets** despite unqualified names
   `[V2] simulate.py:99-106`. Argus names this in a comment; v2 does not.
8. **`maxProfit` / `maxLoss`** read like drawdown statistics and are max/min of a level.
9. **`swapContributions[].carry`** is the last day's carry increment, not the cumulative
   carry bucket of the same name in `totalReturnDecomposition` `[V2] chart.py:286-289`.
10. **`breakEvenDay = -1`** means "never", not day 0 `[V2] src/sim/scenario.ts:815` —
    Argus's screen does not render this field at all, so the trap is latent.
11. **`startup` (개시) exists only in Backtest.** Simulation has no equivalent bucket
    because its positions are struck at `baseDate` with `startDate == baseDate`
    (`[V2] app/instruments.py:566`), so there is no trade-date→effective-date night. A
    unified per-line split must therefore carry a bucket that is structurally `null` on one
    side.
12. **`pullToPar` exists only for bonds** and is `null`, not 0, for swaps
    `[V2] backtest.py:590-591` — while Simulation has no `pullToPar` at all and folds that
    effect into `bondRolldown` `[V2] bond_roll.py:22-25`. **The same economics lands in
    differently-named buckets in the two tabs**, which directly contradicts
    `[V2] carry_split.py:25-26`'s claim that the two tabs' carry/roll-down say the same thing.
    It is true for swaps and false for bonds.

---

## Open questions

1. **Which "기준일" should the unified section use?** The two engines read two stores
   (`Dataset.asof` vs `market-data/range.max_date`). They agree today at 2026-08-19 and
   nothing enforces that. A single shared book input will need a single date, and the
   Backtest engine validates against the store Argus is **not** reading.
2. **Is the SQL outage expected?** `creditmatrix` and `mkt_futures_investor_close` are
   unreachable from this machine right now, so 175 of 281 instruments — every bond, asset
   swap, future and futures swap — are invisible, and the 조달 knob, the five-bucket bond
   split, the `pullToPar` column, the mixed-book calendar banner and `rollBasis` are all
   unreachable code paths today. The spec above is read from the code for those; only the
   swap paths were measured end-to-end.
3. **Per-line split: which bucket set?** Backtest gives 평가/롤다운/캐리/**개시** (+풀투파,
   조달 for bonds); Simulation gives MtM/캐리/**롤다운** per asset class. A unified per-line
   table needs a decision on 개시 (Backtest-only) and 풀투파 (bond-only, and folded into
   roll-down on the Simulation side). Mismatch #12 above.
4. **`swapContributions[].carry` — bug or contract?** It returns the last day's increment
   under a name that means a cumulative bucket everywhere else. If the redesign surfaces
   per-line money, this column will be read as the carry bucket and be wrong by orders of
   magnitude.
5. **The `holidays`-missing divergence** (Q11): Backtest refuses to start, Simulation counts
   holidays as business days. Worth a shared guard, and out of scope here.
6. **Argus's verification rule could not be met literally.** The working tree was already
   dirty at 34 entries before this session; "only `SCENARIO_SPEC.md` as new" is reported as a
   **delta** below, not as an absolute.
7. **Should `/risk/paper` 404 or redirect** after deletion? It is currently the section's
   first tab. `[A] lib/ia.ts:313-314` says 404 when nothing replaces a screen; `[A]
   risk/loss/page.tsx` chose a redirect when something did. Nothing replaces the paper book.

---

## Verification

### 1. Working trees

**Argus — `git status --porcelain` at the end (41 entries):**

```
 M apps/web/app/(shell)/cal/_data.ts
 M apps/web/app/(shell)/cal/_parts.tsx
 M apps/web/lib/calendar.test.ts
 M apps/web/lib/calendar.ts
 M apps/web/lib/ia.ts
 M apps/web/lib/stats.test.ts
 M apps/web/lib/stats.ts
 M apps/web/next-env.d.ts
 M apps/web/public/data/brief_intraday.json
 M apps/web/public/data/calendar.json
 M apps/web/public/data/calendar_tab.json
 M apps/web/public/data/flow_daily.json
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
 M diag/scroll_audit.json
 M diag/text_guard.json
?? EXPLORE_SPEC.md
?? PROMPT_next_2026-11-10_tooling-backlog.md
?? PROMPT_next_2026-11-12_today-pre-gaps.md
?? SCENARIO_SPEC.md
?? apps/web/app/(shell)/cal/bok/
?? apps/web/app/(shell)/cal/moef/
?? apps/web/guards/cal-tabs.test.ts
?? apps/web/public/data/today_cards/20261111.json
?? apps/web/public/data/today_cards/20261112.json
```

**My delta is exactly one line — `?? SCENARIO_SPEC.md`.** Everything else moved because
**another session edited Argus concurrently while this report was being written**: it added
` M apps/web/app/(shell)/cal/_data.ts`, `_parts.tsx`, `lib/ia.ts`, `lib/stats.ts`,
`lib/stats.test.ts`, `lib/calendar.test.ts`, `?? cal/bok/`, `?? cal/moef/`,
`?? guards/cal-tabs.test.ts`, and finished/removed ` M apps/web/app/(shell)/flow/rank/page.tsx`,
` M apps/web/lib/flowpanel.ts`, `?? apps/web/app/(shell)/flow/rank/RankTable.tsx`.
I touched none of those.

⚠ **One citation in this report may have moved because of that:** `lib/ia.ts` is now
modified by the other session, so the line numbers in Q9 (`[A] apps/web/lib/ia.ts:353-373`,
the three `subs` entries) and §0.3 should be re-checked against the current file before
acting on them. The content — three `subs` entries with ids `paper`, `book`, `legs` — was
read at HEAD `1cdddaf`.

Full pre-session baseline, for the diff:

```
 M apps/web/app/(shell)/flow/rank/page.tsx
 M apps/web/lib/calendar.ts
 M apps/web/lib/flowpanel.ts
 M apps/web/next-env.d.ts
 M apps/web/public/data/brief_intraday.json
 M apps/web/public/data/calendar.json
 M apps/web/public/data/calendar_tab.json
 M apps/web/public/data/flow_daily.json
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
 M diag/scroll_audit.json
 M diag/text_guard.json
?? EXPLORE_SPEC.md
?? PROMPT_next_2026-11-10_tooling-backlog.md
?? PROMPT_next_2026-11-12_today-pre-gaps.md
?? apps/web/app/(shell)/flow/rank/RankTable.tsx
?? apps/web/public/data/today_cards/20261111.json
?? apps/web/public/data/today_cards/20261112.json
```

**v2 — `git status --porcelain`, recorded in Step 0 and re-checked at the end:**

```
 M BACKEND.md
 M backend/app/issuance.py
 M backend/refresh.ps1
```

**Byte-identical to the Step-0 recording** (`cmp` → IDENTICAL).

**⚠ Two honest exceptions to "write nothing inside the v2 repo."**

1. Running v2's own test suites regenerates two **gitignored build caches** inside the repo:
   Python `__pycache__/*.pyc` and `node_modules/.vite` (both already existed;
   `-p no:cacheprovider` suppressed `.pytest_cache`). No tracked file and no data file
   changed. The backend I started ran **without** `SAURON_DEV_LOCAL`, so
   `[V2] app/dev_marker.py:40-41` wrote no marker. If even that is too much, the test results
   above are the thing to discard; everything else in this report is read-only.
2. `backend/.cache/` was listed before and after. **Three files changed mtime without
   changing size** — `mr-plan-1y-FUT-KTB10.json`, `mr-plan-1y-FUT-KTB3.json`,
   `mr-plan-1y-BSS-1.5Y.json`, all stamped 14:30–14:31. That was **not my instance**: its log
   shows only `/api/market-data/range`, `/api/instruments`, `/api/backtest`,
   `/api/instruments/expand` and `/api/simulate`, none of which goes through
   `[V2] app/cache.py:291 cached()`. It coincides with the **live `:8200` restarting**
   (its listening PID changed 17964 → 32608 during the session, by someone else's hand — I
   never started or stopped it) and re-baking its MR plan caches on startup. Reported as an
   observation, not as a cause I can prove.

### 2. Q1–Q13

**13/13 answered.** No `NOT FOUND` was needed; the two negative answers (Q4 benchmark/
drawdown, Q6/Q7 replay and base-path options) are backed by named search scopes.

### 3. Spot-checked citations — 6 of them, reopened and confirmed

| # | Citation | Claim | Confirmed line |
|---|---|---|---|
| 1 | `[V2] backend/app/backtest.py:298` | DV01-neutral weight | ✅ `leg.notional = (ref_dv * share) / leg.dv01 if leg.dv01 else 0.0` |
| 2 | `[V2] backend/irs_pricer/services/simulation/chart.py:524` | `swap_rolldown_pnl = swap_theta_pnl - swap_carry_cash_pnl` | ✅ exact |
| 3 | `[V2] backend/irs_pricer/services/simulation/daily_valuation.py:182` | bond MtM `total += current_pvbp * (-shock_bp)` | ✅ exact |
| 4 | `[A] apps/web/lib/simbody.ts:122` | `customPath: shape === 'ramp' ? [{day:0,bp:0},{day:simDays,bp:shockBp}] : []` | ✅ exact |
| 5 | `[A] apps/web/app/api/v2/[...path]/route.ts:65` | `const POST_NEVER: readonly string[] = ['paper/', 'market-data/live']` | ✅ exact |
| 6 | `[A] apps/web/lib/booktest.ts:13` | `export const MAX_POSITIONS = 12` | ✅ exact |

### 4. Ports

A v2 backend was started on **:8277** (free, and none of the forbidden ports) with the log
written to the session scratchpad, used only for `GET /api/market-data/range`,
`GET /api/instruments`, `GET /api/backtest`, `POST /api/instruments/expand` and
`POST /api/simulate`, and then stopped. `:3100`, `:3200`, `:8100` and `:8200` were never
bound, started or stopped by this session. (`:8200` and `:3177` were already serving and
answered a handful of read-only GETs plus two compute-only POSTs — `instruments/expand` and
`simulate` — so the Argus BFF path could be measured end-to-end; neither endpoint mutates
state, per `[A] app/api/v2/[...path]/route.ts:10-15`.)

```
# before (start of session)
LocalPort OwningProcess
     3177          9064      # Argus dev server, already running
     8100         15784      # braveworld, already running
     8200         17964      # v2 live, already running
     8301         22904      # kbond, already running
# 8277 free → I bound it (pid 9756, started 14:13:37, no SAURON_DEV_LOCAL)

# after Stop-Process -Id 9756
$ curl -o /dev/null -w "%{http_code}" http://127.0.0.1:8277/api/market-data/range → 000   # down
$ curl -o /dev/null -w "%{http_code}" http://127.0.0.1:8200/api/market-data/range → 200   # still serving
$ netstat -ano | grep LISTENING | grep -E ":(3100|3200|8100|8200|8277)\b"
  TCP    127.0.0.1:8100         0.0.0.0:0              LISTENING       15784
  TCP    127.0.0.1:8200         0.0.0.0:0              LISTENING       32608
# :3100 and :3200 were never bound by anything, before or after.
```

⚠ `:8200`'s owning PID changed **17964 → 32608** during the session. I never started,
stopped or signalled it — my only traffic to it was read-only GETs and the two compute-only
POSTs listed above. It is serving (200), and the restart is the most likely source of the
three `.cache` mtime changes noted above. Stated as an observation.

### 5. Latest data date

Stated once at the top: **2026-08-19**, with the reason (MySQL unreachable → xlsx fallback,
85 days old) and the measured consequences for the header's 기준일 and 상품 count.
