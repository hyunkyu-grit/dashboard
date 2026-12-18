import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* Reads `.env.local` directly instead of relying on the runner to propagate
 * environment variables to workers. The test password lives there and nowhere
 * else, and it is never written to a report: the specs reference it, they do not
 * print it.
 *
 * `__dirname`, not `import.meta.url`: Playwright transpiles the spec files to
 * CommonJS, where `import.meta` is a syntax error. */
const ENV_FILE = join(__dirname, '..', '.env.local');

function parse(): Record<string, string> {
  let text = '';
  try {
    text = readFileSync(ENV_FILE, 'utf8');
  } catch {
    return {};
  }
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) continue;
    const at = trimmed.indexOf('=');
    if (at < 1) continue;
    out[trimmed.slice(0, at).trim()] = trimmed.slice(at + 1).trim();
  }
  return out;
}

const env = parse();

export function required(name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} is missing from .env.local - run the setup in README.md`);
  }
  return value;
}

export const TEST_EMAIL = required('ARGUS_TEST_EMAIL');
export const TEST_PASSWORD = required('ARGUS_TEST_PASSWORD');
