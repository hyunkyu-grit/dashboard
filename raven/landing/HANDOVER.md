> **This document describes the old landing page, removed in PASS 2 (2026-11-24). The current source of truth is `RENAME.md` at the repo root.**

# HANDOVER — landing to `apps/web`

For whoever builds the Argus console. Self-contained: you should not need to ask
this session anything. Numbers in this file are checked by
`node scripts/verify-handover.mjs`, which is step 0 below.

---

## 0. First thing you do

```powershell
cd 02_apps\argus\landing
node scripts\verify-handover.mjs
```

It compares the facts this document is responsible for against the files on
disk. **If it disagrees with the prose, the files are right and this file is
stale.** It does not fix anything - a checker that edits the thing it checks can
make it agree by being wrong.

Its precondition: `npm install` has run in `landing/`. It does not need a server.

---

## 1. What exists

A private front door at `02_apps/argus/landing/`, entirely separate from the
console you are building. Three routes:

| Route | Access | What it is |
|---|---|---|
| `/` | public, static | the landing page |
| `/login` | public | email + password against a local allowlist |
| `/app` | signed in | a shell listing the platform's components, no data |

Run it:

```powershell
cd 02_apps\argus\landing
npm install
npm run dev
```

**Ports.** `npm run dev` takes 3000 and `npm run test:e2e` takes 3100, so the
two can run at once. Both of those are this project's, and the checker asserts
them.

Which port *your* console uses is not this document's fact to state - it would
go stale and you would believe it. `02_apps/argus/CLAUDE.md` is the authority,
and it already reserves 3000 and 3100 for this directory. That reservation
exists because the two sessions collided on 2026-11-02: each assumed the other
port range was free and they knocked over each other's dev server. Read that
file before you bind anything.

Verification, all of which must pass before anything ships:

```powershell
npm run typecheck     # tsc --noEmit, strict + noUncheckedIndexedAccess
npm run lint          # ESLint flat config
npm run contrast      # the contrast gate, exit 0 or 1
npm run build
npm run test:e2e      # Playwright - needs `npm run build` first
```

**Do not run `npm run build` while `npm run dev` is up.** They share `.next` and
the dev server starts serving `__webpack_modules__[moduleId] is not a function`.
Stop dev, delete `.next`, rebuild.

---

## 2. The one thing to get right

**This surface and your console are two different products, and the differences
are deliberate.** The fastest way to damage the console is to copy the landing's
palette or typeface into it because they look finished.

| | landing | `apps/web` console |
|---|---|---|
| Palette | navy measured off an external reference site | **the Argus canon**, `apps/web/app/globals.css` |
| Typeface | Paperlogy, self-hosted | **Pretendard SR**, as the canon requires |
| Accent | blue `#4d8fea` | **gold**, the canon's single point colour |
| Scheme | dark only | light default, `[data-scheme='dark']` for dark |
| Numbers | **none are permitted** unless derived from the repo | real figures are the entire point |
| Green / red pair | same hex as the canon, **different meaning** | `--sr-good` / `--sr-bad`, per the owner ruling |

**The last row is the one that will bite, and this document was wrong about it
until the checker said so.** It originally told you the canon used a Korean
convention - red up, blue down - and that the landing had borrowed a
`[data-conv='us']` block. Both statements were true when written and false by
the time they were read, because the canon was rewritten the same day:

- **[OWNER 2026-11-02]** *"우리한테 좋은 건 초록색, 나쁜 건 빨간색"*.
- `--sr-up` / `--sr-down` became **`--sr-good` / `--sr-bad`**. The old names lied
  once the meaning moved: a token called `up` holding green reads as "up is
  green", and on a rates screen a rise is red.
- **`[data-conv]` was deleted.** There is no convention switch any more. Good is
  always green.
- The glyph does **not** flip with it. A 3bp fall shows a **green ↘** - the
  arrow tracks the number, the colour tracks the position. The canon is explicit
  that this divergence is the design, not a defect.

What that means for you practically: read `apps/web/theme/direction.css` and
`.claude/rules/frontend.md` before you colour a single cell, and use `DeltaCell`
with an explicit `good` - `good='down'` for rates, `good='up'` for prices and net
buying, `good='none'` for z-scores and curve slopes, which get no colour at all.

The landing's `--up` / `--down` hold the **identical hex** to the canon's dark
`--sr-good` / `--sr-bad` (the checker asserts this), but they mean "the value
rose / fell" on an abstract decorative board with no position behind it. Do not
map one onto the other because the colours match.

The landing never wrote to a canon file. The edits above are another session's,
made for the owner, and the landing's copy of those two values simply followed.

---

## 3. What is worth taking

Four things generalise. Everything else is specific to a marketing page.

**The contrast gate** (`scripts/check-contrast.mjs`). It reads hex values out of
the token file, self-tests the instrument before believing it, and keeps a
*gated* list separate from a *reported* list with the exemption reason printed
beside each. It caught a control edge at 2.99:1 against a 3:1 threshold - one
hundredth under, invisible by eye. Your console has far more ink-on-surface
pairs than this page does, and `contrast_grid.py` only measures direction
colours.

**The drawn marks** (`src/components/marks.tsx`). Flags for KR, US, DE, JP, GB,
EU and commodity glyphs for oil, gold, copper, gas - all SVG, no image files, no
icon font, no CDN. The global curve screens will want these. The Korean flag is
built to specification: taegeuk on the 33.69-degree tilt, four trigrams on the
diagonals. Flag colours deliberately live in that file and **not** in the token
file, so nobody can reach for "that red from the Korean flag" as a UI colour.

