# Argus — STATE (2026-11-05)

What actually runs, where the data comes from, and what each screen is. Measured, not planned.
Update every session. One page.

> ⚠ **`CLAUDE.md` "배치" is wrong today.** It lists `apps/api` (FastAPI), `apps/live` (kbond),
> and `packages/` (argus-db, argus-adapters). **None of those directories exist.** The repo is
> `apps/web` + `landing` + `side` + `tools` only. The acceptance criterion "byte-diff 0 between
> `:8200` legacy and `:8210` Argus" therefore refers to code that was never written. Fix that
> line when the backend lane starts; until then there is **no Argus backend**.

---

## 1. Stack and processes

| What | Where | Port | Runs how | State |
|---|---|---|---|---|
| Argus web (dev) | `apps/web`, Next 16.4.3 App Router, pnpm 11 | **3177** | `pnpm dev`, started by hand | **up** (pid 16204) |
| Argus web (prod) | same, `ARGUS_DIST=.next-prod` | 3178 | task `Argus-web-prod` | **task Disabled** (pre-existing; not ours) |
| Legacy Sauron v2 API | `02_apps/sauron-v2`, `uvicorn app.main:app` | **8200** | started by hand | **up** (pid 12264) |
| kbond live book | `02_apps/kbond`, `uvicorn kbond_api:app` | **8301** | started by hand | **up** (pid 14092) |
| Argus backend | — | 8210 | — | **does not exist** |
| landing site | `landing/` | 3000 / 3100 | separate session | down |

Scheduled tasks (Windows Task Scheduler), Argus only — `scripts/register_dump_tasks.ps1`:

| Task | Time | Args | State |
|---|---|---|---|
| `Argus-dump-morning` | 08:45 | `--write --morning` | Ready |
| `Argus-dump-sql` | 16:10 | `--write --kind sql` | Ready |
| `Argus-dump-evening` | 22:45 | `--write` | Ready |
| `Argus-web-prod` | — | — | Disabled (was already) |

Neighbours that touch Argus data: `imx-*` (15 tasks, Telegram brief and research; `imx-bot`
and `imx-research` are **Running**), `KBondDailyUpdate`, `SauronMorningBake`.
**Disable the three `Argus-dump-*` while taking a snapshot, re-enable after; log both times.**

Tooling: vitest (979 tests, 42 files), biome (repo-wide red is almost all `.next` output),
Playwright via Python (`apps/web/measure/*.py`), `pnpm measure` → `measure/all.py`.

---

## 2. Data flow

One shape: **read-only source → Python dump job → JSON in `apps/web/public/data/` → screen.**
Nothing writes back. 23 dump files, 22 jobs, order fixed in `scripts/dump_all.py` (`STEPS`).

| Source kind | Source | Dump job | Output | Consumer screen |
|---|---|---|---|---|
| bbg | `bbg_data.timeseries`, `store_clean/cboe.parquet` | `dump_today` | `today_snapshot.json` | `today/home` |
| http | `today_snapshot` + `:8200 /api/universe` | `dump_today_card` | `today_cards/<date>.json` | `today/home` |
| parquet | `store_clean` fed/bls/bok + `03_data/collect/out/*.csv` | `dump_calendar` | `calendar.json` | `cal/events` |
| parquet | `store_clean` bok/fed/treasury | `dump_calendar_tab` | `calendar_tab.json` | `cal/auction` |
| parquet | `store_clean` cftc_cot, nyfed_pd | `dump_flow_offshore` | `flow_offshore.json` | `flow/offshore` |
| parquet | `store_clean` all + bok-mpc features | `dump_macro_core` | `macro_core.json` | `macro/dash` |
| parquet | fred, bis_eer, krx_fut, krw-crs | `dump_macro_fx` | `macro_fx.json` | `fx/fx` |
| sqlite | `02_apps/imx-brief/data/research.db` (read-only) | `dump_news` | `news.json` | `news/live` |
| http | `:8200` surface3d, dv01, universe | `dump_risk` | `risk.json` | `risk/paper` |
| http | `:8200` surface3d (levels only) → PCA computed locally (`dump_risk_factor.py::pca`) | `dump_risk_factor` | `risk_factor.json` | `risk/loss` |
| bbg | `bbg_data.timeseries` all + fed_calendar + 금통위 ledger | `dump_macro_bbg` | `macro_bbg.json` | `macro/global` |
| bbg | timeseries + bis_cbpol + oecd_vintage + `econ_gmd.json` | `dump_macro_econ` | `macro_econ.json` | `macro/global`, ECON |
| bbg | FX, commodities, effective FX + fred + `gdp.json` | `dump_fx_bbg` | `fx_bbg.json` | `fx/fx`, `fx/commodity` |
| sql | `<dbname>.credit_matrix` | `dump_credit_curve` | `credit_curve.json` | `curve/credit` |
| sql | timeseries (금리-한국) + credit_matrix | `dump_curve_hist` | `curve_hist.json` | `curve/curve`, spreads, vol |
| sql | `DB_FI.국고통안_주체별순매수` | `dump_flow_daily` | `flow_daily.json` | `flow/daily` |
| sql | `infomax.국고통_당일대차*`, ktb_lending_balance | `dump_flow_lending` | `flow_lending.json` | `flow/holdings` |
| sql | `infomax.국고통_*_잔고수량` (9 tables) | `dump_flow_holdings` | `flow_holdings.json` | `flow/holdings` |
| sql | `investor_intra`, `check_fut_investor_30s` | `dump_flow_intraday` | `flow_intraday.json` | `flow/intraday` |
| sql | `infomax.intraday_{ktb,lktb}_m_price` + `:8200` FUT-KTB*-IY | `dump_brief_intraday` | `brief_intraday.json` | `today/*` |
| sql | `infomax.daily_ktb_price`/`positions` + pandas_ta + `:8200` mr/history | `dump_scan_ta` | `scan_ta.json` | `scan/ta` |
| sql | `infomax_API.금투협_체결호가` + `bond_basic_info` (largest job, 1500 s cap) | `dump_fills` | `fills.json` | `quotes/fills` |
| **live** | kbond `:8301 /api/view` | **none — read at request time** | — | `quotes/feed`, `quotes/bonds` |

