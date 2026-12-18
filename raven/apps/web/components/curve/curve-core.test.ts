import { describe, expect, it } from 'vitest'
import {
  cvBp,
  cvChg,
  cvCheap,
  cvManwon,
  cvPct,
  cvPrice,
  cvRate,
  cvSigma,
  cvSigmaChg,
  cvTail,
  cvWiden,
  MISSING,
} from '@/lib/format'
import { spreadLabels } from '../charts/stretch'
import { curveDelta } from './delta'
import { ALPHA_MAX, ALPHA_MIN, heatAlpha, panelMax, signedHeat, unsignedHeat } from './heat'
import { MAX_CHECKED } from './DenseList'
import { sortTiles } from './RankingTiles'

/* 커브 섹션의 **셈하는 자리** 일곱 — 명세 Verify 중 수로 잴 수 있는 것.
 *
 * ★★★ **화면을 안 띄우고 잰다.** 같은 것을 Playwright 로 재면 느리고, 느린 검사는
 *   다음 사람이 안 돌린다. 수를 내는 함수를 밖으로 빼 놓았으므로 여기서 직접 센다.
 * ★★ **심은 결함에 빨개지는 것을 먼저 봤다**(세션 기록 `CURVE_SECTION_DIAG.md` §6.7).
 *   초록은 아무것도 증명하지 않는다.
 */

describe('① 서식기 — 음수는 빼기표, 변화는 늘 부호, 날 소수 금지', () => {
  it('음수에 괄호를 안 쓴다 — 커브 섹션은 빼기표다', () => {
    for (const f of [cvBp, cvRate, cvChg, cvSigma, cvPct, cvWiden, cvCheap]) {
      const s = f(-12.345)
      expect(s.startsWith('-'), `${f.name}: ${s}`).toBe(true)
      expect(s.includes('('), `${f.name}: ${s}`).toBe(false)
    }
  })

  it('변화분은 **늘** 부호를 단다 — 0 도 `+0.0`', () => {
    expect(cvChg(3)).toBe('+3.0')
    expect(cvChg(-3)).toBe('-3.0')
    expect(cvChg(0)).toBe('+0.0')
    expect(cvSigmaChg(0)).toBe('+0.00')
    expect(cvWiden(0)).toBe('+0.000')
    expect(cvCheap(0)).toBe('+0.000')
  })

  it('수준은 **부호를 안 단다** — 양수에 `+` 를 붙이지 않는다', () => {
    expect(cvRate(3.74)).toBe('3.740')
    expect(cvBp(36)).toBe('36.0')
    expect(cvSigma(27)).toBe('27.0')
  })

  it('단위마다 자리가 **고정**이다 — 호출부가 못 고른다', () => {
    expect(cvRate(4)).toBe('4.000') //  금리 3
    expect(cvBp(4)).toBe('4.0') //  bp 1
    expect(cvPrice(103.456)).toBe('103.46') //  선물가 2
    expect(cvCheap(0.0484)).toBe('+0.048') //  저평가 3
    expect(cvSigma(27.04)).toBe('27.0') //  σ 1
    expect(cvSigmaChg(-2.497)).toBe('-2.50') //  σ 변화 2
    expect(cvPct(65.24)).toBe('65.2') //  백분위 1
    expect(cvTail(2.0612)).toBe('2.06x') //  꼬리 2 + x
  })

  it('못 잰 수는 `MISSING` 이고 **0 이 아니다**', () => {
    for (const f of [cvBp, cvRate, cvChg, cvSigma, cvPct, cvManwon, cvTail]) {
      expect(f(null), f.name).toBe(MISSING)
      expect(f(undefined), f.name).toBe(MISSING)
      expect(f(Number.NaN), f.name).toBe(MISSING)
      expect(f(Number.POSITIVE_INFINITY), f.name).toBe(MISSING)
    }
  })

  it('날 소수를 안 낸다 — 모든 결과가 **고정 자리**다', () => {
    //   `toString()` 이 새어 나오면 `3.7399999999` 같은 글자가 화면에 선다.
    for (const v of [3.7399999999, -0.1 + -0.2, 1 / 3]) {
      expect(cvRate(v)).toMatch(/^-?\d+\.\d{3}$/)
      expect(cvBp(v)).toMatch(/^-?\d+\.\d$/)
    }
  })
})

