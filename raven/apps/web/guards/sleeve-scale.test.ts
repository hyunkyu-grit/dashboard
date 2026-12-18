import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* `momentum_sleeve.scale` 이 **중립(1.0)에 머무나** — [OWNER 2026-11-23].
 *
 * ★★★ 왜 이 검사가 있나. 덤프는 사이징 배수를 **둘** 들고 온다:
 *   · `mult`  — 화면이 「배수」로 그리는 수 (실측 2026-11-23: 11.8891)
 *   · `scale` — 상위 엔진의 **둘째** 배수 (실측: 1.0) · **화면이 안 그린다**
 *   1.0 이면 아무 것도 안 바꾸므로 칸을 세우지 않았다. 그런데 이 수가 1.0 을 벗어나면
 *   **화면이 보여 주는 명목·증거금이 그 배만큼 조용히 틀린다** — 그리고 화면은 그 수를
 *   아예 안 읽으므로 아무도 모른다. 「읽지 않는 값」은 0 이 아니라 **못 보는 값**이다.
 *
 * ⇒ 그래서 「안 그린다」는 결정을 **자가 지킨다.** 움직이는 날 이 검사가 빨개지고,
 *   그때 칸을 세우거나 화면 셈에 먹인다. 원장(`tools/check_dump_consumers.py` 의
 *   `EXCUSED['momentum_sleeve.scale']`)이 이 파일을 가리킨다 — 둘은 **짝**이다.
 *
 * ⚠ **못 박은 수를 쓰는 것이 여기서는 옳다.** 이 세션에서 못 박은 수 둘을 뺐는데
 *   (`toBe(947)` · `toBe(13)` — 덤프가 돌면 저절로 틀어지는 수였다) 이것은 반대다:
 *   1.0 은 **자료가 움직여서 바뀌는 수가 아니라 「중립」이라는 뜻**이고, 바뀌면 그것이
 *   바로 알아야 할 사건이다. 수를 박는 기준은 「자료가 움직이나」가 아니라
 *   **「바뀌면 그게 사건인가」**다.
 */

const DUMP = path.join(import.meta.dirname, '..', 'public', 'data', 'momentum_sleeve.json')

function dump(): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(DUMP, 'utf8'))
}

describe('momentum_sleeve.scale — 안 그리는 배수가 중립에 머무나', () => {
  it('덤프에 `scale` 과 `mult` 가 **둘 다** 있다 (하나가 사라지면 이 검사의 전제가 바뀐다)', () => {
    const d = dump()
    expect(d).toHaveProperty('scale')
    expect(d).toHaveProperty('mult')
  })

  it('★ `scale` 이 **1.0** 이다 — 벗어나면 화면 사이징이 그 배만큼 조용히 틀린다', () => {
    const d = dump()
    const scale = d.scale
    expect(typeof scale).toBe('number')
    //   1.0 에서 벗어나는 순간이 **칸을 세울 때**다. 원장의 까닭도 같이 낡는다.
    expect(scale).toBe(1)
  })

  it('`mult` 는 `scale` 과 **다른 수**다 — 같아지면 둘 중 하나가 중복이다', () => {
    const d = dump()
    //   실측 2026-11-23: mult 11.8891 · scale 1.0. 둘이 같아지면 「배수가 둘」이라는
    //   전제가 깨진 것이고, 그때는 화면이 어느 쪽을 그리는지 다시 봐야 한다.
    expect(d.mult).not.toBe(d.scale)
  })
})
