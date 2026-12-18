import { describe, expect, it } from 'vitest'
import {
  BOOKABLE_KINDS,
  type BookRow,
  encodePositions,
  MAX_POSITIONS,
  runnable,
  yearBefore,
} from './booktest'

/* 백테스트 북의 규칙 — **서버가 거부하는 것을 화면이 제안하지 않는다**.
 *
 * ★ v2 가 이름 붙여 둔 claim-vs-behaviour 결함이 그것이다: 목록에 넣어 두면 누를 때마다
 *   422 가 나고, 사람은 「고장났다」로 읽는다.
 */

const row = (p: Partial<BookRow> = {}): BookRow => ({
  key: 1,
  id: '3Y',
  direction: 1,
  eok: 100,
  entry: '2025-11-10',
  exit: '',
  ...p,
})

const kinds: Record<string, string> = {
  '3Y': 'outright',
  '1Y-3Y': 'spread',
  '6Mx6M': 'forward',
  'CB:KTB:3Y': 'cashbond',
  'ASW:KTB:3Y': 'assetswap',
  'FUT:3Y': 'futures',
}
const kindOf = (id: string) => kinds[id] ?? 'outright'

describe('담을 수 있는 갈래', () => {
  it('★ **포워드가 빠진다** — 엔진이 `x` 든 id 를 전부 거부한다', () => {
    expect(BOOKABLE_KINDS.has('forward'), '포워드를 담을 수 있다고 적혀 있다').toBe(false)
    /* 카탈로그의 포워드 id 가 `6Mx6M` 꼴이라 **전부 422** 다(실측 2026-11-10 · 9개 모두). */
    expect(runnable([row({ id: '6Mx6M' })], kindOf), '포워드가 돌릴 줄에 남았다').toEqual([])
  })

  it('일곱 갈래가 담긴다 — v2 `BOOKABLE_GROUPS` 와 같다', () => {
    expect([...BOOKABLE_KINDS].sort()).toEqual(
      ['assetswap', 'cashbond', 'fly', 'futures', 'futuresswap', 'outright', 'spread'].sort(),
    )
  })
})

describe('돌릴 수 있는 줄만 — 반쯤 채운 줄은 422 를 라벨 없이 받는다', () => {
  it('상품·진입일·명목이 다 있어야 한다', () => {
    expect(runnable([row({ id: '' })], kindOf)).toEqual([])
    expect(runnable([row({ entry: '' })], kindOf)).toEqual([])
    expect(runnable([row({ eok: 0 })], kindOf)).toEqual([])
    /* ⛔ **음수 명목은 엔진이 422 로 거부한다**(실측 2026-11-16 `notional must be positive`).
       v2 는 `eok !== 0` 만 보고 싣는데 그쪽 입력 칸에 하한이 없어 라벨 없는 422 가 난다 —
       그래서 이 한 자리는 **v2 를 안 따른다.** 패리티 검정의 산출물이다. */
    expect(runnable([row({ eok: -5 })], kindOf), '음수 명목이 통과했다').toEqual([])
    expect(runnable([row()], kindOf).length).toBe(1)
  })

  it('★ **채권은 매수만** [OWNER 2026-08-14 「국고채는 매도는 없는거고」]', () => {
    for (const id of ['CB:KTB:3Y', 'ASW:KTB:3Y']) {
      expect(runnable([row({ id, direction: -1 })], kindOf), `${id} 매도가 통과했다`).toEqual([])
      expect(runnable([row({ id, direction: 1 })], kindOf).length, `${id} 매수가 막혔다`).toBe(1)
    }
    /* 스왑·선물은 양쪽 다 된다 — 채권만 한쪽이다. */
    expect(runnable([row({ id: 'FUT:3Y', direction: -1 })], kindOf).length).toBe(1)
  })
})

describe('전선에 싣는 꼴 — `id,방향,명목원,진입일[,청산일]`', () => {
  it('억원을 **원**으로 바꿔 싣는다', () => {
    expect(encodePositions([row({ eok: 100 })])).toBe('3Y,1,10000000000,2025-11-10')
  })

  it('★ 청산일이 비면 **아예 안 싣는다** — 빈 칸을 보내면 엔진이 날짜로 읽는다', () => {
    expect(encodePositions([row({ exit: '' })])).not.toContain(',,')
    expect(encodePositions([row({ exit: '2026-01-02' })])).toBe(
      '3Y,1,10000000000,2025-11-10,2026-01-02',
    )
  })

  it('여러 줄은 `;` 로 잇는다 — 북이 **URL 하나**가 된다', () => {
    const spec = encodePositions([row(), row({ key: 2, id: '1Y-3Y', direction: -1, eok: 50 })])
    expect(spec).toBe('3Y,1,10000000000,2025-11-10;1Y-3Y,-1,5000000000,2025-11-10')
  })

  it('한 북의 줄 수에 **상한**이 있다', () => {
    expect(MAX_POSITIONS).toBe(12)
  })
})

describe('기본 진입일', () => {
  it('기준일의 **1년 전**이다', () => {
    expect(yearBefore('2026-11-09')).toBe('2025-11-09')
    /* ⛔ **시간대에 하루를 잃지 않는다** — 첫 판이 `Date` 를 지나느라 2025-11-08 을 줬다
       (로컬로 읽고 UTC 로 썼다). 화면에도 그 날짜가 떠 있었는데 눈으로는 안 걸렸다. */
    expect(yearBefore('2026-01-01')).toBe('2025-01-01')
    expect(yearBefore('2026-12-31')).toBe('2025-12-31')
    /* 2/29 는 그 전 해에 없을 수 있다 — 없는 날을 지어내지 않고 28 로 내린다. */
    expect(yearBefore('2024-02-29')).toBe('2023-02-28')
    expect(yearBefore('2025-02-29')).toBe('2024-02-29')
    /* 날짜가 아니면 그대로 돌려준다 — 지어내지 않는다. */
    expect(yearBefore('없는날')).toBe('없는날')
  })

})
