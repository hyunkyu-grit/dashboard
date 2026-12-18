import { describe, expect, it } from 'vitest'

import fixture from '@/lib/__fixtures__/flow-monitor-2026-11-20.json'
import {
  BAR_SIGMA,
  FUT_INVESTORS,
  LEND_RULER_MAX,
  MATURITY_BUCKETS,
  MON_WINDOWS,
  NA,
  RANGE_MIN_OBS,
  SIGMA_MIN_OBS,
  applySigmaFloor,
  barFill,
  changeZ,
  coverageNote,
  intensity,
  intensityText,
  lendMonitorRows,
  maturityBucket,
  mixOf,
  monScores,
  monitorRows,
  positionRuler,
  rangeBand,
  rulerFill,
  scoreText,
  shareRows,
  shortIssue,
  sigmaFloor,
  tenEqvSeries,
  topBottom,
  verdictOf,
  verdictOfChange,
  windowsThatFit,
  yearsBetween,
} from '@/lib/flowmonitor'
import { windowZ } from '@/lib/stats'

/* FLOW 모니터의 셈 — **심은 결함에 빨개지는지** 먼저 본다(`CLAUDE.md`).
 *
 * 고정물은 `__fixtures__/flow-monitor-2026-11-20.json` 이다 — 2026-11-20 로 끝나는 320거래일을
 * 덤프에서 잘라 **얼렸다.** 덤프를 읽으면 시험이 날마다 빨개진다.
 * 기대값도 그 파일이 들고 있다(뜰 때 같이 셈했다) — 시험이 제 기대값을 다시 셈하면
 * 아무것도 안 지킨다.
 */

type Fix = {
  ratio: number
  groups: string[]
  series: Record<string, Record<string, (number | null)[]>>
  expect: Record<
    string,
    {
      sd: number
      z: { w1: number; m1: number; m3: number }
      pos: { now: number; prev: number; raw: number; scale: number }
      intensity: number
      mix: { near: number; far: number }
      day3: number | null
      c20_3: number
      c60_3: number
    }
  >
}
const fx = fixture as unknown as Fix

const comb = (g: string) =>
  tenEqvSeries(fx.series['3선']?.[g] ?? [], fx.series['10선']?.[g] ?? [], fx.ratio)

/** 소수점 여섯 자리까지 같다 — 식이 바뀌면 바로 빨개진다. */
const near = (a: number | null, b: number) => expect(a).toBeCloseTo(b, 6)

describe('C 기준선 — 2026-11-20 의 수가 고정물에서 그대로 나온다', () => {
  it('외국인 3선 당일 +12,541 · 20일 +90,719 · 60일 +113,246', () => {
    const e = fx.expect['외국인']
    expect(e?.day3).toBe(12541)
    expect(e?.c20_3).toBe(90719)
    expect(e?.c60_3).toBe(113246)
  })

  it('금융투자 3선 당일 -6,629', () => {
    expect(fx.expect['금융투자']?.day3).toBe(-6629)
  })
})

describe('windowZ — 창 «합» 의 z', () => {
  it('손으로 센 값과 같다 — σ=2, 합=10, n=25 ⇒ z = 10/(2·5) = 1', () => {
    //   평균 0 · 표본표준편차 2 가 되게 짠 계열 뒤에 합 10 짜리 창을 붙인다.
    const base: number[] = []
    for (let i = 0; i < 200; i++) base.push(i % 2 === 0 ? 2 : -2)
    //   표본표준편차(n−1)는 2 에서 아주 조금 어긋나므로 식으로 되짚는다.
    const r = windowZ([...base], 5)
    const sum = base.slice(-5).reduce((a, b) => a + b, 0)
    near(r.sum, sum)
    near(r.z, sum / ((r.sd as number) * Math.sqrt(5)))
  })

  it('관측이 minObs 보다 적으면 z 가 null — 합은 그대로 준다', () => {
    const xs = Array.from({ length: 30 }, (_, i) => i)
    const r = windowZ(xs, 5, 250, SIGMA_MIN_OBS)
    expect(r.z).toBeNull()
    expect(r.sum).toBe(25 + 26 + 27 + 28 + 29)
    expect(r.obs).toBe(30)
  })

  it('σ 가 0 이면 null — 나누면 무한이다', () => {
    const xs = Array.from({ length: 300 }, () => 7)
    expect(windowZ(xs, 5).z).toBeNull()
  })

  it('창이 자료보다 길면 null', () => {
    expect(windowZ([1, 2, 3], 5).z).toBeNull()
    expect(windowZ([1, 2, 3], 5).sum).toBeNull()
  })

  it('★ 창 «평균 ÷ 일별 σ» 가 아니다 — 두 식이 √n 만큼 다르다', () => {
    const c = comb('외국인')
    const r = windowZ(c, 20)
    const mean = (r.sum as number) / 20
    const wrong = mean / (r.sd as number)
    near(r.z, wrong * Math.sqrt(20))
    //   그 틀린 식이면 1개월 점수가 0.7 을 못 넘어 판정이 영영 「약한」이다
    expect(Math.abs(wrong)).toBeLessThan(0.7)
    expect(Math.abs(r.z as number)).toBeGreaterThan(1.5)
  })
})

