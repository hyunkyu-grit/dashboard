import { describe, expect, it } from 'vitest'

import { CONE_WINDOWS, type RiskDump, volCone } from '@/lib/risk'

/* 변동성 콘 — 명세 「volatility cone quantiles on a fixture」. */

function dump(levels: number[]): RiskDump {
  return {
    swap: { tenors: ['3Y'], years: [3], dates: levels.map((_, i) => String(i)), levels: [levels] },
  } as unknown as RiskDump
}

describe('volCone', () => {
  it('창 여섯을 그 순서로 내고, 분위가 순서를 지킨다(min ≤ p25 ≤ p50 ≤ p75 ≤ max)', () => {
    //   변화가 날마다 크기를 바꾸는 계열 — 창마다 σ 가 다르고 분포가 생긴다.
    const n = 900
    const levels: number[] = [3]
    for (let i = 1; i < n; i++) levels.push((levels[i - 1] as number) + ((i % 7) - 3) * 0.01)
    const c = volCone(dump(levels), '3Y')
    expect(c?.steps.map((s) => s.days)).toEqual([...CONE_WINDOWS])
    for (const s of c?.steps ?? []) {
      expect(s.min).not.toBeNull()
      expect(s.min as number).toBeLessThanOrEqual(s.p25 as number)
      expect(s.p25 as number).toBeLessThanOrEqual(s.p50 as number)
      expect(s.p50 as number).toBeLessThanOrEqual(s.p75 as number)
      expect(s.p75 as number).toBeLessThanOrEqual(s.max as number)
      expect(s.today).not.toBeNull()
    }
  })

  it('750일이 안 차면 **있는 만큼** 세고 n 이 그 수다 — `-` 로 통째로 비우지 않는다', () => {
    const n = 300
    const levels = Array.from({ length: n }, (_, i) => 3 + ((i % 5) - 2) * 0.01)
    const c = volCone(dump(levels), '3Y')
    const s250 = c?.steps.find((s) => s.days === 250)
    //   굴린 σ 는 앞 250 날이 `null` 이라 분포에 든 날은 n − 250 이다.
    expect(s250?.n).toBe(n - 250)
    expect(s250?.p50).not.toBeNull()
  })

  it('없는 테너는 `null` — 지어내지 않는다', () => {
    expect(volCone(dump([3, 3.01, 3.02]), '7Y')).toBeNull()
  })
})
