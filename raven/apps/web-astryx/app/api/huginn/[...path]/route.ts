import { NextResponse } from 'next/server'

import { networkInterfaces } from 'node:os'

import { auth } from '../../../../src/auth'
import {
  BYPASS_USER,
  OPEN_ACCESS,
  bypassActive,
  isLocalRequest,
} from '../../../../src/auth.config'
import {
  anonFromCookieHeader,
  anonSetCookie,
  newAnonId,
} from '../../../../src/anon'

/* Huginn BFF — 브라우저와 huginn-server(:8300) 사이.
 *
 * 왜 거치나: 브라우저가 서버에 직접 닿으면 CORS·오리진·사용자 머리글을 **브라우저가**
 * 알아야 한다. 여기서 끝내면 브라우저는 같은 오리진만 본다.
 *
 * ★★★ **문지기는 여기다.** 브라우저 요청이 **처음 닿는 곳**이 이 파일이고, 그래서
 *   `Origin`·`Host`·`Sec-Fetch-Site`·`Content-Type` 을 **여기서** 본다(`gate`).
 *   upstream(huginn-server)의 같은 검사는 **두 번째 겹**이다 — 그쪽은 우리가 서버-서버로
 *   부르므로 `Origin` 을 못 보고, 따라서 **혼자서는 브라우저를 막지 못한다.**
 *   ⇒ 안쪽 겹은 「BFF 를 건너뛰고 :8300 을 직접 두드리는 것」을 막는 자이지
 *     브라우저를 막는 자가 아니다. 두 겹의 **역할이 다르다.**
 *
 * ⛔⛔ **이 자리에 두 번 틀린 글이 있었다.**
 *   ① 2026-11-24(보안 5판): 「BFF 는 서버-서버라 `Origin` 이 없어서 지나간다」를
 *      **자랑처럼** 적어 뒀는데 그게 구멍이었다 — BFF 가 브라우저의 `Origin` 을 버리고
 *      제 이름으로 중계하므로 upstream 의 검사가 **원리상 우리를 못 본다.**
 *   ② PASS 3.1: 그걸 고치고도 `Origin` 이 **없는** POST 는 통과시켰다. 실측에서
 *      `Origin` 없는 POST 가 upstream 까지 갔다 ⇒ **「없으면 통과」는 「아무나 통과」다.**
 *   ⇒ 두 번 다 「막는 자가 있다」와 「그 자가 **모든 길**을 보나」를 섞은 것이다.
 *
 * ★★★ **`/v2` BFF 를 베껴 오지 않았다.** 저쪽에는 「가동 중인 북을 바꾸는 POST 를
 *   영구히 닫는다」는 규약이 박혀 있고, 이쪽 upstream 에는 그런 경로가 **아예 없다**.
 *   두 규약을 한 파일에 섞으면 둘 다 흐려진다. 같은 **모양**(허용목록 · upstream 을
 *   부르기 전에 막기 · `application/json` 만)을 쓰되 목록은 이 서버의 것이다.
 */

/* 역슬래시 자신 — 소스에 글자로 적으면 읽는 사람이 겹수를 세야 한다. */
const BACKSLASH = String.fromCharCode(92)

const UPSTREAM = process.env.RAVEN_HUGINN_BASE ?? 'http://127.0.0.1:8300'

/**
 * POST 를 보내도 되는 경로 — **이 목록이 전부다.** 이번 판은 `ask` **하나**.
 *
 * 경로는 `/api/huginn/<여기>` 의 `<여기>` 를 `/` 로 이은 글자이고, 접두사 일치가 아니라
 * **정확히 같아야** 한다. 접두사로 열면 `ask/stream` 같은 것이 같이 열린다.
 *
 * ⛔ `committee/*` 와 `rerun` 은 **다음 판**이다 [D9]. 지금 upstream 은 committee 에
 *   501 `not_built` 를 주고, 화면은 「아직 안 지었다」를 정직하게 적는다 — 가짜 보고서를
 *   만들지 않는다. 그러니 여기서 열 까닭이 없다. **견해 장부도 그대로 닫혀 있다.**
 * ⛔ 목록을 넓히는 것은 **오너 결정**이다. 「읽기만 하잖아」는 까닭이 아니다 —
 *   `/v2` 에서 그 말로 `market-data/live`(라이브 스냅샷을 **쓴다**)가 들어갔고 보안
 *   검토가 잡았다. ★ **경로 이름으로 가르지 말고 저쪽이 무엇을 «하는지»를 읽어라.**
 *
 * ★ `feedback` 은 [OWNER 2026-11-24] 가 **정확히 하나**를 승인해 들어왔다. 저쪽이
 *   하는 일: 가닥 소유를 확인하고 엄지 한 줄을 **덧붙인다** — 모델을 안 부르고,
 *   DB 를 안 읽고, 프롬프트로 아무것도 안 되먹는다. 그래서 돈도 안 든다.
 */
