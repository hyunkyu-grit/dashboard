# Argus landing / login gate / console shell

The private front door for Argus. Three routes: a public static landing page, a
local credentials gate, and an "Engine Console" shell that lists the real Argus
modules and no data.

**Local only.** No deploy, no external auth provider, no paid service, no
analytics, no telemetry. Nothing on any route talks to a third party; the font is
inlined at build time, so the page makes no outbound request at all.

Everything in this project lives under `02_apps/argus/landing/`. Nothing outside
it was created, modified or formatted - see `VERIFY.md` step 6.

## Read these first

| File | What it is |
|---|---|
| `DISCOVERY.md` | What Argus actually is, read-only audit of the repo and the five tools it consolidates. Every claim on the landing page traces back to here |
| `DECISION.md` | The narrative choice (option C), the section plan, the token mapping, and every judgment call with its reason |
| `VERIFY.md` | Each verification command and its result, including the planted defects that prove the checks can fail |

## Setup

```powershell
cd 02_apps\argus\landing
npm install
npx playwright install chromium
Copy-Item .env.example .env.local
npm run create-user          # prompts, prints the ARGUS_USERS line to paste
npm run scale                # regenerates src/data/*.json from the repo
npm run dev
```

`.env.local` already exists on this machine with one local test user:

- **test user email: `desk.test@argus.local`**
- its password is in `.env.local` only, as `ARGUS_TEST_PASSWORD`, which is what
  the Playwright sign-in test reads. It was generated, never printed, and is not
  in any document.

`AUTH_SECRET` is generated. `ARGUS_ADMIN_EMAIL` is shown on the login notice; if
it is unset the page prints the literal placeholder `[ADMIN EMAIL]` rather than
inventing an address.

### One trap worth knowing before you edit `.env.local`

**Escape every `$` in a bcrypt hash as `\$`.** Next reads `.env.local` through
`@next/env`, which runs dotenv-expand: unescaped, `$2b$12$...` is read as three
variable references and substituted away. The hash then arrives 36 characters
instead of 60, `bcrypt.compare` returns false for the correct password, and the
form says "not on the allowlist" - which is true, and useless. `npm run
create-user` prints the escaped form for you, and `src/auth.ts` checks the shape
and names this cause if it ever sees a malformed hash.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | dev server. Port 3000 on this machine is held by another Argus server, so it is currently run as `npm run dev -- --port 3300` |
| `npm run build` | production build. `prebuild` regenerates `src/data/*.json` first, so the figures on the page cannot go stale |
| `npm start` | serve the build. **Binds `127.0.0.1` only** — this front door is local-only (`package.json` pins `-H 127.0.0.1`). A network address needs an explicit `-H`, and that is an owner decision |
| `npm run lint` | ESLint, flat config, `next/core-web-vitals` + `next/typescript` |
| `npm run typecheck` | `tsc --noEmit`, strict, plus `noUncheckedIndexedAccess` and no unused locals |
| `npm run contrast` | the contrast gate. Self-tests, then asserts every text and control pair. Exit 0 or 1 |
| `npm run scale` | reads the repo read-only, writes `src/data/scale.json` and `src/data/modules.json` |
| `npm run create-user` | mints one allowlist entry. Reads the password without echo, prints only the hash |
| `npm run test:e2e` | Playwright, 20 tests. Needs `npm run build` first - it serves the build on port 3100 |

## Routes

| Route | Access | What it is |
|---|---|---|
| `/` | public, static | the landing page |
| `/login` | public | email and password against the local allowlist |
| `/app` | signed in | the console shell: one panel per Argus module, each with its name, one-line purpose and source path |

`src/middleware.ts` sends an unauthenticated `/app/*` request to
`/login?next=<where it was going>`. `/app/page.tsx` checks the session again, so
the route still refuses if the matcher is ever edited.

Every route carries `<meta name="robots" content="noindex, nofollow">`, an
`X-Robots-Tag` response header, and `public/robots.txt` disallows everything.

## Layout

```
landing/
  DISCOVERY.md  DECISION.md  VERIFY.md  README.md
  scripts/
    compute-scale.mjs      repo -> src/data/*.json, read-only on the repo
    check-contrast.mjs     the contrast gate
    create-user.mjs        one allowlist entry
  src/
    content.ts             every word on the landing page, in one file
    auth.ts                credentials provider, allowlist, bcrypt
    auth.config.ts         the half the middleware can bundle
    middleware.ts          the gate
    lib/next-param.ts      `next` is attacker-controlled; same-site paths only
    data/                  scale.ts, modules.ts and the generated JSON
    components/            header, hero, sections, console pieces
    app/
      globals.css          the one token file
      page.tsx  login/  app/  api/auth/[...nextauth]/
  tests/
    landing.spec.ts  auth.spec.ts  env.ts
```

## Where this diverges from the Argus canon, deliberately

`DECISION.md` section 5 has the full table with reasons. In short: Manrope
instead of Pretendard and no monospace (this surface is English marketing copy
with no data tables), ESLint instead of Biome, npm instead of the pnpm
workspace, 2px control radius instead of 4px, and dark only. The canon's colour
values are reused as-is, and no canon file was touched.

## What this is not

- It is not the Argus console. That is `apps/web`, specified in `DESIGN.md` and
  not yet built. `/app` here is a shell that says what exists and where; when
  `apps/web` is built, `/app` should hand off to it rather than grow into it.
- It shows no performance figures of any kind, because none exist in the
  repository. The three figures on the page are counted or quoted from repo
  files by `scripts/compute-scale.mjs`, and each carries its source and method.
