# VERIFY — every command and its result

Run from `02_apps/argus/landing` on 2026-11-02. Windows 11, PowerShell 5.1,
Node v24.18.0, npm 11.16.0, Python 3.13.13.

Summary: **all six steps pass.** The verification order below is the order it was
run in, and every number in it is copied from the terminal, not remembered.

---

## 1. `npm run lint`

```
$ npx eslint .
EXIT=0
```

Three findings were fixed on the way there, all real:

- `eslint.config.mjs` exported an anonymous array (`import/no-anonymous-default-export`).
- `scripts/check-contrast.mjs` imported `join` and never used it.
- `tests/auth.spec.ts` used `module` as a loop variable, which
  `@next/next/no-assign-module-variable` rejects. Renamed to `entry`.

One more, worth recording because the guard caught its own author: the
`no-restricted-syntax` block that bans a monospace family and `truncate` was
first written to apply globally, and its own message strings matched it. It is
now scoped to `src/**`, and the comment in the file says why - the Playwright
test whose job is to assert the banned word is absent must not be linted for
containing it.

## 2. `npm run typecheck`

```
$ npx tsc --noEmit
EXIT=0
```

`strict: true` plus `noUncheckedIndexedAccess`, `noUnusedLocals`,
`noUnusedParameters`, `noFallthroughCasesInSwitch`.

## 3. `node scripts/check-contrast.mjs`

```
EXIT=0
```

Self-test first, as `tools/contrast_grid.py` does, because the canon records
that an sRGB 0-1 versus 0-255 misread recurred three times:

```
0  self-test
   OK   white to black = 21.000 (expected 21)
   OK   a colour against itself = 1.000 (expected 1)
   OK   symmetry = 0.000 (expected 0)
   OK   50% black on white = #808080 (expected ~#808080)
```

Then 38 gated pairs, 0 failing:

```
   38 gated pairs, 0 failing. Worst gated ratio 3.06 (control edge on hover surface).
PASS
```

Notable rows:

| pair | ratio | gate |
|---|---|---|
| body copy `#c0d4e5` on ground `#011927` | 11.79 | 4.5 |
| label 11px `#78a3c6` on ground | 6.71 | 4.5 |
| accent label 11px `#b3872d` on ground | 5.49 | 4.5 |
| login notice 11px on raised `#012a41` | 5.57 | 4.5 |
| console state chip 11px on elevated `#023346` | 5.02 | 4.5 |
| control edge `#477ea3` on ground / raised / elevated | 4.09 / 3.39 / 3.06 | 3.0 |
| focus ring `#b3872d` on ground / raised | 5.49 / 4.56 | 3.0 |
| heatmap legend dot, up `#3cc085` / down `#f68d95` on ground | 7.76 / 7.83 | 3.0 |

**The hero copy is measured through the board, not against the page.** The
backdrop is a live treemap, so the gate builds the worst case - ground, then the
brightest tile the board can produce, then the scrim on top - and measures every
hero element against that:

```
   ok   text  #78a3c6 on #0a3336   5.03 >= 4.5   hero label 11px over the board
   ok   large #ffffff on #0a3336  13.46 >= 3.0   H1 over the board
   ok   ui    #477ea3 on #0a3336   3.11 >= 3.0   hero button edge over the board
```

That last row is why the scrim is a token rather than a number typed into a
component. At the first value tried, 62%, it measured **2.99:1 against the 3:1 a
control boundary needs** - one hundredth under, invisible to the eye, and the
gate refused the build. 64% clears by 0.03 and 66% by 0.11, so 66% it is.

Six pairs are **reported and not gated**, each with its reason printed beside
it - the gate and the report are kept apart, the same discipline
`contrast_grid.py` applies:

```
   .    #1c6652 on #011927   2.63   treemap tile, up, strongest - aria-hidden illustration, carries no text
   .    #724e5a on #011927   2.52   treemap tile, down, strongest - aria-hidden illustration, carries no text
   .    #0f4258 on #011927   1.66   section divider - decoration: divides, identifies nothing
   .    #0f4258 on #012a41   1.38   divider on a panel - decoration: divides, identifies nothing
   .    #1c5a70 on #011927   2.35   heavier divider - decoration: divides, identifies nothing
   .    #0f4258 on #011927   1.66   disabled control edge - WCAG 1.4.11 exempts inactive components
```

