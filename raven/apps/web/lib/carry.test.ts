import { describe, expect, it } from 'vitest'

import { carry3M, carryRoll, combineCR, crOverSigma, roll3M, tenorToYears } from '@/lib/carry'

describe('tenorToYears', () => {
  it('M 은 12 로 나누고 Y 는 그대로 — 1.5Y 도 읽는다', () => {
    expect(tenorToYears('6M')).toBeCloseTo(0.5, 9)
    expect(tenorToYears('1.5Y')).toBe(1.5)
    expect(tenorToYears('30Y')).toBe(30)
  })
  it('못 읽으면 `null` — 0 년 테너는 없다', () => {
    expect(tenorToYears('')).toBeNull()
    expect(tenorToYears('0Y')).toBeNull()
    expect(tenorToYears('ON')).toBeNull()
  })
})

/* C+R — 커브 명세의 「Unit tests: carry for KTB and IRS (funding fallback); roll with the
 * existing interpolator; C+R combination for a spread and a fly; sigma_3M scaling」. */

describe('carry3M', () => {
  it('(수익률 − 조달) × 3/12 를 bp 로 — 3.70% 대 CD 3.37% 는 +8.25bp', () => {
    expect(carry3M(3.7, 3.37)).toBeCloseTo((3.7 - 3.37) * 0.25 * 100, 9)
  })
  it('IRS 도 같은 식이다 — 고정금리 대 CD', () => {
    expect(carry3M(3.5, 3.37)).toBeCloseTo(3.25, 9)
  })
  it('둘 중 하나라도 없으면 `null` — 0 이 아니다', () => {
    expect(carry3M(null, 3.37)).toBeNull()
    expect(carry3M(3.7, null)).toBeNull()
    expect(carry3M(Number.NaN, 3.37)).toBeNull()
  })
})

describe('roll3M', () => {
  const years = [1, 2, 3, 5, 10]
  const levels = [3.0, 3.2, 3.4, 3.6, 3.8]
  it('오늘 커브에서 T 와 T−0.25 의 차 — 선형 구간이라 기울기 × 0.25', () => {
    //   2Y~3Y 사이 기울기 0.2%/년 ⇒ 0.25년에 0.05% = 5bp
    expect(roll3M(years, levels, 3)).toBeCloseTo(5, 9)
  })
  it('못 잰 마디는 건너뛰고 잇는다 — 기존 보간기 그대로', () => {
    expect(roll3M(years, [3.0, null, 3.4, 3.6, 3.8], 3)).toBeCloseTo(((3.4 - 3.0) / 2) * 0.25 * 100, 9)
  })
  it('3M 이하 테너는 롤을 안 낸다(한 분기 앞이 없다)', () => {
    expect(roll3M(years, levels, 0.25)).toBeNull()
  })
})

describe('combineCR · carryRoll', () => {
  it('스프레드는 long − short, 플라이는 2·belly − wing − wing — 수준의 가중치와 같다', () => {
    expect(combineCR([{ weight: 1, cr: 10 }, { weight: -1, cr: 4 }])).toBe(6)
    expect(
      combineCR([
        { weight: 2, cr: 7 },
        { weight: -1, cr: 4 },
        { weight: -1, cr: 9 },
      ]),
    ).toBe(1)
  })
  it('다리 하나라도 없으면 **전체가** `null` — 반쪽 C+R 은 C+R 이 아니다', () => {
    expect(combineCR([{ weight: 1, cr: 10 }, { weight: -1, cr: null }])).toBeNull()
    expect(carryRoll(3, null)).toBeNull()
    expect(carryRoll(3, 2)).toBe(5)
  })
})

describe('crOverSigma', () => {
  it('σ_3M = sd(일별 변화) × √63 — 변화가 매일 ±1 로 번갈면 sd ≈ 1 ⇒ σ ≈ √63', () => {
    const n = 300
    const levels = Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 0 : 1))
    const v = crOverSigma(Math.sqrt(63), levels)
    //   변화가 +1/−1 로 번갈아 sd 는 1 에 가깝다(표본 sd 라 정확히 1 은 아니다).
    expect(v).not.toBeNull()
    expect(v as number).toBeGreaterThan(0.95)
    expect(v as number).toBeLessThan(1.05)
  })
  it('이력이 % 단위면 `levelToBp=100` — 안 주면 비율이 100배로 뜬다(실측 +106)', () => {
    const n = 300
    const pct = Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 3.0 : 3.01)) // ±1bp 를 % 로
    const wrong = crOverSigma(Math.sqrt(63), pct) as number
    const right = crOverSigma(Math.sqrt(63), pct, 100) as number
    expect(right).toBeGreaterThan(0.95)
    expect(right).toBeLessThan(1.05)
    expect(wrong / right).toBeCloseTo(100, 6)
  })

  it('이력이 짧으면 `null` — 251점이 안 되면 σ 를 못 잰다', () => {
    expect(crOverSigma(5, [1, 2, 3])).toBeNull()
  })
})