No dump job of their own: `econ_gmd.json` and `gdp.json` are **inputs** that `dump_macro_econ` and `dump_fx_bbg` read (and `dump_all` knows about). They are checked in, not refreshed on a schedule.

★ Dumps are **not the same day**: `curve_hist` and `macro_bbg` 11-04, `risk` and `fx_bbg` 11-03,
`credit_curve` 11-02 (credit is **structurally one day late** — its range ends yesterday).
So "one as-of per screen" is only true for a screen that reads one file; Home reads five.
★ Dumps **overwrite**; there is no append-by-date history yet (C1 wants append).

---

## 3. Where the calculation lives

| Screen group | Calculation | Note |
|---|---|---|
| `today/*`, `home/*`, `curve/*`, `flow/*`, `cal/*`, `macro/*`, `fx/*`, `news/*`, `scan/*` | **frontend** — `apps/web/lib/*.ts` reads the JSON and computes | DTS widening, sigma20/250, btc_z, z-scores, Bull/Bear rules all live here |
| `risk/loss`, `risk/paper` | **mixed** — surface3d (levels) comes from legacy `:8200` at dump time; PCA itself is computed **locally** by `scripts/dump_risk_factor.py::pca` (numpy), not by `:8200`. `:8200` only serves levels via `/api/surface3d` | the only place a backend computes today |
| `quotes/feed`, `quotes/bonds` | **mixed, live** — kbond `:8301` computes, frontend formats at request time | no dump; see §5 |
| `quotes/fills` | frontend (`fills.json`) | |

⇒ C1 ("calculation in the backend, frontend only renders") is **not started**. Staged by owner
decision: registry first, calculations move later.

---

## 4. Screens — 35 (not 34)

`lib/ia.ts` is the route canon: 13 top-level × **35** leaves. All 35 return 200.

⚠ **The Session-1 baselines cover 34.** `risk/paper` was missing because the harness route list
was **typed by hand** from truncated `check_routes.py` output. Fix: derive the list from
`lib/ia.ts`. Until the top-up lands, `diag/numbers_base*.json` and `diag/text_guard_base.json`
have **no row for `risk/paper`**.

| Status | Count | Routes |
|---|---|---|
| **old** (pre-rebuild; all of them) | 35 | `home/now` · `today/{home,status}` · `curve/{curve,rates,spreads,credit,vol}` · `scan/{rv,ta,screener,backtest}` · `risk/{loss,paper}` · `quotes/{feed,bonds,fills}` · `flow/{intraday,daily,holdings,offshore}` · `cal/{events,auction,policy}` · `macro/{dash,global,mpc}` · `fx/{fx,basis,commodity}` · `news/{live,sentiment,archive}` · `equities/soon` · `ai/soon` |
| migrated to the new path | **0** | — |
| half-built | 2 | `equities/soon`, `ai/soon` — placeholders by design ("아직" ≠ "없음") |