describe('② 부호 농도 — 좋/나쁨 축을 따른다', () => {
  it('금리·스프레드(`down`)는 **음수가 초록**이다', () => {
    expect(signedHeat(-5, 10, 'down')).toContain('--sr-good')
    expect(signedHeat(5, 10, 'down')).toContain('--sr-bad')
  })

  it('캐리·PnL(`up`)은 **양수가 초록**이다 — 같은 수가 반대로 칠해진다', () => {
    expect(signedHeat(5, 10, 'up')).toContain('--sr-good')
    expect(signedHeat(-5, 10, 'up')).toContain('--sr-bad')
  })

  it('좋/나쁨이 없는 양(`none`)은 **바탕이 없다** — 없는 판단을 농도로 지어내지 않는다', () => {
    expect(signedHeat(99, 100, 'none')).toBeUndefined()
  })

  it('0 과 못 잰 칸은 **바탕이 없다**', () => {
    expect(signedHeat(0, 10, 'down')).toBeUndefined()
    expect(signedHeat(null, 10, 'down')).toBeUndefined()
  })

  it('농도는 `|값| / 패널 최대` 로 0.12~0.45 사이다 (명세)', () => {
    expect(heatAlpha(10, 10)).toBeCloseTo(ALPHA_MAX, 10)
    expect(heatAlpha(0, 10)).toBe(0)
    const mid = heatAlpha(5, 10)
    expect(mid).toBeGreaterThan(ALPHA_MIN)
    expect(mid).toBeLessThan(ALPHA_MAX)
    //   최대를 넘는 값도 0.45 를 안 넘는다 — 넘으면 그 칸만 검어진다.
    expect(heatAlpha(100, 10)).toBeCloseTo(ALPHA_MAX, 10)
  })

  it('패널 최대는 **그 패널 안에서** 센다 — 못 잰 칸을 0 으로 세지 않는다', () => {
    expect(panelMax([3, -7, null, undefined, Number.NaN])).toBe(7)
    expect(panelMax([null, null])).toBe(0)
  })
})

describe('③ 부호 없는 농도 — 빨강·초록을 **안 쓴다**', () => {
  it('중립색 하나의 농도만 낸다', () => {
    const bg = unsignedHeat(5, 0, 10)
    expect(bg).toBeDefined()
    expect(bg).not.toContain('--sr-good')
    expect(bg).not.toContain('--sr-bad')
    expect(bg).toContain('--color-fg')
  })

  it('범위가 0 이거나 못 잰 값이면 바탕이 없다', () => {
    expect(unsignedHeat(5, 5, 5)).toBeUndefined()
    expect(unsignedHeat(null, 0, 10)).toBeUndefined()
  })
})

describe('④ 순위 정렬 — 좁혀진 것이 위, 못 잰 것은 **아래**', () => {
  const t = (id: string, value: number | null) => ({ id, label: id, value, text: '' })

  it('변화 오름차순이다', () => {
    const out = sortTiles([t('a', 5), t('b', -3), t('c', 0)]).map((x) => x.id)
    expect(out).toEqual(['b', 'c', 'a'])
  })

  it('못 잰 칸이 **맨 위에 서지 않는다** — 「가장 많이 좁혀졌다」 자리에 빈 칸을 두지 않는다', () => {
    const out = sortTiles([t('a', null), t('b', -3), t('c', 2)]).map((x) => x.id)
    expect(out).toEqual(['b', 'c', 'a'])
  })
})

describe('⑤ Δ 행 = 오늘 − 비교 커브', () => {
  const T = ['1Y', '2Y', '3Y']

  it('bp 로 빼고 **음수가 초록**이다', () => {
    const out = curveDelta(T, [3.554, 3.695, 3.737], [3.563, 3.718, 3.737])
    expect(out.map((d) => d.value)).toEqual([
      expect.closeTo(-0.9, 6),
      expect.closeTo(-2.3, 6),
      0,
    ])
    expect(out.map((d) => d.good)).toEqual(['up', 'up', 'none'])
  })

  it('한쪽이 없으면 **없다** — 0 이 아니다', () => {
    const out = curveDelta(T, [3.5, null, 3.7], [3.4, 3.6, null])
    expect(out.map((d) => d.value)).toEqual([expect.closeTo(10, 6), null, null])
    expect(out.map((d) => d.good)).toEqual(['down', 'none', 'none'])
  })
})

describe('⑥ 끝 배지는 겹치지 않는다', () => {
  it('붙어 있는 배지를 **최소 틈만큼** 벌린다', () => {
    const out = spreadLabels([50, 51, 52], 8)
    for (let i = 1; i < out.length; i++) {
      expect((out[i] as number) - (out[i - 1] as number)).toBeGreaterThanOrEqual(8 - 1e-9)
    }
  })

  it('**순서를 안 바꾼다** — 뒤집히면 배지와 선이 엇갈린다', () => {
    const out = spreadLabels([10, 11, 12, 13, 90], 8)
    for (let i = 1; i < out.length; i++) {
      expect(out[i] as number).toBeGreaterThan(out[i - 1] as number)
    }
  })

  it('바닥을 넘으면 **위로 되민다** — 상자 밖으로 안 나간다', () => {
    const out = spreadLabels([80, 81, 82, 83, 84], 8)
    expect(Math.max(...out)).toBeLessThanOrEqual(100)
    for (let i = 1; i < out.length; i++) {
      expect((out[i] as number) - (out[i - 1] as number)).toBeGreaterThanOrEqual(8 - 1e-9)
    }
  })

  it('여유가 있으면 **안 민다** — 멀쩡한 배지를 제자리에서 떼지 않는다', () => {
    expect(spreadLabels([10, 50, 90], 8)).toEqual([10, 50, 90])
  })
})

describe('⑦ 한 번에 여덟까지', () => {
  it('상한이 **여덟**이다 — 색이 열한 칸이고 그 위로는 선이 구별 안 된다', () => {
    expect(MAX_CHECKED).toBe(8)
  })
})
