import { describe, expect, it } from 'vitest'
/* ★ 새 앱(`apps/web-astryx`)의 순수 함수를 **여기서** 잰다 — `legacy-headline.test.ts` 와
 *   같은 가름이다(그쪽엔 시험 틀이 없고 이 함수는 `@/` 별칭도 `node:fs` 도 안 쓴다). */
import { curveTag, missingWeekdays, sharedDomain } from '../../web-astryx/src/lib/briefTable'

/* 아카이브 표의 **커브 이름표** — 실측한 열흘로 잰다.
 *
 * ★★★ 이 시험이 지키는 자리 둘:
 *   · **거의 0 인 날**(2026-11-12 · 2Y 0.0 · 10Y +0.2). 문턱이 없으면 「베어 스팁」이
 *     적히고, 그 글자는 **움직이지 않은 날을 움직였다고** 말한다.
 *   · **부호가 맞서는 날**(2026-11-16 · 2Y −4.0 · 10Y +0.8). 황소/곰 하나로 부르면
 *     앞단이 내렸다는 사실이 글자에서 통째로 사라진다.
 */
describe('curveTag — 실측 열흘', () => {
  it('★ 거의 0 인 날은 보합이다 (2026-11-12 · 0.0 / +0.2)', () => {
    expect(curveTag(0.0, 0.2)).toBe('보합')
    expect(curveTag(-0.8, -0.2)).toBe('보합') // 2026-11-17
  })

  it('★ 부호가 맞서면 트위스트다 (2026-11-16 · −4.0 / +0.8)', () => {
    expect(curveTag(-4.0, 0.8)).toBe('트위스트')
    expect(curveTag(5.0, -2.0)).toBe('트위스트')
  })

  it('10Y 가 내리고 커브가 벌어지면 불 스팁 (2026-11-23 · −11.5 / −10.2)', () => {
    //   그날 글의 산문이 스스로 「불 스티프닝」이라 적었다 — 글과 이름표가 맞는다.
    expect(curveTag(-11.5, -10.2)).toBe('불 스팁')
    expect(curveTag(-4.2, -2.2)).toBe('불 스팁') // 2026-11-20
    expect(curveTag(-3.0, -2.6)).toBe('불 스팁') // 2026-11-18
  })

  it('10Y 가 내리고 커브가 좁아지면 불 플랫 (2026-11-19 · 0.0 / −3.8)', () => {
    expect(curveTag(0.0, -3.8)).toBe('불 플랫')
  })

  it('10Y 가 오르고 커브가 좁아지면 베어 플랫 (2026-11-11 · +17.6 / +10.8)', () => {
    expect(curveTag(17.6, 10.8)).toBe('베어 플랫')
    expect(curveTag(5.0, 2.5)).toBe('베어 플랫') // 2026-11-10
    expect(curveTag(14.4, 13.5)).toBe('베어 플랫') // 2026-11-13
  })

  it('10Y 가 오르고 커브가 벌어지면 베어 스팁', () => {
    expect(curveTag(2.0, 8.0)).toBe('베어 스팁')
  })

  it('★ 10Y 가 정확히 0 이면 앞단 부호가 황소/곰을 가른다 — 0 을 곰으로 안 떨군다', () => {
    expect(curveTag(-5.0, 0)).toBe('불 스팁')
  })

  it('못 잰 것은 「보합」이 아니라 `null` 이다', () => {
    expect(curveTag(null, -3.0)).toBeNull()
    expect(curveTag(-3.0, null)).toBeNull()
    expect(curveTag(Number.NaN, 1)).toBeNull()
  })

  it('문턱은 받는다 — 0 으로 주면 아무 날도 보합이 아니다', () => {
    expect(curveTag(0.0, 0.2, 0)).toBe('베어 스팁')
  })
})

/* 빠진 평일 — 「미발행」 줄. 주말은 **안 센다**(장이 쉰 날을 안 보낸 날로 적지 않는다). */
describe('missingWeekdays', () => {
  it('실측 열흘(2026-11-10 ~ 11-23)에는 빠진 평일이 없다', () => {
    const have = [
      '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-16',
      '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-23',
    ]
    expect(missingWeekdays(have)).toEqual([])
  })

  it('가운데가 빠지면 그 평일만 센다', () => {
    //   11-18(수)이 빠졌다. 11-14·11-15 는 주말이라 안 센다.
    expect(missingWeekdays(['2026-11-13', '2026-11-16', '2026-11-17', '2026-11-19'])).toEqual([
      '2026-11-18',
    ])
  })

  it('바깥(앞뒤)은 안 센다 — 끝이 없는 목록이 된다', () => {
    expect(missingWeekdays(['2026-11-19', '2026-11-20'])).toEqual([])
  })

  it('하루치만 있으면 빈손이다', () => {
    expect(missingWeekdays(['2026-11-20'])).toEqual([])
  })
})

/* 공통 눈금 — 카드마다 제 눈금으로 그리던 고장이 닫혔나. */
describe('sharedDomain', () => {
  it('보이는 줄 전부의 최대 절댓값이다', () => {
    expect(sharedDomain([-11.5, -10.2, 0.2, 17.6])).toBe(17.6)
  })
  it('못 잰 칸은 건너뛴다 — 0 으로 치지 않는다', () => {
    expect(sharedDomain([null, undefined, -3.0, Number.NaN])).toBe(3.0)
  })
  it('비었거나 전부 0 이면 0 이다 — 부르는 쪽이 막대를 안 그린다', () => {
    expect(sharedDomain([])).toBe(0)
    expect(sharedDomain([0, 0])).toBe(0)
  })
})
