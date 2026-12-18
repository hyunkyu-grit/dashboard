import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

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

/* `/api/feedback` 도 `/api/ask` 와 **같은 문지기**를 지나나 (PASS 4).
 *
 * ★★★ 허용목록에 길을 하나 더하면 **그 길도 같은 문을 지나는지**를 따로 세야 한다.
 *   「목록에 넣었다」와 「문지기가 그 길에도 선다」는 다른 사실이고, PASS 3.1 에서
 *   `Origin` 이 **없는** POST 가 `/api/ask` 를 그대로 지나간 적이 있다.
 *
 * ⚠ 가장 중요한 단언은 상태코드가 아니라 **거절된 경우에 upstream 호출이 0 회**인 것이다.
 *   403 을 돌려주면서 저쪽에 이미 보냈다면 줄은 이미 원장에 적힌 뒤다.
 */

const SELF = 'http://127.0.0.1:3179'
const JSON_CT = {'content-type': 'application/json'}

type Handler = (
  req: Request,
  ctx: {params: Promise<{path: string[]}>},
) => Promise<Response>

let calls: string[] = []

beforeEach(() => {
  calls = []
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

async function feedback(headers: Record<string, string>) {
  const req = new Request(`${SELF}/api/huginn/feedback`, {
    method: 'POST',
    headers: {host: '127.0.0.1:3179', ...headers},
    body: JSON.stringify({threadId: 't1', turn: 1, vote: 1}),
  })
  return (POST as Handler)(req, {params: Promise.resolve({path: ['feedback']})})
}

describe('/api/feedback — /api/ask 와 같은 문지기', () => {
  const table: Array<[string, Record<string, string>, number]> = [
    ['① 낯선 Origin', {...JSON_CT, origin: 'https://evil.example'}, 403],
    ['② Origin 없음', {...JSON_CT}, 403],
    ['③ Sec-Fetch-Site: cross-site',
     {...JSON_CT, origin: SELF, 'sec-fetch-site': 'cross-site'}, 403],
    ['④ Sec-Fetch-Site: none (POST 에는 올 수 없다)',
     {...JSON_CT, origin: SELF, 'sec-fetch-site': 'none'}, 403],
    ['⑤ text/plain 몸통',
     {'content-type': 'text/plain', origin: SELF, 'sec-fetch-site': 'same-origin'}, 415],
    ['⑥ 낯선 Host',
     {host: 'evil.example', ...JSON_CT, origin: 'http://evil.example'}, 400],
    ['⑦ 제대로 된 같은 출처',
     {...JSON_CT, origin: SELF, 'sec-fetch-site': 'same-origin'}, 200],
  ]

  for (const [name, headers, want] of table) {
    it(`${name} → ${want}`, async () => {
      const r = await feedback(headers)
      expect(r.status).toBe(want)
      /*  200 이 아닌 것은 **전부** upstream 을 안 불러야 한다. */
      expect(calls.length, `upstream 을 ${calls.length}번 불렀다`).toBe(
        want === 200 ? 1 : 0,
      )
    })
  }

  it('★ 거절 일곱을 이어 보내도 upstream 호출은 **0**', async () => {
    for (const [, headers, want] of table) {
      if (want !== 200) {
        await feedback(headers)
      }
    }
    expect(calls).toEqual([])
  })

  it('GET /api/huginn/feedback 은 **열려 있지 않다** — 읽을 것이 아니다', async () => {
    const req = new Request(`${SELF}/api/huginn/feedback`, {
      headers: {host: '127.0.0.1:3179'},
    })
    const r = await (GET as Handler)(req, {
      params: Promise.resolve({path: ['feedback']}),
    })
    expect(r.status).toBe(404)
    expect(calls).toEqual([])
  })

  it('허용목록 밖 POST 는 그대로 막힌다 — `feedback` 이 문을 열어 주지 않았다', async () => {
    for (const path of ['views', 'committee/rerun', 'feedback/all']) {
      const req = new Request(`${SELF}/api/huginn/${path}`, {
        method: 'POST',
        headers: {host: '127.0.0.1:3179', ...JSON_CT, origin: SELF,
                  'sec-fetch-site': 'same-origin'},
        body: '{}',
      })
      const r = await (POST as Handler)(req, {
        params: Promise.resolve({path: path.split('/')}),
      })
      expect(r.status, path).toBe(405)
    }
    expect(calls).toEqual([])
  })
})