describe('monScores — 고정물의 여섯 주체', () => {
  it('창 셋의 z 가 고정물의 기대값과 같다', () => {
    for (const g of fx.groups) {
      const s = monScores(comb(g))
      const e = fx.expect[g]
      near(s.sd, e?.sd as number)
      for (const w of MON_WINDOWS) near(s.z[w.id], (e?.z as Record<string, number>)[w.id] as number)
    }
  })
})

describe('투자자 여섯 — 결정 ①', () => {
  it('목록이 여섯이고 고정물의 원천 이름과 글자까지 같다', () => {
    expect(FUT_INVESTORS).toHaveLength(6)
    expect([...FUT_INVESTORS]).toEqual(fx.groups)
  })

  it('보험과 연금이 **한 줄**이고 개인 줄이 없다 — 원천이 안 가른다', () => {
    expect(FUT_INVESTORS).toContain('보험+연금')
    expect(FUT_INVESTORS).not.toContain('보험')
    expect(FUT_INVESTORS).not.toContain('연기금')
    expect(FUT_INVESTORS).not.toContain('개인')
  })
})

describe('판정어 — 1.5 / 0.7 / 0.2', () => {
  it('문턱에서 갈린다(경계는 «이상»이 센 쪽)', () => {
    expect(verdictOf(1.5)).toBe('강한매수')
    expect(verdictOf(1.4999)).toBe('보통매수')
    expect(verdictOf(0.7)).toBe('보통매수')
    expect(verdictOf(0.6999)).toBe('약한매수')
    expect(verdictOf(0.2)).toBe('약한매수')
    expect(verdictOf(0.1999)).toBe('중립')
    expect(verdictOf(-0.1999)).toBe('중립')
    expect(verdictOf(-0.2)).toBe('약한매도')
    expect(verdictOf(-1.5)).toBe('강한매도')
  })

  it('못 재면 n/a — 0 이 아니다', () => {
    expect(verdictOf(null)).toBe(NA)
    expect(verdictOf(Number.NaN)).toBe(NA)
    expect(verdictOf(0)).toBe('중립')
  })

  it('대차·보유는 증가/감소를 쓴다', () => {
    expect(verdictOfChange(2)).toBe('강한증가')
    expect(verdictOfChange(-0.8)).toBe('보통감소')
    expect(verdictOfChange(null)).toBe(NA)
  })

  it('고정물에서 어휘가 실제로 갈린다 — 한 낱말로 뭉치지 않는다', () => {
    const got = new Set(fx.groups.map((g) => verdictOf(monScores(comb(g)).z.w1)))
    expect(got.size).toBeGreaterThan(1)
  })
})

