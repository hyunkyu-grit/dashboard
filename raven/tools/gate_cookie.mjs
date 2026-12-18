/* 관문용 **세션 쿠키 한 장**을 찍는다 — 로그인 앱을 띄우지 않고.
 *
 * ★★★ 왜 필요한가 [HUGINN PASS 5.0 · OWNER Q1]. `apps/web-astryx/middleware.ts` 가
 *   **모든 화면**에 세션을 요구한다. 그래서 화면을 재는 자들(`check_scroll`·`check_wrap`·
 *   `check_hscroll`·레인의 측정 스크립트)이 쿠키 없이 돌면 **로그인 화면을 잰다** —
 *   판이 0 개라 「넘침 0 · 접힘 0」이 나오고 **초록처럼 보인다.** 「못 쟀다」가 「통과」로
 *   둔갑하는 바로 그 자리다(이 리포가 못박은 규율).
 *
 * ★ 로그인 앱(`landing`, :3080)을 띄워 사람처럼 로그인할 수도 있지만 관문이 그걸 요구하면
 *   관문이 **앱 둘**에 매이고 CI 에서 더 쉽게 깨진다. 확인에 필요한 것은 `AUTH_SECRET`
 *   하나뿐이므로(`src/auth.config.ts` 머리말) 같은 비밀로 **토큰을 직접 찍는다.**
 *
 * ⚠ 비밀은 **읽기만** 한다 — 찍지 않는다. 쿠키 값은 stdout 으로 나가고 부르는 쪽이
 *   환경변수(`RAVEN_GATE_COOKIE`)로 넘긴다. 파일로 남기지 않는다.
 * ⚠ 쿠키 이름은 **http 와 https 가 다르다**(`authjs.session-token` ↔
 *   `__Secure-authjs.session-token`). 관문은 `127.0.0.1` 의 http 라 앞쪽이다.
 *
 *   사용: node tools/gate_cookie.mjs            → `이름=값` 한 줄
 *         RAVEN_GATE_COOKIE=$(node tools/gate_cookie.mjs) python tools/check_wrap.py
 */
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const APP = join(HERE, '..', 'apps', 'web-astryx')
const ENV = join(APP, '.env.local')

/*  ⚠ `next-auth` 는 **앱의 `node_modules`** 에 있다(리포 뿌리가 아니다) — 이 파일에서
    그냥 `import 'next-auth/jwt'` 하면 `ERR_MODULE_NOT_FOUND` 다. 앱을 기준으로 풀어
    절대 경로로 들여온다. 그래야 이 자가 **어디서 실행돼도** 같은 판을 쓴다. */
const req = createRequire(join(APP, 'package.json'))
const {encode} = await import(pathToFileURL(req.resolve('next-auth/jwt')).href)

/** `.env.local` 에서 한 열쇠만 꺼낸다 — 그 파일은 git 밖이고 기계마다 다르다. */
function fromEnv(key) {
  let text
  try {
    text = readFileSync(ENV, 'utf8')
  } catch {
    return null
  }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)
    if (m && m[1] === key) return m[2].replace(/^["']|["']$/g, '')
  }
  return null
}

const secret = process.env.AUTH_SECRET ?? fromEnv('AUTH_SECRET')
if (!secret) {
  console.error(
    `AUTH_SECRET 이 없다 — 환경변수로 주거나 ${ENV} 에 두십시오.\n` +
      '  (그 비밀이 있어야 미들웨어가 이 쿠키를 받아들인다 · src/auth.config.ts 머리말)',
  )
  process.exit(2)
}

//   쿠키 이름은 Auth.js v5 의 http 기본값이다. 관문은 127.0.0.1 http 로만 돈다.
const COOKIE = 'authjs.session-token'
const DAYS = 1

const token = await encode({
  token: {
    //   관문이 쓰는 **기계 사용자** — 사람 계정을 빌리지 않는다(로그에서 구별되어야 한다).
    name: 'gate',
    email: 'gate@local',
    sub: 'gate',
  },
  secret,
  //   Auth.js v5 는 소금으로 **쿠키 이름**을 쓴다. 다르면 복호화가 조용히 실패한다.
  salt: COOKIE,
  maxAge: DAYS * 24 * 60 * 60,
})

process.stdout.write(`${COOKIE}=${token}`)
