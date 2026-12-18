import { describe, expect, it } from 'vitest'
import { fitText, linearFit } from './fit'

/* 적합선 — **틀려도 그럴듯한 수들**이다.
 *
 * 특히 둘: ① 점이 둘일 때 R² 가 1 로 나오는 것 ② y 가 전부 같을 때 R² 를 0 이나 1 로
 * 메우는 것. 둘 다 그림에 「R² = 1.00」이나 「R² = 0.00」을 띄우고, 사람은 그걸 적합의
 * 품질로 읽는다. 실제로는 **잴 수 없는 것**이다. */

describe('최소제곱 직선', () => {
  it('정확한 직선을 되찾는다', () => {
    const f = linearFit([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ])
    expect(f).not.toBeNull()
    expect(f!.a).toBeCloseTo(2, 10)
    expect(f!.b).toBeCloseTo(1, 10)
    expect(f!.r2).toBeCloseTo(1, 10)
    expect(f!.n).toBe(4)
  })

  it('기울기가 음수인 자료에서 **부호가 맞는다**', () => {
    const f = linearFit([
      { x: 0, y: 10 },
      { x: 1, y: 8 },
      { x: 2, y: 6 },
    ])
    expect(f!.a).toBeCloseTo(-2, 10)
  })

  it('x 범위를 **자료 안으로** 돌려준다 — 선을 축 끝까지 늘이지 않게', () => {
    const f = linearFit([
      { x: 5, y: 1 },
      { x: 9, y: 2 },
      { x: 7, y: 3 },
    ])
    expect(f!.x0).toBe(5)
    expect(f!.x1).toBe(9)
  })

  it('못 잰 좌표는 **센 적이 없다** — 0 으로 치면 원점에 점이 생긴다', () => {
    const f = linearFit([
      { x: 0, y: 1 },
      { x: null, y: 5 },
      { x: 1, y: 3 },
      { x: 2, y: null },
      { x: 2, y: 5 },
    ])
    expect(f!.n).toBe(3)
    expect(f!.a).toBeCloseTo(2, 10)
  })
})

describe('⛔ 식을 안 내는 자리', () => {
  it('점이 **셋 미만**이면 `null` — 두 점을 잇는 직선의 R² 는 늘 1 이다', () => {
    expect(linearFit([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBeNull()
    expect(linearFit([{ x: 0, y: 0 }])).toBeNull()
    expect(linearFit([])).toBeNull()
  })

  it('x 가 전부 같으면 `null` — 기울기가 무한이고 0 이 아니다', () => {
    expect(
      linearFit([
        { x: 3, y: 1 },
        { x: 3, y: 2 },
        { x: 3, y: 9 },
      ]),
    ).toBeNull()
  })

  it('y 가 전부 같으면 **R² 가 `null`** — 1 도 0 도 아니다(분모가 0 이다)', () => {
    const f = linearFit([
      { x: 0, y: 4 },
      { x: 1, y: 4 },
      { x: 2, y: 4 },
    ])
    expect(f).not.toBeNull()
    expect(f!.a).toBeCloseTo(0, 10)
    expect(f!.r2).toBeNull()
  })

  it('R² 는 0~1 을 벗어나지 않는다', () => {
    const f = linearFit([
      { x: 0, y: 1 },
      { x: 1, y: -4 },
      { x: 2, y: 9 },
      { x: 3, y: 0 },
    ])
    expect(f!.r2!).toBeGreaterThanOrEqual(0)
    expect(f!.r2!).toBeLessThanOrEqual(1)
  })
})

describe('글자로 적는 줄', () => {
  it('부호를 **한 번만** 적는다 — `+ −3.00` 같은 줄을 만들지 않는다', () => {
    const f = linearFit([
      { x: 0, y: -1 },
      { x: 1, y: 1 },
      { x: 2, y: 3 },
    ])
    const s = fitText(f)
    expect(s).toContain('y = 2.00x − 1.00')
    expect(s).not.toContain('+ -')
    expect(s).not.toContain('− −')
  })

  it('`n` 을 **같이** 적는다 — R² 혼자서는 아무 말도 못 한다', () => {
    const f = linearFit([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ])
    expect(fitText(f)).toContain('n = 3')
  })

  it('식이 없으면 **까닭을 적는다** — 빈 줄을 내보내지 않는다', () => {
    expect(fitText(null)).toContain('셋 미만')
  })

  it('R² 를 못 재면 그렇게 적는다 — 「0.000」을 적지 않는다', () => {
    const f = linearFit([
      { x: 0, y: 4 },
      { x: 1, y: 4 },
      { x: 2, y: 4 },
    ])
    expect(fitText(f)).toContain('못 잼')
    expect(fitText(f)).not.toContain('R² = 0.000')
  })
})
