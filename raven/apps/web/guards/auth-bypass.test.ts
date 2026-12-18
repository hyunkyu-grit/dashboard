import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { allLoopback, isLocalRequest } from '../../web-astryx/src/auth.config'

/* 개발용 로그인 건너뛰기 — **두 가지**를 센다 [OWNER 2026-11-26].
 *
 * ① `isLocalRequest` 가 「이 기계에서 왔나」를 맞히나. 이 함수가 느슨해지면 랜에서
 *    들어온 사람이 문을 그냥 지나간다 — 그런데 **그때도 화면은 똑같이 뜬다.**
 *    고장이 보이지 않으므로 검사가 아니면 아무도 모른다.
 * ② 그 분기가 **`/api/*` 를 401 로 끊은 뒤에** 있나. 순서가 바뀌면 BFF 가 같이
 *    열리고, 그쪽은 돈이 드는 길(`ask`)과 DB 를 들고 있다. 순서는 돌려 봐야 아는
 *    것이 아니라 **소스의 줄 번호**로 알 수 있다.
 */

/** `Headers` 하나 짓기 — 빈 값은 「머리글이 없다」로 둔다. */
function h(xff: string | null, host: string | null): Headers {
  const out = new Headers()
  if (xff !== null) out.set('x-forwarded-for', xff)
  if (host !== null) out.set('host', host)
  return out
}

describe('isLocalRequest', () => {
  it('루프백에서 온 요청은 참이다', () => {
    expect(isLocalRequest(h('127.0.0.1', '127.0.0.1:3179'))).toBe(true)
    expect(isLocalRequest(h('::1', '[::1]:3179'))).toBe(true)
    expect(isLocalRequest(h('::ffff:127.0.0.1', 'localhost:3179'))).toBe(true)
  })

  it('랜 주소로 들어온 요청은 거짓이다', () => {
    expect(isLocalRequest(h('203.0.113.31', '203.0.113.31:3179'))).toBe(false)
  })

  it('한쪽만 루프백이면 거짓이다 — 둘 다여야 한다', () => {
    /* 랜에서 온 사람이 `Host` 만 루프백으로 적은 꼴. */
    expect(isLocalRequest(h('203.0.113.31', '127.0.0.1:3179'))).toBe(false)
    /* 루프백에서 왔지만 랜 주소로 걸었다 — 그 자리는 랜과 같은 문을 써야 한다. */
    expect(isLocalRequest(h('127.0.0.1', '203.0.113.31:3179'))).toBe(false)
  })

  it('머리글이 없으면 닫는 쪽으로 넘어진다', () => {
    expect(isLocalRequest(h(null, '127.0.0.1:3179'))).toBe(false)
    expect(isLocalRequest(h('127.0.0.1', null))).toBe(false)
    expect(isLocalRequest(h(null, null))).toBe(false)
  })

  it('프록시가 겹친 `x-forwarded-for` 는 **첫 칸**을 본다', () => {
    expect(isLocalRequest(h('203.0.113.31, 127.0.0.1', '127.0.0.1:3179'))).toBe(false)
  })
})

describe('allLoopback — 묶인 자리', () => {
  it('전부 루프백일 때만 참이다', () => {
    expect(allLoopback(['127.0.0.1'])).toBe(true)
    expect(allLoopback(['127.0.0.1', '127.0.0.1'])).toBe(true)
    expect(allLoopback(['::1', '127.0.0.1'])).toBe(true)
  })

  it('랜에 나간 자리가 **하나라도** 있으면 거짓이다', () => {
    /* `next dev` 를 `-H` 없이 띄우면 여기가 `::` 나 `0.0.0.0` 이 된다(실측). */
    expect(allLoopback(['0.0.0.0'])).toBe(false)
    expect(allLoopback(['::'])).toBe(false)
    /* 하나는 루프백이어도 — 바깥에서 닿는 자리가 남아 있으면 같은 말이다. */
    expect(allLoopback(['0.0.0.0', '127.0.0.1'])).toBe(false)
    expect(allLoopback(['203.0.113.31', '127.0.0.1'])).toBe(false)
  })

  it('못 셌으면 **닫는 쪽**이다 — 빈 목록은 거짓', () => {
    /* `_getActiveHandles` 는 공개 API 가 아니다. 사라지면 여기로 떨어지고,
       그때 「모른다」를 「안전하다」로 읽으면 문이 열린 채 조용하다. */
    expect(allLoopback([])).toBe(false)
  })
})

describe('auth.config.ts', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '..', '..', 'web-astryx', 'src', 'auth.config.ts'),
    'utf8',
  )

  it('스위치가 **빌드한 서버에서는 안 켜진다**', () => {
    /* `register_raven_tasks.ps1` 의 `Raven-web` 은 **같은 디렉터리**에서 `next start` 를
       돌려 **같은 `.env.local`** 을 읽는다 ⇒ env 파일 두는 규율만으로는 랜으로 나가는
       자가 이 문을 연다(보안 검토가 잡았다, 2026-11-26). 코드에서 끊는다. */
    expect(src).toContain("process.env.NODE_ENV !== 'production'")
    expect(src).toContain("process.env.RAVEN_AUTH_BYPASS === '1'")
  })

  it('스위치가 **묶인 자리**를 보고 결정한다 — 선언이 아니라 소켓', () => {
    /* `bypassActive()` = 요청한 것 × 귀를 연 자리가 전부 루프백. 이 곱이 끊기면
       머리글만 남고, 머리글은 랜에서 `curl` 로 지어낼 수 있다 [OWNER 2026-11-26]. */
    expect(src).toContain('_getActiveHandles')
    expect(src).toMatch(/_bound = allLoopback\(listeningAddresses\(\)\)/)
    expect(src).toMatch(/export function bypassActive\(\)/)
  })
})

describe('middleware.ts', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '..', '..', 'web-astryx', 'middleware.ts'),
    'utf8',
  )

  it('건너뛰기 분기가 `/api/*` 401 **뒤에** 있다', () => {
    const api = src.indexOf("const isApi = nextUrl.pathname.startsWith('/api/')")
    const four01 = src.indexOf("status: 401")
    const skip = src.indexOf('bypassActive() && isLocalRequest')
    expect(api).toBeGreaterThan(-1)
    expect(four01).toBeGreaterThan(-1)
    expect(skip).toBeGreaterThan(four01)
  })

  it('건너뛰기는 **묶인 자리 + 머리글** 둘과 같이만 쓰인다', () => {
    /* `BYPASS_REQUESTED`(= 사람이 켜 달라고 했나)를 문 여는 데 **직접** 쓰는 분기가
       생기면 빨개진다 — 그 값에는 묶인 자리가 안 들어 있다. 쓰이는 자리는 임포트와
       기동 로그 둘뿐이다. */
    const uses = src.match(/BYPASS_REQUESTED/g) ?? []
    expect(uses.length).toBe(2)
    expect(src).toContain('if (bypassActive() && isLocalRequest(request.headers))')
  })

  it('켜 달라 했는데 안 켜졌으면 **기동 줄이 까닭을 적는다**', () => {
    /* 조용히 안 켜지면 사람은 로그인 화면을 보고 「스위치가 고장났다」고 읽는다. */
    expect(src).toContain("'auth bypass ON (local only)'")
    expect(src).toContain('auth bypass OFF — server is not bound to loopback only')
  })
})