Redirect-only routes kept on purpose (307, not in nav): `curve/change`, `credit/ladder`,
`credit/curve`, `credit/issuer`. `tools/check_routes.py` still reports these four as a **fault**;
it needs to be taught they are intended.

Last known use: unknown — **nothing records screen use.** "Panel cuts" (owner decision 9) needs
evidence of use, and that evidence does not exist yet. Decide how to collect it before proposing cuts.

Known slow route: `quotes/bonds` **~42 s** to first byte (measured 42.7 s, 41.0 s);
`quotes/feed` 3.8 s. `check_routes.py` flags >2 s. Owner: do not fix, profile once, leave to the
Quotes lane.

---

## 5. Branches vs main

| Branch | Commits | What |
|---|---|---|
| `master` | 3 | stops at `9f9c838` "커브 섹션 Step 0 — 자료 진단" |
| `ui/curve-section` | 11 | curve section, 28 guards, plant pearls (`45af0b7`) |
| **`ui/interface-foundation`** | **12** | ← **current.** interface harnesses + rebuild session 1 (`6fc237c`) |
| `side/fia-gate` | 19 | unrelated research lane (FIA gate) |

**No remote.** Nothing is pushed anywhere; `master` is 9 commits behind the working branch.
Owner has not asked for a merge. ⇒ anyone reading `master` sees a repo from before the curve
section existed.

---

## 6. Telegram brief (07:30) and shared code

| | |
|---|---|
| Lives in | `02_apps/imx-brief` — **a separate tree, not this repo** (`brief/`, `research/`, `tools/`, `data/`, `out/`) |
| Runs by | tasks `imx-brief-main`, `imx-brief-retry`, `imx-lunch`, `imx-global`, `imx-policy`, … (15 `imx-*` tasks; `imx-bot` and `imx-research` are long-running) |
| Shared with Argus **today** | **one direction, one file**: `dump_news.py` reads `imx-brief/data/research.db` (SQLite, read-only) and writes `news.json`. Nothing else is shared |
| Shared code | **none.** No Python package, no registry, no formatter is common. The brief computes its own numbers |
| Target (C1) | web app and brief read the **same registry** — not started |

⚠ So "same meaning, same look, everywhere" currently **cannot hold across the brief**: it has its
own labels, decimals, and direction rules. Session-2 registry is in `apps/web/lib`, which the
brief cannot import. Decide the sharing mechanism (published package vs. generated JSON) before
the brief is held to the registry.

---

## 6a. `public/data` has a writer we do not control

[OWNER 2026-11-05] 「Note in STATE.md that the 11:19 write came from outside the scheduler.
`dumpId` now catches it, but the data directory has a writer we do not control.」

Measured on 2026-11-05 from `apps/web/scripts/logs/dump_all.launch.log`, which records
**every** invocation of `dump_all.py`:

```
2026-11-05 08:45:00  --write --morning     22 steps, 0 failed   (done 08:48:04)
2026-11-05 16:10:00  --write --kind sql     9 steps, 0 failed   (done 16:12:18)
```

That is **all** of them. Yet file mtimes show three more write events:

| when | files | by |
|---|---|---|
| **11:19** | `calendar_tab` `flow_offshore` `fx_bbg` `macro_bbg` `macro_core` `macro_fx` `news` `risk_factor` `today_snapshot` (9) | **not `dump_all`** |
| **15:31** | `econ_gmd` | **not `dump_all`** |
| **15:34** | `calendar` `macro_econ` | **not `dump_all`** |

The individual `scripts/dump_*.py` can be run directly, so another session or a person did
this. **That is legitimate** — but it means:

- The data directory **is not owned by the schedule.** Disabling the three `Argus-dump-*`
  tasks does **not** freeze `public/data`. `tools/dumps.py::paused()` buys less than it
  looks like it buys.
- The 11:19 write is what invalidated `numbers_base1` and made ten screens read as diffs.
  **`dumpId` now catches that class** (`measure/dumpid.py`) — the comparison refuses rather
  than reporting moved screens — but catching is not preventing.
- ⇒ A session that takes a baseline should **re-check `dumpId` after measuring**, not only
  before. Pausing the scheduler is a courtesy, not a guarantee.

### The `0x40010004` on 11-04 16:10 — resolved, nothing is short

`Argus-dump-sql`'s last result before today was `1073807364` (`0x40010004`). It was **not a
SQL failure**: two steps hit their timeouts (`credit_curve` 600s, `curve_hist` 900s) and
then the process itself died at 16:43:20 with
`OSError: [WinError 233] 파이프의 다른 끝에 프로세스가 없습니다` while printing — the headless
`conhost` pipe went away under it.

