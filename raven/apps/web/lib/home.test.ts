import { describe, expect, it } from 'vitest'
import { businessDaysBetween, pctOfBp, pctOfRate } from './home'

/* 홈의 **순수한 두 셈** — 2026-11-12 레인에서 새로 생긴 것들.
 *
 * `lib/home.ts` 는 덤프를 **읽는** 자리라 대개 시험을 못 건다(`node:fs`). 이 둘은
 * 파일을 안 읽는 순수 함수이므로 여기서 잰다. 둘 다 **화면의 글자를 정하는** 수다 —
 * 변화율 칸과 기준일 라벨이 이 둘에서 나온다. */

describe('pctOfRate — 금리 줄의 변화율', () => {
  it('bp 변화를 **수준 대비 %** 로 바꾼다', () => {
    /* 국고 3Y 3.627% 가 전일 대비 +2.0bp ⇒ 전일 3.607%, 변화율 = 0.02/3.607 = 0.5545% */
    const v = pctOfRate(3.627, 2.0)
    expect(v).not.toBeNull()
    expect(v as number).toBeCloseTo(0.5545, 3)
  })

  it('부호를 지킨다 — 금리가 내리면 음수다', () => {
    expect(pctOfRate(3.594, -3.0) as number).toBeLessThan(0)
  })

  it('★ 단위를 섞으면 **100배** 틀린다 — 그 결함이 여기서 빨개진다', () => {
    /* 수준은 `%`(3.627) 이고 변화는 `bp`(2.0) 다. `d1` 을 그대로 나누면 0.55% 가 아니라
       55% 가 나온다. 이 단언이 그 자리를 집는다 — 눈으로는 둘 다 「그럴듯한 수」다. */
    expect(pctOfRate(3.627, 2.0) as number).toBeLessThan(5)
  })

  it('못 잰 것은 **못 잰 것**이다 — 0 으로 메우지 않는다', () => {
    expect(pctOfRate(null, 2.0)).toBeNull()
    expect(pctOfRate(3.6, null)).toBeNull()
  })

  it('전일이 0 이면 `null` — 0 으로 나누지 않는다', () => {
    /* 수준 0.05% 에 변화 +5bp 면 전일이 정확히 0 이다. 금리에 흔한 일은 아니지만
       분모가 0 인 칸을 `Infinity` 로 적으면 화면에 `∞%` 가 뜬다. */
    expect(pctOfRate(0.05, 5)).toBeNull()
  })
})

describe('businessDaysBetween — 줄의 기준일이 며칠 뒤인가', () => {
  it('같은 날은 0 이고 **최신 줄은 라벨이 안 붙는다**', () => {
    expect(businessDaysBetween('2026-11-11', '2026-11-11')).toBe(0)
  })

  it('하루 뒤 = 1 (화 → 수)', () => {
    expect(businessDaysBetween('2026-11-10', '2026-11-11')).toBe(1)
  })

  it('★ **주말을 안 센다** — 금요일과 월요일 사이는 1영업일이다', () => {
    /* 2026-11-06 은 금요일 · 11-09 는 월요일. 달력으로 세면 3 이고 그 수는 거짓이다 —
       영국 줄이 「사흘 묵었다」로 읽힌다. 실제로는 하루다. */
    expect(businessDaysBetween('2026-11-06', '2026-11-09')).toBe(1)
  })

  it('영국 줄의 실측 — 11-09 와 11-11 사이는 2영업일', () => {
    expect(businessDaysBetween('2026-11-09', '2026-11-11')).toBe(2)
  })

  it('거꾸로 받거나 못 읽는 날짜는 0 — 음수 지체를 적지 않는다', () => {
    expect(businessDaysBetween('2026-11-11', '2026-11-10')).toBe(0)
    expect(businessDaysBetween('(없음)', '2026-11-11')).toBe(0)
  })
})

describe('pctOfBp — bp 줄의 변화율 (스프레드·커브·플라이·크레딧)', () => {
  it('수준도 변화도 bp 라 **그냥 나눈다**', () => {
    /* 커브 1s3s 11.0bp 가 +4.0bp ⇒ 전일 7.0, 4/7 = 57.1% */
    expect(pctOfBp(11, 4) as number).toBeCloseTo(57.14, 2)
  })

  it('★ **음수 스프레드에서 부호가 안 뒤집힌다** — 분모가 절댓값이다', () => {
    /* BSS 1Y `−9.8 → −5.9` = **+3.9bp 올랐다**. 분모를 부호째 쓰면 −39.8% 가 나와
       화살표(↗)와 %가 서로 다른 말을 한다. 글리프·색은 `delta` 가 정하므로 %도 같은
       방향이어야 한다. 이 단언이 그 자리를 집는다. */
    const v = pctOfBp(-5.9, 3.9) as number
    expect(v).toBeGreaterThan(0)
    expect(v).toBeCloseTo(39.8, 1)
  })

  it('전일이 정확히 0 이면 `-` 다 — 0 으로 나누지 않는다', () => {
    expect(pctOfBp(4, 4)).toBeNull()
  })

  it('못 잰 것은 못 잰 것이다', () => {
    expect(pctOfBp(null, 4)).toBeNull()
    expect(pctOfBp(4, null)).toBeNull()
  })

  it('분모가 5bp 밑이면 `-` 다 — 감사 2026-11-12 의 `750.00%`', () => {
    expect(pctOfBp(1.7, 1.5)).toBeNull() // prev 0.2bp
    expect(pctOfBp(-2.3, -0.1)).toBeNull() // |prev| 2.2
    expect(pctOfBp(-18.8, 0.0)).not.toBeNull() // |prev| 18.8
  })
})
