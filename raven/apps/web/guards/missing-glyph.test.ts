import { describe, expect, it } from 'vitest'
import { sources } from './_source'

/* 못 잰 칸 글자를 **직접 적지 않는다** — `lib/format.ts` 의 `MISSING` 을 쓴다.
 *
 * 2026-11-03: 가운뎃점이 37개 파일에 흩어져 있었고, 두 레인이 각자 `-` 로 고치다
 * **같은 행 안에서 글리프가 둘**이 됐다. 캐논 「값은 한 곳에만」이 글자에도 선다.
 *
 * 무엇을 잡나 — **값 자리의 한 글자**다:
 *   `'·'` · `"·"` · `>·<`
 * 무엇을 안 잡나 — **구분자**다: `' · '`(앞뒤 공백) · `.join(' · ')` · 글 안의 가운뎃점.
 *   둘은 다른 물건이고, 섞어 잡으면 다음 사람이 가드를 끄려고 구분자를 지운다.
 */

const VALUE_DOT = /(?:'·'|"·"|>·<|\{'·'\})/g
const ALLOW = ['lib/format.ts', 'guards/missing-glyph.test.ts']

describe('못 잰 칸 글자', () => {
  it('값 자리에 가운뎃점을 직접 적지 않는다', () => {
    const bad: string[] = []
    for (const f of sources(['.ts', '.tsx'])) {
      const rel = f.rel.replace(/\\/g, '/')
      if (ALLOW.includes(rel) || /\.test\.tsx?$/.test(rel)) continue
      const hits = f.code.match(VALUE_DOT)
      if (hits) bad.push(`${rel} ×${hits.length}`)
    }
    expect(bad, `MISSING 을 쓰라: ${bad.join(' · ')}`).toEqual([])
  })

  it('구분자 ` · ` 는 건드리지 않는다 — 실제로 쓰이고 있다', () => {
    const n = sources(['.ts', '.tsx']).filter((f) => f.code.includes("' · '")).length
    expect(n).toBeGreaterThan(3)
  })

  it('MISSING 이 한 곳에 있고 값이 빼기표다', () => {
    const fmt = sources(['.ts']).find((f) => f.rel.replace(/\\/g, '/') === 'lib/format.ts')
    expect(fmt, 'lib/format.ts 를 못 찾음').toBeTruthy()
    expect(fmt!.code).toMatch(/export const MISSING = '-'/)
  })
})
