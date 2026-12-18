import { describe, expect, it } from 'vitest'
import {
  QUARTER_DAYS,
  WIN_1Y,
  WIN_3Y,
  absScale,
  cumulative,
  gap,
  meanSd,
  observed,
  pctChange,
  pctChangeOfRate,
  pctFloorFromPosition,
  percentileOf,
  positionFrom,
  rank1d,
  rollFlags,
  sigma3M,
  sigmaBand,
  streak,
  tail,
  tintStep,
  windowPercentile,
  rollingBand,
  changeOver,
  diffs,
} from './stats'

/* 공유 셈 — **Flow 와 커브가 같이 쓴다.** 여기가 틀리면 화면 일곱이 같이 틀린다.
 * 단언마다 「무엇이 틀리면 이게 빨개지나」를 적는다 — 그게 이 시험의 값이다. */

/** `n` 개짜리 계열을 만든다. 날짜축도 같은 자로 만든다(`T` 로 열어 둔다). */
const seq = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))

describe('바닥 — 못 잰 값', () => {
  it('`null`·NaN·Infinity 를 걷어낸다', () => {
    expect(observed([1, null, 2, Number.NaN, 3, Number.POSITIVE_INFINITY])).toEqual([1, 2, 3])
  })

  it('★ 창은 **걷어낸 뒤** 센다 — 결측이 섞여도 관측 N 개를 채운다', () => {
    /* 「최근 5칸」이면 [null,null,3,4,5] 라 관측이 셋뿐이다. 우리는 「최근 관측 5개」다. */
    const xs = [1, null, 2, null, 3, null, 4, null, 5]
    expect(tail(xs, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('관측이 모자라면 `null` — 반쯤 찬 창으로 재지 않는다', () => {
    expect(tail([1, 2, 3], 4)).toBeNull()
  })
})

describe('백분위', () => {
  it('이하인 관측의 비율 — 최솟값은 양수, 최댓값은 100', () => {
    const s = [1, 2, 3, 4]
    expect(percentileOf(s, 1)).toBe(25)
    expect(percentileOf(s, 4)).toBe(100)
  })

  it('창이 안 차면 `-` 다 (3년 750일)', () => {
    const short = seq(400, (i) => i)
    expect(windowPercentile(short, WIN_1Y)).not.toBeNull()
    expect(windowPercentile(short, WIN_3Y), '400일로 3년 백분위를 냈다').toBeNull()
  })

  it('★ 창에 **오늘을 포함**한다 — 아니면 100% 가 영영 안 나온다', () => {
    const rising = seq(WIN_1Y, (i) => i)
    expect(windowPercentile(rising, WIN_1Y)).toBe(100)
  })

  it('계열이 길어도 **트레일링 창만** 본다', () => {
    /* 앞쪽에 거대한 값이 있어도 최근 250일 안에서만 잰다. */
    const xs = [...seq(100, () => 10_000), ...seq(WIN_1Y, (i) => i)]
    expect(windowPercentile(xs, WIN_1Y)).toBe(100)
  })
})

describe('연속 — 0 이 끊는다', () => {
  it('부호를 달고 돌려준다', () => {
    expect(streak([1, 1, 1, 1, 1])).toBe(5)
    expect(streak([-1, -2, -3])).toBe(-3)
  })

  it('★ **0 인 날이 흐름을 끊는다** — 건너뛰면 「닷새 연속」이 거짓이 된다', () => {
    expect(streak([1, 1, 0, 1, 1])).toBe(2)
  })

  it('부호가 바뀌면 거기서 끊는다', () => {
    expect(streak([5, 5, 5, -1])).toBe(-1)
  })

  it('못 잰 날도 끊는다 — 모르는 날을 「이어졌다」로 셀 수 없다', () => {
    expect(streak([1, 1, null, 1, 1])).toBe(2)
  })

  it('빈 계열·0 으로 끝나면 0', () => {
    expect(streak([])).toBe(0)
    expect(streak([1, 1, 0])).toBe(0)
  })
})

describe('하루 순위 — 크기만 본다', () => {
  it('큰 매도도 큰 매수와 **같은 순위**를 받는다', () => {
    const up = [...seq(WIN_1Y - 1, () => 1), 100]
    const down = [...seq(WIN_1Y - 1, () => 1), -100]
    expect(rank1d(up)).toBe(100)
    expect(rank1d(down), '부호가 순위를 바꿨다 — 순위는 크기의 것이다').toBe(100)
  })

  it('창이 안 차면 `null`', () => {
    expect(rank1d([1, 2, 3])).toBeNull()
  })
})

describe('분포', () => {
  it('표본표준편차는 n−1 로 나눈다', () => {
    const m = meanSd([2, 4, 4, 4, 5, 5, 7, 9])
    expect(m?.mean).toBe(5)
    expect(m?.sd as number).toBeCloseTo(2.138, 3)
  })

  it('±1σ 밴드가 평균 둘레로 대칭이다', () => {
    const b = sigmaBand(seq(WIN_1Y, (i) => i))
    expect(b).not.toBeNull()
    expect((b as { hi: number }).hi - (b as { mean: number }).mean).toBeCloseTo(
      (b as { mean: number }).mean - (b as { lo: number }).lo,
      10,
    )
  })

  it('★ σ₃ᴍ 는 **수준이 아니라 변화**의 표준편차다', () => {
    /* 하루 1씩 **일정하게** 오르는 계열: 변화가 전부 1 이라 sd(변화)=0 이다.
       수준으로 재면 큰 수가 나온다 — 추세가 분산으로 둔갑하는 그 자리. */
    const drift = seq(WIN_1Y + 1, (i) => i)
    expect(sigma3M(drift), '수준의 표준편차를 쟀다').toBeCloseTo(0, 10)
  })

  it('★ σ₃ᴍ 는 **√63 로 늘린다** — 안 늘리면 1/8 로 작아진다', () => {
    /* 0,1,0,1… 이면 일간 변화가 +1/−1 을 번갈아 돈다 ⇒ sd(변화) ≈ 1.
       그래서 답이 **√63 ≈ 7.94** 근처여야 한다.
       ⚠ 앞 판의 이 시험은 `s / (s/√63)` 를 단언해서 **무엇을 넣어도 통과**했다 —
         자기 자신으로 나눈 수를 자기 자신과 비교하는 꼴이었다. 공짜 초록이다. */
    const alt = seq(WIN_1Y + 1, (i) => (i % 2 === 0 ? 0 : 1))
    const s = sigma3M(alt) as number
    expect(s).toBeCloseTo(Math.sqrt(QUARTER_DAYS), 1)
    expect(s, '√63 를 안 곱했다').toBeGreaterThan(5)
  })

  it('변화를 win 개 모으려면 수준이 win+1 개 필요하다', () => {
    expect(sigma3M(seq(WIN_1Y, (i) => i))).toBeNull()
    expect(sigma3M(seq(WIN_1Y + 1, (i) => i))).not.toBeNull()
  })
})

describe('포지션', () => {
  it('누적은 못 잰 날을 0 으로 더해 **선이 안 끊긴다**', () => {
    expect(cumulative([1, null, 2])).toEqual([1, 1, 3])
  })

  it('격차는 한쪽이 없으면 `null` — 0 과 다르다', () => {
    expect(gap([10, 20, null], [1, null, 3])).toEqual([9, null, null])
  })
})

describe('변화율', () => {
  it('`변화 ÷ |전일| × 100`', () => {
    expect(pctChange(11, 4) as number).toBeCloseTo(57.14, 2)
  })

  it('★ 음수 줄에서 **부호가 안 뒤집힌다**', () => {
    /* BSS 1Y `−9.8 → −5.9` = +3.9bp **올랐다**. 분모를 부호째 쓰면 −39.8% 가 나와
       화살표(↗)와 % 가 서로 다른 말을 한다. */
    expect(pctChange(-5.9, 3.9) as number).toBeGreaterThan(0)
  })

  it('가드는 **부르는 쪽이** 준다 — 커브는 5bp', () => {
    expect(pctChange(4, 1, 5), '|전일| 3bp 인데 % 가 나왔다').toBeNull()
    expect(pctChange(40, 1, 5)).not.toBeNull()
  })

  it('Flow 가드 = 1년 `|포지션|` 최댓값의 5%', () => {
    const pos = [...seq(WIN_1Y - 1, () => 10), 1000]
    expect(pctFloorFromPosition(pos)).toBeCloseTo(50, 10)
  })

  it('전일이 0 이면 `null` — 0 으로 나누지 않는다', () => {
    expect(pctChange(4, 4)).toBeNull()
  })

  it('★ 금리 줄은 단위를 맞춘다 — 섞으면 **100배** 틀린다', () => {
    /* 국고 3Y 3.627% 가 +2.0bp ⇒ 전일 3.607%, 0.02/3.607 = 0.55%. */
    expect(pctChangeOfRate(3.627, 2.0) as number).toBeCloseTo(0.5545, 3)
    expect(pctChangeOfRate(3.627, 2.0) as number).toBeLessThan(5)
  })
})

describe('틴트 계단', () => {
  it('0 ‥ steps−1 을 돌려준다', () => {
    expect(tintStep(100, 100, 4)).toBe(3)
    expect(tintStep(1, 100, 4)).toBe(0)
  })

  it('★ 0 과 못 잰 값은 **안 칠한다** — 가장 옅은 칸과 안 섞는다', () => {
    expect(tintStep(0, 100)).toBeNull()
    expect(tintStep(null, 100)).toBeNull()
  })

  it('자가 0 이면 아무도 안 칠해진다', () => {
    expect(tintStep(5, 0)).toBeNull()
  })

  it('부호는 계단을 안 바꾼다 — 색이 부호를 든다', () => {
    expect(tintStep(-80, 100, 4)).toBe(tintStep(80, 100, 4))
  })

  it('자 밖으로 나가도 꼭대기 칸에서 멈춘다', () => {
    expect(tintStep(500, 100, 4)).toBe(3)
  })

  it('absScale 은 묶음의 최대 |값|', () => {
    expect(absScale([1, -9, 3, null])).toBe(9)
    expect(absScale([null, null])).toBe(0)
  })
})

describe('롤 구간 — 표시만 한다', () => {
  const dates = seq(12, (i) => `2026-11-${String(i + 1).padStart(2, '0')}`)

  it('만기 직전 5영업일(만기 포함)을 집는다', () => {
    const f = rollFlags(dates, ['2026-11-10'])
    expect(f.filter(Boolean)).toHaveLength(5)
    expect(f[5], '11-06 이 롤이 아니다').toBe(true)
    expect(f[9], '만기일 자신이 빠졌다').toBe(true)
    expect(f[10]).toBe(false)
  })

  it('★ 만기가 거래일에 없으면 **그 앞 가장 가까운 거래일**을 만기 자리로 본다', () => {
    /* 만기일에 장이 안 섰을 수 있다. 못 찾았다고 롤을 통째로 빠뜨리면 그 달만 표시가 없다. */
    const f = rollFlags(dates, ['2026-11-10T00:00'])
    expect(f.some(Boolean), '만기를 못 찾아 롤이 하나도 안 섰다').toBe(true)
  })

  it('계열 앞쪽에 걸쳐도 안 넘친다', () => {
    const f = rollFlags(dates, ['2026-11-02'])
    expect(f).toHaveLength(dates.length)
    expect(f[0]).toBe(true)
  })
})

describe('positionFrom — 기준점부터의 누적 (Flow 명세)', () => {
  const d = ['2022-12-30', '2023-01-02', '2023-01-03', '2023-01-04']

  it('기준점 앞은 `null` 이다 — 0 이 아니다', () => {
    expect(positionFrom(d, [5, 1, 2, 3])).toEqual([null, 1, 3, 6])
  })

  it('기준점이 자료보다 이르면 **첫날부터** 센다', () => {
    expect(positionFrom(d, [5, 1, 2, 3], '2000-01-01')).toEqual([5, 6, 8, 11])
  })

  it('기준점이 자료보다 늦으면 전부 `null` 이다 — 지어내지 않는다', () => {
    expect(positionFrom(d, [5, 1, 2, 3], '2099-01-01')).toEqual([null, null, null, null])
  })

  it('못 잰 날은 **포지션이 안 변한다** — 선이 끊기지 않는다', () => {
    expect(positionFrom(d, [1, 1, null, 3])).toEqual([null, 1, 1, 4])
  })

  it('기준점이 **고정**이라 하루 지나도 과거 수준이 안 변한다', () => {
    const a = positionFrom(d.slice(0, 3), [5, 1, 2])
    const b = positionFrom(d, [5, 1, 2, 3])
    expect(b.slice(0, 3)).toEqual(a)
  })
})

describe('롤링 띠 · 창 변화 · 하루 변화 (2026-11-13)', () => {
  it('rollingBand — 창이 차기 전은 null, 찬 뒤는 그날 값 ± 표본 σ', () => {
    const b = rollingBand([1, 2, 3, 4], 3)
    expect(b[0]).toBeNull()
    expect(b[1]).toBeNull()
    /* [1,2,3] 의 표본 σ = 1 ⇒ 3 ± 1 */
    expect(b[2]).toEqual({ lo: 2, hi: 4 })
    expect(b[3]).toEqual({ lo: 3, hi: 5 })
  })
  it('rollingBand — 못 잰 날은 null 이고 창을 **건너뛴다**(0 으로 메우지 않는다)', () => {
    const b = rollingBand([1, null, 2, 3], 3)
    expect(b[1]).toBeNull()
    expect(b[3]).toEqual({ lo: 2, hi: 4 })
  })
  it('changeOver — 끝에서 k 칸 전과의 차, 모자라면 null', () => {
    expect(changeOver([10, 12, 15], 1)).toBe(3)
    expect(changeOver([10, 12, 15], 2)).toBe(5)
    expect(changeOver([10, 12, 15], 3)).toBeNull()
    expect(changeOver([10, null, 15], 2)).toBe(5)
    expect(changeOver([null, 12, 15], 2)).toBeNull()
  })
  it('diffs — 첫 칸 null, 구멍은 양옆 둘 다 null', () => {
    expect(diffs([1, 3, null, 6])).toEqual([null, 2, null, null])
  })
})
