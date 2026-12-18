/* 공유 북의 규칙 — v2 와 어긋났던 자리에 시험을 붙인다 [OWNER 2026-11-16].
 *
 * ★ 셋 다 **실측으로 찾은 어긋남**이고 글자 비교가 아니다:
 *   진입일 기본값(스왑이 1년 달랐다) · 시뮬 갈래(포워드 9개가 없었다) · 명목 부호.
 */
import { describe, expect, it } from 'vitest'
import { BOOKABLE_KINDS } from './booktest'
import {
  type ScenarioRow,
  SIM_KINDS,
  entryFor,
  runnableForBacktest,
  runnableForSim,
} from './scenariobook'

const kindOf = (id: string) =>
  id.startsWith('CB:') ? 'cashbond'
  : id.startsWith('ASW:') ? 'assetswap'
  : id.includes('x') ? 'forward'
  : 'outright'

const row = (over: Partial<ScenarioRow> = {}): ScenarioRow => ({
  key: 1,
  id: '3Y',
  direction: 1,
  eok: 100,
  entry: '2025-11-12',
  exit: '',
  hedge: false,
  rateOverrides: {},
  ...over,
})

describe('진입일 기본값 — 갈래마다 다르다 (v2 `defaultEntry`)', () => {
  const d = { bond: '2025-11-13', other: '2026-11-13' }

  it('채권은 1년 전, 나머지는 당일', () => {
    expect(entryFor('cashbond', d)).toBe('2025-11-13')
    expect(entryFor('assetswap', d)).toBe('2025-11-13')
    for (const k of ['outright', 'spread', 'fly', 'futures', 'futuresswap', 'forward'])
      expect(entryFor(k, d), k).toBe('2026-11-13')
  })
})

describe('시뮬 갈래는 백테스트보다 **하나 많다** — 포워드', () => {
  it('포워드는 시뮬에만 있다', () => {
    expect(SIM_KINDS.has('forward')).toBe(true)
    expect(BOOKABLE_KINDS.has('forward')).toBe(false)
    expect(SIM_KINDS.size).toBe(BOOKABLE_KINDS.size + 1)
  })

  it('같은 포워드 줄이 시뮬에서는 돌고 백테스트에서는 안 돈다', () => {
    const fwd = [row({ id: '1Yx1Y' })]
    expect(runnableForSim(fwd, kindOf).length, '포워드가 시뮬에서 빠졌다').toBe(1)
    expect(runnableForBacktest(fwd, kindOf), '포워드가 백테스트로 새어 나갔다').toEqual([])
  })
})

describe('명목 부호 — **엔진이 양수만 받는다**', () => {
  /*  실측 2026-11-16: `3Y,1,-3000000000,2025-11-12` → 422 `notional must be positive`.
      v2 는 이 줄을 싣는다(`eok !== 0`) — 그래서 여기서는 저쪽을 안 따른다. */
  it('음수는 두 탭 다 버린다', () => {
    expect(runnableForBacktest([row({ eok: -30 })], kindOf)).toEqual([])
    expect(runnableForSim([row({ eok: -30 })], kindOf)).toEqual([])
  })

  it('0 은 둘 다 버린다', () => {
    expect(runnableForBacktest([row({ eok: 0 })], kindOf)).toEqual([])
    expect(runnableForSim([row({ eok: 0 })], kindOf)).toEqual([])
  })

  it('채권은 매수·양수만', () => {
    expect(runnableForSim([row({ id: 'CB:KTB:3Y', eok: -30 })], kindOf)).toEqual([])
    expect(runnableForSim([row({ id: 'CB:KTB:3Y', direction: -1 })], kindOf)).toEqual([])
    expect(runnableForSim([row({ id: 'CB:KTB:3Y' })], kindOf).length).toBe(1)
  })
})