describe('σ 바닥 — 판 중앙값의 5%', () => {
  it('중앙값(짝수 개면 가운데 둘의 평균)의 5% 다', () => {
    expect(sigmaFloor([10, 20, 30, 40])).toBeCloseTo(25 * 0.05, 9)
    expect(sigmaFloor([10, 20, 30])).toBeCloseTo(20 * 0.05, 9)
  })

  it('null·0 은 중앙값 계산에서 빠진다', () => {
    expect(sigmaFloor([null, 0, 10, 30])).toBeCloseTo(20 * 0.05, 9)
    expect(sigmaFloor([null, null])).toBeNull()
  })

  it('바닥에 걸린 줄은 z 가 전부 null — 합은 남는다', () => {
    const s = monScores(comb('기타'))
    const cut = applySigmaFloor(s, (s.sd as number) * 2)
    for (const w of MON_WINDOWS) expect(cut.z[w.id]).toBeNull()
    expect(cut.sum.w1).toBe(s.sum.w1)
  })

  it('★ 실제 판에서는 아무도 안 걸린다 — 바닥이 과하지 않다는 증거', () => {
    const rows = monitorRows(
      fx.groups.map((g) => ({ id: g, label: g, unit: '계약', flows: comb(g) })),
    )
    for (const r of rows) expect(r.scores.z.w1).not.toBeNull()
  })

  it('심은 결함 — σ 가 1/100 인 줄을 섞으면 그 줄만 n/a 가 된다', () => {
    const tiny = comb('기타').map((v) => (v == null ? null : v / 100))
    const rows = monitorRows([
      ...fx.groups.map((g) => ({ id: g, label: g, unit: '계약', flows: comb(g) })),
      { id: 'tiny', label: '아주 작은 줄', unit: '계약', flows: tiny },
    ])
    expect(rows.find((r) => r.id === 'tiny')?.scores.z.w1).toBeNull()
    expect(rows.find((r) => r.id === '외국인')?.scores.z.w1).not.toBeNull()
  })
})

describe('포지션 자 · 강도 · 칸 비율', () => {
  it('자 위의 두 점이 고정물과 같다', () => {
    for (const g of fx.groups) {
      const r = positionRuler(comb(g))
      const e = fx.expect[g]?.pos
      near(r.now, e?.now as number)
      near(r.prev, e?.prev as number)
      near(r.raw, e?.raw as number)
      near(r.scale, e?.scale as number)
    }
  })

  it('자는 -10 … +10 을 안 넘는다', () => {
    for (const g of fx.groups) {
      const r = positionRuler(comb(g))
      expect(Math.abs(r.now as number)).toBeLessThanOrEqual(10)
    }
  })

  it('당일 강도와 3년:10년 구성비가 고정물과 같다', () => {
    for (const g of fx.groups) {
      near(intensity(comb(g)), fx.expect[g]?.intensity as number)
      const a20 = (fx.series['3선']?.[g] ?? []).slice(-20).reduce<number>((s, v) => s + (v ?? 0), 0)
      const b20 =
        (fx.series['10선']?.[g] ?? []).slice(-20).reduce<number>((s, v) => s + (v ?? 0), 0) * fx.ratio
      expect(mixOf(a20, b20)).toEqual(fx.expect[g]?.mix)
    }
  })

  it('강도 글자는 부호로 매수·매도를 가른다', () => {
    expect(intensityText(96, 1200)).toBe('매수 상위 4%')
    expect(intensityText(96, -1200)).toBe('매도 상위 4%')
    expect(intensityText(null, 1)).toBe(NA)
  })

  it('구성비는 둘 다 0 이면 null — 0:0 을 그리지 않는다', () => {
    expect(mixOf(0, 0)).toBeNull()
    expect(mixOf(null, null)).toBeNull()
  })
})

describe('막대·자 채움', () => {
  it('3σ 에서 끝까지 차고 그 밖은 잘리지 않고 끝에 붙는다', () => {
    expect(barFill(BAR_SIGMA)).toBe(1)
    expect(barFill(-BAR_SIGMA)).toBe(-1)
    expect(barFill(6)).toBe(1)
    expect(barFill(1.5)).toBeCloseTo(0.5, 9)
    expect(barFill(null)).toBeNull()
  })

  it('대차 자는 0-50% 다 — 실측 최대 46.8% 가 들어간다', () => {
    expect(LEND_RULER_MAX).toBe(50)
    expect(rulerFill(46.8)).toBeCloseTo(0.936, 6)
    expect(rulerFill(25)).toBeCloseTo(0.5, 9)
    expect(rulerFill(60)).toBe(1)
    expect(rulerFill(null)).toBeNull()
  })

  it('점수 글자는 부호 + 소수 한 자리', () => {
    expect(scoreText(1.234)).toBe('+1.2')
    expect(scoreText(-1.25)).toBe('-1.3')
    expect(scoreText(-0.04)).toBe('+0.0')
    expect(scoreText(null)).toBe(NA)
    //   ★ |z| ≥ 10 은 **정수**다 — 네 자리는 92px 점수 칸에서 접힌다(실측 `개인` +11.9).
    expect(scoreText(11.9)).toBe('+12')
    expect(scoreText(-10.04)).toBe('-10')
    expect(scoreText(9.94)).toBe('+9.9')
  })
})

