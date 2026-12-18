import { describe, expect, it } from 'vitest'
import { dotTicks } from '../../web-astryx/src/ui/chart/DotPlot'
import { heatStep } from '../../web-astryx/app/(shell)/home/now/_FactorHeat'
import { DIGITS, SEPARATOR, digitsOf } from '../../web-astryx/src/ui/finance/formats'
import { plain } from '../../web-astryx/src/ui/shell/plain'
import { pickView } from '../../web-astryx/src/ui/shell/views'

/* 새 앱(`apps/web-astryx`)의 **제 셈**을 재는 자 — 2026-11-20.
 *
 * ★★★ **이 앱의 단위 시험이 0 이었다**(`reports/phase3.md` §다음 ③). 자료·서식·셈은
 *   `apps/web/lib/*` 를 **그대로** 부르므로 여기 있는 979개가 이미 덮는다 — 안 덮이는
 *   것은 새 앱이 **직접 쓴 순수 함수 넷**이고 그 넷이 이 파일이다.
 *
 * ★ 왜 `apps/web/guards/` 에 두나 — vitest 설정이 여기 하나뿐이고(`apps/web/vitest.config.ts`
 *   의 `include`), 새 앱에 두 번째 시험 틀을 들이면 **도는 자가 둘**이 된다. 별칭 `@` 도
 *   같은 자리를 가리켜 새 앱 파일 안의 `@/lib/*` 가 그대로 풀린다.
 */

describe('열 농도 단 (`heatStep`)', () => {
  it('0 과 음수 비중은 **안 칠한다** — 가장 옅은 칸과 「0」을 안 섞는다', () => {
    expect(heatStep(0)).toBeNull()
    expect(heatStep(-0.5)).toBeNull()
    expect(heatStep(Number.NaN)).toBeNull()
  })

  it('네 단을 **같은 폭으로** 가른다 (0.25 · 0.5 · 0.75)', () => {
    expect(heatStep(0.01)).toBe(0)
    expect(heatStep(0.24)).toBe(0)
    expect(heatStep(0.25)).toBe(1)
    expect(heatStep(0.5)).toBe(2)
    expect(heatStep(0.75)).toBe(3)
  })

  it('★ 비중 1.0(그 열의 최대값)이 **단을 넘지 않는다**', () => {
    //   `Math.floor(1 * 4) = 4` 를 안 자르면 `TINT_PCT[4]` 가 없어서 가장 옅은 단으로
    //   떨어진다 — 「가장 큰 칸이 가장 옅다」가 되는 자리다.
    expect(heatStep(1)).toBe(3)
    expect(heatStep(1.5)).toBe(3)
  })
})

describe('계열별 소수 자리 (`digitsOf`)', () => {
  it('줄이 든 값이 **먼저**다', () => {
    expect(digitsOf('USDJPY Curncy', 4, 2)).toBe(4)
  })

  it('표가 없으면 등록부, 등록부에도 없으면 기본값', () => {
    expect(digitsOf('USDJPY Curncy', undefined, 4)).toBe(2)
    expect(digitsOf('GBPUSD Curncy', undefined, 2)).toBe(4)
    expect(digitsOf('DXY Index', undefined, 2)).toBe(3)
    expect(digitsOf('NOSUCH Curncy', undefined, 2)).toBe(2)
    expect(digitsOf(undefined, undefined, 1)).toBe(1)
  })

  it('★ 등록부의 자릿수는 **옛 화면이 찍던 그대로**다 — 바꾸면 값 관문이 잡는다', () => {
    expect(DIGITS['USDJPY Curncy']).toBe(2)
    expect(DIGITS['DXY Index']).toBe(3)
  })
})

describe('천 단위 구분 (`SEPARATOR`)', () => {
  it('**세는 수**는 구분을 쓰고 **재는 수**는 안 쓴다', () => {
    expect(SEPARATOR.count).toBe(true)
    expect(SEPARATOR.money).toBe(true)
    expect(SEPARATOR.price).toBe(false)
    expect(SEPARATOR.rate).toBe(false)
    expect(SEPARATOR.percent).toBe(false)
    expect(SEPARATOR.ratio).toBe(false)
  })
})

