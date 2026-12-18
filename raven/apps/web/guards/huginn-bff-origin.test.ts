import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

/*  ⚠ **정적** import 여야 한다 — 경로를 변수에 담아 `await import(ROUTE)` 로 부르면
    Vite 가 그 글자를 분석하지 못해 `../../` 를 흘리고 `/web-astryx/...` 를 찾는다
    (2026-11-24 실측: 시험 아홉이 전부 「모듈을 못 찾는다」로 빨개졌다 — 코드가
    아니라 **하네스**가 틀린 것이었다). */
/*  ★ [PASS 5.0] 세션 읽기만 **흉내** 낸다 — 문지기는 진짜 코드를 돈다.
    까닭: 이 못은 route 를 **불러서** 재고(글자로 읽지 않는다), 그 모듈이 이제
    `next-auth` 를 끌고 온다. vitest 해석 경로에서 next-auth 의 `env.js` 가
    `next/server` 를 못 찾는다(실측 2026-11-26). 세션은 이 못의 과녁이 아니다 —
    과녁은 **Origin·Host·Sec-Fetch-Site** 다. ⇒ 로그인한 사람으로 두고 잰다.
    ⚠ 흉내가 문지기를 **건너뛰지 않는다**: 세션이 있어도 아래 단언들이 403·400 을
      기대한다. 그것이 이 파일이 지키는 사실이다. */
vi.mock('../../web-astryx/src/auth', () => ({
  auth: async () => ({user: {email: 'desk.test@argus.local'}}),
}))

import {GET, POST} from '../../web-astryx/app/api/huginn/[...path]/route'

/* Huginn BFF 의 문지기 — **글자가 아니라 «도는 것»을 센다** (PASS 3.1, 2026-11-24).
 *
 * ⚠ 옆의 `huginn-post.test.ts` 는 라우트의 **소스 글자**를 읽는다. 그 자는 「선이 어디
 *   그어져 있나」를 지키지만 **「그 선이 실제로 막나」는 못 본다** — PASS 3 에서 플랜트가
 *   그 약점을 두 번 찔렀다(`&& false` 로 분기 무력화 · `/^.*$/` 로 목록 넓히기).
 * ⇒ 이 파일은 핸들러를 **진짜로 불러서** 상태코드를 센다. 그리고 더 중요한 것 —
 *   거절된 경우에 **upstream 을 부르지 않았는지**를 센다. 「403 을 돌려줬다」와
 *   「저쪽에 안 보냈다」는 다른 사실이고, 뒤쪽이 돈과 자료를 지킨다.
 *
 * ★★★ PASS 3 가 남긴 구멍: `Origin` 이 **아예 없으면** 통과했다(`if (origin && …)`).
 *   브라우저는 교차출처 POST 에 `Origin` 을 반드시 붙이지만, **붙이지 않는 것**(curl ·
 *   오래된 클라이언트 · 일부 확장)도 그 길로 들어온다. 상태를 바꾸는 요청에서
 *   **「없으면 통과」는 「아무나 통과」와 같다.**
 */

const SELF = 'http://127.0.0.1:3179'

type Handler = (
  req: Request,
  ctx: {params: Promise<{path: string[]}>},
) => Promise<Response>

let calls: string[] = []

