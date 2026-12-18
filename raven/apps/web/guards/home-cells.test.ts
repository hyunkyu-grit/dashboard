import { describe, expect, it } from 'vitest'
import {
  DIGITS,
  fixed,
  pxDigitsOf,
  signedFixed,
} from '../../web-astryx/app/(shell)/home/now/_cells'
import { allocateColumn, type FitInput } from '../../web-astryx/app/(shell)/home/now/_fit'

/* 홈의 수 — **종목별 자리수** · 홈의 열 — **줄 경계로 나누기**.
 *
 * 둘 다 순수 함수라 브라우저 없이 센다. 화면 쪽은 `home-no-hscroll.test.ts` 가 본다.
 */

describe('pxDigitsOf — 시장이 호가하는 자리', () => {
  it('메이저는 4 — `EURUSD 1.0969` 의 넷째 자리가 1핍이다', () => {
    expect(pxDigitsOf('EURUSD')).toBe(4)
    expect(pxDigitsOf('GBPUSD')).toBe(4)
    expect(pxDigitsOf('AUDUSD')).toBe(4)
    expect(pxDigitsOf('USDCHF')).toBe(4)
    expect(pxDigitsOf('USDCAD')).toBe(4)
    expect(pxDigitsOf('USDCNH')).toBe(4)
  })

  it('엔 짝은 2 — 엔의 1핍은 0.01 이다', () => {
    expect(pxDigitsOf('USDJPY')).toBe(2)
    expect(pxDigitsOf('EURJPY')).toBe(2)
  })

  it('원화 짝은 2', () => {
    expect(pxDigitsOf('USDKRW')).toBe(2)
    expect(pxDigitsOf('JPYKRW')).toBe(2)
    expect(pxDigitsOf('CNYKRW')).toBe(2)
  })

  it('지수·원자재 — DXY 2 · WTI 2 · Brent 2 · 금 2 · 천연가스 3 · 구리 4', () => {
    expect(pxDigitsOf('DXY')).toBe(2)
    expect(pxDigitsOf('WTI')).toBe(2)
    expect(pxDigitsOf('Brent')).toBe(2)
    expect(pxDigitsOf('금')).toBe(2)
    expect(pxDigitsOf('천연가스')).toBe(3)
    expect(pxDigitsOf('구리')).toBe(4)
  })

  it('모르는 줄은 **덤프가 말한 자리수**로 떨어진다(없으면 2)', () => {
    expect(pxDigitsOf('ZARKRW', 3)).toBe(3)
    expect(pxDigitsOf('ZARKRW')).toBe(DIGITS.px)
  })

  it('실제 값으로 — 1.0969 가 `1.10` 이 되지 않는다', () => {
    expect(fixed(1.0969, 'px', pxDigitsOf('EURUSD'))).toBe('1.0969')
    expect(fixed(1341.85, 'px', pxDigitsOf('USDKRW'))).toBe('1341.85')
    expect(fixed(158.6, 'px', pxDigitsOf('USDJPY'))).toBe('158.60')
    expect(fixed(3.411, 'px', pxDigitsOf('천연가스'))).toBe('3.411')
  })

  it('변화 칸도 같은 자리수이고 **0 에는 부호가 없다**', () => {
    expect(signedFixed(0.0004, 'px', pxDigitsOf('EURUSD'))).toBe('+0.0004')
    expect(signedFixed(-1.08, 'px', pxDigitsOf('USDJPY'))).toBe('-1.08')
    expect(signedFixed(0, 'px', pxDigitsOf('EURUSD'))).toBe('0.0000')
    expect(signedFixed(0.00001, 'px', pxDigitsOf('EURUSD'))).toBe('0.0000')
  })
})

/** 줄 높이 `row`, 머리 `head`, 줄 `n` 개짜리 표의 멈춤 자리. */
const stopsOf = (head: number, row: number, n: number): number[] =>
  Array.from({length: n + 1}, (_, k) => head + k * row)

/** 표 한 칸 — 줄을 뗄 수 있다. 「외 N」은 **제목 줄**에 서므로 몸통 키를 안 쓴다. */
const tbl = (chrome: number, stops: number[]): FitInput => ({
  chrome,
  stops,
  need: stops[stops.length - 1] ?? 0,
  table: true,
  limitable: true,
})

/** 표가 없는 칸(그림·속보) — 남는 자리를 먹고 줄을 안 뗀다. */
const box = (chrome: number, need: number): FitInput => ({
  chrome,
  stops: [],
  need,
  table: false,
  limitable: false,
})

