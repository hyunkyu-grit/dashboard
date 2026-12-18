#!/usr/bin/env node
/**
 * check-contrast.mjs — the gate. Reads the landing token file and asserts every
 * text/background pair the design actually uses.
 *
 * Thresholds: 4.5:1 for text, 3:1 for text at 24px or larger, 3:1 for a control
 * boundary (a button or input edge is information, WCAG 1.4.11).
 *
 * Two disciplines borrowed verbatim from `tools/contrast_grid.py`:
 *
 *   1. SELF-TEST FIRST. White-to-black must be exactly 21, a colour against
 *      itself must be 1, and a 50% black/white mix must land on #808080. The
 *      canon records that an sRGB 0-1 versus 0-255 misread recurred three times,
 *      so the measuring instrument is checked before any measurement is believed.
 *
 *   2. A GATE AND A REPORT ARE NOT MIXED. Decorative hairlines are printed but
 *      not gated, and the reason is printed with them. "Zero" and "not measured"
 *      are different things, and so are "passed" and "not applicable".
 *
 * Exit 0 if every gated pair passes, 1 otherwise.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOKEN_FILE = resolve(HERE, '..', 'src', 'app', 'globals.css');

/* ── colour maths ─────────────────────────────────────────────────────────── */
function rgb(hex) {
  const h = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`not a 6-digit hex: ${hex}`);
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
  ];
}

