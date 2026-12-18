import { describe, expect, it } from 'vitest'
import {
  ABSORB_REDEEM,
  AUCTION_GOOD,
  barPct,
  barScale,
  bokBalances,
  bokSeriesLatest,
  cellText,
  liquidityGood,
  NA,
  type OmoRow,
  PREV_NONE_PUBLIC,
  weeklyNetAbsorb,
} from './calendar'
import { toneOf } from './format'

/* 목업이 요구한 자들 — **막대 자 · 서식 · 색 방향 · 한은 셈**.
 *
 * ★ 재는 것은 불변식이다(오늘의 수가 아니다). 실자료는 합성 줄로 대신한다 —
 *   `omo.csv` 가 매일 바뀌므로 거기서 뽑은 수를 박으면 그 시험은 하루살이다.
 */

/** 합성 공개시장운영 한 줄. 재는 칸만 채우고 나머지는 「못 잼」이다. */
function row(
  date: string,
  kind: string,
  item: string,
  award: number | null,
  extra: Partial<OmoRow> = {},
): OmoRow {
  return {
    id: `${date}-${kind}-${item}`,
    date,
    stage: '결과',
    kind,
    item,
    series: `${kind} ${item}`,
    planEok: null,
    bidEok: null,
    awardEok: award,
    ratePct: null,
    partialPct: null,
    bidders: null,
    bidTime: '',
    maturity: '',
    coverPct: null,
    prevBid: PREV_NONE_PUBLIC,
    prevRate: PREV_NONE_PUBLIC,
    prevCover: PREV_NONE_PUBLIC,
    ...extra,
  }
}

describe('막대 자 — **열의 최댓값**이지 제 값이 아니다', () => {
  it('자는 보이는 값들의 절댓값 최대다', () => {
    expect(barScale([23000, 7000, 18000])).toBe(23000)
    expect(barScale([-17413, 2233, -500])).toBe(17413)
  })

  it('전부 비었거나 0 이면 **자가 없다** — 막대를 안 그린다', () => {
    expect(barScale([])).toBeNull()
    expect(barScale([null, undefined])).toBeNull()
    expect(barScale([0, 0])).toBeNull()
  })

  it('★★★ 같은 자를 나눠 쓰면 길이가 **값의 비**다 — 제 값을 자로 쓰면 늘 100%', () => {
    const scale = barScale([23000, 7000, 18000])
    expect(barPct(23000, scale)).toBeCloseTo(100, 9)
    expect(barPct(7000, scale)).toBeCloseTo(30.43, 2)
    expect(barPct(18000, scale)).toBeCloseTo(78.26, 2)
    //   제 값을 자로 주면 셋 다 100 — 이것이 2026-11-23 에 화면에 섰던 결함이다.
    expect(barPct(7000, 7000)).toBe(100)
  })

  it('자를 넘으면 끝에서 멈추고, 못 잰 값은 막대가 없다', () => {
    expect(barPct(99, 10)).toBe(100)
    expect(barPct(null, 10)).toBeNull()
    expect(barPct(5, 0)).toBeNull()
  })
})

describe('빈칸과 0 — **글리프 하나**', () => {
  it('못 잰 칸은 `n/a` 하나다', () => {
    expect(cellText(null)).toBe(NA)
    expect(cellText(undefined, 1, true)).toBe(NA)
    expect(NA).toBe('n/a')
  })

  it('0 은 `0` 이고 **`+0` 이 아니다**', () => {
    expect(cellText(0, 0, true)).toBe('0')
    expect(cellText(0, 2, true, '%')).toBe('0%')
  })

  it('부호는 변화량에만 붙고 음수는 늘 붙는다', () => {
    expect(cellText(1234, 0, true)).toBe('+1,234')
    expect(cellText(1234, 0, false)).toBe('1,234')
    expect(cellText(-1234, 0, false)).toBe('-1,234')
    expect(cellText(0.31, 2, true)).toBe('+0.31')
  })
})

