import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* `/v2` 의 POST — **계산은 열고, 북을 바꾸는 것은 영구히 닫는다** (2026-11-10).
 *
 * [OWNER 2026-11-10] 「허용하세요」 → 「**넓혀서 계산 성능이 많이 필요하거나 한 것들을
 * 백엔드에 몰아줘야지** 당연히 · 당연히 **백엔드 서버가 있어야** 하는 거야」.
 *
 * ★ 그래서 이것은 「구멍 하나」가 아니라 **선**이다. v2 의 POST 를 전수로 세면(열둘)
 *   둘로 깨끗이 갈린다 — 계산만 하는 넷(`instruments/expand`·`simulate`·
 *   `credit-curve/series`·`market-data/live`)과 **가동 중인 북을 바꾸는** `paper/` 여덟.
 *   원래 금지(「북을 건드릴 수 있다」)의 까닭이 정확히 그 여덟이다.
 *
 * ★ 이 가드가 지키는 것은 코드가 도는 모양이 아니라 **선의 자리**다. 선은 조용히
 *   움직인다 — 다음 사람이 「`paper/trade` 도 결국 한 줄이잖아」 하면 그때부터 허용목록은
 *   원장이 아니라 **습관**이 된다. 그래서 ① 허용목록을 글자로 못 박고 ② `paper/` 금지를
 *   **따로** 세며 ③ 그 금지가 허용목록보다 **먼저** 돌게 한다.
 *
 * ⚠ **왜 글자를 세나** — 이 라우트는 Next 런타임(요청·params)이 있어야 돌아서 단위로
 *   부르기 어렵다. 그래서 «사용의 모양»을 센다: 허용목록 리터럴 · 목록 밖을 막는 분기 ·
 *   upstream 을 **부르기 전에** 막는 순서 · `paper/` 금지가 먼저 도는가. 글자 세기의 약점은 알고 있으므로
 *   `plant.py` 가 이 셋을 **실제로 심어** 빨개지는지 증명한다.
 */

const ROUTE = path.join(__dirname, '..', 'app', 'api', 'v2', '[...path]', 'route.ts')

function source(): string {
  expect(fs.existsSync(ROUTE), `BFF 라우트가 없다: ${ROUTE}`).toBe(true)
  return fs.readFileSync(ROUTE, 'utf8')
}

