import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { authConfig } from './auth.config';

/* The allowlist is `ARGUS_USERS` in `.env.local`: a JSON array of
 * { email, passwordHash } with bcrypt hashes. No database, no provider, no
 * network. `scripts/create-user.mjs` mints an entry.
 *
 * A malformed value is treated as an empty allowlist - everyone is refused -
 * rather than throwing, because a parse error at request time would turn a
 * configuration mistake into a 500 that looks like an outage. */

type AllowedUser = { email: string; passwordHash: string };

/* A bcrypt hash is `$2a|2b|2y$<cost>$<53 chars>`, 60 characters exactly.
 *
 * This is checked because of a failure that was silent and expensive to find.
 * Next loads `.env.local` through `@next/env`, which runs dotenv-expand, which
 * treats `$2b`, `$12` and the rest of a bcrypt hash as variable references and
 * substitutes them away. The hash arrives 36 characters long, `bcrypt.compare`
 * returns false for the correct password, and the login form says only "not on
 * the allowlist" - which is true, and useless. So the shape is asserted, and the
 * message names the cause. */
const BCRYPT = /^\$2[aby]\$\d{2}\$.{53}$/;
let warned = false;

function warnOnce(message: string) {
  if (warned) return;
  warned = true;
  console.error(`[argus] ${message}`);
}

/* Compared against when the email is unknown, so an unknown address costs the
 * same time as a known one and the form cannot be used to enumerate users.
 * This is the bcrypt hash of a random string nobody holds. */
const DECOY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5r1oAUQ0kBQ.Kx8e0zqGcHcVvHoHQpu';

function allowlist(): AllowedUser[] {
  const raw = process.env.ARGUS_USERS;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry): AllowedUser[] => {
      if (typeof entry !== 'object' || entry === null) return [];
      const e = entry as Record<string, unknown>;
      if (typeof e.email !== 'string' || typeof e.passwordHash !== 'string') return [];
      if (e.email.length === 0 || e.passwordHash.length === 0) return [];
      if (!BCRYPT.test(e.passwordHash)) {
        warnOnce(
          'ARGUS_USERS contains an entry whose passwordHash is not a bcrypt hash ' +
            `(got ${e.passwordHash.length} characters, expected 60). The usual cause is ` +
            'dotenv variable expansion eating the "$" segments: escape every "$" in the ' +
            'hash as "\\$" in .env.local. The entry is ignored.',
        );
        return [];
      }
      return [{ email: e.email.toLowerCase(), passwordHash: e.passwordHash }];
    });
  } catch {
    return [];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (raw) => {
        const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
        const password = typeof raw.password === 'string' ? raw.password : '';
        if (email.length === 0 || password.length === 0) return null;

        const found = allowlist().find((u) => u.email === email);
        const ok = await bcrypt.compare(password, found?.passwordHash ?? DECOY_HASH);
        if (!ok || !found) return null;

        return { id: found.email, email: found.email, name: found.email };
      },
    }),
  ],
});
