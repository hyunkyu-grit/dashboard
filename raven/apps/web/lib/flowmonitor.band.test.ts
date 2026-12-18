import { describe, expect, it } from 'vitest'
import { MONTH_BACK, POS_SCALE, RANGE_MIN_OBS, positionRuler, rangeBand } from './flowmonitor'

/**
 * **52주 범위 띠 — 다섯 수와 두 점** [OWNER 2026-12-02 2.1 · 풋볼 필드].
 *
 * 세 판(수급 `Position` · 보유 `Share of Listed Amount` · 대차 점 플롯)이 **같은 띠**를
 * 그린다 ⇒ 셈이 한 곳이고, 그 한 곳이 틀리면 셋이 같이 틀린다. 수를 **손으로 아는
 * 표본**으로 건다.
 *
 * ⚠ 이 자가 지키는 가장 중요한 한 가지: **`pct`(52주 순위%)와 `pos`(1년 자리)는
 *   다른 수다**(DEFS-LOCK D1 · `lib/format.ts`). 둘을 섞으면 치우친 분포에서 크게 갈리고,
 *   풋볼 필드의 가로축은 `pos` 다.
 */

/** 0..100 을 101개 — 분위가 손으로 셈된다. */
const RAMP = Array.from({ length: 101 }, (_, i) => i)

describe('rangeBand — 넓힌 다섯 수', () => {
  it('고른 표본에서 최저·사분위·중앙·최고가 **아는 수**다', () => {
    const b = rangeBand(RAMP, 250, 2)
    expect(b?.lo).toBe(0)
    expect(b?.q1).toBe(25)
    expect(b?.med).toBe(50)
    expect(b?.q3).toBe(75)
    expect(b?.hi).toBe(100)
    expect(b?.now).toBe(100)
    expect(b?.pos).toBeCloseTo(100, 6)
  })

  it('옛 세 칸(`lo`·`hi`·`pct`)이 **그대로**다 — 기존 소비자가 그 셋을 읽는다', () => {
    const b = rangeBand(RAMP, 250, 2)
    expect(b?.lo).toBe(0)
    expect(b?.hi).toBe(100)
    //   랭크 백분위 — 가장 큰 값이면 100.
    expect(b?.pct).toBe(100)
  })

  it('**기본 바닥은 그대로 250 이다** — 기존 화면의 뜻이 조용히 안 바뀐다', () => {
    expect(RANGE_MIN_OBS).toBe(250)
    expect(rangeBand(RAMP)).toBeNull()
    //   부르는 쪽이 내려 부르면 선다(오너 2.1 「use the available window」).
    expect(rangeBand(RAMP, 250, 20)).not.toBeNull()
    expect(rangeBand(RAMP, 250, 20)?.full).toBe(false)
  })

  it('「한 달 전」은 **20관측 뒤**이고, 창에 안 들면 `null` 이다', () => {
    expect(MONTH_BACK).toBe(20)
    expect(rangeBand(RAMP, 250, 2)?.prevM).toBe(80)
    //   관측 스물하나 — 20 뒤가 딱 첫 관측이라 선다.
    expect(rangeBand(RAMP.slice(0, 21), 250, 2)?.prevM).toBe(0)
    //   관측 스물 — 20 뒤는 **없다**. 첫 값으로 밀지 않는다.
    expect(rangeBand(RAMP.slice(0, 20), 250, 2)?.prevM).toBeNull()
  })

  it('창은 **끝에서** 센다 — 창 밖의 극단이 띠를 안 넓힌다', () => {
    const b = rangeBand([1000, 1, 2, 3, 4, 5], 5, 2)
    expect(b?.hi).toBe(5)
    expect(b?.lo).toBe(1)
    expect(b?.obs).toBe(5)
  })

  it('폭이 **0** 이면 `pos` 는 `null` 이다 — 0% 가 아니다', () => {
    const b = rangeBand([7, 7, 7, 7], 10, 2)
    expect(b?.pos).toBeNull()
    expect(b?.pct).toBe(100)
  })

  it('`pos` 와 `pct` 는 **다른 수**다 (DEFS-LOCK D1)', () => {
    //   0 이 아홉, 100 이 하나, 지금 10.
    const b = rangeBand([0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 10], 250, 2)
    expect(b?.pos).toBeCloseTo(10, 6)
    expect(b?.pct).toBeCloseTo((10 / 11) * 100, 6)
  })

  it('못 잰 값을 **0 으로 안 메운다** — 걷어낸 뒤 센다', () => {
    const b = rangeBand([1, null, 2, undefined, 3, Number.NaN], 10, 2)
    expect(b?.obs).toBe(3)
    expect(b?.lo).toBe(1)
    expect(b?.hi).toBe(3)
  })
})

describe('positionRuler — 자와 **같은 띠**를 돌려준다', () => {
  /** 60일 창을 채우고도 남는 흐름 — 마지막이 가장 크게 양수. */
  const flows = Array.from({ length: 200 }, (_, i) => (i < 150 ? -1 : 3))

  it('띠가 **정규화한 자** 위에 있다 — 끝이 ±`POS_SCALE` 안이다', () => {
    const r = positionRuler(flows)
    expect(r.band).not.toBeNull()
    expect(Math.abs(r.band?.lo ?? 0)).toBeLessThanOrEqual(POS_SCALE + 1e-9)
    expect(Math.abs(r.band?.hi ?? 0)).toBeLessThanOrEqual(POS_SCALE + 1e-9)
    //   오늘 점이 띠 안에 든다 — 화면이 띠 밖에 점을 찍으면 거짓이다.
    expect(r.band?.now).toBeCloseTo(r.now ?? Number.NaN, 9)
    expect(r.band?.now ?? 0).toBeGreaterThanOrEqual(r.band?.lo ?? 0)
    expect(r.band?.now ?? 0).toBeLessThanOrEqual(r.band?.hi ?? 0)
  })

  it('창을 못 채우면 자도 띠도 **없다**', () => {
    const r = positionRuler([1, 2, 3])
    expect(r.now).toBeNull()
    expect(r.band).toBeNull()
  })
})