const POST_ALLOWED: readonly string[] = ['ask', 'feedback']

/**
 * ★★★ 사용자는 **BFF 가 정한다.** 브라우저가 보낸 `X-Raven-User` 는 **읽지 않는다.**
 *
 * ★★★ [OWNER Q1 · PASS 5.0] **이제 세션에서 온다.** 앞 판까지는 `'local'` 한 글자를
 * 못박아 뒀고(그때는 인증이 없었다) 그 규율 덕에 지금 바꿀 자리가 **이 함수 하나**다.
 * 브라우저가 보낸 `X-Raven-User` 는 **여전히 읽지 않는다** — 읽으면 원장과 가닥
 * 파일의 임자가 **브라우저가 적는 글자**가 되고, 그 줄은 거짓이다.
 * ⇒ 미들웨어가 세션 없는 요청을 이미 401 로 끊으므로 여기서 `null` 은 「경합 중에
 *   세션이 끝났다」뿐이고, 그때도 **추측하지 않고** 401 을 준다.
 * ⚠ 상한은 **여전히 전역**이다 [Q1] — 하루 질문 300 과 돈 상한을 모두가 나눈다.
 *   사용자는 **누가 썼나를 적기 위해** 들고 간다(가름이 아니라 기록이다).
 */
async function sessionUser(req0: Request): Promise<string | null> {
  /*  ★★★ [OWNER S1 · 2026-11-26] **로그인이 꺼진 판**에서는 사람이 「이 브라우저」다.
      쿠키의 익명 id 를 쓰고, 없으면(첫 요청) **여기서 만든다** — 그 값은 응답에
      실어 보내므로(`withAnon`) 다음 요청부터는 쿠키에서 온다.
      ⚠ **머리글은 여전히 안 읽는다.** `X-Raven-User` 를 브라우저가 적어 보내도
        이 함수는 그것을 보지 않는다 — 꺼낸 자리는 `Cookie` 하나이고, 꼴이 틀리면
        없는 것으로 보고 새로 만든다(`src/anon.ts`).
      ⚠ 세션보다 **먼저** 본다: 로그인이 꺼져 있으면 세션은 아무 뜻이 없고,
        `auth()` 가 쿠키를 풀려고 애쓸 까닭도 없다. */
  if (OPEN_ACCESS) {
    return anonFromCookieHeader(req0.headers.get('cookie')) ?? newAnonId()
  }
  const s = await auth()
  const e = s?.user?.email
  if (typeof e === 'string' && e.length > 0) {
    return e.toLowerCase()
  }
  /*  ★★★ [OWNER 2026-11-26] 개발 스위치가 **켜져 있고** 요청이 이 기계에서 왔으면
      **이름 있는 로컬 사용자**를 보낸다(`BYPASS_USER` = `local-owner`).
      ⚠ `local` 이 아니다 · 평가 사용자가 아니다 · **브라우저가 적은 값이 아니다.**
      ⚠ 이 사람은 데스크 사람처럼 하루 질문 상한과 돈 상한에 **똑같이** 센다.
      ⚠ 미들웨어가 이미 같은 조건으로 이 길을 열어 줬다 — 여기가 **두 번째 겹**이고,
        조건을 베껴 적지 않고 **같은 함수**(`bypassActive`·`isLocalRequest`)를 쓴다. */
  if (bypassActive() && isLocalRequest(req0.headers)) {
    return BYPASS_USER
  }
  return null
}

/**
 * GET 으로 부를 수 있는 경로 — **이 패턴이 전부다.**
 *
 * ⚠ 첫 판은 **아무 경로나 중계했다**(보안 검토가 잡았다, 2026-11-24). POST 만 조이고
 *   GET 을 열어 두는 것은 반쪽이다 — GET 도 자료를 **내보낸다.**
 * ⚠ `committee/*` 는 지금 upstream 이 501 `not_built` 로 답하는 자리다 [D9]. 열어 두는
 *   것은 화면이 그 「아직 안 지었다」를 **정직하게 받아 그리기** 위해서다.
 */
