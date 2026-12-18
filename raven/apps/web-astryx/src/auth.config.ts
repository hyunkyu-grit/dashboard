import {networkInterfaces as osNetworkInterfaces} from 'node:os'

import type {NextAuthConfig} from 'next-auth'

/* Raven 의 세션 검증 — **로그인은 여기 없다.**
 *
 * ★★★ 로그인 화면과 허용목록은 `landing/` 앱에 그대로 있다(`landing/src/auth.ts` ·
 *   `ARGUS_USERS`). 이 파일은 그 세션을 **읽어 확인만** 한다. 왜 옮기지 않았나:
 *     · 쿠키는 **포트에 묶이지 않는다** ⇒ `:3000` 이 심은 쿠키가 같은 호스트의
 *       `:3179` 로 그대로 온다. 확인에 필요한 것은 **같은 `AUTH_SECRET`** 하나다.
 *     · 로그인 UI 를 베껴 오면 **두 자리가 되고** 한 자리는 반드시 낡는다(이 리포가
 *       같은 병을 여섯 번 밟았다). 오너가 설계한 Raven 로그인 글자가 거기 있다.
 *   ⇒ 작은 쪽이 이쪽이다: 미들웨어 하나 + 이 파일 + 의존성 하나.
 *
 * ⚠ **Node 전용 임포트를 넣지 마라.** 이 반쪽은 `middleware.ts` 가 엣지 묶음으로
 *   빌드한다(bcrypt·credentials 는 `landing` 쪽 `auth.ts` 에만 있다).
 * ⚠ `providers` 는 **빈 배열**이다 — 이 앱은 로그인을 **받지 않는다.** 받게 되면
 *   허용목록이 두 군데가 된다.
 * ⚠ `maxAge` 와 `strategy` 는 `landing/src/auth.config.ts` 와 **같아야 한다** —
 *   다르면 한쪽이 유효하다고 보는 쿠키를 다른 쪽이 거절한다.
 */
export const authConfig = {
  session: {strategy: 'jwt', maxAge: 60 * 60 * 8},
  providers: [],
  /* `Host` 를 믿는다 — 사람이 LAN 주소로 들어오고 그 주소가 쿠키의 임자다. */
  trustHost: true,
} satisfies NextAuthConfig

/** 로그인 화면의 주소. **다른 앱**이라 next-auth 의 `pages.signIn` 으로는 못 간다. */
export function loginUrl(host: string, next: string): string {
  const base =
    process.env.RAVEN_LOGIN_BASE ?? `http://${hostName(host)}:${LOGIN_PORT}`
  const u = new URL('/login', base)
  u.searchParams.set('next', next)
  return u.toString()
}

/* 로그인 앱의 포트. 한 자리에만 적는다 — 미들웨어도 이 함수만 본다. */
const LOGIN_PORT = process.env.RAVEN_LOGIN_PORT ?? '3080'

/** `Host:` 의 이름 부분. `[::1]:3179` 처럼 대괄호가 섞인 꼴까지 읽는다. */
export function hostName(host: string): string {
  const m = /^(\[[^\]]*\]|[^:]*)/.exec(host)
  return (m?.[1] ?? host).toLowerCase()
}