beforeEach(() => {
  calls = []
  /*  upstream 을 **가짜로** 세운다. 진짜로 부르면 ① 서버가 떠 있어야 하고
      ② 돈이 들고 ③ 「안 불렀나」를 셀 수가 없다. */
  vi.stubGlobal('fetch', async (input: unknown) => {
    calls.push(String((input as {url?: string})?.url ?? input))
    return new Response('{"ok":true}', {
      status: 200,
      headers: {'content-type': 'application/json'},
    })
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function post(headers: Record<string, string>, path = 'ask') {
  const req = new Request(`${SELF}/api/huginn/${path}`, {
    method: 'POST',
    headers: {host: '127.0.0.1:3179', ...headers},
    body: '{"question":"x"}',
  })
  return (POST as Handler)(req, {params: Promise.resolve({path: path.split('/')})})
}

async function get(headers: Record<string, string>, path = 'agents') {
  const req = new Request(`${SELF}/api/huginn/${path}`, {
    headers: {host: '127.0.0.1:3179', ...headers},
  })
  return (GET as Handler)(req, {params: Promise.resolve({path: path.split('/')})})
}

const JSON_CT = {'content-type': 'application/json'}

describe('Huginn BFF 문지기 — 실제로 막나', () => {
  it('① 낯선 Origin → 403', async () => {
    const r = await post({...JSON_CT, origin: 'https://evil.example'})
    expect(r.status).toBe(403)
  })

  it('② ★ Origin 이 **없으면** → 403 (상태를 바꾸는 요청)', async () => {
    /*  PASS 3 는 여기서 **통과**시켰다. 브라우저는 교차출처 POST 에 `Origin` 을 반드시
        붙이므로 「없으면 안전하다」고 읽기 쉽지만, 붙이지 않는 클라이언트도 같은 문으로
        들어온다 — **「없으면 통과」는 「아무나 통과」와 같다.** */
    const r = await post({...JSON_CT})
    expect(r.status).toBe(403)
  })

  it('③ Sec-Fetch-Site: cross-site → 403', async () => {
    const r = await post({
      ...JSON_CT,
      origin: SELF,
      'sec-fetch-site': 'cross-site',
    })
    expect(r.status).toBe(403)
  })

  it('④ ★ POST 에 Sec-Fetch-Site: none → 403 (주소창 직행은 POST 가 아니다)', async () => {
    /*  `none` 은 「사용자가 주소창에 쳤다」는 뜻이고 **POST 에는 올 수 없다.**
        GET 에서는 정상이라 허용하지만, 상태를 바꾸는 요청에서는 거절한다. */
    const r = await post({...JSON_CT, origin: SELF, 'sec-fetch-site': 'none'})
    expect(r.status).toBe(403)
  })

  it('⑤ text/plain 몸통 → 415 (폼으로 쏘는 CSRF 를 막는 자)', async () => {
    const r = await post({
      'content-type': 'text/plain',
      origin: SELF,
      'sec-fetch-site': 'same-origin',
    })
    expect([403, 415]).toContain(r.status)
  })

  it('⑥ 제대로 된 같은 출처 요청 → 200', async () => {
    const r = await post({
      ...JSON_CT,
      origin: SELF,
      'sec-fetch-site': 'same-origin',
    })
    expect(r.status).toBe(200)
    expect(calls.length, 'upstream 을 불렀어야 한다').toBe(1)
  })

  it('★★★ 거절된 경우에는 **upstream 을 한 번도 안 부른다**', async () => {
    /*  이쪽이 더 중요한 단언이다. 403 을 돌려주면서 저쪽에 이미 보냈다면
        예산은 타고 자료는 흘러간 뒤다 — 「막았다」가 아니다. */
    await post({...JSON_CT, origin: 'https://evil.example'})
    await post({...JSON_CT})
    await post({...JSON_CT, origin: SELF, 'sec-fetch-site': 'cross-site'})
    await post({'content-type': 'text/plain', origin: SELF})
    await post({...JSON_CT, origin: SELF}, 'committee/rerun')
    expect(calls, `upstream 을 ${calls.length}번 불렀다`).toEqual([])
  })

  it('GET 도 같은 문지기를 지난다 — GET 도 자료를 **내보낸다**', async () => {
    expect((await get({origin: 'https://evil.example'})).status).toBe(403)
    expect((await get({'sec-fetch-site': 'cross-site'})).status).toBe(403)
    expect(calls, 'upstream 을 불렀다').toEqual([])
    /*  GET 은 `Origin` 이 없는 것이 정상이다(주소창·새로 고침) ⇒ 통과해야 한다.
        읽기 전용이고, 막으면 화면이 제 자료를 못 받는다. */
    expect((await get({})).status).toBe(200)
  })

  it('낯선 Host → 400 (DNS 리바인딩이 여기서 끝난다)', async () => {
    const req = new Request(`${SELF}/api/huginn/ask`, {
      method: 'POST',
      headers: {host: 'evil.example', ...JSON_CT, origin: 'http://evil.example'},
      body: '{}',
    })
    const r = await (POST as Handler)(req,
                                      {params: Promise.resolve({path: ['ask']})})
    expect(r.status).toBe(400)
    expect(calls).toEqual([])
  })
})