const GET_ALLOWED: readonly RegExp[] = [
  /^health$/,
  /^agents$/,
  /^budget$/,
  /^threads$/,
  /^threads[/][0-9A-Za-z_-]{1,64}$/,
  /^committee[/](today|[0-9]{4}-[0-9]{2}-[0-9]{2})$/,
]

/**
 * ★★★ **BFF 가 upstream 의 방어를 «세탁»하지 않게 한다.**
 *
 * huginn-server 는 `Host` 를 로컬로 묶고 낯선 `Origin` 을 403 으로 끊는다. 그런데 BFF 는
 * **서버-서버**라 `Origin` 이 없고, 그래서 저쪽 검사가 **원리상 우리를 못 본다.**
 * ⇒ 아무 웹페이지가 `localhost:3179/api/huginn/ask` 로 쏘면 브라우저는
 *   `Origin: https://evil.example` 를 붙이지만 BFF 가 그것을 버리고 제 이름으로
 *   중계한다 — 예산이 타고 **응답이 그 페이지로 흘러 DB 내용이 나간다.**
 *
 * 첫 판에 이 파일 머리말에 「BFF 는 `Origin` 이 없어서 지나간다」고 **자랑처럼** 적어
 * 뒀는데 그것이 바로 구멍이었다(보안 검토가 잡았다, 2026-11-24).
 *
 * ⇒ ★★★ **방어는 «요청이 처음 닿는 곳»에 있어야 한다.** 안쪽에만 두면 중계하는 자가
 *   세탁한다. 그래서 같은 문지기를 **여기에도** 세운다 — 두 겹이 아니라, 이쪽이 **원래
 *   있어야 했던 자리**다.
 */
/* 루프백 이름 — **포트는 안 본다.**
 *
 * ★★★ 첫 판은 `127.0.0.1:3179` 를 통째로 못박았고 **두 가지가 어긋났다**(2026-11-24):
 *   ① 워크트리가 다른 포트로 뜨면 **모든 요청이 400** 이다(실측 — 메인 체크아웃이
 *      이미 :3179 를 쓰고 있었다).
 *   ② 그러면서 막으려던 것을 **안 막는다**: DNS 리바인딩이 바꾸는 것은 **이름**이고
 *      (`evil.com` → 127.0.0.1) 포트는 우리가 정하므로 공격자가 못 바꾼다 ⇒ `Host` 에
 *      필요한 조건은 **「루프백이냐」** 하나다.
 *   CSRF 쪽은 포트가 들어가지만, 비교할 상대가 **상수가 아니다** — 우리가 실제로
 *   응답하고 있는 그 주소다(아래 `Origin` 검사).
 * ⇒ 느슨해진 것이 아니라 **맞는 자리를 보게** 됐다. */
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1'])

/**
 * **이 기계의 주소들** — 루프백 + 제 랜 주소. 한 번 세서 들고 있는다.
 *
 * ★★★ [OWNER Q4 · PASS 5.0] 사람들이 **랜 주소로** 들어온다 ⇒ 그때 `Host` 는
 *   `192.168.x.y:3280` 이고, 앞 판의 「루프백만」 검사는 그것을 **400 으로 끊었다.**
 *   인증이 없던 판에는 그 검사가 유일한 문이었다 — 이제 **세션이 먼저** 선다
 *   (미들웨어가 세션 없는 요청을 못 들여보낸다).
 * ⚠ 그래도 **「아무 Host 나」로 열지 않는다.** DNS 리바인딩이 바꾸는 것은 **이름**이고
 *   (`evil.com` → 우리 IP) 그때 요청에 실리는 `Host` 는 `evil.com` 이다. 우리 주소
 *   목록에 없으므로 **여전히 막힌다.** 넓힌 것이 아니라 **우리 주소를 알게** 됐다.
 * ⚠ CSRF 쪽은 그대로다 — `Origin` 은 **우리가 응답하고 있는 그 주소**와 같아야 한다
 *   (`allowedOrigins(host)`), 그 비교의 상대가 상수가 아니라 실제 `Host` 다.
 */
let _mine: Set<string> | null = null