**It was repaired the same night**: the 11-04 22:45 full run wrote 21/21 ok. Good data is
continuous from **2026-11-04 22:47**. Today's two runs are both clean, so no measurement
taken today rests on an incomplete file.

⚠ The timeouts are worth watching: `credit_curve` and `curve_hist` took **615s / 919s** on
11-04 16:10 against limits of 600 / 900, and **1.9s / 4.6s** the same night at 22:45. The
afternoon slot competes with something.

## 6b. Reproducibility of the baselines — **two of three are not baselines**

[OWNER 2026-11-05 1a] 「Run the numbers measure twice back to back on an unchanged tree.
If the diff is not zero, 18,620 is not a baseline either: say so in STATE.md and stop.」

Measured, same tree, nothing changed between the runs (2026-11-05, dev server freshly
restarted, dumps paused):

| baseline | runs | result |
|---|---|---|
| **numbers** (`measure/numbers.py`) | 2 back to back | ⛔ **not reproducible** — 3 of 35 screens differ |
| **text guard** (`measure/text_guard.py`) | 2 (earlier today) | ⛔ **not reproducible** — 6 of 105 cells differ |
| **brief** (`tools/brief_snapshot.py`) | 2 back to back | ✅ **reproducible** — 197 numbers, character for character |

The three unstable screens are the same family both times:

```
quotes/bonds  1,010 → 994     (live K-Bond tape)
quotes/feed   1,628 → 1,491   (live feed)
today/home      215 →   215   but [11] '48' → '49'   (the clock, to the second)
```

⇒ **`numbers_base.json`'s 18,620 is not a baseline.** Neither is the text guard's 1,585.
Until the live inputs are pinned, **both tools report findings, not baselines**, and a
diff against them cannot distinguish "my change moved a number" from "the clock moved".

### What this does and does not invalidate

- **Does not invalidate the Curve slice claim.** All five curve routes are
  character-identical across both runs (91 / 157 / 245 / 195 / 143) and matched
  `numbers_base1` earlier. The parity statement for `52f6dfd` stands — it was made over
  routes that are in the stable 32.
- **Does invalidate any whole-repo number.** "18,620" and "1,585" are run-dependent
  totals; quoting either as a fixed baseline is wrong.
- The brief is fine and **stays a baseline** — it reads that day's shipped `.txt`, so
  there is nothing live in it.

### Why the dump stamp was not enough

`dumpId` binds a baseline to the data and `codeId` to the rendering rules. Neither covers
**the clock and the socket**: the same dump and the same code still render differently one
minute apart. A third pin is needed — *the live inputs* — and that is work, not a flag
(see [OWNER 1b]: animation off, intraday/fx frozen to the screen's own as-of, wait on
document-ready + fonts-ready, assert the webfont loaded).

## 7. Plan vs reality — assumptions STATE.md disproved

[OWNER 2026-11-05 decision 5] Keep this list, and keep it updated. Every row is something a
spec or a doc asserted and measurement did not support. **An assumption that survives
measurement is not listed here** — this is the disproved list, not a risk register.