### 3a. The repo's own contrast tool, run unmodified

`tools/contrast_grid.py` was executed read-only and not edited. It writes no
files. Output, abridged:

```
$ python tools/contrast_grid.py
EXIT=0
0 self-test
  OK  white<->black = 21.000 (expected 21.0)
  OK  same colour = 1.000 (expected 1.0)
  OK  color-mix 50% black/white = #808080 (expected ~#808080)
...
verdict
  x  v3   (passed on the CDS white ground) - 21 failures
  x  desk (-10pt, re-measured over tint) - 9 failures
  x  desk-12 - 2 failures
  v  A: desk-12 + lighter dark - 8/8 pass
  x  B: desk-12 + darker dark card - 2 failures
  x  C: desk original + darker dark card - 6 failures
  v  D: desk-12 + mid dark + darker card - 8/8 pass
  v  E: desk-12 + mid dark (card unchanged) - 8/8 pass
  x  US desk original - 9 failures
  v  US lowered - 8/8 pass

adopted: E: desk-12 + mid dark (card unchanged)   (4 candidates pass)
  --sr-up   light #a81926   dark #ee8b94
  --sr-down light #0f51b5   dark #80adf5
  no surface overrides - the owner's palette table as given
```

**It cannot be pointed at this project's palette without editing it** - `BASE`,
`EXTRA` and `CANDIDATES` are module constants and `run()` iterates them. So it
was also **imported** read-only and its `ratio()` and `mix_srgb()` were reused to
measure the landing palette. That measurement is what chose two tokens:

```
ink                   bg #011927      card #012a41    surf2 #023346
fg #ffffff            17.95           14.91           13.42
fg-sec #c0d4e5        11.79           9.79            8.81
fg-muted #84888e       5.04            4.18            3.77     <- fails on a panel
sky #78a3c6            6.71            5.57            5.02     <- used instead
gold #b3872d           5.49            4.56            4.10
line-strong #1c5a70    2.35            1.95            1.76     <- would fail as a control edge
steel #477ea3          4.09            3.39            3.06     <- used instead
```

So tertiary text is `--color-sky` rather than the canon's dark `--color-fg-muted`,
and control edges are `--color-steel` rather than `--color-line-strong`. Both
replacements are canon colours: choosing a different one beat inventing one.

**One side effect, caused by me, found and undone.** Importing the module made
Python write `tools/__pycache__/contrast_grid.cpython-313.pyc` (created
11:19:33, matching my first import). That is a write outside `landing/`. It was
removed, `tools/contrast_grid.py` was confirmed byte-identical to its baseline
hash, and the import was re-run with `PYTHONDONTWRITEBYTECODE=1`, which produces
the same numbers and leaves no cache. The prescription for next time is that
environment variable, set before the import rather than after.

## 4. `npm run build`

```
EXIT=0
Route (app)                                 Size  First Load JS
┌ ○ /                                    63.6 kB         167 kB
├ ○ /_not-found                            991 B         101 kB
├ ƒ /api/auth/[...nextauth]                122 B        99.8 kB
├ ƒ /app                                   161 B         103 kB
├ ○ /icon.svg                                0 B            0 B
└ ƒ /login                               2.44 kB         105 kB
+ First Load JS shared by all            99.7 kB
ƒ Middleware                             86.1 kB
```

`/` is prerendered static, as it should be. Two build-time notes:

- **A warning that stays**: `next-auth` pulls `jose`, whose
  `deflate.js` references `DecompressionStream`, which the Edge runtime does not
  provide. It is reached only for compressed JWE, which this app never produces -
  the session is a plain signed JWT. The build succeeds and the gate works; the
  warning is upstream and not silenced here, because silencing a warning you did
  not fix is how the next one gets missed.
- **A warning that was fixed**: Next walked up the tree looking for a lockfile,
  found `C:\Users\<user>\package-lock.json` and selected the user's home
  directory as the file-tracing root. `outputFileTracingRoot: process.cwd()` in
  `next.config.ts` points it at this project instead. The stray lockfile was left
  alone - it is not mine.

