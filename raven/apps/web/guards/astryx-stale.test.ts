import { describe, expect, it } from 'vitest'
import {
  STALE_PERIODS,
  businessDaysBetween,
  staleness,
} from '../../web-astryx/src/ui/finance/stale'

/* 낡은 자료 자 — [OWNER 2026-11-20 3-6] 「계열마다 제 박자로 재고 **2 박자를 넘으면** 값을
 * 숨기고 기준일만 적는다」. 새 로직이라 **심은 결함에 빨개지는지**가 이 파일의 전부다.
 */

describe('영업일 세기', () => {
  it('주말을 안 센다 — 금요일에서 월요일은 **1영업일**', () => {
    expect(businessDaysBetween('2026-11-13', '2026-11-16')).toBe(1) // 금 → 월
    expect(businessDaysBetween('2026-11-13', '2026-11-17')).toBe(2) // 금 → 화
    expect(businessDaysBetween('2026-11-13', '2026-11-18')).toBe(3) // 금 → 수
  })

  it('같은 날·거꾸로는 0 — 미래 기준일을 「늦었다」로 읽지 않는다', () => {
    expect(businessDaysBetween('2026-11-20', '2026-11-20')).toBe(0)
    expect(businessDaysBetween('2026-11-20', '2026-11-13')).toBe(0)
  })
})

describe('일별 계열', () => {
  it('★ 금요일 치를 **화요일에 보는 것은 통과**(2영업일) — 문턱은 「넘으면」이다', () => {
    expect(staleness('2026-11-13', 'daily', '2026-11-17').stale).toBe(false)
  })

  it('수요일이 되면(3영업일) 값을 안 그린다', () => {
    const s = staleness('2026-11-13', 'daily', '2026-11-18')
    expect(s.stale).toBe(true)
    expect(s.text).toBe('기준일 2026-11-13')
  })

  it('CRS 처럼 80일 멈춘 일별 계열은 당연히 낡았다', () => {
    expect(staleness('2026-09-01', 'daily', '2026-11-20').stale).toBe(true)
  })
})

describe('월간·분기 계열 — 하나의 날수로 재면 틀리는 자리', () => {
  it('월간이 한 달 반 늦은 것은 **정상**이다(공표가 그렇게 온다)', () => {
    expect(staleness('2026-10-01', 'monthly', '2026-11-20').stale).toBe(false)
  })

  it('월간이 80일(≈2.6박자) 늦으면 낡았다 — OECD 빈티지가 그 자리', () => {
    const s = staleness('2026-09-01', 'monthly', '2026-11-20')
    expect(s.stale).toBe(true)
    expect(s.periods).toBeGreaterThan(STALE_PERIODS)
  })

  it('분기 계열은 같은 80일에 **안 걸린다** — 제 박자가 길다', () => {
    expect(staleness('2026-09-01', 'quarterly', '2026-11-20').stale).toBe(false)
  })
})

describe('부정기 계열', () => {
  it('★ 문턱이 없다 — 값을 숨기지 않고 **「최근 발행」**으로 적는다(재정증권)', () => {
    const s = staleness('2026-06-24', 'irregular', '2026-11-20')
    expect(s.stale).toBe(false)
    expect(s.text).toBe('최근 발행 2026-06-24')
  })
})

describe('기준일이 없을 때', () => {
  it('못 받은 것은 **낡은 것이 아니다** — 빈 상태가 따로 말한다', () => {
    expect(staleness(null, 'daily', '2026-11-20')).toEqual({periods: 0, stale: false, text: ''})
    expect(staleness(undefined, 'monthly', '2026-11-20').stale).toBe(false)
  })
})
