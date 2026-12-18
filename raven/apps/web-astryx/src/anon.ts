/* 로그인 없이 쓰는 판의 **브라우저 이름** — 무작위 익명 id. [OWNER S1 · 2026-11-26]
 *
 * ★★★ 왜 이름이 필요한가. 로그인을 끄면 「누가 썼나」가 사라진다. 그러면 ① 원장 줄이
 *   전부 한 사람처럼 보이고 ② **가닥을 아무나 읽는다**(가닥에 임자가 없으면 id 만
 *   알면 열린다) ③ 사람별 상한을 걸 자가 없다. ⇒ 브라우저마다 **무작위 id** 를 준다.
 *   그것은 신원이 아니다 — 「이 브라우저」라는 뜻뿐이고, 그래서 이름에 사람의 것이
 *   하나도 안 들어간다.
 *
 * ⚠ **브라우저가 적은 값을 믿지 않는다.** id 는 `HttpOnly` 쿠키에 있고(스크립트가 못
 *   읽는다) 서버에 실어 보내는 것은 **우리 코드가** 그 쿠키에서 꺼낸 값이다. 머리글
 *   (`X-Raven-User`)은 **여전히 안 읽는다** — 읽으면 원장의 임자가 「브라우저가 적는
 *   글자」가 되고 그 줄은 거짓이다.
 * ⚠ 꼴을 **검사해서** 쓴다. 쿠키 값은 사람이 고칠 수 있으므로(HttpOnly 는 스크립트만
 *   막는다) `anon-` + 12자리 16진수가 아니면 **없는 것으로 보고 새로 만든다.** 안 그러면
 *   원장과 가닥 파일 이름에 남이 고른 글자가 들어간다.
 * ⚠ `SameSite=Lax` — 바깥 페이지가 우리 화면으로 POST 를 쏠 때 쿠키가 **안 따라간다.**
 *   BFF 의 `Origin`·`Sec-Fetch-Site` 검사와 **겹으로** 선다(그 검사는 그대로 켜져 있다).
 * ⚠ `Secure` 를 안 붙인다 — 이 앱은 사내 LAN 의 **http** 로 돌고, 붙이면 쿠키가 아예
 *   안 심긴다(그러면 사람마다 매 요청이 새 id 가 되고 가닥이 하나도 안 열린다).
 */

/*  ⚠⚠ **이것은 신원이 아니다**(보안 검토 2026-11-26). 서버가 서명하지 않은 값이고,
 *    사람이 **쿠키를 버리면 새 id** 를 받는다 ⇒ 여기에 건 상한(사람별 시간당 30)은
 *    **정직한 브라우저**에만 걸린다. 그래도 이 id 가 하는 일은 그대로 참이다:
 *      · **가닥을 가른다** — 다른 브라우저가 남의 대화를 못 읽는다(id 를 모른다).
 *      · **원장에 누가 썼나를 적는다**(지어낸 머리글이 아니라 우리가 심은 값).
 *    상한을 못 피하게 하려면 로그인을 켜거나(설정 하나) 전역 시간당 상한을 더하거나
 *    서버가 서명한 id 를 써야 하고, 그것은 **오너 결정**이다. 까닭은 `config.toml`
 *    의 `questions_per_hour_per_user` 옆에 적어 뒀다.
 */

/** 쿠키 이름. **한 자리**에 적는다 — 미들웨어와 BFF 가 이것만 본다. */
export const ANON_COOKIE = 'raven-anon'

/** 받아들이는 꼴. `anon-` + 12자리 16진수. */
const ANON_RE = /^anon-[0-9a-f]{12}$/

/** 하루보다 길게 — 사람이 어제 물은 가닥을 오늘 다시 열 수 있어야 한다. */
export const ANON_MAX_AGE = 60 * 60 * 24 * 30

/**
 * 새 id 하나. **엣지에서도 돈다** — `crypto.getRandomValues` 는 미들웨어 묶음에도 있다
 * (`node:crypto` 를 쓰면 미들웨어 빌드가 깨진다).
 */
export function newAnonId(): string {
  const b = new Uint8Array(6)
  crypto.getRandomValues(b)
  let hex = ''
  for (const x of b) {
    hex += x.toString(16).padStart(2, '0')
  }
  return `anon-${hex}`
}

/**
 * `Cookie:` 머리글에서 쓸 만한 id 를 꺼낸다. 없거나 꼴이 틀리면 `null`.
 *
 * ⚠ 직접 가른다 — 미들웨어의 `request.cookies` 와 라우트의 `req.headers` 가 서로 다른
 *   물건이고, 둘이 **같은 규칙**을 봐야 해서 가장 낮은 자리(머리글)에서 읽는다.
 */
export function anonFromCookieHeader(header: string | null): string | null {
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i < 0) {
      continue
    }
    if (part.slice(0, i).trim() !== ANON_COOKIE) {
      continue
    }
    const v = part.slice(i + 1).trim()
    return ANON_RE.test(v) ? v : null
  }
  return null
}

/** `Set-Cookie` 한 줄. 속성을 **두 자리에 적지 않는다.** */
export function anonSetCookie(id: string): string {
  return (
    `${ANON_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; ` +
    `Max-Age=${ANON_MAX_AGE}`
  )
}
