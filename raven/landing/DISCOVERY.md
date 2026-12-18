> **This document describes the old landing page, removed in PASS 2 (2026-11-24). The current source of truth is `RENAME.md` at the repo root.**

# DISCOVERY — what Argus actually is (read-only audit, 2026-11-02)

Scope of the read: every file in `02_apps/argus` (10 files, listed below), plus the five
sibling tools Argus consolidates (`02_apps/{sauron-v2,kbond-web,desk,sauron-v3,ops-board}`)
at the depth needed to confirm stacks and contracts. No file outside
`02_apps/argus/landing/` was written, moved or reformatted.

## 0. The single most important finding

**Argus today is a frozen design canon plus an approved build plan. It is not a running
system, and it is not a global systematic macro engine.**

The entire repository is ten files:

```
CLAUDE.md                     2,736 B   operating rules
DESIGN.md                    90,747 B   the approved canonical design/build plan (533 lines)
tools/contrast_grid.py       10,831 B   direction-colour contrast measurement (read-only, exits 0)
apps/web/app/globals.css     12,294 B   design tokens — the single source of dimensions and surface colour
apps/web/theme/direction.css  2,634 B   direction colours — the single source of up/down hex
apps/web/theme/motion.css     1,482 B   motion tokens
pnpm-workspace.yaml              42 B   packages: apps/web, packages/*
.npmrc                          327 B   node-linker=hoisted, engine-strict=true
.mcp.json                       586 B   dev MCP servers (next-devtools, playwright, shadcn, duckdb)
.gitattributes                  868 B   eol=lf, *.ps1 crlf + BOM
```

There is no `package.json`, no `apps/api`, no `apps/live`, no `jobs/`, no `packages/`,
no route files, no Python package, no tests. `apps/web/` contains **only** the three CSS
files. The repo is also **not a git repository yet** (`git rev-parse` fails;
`.gitattributes` is staged ahead of `git init`).

What Argus *is*, per `CLAUDE.md:3-5`: *"원화 FICC 데스크 도구 하나. 흩어진 다섯
(rateslab=sauron-v2 / kbond-web / desk / sauron-v3 / ops-board)과 예약작업 33 / 텔레그램 봇 /
리서치 레인을 한 사이트로 묶는다. 원격 없음 / 이 PC / 사내 몇 명."*

A single KRW FICC desk tool. It merges five scattered internal tools, 33 scheduled jobs,
a Telegram bot and research lanes into one site. No remote, this PC, a few colleagues
in-house. `DESIGN.md:12` adds that the owner is leaving and a successor inherits this PC —
consolidation is a handover act, not a product launch.

Therefore every claim on the landing page has to be sourced either to (a) the canon and
plan in this repo, or (b) implemented code in the five tools Argus absorbs. Section 6
lists what the suggested marketing copy claims that neither supports.

---

## 1. Inventory — modules, inputs, outputs, wiring

