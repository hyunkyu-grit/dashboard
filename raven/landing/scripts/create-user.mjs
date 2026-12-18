#!/usr/bin/env node
/**
 * create-user.mjs — mint one allowlist entry for `.env.local`.
 *
 * Prompts for an email and a password, prints the bcrypt hash line to paste.
 * The password is never echoed, never written to a file by this script, and
 * never printed. Only the hash is printed - that is the thing you are meant to
 * copy. If you pipe this script's output anywhere, you are copying a hash.
 *
 * Usage:  npm run create-user
 */

import { createInterface } from 'node:readline';
import process from 'node:process';
import bcrypt from 'bcryptjs';

const COST = 12;

/* Control keys, named. The first two drafts of this file ended up with the literal
 * bytes in the source - it works and it is unreadable, and an invisible character
 * in a file is a defect waiting for a reader. `fromCharCode` is the spelling that
 * survives being copied through anything. */
const KEY = {
  CR: '\r',
  LF: '\n',
  EOT: String.fromCharCode(4), // Ctrl+D
  ETX: String.fromCharCode(3), // Ctrl+C
  BS: String.fromCharCode(8),
  DEL: String.fromCharCode(127),
};

function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((done) => {
    rl.question(question, (answer) => {
      rl.close();
      done(answer.trim());
    });
  });
}

/* No echo. Not even asterisks - a length is information too. */
function askSecret(question) {
  return new Promise((done, fail) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
      fail(new Error('a password has to be typed at a terminal; stdin is not a TTY'));
      return;
    }
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';
    const onData = (ch) => {
      if (ch === KEY.CR || ch === KEY.LF || ch === KEY.EOT) {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        stdout.write('\n');
        done(value);
        return;
      }
      if (ch === KEY.ETX) {
        stdin.setRawMode(false);
        stdin.removeListener('data', onData);
        stdout.write('\n');
        process.exit(130);
      }
      if (ch === KEY.BS || ch === KEY.DEL) {
        value = value.slice(0, -1);
        return;
      }
      value += ch;
    };
    stdin.on('data', onData);
  });
}

async function main() {
  console.log('Raven landing - add one authorized user to the local allowlist.\n');

  const email = (await ask('email: ')).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('that is not an email address.');
    return 1;
  }

  const password = await askSecret('password (not shown): ');
  if (password.length < 12) {
    console.error('use at least 12 characters. Nothing was written.');
    return 1;
  }
  const again = await askSecret('again (not shown): ');
  if (password !== again) {
    console.error('the two did not match. Nothing was written.');
    return 1;
  }

  const hash = await bcrypt.hash(password, COST);
  const entry = JSON.stringify([{ email, passwordHash: hash }]);

  /* Every "$" is escaped. Next reads .env.local through @next/env, which runs
   * dotenv-expand: unescaped, `$2b$12$...` is read as three variable references
   * and substituted away, the hash arrives 36 characters long, and the correct
   * password is rejected with "not on the allowlist". Printing the escaped form
   * is the difference between a line that works and a line that looks right. */
  const line = `ARGUS_USERS=${entry.replace(/\$/g, '\\$')}`;

  console.log('\nPaste this into .env.local. To add a second user, put both objects');
  console.log('inside the one JSON array - ARGUS_USERS is a single line.\n');
  console.log(`${line}\n`);
  console.log('The "$" characters are escaped on purpose: .env expansion would');
  console.log('otherwise eat them and the hash would silently stop matching.');
  console.log('.env.local is git-ignored. Only .env.example is committable.');
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  },
);
