import type { NextAuthConfig } from 'next-auth';

/* Split on purpose. This half carries no Node-only import, so `middleware.ts`
 * can build it into the edge bundle; the credentials provider and bcrypt live in
 * `auth.ts`, which only ever runs on the server.
 *
 * Local only: one provider, no OAuth, no database, no adapter, no e-mail sender,
 * nothing that leaves this machine. */
export const authConfig = {
  pages: { signIn: '/login' },
  session: { strategy: 'jwt', maxAge: 60 * 60 * 8 },
  providers: [],
  trustHost: true,
} satisfies NextAuthConfig;