describe('색 방향', () => {
  it('유동성 — 흡수가 늘면 빨강, **공급이 늘면 초록**', () => {
    //   흡수(RP매각·통안계정): +면 나쁨
    expect(toneOf(+1000, liquidityGood(false))).toBe('bad')
    expect(toneOf(-1000, liquidityGood(false))).toBe('good')
    //   공급(RP매입·중도환매): +면 좋음 — 여기서 자를 안 뒤집으면 색이 거꾸로 선다
    expect(toneOf(+90000, liquidityGood(true))).toBe('good')
    expect(toneOf(-90000, liquidityGood(true))).toBe('bad')
  })

  it('입찰 — 응찰이 세면 초록, 테일이 양수면 빨강, 공급이 늘면 빨강', () => {
    expect(toneOf(+0.31, AUCTION_GOOD.cover)).toBe('good')
    expect(toneOf(-0.58, AUCTION_GOOD.cover)).toBe('bad')
    expect(toneOf(+10.5, AUCTION_GOOD.tail)).toBe('bad')
    expect(toneOf(-5.7, AUCTION_GOOD.tail)).toBe('good')
    expect(toneOf(+1000, AUCTION_GOOD.supply)).toBe('bad')
  })

  it('못 잰 값과 0 에는 색이 없다 — 0 은 `flat` 이고 빨강이 아니다', () => {
    expect(toneOf(null, 'down')).toBeNull()
    expect(toneOf(0, 'down')).toBe('flat')
  })
})

describe('주간 순흡수 = 낙찰 − 만기 − 중도환매', () => {
  const omo = [
    //   11-02 주: 7일물 5,000 낙찰 → 같은 주에 만기(11-02+7 = 11-09 주)
    row('2026-11-02', 'RP매각', '7일물', 5000),
    //   11-09 주: 새 낙찰 3,000 + 앞 주 5,000 만기
    row('2026-11-09', 'RP매각', '7일물', 3000),
    //   11-09 주: 중도환매 1,000(공급)
    row('2026-11-11', ABSORB_REDEEM, '통안 2년', 1000),
  ]

  it('낙찰만 있는 주는 순흡수 = 낙찰', () => {
    const w = weeklyNetAbsorb(omo, '2026-11-13', 3)
    const first = w.find((x) => x.week === '2026-11-02')
    expect(first?.awardEok).toBe(5000)
    expect(first?.maturedEok).toBe(0)
    expect(first?.netEok).toBe(5000)
  })

  it('★★★ 만기와 중도환매가 **빠진다** — 총액 막대는 이 주를 흡수로 적는다', () => {
    const w = weeklyNetAbsorb(omo, '2026-11-13', 3)
    const cur = w.find((x) => x.week === '2026-11-09')
    expect(cur?.awardEok).toBe(3000)
    expect(cur?.maturedEok).toBe(5000)
    expect(cur?.redeemedEok).toBe(1000)
    //   3,000 − 5,000 − 1,000 = −3,000 ⇒ 그 주는 유동성을 **풀었다**
    expect(cur?.netEok).toBe(-3000)
  })

  it('이번 주 칸이 **진행 중**으로 선다', () => {
    const w = weeklyNetAbsorb(omo, '2026-11-13', 3)
    expect(w[w.length - 1]?.isCurrent).toBe(true)
    expect(w.filter((x) => x.isCurrent)).toHaveLength(1)
  })

  it('일수를 못 읽는 줄은 **만기를 안 센다** — 기본값을 지어내지 않는다', () => {
    const odd = [row('2026-11-02', 'RP매각', '알 수 없음', 5000)]
    const w = weeklyNetAbsorb(odd, '2026-11-13', 3)
    expect(w.find((x) => x.week === '2026-11-02')?.awardEok).toBe(5000)
    expect(w.every((x) => x.maturedEok === 0)).toBe(true)
  })
})

