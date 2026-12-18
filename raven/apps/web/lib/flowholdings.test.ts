import { describe, expect, it } from 'vitest'
import { HOLD_WINDOWS, holdingsView } from './flowholdings'
import { WIN_1Y, WIN_3Y } from './stats'

/* 보유 자료 층 — **덤프 이력 → 표 줄**. 셈은 `lib/stats.ts` 의 것이라 여기서는 «묶음»만 건다. */

const days = (n: number) => Array.from({ length: n }, (_, i) => `2024-01-${String((i % 28) + 1).padStart(2, '0')}`)

describe('holdingsView', () => {
  const n = WIN_3Y + 5
  const hist = {
    days: n,
    dates: days(n),
    bySubject: {
      외국인: Array.from({ length: n }, (_, i) => 100 + i), // 날마다 +1 ⇒ 꼭대기
      은행: Array.from({ length: n }, (_, i) => 300 - i), // 날마다 −1 ⇒ 바닥
      보험기금: Array.from({ length: n }, () => 600), // 안 움직임 ⇒ 연속 0
    },
    total: Array.from({ length: n }, (_, i) => 100 + i + 300 - i + 600), // 1000
  }

  it('열 여덟의 수 — 잔고 · Chg · % · 연속 · 1Y · 3Y · 비중', () => {
    const v = holdingsView({ subjects: ['외국인', '은행', '보험기금'], history: hist, unit: '억원', lending: null })
    const f = v.rows[0]!
    expect(f.level).toBe(100 + n - 1)
    expect(f.chg.d1).toBe(1)
    expect(f.chg.d20).toBe(20)
    expect(f.chg.d60).toBe(60)
    expect(f.pct.d1).toBeCloseTo((1 / (100 + n - 2)) * 100, 6)
    expect(f.streak).toBe(n - 1) // 첫 칸의 diff 는 null 이라 거기서 끊긴다
    expect(f.p1y).toBe(100)
    expect(f.p3y).toBe(100)
    expect(f.share).toBeCloseTo(((100 + n - 1) / 1000) * 100, 6)
    const b = v.rows[1]!
    expect(b.streak).toBe(-(n - 1))
    expect(b.p1y).toBeCloseTo(100 / WIN_1Y, 6) // 바닥은 0 이 아니라 1/창
    const i = v.rows[2]!
    expect(i.streak).toBe(0)
    expect(i.pct.d1).toBe(0)
  })

  it('창이 안 차면 3Y 는 null — 0 이 아니다', () => {
    const short = { ...hist, days: 300, dates: days(300), bySubject: { 외국인: hist.bySubject.외국인!.slice(0, 300) }, total: hist.total.slice(0, 300) }
    const v = holdingsView({ subjects: ['외국인'], history: short, unit: '억원', lending: null })
    expect(v.rows[0]!.p1y).not.toBeNull()
    expect(v.rows[0]!.p3y).toBeNull()
  })

  it('KPI 넷 — 셋은 주체 잔고, 넷째는 대차잔량이고 3Y 백분위를 든다', () => {
    const lending = {
      days: n,
      dates: days(n),
      unit: '억원',
      balance: Array.from({ length: n }, (_, i) => 50 + i),
      trade: Array.from({ length: n }, () => 1),
      repay: Array.from({ length: n }, () => 1),
    }
    const v = holdingsView({ subjects: ['외국인', '은행', '보험기금'], history: hist, unit: '억원', lending })
    expect(v.kpi.map((k) => k.key)).toEqual(['외국인', '보험기금', '은행', 'lend'])
    expect(v.kpi[0]!.p3y).toBeUndefined()
    expect(v.kpi[3]!.p3y).toBe(100)
    expect(v.kpi[3]!.chg).toBe(1)
    /* 증가 우위 — 잔량이 1년 꼭대기(≥95%)라 뒤쪽은 buy. 앞쪽(창 안 찬 날)은 null. */
    expect(v.lending!.sides[0]).toBeNull()
    expect(v.lending!.sides[n - 1]).toBe('buy')
  })

  it('대차 덤프가 없으면 KPI 셋 · 그림 null — 터지지 않는다', () => {
    const v = holdingsView({ subjects: ['외국인'], history: hist, unit: '억원', lending: null })
    /* KPI 칸 셋은 **늘 선다**(없는 주체는 `-`) — 칸이 사라지면 「망가졌다」로 읽힌다. */
    expect(v.kpi).toHaveLength(3)
    expect(v.kpi[1]!.level).toBeNull()
    expect(v.lending).toBeNull()
    expect(HOLD_WINDOWS.map((w) => w.id)).toEqual(['d1', 'd20', 'd60'])
  })
})

import { ffill } from './flowholdings'
import { describe as d2, expect as e2, it as i2 } from 'vitest'
d2('ffill — 빈 날은 앞값', () => {
  i2('첫 빈칸은 null, 그 뒤는 앞값', () => {
    e2(ffill([null, 1, null, null, 3])).toEqual([null, 1, 1, 1, 3])
  })
})
