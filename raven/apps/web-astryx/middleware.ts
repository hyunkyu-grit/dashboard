import NextAuth from 'next-auth'
import {NextResponse} from 'next/server'

import {
  BYPASS_REQUESTED,
  OPEN_ACCESS,
  authConfig,
  bypassActive,
  hostIsMine,
  isLocalRequest,
  listeningAddresses,
  loginUrl,
  originIsMine,
} from './src/auth.config'
import {anonFromCookieHeader, anonSetCookie, newAnonId} from './src/anon'

/* Raven 의 문 — **모든 화면과 모든 `/api/*` 가 세션을 요구한다** [OWNER Q1].
 *
 * ★★★ 왜 이 파일이 생겼나. PASS 4.10 의 재고조사 실측: 이 앱은 **`0.0.0.0:3179`** 에
 *   떠 있고 앞에 **인증이 하나도 없었다.** 로그인 기계는 진짜로 있었지만(`landing/`
 *   next-auth + bcrypt 허용목록) 그 미들웨어의 과녁이 `matcher: ['/app', '/app/:path*']`
 *   라 **`landing` 앱의 `/app` 만** 지켰다. `/huginn` 이 안전해 보인 유일한 까닭은
 *   `:8300` 이 안 떠 있어서였다 — 그건 안전이 아니다.
 *
 * ★ 기대가 둘로 갈린다:
 *     · **화면**: 로그인으로 **보낸다**(`next=` 에 가려던 자리를 담아서).
 *     · **`/api/*`**: **401** 을 준다. 302 를 주면 `fetch` 가 로그인 HTML 을 받아
 *       JSON 으로 파싱하다 터지고, 화면은 「서버가 깨졌다」로 읽는다.
 *
 * ⚠ **`Location` 은 절대 주소여야 한다** — 상대 주소는 HTTP 로는 맞지만 Next 의
 *   미들웨어 응답 처리가 `TypeError: Invalid URL` 로 거절하고 302 가 아니라 500 이
 *   된다(`landing/src/middleware.ts` 가 같은 자리에서 배운 것이다).
 * ⚠ 주소는 **요청의 `Host`** 에서 짓는다 — `nextUrl.origin` 은 Auth.js 가 이 래퍼
 *   안에서 `AUTH_URL` 모양으로 바꿔 놓으므로, 그걸 쓰면 LAN 으로 들어온 사람이
 *   `127.0.0.1` 로 튕긴다(저쪽이 그 사고를 겪었다).
 */
const {auth} = NextAuth(authConfig)

/* ★ 개발 편의 스위치가 켜졌다는 것을 **한 줄로** 남긴다 — 화면에는 아무것도 안 적는다
 *   (띠를 띄우면 스크린샷마다 따라다니고, 그 띠를 지우는 판에 스위치가 같이 잊힌다).
 * shortcut: 이 줄은 **미들웨어 묶음이 처음 뜰 때** 찍힌다 — dev 에서는 첫 요청, 다시
 *   컴파일할 때마다 한 번 더. 「서버 기동 정확히 한 번」이 필요해지면 `instrumentation.ts`
 *   로 옮겨라(그 파일을 새로 만들 까닭이 지금은 이 한 줄뿐이다). */
if (BYPASS_REQUESTED) {
  /* ★ 켜 달라고 했는데 **안 켜진** 경우를 조용히 넘기지 않는다 — 그때 사람은
     로그인 화면을 보고 「스위치가 고장났다」고 읽는다. 까닭을 한 줄로 준다. */
  console.log(
    bypassActive()
      ? 'auth bypass ON (local only)'
      : `auth bypass OFF — server is not bound to loopback only (${
          listeningAddresses().join(', ') || 'no listening socket found'
        })`,
  )
}

