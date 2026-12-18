import { describe, expect, it } from 'vitest'
import {
  POS_HI,
  POS_LO,
  RANK_ON,
  RULE_TEXT,
  SIDE_LABEL,
  SIDE_SHORT,
  STREAK_ON,
  creditSideSeries,
  sideOf,
  sideSeries,
  windowsOf,
} from './signal'
import { WIN_1Y } from './stats'

/* 신호 — **그림의 음영 창만** 움직인다.
 *
 * ★ 명세가 못박은 것 셋을 여기서 지킨다:
 *   ① 셋 중 하나라도 걸리면 그 쪽 ② 둘 다 걸리면 **그날 흐름의 부호**가 정한다
 *   ③ 표는 신호를 하나도 안 적는다(그건 렌더 가드가 센다 — 여기는 셈만) */

const seq = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
/** 평범한 하루들 — 순위 규칙이 안 걸리게 크기를 작게 깔아 둔다. */
const calm = (n: number) => seq(n, () => 1)

describe('하루의 우위 — (연속 AND 순위) OR 포지션 (2026-11-13)', () => {
  /** 순위가 걸리게 — 앞은 조용하고 오늘만 크다. 연속은 마지막 `n` 날. */
  const bigAfterCalm = (n: number, sign: 1 | -1) => [
    ...calm(WIN_1Y - n - 1),
    -sign, // 연속을 여기서 끊는다 — 조용한 1 이 같은 부호면 연속이 250 이 된다
    ...seq(n - 1, () => sign),
    sign * 1000,
  ]

  it(`연속 ${STREAK_ON}일 **이고** 하루 순위 ${RANK_ON}% 이상이면 매수 우위`, () => {
    expect(sideOf({ flows: bigAfterCalm(STREAK_ON, 1) })).toBe('buy')
  })

  it('매도 쪽도 같다', () => {
    expect(sideOf({ flows: bigAfterCalm(STREAK_ON, -1) })).toBe('sell')
  })

  it(`★ 연속 ${STREAK_ON}일 **혼자서는** 안 걸린다 — 앞 판의 or 가 62% 를 칠한 까닭`, () => {
    expect(sideOf({ flows: [-1, 1, 1, 1] })).toBeNull()
    expect(sideOf({ flows: [1, -1, -1, -1] })).toBeNull()
  })

  it(`★ 하루 순위 ${RANK_ON}% **혼자서도** 안 걸린다 — 연속이 ${STREAK_ON} 미만이면`, () => {
    expect(sideOf({ flows: [...calm(WIN_1Y - 2), -1, 1000] })).toBeNull()
  })

  it(`연속 ${STREAK_ON - 1}일 + 큰 하루로는 안 걸린다 — 문턱이 문턱이다`, () => {
    expect(sideOf({ flows: bigAfterCalm(STREAK_ON - 1, 1) })).toBeNull()
  })

  it(`1년 포지션 백분위 ${POS_HI}% 이상이면 매수 우위 (연속·순위 없이)`, () => {
    const flows = [...calm(WIN_1Y - 1), 1]
    const positions = seq(WIN_1Y, (i) => i)
    expect(sideOf({ flows, positions })).toBe('buy')
  })

  it(`1년 포지션 백분위 ${POS_LO}% 이하면 매도 우위`, () => {
    const flows = [...calm(WIN_1Y - 1), -1]
    const positions = seq(WIN_1Y, (i) => -i)
    expect(sideOf({ flows, positions })).toBe('sell')
  })

  it(`포지션 백분위 ${POS_HI - 1}% 는 안 걸린다`, () => {
    /* 오늘 포지션 225 는 0‥248 중 226개 위 ⇒ ≈ 90.8%. 흐름은 부호를 번갈아 두어 연속이 1 이다
       (조용한 1 만 깔면 연속 250·순위 100% 라 그쪽 규칙이 먼저 걸린다). */
    const positions = [...seq(WIN_1Y - 1, (i) => i), WIN_1Y * 0.9]
    const flows = [...seq(WIN_1Y - 1, (i) => (i % 2 ? 1 : -1)), 1]
    expect(sideOf({ flows, positions })).toBeNull()
  })

  it('★★★ 둘 다 걸리면 **그날 흐름의 부호**가 이긴다', () => {
    /* 포지션은 1년 꼭대기(매수 우위)인데 오늘 셋째 날 크게 **팔았다**(연속 −3 + 순위). */
    const flows = bigAfterCalm(STREAK_ON, -1)
    const positions = seq(WIN_1Y, (i) => i)
    expect(sideOf({ flows, positions })).toBe('sell')
  })

  it('흐름이 0 이거나 못 잰 날은 **아무 쪽도 아니다**', () => {
    expect(sideOf({ flows: [1, 1, 1, 0] })).toBeNull()
    expect(sideOf({ flows: [1, 1, 1, null] })).toBeNull()
  })

  it('포지션을 안 주면 포지션 규칙을 건너뛴다 — 터지지 않는다', () => {
    expect(sideOf({ flows: [1, 1] })).toBeNull()
  })

  it('상수가 명세 수다 — 화면이 베낀 글자(RULE_TEXT)도 같은 수를 적는다', () => {
    expect([STREAK_ON, RANK_ON, POS_HI, POS_LO]).toEqual([3, 95, 95, 5])
    expect(RULE_TEXT).toContain(`≥${RANK_ON}%`)
    expect(SIDE_SHORT.buy.length).toBeLessThan(SIDE_LABEL.buy.length)
  })
})

