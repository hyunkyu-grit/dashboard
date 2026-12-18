import { describe, expect, it } from 'vitest'
import {
  BP_DIGITS,
  RATE_MAX_DIGITS,
  bp,
  directionGlyph,
  directionOf,
  eokman,
  level,
  rate,
  signed,
  unsignedDelta,
} from './format'

/* 서식 규약을 시험으로 못박는다. 산문으로만 적어 두면 다음 사람이 다르게 읽는다. */

describe('음수는 빼기표 [대체 2026-11-06, job5 — 옛 이름 accounting() 은 괄호였다]', () => {
  it('음수에 빼기표를 쓰고 괄호를 씌우지 않는다', () => {
    expect(signed(-1234)).toBe('-1,234')
    expect(signed(-1234)).not.toContain('(')
    expect(signed(-1234)).not.toContain(')')
  })

  it('양수는 부호가 없다', () => {
    expect(signed(1234)).toBe('1,234')
  })

  it('0 은 부호가 없다 — 0 은 음수가 아니다', () => {
    expect(signed(0)).toBe('0')
  })

  it('천단위를 끊는다', () => {
    expect(signed(12345678)).toBe('12,345,678')
  })

  it('소수 자리가 고정된다 — 열이 떨지 않게', () => {
    expect(signed(-12.5, 2)).toBe('-12.50')
    expect(signed(3, 2)).toBe('3.00')
  })

  it('못 잰 값은 0 이 아니라 빈칸이다', () => {
    expect(signed(null)).toBe('')
    expect(signed(undefined)).toBe('')
    expect(signed(Number.NaN)).toBe('')
  })

  it('억 표기도 같은 규약을 따른다', () => {
    expect(eokman(-4521)).toBe('-4,521')
  })
})

describe('변화분은 괄호를 쓰지 않는다 — 네 부품이 방향을 말한다', () => {
  it('무부호다', () => {
    expect(unsignedDelta(-2.4)).toBe('2.4')
    expect(unsignedDelta(-2.4)).not.toContain('(')
  })

  it('글리프가 방향을 말한다', () => {
    expect(directionGlyph(-1)).toBe('↘')
    expect(directionGlyph(1)).toBe('↗')
    expect(directionGlyph(0), '0 에는 글리프가 없다').toBe('')
  })

  it('「0」과 「아직 못 잰다」를 섞지 않는다', () => {
    expect(directionOf(0)).toBe('flat')
    expect(directionOf(null)).toBeNull()
  })
})

/* ══ 수 표기 [OWNER 2026-11-03] ═════════════════════════════════════════════════
 * 「소수는 금리 같은 거는 필요없으면 안 띄우고, 띄워야 하면 3자리까지. bp는 필요없어도
 *  1자리까지 띄우기」
 *
 * 이 둘은 **서로 반대 규칙**이다. 금리는 뒤따르는 0 을 버리고(가변 자리), bp 는 필요 없어도
 * 한 자리를 세운다(고정 자리). 한 함수에 `digits` 로 섞으면 부르는 쪽이 매번 고르게 되고,
 * 고르는 자리가 많아지면 한 자리는 반드시 다르게 고른다 — 그래서 함수를 **둘**로 둔다.
 */

describe('금리·수준 — 뒤따르는 0 을 버리고 최대 3자리 (rate)', () => {
  it('오너가 든 예 셋', () => {
    expect(rate(3.74)).toBe('3.74')
    expect(rate(4)).toBe('4')
    expect(rate(3.7405)).toBe('3.741')
  })

  it('뒤따르는 0 을 버린다 — 자리를 채우려고 0 을 붙이지 않는다', () => {
    expect(rate(3.74)).not.toBe('3.740')
    expect(rate(4.0)).not.toBe('4.000')
    expect(rate(3.7)).toBe('3.7')
    expect(rate(3.1)).toBe('3.1')
    expect(rate(3.0)).toBe('3')
  })

  it('최대 3자리에서 **반올림**한다 — 자르지 않는다', () => {
    expect(rate(3.7405)).toBe('3.741')
    expect(rate(3.7404)).toBe('3.74')
    expect(rate(3.9999)).toBe('4')
    expect(rate(0.0005)).toBe('0.001')
  })

  it('음수에 괄호를 씌우지 않는다 — 수준은 회계 수가 아니다', () => {
    expect(rate(-0.25)).toBe('-0.25')
    expect(rate(-0.25)).not.toContain('(')
  })

  it('0 은 「0」이고, 「아직 못 잰다」는 빈칸이다', () => {
    expect(rate(0)).toBe('0')
    expect(rate(null)).toBe('')
    expect(rate(undefined)).toBe('')
    expect(rate(Number.NaN)).toBe('')
  })

  it('아주 작은 수는 **반올림해서 0 이 된다** — 그래도 0 이라고 적는다', () => {
    /* 0.0001 은 3자리 안에서 0 이다. 「0」과 「못 잰다」를 섞지 않으려면 빈칸이 아니라
       0 이어야 한다 — 우리는 쟀고, 그 값이 3자리에서 0 이었다. */
    expect(rate(0.0001)).toBe('0')
    expect(rate(-0.0001)).toBe('0')
    expect(rate(-0.0001)).not.toContain('-')
  })

  it('아주 큰 수에 천단위를 끊는다', () => {
    expect(rate(1234567.891)).toBe('1,234,567.891')
    expect(rate(1234567)).toBe('1,234,567')
  })

  it('무한은 못 잰 것이다 — 「∞」를 화면에 띄우지 않는다', () => {
    expect(rate(Number.POSITIVE_INFINITY)).toBe('')
    expect(rate(Number.NEGATIVE_INFINITY)).toBe('')
  })

  it('최대 자리는 상수 한 곳에서 온다', () => {
    expect(RATE_MAX_DIGITS).toBe(3)
  })
})

