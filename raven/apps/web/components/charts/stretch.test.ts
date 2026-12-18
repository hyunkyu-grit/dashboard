import { describe, expect, it } from 'vitest'
import { alignedDomains, barAt, biggestMove, gaps, toPath, xAt, yAt } from './stretch'

/* 늘여서 채우는 그림의 기하 — **틀려도 그럴듯하게 그려지는** 수들이다.
 *
 * 특히 셋:
 *   ① 영선이 축마다 다른 높이에 서는 것 — 두 줄로 보이면 「올랐나 내렸나」를 못 읽는다.
 *   ② 영역을 좁게 잡아 **자료가 잘리는** 것 — 잘린 선은 「그 날 안 움직였다」로 읽힌다.
 *   ③ `null` 을 이어 **없는 자료를 그리는** 것 — 안 움직인 날과 못 받은 날이 같아진다.
 * 셋 다 그림이 멀쩡해 보이므로 눈으로는 안 잡힌다. 수로 잡는다. */

describe('영선 맞추기', () => {
  it('축 둘의 **영선이 같은 높이**에 선다', () => {
    const { domains, zeroAt } = alignedDomains([
      [-5, 2, 8], // bp
      [-0.2, 0.9], // %
    ])
    const [a, b] = domains
    expect(a).not.toBeNull()
    expect(b).not.toBeNull()
    //   영선의 y 가 두 축에서 같아야 한다 — 이것이 명세의 「Zero lines aligned」다.
    expect(yAt(0, a!)).toBeCloseTo(yAt(0, b!), 9)
    expect(zeroAt).toBeGreaterThan(0)
    expect(zeroAt).toBeLessThan(1)
  })

  it('축 셋도 **한 영선**을 공유한다', () => {
    const { domains } = alignedDomains([[-1, 10], [-9, 1], [0, 3]])
    const ys = domains.map((d) => (d ? yAt(0, d) : null))
    expect(ys[0]).toBeCloseTo(ys[1]!, 9)
    expect(ys[1]).toBeCloseTo(ys[2]!, 9)
  })

  it('**절대 잘리지 않는다** — 영역이 원래 자료를 다 품는다', () => {
    const axes = [
      [-5, 2, 8],
      [-0.2, 0.9],
      [-30, -1],
    ]
    const { domains } = alignedDomains(axes)
    for (let i = 0; i < axes.length; i++) {
      const d = domains[i]!
      for (const v of axes[i]!) {
        expect(v).toBeGreaterThanOrEqual(d.lo)
        expect(v).toBeLessThanOrEqual(d.hi)
      }
    }
  })

  it('0 은 **늘 영역 안**이다 — 한쪽으로만 움직인 날도', () => {
    const { domains } = alignedDomains([[3, 5, 9]])
    const d = domains[0]!
    expect(d.lo).toBeLessThanOrEqual(0)
    expect(d.hi).toBeGreaterThanOrEqual(9)
  })

  it('전부 양수면 영선이 **바닥**에 선다', () => {
    const { zeroAt, domains } = alignedDomains([[1, 2, 3]])
    expect(zeroAt).toBe(0)
    expect(yAt(0, domains[0]!)).toBeCloseTo(100, 6)
  })

  it('전부 음수면 영선이 **천장**에 선다', () => {
    const { zeroAt, domains } = alignedDomains([[-1, -2, -3]])
    expect(zeroAt).toBeCloseTo(1, 9)
    expect(yAt(0, domains[0]!)).toBeCloseTo(0, 6)
  })

  it('전부 0 이면 영선이 **가운데**다 — 0 으로 나누지 않는다', () => {
    const { domains } = alignedDomains([[0, 0, 0]])
    const d = domains[0]!
    expect(Number.isFinite(d.lo)).toBe(true)
    expect(Number.isFinite(d.hi)).toBe(true)
    expect(yAt(0, d)).toBeCloseTo(50, 6)
  })

  it('값이 하나도 없는 축은 `null` 이다 — 0 으로 메우지 않는다', () => {
    const { domains } = alignedDomains([[null, undefined], [1, 2]])
    expect(domains[0]).toBeNull()
    expect(domains[1]).not.toBeNull()
  })

  it('`NaN`·`Infinity` 를 값으로 세지 않는다', () => {
    const { domains } = alignedDomains([[Number.NaN, Number.POSITIVE_INFINITY]])
    expect(domains[0]).toBeNull()
  })

  it('한쪽만 자료가 있어도 **다른 축을 좁히지 않는다**', () => {
    //   bp 축은 아래로 많이, % 축은 위로만 — % 축의 위가 잘리면 안 된다.
    const { domains } = alignedDomains([[-40, 0], [0, 1.5]])
    expect(domains[1]!.hi).toBeGreaterThanOrEqual(1.5)
  })
})