**The status-from-filesystem pattern** (`scripts/compute-scale.mjs`). The
console's component list carries a `present` flag read by `fs.existsSync` at
build time rather than maintained by hand, so the page cannot claim software
that is not there. Your status board has the same problem at a larger scale.

**Two hard-won notes on motion**, both in code comments:

- `Reveal.tsx` - `useReducedMotion()` captures its value with `useState` at
  first render, so a server/client branch on it produces markup React hydrates
  badly: the entrance state is inlined as `style="opacity:0"`, both sides render
  the same element type and class, and React leaves the stale attribute on.
  Content stayed invisible with reduced motion on. Branch in CSS, not in JS.
- `EngineStory.tsx` - animate `transform: scaleX()`, never `width`. Same for the
  sticky header: animating its height relayouts the document on every frame of a
  scroll, so the content scales instead.

---

## 4. What not to take

- **The hero treemap.** It carries 55 tiles and zero figures, which is right for
  a page that must not invent numbers and wrong for a console whose job is to
  show them. 11 of those tiles are marked `sourced: false` - instruments with no
  feed behind them yet, there as mock-ups at the owner's instruction. Search
  that flag if you ever want the list.
- **The "no numbers" rule itself.** It is the landing's central constraint and
  the exact inverse of yours.
- **Lenis.** It is here because the brief asked for it. The reference site this
  page follows uses native scroll, and a console with a hijacked scroll is worse
  than one without.

---

## 5. Where the decisions are written down

| File | What it holds |
|---|---|
| `DISCOVERY.md` | read-only audit of what Argus actually was at the time: ten files, a canon and a plan, no running system. Section 6 lists copy that was removed for having nothing behind it |
| `DECISION.md` | the narrative choice and why, the token mapping, every divergence from the canon with its reason |
| `VERIFY.md` | each verification command and its result, the planted defects that proved the checks can fail, and the ones that could not be made to fail |

`DISCOVERY.md` is the piece most likely to save you time. It maps all 21 console
screens to their upstreams, lists which lanes are stale and by how long, and
records the five integration risks with prescriptions - all read out of
`DESIGN.md` and the five sibling apps rather than reasoned about.

---

## 6. Known limits, stated rather than buried

- **Playwright runs one browser.** Chromium, one machine. No Firefox, no WebKit,
  no real device.
- **Lighthouse was never run.** The page is static, carries no video, no WebGL
  and no library beyond the agreed stack - that is an argument, not a score.
- **One check has never fired.** `landing.spec.ts` asserts that the headline's
  mask is not left mid-animation under reduced motion. Four separate defects
  were planted and it passed every time, because Motion disables transform
  animations outright in that mode and nothing downstream can move the line. It
  is kept as regression cover and labelled in place. Per the canon, a check that
  has never gone red is a finding, not a reassurance.
- **The contrast gate asserts a hand-maintained list of pairs.** If a component
  starts using an ink-on-surface combination nobody adds to
  `scripts/check-contrast.mjs`, the gate will not notice. It checks the palette;
  the Playwright tests check the page.
- **The Playwright run prints `[auth][error] CredentialsSignin` with a stack,
  three times, and passes.** That is the library's own log for a rejected
  sign-in, and three tests reject one on purpose. It looks like a failure in the
  output and is not one. Left unsilenced for the same reason as the warning
  below.
- **`next-auth` emits an edge-runtime warning** about `DecompressionStream` via
  `jose`. Reached only for compressed JWE, which this app never produces. Not
  silenced, because silencing a warning you did not fix is how the next one gets
  missed.

---

## 7. The gate, if you ever want it

Local only: no external provider, no database, no network. Credentials are
bcrypt hashes in `ARGUS_USERS` in `.env.local`, which is git-ignored; only
`.env.example` is committable. `npm run create-user` mints an entry, reads the
password without echo and prints only the hash.

**One trap, and it cost real time.** Next reads `.env.local` through `@next/env`,
which runs dotenv-expand: unescaped, `$2b$12$...` is read as three variable
references and substituted away. The hash arrives 36 characters instead of 60,
`bcrypt.compare` returns false for the correct password, and the form says "not
authorized" - true, and useless. **Escape every `$` as `\$`.** `create-user`
emits the escaped form and `src/auth.ts` checks the shape and names this cause if
it ever sees a malformed hash.

`AUTH_URL` is deliberately unset. With it pinned to a port, Auth.js reshapes the
request URL inside the middleware wrapper and the gate redirected to a different
application that happened to be listening there. `trustHost: true` reads the host
from the request instead.

The owner's decision #3 in `DESIGN.md` - *인증은 지금은 안 만든다* - is about the
desk screens and the `:8301` origin allowlist, and this gate does not change it.
It guards this project's `/app` shell and adds no dependency to `apps/web`,
`apps/api` or `apps/live`. If `/app` should be open, deleting `src/middleware.ts`
and `src/auth.ts` is the whole change.

---

## 8. Open, for the owner

- **Commodities** are the only `planned` row in OUR MARKETS. The broker route is
  identified and the terms are not settled; the row says so rather than implying
  coverage.
- **11 treemap tiles have no source** (`sourced: false`): the FX crosses, DXY,
  and the commodity block. The owner asked for them as mock-ups and said he
  would wire them later.
- **Legal pages are placeholders.** `Terms of use`, `Privacy notice` and
  `Disclosures` point at `#`, and the footer says so in as many words.
- **`ARGUS_ADMIN_EMAIL`** currently resolves to `admin@argus.local`. If it is
  unset the login page prints the literal `[ADMIN EMAIL]` rather than inventing
  an address.