/* 개발 편의 — **이 PC 에서 로그인 화면을 건너뛴다** [OWNER 2026-11-26].
 *
 * ★★★ **`next start` 는 이 값을 아예 안 읽는다**(`NODE_ENV !== 'production'`). 까닭:
 *   `tools/register_raven_tasks.ps1` 의 `Raven-web` 은 **같은 디렉터리**에서 `next start`
 *   를 돌리므로 **같은 `.env.local` 을 읽는다** — 「개발 파일이라 저쪽에는 안 간다」는
 *   틀렸다(보안 검토가 잡았다, 2026-11-26). 랜으로 나가는 자가 이 문을 열 수 있는
 *   길을 env 파일 두는 규율에 맡기지 않고 **코드에서** 끊는다.
 * ★ 켜는 자리는 `.env.local` 하나(`RAVEN_AUTH_BYPASS=1`)이고 git 이 안 쫓는다.
 * ★ `'1'` **정확히**만 켠다 — `0`·`false`·빈 글자·오타는 전부 「끈 것」이다. 「있으면 켜짐」
 *   으로 읽으면 `RAVEN_AUTH_BYPASS=0` 이 문을 연다.
 * ⚠ 과녁은 화면 **그리고 `/api/huginn/*`** 다 [OWNER 2026-11-26].
 *   ★★★ **뒤집힌 줄이다.** 앞 판은 「과녁은 화면뿐」이었고 `/api/*` 는 이 값과
 *     무관하게 세션을 요구했다(미들웨어가 401 을 먼저 줬다). 그 줄의 까닭은
 *     「앞에 두면 BFF 까지 같이 열린다」였고 그것은 참이다 — 그런데 그러면
 *     스위치가 **못 쓰는 화면**을 준다: `/huginn` 은 열리고 작성칸이 보내는
 *     `fetch` 는 전부 401 이라 사람은 「고장났다」로 읽는다(실측).
 *   ⇒ [OWNER 2026-11-26] **`/api/huginn/*` 만** 연다. 경계는 그대로 **소켓**이고
 *     (`bypassActive()` = 요청 × 묶인 자리가 전부 루프백) 빌드한 서버는 이 값을
 *     아예 안 읽는다(`NODE_ENV !== 'production'`).
 *   ⚠ **그 밖의 `/api/*` 는 401 을 지킨다** — 열리는 것은 Huginn 한 길뿐이다.
 *   ⚠ 그때 BFF 가 보내는 사람은 `BYPASS_USER` 다(아래). 가닥 임자 확인은
 *     그 사람에게도 **똑같이** 걸리고, 데스크 상한에도 **똑같이** 센다.
 */
/* 로그인을 **끈다** — 이 PC 의 랜에서 아무나 쓴다 [OWNER S1 · 2026-11-26].
 *
 * ★★★ 개발 스위치(`BYPASS_REQUESTED`, 아래)와 **다른 물건**이다. 저쪽은 「이 기계에서
 *   보는 나」를 위한 편의이고 경계가 **소켓**(루프백에만 묶였나)이다. 이쪽은 **제품의
 *   운영 방식**이다 — 랜에 나가 있는 서버에서, 사람들에게 열어 둔다.
 * ★ 끄는 자리는 **이 설정 하나**다(`RAVEN_OPEN_ACCESS=0` 또는 지우기) ⇒ 그 즉시 5.1 의
 *   세상(세션 요구 · `/api/*` 401 · 랜딩의 로그인)으로 **정확히** 돌아온다. 그래서
 *   로그인 코드를 **지우지 않았다** — 지우면 그 되돌림이 없어진다.
 * ★ `'1'` **정확히**만 켠다. 「있으면 켜짐」으로 읽으면 `RAVEN_OPEN_ACCESS=0` 이 문을 연다.
 * ⚠ 로그인을 끈 것이 **검사를 끈 것이 아니다**: BFF 의 문지기(`Origin` 일치 ·
 *   `Sec-Fetch-Site: same-origin` · `application/json` 만 · 메서드 허용목록)는 **그대로
 *   켜져 있고**, 브라우저마다 익명 id(`src/anon.ts`)가 붙어 **가닥의 임자**가 된다.
 * ⚠ 묶이는 자리는 **안 바뀐다**: 빌드한 것은 랜(`0.0.0.0`), dev 는 루프백만.
 */
export const OPEN_ACCESS = process.env.RAVEN_OPEN_ACCESS === '1'

export const BYPASS_REQUESTED =
  process.env.NODE_ENV !== 'production' && process.env.RAVEN_AUTH_BYPASS === '1'

/**
 * 스위치가 켜진 동안 서버에 실리는 **이름 있는 로컬 사용자** [OWNER 2026-11-26].
 *
 * ★★★ `'local'` 이 **아니다.** 그 글자는 인증이 없던 판에 BFF 가 박아 두던 값이고,
 *   원장·가닥의 임자가 그것이면 「누가 썼나」가 거짓이 된다.
 * ★ 평가 사용자도 **아니다** — 그 사람은 데스크 하루 셈에서 빠지므로(`config.toml`
 *   의 `eval_users`), 그 이름으로 보내면 사람이 쓴 질문이 **셈에서 사라진다.**
 * ★ 이 사람은 데스크 사람처럼 **하루 질문 상한과 돈 상한에 똑같이 센다.**
 * ⚠ 값은 `.env.local` 로 바꿀 수 있다 — 기본값이 코드에 있는 것은 **설정이 없을
 *   때도 이름이 있어야** 하기 때문이다(빈 글자가 서버에 가면 임자가 사라진다).
 */
