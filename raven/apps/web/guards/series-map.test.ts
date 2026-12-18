import { describe, expect, it } from 'vitest'
import { seriesIds, slotOf } from '@/components/charts/series'

/* 계열 지도의 가드 — **레지스트리를 import 하지 않는다.**
 *
 * ★★★ **왜 따로 있나.** 중복 id 검사를 `guards/registry.test.ts` 에 뒀더니, 심은 결함
 *   (죽은 이름 `fut-10y` 되살리기)에 **다른 검사가 먼저 걸렸다** — `lib/registry.ts` 의
 *   `build()` 가 모르는 id 에 던지고, 그 던짐이 **import 때** 나서 파일 전체가 죽는다.
 *   파일이 죽으면 중복 검사는 **제 이름으로 보고할 기회조차 없다**.
 *
 *   그게 왜 문제인가: 누군가 중복 이름을 **레지스트리에도 같이** 등록하면 던짐이 안 나고,
 *   그때 중복을 잡을 자는 이 검사뿐이다. 그런데 그 자가 남의 던짐에 가려 있으면
 *   「중복을 잡는 검사가 있다」가 거짓이 된다.
 *   ⇒ 지도만 보는 자는 **지도만 import 한다.** 그러면 둘이 서로를 가리지 않는다.
 */

describe('계열 지도 — 한 물건에 한 이름', () => {
  it('id 가 겹치지 않는다', () => {
    const ids = seriesIds()
    expect(ids.length).toBeGreaterThan(50)
    expect(new Set(ids).size, '같은 id 가 둘').toBe(ids.length)
  })

  it('**접두사만 다른 두 이름**이 없다 — 한 물건이 두 이름으로 살면 안 된다', () => {
    /*  실측 2026-11-05: `ktb-fut-3y`·`ktb-fut-10y` 와 `fut-3y`·`fut-10y` 가 **같은 색 칸**
        (11·6)을 쓰고 있었고 뒤쪽은 **아무 데서도 안 쓰였다**. 지금은 해롭지 않아 보이지만
        쓰기 시작하는 날 한 물건이 두 계열로 서고, 그러면 「같은 뜻 같은 모양」(A1①)을
        기계가 못 센다. 꼬리가 같고 한쪽이 다른 쪽의 접미사면 잡는다. */
    const ids = seriesIds()
    const bad: string[] = []
    for (const a of ids) {
      for (const b of ids) {
        if (a !== b && a.endsWith(`-${b}`)) bad.push(`${a} ⊃ ${b}`)
      }
    }
    expect(bad, `한 물건이 두 이름으로 산다: ${bad.join(' · ')}`).toEqual([])
  })

  it('모든 id 가 색 칸을 얻는다', () => {
    const no = seriesIds().filter((i) => slotOf(i) === undefined)
    expect(no, `색 칸이 없는 계열: ${no.join(' · ')}`).toEqual([])
  })
})
