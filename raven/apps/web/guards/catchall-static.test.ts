import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sources } from './_source'

/* 받아치기 라우트가 **구체 화면을 정적으로 선점하지 않는다.**
 *
 * 2026-11-03: `app/(shell)/[top]/[sub]/page.tsx` 의 `generateStaticParams()` 가 `ROUTES`
 * 전부를 돌려주어, 구체 `page.tsx` 가 있는 36경로를 빌드가 이 받아치기로 구웠다. 그 페이지들은
 * `force-dynamic` 이라 「정적으로 못 그린다」로 터지고 프로덕션에서 **39 중 37이 500** 이었다.
 * dev 는 요청마다 그려서 조용했다 — 그래서 **소스로 잡는다.**
 *
 * 다시 둬야 할 날이 오면 「구체 page.tsx 가 없는 경로만」 돌려주고 이 시험을 그에 맞게 고쳐라.
 * 지금은 빈칸 한 장짜리 화면들이라 미리 구울 값이 없다. */

const CATCHALL = 'app/(shell)/[top]/[sub]/page.tsx'

describe('받아치기 라우트', () => {
  it('정적 목록을 내지 않는다 (generateStaticParams 금지)', () => {
    const code = readFileSync(CATCHALL, 'utf8')
    const live = code
      .split('\n')
      .filter((l) => !l.trimStart().startsWith('*') && !l.trimStart().startsWith('/*'))
      .join('\n')
    expect(live).not.toMatch(/export\s+(async\s+)?function\s+generateStaticParams/)
    expect(live).not.toMatch(/export\s+const\s+generateStaticParams/)
  })

  it('이 가드가 셀 대상이 실제로 있다 — 0 으로 통과하지 않는다', () => {
    const all = sources()
    const hit = all.filter((f) => f.rel.replace(/\\/g, '/') === CATCHALL)
    expect(hit.length).toBe(1)
  })

  it('구체 화면은 자기 page.tsx 로 선다 — 받아치기가 덮을 수 없는 수만큼 있다', () => {
    const concrete = sources().filter(
      (f) => /app\/\(shell\)\/[a-z]+\/[a-z]+\/page\.tsx$/.test(f.rel.replace(/\\/g, '/')),
    )
    expect(concrete.length).toBeGreaterThan(20)
  })
})
