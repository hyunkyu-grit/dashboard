import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  {
    ignores: ['.next/**', 'node_modules/**', 'playwright-report/**', 'test-results/**'],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    // Scoped to `src/**` on purpose. The first draft of this block applied
    // globally and the rule's own message strings tripped it — the guard caught
    // its author before it caught anything else. A guard that reads source text
    // must not be pointed at the file that describes it, nor at the Playwright
    // test whose whole job is to assert the banned word is absent.
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          // The canon forbids truncation outright (`CLAUDE.md:36`): no `truncate`,
          // no `line-clamp`, no `text-overflow`, no `.slice() + '...'`, and there
          // is no allow-list. This surface has no table cells, but the rule is cheap.
          selector: 'Literal[value=/\\b(truncate|line-clamp-[0-9]+|text-ellipsis)\\b/]',
          message: 'Canon: truncation is forbidden (CLAUDE.md:36). Let the text wrap.',
        },
        {
          selector: 'Literal[value=/\\bfont-mono\\b/]',
          message: 'This surface is one family only. No second font family.',
        },
      ],
    },
  },
];

export default config;
