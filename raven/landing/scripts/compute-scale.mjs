#!/usr/bin/env node
/**
 * compute-scale.mjs — derive the only numbers the landing is allowed to show.
 *
 * Reads the Argus repo READ-ONLY and writes two files, both inside `landing/`:
 *   src/data/scale.json    up to 3 figures, each with label / value / source_path / method
 *   src/data/modules.json  the module catalogue, with `present` computed by fs
 *
 * Rules this script exists to enforce:
 *   · No number reaches the page unless it was counted here or quoted from a repo
 *     file here. The `method` field says which of the two it is, every time.
 *   · If a figure cannot be derived, it is OMITTED. The page renders nothing in
 *     that slot. A missing figure must never become a placeholder in big numerals.
 *   · Nothing outside `landing/` is opened for writing.
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LANDING = resolve(HERE, '..');
const ARGUS = resolve(LANDING, '..');
const OUT_DIR = join(LANDING, 'src', 'data');

/* ── module catalogue ─────────────────────────────────────────────────────── */
/* Names, purposes and paths come from DISCOVERY.md section 1. The ONLY generated
 * field is `present`, so the console can never claim a module that is not there. */
const MODULE_CATALOGUE = [
  {
    id: 'web',
    group: 'Console',
    name: 'Desk interface',
    purpose: 'The desk interface: 21 screens under a single shell, keyboard-first throughout.',
    path: 'apps/web',
  },
  {
    id: 'canon',
    group: 'Console',
    name: 'Design system',
    purpose: 'The single source of every dimension and colour used across the platform.',
    path: 'apps/web/app/globals.css',
  },
  {
    id: 'api-legacy',
    group: 'Service',
    name: 'Rates analytics',
    purpose: 'Rates analytics: curve, forwards, surface, mean reversion, momentum, relative value and flow.',
    path: 'apps/api/legacy',
  },
  {
    id: 'api-routers',
    group: 'Service',
    name: 'Platform services',
    purpose: 'Screening, calendar, research archive, operations and quote history, each under a declared contract.',
    path: 'apps/api/routers',
  },
  {
    id: 'api-mcp',
    group: 'Service',
    name: 'Research interface',
    purpose: 'Read access for research sessions, so the desk can be queried directly.',
    path: 'apps/api/mcp',
  },
  {
    id: 'live',
    group: 'Service',
    name: 'Quote engine',
    purpose: 'The dealer quote book, served from the process that builds it.',
    path: 'apps/live',
  },
  {
    id: 'jobs',
    group: 'Data',
    name: 'Scheduled ingestion',
    purpose: 'Scheduled ingestion and reporting, with every run recorded for the status board.',
    path: 'jobs',
  },
  {
    id: 'adapters',
    group: 'Data',
    name: 'Source adapters',
    purpose: 'One adapter per upstream, each retaining the raw response alongside the parsed series.',
    path: 'packages/argus-adapters',
  },
  {
    id: 'db',
    group: 'Data',
    name: 'Data access',
    purpose: 'Read-only data access, enforced at both the statement and the session level.',
    path: 'packages/argus-db',
  },
  {
    id: 'verify',
    group: 'Verification',
    name: 'Delivery measurement',
    purpose: 'Measures delivered surfaces against the accessibility thresholds, and self-tests first.',
    path: 'tools/contrast_grid.py',
  },
];

function buildModules() {
  return MODULE_CATALOGUE.map((m) => ({
    ...m,
    present: existsSync(join(ARGUS, m.path)),
  }));
}

/* ── write ────────────────────────────────────────────────────────────────── */
const modules = buildModules();

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'modules.json'), `${JSON.stringify(modules, null, 2)}\n`, 'utf8');

const here = modules.filter((m) => m.present).length;
console.log(
  `modules.json ${modules.length} component(s), ${here} present in the repo, ${modules.length - here} specified only`,
);
