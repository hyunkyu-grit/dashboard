import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ConfigError, publicError } from '@/lib/errorDetail'
import { ROOT, sources, stripComments } from './_source'

/* **바깥으로 나가는 오류에 경로를 싣지 않는다** (2026-11-05 자동 보안 검토).
 *
 * 무엇이 났나: D7 을 고치며 `lib/calendar.ts` 가 **절대 경로를 담은 메시지**로 죽게
 * 만들었는데, `app/api/calendar/[view]/route.ts` 가 **`e.message` 를 그대로 응답에
 * 싣고 있었다**. 그래서 고침이 「조용한 고장」을 「말하는 고장」으로 바꾸면서
 * **말을 밖으로** 내보냈다 — 사용자 이름과 디스크 배치가 500 응답에 실린다.
 *
 * ⚠ 「사내 전용이라 괜찮다」로 넘기지 않는다. 사내 서비스가 바로 그런 표적이고,
 *   새는 때가 하필 **설정이 틀렸을 때**다.
 * ★ 고친 자리는 메시지가 아니라 **경계**다 — 메시지 하나를 다듬으면 다음 것이 또 샌다.
 */

/** 경로처럼 생긴 것. 윈도 드라이브·유닉스 홈 둘 다. */
const PATHISH = /[A-Za-z]:[\\/]|\/home\/|\/Users\//

describe('오류 경계 — 경로가 밖으로 안 나간다', () => {
  it('프로덕션에서는 **갈래만** 나간다 — 자세한 글이 없다', () => {
    //   `publicError` 는 모듈을 읽을 때 모드를 굳히므로 여기서는 **계약**을 센다:
    //   `ConfigError` 의 공개 메시지에 경로가 없어야 그 계약이 성립한다.
    //   ⚠ `NODE_ENV` 는 **읽기 전용**이라 시험이 바꿔 끼울 수 없다 — 그래서 모드를
    //     흉내 내지 않고 **공개 메시지의 내용**을 직접 센다.
    const e = new ConfigError('뿌리를 못 찾았다 — `ARGUS_PROJECT_DIR` 을 설정하라.', 'C:/비밀/자리')
    expect(e.message, '공개 메시지에 경로가 들었다').not.toMatch(PATHISH)
    expect(e.message, '무엇을 설정해야 하는지는 여전히 말한다').toContain('ARGUS_PROJECT_DIR')
    expect(e.detail, '고치는 사람이 볼 자세한 글이 없다').toContain('C:/비밀/자리')
  })

  it('**기본은 꺼짐** — 자세한 글이 응답에 안 붙는다', () => {
    /*  ★★★ `NODE_ENV` 로 가르면 이 리포에서는 보호가 **영영 안 켜진다**: 데스크가 보는
        `:3177` 이 `next dev` 라서 `NODE_ENV !== 'production'` 이 **늘 참**이다(실측
        2026-11-05 — 돌고 있는 서버가 `"b":"development"` 를 싣는다).
        ⇒ 꼭지는 `ARGUS_SHOW_DETAIL` 이고 **기본이 꺼짐**이다. 어디서 돌든 켜져 있다. */
    expect(process.env.ARGUS_SHOW_DETAIL ?? '', '시험이 꼭지를 켜 두고 돈다').not.toBe('on')
    const out = publicError(new Error('C:/Users/someone/secret/path 가 없다'), 'probe')
    expect(out.code, '갈래가 없다').toBeTruthy()
    expect(out.detail, '기본값인데 자세한 글이 붙었다').toBeUndefined()
    expect(JSON.stringify(out), '응답에 경로가 들었다').not.toMatch(PATHISH)
  })

  it('꼭지를 **켜야만** 자세한 글이 붙는다 — 끄고 켜는 말이 하나다', () => {
    const src = fs.readFileSync(path.join(ROOT, 'lib', 'errorDetail.ts'), 'utf8')
    expect(stripComments(src), 'NODE_ENV 로 가른다 — 그러면 dev 서버에서 늘 나간다').not.toMatch(
      /NODE_ENV/,
    )
    expect(stripComments(src)).toContain('ARGUS_SHOW_DETAIL')
  })

  it('API 라우트는 **오류 글을 직접 만지지 않는다** — 전수', () => {
    /*  ★ 철자 둘을 쫓지 않는다. 앞 판은 `detail: e instanceof Error ? e.message`
        같은 **그 날의 모양**을 집었는데, 그러면 `String(e)` 나 `err.stack` 으로 적은
        세 번째가 나중에 조용히 샌다.
        ⇒ 규칙을 뒤집는다: **API 라우트는 오류 글에 손대지 않는다. `publicError()`
          를 쓴다.** 손댄 흔적이 있는데 경계를 안 쓰면 빨강이다.
        ⚠ 주석은 걷는다(설명한 글이 증거로 잡히지 않게). */
    const TOUCHES = /\.(message|stack)\b|String\(\s*e\s*\)/
    const api = sources(['.ts']).filter((s) => s.rel.startsWith('app/api/'))
    //   ★ **훑을 것이 0 이면 통과가 아니다** — 이 리포의 규칙을 이 가드도 지킨다.
    expect(api.length, 'app/api 아래를 한 파일도 못 봤다 — 경로가 바뀌었나').toBeGreaterThan(0)

    const leaks: string[] = []
    for (const s of api) {
      const code = stripComments(s.raw)
      if (!TOUCHES.test(code)) continue
      if (code.includes('publicError(')) continue // 경계를 쓴다
      leaks.push(s.rel)
    }
    expect(
      leaks,
      `API 라우트가 오류 글을 직접 만진다 — \`publicError()\` 를 써라:\n${leaks.join('\n')}`,
    ).toEqual([])
  })

  it('달력 라우트가 실제로 **경계를 쓴다**', () => {
    const r = fs.readFileSync(path.join(ROOT, 'app', 'api', 'calendar', '[view]', 'route.ts'), 'utf8')
    expect(stripComments(r), '경계를 안 쓴다').toContain('publicError(')
  })
})
