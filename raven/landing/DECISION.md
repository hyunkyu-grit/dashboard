> **This document describes the old landing page, removed in PASS 2 (2026-11-24). The current source of truth is `RENAME.md` at the repo root.**

# DECISION — narrative, sections, tokens, and every judgment call

Written after `DISCOVERY.md`, before any code. Nothing here was asked of the owner; each
call is recorded with its reason so it can be reversed by reading one row.

---

## 1. Narrative: option **C**

**Chosen: C — a four-stage story, named after what Argus does: Collect / Watch /
Research / Verify.**

### Why not A, why not B

- **B (Data / Signals / Regime / Portfolio / Risk and Execution) is false.** Two of the
  five layers have no implementation and no plan. Writes are denied at the API seat
  (`DESIGN.md:397`, `DESK_DENY`), the paper book is GET-only (`DESIGN.md:400`), and
  `CLAUDE.md:48` says plainly: `/v2` 에 POST — 읽기만 (no POST to `/v2`, read only).
  There is no sizing module, no order path, no broker. "Regime" exists as a one-word
  label on a card (`DESIGN.md:443`) and as a research lane, not as a layer.
- **A (Observe / Decide / Verify) is false in its middle step.** A's middle is
  "sizing / risk / decision". Argus produces decision *support* — screens, monitors,
  briefs, screeners, a paper book — and stops there.
- **C is true and it is also the more informative shape.** Collapsing to three steps
  would force Research and Watch into one box, and that box holds the single largest body
  of existing code: the 60 absorbed modules behind `mr/*`, `momentum/*`, `rv/*`,
  `backtest`, `scenario`, `paper` (`DESIGN.md:395-400`). Hiding it to win a tidier
  three-beat rhythm would misdescribe the system.

### The three strongest reasons, in order

1. **Execution does not exist, so no story may imply it.** Four stages let the
   penultimate stage be "Research" (hypothesis, test, pre-registered verdict) instead of
   "Decide/Portfolio", which would imply a book being traded.
2. **Verification is the stage with code already in the repo.** `tools/contrast_grid.py`
   is the only program checked in, and `CLAUDE.md:41` makes "a new check must first go red
   against a planted defect; green proves nothing" an operating rule. A story that ends on
   Verify describes this repo accurately; one that ends on Execute describes a different
   product.
3. **Each of the four stages maps to files, not to ambition.** Collect →
   `03_data/collect/*` on a clock; Watch → the live tunnel and the screen/source map
   (`DESIGN.md:381-403`); Research → the absorbed routes and the pre-registration
   discipline (`DESIGN.md:493`); Verify → guards, the CDP measure harness, byte-diff
   acceptance (`DESIGN.md:107-114`).

### Stage names, and what each is allowed to claim

| Stage | Claim on the page | Backing |
|---|---|---|
| **Collect** | 29 sources on a schedule, written to a ledger that keeps raw bytes and a run log beside the parquet | `DESIGN.md:529` |
| **Watch** | screens that carry an as-of, a live quote feed tunnelled from the in-memory book, and a status board that distinguishes "no data" from "source down" from "not computed yet" | `DESIGN.md:356`, `:379`, `:450` rules 1-2 |
| **Research** | relative value, mean reversion, momentum, carry and roll, flow, curve work; tested, pre-registered, and judged on a stated date | `DESIGN.md:395-400`, `:493` |
| **Verify** | guards that must go red against a planted defect, surfaces measured at three widths in both colour schemes, and absorbed code accepted only at byte-diff zero | `CLAUDE.md:40-41`, `DESIGN.md:107-114` |

### Hero label and H1 changed

- Label `GLOBAL SYSTEMATIC MACRO` → **`KRW FICC DESK PLATFORM`**. Argus is a Korean rates
  and credit desk tool (`CLAUDE.md:3`); global series are context for a Korean book
  (`DISCOVERY.md` §3). Keeping the original label would be the single biggest untruth on
  the page.
- H1 `Macro, engineered.` → **`One desk. One screen.`** Two reasons: scope (macro is one
  of nine tabs, not the subject) and nature (the artefact is a console that consolidates
  five tools, not an engine that acts). `DESIGN.md:12` frames the whole project as a
  handover — five scattered tools becoming one site — and that is what the H1 now says.
- Sub-line is assembled only from `DISCOVERY.md` §3 coverage and §5.1 screen count.

---

## 2. Section plan (final)

0. **Top strip** — `RESTRICTED SYSTEM / AUTHORIZED USERS ONLY` left,
   `KRW FICC DESK PLATFORM` right.