describe('좌표 옮기기', () => {
  it('`hi` 가 y=0 이고 `lo` 가 y=100 이다 — SVG 는 아래로 자란다', () => {
    const d = { lo: -10, hi: 10 }
    expect(yAt(10, d)).toBeCloseTo(0, 9)
    expect(yAt(-10, d)).toBeCloseTo(100, 9)
    expect(yAt(0, d)).toBeCloseTo(50, 9)
  })

  it('x 는 처음이 0, 끝이 100 이다', () => {
    expect(xAt(0, 5)).toBeCloseTo(0, 9)
    expect(xAt(4, 5)).toBeCloseTo(100, 9)
    expect(xAt(2, 5)).toBeCloseTo(50, 9)
  })

  it('점이 하나면 **가운데**다 — 0 으로 나누지 않는다', () => {
    expect(xAt(0, 1)).toBe(50)
  })
})

describe('선 긋기', () => {
  it('`M` 으로 시작하고 `L` 로 잇는다', () => {
    const d = { lo: 0, hi: 1 }
    const p = toPath([0, 0.5, 1], d)
    expect(p.startsWith('M')).toBe(true)
    expect((p.match(/L/g) ?? []).length).toBe(2)
  })

  it('★ `null` 에서 선을 **끊는다** — 이으면 없는 자료를 그린 것이 된다', () => {
    const d = { lo: 0, hi: 1 }
    const p = toPath([0, null, 1], d)
    //   `M` 이 둘이면 끊긴 것이다.
    expect((p.match(/M/g) ?? []).length).toBe(2)
    expect((p.match(/L/g) ?? []).length).toBe(0)
  })

  it('값이 하나도 없으면 **빈 문자열**이다 — 바닥에 선을 긋지 않는다', () => {
    expect(toPath([null, null], { lo: 0, hi: 1 })).toBe('')
  })

  it('`d` 에 `NaN` 이 새지 않는다', () => {
    const p = toPath([1, 2, 3], { lo: 0, hi: 0 })
    expect(p).not.toContain('NaN')
  })
})

describe('빈 구간', () => {
  it('가운데가 빈 것을 집는다', () => {
    const g = gaps([1, null, null, 4])
    expect(g).toHaveLength(1)
    expect(g[0]!.from).toBeCloseTo(xAt(1, 4), 9)
    expect(g[0]!.to).toBeCloseTo(xAt(3, 4), 9)
  })

  it('끝이 비면 **100 까지** 음영한다 — 장이 끝나기 전 끊긴 자리다', () => {
    const g = gaps([1, 2, null])
    expect(g).toHaveLength(1)
    expect(g[0]!.to).toBe(100)
  })

  it('빈 데가 없으면 빈 목록이다', () => {
    expect(gaps([1, 2, 3])).toHaveLength(0)
  })
})

describe('막대 자리', () => {
  it('첫·끝 막대가 **테두리에 안 붙는다**', () => {
    const first = barAt(0, 4)
    const last = barAt(3, 4)
    expect(first.x).toBeGreaterThan(0)
    expect(last.x + last.w).toBeLessThan(100)
  })

  it('칸을 고르게 나눈다', () => {
    const mids = [0, 1, 2, 3].map((i) => barAt(i, 4).mid)
    expect(mids[1]! - mids[0]!).toBeCloseTo(mids[2]! - mids[1]!, 9)
    expect(mids[2]! - mids[1]!).toBeCloseTo(mids[3]! - mids[2]!, 9)
  })

  it('칸이 0 이면 0 으로 나누지 않는다', () => {
    expect(barAt(0, 0).w).toBe(0)
  })
})

describe('가장 많이 움직인 구간', () => {
  it('절댓값으로 고른다 — 내린 것도 「많이 움직인 것」이다', () => {
    const b = biggestMove([
      { label: '1Y', value: 2 },
      { label: '10Y', value: -9 },
      { label: '3Y', value: 5 },
    ])
    expect(b?.label).toBe('10Y')
    expect(b?.value).toBe(-9)
  })

  it('★ 전부 `null` 이면 `null` 이다 — 「0 이 가장 많이 움직였다」로 적지 않는다', () => {
    expect(biggestMove([{ label: '1Y', value: null }, { label: '3Y', value: undefined }])).toBeNull()
  })

  it('빈 목록도 `null` 이다', () => {
    expect(biggestMove([])).toBeNull()
  })
})