describe('bp — 필요 없어도 정확히 1자리 (bp)', () => {
  it('오너가 든 예 셋', () => {
    expect(bp(3)).toBe('3.0')
    expect(bp(3.46)).toBe('3.5')
    expect(bp(0)).toBe('0.0')
  })

  it('0 자리를 **버리지 않는다** — 열이 떨지 않아야 한다', () => {
    expect(bp(3)).not.toBe('3')
    expect(bp(10)).toBe('10.0')
  })

  /* ★ [대체 2026-11-06, job5] 전에는 [OWNER 2026-11-02] 「음수는 괄호」가 서 있었다.
     [OWNER 2026-11-05] 가 「어디서나 마이너스」로 일반화해 bp 수준도 `signed` 와
     같은 빼기표를 쓴다. */
  it('음수는 빼기표다 [job5 2026-11-06]', () => {
    expect(bp(-12.5)).toBe('-12.5')
    expect(bp(-7)).toBe('-7.0')
    expect(bp(-12.5)).not.toContain('(')
    expect(bp(-12.5)).not.toContain(')')
  })

  it('반올림은 한 자리에서', () => {
    expect(bp(3.44)).toBe('3.4')
    expect(bp(3.45)).toBe('3.5')
    expect(bp(-3.46)).toBe('-3.5')
  })

  /* ★ `Math.round(-34.5)` 는 `-34` 다 — 0.5 가 **+∞ 쪽**으로 간다. 그래서 크기를
     반올림하고 부호를 다시 붙이지 않으면 **음수에서만** 한 자리가 달라진다. 이 시험이
     없으면 그 비대칭이 조용히 들어온다(심은 결함에 초록이었다). */
  it('부호가 반올림을 바꾸지 않는다 — ±3.45 가 같은 자리로 간다', () => {
    expect(bp(3.45)).toBe('3.5')
    expect(bp(-3.45)).toBe('-3.5')
    expect(bp(0.05)).toBe('0.1')
    expect(bp(-0.05)).toBe('-0.1')
  })

  it('「0」과 「아직 못 잰다」를 섞지 않는다', () => {
    expect(bp(0)).toBe('0.0')
    expect(bp(null)).toBe('')
    expect(bp(undefined)).toBe('')
    expect(bp(Number.NaN)).toBe('')
    expect(bp(Number.POSITIVE_INFINITY)).toBe('')
  })

  it('반올림해서 0 이 되면 부호가 없다 — 0 은 음수가 아니다', () => {
    expect(bp(0.04)).toBe('0.0')
    expect(bp(-0.04)).toBe('0.0')
    expect(bp(-0.04)).not.toContain('(')
    expect(bp(-0.04)).not.toContain('-')
  })

  it('아주 큰 수에 천단위를 끊는다', () => {
    expect(bp(12345.67)).toBe('12,345.7')
    expect(bp(-12345.67)).toBe('-12,345.7')
  })

  it('자리는 상수 한 곳에서 온다', () => {
    expect(BP_DIGITS).toBe(1)
  })

  it('변화 셀의 무부호 서식도 같은 자리를 쓴다 — 두 자리에 1 을 적지 않는다', () => {
    expect(unsignedDelta(-3)).toBe('3.0')
    expect(unsignedDelta(3.46)).toBe('3.5')
  })
})

describe('기존 `level` 은 그대로다 — 범위를 좁게 잡는다', () => {
  it('고정 자리로 0 을 채운다(이 규칙을 쓰는 화면이 아직 많다)', () => {
    expect(level(3.74)).toBe('3.740')
    expect(level(4)).toBe('4.000')
  })

  it('그래서 `rate` 와 **다른 글자**를 낸다 — 섞어 쓰면 한 열에 두 규칙이 선다', () => {
    expect(level(3.74)).not.toBe(rate(3.74))
  })
})