function myHosts(): Set<string> {
  if (_mine) {
    return _mine
  }
  const out = new Set(LOOPBACK)
  for (const list of Object.values(networkInterfaces())) {
    for (const n of list ?? []) {
      if (n.internal) {
        continue
      }
      out.add(n.address.toLowerCase())
      if (n.family === 'IPv6') {
        out.add(`[${n.address.toLowerCase()}]`)
      }
    }
  }
  for (const h of (process.env.RAVEN_APP_HOSTS ?? '').split(',')) {
    const x = h.trim().toLowerCase()
    if (x) {
      out.add(x)
    }
  }
  _mine = out
  return out
}

/**
 * 우리 화면의 오리진 — **여기 한 자리에서 짓는다.**
 *
 * 기본은 「우리가 응답하고 있는 그 주소」(`http://<Host>`)다. `Host` 는 바로 위에서
 * 루프백으로 묶이므로 이것으로 충분하고, **포트를 글자로 박지 않아** 워크트리가 어느
 * 포트로 뜨든 돈다(PASS 3 에서 3179 를 박았다가 다른 포트의 워크트리를 전부 막았다).
 *
 * `RAVEN_APP_ORIGINS` 로 더 얹을 수 있다(쉼표로 가른다) — 앞에 프록시가 서는 날을 위한
 * 자리다. ⚠ 목록을 **두 군데 적지 않는다**: 화면도 BFF 도 이 함수만 본다.
 */
function allowedOrigins(host: string): Set<string> {
  const out = new Set([`http://${host}`, `https://${host}`])
  for (const o of (process.env.RAVEN_APP_ORIGINS ?? '').split(',')) {
    const t = o.trim().toLowerCase()
    if (t) {
      out.add(t)
    }
  }
  return out
}

/** `Host:` 의 이름 부분. `[::1]:3179` 처럼 대괄호가 섞인 꼴까지 읽는다. */
function hostName(host: string): string {
  const m = /^(\[[^\]]*\]|[^:]*)/.exec(host)
  return (m?.[1] ?? host).toLowerCase()
}

/**
 * @param changing 상태를 바꾸는 요청인가(POST). **기대가 다르다**:
 *   읽기는 `Origin` 이 없는 것이 정상(주소창·새로 고침)이고, 바꾸기는 우리 화면의
 *   `fetch` 가 반드시 붙인다 ⇒ 없으면 거절한다.
 */
function gate(req: Request, changing: boolean): NextResponse | null {
  /* `Host` — DNS 리바인딩이 여기서 끝난다. **이름만** 본다(위 까닭). */
  const host = (req.headers.get('host') ?? '').toLowerCase()
  if (!myHosts().has(hostName(host))) {
    return NextResponse.json(
      {error: 'bad_host', why: '이 기계의 주소로만 부를 수 있다'},
      {status: 400},
    )
  }
  /* `Origin` 은 **우리가 응답하고 있는 그 주소**와 같아야 한다(`allowedOrigins`). */
  const origin = req.headers.get('origin')?.toLowerCase()
  if (origin && !allowedOrigins(host).has(origin)) {
    return NextResponse.json(
      {error: 'forbidden_origin', why: '바깥 페이지에서 부를 수 없다'},
      {status: 403},
    )
  }
  /*  ★★★ **바꾸는 요청에는 `Origin` 이 반드시 있어야 한다**(PASS 3.1 에서 메운 구멍).
      앞 판은 `if (origin && …)` 이라 **없으면 통과**했고, 실제로 `Origin` 없는 POST 가
      upstream 까지 갔다(실측). 「없으면 통과」는 **「아무나 통과」와 같다** — 브라우저는
      반드시 붙이지만 안 붙이는 것들도 같은 문으로 들어온다.
      ⚠ GET 에는 걸지 않는다: 주소창·새로 고침이 `Origin` 없이 오고, 막으면 화면이
        제 자료를 못 받는다. 읽기와 바꾸기의 기대는 다르다. */
  if (changing && !origin) {
    return NextResponse.json(
      {error: 'forbidden_origin', why: 'Origin 없는 요청은 받지 않는다'},
      {status: 403},
    )
  }
  /*  `Sec-Fetch-Site` — 브라우저만 붙이고 **위조할 수 없다**(금지 머리글).
      · 바꾸기: `same-origin` **만** 받는다. `none` 은 「주소창에서 왔다」는 뜻이라
        POST 에는 올 수 없다 — 오면 그것은 우리 화면이 아니다.
      · 읽기: 없거나 `none` 이어도 정상이다(주소창·새로 고침·curl). */
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin' && !(!changing && site === 'none')) {
    return NextResponse.json(
      {error: 'forbidden_origin', why: `교차출처 요청(${site})이다`},
      {status: 403},
    )
  }
  return null
}