## 5. Playwright

```
$ npx playwright test
20 passed (1.2m)
EXIT=0
```

| # | Test | Covers |
|---|---|---|
| 1 | landing renders the hero and every section | H1 text, top strip, all four spec cells, the five numbered sections, all three principles, all four engine stages, all six coverage rows, all four standards, the mechanism paragraph, the no-advice sentence, the copyright |
| 2 | every Launch Console control points at /login | asserts the href of every match, then clicks one |
| 3 | renders only figures derived from the repo | each `scale.json` label is on the page, and no `[N]` placeholder is ever in a figure slot |
| 3a | the hero treemap shows names and marks but never a figure | every cell is empty of text, all 12 instrument labels are present, the "illustrative / not live data" caption is present, and the legend names both directions so colour is not the only carrier |
| 3b | direction colour appears only in the heatmap | walks every element outside `.hm` and asserts none uses `--up` or `--down` as its text colour - the canon restricts those to a change value |
| 4 | no element uses a monospace font family | computed `fontFamily` of **every** element on the page, and asserts the family in use contains Manrope |
| 5 | labels do not use wide letter-spacing | computed `letterSpacing / fontSize` of every `.label` is <= 0.0601 |
| 6 | robots noindex is present | the meta tag on `/` and `/login`, plus the `X-Robots-Tag` response header |
| 7 | robots.txt disallows everything | `User-agent: *` and `Disallow: /` |
| 8 | `/app` without a session redirects to /login with next | `/login?next=%2Fapp` |
| 9 | a nested `/app` path keeps where it was going | `/login?next=%2Fapp%2Fanything` |
| 10 | the login notice names the administrator address | the authorized-users sentence, the monitoring sentence, "Access requests:", the forgot-password link |
| 11 | a wrong password shows an error and stays on /login | the error node, and the URL |
| 12 | an unknown email is refused the same way | identical message, so the form does not enumerate users |
| 12a | a failed attempt keeps the email and drops the password | the address is repopulated, the password field is empty - the password is never sent back to the browser |
| 13 | the test user signs in and the console lists the real modules | reaches `/app`, finds all ten panels and their source paths, counts the "in repo" chips against the generated `present` flags, and checks noindex on the protected route |
| 14 | redirects back to where it was going after signing in | `/app/tools` survives the round trip |
| 15 | signing out closes the console again | and `/app` refuses afterwards |
| 16 | reduced motion: content is present without animating | effective opacity up the ancestor chain is exactly 1 for a target far below the fold, for the hero, for all four stages, and the count-up shows the true figure |
| 17 | phone 390px: no horizontal scroll and the nav works | `scrollWidth <= innerWidth`, the menu button is >= 44px, the panel opens, a section link works, and still no overflow afterwards |

Three notes on how these tests are built, because each one came from a failure:

- **Test 16 does not use `toBeVisible`.** An element at opacity 0 still has a
  bounding box and still reports as visible, so a visibility assertion would have
  passed on a page where nothing could be seen. It computes the effective opacity
  up the ancestor chain instead.
- **Test 17 measures real overflow.** `overflow-x: hidden` was removed from
  `body`, because hiding the overflow would also hide it from the thing measuring
  it. The comment in `globals.css` says so.
- **Test 11 targets `#login-error`, not `getByRole('alert')`.** The role selector
  resolved to two nodes - the error paragraph and the live region around it - and
  the strict-mode violation read as "no error shown".

### Three defects were planted, and the checks went red

The canon's rule is that green proves nothing until a check has been shown to
fail (`CLAUDE.md:41`). Each defect was inserted, the relevant check was run, and
the file was restored from a backup taken first.

| Planted | Check | Result |
|---|---|---|
| `--accent: #b3872d` to `#5a4415` | `scripts/check-contrast.mjs` | **red**, exit 1, five named failures: `accent label 11px 1.94, needs 4.5`, focus ring on ground 1.94, on raised 1.61, step marker 1.94, wordmark dot 1.94 |
| `font-family: ui-monospace, Consolas, monospace` added to `.label` | test 4 | **red**: `Expected length: 0, Received length: 47` |
| the `[data-reveal]` reduced-motion rule deleted | test 16 | **red**: `Expected: 1, Received: 0` |