describe('창별 «변화» 의 z — 수준 계열', () => {
  it('흐름의 z 와 다른 식이다 — d 의 제 분포에서 잰다', () => {
    const lv = Array.from({ length: 300 }, (_, i) => Math.sin(i / 7) * 3 + 10)
    const r = changeZ(lv, 5)
    const d: number[] = []
    for (let i = 5; i < lv.length; i++) d.push((lv[i] as number) - (lv[i - 5] as number))
    near(r.chg, d[d.length - 1] as number)
    expect(r.z).not.toBeNull()
  })

  it('관측 부족·무변화는 null', () => {
    expect(changeZ(Array.from({ length: 50 }, (_, i) => i), 5).z).toBeNull()
    expect(changeZ(Array.from({ length: 300 }, (_, i) => i), 5).z).toBeNull()
  })
})

describe('1년 범위 띠 — 창이 다 차야 선다', () => {
  it(`관측 ${RANGE_MIN_OBS} 미만이면 전부 null`, () => {
    expect(rangeBand(Array.from({ length: RANGE_MIN_OBS - 1 }, (_, i) => i))).toBeNull()
  })

  it('다 차면 최저·최고와 자리를 준다', () => {
    const b = rangeBand(Array.from({ length: 300 }, (_, i) => i))
    expect(b?.lo).toBe(50)
    expect(b?.hi).toBe(299)
    expect(b?.pct).toBe(100)
  })
})

describe('상위·하위 5 — 원천을 섞지 않는다 (결정 ③)', () => {
  const ktb = [
    { source: '국고통안_주체별순매수', investor: '보험+기금', bucket: '10Y 초과', value: 30611 },
    { source: '국고통안_주체별순매수', investor: '은행', bucket: '통안', value: 25600 },
    { source: '국고통안_주체별순매수', investor: '외국인', bucket: '10Y 초과', value: -9878 },
  ]
  const credit = [
    { source: 'bis_otc_investor_daily', investor: '운용(공모)', bucket: '은행채', value: 176782 },
    { source: 'bis_otc_investor_daily', investor: '운용(공모)', bucket: '국채', value: -20604 },
  ]

  it('한 원천이면 위·아래를 갈라 준다', () => {
    const r = topBottom(ktb, 2)
    expect(r.source).toBe('국고통안_주체별순매수')
    expect(r.top.map((p) => p.value)).toEqual([30611, 25600])
    expect(r.bottom.map((p) => p.value)).toEqual([-9878, 25600])
  })

  it('★ 원천이 둘이면 **터진다** — 조용히 거르지 않는다', () => {
    expect(() => topBottom([...ktb, ...credit])).toThrow(/원천이 둘 이상/)
  })

  it('섞으면 크레딧이 칸을 다 먹는다 — 터뜨리는 까닭', () => {
    const mixed = [...ktb, ...credit].sort((a, b) => b.value - a.value)
    expect(mixed[0]?.source).toBe('bis_otc_investor_daily')
  })
})

describe('잔존만기 칸 (결정 ③)', () => {
  it('칸이 다섯이고 경계가 1 · 3 · 5 · 10 이다', () => {
    expect([...MATURITY_BUCKETS]).toEqual(['1Y 미만', '1-3Y', '3-5Y', '5-10Y', '10Y 초과'])
    expect(maturityBucket(0.99)).toBe('1Y 미만')
    expect(maturityBucket(1)).toBe('1-3Y')
    expect(maturityBucket(2.99)).toBe('1-3Y')
    expect(maturityBucket(3)).toBe('3-5Y')
    expect(maturityBucket(4.99)).toBe('3-5Y')
    expect(maturityBucket(5)).toBe('5-10Y')
    expect(maturityBucket(9.99)).toBe('5-10Y')
    expect(maturityBucket(10)).toBe('10Y 초과')
  })

  it('이미 만기인 것(음수)도 버리지 않는다 — 버리면 합이 안 맞는다', () => {
    expect(maturityBucket(-0.2)).toBe('1Y 미만')
  })

  it('못 재면 null', () => {
    expect(maturityBucket(null)).toBeNull()
    expect(maturityBucket(Number.NaN)).toBeNull()
  })

  it('실제 종목 하나로 칸을 집는다 — 국고 21-2(만기 2051-03-10)는 10Y 초과', () => {
    const y = yearsBetween('2026-11-20', '2051-03-10')
    expect(y).toBeGreaterThan(24)
    expect(maturityBucket(y)).toBe('10Y 초과')
  })

  it('국고 25-4 를 흉내낸 3년물은 1-3Y', () => {
    expect(maturityBucket(yearsBetween('2026-11-20', '2028-12-10'))).toBe('1-3Y')
  })
})

