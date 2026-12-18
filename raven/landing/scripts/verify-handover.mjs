#!/usr/bin/env node
/**
 * verify-handover.mjs — check the facts HANDOVER.md is responsible for.
 *
 * Why this exists: a handover written by hand goes stale the first time anyone
 * edits the thing it describes, and the next reader believes the prose. So the
 * claims that can be machine-checked are machine-checked.
 *
 * Two rules it follows deliberately.
 *
 *   1. SCOPE. It asserts only what THIS document claims. It does not count
 *      files elsewhere in the repository, because those move for reasons that
 *      have nothing to do with whether this handover is still true.
 *
 *   2. IT DOES NOT WRITE. A checker that edits the thing it checks can make the
 *      two agree by changing the wrong one. If it disagrees with the prose, a
 *      person decides which is right.
 *
 * Exit 0 if every claim holds, 1 otherwise.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LANDING = resolve(HERE, '..');
const ARGUS = resolve(LANDING, '..');

const read = (rel) => readFileSync(join(LANDING, rel), 'utf8');
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const results = [];
const check = (name, fn) => {
  try {
    const detail = fn();
    results.push({ ok: true, name, detail });
  } catch (error) {
    results.push({ ok: false, name, detail: error instanceof Error ? error.message : String(error) });
  }
};
const expect = (actual, wanted, what) => {
  if (actual !== wanted) throw new Error(`${what}: expected ${wanted}, found ${actual}`);
  return `${what} = ${actual}`;
};

/* ── the three routes ─────────────────────────────────────────────────────── */
check('routes', () => {
  for (const p of ['src/app/page.tsx', 'src/app/login/page.tsx', 'src/app/app/page.tsx']) {
    if (!existsSync(join(LANDING, p))) throw new Error(`missing ${p}`);
  }
  if (!existsSync(join(LANDING, 'src/middleware.ts'))) throw new Error('missing src/middleware.ts');
  return '/, /login, /app and the gate are present';
});

/* ── the npm commands the document tells the reader to run ────────────────── */
check('npm scripts', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const s of ['dev', 'build', 'lint', 'typecheck', 'contrast', 'test:e2e', 'create-user']) {
    if (!pkg.scripts?.[s]) throw new Error(`package.json has no "${s}" script`);
  }
  return 'dev, build, lint, typecheck, contrast, test:e2e, create-user';
});

/* ── the two ports this project occupies ──────────────────────────────────── */
check('ports', () => {
  /* Only this project's own two. The console's port is deliberately NOT
   * asserted here: it belongs to another session's CLAUDE.md, it moved once
   * already (3000 to 3177, after the two sessions knocked over each other's dev
   * server on 2026-11-02), and a checker that reads someone else's file to
   * confirm my prose turns their routine edit into my red. HANDOVER.md points
   * at that file instead of restating it. */
  const dev = read('package.json');
  if (!/"dev":\s*"next dev"/.test(dev)) {
    throw new Error('the dev script no longer takes the default port');
  }
  const port = read('playwright.config.ts').match(/const PORT\s*=\s*(\d+)/)?.[1];
  return expect(port, '3100', 'the Playwright port');
});

