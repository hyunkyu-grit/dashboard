import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* Huginn BFF 의 POST — **`ask` 하나만 열린다** (PASS 3, 2026-11-24).
 *
 * ★ 이 가드가 지키는 것은 코드가 도는 모양이 아니라 **선의 자리**다. 선은 조용히
 *   움직인다 — 다음 사람이 「committee 도 읽기만 하잖아」 하면 그때부터 허용목록은
 *   원장이 아니라 **습관**이 된다. `/v2` 에서 정확히 그 말로 `market-data/live` 가
 *   들어갔고(핸들러가 라이브 스냅샷을 **쓴다**) 보안 검토가 잡았다.
 *   ⇒ ★★★ **경로 이름으로 가르지 말고 저쪽이 무엇을 «하는지»를 읽어라.**
 *
 * ★ 그리고 **사용자를 BFF 가 적는가**를 센다. 지금은 인증이 없어 값이 `local` 하나뿐
 *   이지만, 브라우저가 보낸 `X-Raven-User` 를 읽으면 인증이 들어오는 판에 사용자별
 *   상한이 **브라우저가 적는 글자**에 걸린다. 값이 하나뿐인 지금 규율을 세우는 것이 싸다.
 *
 * ⚠ **왜 글자를 세나** — 이 라우트는 Next 런타임(요청·params)이 있어야 돌아서 단위로
 *   부르기 어렵다. 그래서 «사용의 모양»을 센다: 허용목록 리터럴 · 목록 밖을 막는 분기 ·
 *   upstream 을 **부르기 전에** 막는 순서 · 사용자를 상수로 적는가 · SSE 를 **흘려
 *   보내는가**. 글자 세기의 약점은 알고 있다 — 그래서 아래 마지막 검사는 「`await
 *   r.text()` 로 받아서 돌려주지 않는가」처럼 **반대 모양**도 같이 센다.
 *
 * ⚠ 이 시험이 `apps/web/guards/` 에 있는 까닭: 재는 자(`vitest`)가 그쪽에만 있고
 *   루트의 `pnpm test` 가 `@argus/web` 만 돌린다. 라우트는 `apps/web-astryx` 에 있고
 *   이 시험은 그 파일의 **글자만 읽는다** — `apps/web` 의 행동은 바꾸지 않는다.
 */

const ROUTE = path.join(
  __dirname, '..', '..', 'web-astryx', 'app', 'api', 'huginn', '[...path]', 'route.ts',
)

function source(): string {
  expect(fs.existsSync(ROUTE), `Huginn BFF 라우트가 없다: ${ROUTE}`).toBe(true)
  return fs.readFileSync(ROUTE, 'utf8')
}

/** 주석을 걷는다 — 「무엇을 금지했다」고 적은 **설명문**이 선언으로 세어지면 안 된다.
 *
 * ★ 이 리포에서 그 실수가 났다: 검사기가 주석을 안 걷어 「무엇을 지웠다」고 적은
 *   설명문을 선언으로 세었고, 그래서 다음 사람이 **설명을 지워** 초록을 얻었다.
 */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

function listOf(body: string, name: string): string[] {
  const m = new RegExp(`const ${name}[^=]*=\\s*\\[([^\\]]*)\\]`).exec(body)
  expect(m, `\`${name}\` 목록을 못 찾았다 — 이름을 바꿨나?`).toBeTruthy()
  return ((m as RegExpExecArray)[1] ?? '')
    .split(',')
    .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean)
}