export const BYPASS_USER = process.env.RAVEN_BYPASS_USER ?? 'local-owner'

/* 루프백 이름들. `::ffff:127.0.0.1` 은 듀얼스택 소켓이 IPv4 연결에 적는 꼴이다. */
const LOOPBACK = new Set([
  '127.0.0.1',
  '::1',
  '[::1]',
  '::ffff:127.0.0.1',
  'localhost',
])

/**
 * 이 기계에서 온 요청인가 — **둘 다** 루프백이어야 한다.
 *   · `host`: 사람이 **어디로** 걸었나(랜 주소로 들어오면 여기서 걸린다).
 *   · `x-forwarded-for`: **어디서** 걸었나. Next 가 소켓 주소로 채운다
 *     (`base-server.ts`). 없으면 **닫는 쪽**으로 넘어진다.
 *
 * shortcut: 머리글 둘은 `curl` 로 지어낼 수 있다 — Next 는 소켓 주소를 `??=` 로
 *   **없을 때만** 채우므로 보낸 값이 이긴다. 그래서 이 검사는 **두 번째 겹**이고
 *   진짜 경계는 「랜으로 나가는 서버에 이 변수를 두지 않는다」다. 미들웨어가 소켓
 *   주소를 볼 수 있게 되는 날 그것으로 바꿔라.
 */
export function isLocalRequest(headers: Headers): boolean {
  const peer = (headers.get('x-forwarded-for') ?? '').split(',')[0].trim().toLowerCase()
  return LOOPBACK.has(peer) && LOOPBACK.has(hostName(headers.get('host') ?? ''))
}

/**
 * 이 요청의 `Host` 가 **이 기계의 주소**인가 — 열린 판의 `/api/*` 문지기 [보안 2026-11-26].
 *
 * ★★★ 왜 미들웨어에 두나. 로그인을 끄면 **세션이 우연히 막고 있던 자리**가 열린다.
 *   `/api/v2/*`(레거시 프록시)에는 `Host` 검사가 **없다** — 5.1 까지는 낯선 오리진에
 *   쿠키가 안 실려 401 이었고, 그것이 유일한 방패였다. 열면 **DNS 리바인딩**으로
 *   읽힌다(`evil.com` → 우리 랜 주소 ⇒ 브라우저가 보기에 같은 출처 ⇒ 응답을 읽는다.
 *   CORS 는 이 길을 못 막는다).
 * ⚠ 과녁은 **`/api/*` 전부**다. 길 이름을 열거하면 **다음에 생기는 길이 문 밖에**
 *   태어나고 아무도 모른다(이 리포의 `matcher` 가 같은 까닭으로 「빼는 쪽」이다).
 * ⚠ Huginn BFF 는 **제 문지기를 그대로** 들고 있다(`myHosts()`·`allowedOrigins()`).
 *   그쪽이 **원래 있어야 할 자리**이고 이쪽은 **그 앞의 겹**이다 — 두 자리가 어긋나지
 *   않도록 시험이 **둘을 댄다**(`test_pass52.py::…host_lists_agree`).
 * ⚠ 이름만 본다 — 포트는 우리가 정하므로 공격자가 못 바꾼다(BFF 쪽과 같은 까닭).
 */
export function hostIsMine(host: string): boolean {
  const name = hostName(host)
  if (!name) {
    return false
  }
  if (LOOPBACK.has(name)) {
    return true
  }
  for (const list of Object.values(osNetworkInterfaces())) {
    for (const n of list ?? []) {
      if (n.internal) {
        continue
      }
      if (n.address.toLowerCase() === name
          || `[${n.address.toLowerCase()}]` === name) {
        return true
      }
    }
  }
  for (const h of (process.env.RAVEN_APP_HOSTS ?? '').split(',')) {
    if (h.trim().toLowerCase() === name) {
      return true
    }
  }
  return false
}