/* ── Playwright test count ────────────────────────────────────────────────── */
check('Playwright tests', () => {
  let total = 0;
  for (const f of ['tests/landing.spec.ts', 'tests/auth.spec.ts']) {
    total += (read(f).match(/^\s*test\(/gm) ?? []).length;
  }
  /* 2026-11-24: this was `expect(total, 20)`. An exact count has to be edited
   * every time anyone adds a test, so it is wrong more often than the thing it
   * guards - which is tests silently DISAPPEARING, not tests arriving. A floor
   * catches that and nothing else. (The same reasoning is written out in the
   * repo's CLAUDE.md and in apps/web/lib/ia.ts, both of which stopped writing
   * counts by hand after the number went stale four times in one day.) */
  const FLOOR = 24;
  if (total < FLOOR) {
    throw new Error(`tests across landing.spec.ts and auth.spec.ts: ${total}, floor is ${FLOOR}`);
  }
  return `${total} tests, floor ${FLOOR}`;
});

/* ── the landing marks, which are files now and not drawings ──────────────── */
/* 2026-11-24. Three claims lived here and all three were about a design that is
 * gone: the 55-tile treemap, the ten hand-drawn flag and commodity marks, and
 * the Korean flag's taegeuk tilt. `src/components/marks.tsx`, `FiccHeatmap.tsx`
 * and the `HEATMAP` content key were deleted with the hero board.
 *
 * What replaces them is the opposite claim: the landing's marks are NOT drawn
 * here. They are the owner's three SVG files, used byte-for-byte, and the thing
 * worth guarding is that nobody re-draws one inline - which is how a second,
 * slightly different raven gets into the repo. */
check('brand marks are files, not drawings', () => {
  const dir = join(LANDING, 'public/brand');
  const files = readdirSync(dir).sort();
  const want = ['huginn.svg', 'muninn.svg', 'raven.svg'];
  for (const f of want) {
    if (!files.includes(f)) throw new Error(`public/brand/${f} is missing`);
  }
  /* Each one must match the copy in apps/web-astryx - the console and the
   * landing show the same mark, and two copies drift. */
  const other = join(LANDING, '..', 'apps', 'web-astryx', 'public', 'brand');
  for (const f of want) {
    const here = readFileSync(join(dir, f));
    const there = readFileSync(join(other, f));
    if (!here.equals(there)) throw new Error(`${f} differs from the web-astryx copy`);
  }
  /* And no component may inline a mark. `<img src="/brand/...">` only. */
  const offenders = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.tsx$/.test(entry.name)) continue;
      const body = readFileSync(full, 'utf8');
      /* The chevron is two identical paths with a 12px stroke; the halftone
       * birds are 250 <circle>s. Either shape appearing in a component means
       * somebody pasted a mark instead of pointing at the file.
       *
       * ★ ONE declared exception, and it is not caught here by accident:
       *   the landing hero's backdrop chevron (PASS 2.1, owner decision) is
       *   drawn inline on purpose, because the reference draws it with NO tile
       *   and the file carries one. It is two HALF paths - `M20.56 96 L50 32`
       *   and `M50 32 L79.44 96` - not the single full-mark path matched below,
       *   so it does not trip this check. If anyone ever collapses those two
       *   into the full path, this check fires, and that is the right outcome:
       *   the full path means the tile came back with it.
       *   `tests/landing.spec.ts` asserts that chevron has no <rect>. */
      if (body.includes('M20.56 96 L50 32 L79.44 96')) offenders.push(`${entry.name}: chevron path`);
      if ((body.match(/<circle /g) ?? []).length > 40) offenders.push(`${entry.name}: halftone dots`);
    }
  };
  walk(join(LANDING, 'src'));
  if (offenders.length > 0) throw new Error(`a mark is inlined - ${offenders.join(' | ')}`);
  return '3 brand files, identical to the web-astryx copies, none inlined';
});

/* ── the fonts, self-hosted, with their licence ───────────────────────────── */
check('Paperlogy', () => {
  const dir = join(LANDING, 'src/app/fonts');
  const files = readdirSync(dir);
  const woff2 = files.filter((f) => f.endsWith('.woff2'));
  expect(woff2.length, 4, 'woff2 weights');
  if (!files.includes('LICENSE-Paperlogy.md')) throw new Error('the OFL notice is missing');
  const layout = read('src/app/layout.tsx');
  if (!layout.includes('next/font/local')) throw new Error('fonts are not self-hosted via next/font/local');
  return '4 weights, self-hosted, OFL notice present';
});