Argus is specified as four processes plus shared packages (`DESIGN.md:33-50`, "A. 아키텍처 —
네 덩어리, 경계는 프로세스" / four chunks, boundaries are processes).

| Module | Path | Consumes | Produces | State in repo |
|---|---|---|---|---|
| Console web app | `apps/web` | FastAPI `:8200` (REST via BFF, RSC via direct fetch), kbond `:8301` (SSE pass-through) | 21 screens across 9 top tabs; the shell (Sidebar, Command palette, resizable panels) | **Tokens only.** `app/globals.css`, `theme/direction.css`, `theme/motion.css`. No routes, no `package.json` |
| Design canon | `apps/web/app/globals.css`, `apps/web/theme/*.css` | — | Spacing ramp (7), row ramp (6), type ramp (9+3), radius (2), surface/ink/brand/series colours, motion (3 durations, 1 curve) | **Present and frozen** |
| Contrast measurement | `tools/contrast_grid.py` | hard-coded candidate pairs x Argus surfaces | WCAG grid, chosen direction pair, exit code | **Present, runs, exit 0** (verified) |
| Legacy API (absorbed) | `apps/api/legacy` (planned) | MySQL `infomax` / `<dbname>`, parquet, disk cache | 56 routes under `/api/*`: curve, series, forwards, surface, volatility, mr, momentum, rv, flow, backtest, scenario, cashbond, futures, dv01, issuance, universe, wall/summary, paper | **Not present.** Source is `02_apps/sauron-v2/backend/app/` — 60 modules, `main.py` 4,451 lines (`DESIGN.md:190`) |
| New API routers | `apps/api/routers` (planned) | legacy state, kbond `peer_rank`, CSV/parquet, Task Scheduler COM | 6 routers: `screener`, `calendar`, `research`, `ops`, `kbond_px_hist`, `jobs` — all with `response_model` | **Not present** (`DESIGN.md:45`, `:93`) |
| MCP server | `apps/api/mcp` (planned) | legacy state | FastMCP 4.1 `/mcp`, 5-10 tools (`curve_spread`, `auction_calendar`, `job_status`, `quote_search`) | **Not present** (`DESIGN.md:46`, `:306`) |
| Live quote engine | `apps/live` (planned as tunnel) | K-Bond messenger chat files, MySQL 민평 (`국고통_민평`, `ontherun_schedule`, `국채_발행정보`, `국채_입찰`, `통안채_발행정보`), `<dbname>.credit_matrix` | 11 routes: `/health`, `/book.json` (1.2-1.45 MB), `/feed.json`, `/api/view?lane=ktb\|msb\|nhb\|cr\|muni\|dyn`, `/api/alarms`, `/api/px_hist`, `/events?lite=1` (SSE, 1 s heartbeat), `/desk/*` | **Not present here.** Runs as `KBondLive` on `:8301` (`DESIGN.md:363`); Argus tunnels it and must not reimplement it (`DESIGN.md:54`, `:356`) |
| Scheduled jobs | `jobs/` (planned) | Windows Task Scheduler (33 tasks) | one SQLite `run_log` row per job; `/jobs` reads `LastTaskResult/LastRunTime/NextRunTime` over COM | **Not present** (`DESIGN.md:48`, `:305`) |
| Data access package | `packages/argus-db` (planned) | MySQL `BW_MYSQL_*` (5 env vars, no defaults) | read-only guarded pool: regex allowlist (`SELECT\|SHOW\|DESCRIBE\|EXPLAIN\|WITH`, compound statements rejected) + `SET SESSION TRANSACTION READ ONLY` | **Not present.** Source: `collect/dbro.py` guard + `mysqldb.py` pool (`DESIGN.md:49`, `:531`) |
| Source adapters | `packages/argus-adapters` (planned) | 9 new upstreams (section 1.1) | `store/<id>/<id>.parquet` + raw bytes + `runlog.jsonl`, then `store_clean/<id>.parquet` | **Not present** (`DESIGN.md:49`, `:529`) |

### 1.1 Data sources the plan wires, with frequency

From `DESIGN.md:79-84` (§C) and `DESIGN.md:529` (data layer):

- **Already running** — `collect` ingests **29 sources** into `store/<id>/<id>.parquet`
  then `store_clean/<id>.parquet`: KR market 6 (`krx_*` 19:00/22:00, `fsc_*` 09:00/19:00),
  `ecos` (09:00/17:00 — joining without `bok_schedule.publict_at_kst` is an embargo
  violation), `bok_schedule` (07:00), overseas 8 (`treasury_curve`, `fred`, `nyfed_acm`,
  `ecb_curve`, `cboe`, `nyfed_sofr`, `fiscal_dts`, `treasury_announced`), weekly/monthly 8
  (10:00), calendars 3, in-house DB 3 (`db_flow_ktb`, `db_flow_recon`,
  `db_foreign_holdings`, 22:00/08:00 — silently SKIP if `BW_MYSQL_*` absent).
- **Queued, free, keys held, fetch-verified** (`DESIGN.md:79`): FSC public data 4 (bond
  lending, REPO, bond rights calendar, issuance), OpenDART 3 (`bdRs`,
  `detScritsIsuAcmslt`, `cprndNrdmpBlce`), Eris FTP SOFR discount curve (2013-), US
  Fiscal Data `auctions_query` (81 fields, 1979-, 11,154 records), curves 3 (Bundesbank
  BBSIS, MOF JGB, BoE zip), O/N 3 (BOJ TONA, ECB €STR, BoE SONIA), Massive Futures Basic
  (ZQ and 4 more), FRED ICE BofA daily (3-year rolling window, so it must be accumulated
  daily from now), MOEF auction XLSX.
- **Honest blanks** (`DESIGN.md:82`, `:277`): ICE BofA OAS 1996-2023, daily MOVE,
  consensus before 2020 and CESI-type indices, a Korean FedWatch, true auction tail.
- **Closed** (`DESIGN.md:83`, `:346-352`): IMF legacy API (NXDOMAIN 2025-11-05), Nasdaq
  `USTREASURY` (404), KRX without login (HTTP 400 since 2026-09), Infomax (no public API),
  KOFIA (all three), SEIBro.
- **Dead feeds the screens still stand on** (`DESIGN.md:190`, `:212`):
  `infomax.matrix_*` stopped 2026-01-23, `infomax.기준금리` stopped 2026-03-21. Owner
  decision pending: show "source stopped YYYY-MM-DD" or swap to an ECOS fallback.

### 1.2 How the components connect

`DESIGN.md:52-57`:

- Absorption is `include_router`, **not** `mount` — a mounted sub-app's lifespan never
  runs (Starlette) and OpenAPI splits in two.
- REST goes through the BFF route handler; RSC fetches FastAPI directly; **SSE is a
  pass-through route handler**, because `rewrites()` buffers streams. Requires
  `compress:false`, `no-transform`, `x-accel-buffering:no`.
- The live book exists **only in memory** (`DESIGN.md:356`), so `/feed.json`,
  `/api/view`, `/api/alarms` and `/events` are tunnelled; only `/api/px_hist` is served
  from parquet by Argus.
- The ops board reads a cached `status.json`; re-collection is a scheduled task, because
  `collect_status.tasks()` shells out to PowerShell for 180 s (`DESIGN.md:55`, `:379`).
- Analytical queries use DuckDB 2.0 + the mysql extension (`ATTACH ... READ_ONLY`) to
  join MySQL and parquet in one SQL statement.

---

## 2. The real pipeline, in order

| # | Stage | What happens | Files that implement it |
|---|---|---|---|
| 1 | **Collect** | 29 sources on a clock (07:00-22:00 windows) write a ledger: raw bytes + parquet + `runlog.jsonl` | `03_data/collect/` (`sources_{kr,gl,db}.py`, `core.py` store contract, `dbro.py` read-only guard), `config/{cleaning_rules,collect_schedule}.toml`; `catalog.toml` is a generated artefact (`DESIGN.md:529`) |
| 2 | **Clean / stage** | `store/` to `store_clean/<id>.parquet`, plus 5 interpolated layers marked `pit_safe=false` | same, `DESIGN.md:529` |
| 3 | **Serve** | FastAPI absorbs the legacy 56 routes via `include_router` + `startup.install_all(app)`; 6 new routers added with `response_model`; `/mcp` exposes 5-10 tools | planned `apps/api/{legacy,routers,mcp}`; source `02_apps/sauron-v2/backend/app/` (`DESIGN.md:43-46`, `:185-192`) |
| 4 | **Tunnel live** | kbond `:8301` keeps the in-memory order book; Argus proxies REST with a server-side token and passes SSE through; `STATE["clients"]==0` stops the engine baking, so a client must stay connected | `02_apps/kbond/kbond_api.py`, `kbond_live.py:2897-2922`, `kbond_schema.py` (685 lines, every field Optional); Argus side planned at `apps/web/app/api/kbond/*` (`DESIGN.md:40-41`, `:360-364`) |
| 5 | **Present** | 21 screens over 9 top tabs; each screen names its as-of and separates "no data" / "source down" / "not computed yet" | planned `apps/web/app/(shell)/[top]/[sub]/page.tsx`; screen-to-source map at `DESIGN.md:381-403` |
| 6 | **Verify** | 9 source/DOM guards, a dependency-free CDP measure harness at 3 widths x 2 modes, byte-diff acceptance against the legacy API, planted defects before any new check is trusted | `tools/contrast_grid.py` (present); guard sources `02_apps/desk/guards/*` (9), harness `02_apps/sauron-v2/measure/{measure,cdp,probe}`, plants `02_apps/sauron-v3/docs/{selftest,plant,widths}` (`DESIGN.md:107-114`, `:501-512`, `:523`) |

Stage 6 is not an afterthought in this repo — it is the only stage with code already
checked in (`tools/contrast_grid.py`), and `CLAUDE.md:41` makes it a rule:
*"새 검사는 심은 결함에 빨개지는지 먼저 본다. 초록은 아무것도 증명하지 않는다."*
A new check is first shown to go red against a planted defect; green proves nothing.

---

## 3. Coverage the code actually handles

**Asset classes / instruments** (from the live lanes and the legacy routes):

- KRW government bonds (KTB) and MSB/통안 — `lane=ktb`, `lane=msb` (`DESIGN.md:363`)
- Agency/NHB — `lane=nhb`
- KRW credit — `lane=cr` with `cls` and `rt` filters, `grade_curve`,
  `<dbname>.credit_matrix` (`DESIGN.md:364`, `:366`, `:394`)
- Municipal — `lane=muni`
- KRW IRS / swaps — `<dbname>.mkt_irs_close` is the close-of-day source of record;
  discounting is `df_linear_rate` (`DESIGN.md:532`)
- KTB futures (3Y/10Y) incl. separate futures buckets in positioning
  (`DESIGN.md:129`), `futures`/`dv01` routes (`DESIGN.md:398`)
- Context only, not traded on these screens: UST, USDKRW, Bund/JGB/Gilt curves, SOFR/
  €STR/SONIA/TONA O/N, MOVE, ICE BofA OAS (`DESIGN.md:79`, `:271-274`)

**Signal families named in code or in the absorbed routes** (`DESIGN.md:395-400`, `:494`):

- Relative value — `rv/*`, `lab/creditdts` (credit DTS)
- Mean reversion — `mr/*`, the MR grid (`ktb-macro-ta`), `mr/board`
- Momentum — `momentum/*`
- Carry and roll — `cashbond`, `futures`, `dv01`, forward matrix (`forwards`)
- Flow / positioning — `flow/*` (234 KB, gzip required), `db_flow_ktb.parquet`
  (8.38 MB, 2001-, 11 investor classes) (`DESIGN.md:533`)
- Curve / regime — `universe`, `series`, `surface`, `surface3d`, `volatility`, a curve
  scorer lane, a regime label
- Macro surprise — surprise beta lane, `surprise_std` convention ("positive = weaker"),
  z is a 730-day rolling, closed-left, min 8, ddof=1 window (`DESIGN.md:492`)
- Screening — new `screener` router fed by kbond `peer_rank` (`pmed`/`padj`)

**Horizons the code computes**:

- Intraday / streaming — SSE heartbeat 1 s, cell flash 300 ms then 700 ms fade, stale at
  20 s, `ALARM_MAX_AGE=60` s, `ALARM_N_BP=3.0` (`DESIGN.md:365`, `:450`, `:454`)
- Business-day windows — `1d=1, 1w=5, 1m=22, 3m=66, 1y=260` (`DESIGN.md:370`)
- Rolling statistics — 730-day z-scores (`DESIGN.md:492`), 2-year min-max percentile rows
  (`DESIGN.md:147`)
- History depth — issuance/maturity panels run 12 months back to 3 months forward
  (`DESIGN.md:127`); flow source of record starts 2001

**Markets**: Korea is the book. US/EU/JP/UK appear as curves, O/N rates and calendars for
context. There is no non-KRW book, no equities book, no commodities book, and no
execution path anywhere.

---

## 4. Design tokens already in the repo

All values live in exactly two files; `CLAUDE.md:30-31` forbids copying a hex into a
document ("같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다" — write a number twice and one
copy is guaranteed to go stale). The landing therefore **imports token names, and only
records the handful of hex values it reuses, in `DECISION.md`, with their origin.**

### 4.1 `apps/web/app/globals.css`

- Tailwind v4 `@theme`, with `--spacing`, `--text-*`, `--font-*`, `--radius-*`,
  `--color-*` first set to `initial` (`:26-30`) so out-of-ramp utilities such as `p-5`
  **do not exist** rather than being policed.
- Dark mode is `[data-scheme='dark']`, not a class (`:22`) — guards read that name.
- **Spacing ramp, seven**: 0 / 2 / 4 / 6 / 8 / 12 / 16 px (`:34-40`).
- **Row ramp, six**: head 40, control 32, pick 26, body 22, colhead 20, grid 18 (`:44-49`).
- **Type ramp**: micro 9/12/500, legal 10/14/500, label 11/14, body 12/16, strong
  12/16/600, title 14/18/600, stat 16/20/600, stat-lg 24/28/600, display 32/36/600
  (`:53-78`). Weights 400/500/600 only (`:80-82`).
- **Fonts**: one family. `--font-sans` is Pretendard first (`:88-89`); `--font-mono` is
  `ui-monospace` and is for machine identifiers only (`:87`, `:222-225`). The written
  reason (`:84-87`, `DESIGN.md:485`) is that a second family means two baselines and two
  metrics, so a column width measured at the format maximum stops fitting.
- **Geometry**: radius control 4 / panel 6; stroke ramp hair 1 / line 2 / dot 3 kept
  separate from spacing ("간격은 비움, 이건 그음"); rail 88; topbar 48 (`:93-100`).
- **Surfaces and ink, light**: bg `#f2f2f2`, card `#ffffff`, surface-2 `#eeeeee`,
  surface-3 `#dfe9f1`, control `#eeeeee`, fg `#0d2240`, fg-secondary `#404040`,
  fg-muted `#7f7f7f`, hairline `#d9d9d9`, line-strong `#acaca9`, popover `#ffffff`,
  scrim `rgb(0 0 0 / 20%)` (`:104-117`). The hairline token is deliberately **not**
  `--color-line` — that string is a guard-banned word (`:112-113`).
- **Surfaces and ink, dark** (`:159-180`): bg `#011927`, card `#012a41`, surface-2
  `#023346`, surface-3 `#023841`, control `#023346`, fg `#ffffff`, fg-secondary
  `#c0d4e5`, fg-muted `#84888e`, hairline `#0f4258`, line-strong `#1c5a70`, popover
  `#012a41`, scrim `rgb(0 0 0 / 55%)`.
- **Brand, structure only** (`:119-130`, `:173-180`): navy `#012a41` / navy-deep
  `#011927` as surfaces, midblue `#025785` (dark `#78a3c6`), gold `#9b702a` /
  gold-fill `#9c6e02` / gold-wash (dark gold `#b3872d`), teal `#067e92`
  (dark `#4fb3c4`), sky `#78a3c6`, steel `#477ea3`. Brand colour is forbidden on numbers
  (`:12-14`) because a brand blue and a "down" blue on one screen cannot be told apart.
- **Series colours, eight** (`:134-141`), chosen not to collide with direction colours.
- **Chart dimensions** (`:144-154`), including `--chart-hit: 12px` — a radius, because
  24 px diameter is the minimum target.
- Base layer: `body { word-break: keep-all }` set once at the root (`:200-211`),
  `.sr-tnum`/`.sr-num` tabular numerals, `.sr-a11y-only` (clip, never `display:none`),
  `:focus-visible` outline 2 px gold (`:241-244`), one table style block (`:250-292`) with
  no zebra striping, and `.sr-axis` for SVG text.

### 4.2 `apps/web/theme/direction.css` — up/down, the only place

- Light: `--sr-up: #a81926`, `--sr-down: #0f51b5`, `--sr-ref: #9b702a` (`:22-26`).
- Dark: `--sr-up: #ee8b94`, `--sr-down: #80adf5`, `--sr-ref: #b3872d` (`:28-32`).
- US convention `[data-conv='us']`: light `#07663d` / `#ab1a28`, dark `#3cc085` /
  `#f68d95` (`:35-42`) — colour only changes, glyph and sign rules do not.
- `--sr-surface` is defined in exactly two places, base and `[aria-current]` (`:45-50`).
- Tints are 11 % `color-mix` onto `--sr-surface`, never `transparent`, because you cannot
  measure contrast against an unknown underlay (`:4-7`, `:63-72`).
- The header records the measurement: inherited `#de2b39`/`#2171eb` fails 21 of 24 cells
  on the Argus light ground `#F2F2F2` (worst 3.25); the desk -10 pt pair fails 9; the
  adopted pair is the least-desaturated one that passes **without touching any surface**,
  worst 4.62 (`:9-14`).

### 4.3 `apps/web/theme/motion.css`

- Three durations: fast 120 ms, base 220 ms, **exit 160 ms — exit is shorter than
  entrance** (`:12-14`).
- **One curve**: `--ease-out: cubic-bezier(0.32, 0.72, 0, 1)` (`:15`).
- Press is a single element selector, `button:active { transform: scale(0.97) }` (`:19-21`).
- `prefers-reduced-motion` is handled in **two layers** (`:23-39`): a blanket
  `0.01ms !important`, plus the tokens themselves dropped to `0.01ms`. Not `0s`, because
  at exactly zero `transitionend` never fires and cleanup code never finishes.

### 4.4 Contrast thresholds — `tools/contrast_grid.py`

- `AA = 4.5` for every gated cell (`:97`); `TINT_PCT = 11` mirrors `direction.css`;
  `PICK_PCT = 5` mirrors the `aria-current` mix (`:28`).
- **Gate vs report are kept apart** (`:18-23`): the gate is {bg, card} x {normal, picked},
  because that is where a direction-coloured number can sit. `surface-2`/`surface-3` are
  reported only. The stated discipline: do not mix a gate with a reference, just as you do
  not mix "zero" with "not measured yet".
- **Self-test runs first** (`:129-145`, `:150-153`): white-to-black must equal 21.000 and
  a 50 % black/white mix must land on `#808080`, or the numbers below are not to be
  trusted. The comment notes an sRGB 0-1 vs 0-255 misread recurred three times.
- Verified this session, untouched: exit 0, self-test 21.000/1.000/`#808080`, four
  candidates pass 8/8, adopted "E: desk-12 + dark mid (card unchanged)".

---

## 5. Existing web frontend

**Inside `02_apps/argus`: none.** `apps/web` holds three CSS files and no application.

**The four sibling frontends are all the same stack** (read from their `package.json`):

| App | Stack | Role | Argus plan |
|---|---|---|---|
| `sauron-v2` (= rateslab) | Next **15.4.8**, React **19.1.2**, lightweight-charts 5.2 | the big one: backend 60 modules + 56 routes, frontend `src/`, 126 guard files / 2,145 checks, CDP measure harness | backend absorbed into `apps/api/legacy`; guards and harness ported |
| `kbond-web` | Next 15.4.8, React 19.1.2, lightweight-charts 5.2 | live quote screens over kbond `:8301` | 12 client-side calculations replicated verbatim (`DESIGN.md:369-370`) |
| `desk` | Next 15.4.8, React 19.1.2 | canon carrier: `guards/` 9, `theme/direction.css` origin | guards ported (2 as-is, 5 aliased, 2 rewritten) |
| `sauron-v3` | Next 15.4.8, React 19.1.2, lightweight-charts 5.2 | CDS experiment; `docs/{selftest,plant,widths}` planted-defect tooling | plants and `widths.mjs` ported |
| `ops-board` | Python, no `package.json` | status board; `collect_status.py`, 6 independent functions, no import side effects | read from cached `status.json` (`DESIGN.md:379`) |

None of these has an auth layer. `DESIGN.md:22` records the owner's decision #3 verbatim:
**"인증 — 지금은 안 만든다"** (authentication: not building it now), and `DESIGN.md:288`
depends on that absence — with no auth, the browser attaches straight to `:8301` with one
allowed origin.

**Is any of them the natural console behind this login?** The natural console is Argus's
own `apps/web`, whose shell and 21 screens are fully specified
(`DESIGN.md:71`, `:381-403`, `:152`) and entirely unbuilt. So:

- `/app` in this landing project is a **shell only**: one panel per real Argus module,
  each naming the module, its one-line purpose and its source path. No data, real or fake.
- When `apps/web` is built, `/app` should hand off to it rather than grow into it.
- The login gate added here is **scoped to `landing/`** and does not contradict decision
  #3, which is about the desk screens and the `:8301` origin allowlist. Recorded in
  `DECISION.md`.

### 5.1 The 9 top tabs / 21 screens, with their sources

Verbatim structure from `DESIGN.md:381-403` (20 rows) plus the screen `DESIGN.md:152`
adds ("리서치 › 주간", making 21):

today/today, today/status-board, market/moves, market/flow, curve/curve, curve/surface,
macro/dashboard, macro/transmission, quotes/feed, quotes/instrument, quotes/credit,
tools/rv-screener, tools/mr-momentum, tools/backtest-sim, tools/cash-ticket,
strategy/board, strategy/paper, calendar, research/archive, research/mpc,
research/weekly.

---

## 6. Gaps — what the suggested landing copy claims that the code does not support

| Suggested copy | Verdict | Evidence |
|---|---|---|
| "global systematic macro" | **False as a label.** Argus is a KRW FICC desk tool; global data is context for a Korean book | `CLAUDE.md:3`, `DESIGN.md:12`; lanes are `ktb\|msb\|nhb\|cr\|muni` (`DESIGN.md:363`) |
| "engine" that acts | **No execution, no order path, no sizing engine.** Writes are explicitly denied; the paper book is GET-only | `DESIGN.md:397` (`DESK_DENY` on the write seat), `DESIGN.md:400` ("GET 만"), `DESIGN.md:48` ("`/v2` 에 POST — 읽기만") |
| "Macro, engineered." (H1) | Overstates twice: scope (macro vs KRW FICC) and nature (engine vs console) | as above; replaced in `DECISION.md` |
| Five-layer pipeline (Data / Signals / Regime / Portfolio / Risk and Execution) | **Portfolio and Execution have no implementation.** Regime exists only as a label and a lane | `DESIGN.md:443` (regime is a one-word label), `:397`, `:400` |
| Three-step Observe / **Decide** / Verify | The middle step as "sizing/risk/decision" is not implemented; Argus is decision *support* | `DESIGN.md:397`, `:400`; no sizing module in the plan |
| Any performance figure (returns, Sharpe, AUM, drawdown, team size, clients) | **Nothing of the kind exists in the repo.** Not rendered anywhere | whole-repo read; `landing/scripts/compute-scale.mjs` only emits counts it derives from files |
| "Breadth" as a principle | Not reflected. The repo's reflected principles are provenance, one-place-for-every-value, and falsification | `CLAUDE.md:30-41`, `DESIGN.md:450` (rule 2), `:492-493` |
| Live/real numbers on `/app` | Would be fabricated. There is no API to call and no dataset in this repo | sections 0 and 1 |
| "21 screens" as a live capability | True as a **specified** IA, false as shipped software. Stated as specified, not shipped | `DESIGN.md:152`, `:381-403`; repo has no routes |
| 4 header links, one per section | Kept, but section names changed with the narrative | `DECISION.md` |
| Manrope / no monospace | A deliberate divergence from canon (Pretendard), justified for an English marketing surface | `globals.css:84-90`, recorded in `DECISION.md` |

**Also worth recording as a gap in the other direction** — things the code supports that
generic macro-fund copy would miss, and which the landing now uses instead: the
three-way split of "no data / source down / not computed yet"
(`DESIGN.md:450` rule 2), the as-of band on every card (rule 1), the pre-registration
state machine that no surveyed product implements as first-class UI (rule 7), and the
byte-diff acceptance criterion for absorbed code (`CLAUDE.md:40`).