| # | What the plan assumed | What is true | Where it was written | Consequence |
|---|---|---|---|---|
| 1 | `apps/api` (FastAPI), `apps/live`, `packages/` exist | **None exist.** Repo is `apps/web` + `landing` + `side` + `tools` | `CLAUDE.md` 배치 (now rewritten; old text in `docs/DECISIONS.md`) | "There is no Argus backend" had to become an owner decision (no backend this phase; one data-access entry instead) |
| 2 | Acceptance = `:8200` legacy vs `:8210` Argus byte-diff 0 | `:8210` **has never run**; `apps/api/legacy/` does not exist | `CLAUDE.md` (deleted) | Acceptance is now **snapshot parity** (values exact, rendered diffs only by registered rule) |
| 3 | Calculation lives in a backend | Calculation lives in **`apps/web/lib/*.ts`** for 31 of 35 screens | C1 of the carried decisions | C1 staged: registry first, calc move is its own milestone |
| 4 | The baseline covers every screen | It covered **34 of 35** — `risk/paper` was missing | Session-1 handover | Harness route list was hand-typed; now derived from `lib/ia.ts` |
| 5 | The web app and the brief can share a registry | The brief is a **separate Python tree** with **its own registry** (`brief/metrics.py::build_registry_from_rows`), and its decimals are **source-dependent**: UST 10Y prints `{:.3f}%` from the NY-bond article but `{:.2f}%` from the treasury.gov fallback | C1 "same registry" | Registry data moved to language-neutral JSON + `tools/registry.py`. **The brief's registry stays for now** — retiring it is Session 6, and it may only switch after an item-by-item comparison of old vs new output on identical input rows (197 items in `diag/brief_base.json`), every diff explained by a registered rule change. Fields it decides alone, series it covers, and the retirement procedure are written up in `docs/DECISIONS.md` so Session 6 does not rediscover them |
| 6 | `pnpm measure` runs the harnesses | It pointed at a **missing file** (`measure/measure.mjs`) for days while `CLAUDE.md` listed it as a finishing step | `CLAUDE.md` | Rewired to `measure/all.py`; the finishing line now also names `pnpm verify` |
| 7 | `tools/contrast_grid.py` measures the live palette | It measured a **hardcoded candidate pair** (`#a81926`/`#0f51b5`) on **surfaces the app does not have**, and returned 0 | its own docstring | Rewritten to read `direction.css` + `globals.css`; proven with 3 planted defects |
| 8 | `pnpm verify` is a usable gate | `verify_plan.py` items 07·08 have been **red since the curve section** (`ea101d4`) — `.cv-root` re-declares row heights and radii | `CLAUDE.md` finishing line | Recorded as a **known red**; the token step redefines both ramps and should clear it |
| 9 | `tools/check_routes.py` reports faults | It reports the **four intentional 307 redirects** as a fault | its own output | Must be taught the four; not done yet |
| 10 | Screen use is known | **Nothing records screen use** | owner decision 9 (panel cuts need evidence of use) | Panel cuts cannot be proposed on evidence until something records it |
| 11 | Dumps are same-day | They are **not** — 11-02 to 11-04 across five files; credit is **structurally one day late** | A1④ "one as-of per screen" | "One as-of per screen" only holds for a screen reading one file; Home reads five |
| 12 | Dumps append history | They **overwrite** | C1 "appended by date, never overwritten" | Append-by-date is not built |
| 13 | A guard that is green is a guard that works | Six false-positive classes in the text guard alone; `plant.py` silently SKIPped absent anchors | — | Plant machinery now fails on absent anchors (rc 4) and hash-verifies restores; aiming rule written into `plant.py` |
| 14 | A baseline is a file; comparing two files is enough | A baseline is **a file plus the dump it came from**. `numbers_base1` (10:24) was compared against a run taken after the 11:19 dump and **10 screens moved** — they read as "the token step changed the screens" and a human had to sort real from not. Getting it right was luck: the change under test did not move numbers. | Session-2 practice | Every baseline now carries `_dump` (sha256 over `public/data/*.json` contents — **not** `generated`, which stayed 08:45 while files were rewritten, and **not** mtime, which moves on identical bytes). The comparison **refuses** a foreign or missing stamp with rc 2 "묵은 기준선 — 다시 떠라" instead of printing diffs. The brief binds to its own day folder, not the web dumps |
| 15 | The registry has 62 series, so screens are covered | The Curve screen asks for `20Y/30Y/50Y` and **none of the three existed**. Found by eye, on one screen, while writing the mapping | Session-2 registry inventory | `tools/check_registry_coverage.py` reads every registry-aware file under `app/`+`components/` and fails naming **screen and id**. In the gate. Scope grows as screens migrate — and it returns rc 2, not green, if it finds **zero** call sites (0 must never read as a pass) |
| 16 | `pnpm lint` works | There was **no biome config**, so `biome check .` reported **156,958 errors** across 2,453 files (biome defaults to tabs+semicolons; this repo is 2-space, no semicolons). The command had never been usable, and running `biome --write` under those defaults reformatted 1,540 lines of two test files into one commit before being reverted | `package.json` since the repo began | `biome.jsonc`: formatter **off**, a rule set the repo already passes. 0 errors, 36 warnings. ⛔ never run `--write` repo-wide |
| 17 | One delta shape | **Two.** `prim/Delta` follows C3 (sign + fill); `DeltaCell` is still unsigned + arrow glyph. Both are green under their own tests, so nothing breaks and the old shape quietly spreads | C3 vs the 11-02 two-axis rule | Per-file ratchet (`guards/delta-shape-allowance.json`, 32 files / 133 cells) with the same four rules as the calc-import one. Must be empty when the four are unified; a non-empty list after `delta-unified` fails the build |

⚠ **How to use this table.** Before writing "the plan says X", check whether X is row 1-17.
If it is, the plan is wrong until re-measured — and the measurement, not the plan, is what a
new session should build on.