export default auth((request) => {
  const {nextUrl} = request
  const isApi = nextUrl.pathname.startsWith('/api/')
  /*  ★★★ [OWNER S1 · 2026-11-26] **로그인이 꺼져 있으면 전부 지나간다** — 화면도
      `/api/*` 도 같은 규칙이다(둘을 가르면 또 「못 쓰는 화면」이 된다 — 5.1 에서
      그 고장을 쟀다).
      ★ 지나가는 길에 **익명 id 를 심는다.** 여기서 심어야 화면이 처음 뜰 때 이미
        쿠키가 있고, 그 다음 `fetch` 가 그것을 들고 간다. BFF 도 같은 자를 쓰지만
        그쪽은 「쿠키가 아직 없는 첫 요청」을 위한 자리다.
      ⚠ 세션이 **있으면** 위에서 이미 지나갔다 — 이 분기는 그 아래에 있어도 되지만
        **위에 둔다**: 로그인이 꺼진 판에서 `auth()` 가 쿠키를 풀려고 애쓸 까닭이 없다.
      ⚠ 익명 id 는 **상한을 세는 이름**이기도 하다(사람별 시간당 30). 그래서 `/api/*`
        로 바로 오는 요청에도 반드시 하나가 붙는다. */
  if (OPEN_ACCESS) {
    /*  ★★★ [보안 검토 2026-11-26] **`/api/*` 에는 문지기를 세운다.** 로그인을 끄면
        세션이 **우연히** 막고 있던 자리가 열린다: 옆 길(`/api/v2/*`)에는 `Host`
        검사가 없고, 그러면 **DNS 리바인딩**으로 레거시 자료가 읽힌다(`evil.com` 을
        우리 랜 주소로 풀면 브라우저가 보기에 같은 출처가 된다 — CORS 가 못 막는다).
        ⚠ 과녁은 **`/api/*` 전부**다. 길 이름을 열거하면 다음에 생기는 길이 문 밖에
          태어난다. 화면은 이 검사를 **안 받는다** — 사람이 주소창으로 들어온다.
        ⚠ Huginn BFF 의 제 문지기는 **그대로**다(거기가 원래 자리고, 바꾸는 요청에
          `Origin` 을 **요구**하는 더 센 규칙까지 들고 있다). 이쪽은 그 앞의 겹이다. */
    /*  ★★★ `Host` 는 **화면에도** 본다 [보안 검토 2026-11-26 · 둘째].
        앞 판은 이 검사를 `/api/*` 안에만 뒀는데, 리바인딩으로 같은 출처가 되면
        공격자 쪽 스크립트가 **우리 화면을 끼워 넣어 그려진 자료를 읽는다**
        (대화판에는 답이 글자로 들어 있다 — 막을 것은 자료이고 자료는 화면에도 있다).
        ⚠ 사람에게 값이 **0 인 검사**다: 주소창으로 들어온 사람의 `Host` 는 우리
          주소다. 그래서 「화면은 열어 둬야 한다」는 까닭이 이 검사에는 안 걸린다. */
    const host = request.headers.get('host') ?? ''
    if (!hostIsMine(host)) {
      return NextResponse.json(
        {error: 'bad_host', why: '이 기계의 주소로만 부를 수 있다'},
        {status: 400},
      )
    }
    /*  ⚠ `Origin`·`Sec-Fetch-Site` 는 **`/api/*` 에만** 둔다 — 랜딩의 「들어가기」를
        누르면 화면 이동이 `Sec-Fetch-Site: cross-site` 로 오고 그것을 막으면
        **버튼이 깨진다.** 읽기 이동과 자료 요청의 기대가 다르다. */
    if (isApi) {
      if (!originIsMine(host, request.headers.get('origin'))) {
        return NextResponse.json(
          {error: 'forbidden_origin', why: '바깥 페이지에서 부를 수 없다'},
          {status: 403},
        )
      }
      const site = request.headers.get('sec-fetch-site')
      if (site && site !== 'same-origin' && site !== 'none') {
        return NextResponse.json(
          {error: 'forbidden_origin', why: `교차출처 요청(${site})이다`},
          {status: 403},
        )
      }
    }
    const res = NextResponse.next()
    if (!anonFromCookieHeader(request.headers.get('cookie'))) {
      res.headers.append('set-cookie', anonSetCookie(newAnonId()))
    }
    return res
  }
  if (request.auth?.user) {
    return NextResponse.next()
  }
  /*  ★★★ [OWNER 2026-11-26] **`/api/huginn/*` 만** 스위치로 열린다.
      앞 판은 이 분기가 아래 401 **뒤**에 있어서 화면만 열렸고, 그러면 스위치가
      **못 쓰는 화면**을 준다(작성칸의 `fetch` 가 전부 401). ⇒ Huginn 한 길만
      앞으로 옮긴다. 경계는 그대로 **소켓**이다(`bypassActive()`).
      ⚠ `startsWith('/api/huginn/')` — **접두사에 슬래시를 붙인다.** 안 붙이면
        `/api/huginnX` 같은 이름이 같이 열린다. */
  if (
    nextUrl.pathname.startsWith('/api/huginn/') &&
    bypassActive() &&
    isLocalRequest(request.headers)
  ) {
    return NextResponse.next()
  }
  if (isApi) {
    /*  ★ 까닭을 글자로 준다 — 화면이 「로그인이 풀렸다」와 「서버가 죽었다」를
        가를 수 있어야 한다. 그 둘은 사람이 할 일이 다르다. */
    return NextResponse.json(
      {error: 'unauthorized', why: '세션이 없다 — 로그인하십시오'},
      {status: 401, headers: {'cache-control': 'no-store'}},
    )
  }
  /* ★ 화면만 열린다 — `/api/*` 는 바로 위에서 이미 401 로 끊겼다. 이 분기가 그
     줄들 **뒤에** 있는 것이 설계다(앞에 두면 BFF 까지 같이 열린다).
     ★★★ `bypassActive()` 안에 **묶인 자리**가 들어 있다(루프백에만 묶였을 때만 참).
     머리글 검사는 그 **뒤의 한 겹**이지 혼자 서는 자가 아니다. */
  if (bypassActive() && isLocalRequest(request.headers)) {
    return NextResponse.next()
  }
  const host = request.headers.get('host') ?? ''
  if (!host) {
    return NextResponse.json({error: 'bad_host'}, {status: 400})
  }
  return NextResponse.redirect(
    loginUrl(host, `${nextUrl.pathname}${nextUrl.search}`),
  )
})

/* 과녁 — **전부**다. 빼는 것은 내 것이 아닌 자리뿐이다:
 *   · `_next/*` 빌드 산출물 · `favicon.ico` · `/brand/*` 로고(로그인 화면이 쓴다)
 *   · `/api/auth/*` 는 **이 앱에 없다**(로그인은 `landing` 이 받는다) — 그래도 적어
 *     둔다: 뒤에 누가 그 길을 열면 문을 스스로 잠그는 일이 된다.
 * ⚠ 「페이지 78 · api 2」를 **열거해서** 적지 않는다. 목록을 적으면 다음에 추가되는
 *   화면이 **문 밖에** 태어나고, 아무도 모른다. 거르개는 **빼는 쪽**이어야 한다.
 */
export const config = {
  matcher: ['/((?!_next/|favicon.ico|brand/|api/auth/).*)'],
}

export const runtime = 'nodejs'