describe('안쪽 보기 (`pickView`)', () => {
  const views = [
    { id: 'krw', label: '달러원' },
    { id: 'ccy', label: '통화' },
  ] as const

  it('없는 보기·빈 값은 **첫 보기**로 떨어진다', () => {
    expect(pickView(views, undefined)).toBe('krw')
    expect(pickView(views, 'nope')).toBe('krw')
    expect(pickView(views, '')).toBe('krw')
  })

  it('주소에 보기가 두 번 서면 **첫 것**을 쓴다', () => {
    expect(pickView(views, ['ccy', 'krw'])).toBe('ccy')
    expect(pickView(views, ['nope', 'ccy'])).toBe('krw')
  })

  it('아는 보기는 그대로', () => {
    expect(pickView(views, 'ccy')).toBe('ccy')
  })
})

describe('소스용 강조 벗기기 (`plain`)', () => {
  it('별표와 밑줄 강조를 **글자만** 남긴다', () => {
    expect(plain('**강조** 한 줄')).toBe('강조 한 줄')
    expect(plain('__밑줄__ 도')).toBe('밑줄 도')
    expect(plain('한 줄에 **둘** 과 **셋**')).toBe('한 줄에 둘 과 셋')
  })

  it('없으면 없는 대로 — 벗길 것이 없으면 그대로', () => {
    expect(plain(undefined)).toBeUndefined()
    expect(plain('별표 없는 줄')).toBe('별표 없는 줄')
  })
})

/*  **점 플롯의 눈금** (`dotTicks`) — 이 앱의 다섯째 순수 함수 [2026-11-30].
 *
 *  ★ 왜 시험이 있나: 이 함수가 없던 동안 축에 `0.5930659947417974` 가 서 있었고
 *    **어떤 가드도 안 울었다** — `check_wrap` 은 접힘을 보고 글자 가드는 표를 본다.
 *    축 눈금은 둘 다의 **바깥**이다. 그 자리를 글자로 막는다.
 */
describe('점 플롯 눈금 (`dotTicks`)', () => {
  it('FLOW 가 돌려보낸 그 범위에서 **읽는 수**가 나온다 — 생자료가 아니다', () => {
    const { ticks, digits } = dotTicks(0, 0.5930659947417974)
    expect(ticks).toEqual([0, 0.2, 0.4, 0.6])
    expect(digits).toBe(1)
  })

  it('두 끝이 **간격의 배수**라 0 이 늘 눈금에 든다 (영선이 격자와 겹친다)', () => {
    for (const [lo, hi] of [
      [-3.2, 7.9],
      [0, 12345],
      [-0.004, 0.011],
      [-900, -100],
    ]) {
      const { ticks } = dotTicks(lo, hi)
      expect(ticks).toContain(0)
      //   범위를 **덮는다** — 점이 축 밖에 서면 안 된다.
      expect(ticks[0]).toBeLessThanOrEqual(lo)
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(hi)
    }
  })

  it('간격이 1·2·5×10^k 뿐이다', () => {
    for (const [lo, hi] of [
      [0, 1],
      [0, 3],
      [0, 7],
      [0, 37],
      [0, 0.09],
      [-5e4, 5e4],
    ]) {
      const { ticks } = dotTicks(lo, hi)
      const step = ticks[1] - ticks[0]
      const norm = step / 10 ** Math.floor(Math.log10(step))
      expect([1, 2, 5]).toContain(Math.round(norm))
    }
  })

  it('찍는 글자에 **부동소수 꼬리가 없다** — 그게 애초의 결함이었다', () => {
    for (const [lo, hi] of [
      [0, 0.5930659947417974],
      [-1.7, 2.3],
      [0, 0.3],
      [-0.7, 0.7],
    ]) {
      for (const v of dotTicks(lo, hi).ticks) {
        expect(String(v)).not.toMatch(/\d{6,}/)
      }
    }
  })

  it('모든 점이 **같은 값**이어도 선다 (범위 0 — 0 으로 안 나눈다)', () => {
    const { ticks } = dotTicks(4.2, 4.2)
    expect(ticks.length).toBeGreaterThan(1)
    expect(ticks[0]).toBeLessThanOrEqual(4.2)
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(4.2)
  })
})
