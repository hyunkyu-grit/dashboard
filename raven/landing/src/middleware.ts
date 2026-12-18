import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from '@/auth.config';

/* Unauthenticated /app/* goes to /login?next=<where they were going>.
 *
 * Written out rather than left to the `authorized` callback, because the default
 * redirect uses `callbackUrl` and the requirement here is a `next` parameter the
 * login form reads back.
 *
 * Two things were learned the hard way and are both encoded below.
 *
 *   1. The origin is taken from the request's own Host header, not from
 *      `nextUrl.origin`. Auth.js reshapes the request URL to match `AUTH_URL`
 *      inside this wrapper, so with that variable set the gate redirected to a
 *      different application that happened to be listening on that port. The Host
 *      header is what the browser actually asked for and cannot be re-pointed by
 *      configuration. (`AUTH_URL` is also left unset; see .env.example.)
 *
 *   2. The Location has to be absolute. A relative one is correct per HTTP and is
 *      rejected by Next's own middleware response handling with
 *      `TypeError: Invalid URL`, which surfaces as a 500 rather than a redirect. */
const { auth } = NextAuth(authConfig);

export default auth((request) => {
  if (request.auth?.user) return NextResponse.next();

  const { nextUrl } = request;
  const host = request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') ?? 'http';
  const origin = host ? `${proto}://${host}` : nextUrl.origin;

  const target = new URL('/login', origin);
  target.searchParams.set('next', `${nextUrl.pathname}${nextUrl.search}`);
  return NextResponse.redirect(target);
});

export const config = {
  matcher: ['/app', '/app/:path*'],
};