1. **Sticky header** — ARGUS wordmark (concentric rings, a horizontal line through them,
   an accent centre dot), sub-label `SYSTEMATIC MACRO` → **`FICC DESK`** (same reason as
   the hero label), four links: Philosophy / The Engine → **The System** / Coverage /
   Standards, and an outlined `Launch Console` button to `/login`.
2. **Hero** — small label, H1 `One desk. One screen.`, one-sentence sub-line from
   coverage, buttons `Explore the System` (scrolls) and `Launch Console`.
3. **Spec strip**, four hairline cells — Asset classes / Signal families / Horizon /
   Coverage, values from `DISCOVERY.md` §3 only.
4. **01 / PHILOSOPHY** — one statement, three principles. Baseline Breadth / Discipline /
   Adaptation becomes **Provenance / Discipline / Falsification**:
   - *Breadth* is dropped: the book is Korean rates and credit, so breadth is not a thing
     the code does.
   - *Provenance* replaces it: every value carries a source and an as-of, and "none" is
     three different states (`DESIGN.md:450` rules 1-2, `:376` metrics registry).
   - *Discipline* is kept, and it is literal here: one place for every value, seven
     spacings, six row heights, no truncation ever (`CLAUDE.md:30-38`).
   - *Adaptation* → *Falsification*: the repo's actual third habit is to try to break its
     own checks before trusting them, and to pre-register a verdict date
     (`CLAUDE.md:41`, `DESIGN.md:493`).
5. **02 / THE SYSTEM** — the four-stage story, a short "The mechanism" paragraph, then up
   to three scale figures in large light numerals (section 3 below).
6. **03 / COVERAGE** — one row per real book, each with a one-line description and 2-4
   signal tags that exist in code. Titled COVERAGE rather than STRATEGIES because a
   strategy list implies positions being run.
7. **04 / RESEARCH STANDARDS** — numbered 01-04, all four real:
   01 Pre-registration (`DESIGN.md:493`), 02 Planted defects (`CLAUDE.md:41`),
   03 Byte-diff acceptance (`CLAUDE.md:40`, `DESIGN.md:107`), 04 Measured surfaces
   (`DESIGN.md:108`, `tools/contrast_grid.py`).
8. **05 / ACCESS** — "Restricted access." + one line + `Launch Console`.
9. **Footer** — legal link placeholders, authorized-users notice, the no-offer sentence,
   (c) 2026 Argus.

Removed or softened copy is listed in section 7.

---

## 3. Scale figures — computed, or absent

`scripts/compute-scale.mjs` reads the repo read-only and writes `src/data/scale.json`.
The page renders only what is in that file; an empty file renders nothing, and no
placeholder ever appears in big numerals.

| Figure | How it is obtained | Kind |
|---|---|---|
| Screens mapped to a source | count the table rows under `### Argus 20화면 → 출처` in `DESIGN.md` | **counted** |
| Data sources in the collect layer | the figure `DESIGN.md` states for the collect layer (`collect 29소스`), extracted by regex | **quoted from the repo** |
| Design tokens frozen in the canon | count distinct CSS custom properties declared in `apps/web/app/globals.css`, `apps/web/theme/direction.css`, `apps/web/theme/motion.css` | **counted** |

Each entry carries `label`, `value`, `source_path` and `method`, and the method string
says which of the two kinds it is, so a reader can tell a count from a quotation. The
script also writes `src/data/modules.json`, where the only generated field is
`present` — `fs.existsSync` against the real path — so the console cannot drift into
claiming that an unbuilt module exists. Names, purposes and paths in that file come from
`DISCOVERY.md` §1.

**Rejected figures**: markets covered, instruments, signals in a catalogue, series
ingested per day. None is derivable from this repo without inventing a denominator.

---

## 4. Design tokens: mapping to the existing Argus palette

The canon owns the values (`CLAUDE.md:30-31`: a number written in two places is
guaranteed to go stale in one of them). The landing is a separate, dark-only marketing
surface, so it needs its own token file — but it takes the **values** from the canon's
dark scheme rather than from the generic fallback palette offered in the brief.
`landing/src/app/globals.css` is that single source file, and every entry names its
origin in a comment.

| Landing token | Value | Canon origin |
|---|---|---|
| `--ground` | `#011927` | `globals.css:160` dark `--color-bg` (= `--color-navy-deep`) |
| `--raised` | `#012a41` | `globals.css:161` dark `--color-card` (= `--color-navy`) |
| `--elevated` | `#023346` | `globals.css:162` dark `--color-surface-2` |
| `--text` | `#ffffff` | `globals.css:165` dark `--color-fg` |
| `--body` | `#c0d4e5` | `globals.css:166` dark `--color-fg-secondary` |
| `--tertiary` | `#78a3c6` | `globals.css:129` `--color-sky` |
| `--hairline` | `#0f4258` | `globals.css:168` dark `--color-hairline` |
| `--hairline-strong` | `#1c5a70` | `globals.css:169` dark `--color-line-strong` |
| `--accent` | `#b3872d` | `globals.css:175` dark `--color-gold` |