describe('계열 전체 — 미래를 안 본다', () => {
  it('★ 각 날은 **그날까지의 자료만** 본다', () => {
    /* 포지션이 날마다 새 꼭대기 — 그런데 창(250)이 차기 전엔 백분위가 `null` 이라 안 걸린다.
       뒤를 봤다면 첫날부터 음영이 깔린다. */
    const flows = seq(WIN_1Y + 1, () => 1)
    const positions = seq(WIN_1Y + 1, (i) => i)
    const s = sideSeries(flows, positions)
    expect(s[0]).toBeNull()
    expect(s[WIN_1Y - 2]).toBeNull()
    expect(s[WIN_1Y - 1]).toBe('buy')
    expect(s[WIN_1Y]).toBe('buy')
  })
})

describe('창 묶기', () => {
  it('이어진 같은 쪽을 **한 창**으로 — 닫힌 구간이다', () => {
    const w = windowsOf([null, 'buy', 'buy', null, 'sell', 'sell', 'sell'])
    expect(w).toEqual([
      { from: 1, to: 2, side: 'buy' },
      { from: 4, to: 6, side: 'sell' },
    ])
  })

  it('쪽이 바뀌면 창이 갈린다 — 사이에 빈 날이 없어도', () => {
    expect(windowsOf(['buy', 'sell'])).toHaveLength(2)
  })

  it('빈 날이 창을 끊는다', () => {
    expect(windowsOf(['buy', null, 'buy'])).toHaveLength(2)
  })

  it('아무 날도 안 걸리면 창이 없다', () => {
    expect(windowsOf([null, null])).toEqual([])
  })
})

describe('크레딧 규칙 — 둘이 **같이** 걸려야 한다', () => {
  const lb = 3

  it('스프레드가 벌어지고 그 주체가 사면 매수 우위', () => {
    const spread = [10, 11, 12, 13, 20]
    const flows = [1, 1, 1, 1, 1]
    expect(creditSideSeries(spread, flows, lb)[4]).toBe('buy')
  })

  it('★ 스프레드가 **좁혀지면** 사고 있어도 음영이 없다', () => {
    const spread = [20, 19, 18, 17, 10]
    const flows = [1, 1, 1, 1, 1]
    expect(creditSideSeries(spread, flows, lb)[4]).toBeNull()
  })

  it('★ 스프레드가 벌어져도 **안 사면** 음영이 없다', () => {
    const spread = [10, 11, 12, 13, 20]
    const flows = [1, 1, -1, -1, -1]
    expect(creditSideSeries(spread, flows, lb)[4]).toBeNull()
  })

  it('창이 안 차는 앞쪽은 `null` — 지어내지 않는다', () => {
    const spread = [10, 11, 12, 13, 20]
    const flows = [1, 1, 1, 1, 1]
    expect(creditSideSeries(spread, flows, lb).slice(0, 3).every((x) => x === null)).toBe(true)
  })

  it('매도 우위를 **안 만든다** — 크레딧 규칙은 한쪽뿐이다(명세)', () => {
    const spread = seq(40, (i) => 10 + i)
    const flows = seq(40, () => -1)
    expect(creditSideSeries(spread, flows, lb).some((s) => s === 'sell')).toBe(false)
  })
})

describe('글자', () => {
  it('두 쪽의 이름이 명세 그대로다', () => {
    expect(SIDE_LABEL.buy).toBe('매수 우위')
    expect(SIDE_LABEL.sell).toBe('매도 우위')
  })
})
