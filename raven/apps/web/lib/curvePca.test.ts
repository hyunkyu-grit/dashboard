import { describe, expect, it } from 'vitest'
import { eigSym, pcaResidualZ } from './curvePca'

describe('eigSym — Jacobi 고유분해', () => {
  it('2×2 대칭의 고윳값·벡터가 닫힌 식과 같다', () => {
    const { values, vectors } = eigSym([
      [2, 1],
      [1, 2],
    ])
    expect(values[0]).toBeCloseTo(3, 9)
    expect(values[1]).toBeCloseTo(1, 9)
    const v = vectors[0] as number[]
    expect(Math.abs(v[0] as number)).toBeCloseTo(Math.SQRT1_2, 9)
    expect(Math.abs(v[1] as number)).toBeCloseTo(Math.SQRT1_2, 9)
  })

  it('A·v = λ·v 가 8×8 에서도 선다', () => {
    const n = 8
    const a = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => 1 / (1 + Math.abs(i - j))))
    const { values, vectors } = eigSym(a)
    for (let k = 0; k < n; k++) {
      const v = vectors[k] as number[]
      for (let i = 0; i < n; i++) {
        const av = a[i]?.reduce((s, x, j) => s + x * (v[j] as number), 0) ?? 0
        expect(av).toBeCloseTo((values[k] as number) * (v[i] as number), 8)
      }
    }
  })
})

/** 세 인자(평행·기울기·굽음)로 지은 커브 300일 + 작은 잡음. */
function synth(days: number, bump?: { day: number; tenor: number; by: number }): (number | null)[][] {
  const n = 8
  const rows: number[][] = []
  let seed = 7
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648 - 0.5
  }
  for (let d = 0; d < days; d++) {
    const lvl = 3 + rnd()
    const slope = 0.5 * rnd()
    const curv = 0.2 * rnd()
    rows.push(
      Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1)
        return lvl + slope * t + curv * (t - 0.5) ** 2 + 0.001 * rnd()
      }),
    )
  }
  if (bump) (rows[bump.day] as number[])[bump.tenor] = ((rows[bump.day] as number[])[bump.tenor] as number) + bump.by
  return Array.from({ length: n }, (_, i) => rows.map((r) => r[i] as number))
}

describe('pcaResidualZ — 3인자 재구성 잔차의 z', () => {
  it('세 인자로 지은 커브는 잔차가 잡음 수준이다 — |z| 가 작다', () => {
    const r = pcaResidualZ(synth(300), 750, 3, 250)
    expect(r.obs).toBe(300)
    expect(r.explained as number).toBeGreaterThan(99)
    for (const z of r.z) expect(Math.abs(z as number)).toBeLessThan(4)
  })

  it('★ 마지막 날 한 테너를 밀면 그 테너의 |z| 가 크게 선다 — 심은 결함에 빨개진다', () => {
    const r = pcaResidualZ(synth(300, { day: 299, tenor: 5, by: 0.05 }), 750, 3, 250)
    expect(Math.abs(r.z[5] as number)).toBeGreaterThan(5)
  })

  it('비는 날은 **버린다** — 0 으로 채우지 않는다', () => {
    const x = synth(300)
    ;(x[2] as (number | null)[])[150] = null
    expect(pcaResidualZ(x, 750, 3, 250).obs).toBe(299)
  })

  it('표본이 σ 창보다 짧으면 전부 `null`', () => {
    const r = pcaResidualZ(synth(100), 750, 3, 250)
    expect(r.z.every((z) => z === null)).toBe(true)
  })
})