/** 주석을 걷는다 — 「무엇을 금지했다」고 적은 **설명문**이 선언으로 세어지면 안 된다. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

describe('`/v2` POST — 계산은 열고 북을 바꾸는 것은 닫는다', () => {
  it('허용목록이 **계산용 넷**이다 — 늘리면 빨개진다', () => {
    const body = code(source())
    const m = /const POST_ALLOWED[^=]*=\s*\[([^\]]*)\]/.exec(body)
    expect(m, '`POST_ALLOWED` 목록을 못 찾았다 — 이름을 바꿨나?').toBeTruthy()
    const items = ((m as RegExpExecArray)[1] ?? '')
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean)
    /* ★ **더 구체적인 검사를 먼저** 둔다. 둘 다 같은 결함을 보지만, 먼저 말하는 쪽이
       다음 사람이 읽을 문장을 정한다 — 「목록이 바뀌었다」보다 「북을 바꾸는 경로가
       들어왔다」가 **무엇이 위험한지**를 말한다(전수가 2026-11-10 에 그걸 가르쳤다). */
    /* ⛔ **상태를 바꾸는 것**이 섞여 들어오지 않았나. `paper/` 만 보면 모자란다 —
       2026-11-10 에 `market-data/live` 가 **이름만 읽기처럼 보여** 허용목록에 들어갔고
       보안 검토가 잡았다(핸들러가 `update_live` 로 라이브 스냅샷을 **쓴다**).
       ⇒ 이름이 아니라 **금지 목록과 대사**한다. */
    const never = /const POST_NEVER[^=]*=\s*\[([^\]]*)\]/.exec(body)
    const banned = ((never as RegExpExecArray)[1] ?? '')
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean)
    expect(banned, '`POST_NEVER` 가 비었다').not.toEqual([])
    expect(
      items.filter((s) => banned.some((b) => s === b || s.startsWith(b))),
      '상태를 바꾸는 경로가 허용목록에 들어왔다',
    ).toEqual([])
    expect(
      items,
      '허용목록이 바뀌었다. 넓히는 것은 **새 오너 결정**이다 — 원장(CLAUDE.md)을 먼저 보라.',
    ).toEqual(['instruments/expand', 'simulate', 'credit-curve/series'])
  })

  it('목록 밖이면 **upstream 을 부르기 전에** 끊는다', () => {
    const body = code(source())
    const post = body.slice(body.indexOf('export async function POST'))
    expect(post.length, 'POST 핸들러가 없다').toBeGreaterThan(0)

    const guardAt = post.search(/if\s*\(!POST_ALLOWED\.includes\(/)
    const fetchAt = post.search(/fetch\(/)
    expect(guardAt, '목록 밖을 막는 분기가 없다').toBeGreaterThanOrEqual(0)
    expect(fetchAt, 'POST 가 upstream 을 안 부른다').toBeGreaterThanOrEqual(0)
    /* ★ 순서가 규율이다 — 저쪽에 보내 놓고 응답으로 가르면 **이미 늦다.** */
    expect(guardAt, '막는 자리가 `fetch` 보다 뒤에 있다').toBeLessThan(fetchAt)
  })

  it('막을 때 **405** 로 답한다 — 「없다(404)」도 「고장(500)」도 아니다', () => {
    const body = code(source())
    const post = body.slice(body.indexOf('export async function POST'))
    const head = post.slice(0, post.search(/fetch\(/))
    expect(head, '막는 응답이 405 가 아니다').toMatch(/status:\s*405/)
  })

  it('⑤ **`paper/` 는 영구 금지** — 허용목록보다 세고, 먼저 돈다', () => {
    /* ★ 허용목록은 사람이 늘릴 수 있다. 그래서 되돌릴 수 없는 일(가동 중인 북 수정)은
       목록이 아니라 **코드가** 거부해야 한다 — 누가 실수로 `paper/trade` 를 목록에
       적어 넣어도 막히도록. */
    const body = code(source())
    expect(body, '`POST_NEVER` 가 없다 — 북을 바꾸는 경로를 막는 자가 없다').toMatch(
      /const POST_NEVER[^=]*=\s*\[[^\]]*'paper\/'[^\]]*'market-data\/live'/,
    )
    const post = body.slice(body.indexOf('export async function POST'))
    const neverAt = post.search(/POST_NEVER\.some\(/)
    const allowAt = post.search(/!POST_ALLOWED\.includes\(/)
    expect(neverAt, '절대 금지를 보는 자리가 없다').toBeGreaterThanOrEqual(0)
    expect(allowAt, '허용목록을 보는 자리가 없다').toBeGreaterThanOrEqual(0)
    /* 순서가 규율이다 — 금지가 **먼저** 돌아야 허용목록의 실수를 덮는다. */
    expect(neverAt, '절대 금지가 허용목록보다 뒤에 있다').toBeLessThan(allowAt)
    /* 막을 때 **403**(금지)이다 — 405(방법 아님)와 뜻이 다르다. */
    expect(post.slice(0, allowAt), '금지가 403 이 아니다').toMatch(/status:\s*403/)
  })

  it('GET 은 **그대로 열려 있다** — 이 변경이 읽기를 좁히지 않았다', () => {
    const body = code(source())
    expect(body, 'GET 핸들러가 사라졌다').toMatch(/export async function GET/)
    expect(
      body.slice(body.indexOf('export async function GET'), body.indexOf('export async function POST')),
      'GET 에 허용목록이 걸렸다 — 읽기는 전부 열려 있어야 한다',
    ).not.toMatch(/POST_ALLOWED/)
  })
})