**The generic fallback palette in the brief (`#050D18` / `#8FB8FF` and friends) is not
used.** The canon already covers a dark surface in three luminance steps, and the brief
says to prefer the existing palette when it does.

Three calls inside that mapping:

1. **Tertiary text is `--color-sky`, not the canon's dark `--color-fg-muted` (`#84888e`).**
   Measured with the repo's own `ratio()`: `#84888e` is 5.04 on ground but **4.18 on
   raised** and 3.77 on elevated — it fails AA the moment it sits on a panel. `#78a3c6`
   measures 6.71 / 5.57 / 5.02. Choosing a different canon colour beats inventing one.
2. **The accent is gold, not blue.** The canon states gold is the one point colour, used
   for selection, focus and a single callout (`globals.css:123`, `DESIGN.md:66`). It
   measures 5.49 on ground and 4.56 on raised, so it is legal as text on both; it is not
   used as text on elevated (4.10), only as 1-2 px marks there. A single
   `--accent` variable swaps it.
3. **Direction colour appears in exactly one place: the hero heatmap.** The canon
   restricts up/down to a change value; the heatmap cells are changes, so they qualify.
   Nothing else on the page uses them, and a Playwright test asserts that. The scale
   figures are rendered in `--text`, not in brand colour, because the canon forbids
   brand colour on numbers.

   **The pair is the canon's US convention, not its default.** Argus's own default is
   Korean - red up, **blue** down. The owner asked for red and green, which is the
   `[data-conv='us']` block that `direction.css` already defines, so no new hex was
   invented for it: `#3cc085` up, `#f68d95` down. To switch this surface to the desk's
   Korean convention, change those two values in `landing/src/app/globals.css`; the
   canon holds both pairs.

### The hero board

The hero backdrop is a FICC treemap in the shape a trading heatmap takes: sector
groups, tiles weighted against each other, a flag or a commodity mark on each,
and colour that keeps changing. One thing is deliberately missing, and it is the
only visible difference from the reference it is modelled on: **the tiles carry
no percentage.** Every heatmap of this kind prints a number in every tile; a
number here would be invented, and this page's single claim is that every figure
on it was counted or quoted out of the repository. A Playwright test asserts no
tile contains one.

Three consequences worth recording:

1. **Flag colours are not design tokens and are not in the token file.** They
   live in `src/components/marks.tsx`. A flag is a real-world identifier, like a
   ticker: the canon binds brand colour (structure only) and direction colour
   (changes only), and a national flag is neither. Keeping them out of
   `globals.css` means nobody can reach for "that red from the Korean flag" as a
   UI colour.
2. **Every mark is drawn, not fetched.** No image files, no icon font, no CDN -
   the page still makes no outbound request at all. The flags are simplified to
   a silhouette because at this size that is what reads: Korea keeps the taegeuk
   and loses the four trigrams, the US keeps seven stripes instead of thirteen.
3. **The scrim percentage is a token because the gate reads it.**
   `scripts/check-contrast.mjs` measures the hero copy through the chain ground
   to brightest tile to scrim, so the veil cannot be tuned in a component
   without the contrast check noticing. It caught the control edge at 2.99:1
   against 3:1 at the first value tried.

### Dimensions

The canon ramp (spacing 0-16, rows 18-40, type 9-32) is a **density ramp for 12 px desk
tables**. A marketing page needs a different one, and the canon's own rule for that case
is to derive it and leave the reason in a comment
(`DESIGN.md:484`: 벗어나야 하면 왜인지를 남긴다). So:

- Page max-width 1280 px; side padding 40 px, 16 px on phones (16 is on the canon spacing
  ramp; 40 is the canon's `--row-head`, reused as a horizontal step).
- Section padding 150 px desktop / 72 px phone — marketing ramp, declared in one place.
- H1 92 px desktop / 48 px phone, weight 600, letter-spacing -0.03 em. Canon's largest
  step is 32 px (`--text-display`), which exists for a stat tile, not a hero.
- Small uppercase labels: Manrope 600, 11 px, letter-spacing 0.055 em (brief's ceiling is
  0.06 em; canon's label step is also 11 px).
- Radius 2 px on controls (brief), against the canon's 4 px, because the brief forbids
  pills and asks for square or 2 px on this surface.
- Hairline dividers only. No shadow, no gradient, no card elevation — identical to canon
  rule 1 (`DESIGN.md:434`: layers come from luminance steps, not shadows).
- Motion reuses the canon's durations (120 / 220 / 160 ms) and its **single** curve
  `cubic-bezier(0.32, 0.72, 0, 1)`. The brief's one-time entrance timings (80 ms stagger,
  ~1.6 s curve draw) are longer than any canon duration on purpose: they are a page
  entrance, not UI feedback. Reduced motion is handled in the canon's two layers.

---

## 5. Divergences from the Argus canon, and why

| Canon rule | Landing does | Why |
|---|---|---|
| Font is Pretendard SR; `local()` forbidden; mono only for identifiers (`globals.css:84-90`) | **Manrope only, via `next/font/google`; no monospace at all** | Explicit instruction for this surface. The page is English marketing copy with no Korean text and no data tables, so Pretendard's reason for existing (one Korean/Latin family, tabular columns) does not apply here. The canon files are untouched, and `apps/web` still uses Pretendard |
| Lint and format with Biome 2.6 (`DESIGN.md:309`) | **ESLint 9 + `eslint-config-next`** | Explicit instruction. Scoped to `landing/`; nothing else in the repo is linted by it |
| Tests are Vitest + Playwright, guards in `guards/` | **Playwright only** | Nothing in `landing/` computes a number, so the guard suites have no target here. The contrast guard is reimplemented as `scripts/check-contrast.mjs` |
| Radius control 4 px | 2 px | brief |
| Dark is `[data-scheme='dark']`, light is default | Dark only, fixed, `color-scheme: dark` | It is a marketing surface. The console (`/app`) uses the same dark values, so the handoff to the real `apps/web` is a scheme match, not a repaint |
| Owner decision #3: authentication is not being built (`DESIGN.md:22`) | **A local credentials gate exists in `landing/`** | Decision #3 is about the desk screens and the `:8301` origin allowlist (`DESIGN.md:288` depends on no auth). This gate guards only the marketing project's `/app` shell and adds no dependency to `apps/web`, `apps/api` or `apps/live`. If the owner later wants `/app` unauthenticated, deleting `middleware.ts` and `src/auth.ts` is the whole change |
| pnpm workspace (`pnpm-workspace.yaml` globs `apps/web`, `packages/*`) | **npm, inside `landing/`** | `landing/` is deliberately outside both globs, so it cannot alter the workspace's lockfile or hoisting. The brief also specifies `npm run` commands |

---

## 6. Other judgment calls

- **"Do not modify anything outside `landing/`" is enforced by a hash baseline, not by
  git**, because `02_apps/argus` is not a git repository (`git rev-parse` fails). A
  SHA-256 + mtime snapshot of all 10 pre-existing files was taken before the first write
  and is re-checked in `VERIFY.md`. `tools/contrast_grid.py` is expected to change — a
  concurrent session owns it — so it is reported separately and attributed, not treated
  as my change.
- **The repo's contrast tool cannot be pointed at this palette without editing it**: its
  `BASE`, `EXTRA` and `CANDIDATES` are module constants and `run()` iterates them. So it
  is (a) executed unmodified and its output recorded, and (b) **imported** read-only by
  `scripts/measure-palette.py`, which reuses its `ratio()`/`mix_srgb()` on the landing
  palette. Importing it executes only constants and function definitions — `run()` is
  guarded by `__main__`. The gating check for CI is `scripts/check-contrast.mjs`, which
  parses the landing token file itself, so a Python toolchain is never required.
- **Next.js 15.4.8 and React 19.1.2 are pinned to the house versions** read from
  `sauron-v2`, `kbond-web`, `desk` and `sauron-v3`. `DESIGN.md:297` targets Next 16.4 for
  the eventual `apps/web`; a marketing page is the wrong place to take that risk, and
  `middleware.ts` is first-class in 15 (Next 16 renames it to `proxy.ts`).
- **Tailwind v4** matches the canon's direction (`globals.css:17` already uses
  `@import 'tailwindcss'` and `@theme`). The landing does **not** blank the default
  scales the way the canon does, because the marketing ramp is its own and is declared in
  one file.
- **`.env.local` is generated by me and git-ignored**; only `.env.example` is committable.
  `scripts/create-user.mjs` prints the `ARGUS_USERS` line to paste, never a password, and
  reads the password without echo.
- **The sub-label under the wordmark is `FICC DESK`, not `SYSTEMATIC MACRO`**, for the
  same reason as the hero label.
- **`/app` lists modules, including the ones that do not exist yet**, each marked by a
  generated `present` flag. Showing only the three that exist would misdescribe the
  system; showing all ten without marks would claim software that is not there.