describe('종목 짧은 이름 — 한 줄 (결정: 12 → 7)', () => {
  it('원래 테너 + 일련번호', () => {
    expect(shortIssue('국고01875-5103(21-2)', '30Y', 'KR103502GB33')).toBe('30Y 21-2')
    expect(shortIssue('국고03750-3312(13-8)', '20Y', 'KR103502G3C1')).toBe('20Y 13-8')
  })

  it('괄호 자가 없으면 **ISIN 끝 네 자** — 통안이 그렇다(실측 2026-11-24)', () => {
    //   앞 판은 `2.0Y KR310101GEA8` 로 적어 두 줄로 접혔고 표가 판을 95px 넘겼다.
    expect(shortIssue('통안DC027-0105-0910', '0.5Y', 'KR310101GEA8')).toBe('0.5Y GEA8')
    expect(shortIssue('', '30Y', 'KR103502G636')).toBe('30Y G636')
    expect(shortIssue('', '', 'KR103502G636')).toBe('G636')
  })

  it('괄호가 없는 이름도 **한 줄에 선다** — 열두 글자 아래', () => {
    expect(shortIssue('통안DC027-0105-0910', '0.5Y', 'KR310101GEA8').length).toBeLessThan(12)
  })

  it('한 줄에 설 만큼 짧다 — 열두 글자 아래', () => {
    expect(shortIssue('국고01875-5103(21-2)', '30Y', 'KR103502GB33').length).toBeLessThan(12)
  })
})

describe('얕은 자료 — 크레딧 30일 (결정: n/a + 「자료 30일」)', () => {
  it('30일이면 점수가 null 이고 꼬리표가 그렇게 말한다', () => {
    const xs = Array.from({ length: 30 }, (_, i) => (i % 3) - 1)
    expect(monScores(xs).z.w1).toBeNull()
    expect(coverageNote(30)).toBe(`자료 30일 — 점수 ${NA}`)
    expect(coverageNote(1690)).toBe('자료 1,690일')
  })

  it('채울 수 있는 창만 내건다', () => {
    expect(windowsThatFit(30)).toEqual(['w1', 'm1'])
    expect(windowsThatFit(4)).toEqual([])
    expect(windowsThatFit(250)).toEqual(['w1', 'm1', 'm3'])
  })
})

describe('10년등가 — DV01 비 3.0159', () => {
  it('3선 + 10선 × 비', () => {
    const s = tenEqvSeries([100, 200], [10, null], 3)
    expect(s).toEqual([130, 200])
  })

  it('둘 다 없는 날만 null — 0 으로 메우지 않는다', () => {
    expect(tenEqvSeries([null], [null], 3)).toEqual([null])
  })
})

describe('대차 종목 줄', () => {
  const ratios = Array.from({ length: 300 }, (_, i) => 10 + Math.sin(i / 11) * 4)

  it('비율·일주일 전·띠·판정이 다 선다', () => {
    const [r] = lendMonitorRows([
      { code: 'KR103502GB33', name: '국고01875-5103(21-2)', sub: '30Y', ratios },
    ])
    expect(r?.short).toBe('30Y 21-2')
    near(r?.ratio ?? null, ratios[299] as number)
    near(r?.ratioPrev ?? null, ratios[294] as number)
    expect(r?.band).not.toBeNull()
    expect(r?.verdict).not.toBe(NA)
  })

  it('1년을 못 채운 종목(신규 발행)은 띠와 점수가 n/a', () => {
    const [r] = lendMonitorRows([
      { code: 'X', name: '국고00000-0000(26-9)', sub: '3Y', ratios: ratios.slice(0, 60) },
    ])
    expect(r?.band).toBeNull()
    expect(r?.scores.z.w1).toBeNull()
    expect(r?.verdict).toBe(NA)
    //   수준은 그래도 적는다 — 「모른다」가 아니라 「띠를 못 그린다」다
    expect(r?.ratio).not.toBeNull()
  })
})

