import { describe, expect, it } from 'vitest'
import { rsi, runRule } from './ruletest'

describe('ruletest — 고정 양식 규칙', () => {
  const dates = Array.from({ length: 60 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`)
  it('rsi — 계속 오르면 100', () => {
    const r = rsi(Array.from({ length: 30 }, (_, i) => 100 + i), 14)
    expect(r[29]).toBe(100)
    expect(r[5]).toBeNull()
  })
  it('조건이 없으면 거래 0 · 지어내지 않는다', () => {
    const r = runRule(dates, dates.map((_, i) => 100 + i * 0.01), { dir: '매수', conds: [], exitDays: 5, costTicks: 0.5 })
    expect(r.trades).toEqual([])
    expect(r.hitRate).toBeNull()
  })
  it('ROC ≥ 0 매수 · 5일 뒤 청산 — 오르는 가격은 전부 적중, 비용은 뺀다', () => {
    const closes = dates.map((_, i) => 100 + i * 0.01)
    const r = runRule(dates, closes, { dir: '매수', conds: [{ ind: 'roc10', op: '>=', value: 0 }], exitDays: 5, costTicks: 0.5 })
    expect(r.trades.length).toBeGreaterThan(3)
    expect(r.hitRate).toBe(100)
    expect(r.trades[0]?.pnlTicks).toBeCloseTo(5 - 0.5, 6)
    expect(r.maxDdTicks).toBe(0)
  })
})