/** upstream URL 을 **확인해서** 짓는다 — 글자 이음만으로는 어디로 가는지 모른다. */
function upstreamUrl(route: string, qs: string): URL | null {
  /* 조각에 구분자나 `..` 가 섞이면 거절한다. Next 의 catch-all 은 **이미 디코딩된**
     조각을 주므로 `%2e%2e` 도 여기서는 `..` 로 보인다. */
  if (/(^|[/])[.][.]([/]|$)/.test(route) || route.includes(BACKSLASH)) {
    return null
  }
  const u = new URL(`${UPSTREAM}/api/${route}${qs}`)
  /* ★ 다 짓고 **경로를 다시 본다.** `..` 가 어떤 꼴로 들어왔든 여기서 정규화된 뒤라
     `/api/` 를 벗어났는지 알 수 있다. */
  if (!u.pathname.startsWith('/api/')) {
    return null
  }
  const base = new URL(UPSTREAM)
  if (u.host !== base.host || u.protocol !== base.protocol) {
    return null
  }
  return u
}


export const dynamic = 'force-dynamic'

/**
 * 부른 사람의 주소 — **원장에 적기 위해서다** [OWNER S1]. 상한에는 쓰지 않는다.
 *
 * ⚠ 쓸 수 있는 값은 `x-forwarded-for` 의 첫 조각뿐이다(라우트 핸들러는 소켓을 못
 *   본다). Next 는 그 머리글이 **없을 때만** 소켓 주소로 채우므로 **보낸 값이 이긴다**
 *   ⇒ 사람이 지어낼 수 있다. 그래서 이 값은 **기록**이고 **경계가 아니다** — 막는
 *   자는 `Origin`·`Sec-Fetch-Site`·쿠키의 익명 id 다. 그 사실을 여기 적어 둔다.
 * ⚠ 쉼표 뒤를 버린다(프록시 사슬) · 64자에서 자른다(원장에 남의 긴 글을 안 담는다).
 */
function clientIp(req: Request): string {
  const raw = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
  return raw.slice(0, 64) || 'unknown'
}

/** upstream 으로 보내는 머리글. 들어온 머리글을 **그대로 넘기지 않는다.** */
function headersOut(
  user: string,
  ip: string,
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    accept: 'application/json',
    'x-raven-user': user,
    /* 원장이 적을 주소. ⚠ 머리글 이름이 `x-forwarded-for` 가 아니다 — 저쪽이
       그것을 「프록시가 붙인 것」으로 읽지 않게, 우리가 **정한 값**으로 넘긴다. */
    'x-raven-ip': ip,
    ...extra,
  }
}

/**
 * 응답에 익명 id 쿠키를 **붙여 보낸다** — 그 요청에서 처음 만들어진 경우에만.
 *
 * ★ 미들웨어가 이미 심지만, `/api/huginn/*` 로 **곧바로** 온 첫 요청(화면을 거치지
 *   않은 경우)은 여기서 처음 id 를 갖는다. 그때 응답에 안 붙이면 **매 요청이 새
 *   사람**이 되고, 가닥이 하나도 다시 안 열리고 사람별 상한이 뜻을 잃는다.
 */
function withAnon(res: NextResponse, req: Request, user: string): NextResponse {
  if (OPEN_ACCESS && !anonFromCookieHeader(req.headers.get('cookie'))) {
    res.headers.append('set-cookie', anonSetCookie(user))
  }
  return res
}

/** 세션이 사라진 요청 — **추측하지 않는다.** */
function noSession() {
  return NextResponse.json(
    { error: 'unauthorized', why: '세션이 없다. 로그인하십시오' },
    { status: 401, headers: { 'cache-control': 'no-store' } },
  )
}