describe('Huginn BFF POST — `ask` 하나만', () => {
  it('★★★ 문지기가 **GET·POST 둘 다** 에, upstream 을 부르기 전에 선다', () => {
    /* ⛔⛔ 첫 판에 **이것이 없었다**(보안 검토가 잡았다, 2026-11-24). upstream 에
       `Host`·`Origin` 문지기를 세워 뒀는데 **BFF 가 그것을 세탁했다** — 서버-서버
       호출이라 `Origin` 이 없고, 그래서 저쪽 검사가 **원리상 우리를 못 본다.**
       아무 웹페이지가 `localhost:3179/api/huginn/ask` 로 쏘면 예산이 타고
       **응답이 그 페이지로 흘러 DB 내용이 나간다.**
       ⇒ ★★★ **방어는 «요청이 처음 닿는 곳»에 있어야 한다.** */
    const body = code(source())
    expect(body, 'gate() 가 없다').toMatch(
      /function gate\(req: Request, changing: boolean\)/,
    )
    /*  ★ 읽기와 바꾸기에 **다른 기대**를 넘기는가. 둘 다 `false` 로 부르면
        빈 Origin 검사가 POST 에서도 안 돈다 — 서명만 바뀌고 뜻은 안 바뀐 꼴이다. */
    expect(body, 'GET 이 changing=false 로 안 부른다').toMatch(
      /gate\(req, false\)/,
    )
    expect(body, 'POST 가 changing=true 로 안 부른다').toMatch(
      /gate\(req, true\)/,
    )
    for (const fn of ['GET', 'POST']) {
      const i = body.indexOf(`export async function ${fn}`)
      expect(i, `${fn} 이 없다`).toBeGreaterThan(-1)
      const seg = body.slice(i, i + 900)
      /*  ⚠ 깃발까지 보지 않는다 — 어느 쪽 기대로 부르는지는 위 시험이 따로 센다.
          여기서는 「부르나」만 본다. */
      expect(seg, `${fn} 이 문지기를 안 부른다`).toMatch(
        /const blocked = gate\(req, (?:true|false)\)/,
      )
      /* **부르기 전**인가 — 뒤에 서면 막은 것이 아니다. */
      const g = seg.indexOf('gate(req)')
      const f = seg.indexOf('fetch(')
      if (f > -1) {
        expect(g, `${fn} 에서 문지기가 fetch 뒤에 있다`).toBeLessThan(f)
      }
    }
  })

  it('문지기가 **Host·Origin·Sec-Fetch-Site 셋**을 본다', () => {
    const body = code(source())
    const g = body.slice(body.indexOf('function gate'))
    /*  ⚠ [Q4 · 5.0] `LOOPBACK` → `myHosts()` — 랜 주소로도 들어온다. */
    expect(g, 'Host 를 안 본다').toMatch(/myHosts[(][)][.]has[(]hostName[(]host[)][)]/)
    /* ★ `Origin` 은 **상수와 대지 않는다** — 우리가 응답하고 있는 그 주소와 댄다.
       포트는 어느 워크트리가 떴느냐에 따라 달라지고, 상수로 못박으면 다른 포트에서
       **모든 요청이 막힌다**(2026-11-24 실측: 그래서 한 번 막혔다).
       목록을 짓는 자리는 `allowedOrigins()` **하나**다. */
    expect(g, 'Origin 을 허용 목록과 안 댄다').toMatch(
      /!allowedOrigins[(]host[)][.]has[(]origin[)]/,
    )
    /*  ★★★ **바꾸는 요청에 `Origin` 이 없으면 거절**하는가 (PASS 3.1 에서 메운 구멍).
        앞 판은 `if (origin && …)` 이라 **없으면 통과**했고 실측에서 `Origin` 없는
        POST 가 upstream 까지 갔다. **「없으면 통과」는 「아무나 통과」와 같다.** */
    expect(g, '빈 Origin 인 POST 를 안 막는다').toMatch(/changing && !origin/)
    /* ★ `Sec-Fetch-Site` 는 `Origin` 을 안 붙이는 단순 GET 까지 잡는 자다. 브라우저만
       붙이고 **위조할 수 없다**(금지 머리글). */
    expect(g, 'Sec-Fetch-Site 를 안 본다').toMatch(/sec-fetch-site/)
  })

  it('루프백 목록이 **루프백만** 담는다 — 패턴을 돌려서 센다', () => {
    /* ★★★ 「목록이 있나」가 아니라 **「무엇을 통과시키나」**를 센다. GET 허용목록에서
       같은 병을 밟았다(`/^.*$/` 를 끼워도 초록이었다). 여기서는 `0.0.0.0` 이나
       `evil.com` 이 목록에 섞여 들어오면 빨개진다. */
    const body = code(source())
    /*  ⚠ `[^]]*` 는 못 쓴다 — 목록 안에 `'[::1]'` 이 있어서 **첫 `]` 에서 멈춘다**
        (내가 그 값을 직접 적어 놓고 못 세는 자를 썼다). 닫는 `])` 까지 게으르게 먹는다. */
    const m = /const LOOPBACK = new Set[(][[]([\s\S]*?)[\]][)]/.exec(body)
    expect(m, 'LOOPBACK 목록을 못 찾았다').toBeTruthy()
    const names = ((m as RegExpExecArray)[1] ?? '')
      .split(',')
      .map((x) => x.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean)
    expect(names.length, '목록이 비었다').toBeGreaterThan(0)
    for (const n of names) {
      expect(
        ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(n),
        `${n} 은 루프백이 아니다 — 목록에 들어오면 바깥에서 부를 수 있다`,
      ).toBe(true)
    }
    /*  ★★★ [OWNER Q4 · PASS 5.0] 이제 **랜 주소로도** 들어온다 ⇒ `Host` 검사가
        루프백 + **이 기계의 제 주소**를 본다(`myHosts`). 넓힌 것이 아니라 우리
        주소를 **알게** 된 것이다 — 그 집합은 `os.networkInterfaces()` 가 세고,
        `evil.com`(DNS 리바인딩이 바꾸는 것은 **이름**이다)은 거기 없으므로
        여전히 막힌다.
        ⚠ 그래서 **「아무 Host 나 통과」가 아닌지**를 못으로 박는다 — 검사 자체가
        사라지거나 상수 `true` 가 되면 빨개진다. */
    expect(body, 'myHosts() 가 없다 — Host 를 무엇과 견주나').toMatch(
      /function myHosts\(\)/,
    )
    expect(body, '제 주소를 세지 않는다').toMatch(/networkInterfaces\(\)/)
    expect(body, 'Host 검사가 사라졌다').toMatch(
      /if \(!myHosts\(\)\.has\(hostName\(host\)\)\)/,
    )
    expect(
      /myHosts\(\)[\s\S]{0,400}?return true/.test(body),
      'Host 검사가 무조건 참으로 빠지는 길이 있다',
    ).toBe(false)
  })

  it('GET 에도 **허용목록**이 있고, 그 목록이 «좁다»', () => {
    /* ⚠ 첫 판은 GET 으로 **아무 경로나** 중계했다. GET 도 자료를 **내보낸다.**
     *
     * ★★★ 그리고 첫 가드는 「목록이 **있나**」만 봤다 — 플랜트가 `/^.*$/` 를 끼우자
     *   **초록이었다**(2026-11-24). 「있다」와 「**좁다**」는 다른 사실이고, 같은 병을
     *   이 파일에서 두 번 밟았다(앞서 POST 순서 가드가 `&& false` 에 속았다).
     * ⇒ 글자를 세지 말고 **패턴을 되살려 실제로 돌린다.** 목록이 어떻게 적혀 있든
     *   금지된 경로가 통과하면 빨개진다 — 글자 세기의 약점을 그 자리에서 메우는 길이다.
     */
    const body = code(source())
    expect(body, 'GET_ALLOWED 가 없다').toMatch(/const GET_ALLOWED/)
    expect(body, 'GET 이 허용목록을 안 본다').toMatch(/GET_ALLOWED[.]some[(]/)

    const block = /const GET_ALLOWED[^=]*=\s*\[([\s\S]*?)\n\]/.exec(body)
    expect(block, 'GET_ALLOWED 목록 덩이를 못 찾았다').toBeTruthy()
    const sources = [...((block as RegExpExecArray)[1] ?? '').matchAll(/\/(.+?)\/,/g)]
      .map((m) => m[1] as string)
    expect(sources.length, '패턴을 하나도 못 뽑았다').toBeGreaterThan(0)
    const allows = (route: string) => sources.some((src) => new RegExp(src).test(route))

    /* 통과해야 하는 것 — 화면이 실제로 부르는 경로들 */
    for (const ok of [
      'health', 'agents', 'budget', 'threads',
      'threads/2026-11-24T14-45-54_33be',
      'committee/today', 'committee/2026-11-24',
    ]) {
      expect(allows(ok), `${ok} 가 막혔다 — 화면이 이걸 부른다`).toBe(true)
    }

    /* ⛔ 막아야 하는 것. 하나라도 통과하면 목록이 **넓어진 것**이다. */
    for (const bad of [
      'ask',                       // 돈이 드는 경로는 POST 전용이다
      'committee/rerun',
      'threads/../../etc/passwd',
      'anything', '', 'v1/models', 'health/../ask',
      'threads/' + 'x'.repeat(65),  // id 길이 상한
    ]) {
      expect(allows(bad), `${bad || '(빈 경로)'} 가 통과한다`).toBe(false)
    }
  })

  it('경로 조각의 `..` 를 거절하고 **지은 URL 을 다시 본다**', () => {
    const body = code(source())
    const u = body.slice(body.indexOf('function upstreamUrl'))
    expect(u, '`..` 를 안 본다').toMatch(/\[\.\]\[\.\]/)
    /* ★ 글자 이음만으로는 **어디로 가는지 모른다** — 다 짓고 경로를 다시 센다. */
    expect(u, '지은 URL 의 경로를 안 본다').toMatch(/pathname\.startsWith\('\/api\/'\)/)
    expect(u, '지은 URL 의 host 를 안 본다').toMatch(/u\.host !== base\.host/)
  })

  it('허용목록이 **`ask` 와 `feedback` 둘**이다 — 늘리면 빨개진다', () => {
    /*  ⚠ `feedback` 은 [OWNER 2026-11-24] 가 **정확히 하나** 승인해 들어왔다.
        이 목록을 늘리는 것은 그때마다 **오너 결정**이고, 이 시험이 그 선이다. */
    const allowed = listOf(code(source()), 'POST_ALLOWED')
    expect(allowed).toEqual(['ask', 'feedback'])
  })

  it('committee 와 rerun 은 **안 열려 있다** — 다음 판이다 [D9]', () => {
    const allowed = listOf(code(source()), 'POST_ALLOWED')
    for (const banned of ['committee', 'committee/today', 'rerun', 'ask/stream',
                          'views', 'view']) {
      expect(allowed, `${banned} 가 허용목록에 들어왔다`).not.toContain(banned)
    }
  })

  it('목록 밖을 **upstream 을 부르기 전에** 막는다', () => {
    const body = code(source())
    /* ★★★ 조건을 **그대로** 센다. 첫 판은 「`POST_ALLOWED.includes` 가 fetch 보다
       앞에 있나」만 봤고, 플랜트가 `&& false` 를 끼우자 **글자와 순서를 둘 다 지키면서
       통과했다**(2026-11-24). 「있나」와 「막나」는 다른 사실이다 — 조건에 뭐라도
       덧붙으면 빨개지게 못 박는다. */
    expect(
      body,
      '허용목록 분기의 조건이 바뀌었다 — `&& false` 처럼 무력화됐을 수 있다',
    ).toMatch(/if \(!POST_ALLOWED\.includes\(route\)\) \{/)
    const guard = body.indexOf('POST_ALLOWED.includes')
    expect(guard, '허용목록으로 막는 분기가 없다').toBeGreaterThan(-1)
    /* 그 분기가 **405 로 끊는가** — 통과시키고 아래로 흐르면 막은 것이 아니다. */
    expect(body.slice(guard, guard + 400)).toMatch(/status:\s*405/)
    /* ★ 순서가 핵심이다. 저쪽에 보내 놓고 응답으로 가르면 이미 늦다 —
       `ask` 뒤에는 **돈이 드는 경로**가 있다. */
    const call = body.indexOf('fetch(`${UPSTREAM}/api/${route}`', guard)
    expect(call, 'POST 가 upstream 을 부르는 자리를 못 찾았다').toBeGreaterThan(guard)
  })

  it('몸통은 **`application/json` 만** 받는다', () => {
    const body = code(source())
    expect(body).toMatch(/content-type/i)
    expect(body).toMatch(/415/)
  })

  it('★★★ 사용자는 **BFF 가 적는다** — 브라우저가 보낸 값을 읽지 않는다', () => {
    const body = code(source())
    /*  ★★★ **이 못이 두 번 뒤집혔다.**
        ① [OWNER Q1 · PASS 5.0] 상수 `'local'` → **세션의 메일**.
        ② [OWNER S1 · PASS 5.2] 로그인을 끈 판에서는 **브라우저의 익명 id**
           (`HttpOnly` 쿠키). 그래서 사람이 올 수 있는 자리가 **셋**이고
           (세션 · 익명 id · 개발 스위치의 이름 있는 로컬 사용자) 셋 다
           `sessionUser()` **한 함수** 안에 있다.
        ⚠ 지키던 것은 **그대로**다: 브라우저가 보낸 머리글은 안 읽는다(아래).
        ⚠ 서명에 인자가 생겼다(`req0`) — 쿠키와 스위치 조건을 보려면 요청이
          필요하다. 괄호 안을 비워 둔 채로 요구하면 **그 변경에 빨개진다**
          (실제로 PASS 5.1 에서 그렇게 빨갰고, 그 판 보고의 정정이다). */
    expect(body, 'sessionUser() 가 없다 — 사용자를 어디서 가져오나').toMatch(
      /async function sessionUser\(/,
    )
    expect(body, '세션의 email 을 쓰지 않는다').toMatch(/s\?\.user\?\.email/)
    expect(body, '익명 id 를 쿠키에서 꺼내지 않는다').toMatch(
      /anonFromCookieHeader\(req0\.headers\.get\(/,
    )
    expect(body, 'x-raven-user 를 세션 값으로 보내지 않는다').toMatch(
      /'x-raven-user':\s*user/,
    )
    /*  ★ 세션이 없으면 **추측하지 않고** 401 이다(미들웨어가 이미 끊지만, 두 겹). */
    expect(body, '세션 없는 요청에 401 을 주지 않는다').toMatch(
      /function noSession\(\)[\s\S]*?status:\s*401/,
    )
    /* ⛔ 그리고 **들어온 값을 읽지 않는가.** 이쪽이 더 중요한 단언이다 —
       위 둘이 다 참인데 아래에서 덮어쓰면 아무 소용이 없다. */
    expect(
      /req\.headers\.get\(\s*['"]x-raven-user['"]/i.test(body),
      '브라우저가 보낸 X-Raven-User 를 읽고 있다 — 그 값은 믿을 수 없다',
    ).toBe(false)
  })

  it('SSE 를 **흘려보낸다** — 다 모은 뒤 한 덩이로 주지 않는다', () => {
    const body = code(source())
    /* `r.body` 를 그대로 건네야 한다. `await r.text()` 로 받으면 답이 끝난 뒤에
       한 번에 도착해서, SSE 인데 스트리밍이 아니게 된다 — 사람은 40초 동안 빈 화면을
       보고 「고장났다」고 읽는다(실측: 질문 하나가 34~48초다). */
    const post = body.slice(body.indexOf('export async function POST'))
    expect(post, '`r.body` 를 그대로 넘기지 않는다').toMatch(/new NextResponse\(r\.body/)
    expect(
      /await r\.text\(\)/.test(post),
      'POST 가 upstream 몸통을 text() 로 모은다 — 스트리밍이 죽는다',
    ).toBe(false)
  })

  it('upstream 주소는 **환경변수 뒤에 로컬 기본값**이다', () => {
    const body = code(source())
    expect(body).toMatch(/process\.env\.RAVEN_HUGINN_BASE\s*\?\?\s*'http:\/\/127\.0\.0\.1:8300'/)
  })

  it('못 닿으면 502 이고 **까닭을 지어내지 않는다**', () => {
    const body = code(source())
    expect(body).toMatch(/upstream_unreachable/)
    expect(body).toMatch(/502/)
    /* ⚠ 빈 표(`[]`·`{}`)를 돌려주면 화면이 「자료가 없다」로 그리고 사람이 그걸 믿는다.
       「닿지 못했다」와 「자료가 없다」는 **다른 말**이다. */
    expect(body).not.toMatch(/status:\s*200[^}]*upstream/)
  })
})