function mixSrgb(fg, pct, bg) {
  const f = rgb(fg);
  const b = rgb(bg);
  const p = pct / 100;
  const out = [0, 1, 2].map((i) => Math.round((f[i] ?? 0) * p + (b[i] ?? 0) * (1 - p)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function luminance(hex) {
  const chan = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb(hex);
  return 0.2126 * chan(r ?? 0) + 0.7152 * chan(g ?? 0) + 0.0722 * chan(b ?? 0);
}

function ratio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/* ── 0. self-test ─────────────────────────────────────────────────────────── */
function selfTest() {
  const checks = [
    ['white to black', ratio('#ffffff', '#000000'), 21, 0.05],
    ['a colour against itself', ratio('#777777', '#777777'), 1, 0.001],
    ['symmetry', ratio('#102030', '#b3872d') - ratio('#b3872d', '#102030'), 0, 1e-9],
  ];
  let ok = true;
  console.log('0  self-test');
  for (const [name, got, want, tol] of checks) {
    const good = Math.abs(got - want) <= tol;
    ok = ok && good;
    console.log(`   ${good ? 'OK  ' : 'FAIL'} ${name} = ${got.toFixed(3)} (expected ${want})`);
  }
  const m = mixSrgb('#000000', 50, '#ffffff');
  const good = m === '#808080' || m === '#7f7f7f';
  ok = ok && good;
  console.log(`   ${good ? 'OK  ' : 'FAIL'} 50% black on white = ${m} (expected ~#808080)`);
  return ok;
}

/* ── 1. read the tokens out of the one file that holds them ───────────────── */
function readTokens() {
  const css = readFileSync(TOKEN_FILE, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const want = [
    'ground',
    'raised',
    'elevated',
    'text',
    'body',
    'tertiary',
    'hairline',
    'hairline-strong',
    'control-edge',
    'film-edge',
    'film-edge-strong',
    'accent',
    'up',
    'down',
  ];
  const tokens = {};
  for (const name of want) {
    const m = css.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-fA-F]{6})`));
    if (!m || !m[1]) throw new Error(`token --${name} not found as a 6-digit hex in ${TOKEN_FILE}`);
    tokens[name] = m[1].toLowerCase();
  }
  /* --scrim is a percentage, not a hex, so it needs its own pattern. The gate
   * needs it because the hero copy is read through it. */
  const scrim = css.match(/--scrim\s*:\s*([0-9.]+)%/);
  if (!scrim || !scrim[1]) {
    throw new Error(`token --scrim not found as a percentage in ${TOKEN_FILE}`);
  }
  tokens.scrim = scrim[1];
  return tokens;
}

/* ── 2. the pairs the design uses ─────────────────────────────────────────── */
/* Every entry below corresponds to something on screen. If a component starts
 * using a new pair, it is added here or the gate is a lie. */
function buildPairs(t) {
  const selection = mixSrgb(t.accent, 36, t.ground);

  /* 2026-11-24: the seven "over the board" pairs are GONE, and so is the board.
   *
   * The old hero laid its copy over a moving treemap and read it through a flat
   * scrim, so the gate measured against the brightest tile the board could
   * produce. The rebuilt hero (owner decision D1) is static: ground, one faint
   * aria-hidden chevron at 12% opacity, and nothing else behind the words. The
   * worst case for every line in it is plain --ground, which the flat list
   * below already measures.
   *
   * Removing them is not a relaxation. Keeping a pair for a component that no
   * longer exists is the same failure this file warns about one comment up: the
   * gate would be measuring something nobody can see, and a real regression
   * somewhere else would hide behind the noise.
   *
   * `--scrim` stays in the token file: `.hero-scrim` still exists in
   * globals.css. Nothing on `/` uses it today - it is read by nothing and
   * painted by nothing - but readTokens() asks for it and deleting a token is
   * a separate decision from deleting a pair.
   */

  return [
    // the hero, now static over plain ground
    ['text', 'hero label 12px', t.body, t.ground, 4.5],
    ['text', 'hero sub-line 20px', t.body, t.ground, 4.5],
    ['large', 'H1 84px', t.text, t.ground, 3],
    ['ui', 'hero outlined button edge', t['control-edge'], t.ground, 3],
    ['text', 'solid button label on accent', t.ground, t.accent, 4.5],
    ['ui', 'accent tick / film dot', t.accent, t.ground, 3],

    // text, 4.5:1
    ['text', 'body copy / hero sub-line', t.body, t.ground, 4.5],
    ['text', 'small uppercase label 11px', t.tertiary, t.ground, 4.5],
    ['text', 'accent label 11px', t.accent, t.ground, 4.5],
    ['text', 'outlined button label', t.text, t.ground, 4.5],
    ['text', 'solid button label', t.text, t.raised, 4.5],
    ['text', 'solid button label, hover surface', t.text, t.elevated, 4.5],
    ['text', 'input value', t.text, t.ground, 4.5],
    ['text', 'input placeholder', t.tertiary, t.ground, 4.5],
    ['text', 'login panel heading', t.text, t.raised, 4.5],
    ['text', 'login panel copy', t.body, t.raised, 4.5],
    ['text', 'login notice 11px', t.tertiary, t.raised, 4.5],
    ['text', 'console panel name', t.text, t.raised, 4.5],
    ['text', 'console panel purpose', t.body, t.raised, 4.5],
    ['text', 'console panel source path 11px', t.tertiary, t.raised, 4.5],
    /* 2026-11-24: was t.tertiary and measured 4.27 on the new --elevated.
     * The chip is 11px text on the lightest surface in the app, which is the
     * worst place on it for the dimmest ink. Fixed at the chip (app/page.tsx
     * now sets color: var(--body) on it) rather than by nudging --elevated one
     * step darker to scrape past at 4.55 - the point is that the words are
     * readable, not that the number clears. */
    ['text', 'console state chip 11px', t.body, t.elevated, 4.5],
    ['text', 'console nav item', t.tertiary, t.ground, 4.5],
    ['text', 'footer copy', t.tertiary, t.ground, 4.5],
    ['text', 'selected text', t.text, selection, 4.5],

    // text at 24px or larger, 3:1
    ['large', 'H1 92px / 48px', t.text, t.ground, 3],
    ['large', 'section heading 44px', t.text, t.ground, 3],
    ['large', 'scale figure 72px', t.text, t.ground, 3],
    ['large', 'engine step heading 22px', t.text, t.ground, 3],

    // non-text that carries information, 3:1
    ['ui', 'control edge on ground', t['control-edge'], t.ground, 3],
    ['ui', 'control edge on raised', t['control-edge'], t.raised, 3],
    ['ui', 'control edge on hover surface', t['control-edge'], t.elevated, 3],
    ['ui', 'focus ring on ground', t.accent, t.ground, 3],
    ['ui', 'focus ring on raised', t.accent, t.raised, 3],
    ['ui', 'active step marker / progress line', t.accent, t.ground, 3],
    ['ui', 'wordmark centre dot', t.accent, t.ground, 3],
    /* The legend dots beside "Up" and "Down". They are the one place a direction
     * colour has to be distinguishable on its own, so they are gated at 3:1
     * even though the cells they describe are decoration. */
    /* 2026-11-24: the heatmap legend dots are gone with the board. The direction
     * pair itself stays in the token file - `verify-handover.mjs` mirrors it
     * against the desk canon, and that check is about the repo, not this page.
     * `tests/landing.spec.ts` asserts the pair is used NOWHERE on `/` now. */
  ];
}

/* Printed, never gated. Each line says why it is exempt. */
function buildReported(t) {
  return [
    /* The box outlines inside the films and the principle illustrations. They
     * are picture: every diagram box carries its own label at 14.91:1, so the
     * outline is not what identifies it. Reported so a repaint cannot quietly
     * take them to zero. */
    ['film bar track', t['hairline-strong'], t.raised, 'decoration: the bar beside it is the signal'],
    ['film box at rest', t['film-edge'], t.raised, 'illustration stroke, the box is named inside it'],
    ['film box lit', t['film-edge-strong'], t.raised, 'illustration stroke, the box is named inside it'],
    ['section divider', t.hairline, t.ground, 'decoration: divides, identifies nothing'],
    ['divider on a panel', t.hairline, t.raised, 'decoration: divides, identifies nothing'],
    ['heavier divider', t['hairline-strong'], t.ground, 'decoration: divides, identifies nothing'],
    ['disabled control edge', t.hairline, t.ground, 'WCAG 1.4.11 exempts inactive components'],
  ];
}

/* ── run ──────────────────────────────────────────────────────────────────── */
function main() {
  if (!selfTest()) {
    console.error('\nself-test failed - do not believe the numbers below.');
    return 2;
  }

  const t = readTokens();
  console.log(`\n1  tokens read from ${TOKEN_FILE.replace(/\\/g, '/')}`);
  for (const [k, v] of Object.entries(t)) console.log(`   --${k.padEnd(16)} ${v}`);

  const pairs = buildPairs(t);
  const failures = [];
  let worst = { r: Number.POSITIVE_INFINITY, what: '' };

  console.log('\n2  gated pairs');
  for (const [kind, what, ink, surface, min] of pairs) {
    const r = ratio(ink, surface);
    const pass = r >= min;
    if (!pass) failures.push({ what, r, min, ink, surface });
    if (r < worst.r) worst = { r, what };
    console.log(
      `   ${pass ? 'ok  ' : 'FAIL'} ${kind.padEnd(5)} ${ink} on ${surface}  ` +
        `${r.toFixed(2).padStart(5)} >= ${min.toFixed(1)}   ${what}`,
    );
  }

  console.log('\n3  reported, not gated');
  for (const [what, ink, surface, why] of buildReported(t)) {
    console.log(`   .    ${ink} on ${surface}  ${ratio(ink, surface).toFixed(2).padStart(5)}   ${what} - ${why}`);
  }

  console.log(
    `\n   ${pairs.length} gated pairs, ${failures.length} failing. ` +
      `Worst gated ratio ${worst.r.toFixed(2)} (${worst.what}).`,
  );

  if (failures.length > 0) {
    console.error('\nFAIL');
    for (const f of failures) {
      console.error(`  ${f.what}: ${f.ink} on ${f.surface} = ${f.r.toFixed(2)}, needs ${f.min}`);
    }
    return 1;
  }
  console.log('PASS');
  return 0;
}

process.exit(main());