/* ── the palette separation the document leads with ───────────────────────── */
check('canon pair still matches', () => {
  /* Not a hash comparison - another session owns these files and edits them
   * legitimately. What is asserted is the claim HANDOVER.md makes: that this
   * page's heatmap pair is still the canon's own dark pair.
   *
   * This check already earned itself once. It was first written against
   * `--sr-up: #a81926` and went red immediately, because the canon had been
   * rewritten the same day on an owner ruling: the tokens are now
   * `--sr-good`/`--sr-bad`, the `[data-conv]` switch is gone, and the colour
   * answers "is this good for us" rather than "did the number rise". The
   * handover said the opposite until this failed. */
  const direction = readFileSync(join(ARGUS, 'apps/web/theme/direction.css'), 'utf8');
  const dark = direction.slice(direction.indexOf("[data-scheme='dark']"));
  const good = dark.match(/--sr-good:\s*(#[0-9a-f]{6})/i)?.[1]?.toLowerCase();
  const bad = dark.match(/--sr-bad:\s*(#[0-9a-f]{6})/i)?.[1]?.toLowerCase();
  if (!good || !bad) throw new Error('canon no longer defines --sr-good/--sr-bad in its dark block');

  const tokens = stripComments(read('src/app/globals.css'));
  const up = tokens.match(/--up:\s*(#[0-9a-f]{6})/i)?.[1]?.toLowerCase();
  const down = tokens.match(/--down:\s*(#[0-9a-f]{6})/i)?.[1]?.toLowerCase();
  expect(up, good, 'landing --up against canon --sr-good');
  expect(down, bad, 'landing --down against canon --sr-bad');
  return `both match the canon dark pair (${good} / ${bad})`;
});

check('theme colour tracks the ground', () => {
  /* The single permitted duplicate: build-time metadata cannot read a CSS
   * variable. Allowed, but only while it agrees with the token. */
  const tokens = stripComments(read('src/app/globals.css'));
  const ground = tokens.match(/--ground:\s*(#[0-9a-f]{6})/i)?.[1]?.toLowerCase();
  const theme = read('src/app/layout.tsx')
    .match(/themeColor:\s*'(#[0-9a-f]{6})'/i)?.[1]
    ?.toLowerCase();
  if (!ground || !theme) throw new Error('could not read --ground or themeColor');
  expect(theme, ground, 'themeColor against --ground');
  return `themeColor = ${theme}`;
});

check('landing palette is separate', () => {
  const tokens = stripComments(read('src/app/globals.css'));
  const pick = (name) => {
    const m = tokens.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-f]{6})`, 'i'));
    if (!m) throw new Error(`token --${name} is missing`);
    return m[1].toLowerCase();
  };
  /* 2026-11-24, owner decision D1: the navy surface and the blue accent became
     one dark surface and an orange accent, shared by `/` and `/login`. The
     console (:3179) keeps its own light theme and is not touched by this. */
  expect(pick('ground'), '#121315', '--ground');
  expect(pick('accent'), '#f58220', '--accent');
  /* The US direction pair, which is the row most likely to be copied wrongly. */
  expect(pick('up'), '#3cc085', '--up');
  expect(pick('down'), '#f68d95', '--down');
  return 'dark ground, orange accent, direction pair present';
});

/* ── no colour literal outside the token file ─────────────────────────────── */
check('colour lives in one place', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(tsx|ts)$/.test(entry.name)) continue;
      /* Two declared exceptions. marks.tsx holds flag colours, which are
       * identifiers rather than design tokens. layout.tsx holds themeColor,
       * which is build-time metadata and cannot read a variable - the check
       * above asserts it still equals --ground. */
      if (entry.name === 'marks.tsx' || entry.name === 'layout.tsx') continue;
      const body = readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const hits = body.match(/#[0-9a-fA-F]{6}\b/g);
      if (hits) offenders.push(`${entry.name}: ${[...new Set(hits)].join(', ')}`);
    }
  };
  walk(join(LANDING, 'src'));
  if (offenders.length > 0) throw new Error(`hex outside the token file - ${offenders.join(' | ')}`);
  return 'no hex literal in src/ outside marks.tsx';
});

/* ── the gate's own promises ──────────────────────────────────────────────── */
check('auth is local only', () => {
  const auth = read('src/auth.ts') + read('src/auth.config.ts');
  if (/AUTH_URL/.test(read('.env.example').replace(/#[^\n]*/g, ''))) {
    throw new Error('.env.example sets AUTH_URL, which reshapes the request URL');
  }
  if (!/trustHost:\s*true/.test(auth)) throw new Error('trustHost is not set');
  if (!/\$2\[aby\]|BCRYPT/.test(auth)) throw new Error('the bcrypt shape check is gone');
  return 'credentials only, trustHost, hash shape asserted';
});

/* ── the three indexing guards ────────────────────────────────────────────── */
check('noindex', () => {
  if (!/index:\s*false/.test(read('src/app/layout.tsx'))) throw new Error('robots metadata missing');
  if (!/X-Robots-Tag/.test(read('next.config.ts'))) throw new Error('X-Robots-Tag header missing');
  if (!/Disallow:\s*\//.test(read('public/robots.txt'))) throw new Error('robots.txt does not disallow');
  return 'metadata, header and robots.txt all present';
});

/* ── the documents the handover points at ─────────────────────────────────── */
check('companion documents', () => {
  for (const doc of ['DISCOVERY.md', 'DECISION.md', 'VERIFY.md', 'README.md']) {
    if (!existsSync(join(LANDING, doc))) throw new Error(`missing ${doc}`);
  }
  return 'DISCOVERY, DECISION, VERIFY, README';
});

/* ── report ───────────────────────────────────────────────────────────────── */
const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? 'ok  ' : 'FAIL'}  ${r.name.padEnd(26)} ${r.detail}`);
}
console.log(`\n${results.length - failed.length}/${results.length} claims hold.`);
if (failed.length > 0) {
  console.error('\nHANDOVER.md disagrees with the files. The files are right.');
  process.exit(1);
}
process.exit(0);