describe('잔액과 1주 · 4주 순변화', () => {
  //   28일물 2,000 을 10-26 에 한 번, 7일물 10,000 을 11-16 에 한 번.
  const omo = [
    row('2026-10-26', '통안계정', '통안계정 28일물', 2000),
    row('2026-11-16', 'RP매각', '7일물', 10000),
    row('2026-11-17', 'RP매입', '14일물', 430000),
  ]
  const rows = bokBalances(omo, '2026-11-19', '2026-11-20')

  it('잔액은 깔아 더한 수다 — 7일물은 11-16~11-22 에 살아 있다', () => {
    expect(rows.find((r) => r.id === 'RP매각')?.balanceEok).toBe(10000)
    expect(rows.find((r) => r.id === '통안계정')?.balanceEok).toBe(2000)
  })

  it('합계 줄은 **흡수 둘만** 더한다 — RP매입은 공급이라 안 든다', () => {
    const total = rows.find((r) => r.isTotal)
    expect(total?.balanceEok).toBe(12000)
    expect(total?.isSupply).toBe(false)
  })

  it('1주 순변화는 오늘 − 7일 전, 4주는 오늘 − 28일 전', () => {
    //   11-12 에는 RP매각이 0(11-16 에 시작) ⇒ 1주 +10,000
    expect(rows.find((r) => r.id === 'RP매각')?.w1Eok).toBe(10000)
    //   통안계정은 10-26~11-22 내내 2,000 ⇒ 1주 0, 4주는 10-22 에 0 이었으니 +2,000
    expect(rows.find((r) => r.id === '통안계정')?.w1Eok).toBe(0)
    expect(rows.find((r) => r.id === '통안계정')?.w4Eok).toBe(2000)
  })

  it('이번 주 만기는 **음수**로 담는다 — 빠지는 양이다', () => {
    //   7일물 11-16 시작 ⇒ 마지막 날 11-22 는 주말(weekEnd 11-20) 밖이다
    expect(rows.find((r) => r.id === 'RP매각')?.maturingEok).toBeNull()
    const wide = bokBalances(omo, '2026-11-19', '2026-11-23')
    expect(wide.find((r) => r.id === 'RP매각')?.maturingEok).toBe(-10000)
  })

  it('RP매입과 중도환매는 **공급**으로 선다', () => {
    expect(rows.find((r) => r.id === 'RP매입')?.isSupply).toBe(true)
    expect(rows.find((r) => r.id === ABSORB_REDEEM)?.isSupply).toBe(true)
    //   중도환매는 쌓이는 물건이 아니다 ⇒ 잔액이 `null` 이고 0 이 아니다
    expect(rows.find((r) => r.id === ABSORB_REDEEM)?.balanceEok).toBeNull()
  })
})

describe('계열별 최근 — 응모율·금리 여덟 회', () => {
  const omo = [
    row('2026-10-01', 'RP매각', '7일물', 1000, { coverPct: 120, ratePct: 2.9 }),
    row('2026-10-08', 'RP매각', '7일물', 1000, { coverPct: 130, ratePct: 2.95 }),
    row('2026-10-15', 'RP매각', '7일물', 1000, { coverPct: 140, ratePct: 3.0 }),
    row('2026-11-03', 'RP매입', '14일물', 5000, { coverPct: 103, ratePct: 3.0 }),
  ]
  const out = bokSeriesLatest(omo, 8)

  it('최근 회차의 값과 **직전 대비 bp** 를 낸다', () => {
    const rp = out.find((x) => x.id === 'RP매각 7일물')
    expect(rp?.asof).toBe('2026-10-15')
    expect(rp?.coverPct).toBe(140)
    expect(rp?.rateChgBp).toBeCloseTo(5, 6)
  })

  it('이력은 **오래된 것부터** 여덟 개까지다', () => {
    expect(out.find((x) => x.id === 'RP매각 7일물')?.coverHist).toEqual([120, 130, 140])
  })

  it('공급 계열은 `공급` 으로 선다 — 색이 뒤집히는 자리다', () => {
    expect(out.find((x) => x.id === 'RP매입 14일물')?.side).toBe('공급')
    expect(out.find((x) => x.id === 'RP매각 7일물')?.side).toBe('흡수')
  })

  it('회차가 하나뿐이면 직전 대비는 **못 잰 것**이다', () => {
    expect(out.find((x) => x.id === 'RP매입 14일물')?.rateChgBp).toBeNull()
  })
})