/**
 * `Origin` 이 **우리가 응답하고 있는 그 주소**인가. 없으면 참(주소창·새로 고침).
 *
 * ⚠ 「없으면 참」은 **읽기에만** 맞다 — 바꾸는 요청에서 `Origin` 이 없으면 거절하는
 *   규칙은 BFF 가 들고 있다(`gate(req, true)`). 미들웨어는 메서드로 가르지 않는다:
 *   거기서 또 가르면 같은 규칙이 두 자리에 살고 한 자리가 낡는다.
 */
export function originIsMine(host: string, origin: string | null): boolean {
  if (!origin) {
    return true
  }
  const o = origin.toLowerCase()
  if (o === `http://${host.toLowerCase()}` || o === `https://${host.toLowerCase()}`) {
    return true
  }
  for (const extra of (process.env.RAVEN_APP_ORIGINS ?? '').split(',')) {
    if (extra.trim().toLowerCase() === o) {
      return true
    }
  }
  return false
}

/**
 * 이 프로세스가 **실제로 귀를 열어 둔** 주소들 — 적어 둔 값이 아니라 **소켓**에서 읽는다.
 *
 * ★★★ 왜 소켓인가. 앞 판의 경계는 머리글(`host`·`x-forwarded-for`)이었고 그것은 랜에서
 *   `curl` 로 지어낼 수 있었다 [OWNER 2026-11-26]. 서버가 **루프백에만** 묶여 있으면
 *   바깥에서는 **연결 자체가 안 된다** — 지어낼 머리글이 닿을 자리가 없다.
 * ⚠ Next 는 묶인 주소를 **알려 주지 않는다**: `__NEXT_PRIVATE_ORIGIN` 은 `-H` 가 없으면
 *   실제로 `::` 에 묶여 있어도 `http://localhost:…` 라고 적고(`start-server.js` 실측),
 *   `-H` 값은 argv 도 env 도 아닌 **IPC** 로 자식에게 간다. 그래서 핸들을 직접 센다.
 * ⚠ `_getActiveHandles` 는 공개 API 가 아니다. 없거나 모양이 바뀌면 **빈 배열**이 되고,
 *   `allLoopback([])` 이 거짓이라 **문이 닫힌다**(열리는 쪽으로 안 넘어진다).
 */
export function listeningAddresses(): string[] {
  const get = (process as {_getActiveHandles?: () => unknown[]})._getActiveHandles
  if (typeof get !== 'function') {
    return []
  }
  const out: string[] = []
  for (const h of get.call(process)) {
    const addr = (h as {address?: () => unknown} | null)?.address
    if (typeof addr !== 'function') {
      continue
    }
    let a: unknown
    try {
      a = addr.call(h)
    } catch {
      continue
    }
    /* 귀를 연 TCP 소켓만 — 주소와 포트가 **둘 다** 있는 것이 그것이다. */
    if (a && typeof a === 'object' && 'address' in a && 'port' in a) {
      out.push(String((a as {address: unknown}).address).toLowerCase())
    }
  }
  return out
}

/**
 * 귀를 연 자리가 **전부** 루프백인가.
 *
 * ⚠ 빈 목록은 **거짓**이다 — 「못 셌다」를 「안전하다」로 읽지 않는다. 하나라도
 *   `0.0.0.0`·`::` 면 그 서버는 랜에 나가 있는 것이고, 문은 닫힌다.
 */
export function allLoopback(addresses: readonly string[]): boolean {
  return addresses.length > 0 && addresses.every((a) => LOOPBACK.has(a))
}

/* 묶인 자리는 서버가 사는 동안 안 바뀐다 — 한 번 세고 들고 있는다. */
let _bound: boolean | null = null

/** 스위치가 **지금 실제로 켜져 있나** — 요청한 것(`BYPASS_REQUESTED`) × 묶인 자리. */
export function bypassActive(): boolean {
  if (!BYPASS_REQUESTED) {
    return false
  }
  if (_bound === null) {
    _bound = allLoopback(listeningAddresses())
  }
  return _bound
}
