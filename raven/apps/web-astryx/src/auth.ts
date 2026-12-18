import NextAuth from 'next-auth'

import {authConfig} from './auth.config'

/* 세션을 **읽는** 자. 로그인을 받는 자는 `landing/` 에 있다(그 까닭은 `auth.config.ts`).
 *
 * ★ `providers` 가 빈 배열이라 이 앱에는 로그인 길이 **없다** — `auth()` 는 쿠키의
 *   JWT 를 `AUTH_SECRET` 으로 풀어 보는 일만 한다. 두 앱이 **같은 비밀**을 들어야
 *   하고, 그래서 `.env.local` 의 그 키 하나가 둘을 잇는다.
 * ⚠ 비밀이 없으면 `auth()` 는 사용자를 **못 찾는다**(세션 없음) ⇒ 모든 길이 로그인으로
 *   튕긴다. 조용히 열리지 않는다 — 설정 실수가 **닫히는 쪽**으로 넘어진다.
 */
export const {auth} = NextAuth(authConfig)