describe('allocateColumn — 줄 경계로만 멈춘다', () => {
  it('자리가 넉넉하면 아무도 안 깎이고, 남는 자리는 **표 없는 칸**이 먹는다', () => {
    const fits: FitInput[] = [tbl(54, stopsOf(22, 22, 4)), box(54, 200)]
    const got = allocateColumn(fits, 600)
    expect(got[0]?.rows).toBe(4)
    expect(got[0]?.bodyH).toBe(110)
    //   합이 정확히 `avail` — 열 바닥이 안 흔들린다.
    expect((got[0]?.cardH ?? 0) + (got[1]?.cardH ?? 0)).toBe(600)
    expect(got[1]?.bodyH).toBe(600 - 164 - 54)
  })

  it('★ 모자라면 **비율이 높은 칸**에서 뗀다 — 긴 표만 계속 맞지 않는다', () => {
    const many = tbl(54, stopsOf(22, 22, 14))
    const few = tbl(54, stopsOf(22, 22, 4))
    const got = allocateColumn([many, few], 400)
    expect(got[0]?.rows).toBeLessThan(14)
    //   남은 비율이 서로 가깝다(한 줄 안) — 수로 고르던 앞 판은 긴 표만 깎였다.
    const a = (got[0]?.rows ?? 0) / 14
    const b = (got[1]?.rows ?? 0) / 4
    expect(Math.abs(a - b)).toBeLessThan(1 / 4)
    expect((got[0]?.cardH ?? 0) + (got[1]?.cardH ?? 0)).toBe(400)
  })

  it('비율 규칙이 **짧은 표를 지켜 준다** — 6줄짜리가 1줄까지 눌리지 않는다', () => {
    //   실제 오른쪽 열 모양: 안 깎이는 칸(열지도) + 6·5·4 줄 표 셋.
    const heat: FitInput = {...tbl(54, stopsOf(22, 41, 3)), limitable: false}
    const cr = tbl(54, stopsOf(22, 22, 6))
    const fx = tbl(54, stopsOf(22, 22, 5))
    const cm = tbl(54, stopsOf(22, 22, 4))
    const got = allocateColumn([heat, cr, fx, cm], 678)
    expect(got[0]?.rows).toBe(3) //   안 깎이는 칸은 그대로
    expect(got[1]?.rows).toBeGreaterThanOrEqual(4) //   Credit ≥ 4 [OWNER 2026-11-23]
    expect(got[2]?.rows).toBeGreaterThanOrEqual(3)
    expect(got[3]?.rows).toBeGreaterThanOrEqual(3)
    expect(got.reduce((n, g) => n + g.cardH, 0)).toBe(678)
  })

  it('★ 줄 높이가 **제각각**이어도 줄 경계에서 멈춘다(구역 줄이 섞인 표)', () => {
    //   `Curve and Fly` 모양: 구역 줄 26 + 자료 줄 22 가 섞인다.
    const stops = [22, 48, 70, 92, 114, 140, 162, 184]
    const got = allocateColumn([tbl(54, stops)], 54 + 100)
    //   100 안에 드는 가장 큰 멈춤 자리는 92 다 — 그 사이 어디서도 안 멈춘다.
    expect(got[0]?.bodyH).toBe(92)
    expect(stops).toContain(got[0]?.bodyH)
  })

  it('표만 있는 열이면 자투리는 **마지막 칸의 카드**로 가고 몸통은 줄 경계 그대로다', () => {
    const a = tbl(10, stopsOf(20, 20, 5))
    const b = tbl(10, stopsOf(20, 20, 5))
    const got = allocateColumn([a, b], 215) //   둘 다 다 보이면 260 — 45 모자라다
    for (const g of got) expect(stopsOf(20, 20, 5)).toContain(g.bodyH)
    expect((got[0]?.cardH ?? 0) + (got[1]?.cardH ?? 0)).toBe(215)
  })

  it('줄 하나는 **남긴다** — 빈 표를 만들지 않는다', () => {
    const got = allocateColumn([tbl(54, stopsOf(22, 22, 6))], 10)
    expect(got[0]?.rows).toBe(1)
  })


  it('★ 「외 N」은 **몸통 키를 안 쓴다**(제목 줄에 선다) — 자리만큼 줄이 더 선다', () => {
    //   머리 22 + 줄 22×5 = 132. 120 이면 줄 **넷**(110)이 선다 — 앞 판은 「외 N」 28 을
    //   몸통에서 떼느라 셋(88+28=116)이었다.
    const got = allocateColumn([tbl(0, stopsOf(22, 22, 5))], 120)
    expect(got[0]?.rows).toBe(4)
    expect(got[0]?.hidden).toBe(1)
    expect(got[0]?.bodyH).toBe(22 + 4 * 22)
    expect(got[0]?.bodyH).toBeLessThanOrEqual(120)
  })

  it('다 보이면 숨은 줄 0', () => {
    const got = allocateColumn([tbl(0, stopsOf(22, 22, 5))], 500)
    expect(got[0]?.hidden).toBe(0)
    expect(got[0]?.bodyH).toBe(132)
  })

  it('`limitable: false` 인 칸은 **한 줄도 안 뗀다** — 「외 N」을 그릴 줄 모르는 표다', () => {
    const fixed: FitInput = {...tbl(0, stopsOf(22, 22, 4)), limitable: false}
    const free = tbl(0, stopsOf(22, 22, 6))
    const got = allocateColumn([fixed, free], 150)
    expect(got[0]?.rows).toBe(4)
    expect(got[0]?.hidden).toBe(0)
    expect(got[1]?.rows).toBeLessThan(6)
  })

  it('칸이 없으면 빈 배열', () => {
    expect(allocateColumn([], 500)).toEqual([])
  })
})