describe('외국인 보유 비중 줄 (결정 ④)', () => {
  /*  ★★★ **단언이 2026-12-02 에 뒤집혔다 — 지운 것이 아니라 바꿨다** [OWNER 2.1]
      「Under 52 weeks of history: **use the available window** and state it in the panel
      meta and tooltip」. 앞 판은 관측 250 미만이면 띠를 통째로 `null` 로 뒀고, 이 원천
      (`frgn_balance`, 2026-01~)은 **영영 그 아래**라 띠가 영영 안 섰다 —
      「범위를 못 잰다」가 아니라 **「짧은 창이다」**가 사실이다.
      ⇒ 이제 `shareRows` 가 바닥을 내려 부르고(`MONTH_BACK`), **`full: false` 와 `obs`**
        가 그 사실을 들고 나간다. 화면이 그 둘을 적는다. */
  it('관측이 250 미만이어도 띠가 **선다** — `full: false` 가 짧은 창임을 말한다', () => {
    const shares = Array.from({ length: 214 }, (_, i) => 25 + Math.sin(i / 9) * 0.5)
    const [r] = shareRows([{ id: 'ktb', label: '국고', shares, codes: 89 }])
    expect(r?.obs).toBe(214)
    expect(r?.band).not.toBeNull()
    expect(r?.band?.full).toBe(false)
    expect(r?.band?.obs).toBe(214)
    //   다섯 수가 다 선다 — 「띠가 있다」는 그 다섯이 있다는 뜻이다.
    expect(r?.band?.lo).toBeLessThan(r?.band?.q1 as number)
    expect(r?.band?.q1).toBeLessThanOrEqual(r?.band?.med as number)
    expect(r?.band?.med).toBeLessThanOrEqual(r?.band?.q3 as number)
    expect(r?.band?.q3).toBeLessThan(r?.band?.hi as number)
    expect(r?.scores.z.w1).not.toBeNull()
    near(r?.share ?? null, shares[213] as number)
    expect(r?.codes).toBe(89)
  })

  it('관측이 125 미만이면 **점수는** n/a — 띠는 짧은 창으로 선다', () => {
    const shares = Array.from({ length: 100 }, (_, i) => 25 + i * 0.01)
    const [r] = shareRows([{ id: 'msb', label: '통안', shares }])
    //   σ 는 관측 125 가 필요하다(`SIGMA_MIN_OBS`) — 그 규칙은 **안 바뀌었다**.
    expect(r?.scores.z.w1).toBeNull()
    //   띠는 선다. 짧은 창이라는 사실은 `full` 이 진다.
    expect(r?.band).not.toBeNull()
    expect(r?.band?.full).toBe(false)
    expect(r?.band?.obs).toBe(100)
  })

  it('관측이 **스물 미만**이면 띠도 없다 — 바닥은 남아 있다', () => {
    const [r] = shareRows([{ id: 'x', label: 'x', shares: [1, 2, 3] }])
    expect(r?.band).toBeNull()
  })
})

describe('monitorRows — 판 하나가 한 입구다', () => {
  it('줄마다 판정·자·강도·구성비가 선다', () => {
    const rows = monitorRows(
      fx.groups.map((g) => ({
        id: g,
        label: g,
        unit: '계약',
        flows: comb(g),
        near20: (fx.series['3선']?.[g] ?? []).slice(-20).reduce<number>((s, v) => s + (v ?? 0), 0),
        far20:
          (fx.series['10선']?.[g] ?? []).slice(-20).reduce<number>((s, v) => s + (v ?? 0), 0) *
          fx.ratio,
      })),
    )
    expect(rows).toHaveLength(6)
    for (const r of rows) {
      expect(r.verdict).not.toBe(NA)
      expect(r.ruler.now).not.toBeNull()
      expect(r.intensity).not.toBeNull()
      expect(r.mix).not.toBeNull()
    }
    expect(rows.find((r) => r.id === '외국인')?.verdict).toBe('보통매수')
    expect(rows.find((r) => r.id === '금융투자')?.verdict).toBe('보통매도')
    expect(rows.find((r) => r.id === '투신')?.verdict).toBe('중립')
  })

  it('오늘 흐름이 강도 글자의 부호를 정한다', () => {
    const rows = monitorRows([{ id: 'x', label: 'x', unit: '계약', flows: comb('외국인') }])
    const r = rows[0]
    expect(intensityText(r?.intensity ?? null, r?.last)).toMatch(/^매수 상위 \d+%$/)
  })
})