After restoring all three: typecheck 0, lint 0, contrast PASS, build 0, 17
passed.

### One planted defect that did NOT go red, and what that revealed

A fourth defect was planted: `middleware.ts` matcher changed from
`['/app', '/app/:path*']` to `['/nothing-here']`. **Test 8 still passed.** The
reason is that `/app/page.tsx` checks the session itself, so the second lock
caught it - defence in depth working as designed, and a test that cannot tell the
two locks apart.

Test 9 is the one that can, and it went red:

```
a nested /app path keeps where it was going
  Expected pattern: /\/login\?next=%2Fapp%2Fanything$/
  Received string:  "http://127.0.0.1:3100/app/anything"
```

`/app/anything` is not a route, so without the middleware it is a 404 rather
than a redirect. Recorded because it is the useful kind of finding: the suite was
not weaker than it looked, but one of its tests was, and only planting a defect
said which.

## 5a. Then I looked at it, and found what the tests could not

All 17 tests were green before this step. Screenshots at 1440px, 390px, `/login`
and `/app` found three real defects, one of them pervasive.

**1. Every custom class was beating every Tailwind utility.** `globals.css`
defined `.btn`, `.h1`, `.prose` and the rest outside any `@layer`. Unlayered CSS
outranks all layered rules, and Tailwind's utilities live in the `utilities`
layer - so:

- `.btn { display: inline-flex }` beat `md:hidden`, and the phone menu button was
  visible at 1440px, next to the desktop button it was supposed to replace.
- `.h1 { margin: 0 }` beat `mt-5`; `.h2` beat `mt-12`; `.h3` beat `mt-4`. Every
  headline sat flush against the paragraph under it.
- `.prose { font-size: 15px }` beat `text-[13px]` on every footnote, source path
  and legal line.

The page rendered, every assertion passed, and the typography was wrong in about
a dozen places. Fixed by moving the base rules into `@layer base` and the
component classes into `@layer components`; the reduced-motion block stays
unlayered on purpose, because it has to beat everything including inline styles.

**2. The scale figures read `0` while on screen.** `CountUp` used an inView
margin of `0px 0px -20% 0px`, so a figure sitting in the bottom fifth of the
viewport counted as "not in view", displayed the `0` it resets to, and waited.
A zero on this page is an invented number - the exact thing the brief forbids,
reached by a detail of an intersection margin. The margin is gone; in view now
means visible.

**3. The top strip clipped at 390px.** Fixed `h-[34px]` with two lines of
wrapped text in it. Now `min-h-[34px]` with vertical padding.

None of these would have been caught by the suite as written, and two of them
are the kind that a reader notices immediately. The canon's instruction to look
at it before finishing earned its place again.

### A fourth thing, found the same way

After re-running `npm run build` while the dev server was up, the dev server
started serving `__webpack_modules__[moduleId] is not a function` on every page.
`next build` and `next dev` share the `.next` directory, and building underneath
a running dev server invalidates its chunks. Fixed by stopping dev, deleting
`.next`, and starting dev again - which is the canon's own note that a dev
server's output goes stale silently and the directory should be deleted before
re-measuring. **Do not run `npm run build` while `npm run dev` is up.**

## 5b. A second look, after the dev server was restarted

Three more defects, all found by looking at the pages the first pass had not
screenshotted - `/login`, Philosophy, Access and the footer.

**1. A failed sign-in wiped the email.** Mistype the password and you lost the
address too, on a page people reach when something is already going wrong. The
action now returns the email with the error and the field is repopulated. The
password is not returned and not echoed.

**2. The login panel sat hard left on a 1280px screen**, with two thirds of the
viewport empty beside it. Centred.

**3. `(c) 2026 Argus` rendered as `(C) 2026 ARGUS`.** The footer used `.label`,
which carries `text-transform: uppercase`. The brief specifies that string
exactly, so the copyright line no longer uses the label class.

### The fix for (1) broke the login form, and only the end-to-end test said so

Returning the state object meant exporting it, and `actions.ts` carries
`'use server'`. **A `'use server'` file may export async functions and nothing
else.** Exporting a plain object from it type-checked clean and built clean, then
failed at request time:

```
[WebServer]  ⨯ Error: A "use server" file can only export async functions, found object.
  5 failed, 12 passed
```

`tsc` said 0, `eslint` said 0, `next build` said 0. Five Playwright tests said
no. The state type and its initial value now live in `src/app/login/state.ts`,
and `actions.ts` exports exactly one async function.

### A fourth planted defect - and the plant that was not planted

A test was added for the new behaviour ("a failed attempt keeps the email and
drops the password"), so it had to be shown capable of failing. Removing
`defaultValue={state.email}` turns it red:

```
  x  a failed attempt keeps the email and drops the password
     Error: expect(locator).toHaveValue(expected) failed
```

**The first attempt at that proof was worthless, and the check that was supposed
to confirm the plant is what failed.** The script removed the attribute and then
asked whether the file still contained the string `defaultValue` - which it did,
because the *comment* above the attribute explains what `defaultValue` is for.
The plant reported itself as not applied, the script ran the test anyway, and the
test passed - a green that meant nothing at all.

Two things came out of it, both already written in this repo's rules:

- **Point a source check at the code, not at the file.** The assertion now
  matches `defaultValue={state.email}`, the actual expression, not a word that
  also appears in prose.
- **Confirm the defect is in before trusting the colour.** The script now prints
  whether the plant actually landed and refuses to run the test if it did not.
  The first run printed `defaultValue 제거됨: False` and carried on regardless,
  which is the same failure as reading a green suite without asking what it ran.

## 6. Nothing outside `landing/` changed

`02_apps/argus` **is not a git repository** - `git rev-parse` fails, and
`.gitattributes` is staged ahead of `git init`. So the check is a SHA-256 and
mtime snapshot of all ten pre-existing files, taken at 11:19:00 before the first
write, compared afterwards:

```
tracked files outside landing/: 32   baseline: 10

same      .gitattributes
same      .mcp.json
same      .npmrc
same      CLAUDE.md
same      apps\web\app\globals.css
same      apps\web\theme\direction.css
same      apps\web\theme\motion.css
same      tools\contrast_grid.py
CHANGED   DESIGN.md
CHANGED   pnpm-workspace.yaml
NEW       .gitignore, package.json, pnpm-lock.yaml, node_modules/
NEW       .claude\settings.json, .claude\hooks\token_drift.py, .claude\rules\{backend,frontend,windows}.md
NEW       apps\web\AGENTS.md, next-env.d.ts, next.config.ts, package.json,
          postcss.config.mjs, tsconfig.json, app\layout.tsx, app\page.tsx,
          app\fonts\PretendardVariable.woff2, measure\shot.py, measure\out\*.png
NEW       tools\verify_plan.py
```

**Every file I had any reason to touch is byte-identical**: all three canon token
files, `CLAUDE.md`, `tools/contrast_grid.py`, and the three dotfiles.

The changed and new entries are the **concurrent session's** work, not mine. I
never opened any of them for writing, and they carry that session's fingerprint:
`tools/verify_plan.py` is the checker `CLAUDE.md:15` already promised,
`.claude/{rules,hooks}` is the layout `DESIGN.md:239-255` specifies, and
`apps/web` now has a Pretendard font file and a `measure/` harness - the stack
`DESIGN.md` plans and the opposite of this project's Manrope-only surface.

One entry was mine and has been undone:
`tools/__pycache__/contrast_grid.cpython-313.pyc`, written by Python when I
imported the contrast helper. Removed; see step 3a.

**Final state outside `landing/`: no modification attributable to this work.**

---

## What was checked that the brief did not ask for

- **Open redirect.** `next` arrives in a query string, so `src/lib/next-param.ts`
  accepts only a same-site absolute path and rejects `//host`, `/\host`, and
  anything with a newline. Tests 8, 9 and 14 exercise the accepted shape.
- **User enumeration.** An unknown email is compared against a decoy hash so it
  costs the same time as a known one, and test 12 asserts the message is
  identical either way.
- **Control-boundary contrast**, not just text contrast. WCAG 1.4.11 wants 3:1
  for a control edge; the canon's `--color-line-strong` measures 2.35 on the
  ground and would have failed, which is why the edge is `--color-steel`.
- **The no-JavaScript case.** Entrance states are server-rendered as inline
  styles, so without a script they would stay at opacity 0. A `<noscript>` style
  pins `[data-reveal]` and `[data-draw]`, the same selectors the reduced-motion
  rule uses.

## Known limitations, stated rather than hidden

- The Playwright suite runs one browser, Chromium, on one machine. No Firefox or
  WebKit run, no real device.
- Lighthouse was not run. The build is static for `/`, carries no video, no
  WebGL, and no library beyond the agreed stack, but that is an argument, not a
  score.
- The `jose` / `DecompressionStream` edge warning in step 4 is upstream and
  still present.
- The contrast gate asserts the pairs listed in `scripts/check-contrast.mjs`.
  That list is maintained by hand alongside the components: if a component starts
  using a new ink-on-surface pair and nobody adds it, the gate will not notice.
  It is a declared list, not a sweep of the rendered page - the honest framing is
  that it checks the palette, while test 4 and test 5 check the page.

---

## Final run, 2026-11-02, after the handover was written

Re-run in full because writing `HANDOVER.md` edited two source files -- the
direction comment in `globals.css` and the `themeColor` comment in `layout.tsx`
-- and a suite that passed before an edit has not passed after it.

| Command | Result |
|---|---|
| `npx tsc --noEmit` | rc 0 |
| `npx eslint .` | rc 0 |
| `node scripts/check-contrast.mjs` | PASS -- 38 gated pairs, 0 failing, worst 3.29; 3 reported-not-gated with reasons printed |
| `npm run build` | 7/7 static pages, middleware 86.1 kB |
| `npx playwright test` | 20 passed |
| `node scripts/verify-handover.mjs` | 15/15 |

Live server, confirmed by content rather than by status code -- a bare 200 is
also what somebody else's app on the same port returns:

```
GET /            200, noindex present, headline present
GET /robots.txt  User-agent: * / Disallow: /
GET /app         307 -> /login?next=%2Fapp
GET /login       200
```

### Planted defects for the handover checker

The canon's rule is that a check which has never gone red is a finding, not a
reassurance. Each was reverted immediately after.

| Plant | Result |
|---|---|
| `themeColor` changed to `#123456` | red -- "themeColor against --ground: expected #00193c, found #123456" |
| one Paperlogy weight renamed away | red -- "woff2 weights: expected 4, found 3" |
| the gon trigram deleted from the flag | red -- "trigrams: expected 4, found 3" |
| Playwright `PORT` changed to 3101 | red -- "the Playwright port: expected 3100, found 3101" |
| `--port 3300` pinned into the `dev` script | red -- "the dev script no longer takes the default port" |

Two checks went red on their own, before anything was planted, which is the
whole reason the checker exists:

- **The canon had been rewritten the same day.** The check was written against
  `--sr-up: #a81926` and failed, because another session had renamed the tokens
  to `--sr-good` / `--sr-bad`, deleted `[data-conv]`, and moved the meaning from
  "did the number rise" to "is this good for us", on an owner ruling. Section 2
  of `HANDOVER.md` asserted the opposite until this failed.
- **A hex literal had escaped the token file.** `layout.tsx` carried `#00193c`
  for `themeColor`. Build-time metadata cannot read a CSS variable, so the
  duplicate stays -- but it is now declared as the single exception and asserted
  to equal `--ground`.

### Two pieces of output that look like failures and are not

- `npx playwright test` prints `[auth][error] CredentialsSignin` with a stack,
  three times, and passes. That is Auth.js logging a rejected sign-in, and three
  tests reject one deliberately.
- The `jose` / `DecompressionStream` edge warning, unchanged and still upstream.

### One claim this document deliberately does not make

`HANDOVER.md` used to say the landing runs on 3300 because `apps/web` holds
3000. That stopped being true: the console moved to 3177 and `CLAUDE.md` now
reserves 3000 and 3100 for this directory. The fix was not to write 3177 down
here -- it would go stale the same way -- but to drop the console's port from
the prose, point the reader at the file that owns it, and have the checker
assert only this project's own two ports.