/** 못 닿았을 때. **까닭을 지어내지 않는다** — 아는 사실은 「닿지 못했다」 하나다. */
function unreachable(route: string) {
  /* 화면은 이걸 받아 「원천에 닿지 못했습니다」로 그린다 — 0 이 아니라 **모름**이다.
     ⚠ 빈 표를 그리면 사람이 「자료가 없다」로 읽는다. 그 둘은 다른 말이다. */
  return NextResponse.json(
    { error: 'upstream_unreachable', target: `/api/${route}`, base: UPSTREAM },
    { status: 502 },
  )
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const blocked = gate(req, false)
  if (blocked) {
    return blocked
  }
  const user = await sessionUser(req)
  if (!user) {
    return noSession()
  }
  const { path } = await params
  const route = path.join('/')
  const qs = new URL(req.url).search

  if (!GET_ALLOWED.some((re) => re.test(route))) {
    return NextResponse.json(
      {error: 'get_not_allowed', target: `/api/${route}`},
      {status: 404},
    )
  }
  const target = upstreamUrl(route, qs)
  if (!target) {
    return NextResponse.json(
      {error: 'bad_route', target: `/api/${route}`},
      {status: 400},
    )
  }

  try {
    const r = await fetch(target, {
      /* health 는 기동 직후 모델 목록을 받아 와서 느릴 수 있다(실측 48초까지). */
      signal: AbortSignal.timeout(60_000),
      cache: 'no-store',
      headers: headersOut(user, clientIp(req)),
    })
    const body = await r.text()
    return withAnon(
      new NextResponse(body, {
        status: r.status,
        headers: {
          'content-type': r.headers.get('content-type') ?? 'application/json',
          'cache-control': 'no-store',
        },
      }),
      req,
      user,
    )
  } catch {
    return unreachable(route)
  }
}

/**
 * POST — 허용목록에 있는 경로만. 그 밖은 upstream 에 **닿지도 않고** 405 로 끊는다.
 *
 * ⚠ 몸통은 **그대로 흘려보낸다**(`req.text()` 를 읽어 다시 짓지 않는다). 가운데서
 *   JSON 을 파싱해 다시 만들면 우리가 모르는 필드를 떨어뜨린다 — 질문의 모양은
 *   huginn-server 가 정하고 이 앱은 그것을 모른다. 모르는 것을 손대지 않는 것이 규율이다.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const blocked = gate(req, true)
  if (blocked) {
    return blocked
  }
  const user = await sessionUser(req)
  if (!user) {
    return noSession()
  }
  const { path } = await params
  const route = path.join('/')

  /* 몸통은 **JSON 만** 받는다. upstream 도 415 로 같은 것을 요구한다(그쪽은 교차출처
     요청이 「단순 요청」이 못 되게 하려고). 여기서 먼저 끊으면 망을 한 번 덜 탄다. */
  const ctype = req.headers.get('content-type') ?? ''
  if (!/^application\/json\b/i.test(ctype)) {
    return NextResponse.json(
      { error: 'content_type_required', target: `/api/${route}`, need: 'application/json' },
      { status: 415 },
    )
  }

  /* 허용목록 밖이면 **upstream 을 부르지 않는다.** 막는 자리가 여기여야 한다 —
     저쪽에 보내 놓고 응답으로 가르면 이미 늦다(돈이 드는 경로가 그 뒤에 있다). */
  if (!POST_ALLOWED.includes(route)) {
    return NextResponse.json(
      { error: 'post_not_allowed', target: `/api/${route}`, allowed: POST_ALLOWED },
      { status: 405 },
    )
  }

  try {
    const r = await fetch(`${UPSTREAM}/api/${route}`, {
      method: 'POST',
      /* 질문 하나의 벽시계 상한이 저쪽에서 90초다. 넉넉히 두 배. */
      signal: AbortSignal.timeout(180_000),
      cache: 'no-store',
      headers: headersOut(user, clientIp(req), {
        'content-type': 'application/json',
      }),
      body: await req.text(),
    })

    /* ★★★ **몸통을 흘려보낸다** — `r.body` 를 그대로 건넨다. `await r.text()` 를 쓰면
       답이 **다 끝난 뒤에** 한 덩이로 도착해서, SSE 인데 스트리밍이 아니게 된다.
       사람은 40초 동안 빈 화면을 보고 「고장났다」고 읽는다.
       `x-accel-buffering: no` 는 앞에 프록시가 붙는 날을 위한 것이다(지금은 없다). */
    return withAnon(
      new NextResponse(r.body, {
        status: r.status,
        headers: {
          'content-type': r.headers.get('content-type') ?? 'application/json',
          'cache-control': 'no-store',
          'x-accel-buffering': 'no',
        },
      }),
      req,
      user,
    )
  } catch {
    return unreachable(route)
  }
}
