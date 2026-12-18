import { describe, expect, it } from 'vitest'
import type { Universe, UniverseRow } from './api'
import {
  BETA_WEEKS,
  LOOSE_THRESHOLD,
  MANWON_PER_PV01,
  MDD_WINDOW_DAYS,
  SECTOR_COLS,
  TRADING_DAYS,
  WEEK_DAYS,
  annualSigmaBp,
  baseLevel,
  bssChange,
  changeHeadlines,
  changesBp,
  decompFit,
  decompRows,
  dumpAgeDays,
  dumpStatus,
  type FactorDump,
  factorSentence,
  govtChange,
  groupState,
  hedgeRows,
  isFuturesRollDay,
  isScored,
  knobLine,
  lastValue,
  legState,
  legsOf,
  lossRows,
  lossSentence,
  maxRiseBp,
  type PaperGroup,
  type PaperLeg,
  pctRank,
  quantile,
  regress,
  type RiskDump,
  rollingSigmaBp,
  sectorChange,
  seoulToday,
  sigmaOverLast,
  stdev,
  tailMean,
  tenorOf,
  toManwon,
  volHeadlines,
  volRows,
} from './risk'

/* 위험·변화·변동성 네 화면의 셈을 못박는다.
 *
 * ★ **오늘의 수를 베껴 적지 않는다.** 「3Y VaR 이 4,102만원」처럼 단언하면 다음 덤프에서
 *   빨개지고, 다음 사람은 자료를 보지 않고 시험을 고친다. 여기서 재는 것은 **불변식**이다:
 *     · 단위 체인 (bp × 만원/bp = 만원 · σ × √252 = 연율)
 *     · 「0」과 「아직 못 잰다」가 안 섞인다
 *     · 규약(겹치지 않는 주간 창 · 63영업일 · 26주 · 1.25)
 *     · 선물 롤 게이트가 **실제로** 센다
 *
 * ★ 「초록은 아무것도 증명하지 않는다」 — **여섯**을 심어 빨개지는 것을 보고 남겼다.
 *   각각 노린 시험만 빨개졌고, 되돌린 뒤 바이트가 같은 것도 확인했다:
 *     ① `stdev` 의 `xs.length < 2` → `< 1`            → 「관측 하나는 못 잰 것」 red
 *     ② `changesBp` 의 `continue` 를 지웠다(null 이어 붙임) → 「구멍을 이어 붙이지 않는다」 red
 *     ③ `annualSigmaBp` 의 √252 → √52                → 「연율은 √252」 red
 *     ④ `isFuturesRollDay` 의 셋째 → 둘째 화요일      → 「최종거래일」 red
 *     ⑤ `MANWON_PER_PV01` 100 → 10                   → 「PV01 × 100 = 만원/bp」 red
 *     ⑥ `baseLevel` 의 `%` 분기에서 `/100` 을 뺐다    → 「단위 비대칭」 red
 */

/* ── 밑감 ─────────────────────────────────────────────────────────────────── */

/** `2026-01-01` 부터 `n` 일. **달력일**이다 — 롤 판정은 날짜만 보므로 영업일이 아니어도 된다. */
function days(n: number, from = '2026-01-01'): string[] {
  const out: string[] = []
  const t0 = Date.parse(`${from}T00:00:00Z`)
  for (let i = 0; i < n; i++) {
    out.push(new Date(t0 + i * 86_400_000).toISOString().slice(0, 10))
  }
  return out
}

/** 하루씩 `amp` bp 로 위아래 하는 수준(%) 계열. 손으로 셀 수 있는 모양을 고른다. */
function zigzag(n: number, amp: (i: number) => number, start = 3): (number | null)[] {
  const out: (number | null)[] = []
  for (let i = 0; i < n; i++) out.push(start + (i % 2 === 0 ? 0 : amp(i) / 100))
  return out
}

const N = 600

function dump(over: Partial<RiskDump> = {}): RiskDump {
  const dates = days(N)
  return {
    generated: '2026-11-02T09:00:00+09:00',
    today: '2026-11-02',
    asof: '2026-10-30',
    freshness: { asOf: '2026-10-30', today: '2026-11-02', ageBusinessDays: 0, level: 'current' },
    notionalEok: 100,
    swap: {
      label: 'IRS 제로커브',
      table: '시험용',
      unit: '%',
      asof: '2026-10-30',
      tenors: ['3Y', '10Y'],
      years: [3, 10],
      dates,
      /* 3Y 는 앞 절반 1bp · 뒤 절반 3bp — 분포가 퇴화하지 않게. 10Y 는 2bp 고정. */
      levels: [zigzag(N, (i) => (i < 300 ? 1 : 3)), zigzag(N, () => 2, 4)],
    },
    /* PV01 1.0 ⇒ DV01 = 100 만원/bp. 단위 체인을 손으로 셀 수 있는 수로 골랐다. */
    dv01: { '3Y': 1, '10Y': 2 },
    cd91: {
      label: 'CD 91일',
      table: '시험용',
      unit: '%',
      dates,
      values: dates.map(() => 2.5),
    },
    hedge: {},
    sources: [],
    absent: [],
    ...over,
  }
}

function urow(over: Partial<UniverseRow> & { label: string }): UniverseRow {
  return {
    id: over.label,
    kind: 'govt',
    unit: '%',
    now: null,
    deltas: { d1: null, mtd: null, ytd: null },
    basisValues: { d1: null, mtd: null, ytd: null },
    range1y: null,
    sortKey: [0],
    quoted: true,
    movePct: null,
    key: false,
    ...over,
  }
}

const UNIVERSE: Universe = {
  asof: '2026-10-30',
  rows: [
    urow({ id: 'GOVT-3Y', label: '국고 3Y', now: 3.71, deltas: { d1: -4.5, mtd: -30.5, ytd: 75.9 } }),
    urow({ id: 'GOVT-10Y', label: '국고 10Y', now: 4.005, deltas: { d1: -6.5, mtd: -41, ytd: 62 } }),
    urow({
      id: 'CRD-KDB-3Y',
      label: '산금 3Y',
      kind: 'credit',
      unit: 'bp',
      now: 29.9,
      deltas: { d1: -0.3, mtd: 2.7, ytd: 13.1 },
      range1y: { min: 9.6, max: 30.3, avg: 21.4, pct: 98.1 },
    }),
    urow({
      id: 'CRD-KDB-10Y',
      label: '산금 10Y',
      kind: 'credit',
      unit: 'bp',
      now: 32,
      deltas: { d1: 0.1, mtd: 1, ytd: 4 },
    }),
    urow({
      id: 'CRD-BD-3Y',
      label: '은행 3Y',
      kind: 'credit',
      unit: 'bp',
      now: 39.2,
      deltas: { d1: 0.4, mtd: 1.5, ytd: 9 },
    }),
    urow({
      id: 'CRD-CB1-3Y',
      label: '회사 AAA 3Y',
      kind: 'credit',
      unit: 'bp',
      now: 49.6,
      deltas: { d1: -0.2, mtd: 0.8, ytd: 7 },
    }),
    urow({ id: 'BSS-3Y', label: 'BSS 3Y', kind: 'bss', unit: 'bp', now: 1.75, deltas: { d1: 1, mtd: -2.5, ytd: -6.15 } }),
  ],
  sources: {},
  absent: [],
}

/* ── 산수 ─────────────────────────────────────────────────────────────────── */

describe('표준편차 — 「0」과 「아직 못 잰다」를 섞지 않는다', () => {
  it('관측 하나는 못 잰 것이다 — 0 이 아니다', () => {
    expect(stdev([])).toBeNull()
    expect(stdev([3])).toBeNull()
  })

  it('표본(n−1) 으로 센다', () => {
    /* ±1 둘이면 평균 0 · 편차제곱합 2 · n−1 = 1 ⇒ σ = √2 */
    expect(stdev([1, -1])).toBeCloseTo(Math.SQRT2, 12)
  })

  it('안 움직인 계열의 σ 는 참 0 이다(못 잼이 아니다)', () => {
    expect(stdev([5, 5, 5])).toBe(0)
  })
})

describe('변화분 — 구멍을 이어 붙이지 않는다', () => {
  it('%수준 차는 ×100 해서 bp 가 된다', () => {
    const got = changesBp([3.0, 3.01, 3.0])
    expect(got).toHaveLength(2)
    expect(got[0] as number).toBeCloseTo(1, 9)
    expect(got[1] as number).toBeCloseTo(-1, 9)
  })

  it('한쪽이 못 잰 값이면 그 관측은 **없다** — 건너뛴 구간을 하루로 몰지 않는다', () => {
    /* 3.00 → null → 3.10 에서 10bp 를 만들면 「하루에 10bp」라는 없는 사실이 생긴다 */
    expect(changesBp([3.0, null, 3.1])).toEqual([])
  })

  it('주간 창은 겹치지 않는다 — 5·10·15… 만 센다', () => {
    const lv = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => 3 + i / 100)
    /* 겹치면 관측이 10개 나온다. 겹치지 않으면 둘뿐이다(0→5, 5→10). */
    const got = changesBp(lv, WEEK_DAYS)
    expect(got).toHaveLength(2)
    for (const v of got) expect(v).toBeCloseTo(5, 9)
  })
})

describe('연율 σ — 「표본 STDEV × √252」', () => {
  it('거래일 상수가 252 다', () => {
    expect(TRADING_DAYS).toBe(252)
  })

  it('일별 σ 에 √252 를 곱한다', () => {
    const daily = [1, -1, 1, -1]
    const s = stdev(daily) as number
    expect(annualSigmaBp(daily)).toBeCloseTo(s * Math.sqrt(252), 12)
  })

  it('창이 안 차면 못 잰 것이다', () => {
    expect(sigmaOverLast([3, 3.01, 3], 20)).toBeNull()
  })

  it('구르는 σ20 은 창이 차기 전까지 null 이고 길이는 계열과 같다', () => {
    const lv = zigzag(60, () => 1)
    const roll = rollingSigmaBp(lv, 20)
    expect(roll).toHaveLength(60)
    expect(roll.slice(0, 20).every((v) => v === null)).toBe(true)
    expect(roll[20]).not.toBeNull()
  })
})

describe('분위와 꼬리', () => {
  it('선형보간 규칙이다 — 중앙값이 두 값 사이에 선다', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBeCloseTo(2.5, 12)
    expect(quantile([1, 2, 3], 0)).toBe(1)
    expect(quantile([1, 2, 3], 1)).toBe(3)
  })

  it('빈 분포는 못 잰 것이다', () => {
    expect(quantile([], 0.95)).toBeNull()
    expect(tailMean([], 0.95).value).toBeNull()
  })

  it('CVaR 은 VaR 보다 작을 수 없다', () => {
    const xs = Array.from({ length: 200 }, (_, i) => i)
    const v = quantile(xs, 0.95) as number
    const c = tailMean(xs, 0.95)
    expect(c.value as number).toBeGreaterThanOrEqual(v)
    expect(c.obs).toBe(10)
  })

  it('백분위는 「그보다 낮은 비율」이고 못 잴 값은 null 이다', () => {
    expect(pctRank([1, 2, 3, 4], 3)).toBeCloseTo(50, 12)
    expect(pctRank([1, 2, 3], null)).toBeNull()
    expect(pctRank([], 1)).toBeNull()
  })
})

describe('MDD — 63영업일 창 최악', () => {
  it('창 상수가 63 이다', () => {
    expect(MDD_WINDOW_DAYS).toBe(63)
  })

  it('**오른** 쪽만 센다 — 매수 포지션의 평가손이기 때문', () => {
    const down = [3.0, 2.9, 2.8, 2.7]
    expect(maxRiseBp(down, 1)).toBeCloseTo(-10, 9)
    const up = [3.0, 3.1, 3.05, 3.2]
    expect(maxRiseBp(up, 1)).toBeCloseTo(15, 9)
  })

  it('창이 안 차면 못 잰 것이다', () => {
    expect(maxRiseBp([3, 3.1], 63)).toBeNull()
  })
})

describe('마지막 값 · 회귀', () => {
  it('끝이 비어도 뒤에서 처음 만나는 값을 집는다', () => {
    expect(lastValue([1, 2, null, null])).toBe(2)
    expect(lastValue([null, null])).toBeNull()
  })

  it('완전 상관이면 β 는 기울기 그대로이고 잔차가 0 이다', () => {
    const x = [1, 2, 3, 4, 5]
    const y = x.map((v) => 2 * v)
    const r = regress(x, y)
    expect(r.beta as number).toBeCloseTo(2, 12)
    expect(r.rho as number).toBeCloseTo(1, 12)
    expect(stdev(r.resid)).toBeCloseTo(0, 9)
  })

  it('관측이 모자라면 못 잰 것이다', () => {
    expect(regress([1, 2], [1, 2]).beta).toBeNull()
  })
})

/* ── 선물 롤 게이트 ───────────────────────────────────────────────────────── */

describe('선물 최종거래일 — 3·6·9·12월 셋째 화요일', () => {
  it('실제 최종거래일을 집는다', () => {
    /* 레거시 계열에서 롤 점프가 찍힌 날들(실측 2026-11-02) */
    for (const d of ['2021-03-16', '2022-03-15', '2022-06-21', '2022-09-20', '2026-03-17', '2026-06-16', '2026-09-15'])
      expect(isFuturesRollDay(d), d).toBe(true)
  })

  it('가까운 날·다른 달은 집지 않는다', () => {
    for (const d of ['2022-06-20', '2022-06-22', '2022-06-14', '2026-02-17', '2026-04-21', '2021-09-17'])
      expect(isFuturesRollDay(d), d).toBe(false)
  })

  it('날짜가 아니면 false — 던지지 않는다', () => {
    expect(isFuturesRollDay('')).toBe(false)
    expect(isFuturesRollDay('2026-13-99')).toBe(false)
  })
})

/* ── [E] 손실 ─────────────────────────────────────────────────────────────── */

describe('[E] 손실 — 단위 체인', () => {
  const rows = lossRows(dump())
  const y3 = rows.find((r) => r.tenor === '3Y')
  const y10 = rows.find((r) => r.tenor === '10Y')

  it('PV01 × 100 = 만원/bp (명목 100억)', () => {
    expect(MANWON_PER_PV01).toBe(100)
    expect(y3?.dv01).toBe(100)
    expect(y10?.dv01).toBe(200)
  })

  it('금액 ÷ DV01 이 bp 로 되돌아온다 — 환산이 한 번만 걸렸다', () => {
    /* 금액을 수로 적지 않는다. **같은 자료로 다시 센 bp** 와 맞는지만 본다 —
       덤프가 바뀌어도 이 관계는 안 바뀐다. */
    const levels = dump().swap.levels[1] ?? []
    const sigmaBp = stdev(changesBp(levels, WEEK_DAYS)) as number
    const r = y10 as NonNullable<typeof y10>
    expect((r.weeklySigma as number) / (r.dv01 as number)).toBeCloseTo(sigmaBp, 9)
    /* 10Y 계열은 진폭 2bp 짜리라 주간 σ 가 2bp 근처여야 한다(자리수 확인) */
    expect(sigmaBp).toBeGreaterThan(1.9)
    expect(sigmaBp).toBeLessThan(2.1)
  })

  it('캐리 = 해당 테너 − CD 91일, bp — 「3M」은 보유기간이 아니라 조달 만기다', () => {
    /* 밑감의 CD91 은 2.5% 고정이고 3Y 계열의 마지막 수준은 3% 대다 */
    const lv = y3?.level as number
    expect(y3?.carry3m as number).toBeCloseTo((lv - 2.5) * 100, 9)
  })

  it('CVaR÷1σ 는 두 금액의 비라 DV01 이 약분된다', () => {
    const r = y3 as NonNullable<typeof y3>
    expect(r.cvarRatio as number).toBeCloseTo(
      (r.cvar95 as number) / (r.weeklySigma as number),
      9,
    )
  })

  it('겹치지 않는 주간 관측 수를 같이 넘긴다 — 「무엇으로 센 95%인가」', () => {
    expect(y3?.weeks).toBe(Math.floor((N - 1) / WEEK_DAYS))
    expect(y3?.tailWeeks as number).toBeGreaterThan(0)
    expect(y3?.tailWeeks as number).toBeLessThan(y3?.weeks as number)
  })

  it('DV01 이 없으면 금액도 없다 — 0 으로 메우지 않는다', () => {
    const rows2 = lossRows(dump({ dv01: {} }))
    expect(rows2[0]?.dv01).toBeNull()
    expect(rows2[0]?.weeklySigma).toBeNull()
    expect(rows2[0]?.var95).toBeNull()
    /* 캐리는 DV01 을 안 쓰므로 **그대로 선다** */
    expect(rows2[0]?.carry3m).not.toBeNull()
  })

  it('CD91 을 못 잤으면 캐리도 못 잰 것이다', () => {
    const d = dump()
    const rows3 = lossRows(
      dump({ cd91: { ...d.cd91, values: d.cd91.dates.map(() => null) } }),
    )
    expect(rows3[0]?.carry3m).toBeNull()
  })
})

describe('[E] 한 문장 — 화면이 짓지 않는다', () => {
  it('수가 있으면 리포트와 같은 꼴로 짓는다', () => {
    const s = lossSentence(lossRows(dump())) as string
    expect(s).toContain('명목 100억')
    expect(s).toContain('95% 확률로')
    expect(s).toContain('3년')
    expect(s).toContain('10년')
  })

  it('수가 없으면 문장도 없다 — 0 을 적어 그럴듯하게 만들지 않는다', () => {
    expect(lossSentence([])).toBeNull()
    expect(lossSentence(lossRows(dump({ dv01: {} })))).toBeNull()
  })
})

/* ── [B] 분포 ─────────────────────────────────────────────────────────────── */

describe('[B] 분포 — σ20 과 520주 분포', () => {
  const rows = volRows(dump())

  it('P10 ≤ 중앙값 ≤ P90', () => {
    for (const r of rows) {
      expect(r.p10 as number).toBeLessThanOrEqual(r.median as number)
      expect(r.median as number).toBeLessThanOrEqual(r.p90 as number)
    }
  })

  it('변동성이 커진 계열은 분포 위쪽에 선다', () => {
    /* 3Y 는 뒤 절반이 3bp 진폭 — 지금 σ20 이 분포의 꼭대기여야 한다 */
    const y3 = rows.find((r) => r.tenor === '3Y') as NonNullable<(typeof rows)[0]>
    expect(y3.sigma20 as number).toBeGreaterThan(y3.median as number)
    expect(y3.pct as number).toBeGreaterThan(50)
  })

  it('σ20 과 σ250 은 다른 창이라 다른 수다', () => {
    const y3 = rows.find((r) => r.tenor === '3Y') as NonNullable<(typeof rows)[0]>
    expect(y3.sigma250).not.toBeNull()
    expect(y3.sigma20).not.toBe(y3.sigma250)
  })

  it('머리 셋은 전부 색이 없다 — σ 는 좋/나쁨이 아니다', () => {
    for (const h of volHeadlines(rows)) expect(h.good).toBe('none')
  })

  it('머리의 단위는 연율 bp 다 — 수준의 % 와 섞이지 않는다', () => {
    for (const h of volHeadlines(rows)) expect(h.unit).toBe('연율 bp')
  })
})

/* ── [F] 헤지 ─────────────────────────────────────────────────────────────── */

const HEDGE_N = 200

function hedgeDump(spike: number): RiskDump {
  const ds = days(HEDGE_N)
  const cash: (number | null)[] = []
  const fut: (number | null)[] = []
  for (let i = 0; i < HEDGE_N; i++) {
    /* 선물이 현물보다 조금 더 움직이는, 상관 높은 짝 */
    cash.push(3 + (i % 2 === 0 ? 0 : 0.02))
    fut.push(3 + (i % 2 === 0 ? 0 : 0.025))
  }
  /* 롤은 **단계 변화**다 — 최종거래일에 다음 월물로 갈아타면 그 수준이 **계속** 간다
     (2022-06-21 에 하루 +27.2bp 가 찍히고 이튿날 되돌아오지 않는다). 처음엔 그날 하루만
     튀는 픽스처를 짰고, 그건 롤이 아니라 이상치라 **이튿날 변화분까지 오염시켜** 시험이
     빨개졌다. 심은 결함이 아니라 **픽스처가 틀렸던 것**이다. */
  const at = ds.indexOf('2026-06-16')
  if (spike !== 0) {
    for (let i = at; i < HEDGE_N; i++) {
      const f = fut[i]
      if (f != null) fut[i] = f + spike / 100
    }
  }

  return dump({
    hedge: {
      '3Y': {
        cashId: 'GOVT-3Y',
        cashLabel: '국고 3Y',
        futId: 'FUT-KTB3-IY',
        futLabel: '3년 국채선물 내재금리',
        unit: '%',
        dates: ds,
        cash,
        fut,
      },
    },
  })
}

describe('[F] 헤지 — 롤 게이트가 실제로 센다', () => {
  it('롤 날짜를 뺀다 — 몇 개를 뺐는지 같이 넘긴다', () => {
    const r = hedgeRows(hedgeDump(0))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(r.rollDropped).toBeGreaterThan(0)
  })

  it('롤 점프가 β·잔차σ 를 흔들지 못한다 — 그 하루를 빼기 때문', () => {
    const clean = hedgeRows(hedgeDump(0))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    const rolled = hedgeRows(hedgeDump(27))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(rolled.beta as number).toBeCloseTo(clean.beta as number, 9)
    expect(rolled.residSigma as number).toBeCloseTo(clean.residSigma as number, 9)
  })

  it('게이트를 끄면 그 점프가 실제로 β 를 망가뜨린다 — 가드가 일을 하고 있다', () => {
    /* 「초록은 아무것도 증명하지 않는다」. 게이트가 **없을 때** 수가 망가지는 것을 같이
       단언한다. 끄는 길이 없으므로 롤이 **아닌** 날에 같은 점프를 심어 견준다. */
    const clean = hedgeRows(hedgeDump(0))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    const ds = days(HEDGE_N)
    const off = ds.indexOf('2026-06-17') // 최종거래일 이튿날 — 게이트가 안 보는 날
    expect(isFuturesRollDay(ds[off] as string)).toBe(false)
    const d = hedgeDump(0)
    const s = d.hedge['3Y'] as NonNullable<(typeof d.hedge)['3Y']>
    for (let i = off; i < HEDGE_N; i++) {
      const f = s.fut[i]
      if (f != null) s.fut[i] = f + 0.27
    }
    const broken = hedgeRows(d)[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(Math.abs((broken.beta as number) - (clean.beta as number))).toBeGreaterThan(0.05)
  })

  it('헤지 후 주간 = DV01 × 잔차σ × √5 — 잔차σ 는 **일별** bp 다', () => {
    const r = hedgeRows(hedgeDump(0))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(r.hedgedWeekly as number).toBeCloseTo(
      100 * (r.residSigma as number) * Math.sqrt(WEEK_DAYS),
      9,
    )
  })

  it('β 창은 26주 = 130영업일이고 관측 수가 그보다 크지 않다', () => {
    expect(BETA_WEEKS).toBe(26)
    const r = hedgeRows(hedgeDump(0))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(r.obs).toBeLessThanOrEqual(BETA_WEEKS * WEEK_DAYS)
  })

  it('헐거워짐 문턱은 리포트 각주의 1.25 다', () => {
    expect(LOOSE_THRESHOLD).toBe(1.25)
  })

  it('잔차가 0 이면 헐거워짐은 못 잰 것이다 — 0 으로 나누지 않는다', () => {
    const ds = days(HEDGE_N)
    const same = ds.map(() => 3)
    const r = hedgeRows(
      dump({
        hedge: {
          '3Y': {
            cashId: 'a', cashLabel: 'a', futId: 'b', futLabel: 'b', unit: '%',
            dates: ds, cash: same, fut: same,
          },
        },
      }),
    )[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(r.loosening).toBeNull()
    expect(r.loose).toBeNull()
  })

  it('헤지가 위험을 줄였으면 헤지 후가 헤지 전보다 작다', () => {
    const r = hedgeRows(hedgeDump(0))[0] as NonNullable<ReturnType<typeof hedgeRows>[0]>
    expect(r.hedgedWeekly as number).toBeLessThan(r.rawWeekly as number)
  })
})

/* ── 커브 변화 ────────────────────────────────────────────────────────────── */

describe('커브 변화 — 기준일 수준을 되짚는 단위 비대칭', () => {
  it('%행은 bp 를 100 으로 나누고 bp행은 그대로 뺀다', () => {
    const pct = urow({ label: '국고 3Y', now: 3.71, deltas: { d1: -4.5, mtd: null, ytd: null } })
    expect(baseLevel(pct, 'd1') as number).toBeCloseTo(3.755, 9)

    const bp = urow({
      label: '산금 3Y', kind: 'credit', unit: 'bp', now: 29.9,
      deltas: { d1: -0.3, mtd: null, ytd: null },
    })
    expect(baseLevel(bp, 'd1') as number).toBeCloseTo(30.2, 9)
  })

  it('변화분이 없으면 기준일 수준도 없다', () => {
    const r = urow({ label: '국고 3Y', now: 3.71 })
    expect(baseLevel(r, 'mtd')).toBeNull()
  })

  it('수준이 없으면 기준일 수준도 없다 — 0 에서 빼지 않는다', () => {
    const r = urow({ label: '국고 3Y', now: null, deltas: { d1: -4.5, mtd: null, ytd: null } })
    expect(baseLevel(r, 'd1')).toBeNull()
  })

  it('구간 이름은 라벨의 **마지막** 낱말이다 — 섹터 이름이 두 낱말일 수 있다', () => {
    expect(tenorOf('국고 1.5Y')).toBe('1.5Y')
    expect(tenorOf('BSS 6M')).toBe('6M')
    /* ★ 「첫 낱말 버리기」(= `lib/curve.ts` 의 규칙)로는 「AAA 3Y」가 나와 회사채 다섯 줄이
       전부 빈 칸이 됐다. 실측으로 잡은 결함이라 그 라벨을 시험에 못박는다. */
    expect(tenorOf('회사 AAA 3Y')).toBe('3Y')
    expect(tenorOf('회사 AA− 10Y')).toBe('10Y')
  })

  it('국고 행만 골라 막대와 선 둘의 자료를 만든다', () => {
    const rows = govtChange(UNIVERSE, 'mtd')
    expect(rows.map((r) => r.tenor)).toEqual(['3Y', '10Y'])
    const y3 = rows[0] as NonNullable<(typeof rows)[0]>
    /* 막대(bp)와 두 선(%)이 **서로 맞는다** — 선의 차 × 100 이 막대다 */
    expect(((y3.now as number) - (y3.base as number)) * 100).toBeCloseTo(y3.deltaBp as number, 9)
  })

  it('BSS 는 수준도 변화도 bp 라 ×100 이 없다', () => {
    const rows = bssChange(UNIVERSE, 'd1')
    const b = rows[0] as NonNullable<(typeof rows)[0]>
    expect(b.unit).toBe('bp')
    expect((b.now as number) - (b.base as number)).toBeCloseTo(b.deltaBp as number, 9)
  })
})

describe('섹터 표 — 행 순서를 바꾸지 않는다', () => {
  const rows = sectorChange(UNIVERSE, 'mtd')

  it('레거시가 준 순서대로 선다', () => {
    expect(rows.map((r) => r.label)).toEqual(['산금', '은행', '회사 AAA'])
  })

  it('열은 1Y·3Y·5Y·10Y 넷이고 없는 칸은 null 이다 — 0 이 아니다', () => {
    expect(SECTOR_COLS).toEqual(['1Y', '3Y', '5Y', '10Y'])
    const kdb = rows[0] as NonNullable<(typeof rows)[0]>
    expect(kdb.cells).toHaveLength(4)
    expect(kdb.cells[0]?.now).toBeNull() // 1Y 는 밑감에 없다
    expect(kdb.cells[1]?.now).toBe(29.9) // 3Y
    expect(kdb.cells[2]?.now).toBeNull() // 5Y 없다
    expect(kdb.cells[3]?.now).toBe(32) // 10Y
  })

  it('섹터 이름이 두 낱말이어도 칸이 찬다 — 실측 결함의 자리', () => {
    /* 「회사 AAA 3Y」 가 「AAA 3Y」 로 읽히던 때 이 줄이 전부 빈 칸이었고, 그 빈 칸이
       「스프레드가 없다」로 읽혔다. 이름 떼기와 구간 집기가 **짝**이어야 한다. */
    const cb = rows.find((r) => r.label === '회사 AAA') as NonNullable<(typeof rows)[0]>
    expect(cb.cells[1]?.now).toBe(49.6)
    expect(cb.cells[1]?.deltaBp).toBe(0.8)
  })
})

describe('변화 화면의 머리', () => {
  it('기울기에는 색을 안 입힌다 — 커브 포지션을 알아야 말할 수 있다', () => {
    const hs = changeHeadlines(UNIVERSE, 'mtd')
    expect(hs.find((h) => h.eyebrow.includes('3s10s'))?.good).toBe('none')
  })

  it('금리 칸은 내리면 좋다', () => {
    for (const h of changeHeadlines(UNIVERSE, 'mtd')) {
      if (h.unit === '%') expect(h.good).toBe('down')
    }
  })

  it('기울기 변화는 두 bp 변화의 차라 100 을 곱하지 않는다', () => {
    const hs = changeHeadlines(UNIVERSE, 'mtd')
    const s = hs.find((h) => h.eyebrow.includes('3s10s')) as NonNullable<(typeof hs)[0]>
    expect(s.d1 as number).toBeCloseTo(-41 - -30.5, 9)
    /* 수준 쪽은 %차라 ×100 이 붙는다 — 둘이 다른 규칙인 것이 요점이다 */
    expect(s.level as number).toBeCloseTo((4.005 - 3.71) * 100, 9)
  })

  it('기준이 바뀌면 눈썹과 수가 같이 바뀐다 — 열쇠도 달라진다', () => {
    const a = changeHeadlines(UNIVERSE, 'd1')[0] as NonNullable<Headline0>
    const b = changeHeadlines(UNIVERSE, 'ytd')[0] as NonNullable<Headline0>
    expect(a.key).not.toBe(b.key)
    expect(a.eyebrow).toContain('전일')
    expect(b.eyebrow).toContain('연초')
    expect(a.d1).not.toBe(b.d1)
  })
})

type Headline0 = ReturnType<typeof changeHeadlines>[0]

/* ── 팩터 분해 ────────────────────────────────────────────────────────────── */

function factorDump(over: Partial<FactorDump> = {}): FactorDump {
  /* 테너 둘 · 직교하는 벡터 둘. 손으로 셀 수 있는 모양을 고른다. */
  const r2 = Math.SQRT1_2
  const comp = (k: number, name: string, share: number, cum: number, vec: number[], sd: number) => ({
    k,
    name,
    means: '',
    share,
    cumShare: cum,
    sigma: sd,
    loadings: vec.map((x) => x * sd),
    vector: vec,
  })
  return {
    generated: '2026-11-02T09:00:00+09:00',
    today: '2026-11-02',
    asof: '2026-10-30',
    freshness: { asOf: '2026-10-30', today: '2026-11-02', ageBusinessDays: 0, level: 'current' },
    basis: '변동성 기준',
    signRule: ['PC1 레벨 — 로딩 합이 양수.'],
    scaleRule: '로딩은 √λ 로 재규격했다.',
    from: '2016-01-05',
    to: '2026-10-30',
    full: {
      tenors: ['3Y', '10Y'],
      obs: 2664,
      totalVariance: 100,
      components: [
        comp(1, '레벨', 90, 90, [r2, r2], 10),
        comp(2, '스팁', 10, 100, [-r2, r2], 3),
      ],
      eigenvalues: [90, 10],
    },
    recent: null,
    recentDays: 250,
    decomposition: {
      window: 5,
      total: [-4, -6],
      parts: [
        { k: 1, name: '레벨', score: -10 * r2, bp: [-5, -5] },
        { k: 2, name: '스팁', score: -2 * r2, bp: [1, -1] },
      ],
      residual: [0, 0],
    },
    sources: [],
    absent: [],
    ...over,
  }
}

describe('팩터 분해 — 읽고 표로 돌릴 뿐 셈하지 않는다', () => {
  const d = factorDump()

  it('한 줄에서 전체 = 기여 합 + 잔차가 맞는다', () => {
    for (const r of decompRows(d)) {
      const sum =
        r.parts.reduce((a: number, x) => a + (x ?? 0), 0) + (r.residual ?? 0)
      expect(sum).toBeCloseTo(r.total as number, 9)
    }
  })

  it('테너 순서를 바꾸지 않는다', () => {
    expect(decompRows(d).map((r) => r.tenor)).toEqual(['3Y', '10Y'])
  })

  it('적합도는 잔차의 크기로 잰다 — 잔차 0 이면 100%', () => {
    expect(decompFit(d)).toBeCloseTo(100, 9)
  })

  it('적합도와 설명력은 다른 수다 — 잔차가 커지면 적합도만 떨어진다', () => {
    const bad = factorDump({
      decomposition: { ...d.decomposition, residual: [-4, -6] },
    })
    /* 설명력(90%)은 그대로이고 적합도만 0 으로 내려앉는다 */
    expect(bad.full.components[0]?.share).toBe(90)
    expect(decompFit(bad)).toBeCloseTo(0, 9)
  })

  it('분해할 창이 없으면 못 잰 것이다 — 0% 가 아니다', () => {
    const none = factorDump({
      decomposition: { window: 5, total: null, parts: [], residual: null },
    })
    expect(decompFit(none)).toBeNull()
    expect(decompRows(none)[0]?.total).toBeNull()
  })

  it('첫 문장을 라이브러리가 짓는다 — 조사가 수에서 떨어지지 않게', () => {
    const s = factorSentence(d) as string
    /* 「90.0% 가」가 아니라 「90.0%가」여야 한다 */
    expect(s).toContain('90.0%가')
    expect(s).toContain('레벨')
  })

  it('성분이 없으면 문장도 없다', () => {
    const empty = factorDump({
      full: { tenors: [], obs: 0, totalVariance: 0, components: [], eigenvalues: [] },
    })
    expect(factorSentence(empty)).toBeNull()
  })
})

/* ── 페이퍼 북 ────────────────────────────────────────────────────────────── */

function pleg(over: Partial<PaperLeg> & { n: number }): PaperLeg {
  return {
    kind: 'irs',
    tenor: '3Y',
    side: 'receive',
    entry: '2026-09-22',
    level: 3.5,
    notional: 1e10,
    dv01: 1e7,
    tag: 'T',
    series: 'IRC-1Y-3Y',
    exit: null,
    exitLevel: null,
    mark: 3.4,
    markT: '2026-10-30',
    open: true,
    bp: -10,
    pnl: 1e7,
    why: null,
    knobs: null,
    knobsAt: null,
    ...over,
  }
}

function pgroup(over: Partial<PaperGroup> & { key: string }): PaperGroup {
  return {
    label: over.key,
    total: false,
    legs: [],
    open: 0,
    closed: 0,
    pnl: null,
    scoredPnl: null,
    scored: 0,
    pending: 0,
    netDv01: null,
    grossDv01: null,
    openNotional: null,
    clock: 'close',
    staleLegs: null,
    split: null,
    unit: 'bp',
    series: null,
    knobs: null,
    knobsMixed: null,
    entryT: null,
    exitT: null,
    entryV: null,
    now: null,
    nowBasis: null,
    delta: null,
    track: null,
    ...over,
  }
}

describe('페이퍼 북 — 상태기계', () => {
  it('열린 다리가 있으면 진행, 없으면 판정, pending 이 있으면 판정불가', () => {
    expect(groupState(pgroup({ key: 'a', open: 2, closed: 0 }))).toBe('open')
    expect(groupState(pgroup({ key: 'b', open: 0, closed: 2 }))).toBe('scored')
    expect(groupState(pgroup({ key: 'c', open: 2, closed: 0, pending: 1 }))).toBe('pending')
    /* 판정불가가 진행을 **이긴다** — 수를 못 매긴 것이 먼저다 */
    expect(groupState(pgroup({ key: 'd', open: 0, closed: 2, pending: 1 }))).toBe('pending')
  })

  it('마크가 없는 열린 다리는 판정불가다 — 0 으로 매기지 않는다', () => {
    expect(legState(pleg({ n: 1, open: true, mark: 3.4 }))).toBe('open')
    expect(legState(pleg({ n: 2, open: true, mark: null }))).toBe('pending')
    expect(legState(pleg({ n: 3, open: false, exitLevel: 3.3 }))).toBe('scored')
    expect(legState(pleg({ n: 4, open: false, exitLevel: null }))).toBe('pending')
  })

  it('판정이 끝난 것만 색을 쓸 수 있다 — 미판정은 잠금', () => {
    expect(isScored(pgroup({ key: 'a', open: 0, closed: 2 }))).toBe(true)
    expect(isScored(pgroup({ key: 'b', open: 1, closed: 1 }))).toBe(false)
    expect(isScored(pgroup({ key: 'c', open: 0, closed: 2, pending: 1 }))).toBe(false)
  })

  it('묶음의 legs 는 **번호**다 — 객체로 읽으면 자료가 없는 것처럼 보인다', () => {
    const legs = [pleg({ n: 1 }), pleg({ n: 2 }), pleg({ n: 8 })]
    const g = pgroup({ key: 'a', legs: [1, 8] })
    expect(legsOf(legs, g).map((l) => l.n)).toEqual([1, 8])
  })

  it('동결된 손잡이를 한 줄로 적고, 다리마다 다르면 그렇게 말한다', () => {
    const g = pgroup({ key: 'a', knobs: { lookback: 60, entryZ: 2 }, knobsMixed: false })
    expect(knobLine(g)).toBe('lookback 60 · entryZ 2')
    expect(knobLine(pgroup({ ...g, knobsMixed: true }))).toContain('다리마다 다름')
    /* 손잡이가 없으면 빈 글자 — 호출한 쪽이 「적혀 있지 않습니다」를 그린다 */
    expect(knobLine(pgroup({ key: 'b' }))).toBe('')
  })

  it('원 → 만원 환산은 한 곳이다', () => {
    expect(toManwon(63_649_052)).toBeCloseTo(6364.9052, 6)
    expect(toManwon(null)).toBeNull()
    expect(toManwon(0)).toBe(0) // 참 0 은 0 이다
  })
})

/* ── 낡음 ─────────────────────────────────────────────────────────────────── */

describe('덤프 나이', () => {
  it('달력일로 센다', () => {
    expect(dumpAgeDays(dump(), '2026-11-02')).toBe(3)
    expect(dumpAgeDays(dump(), '2026-10-30')).toBe(0)
  })

  it('날짜를 못 읽으면 못 잰 것이다', () => {
    expect(dumpAgeDays(dump(), 'nope')).toBeNull()
  })

  it('덤프가 없으면 빈칸이고, 사흘을 넘기면 일부다', () => {
    expect(dumpStatus(null, '2026-11-02')).toBe('empty')
    expect(dumpStatus({ asof: '2026-10-30' }, '2026-11-02')).toBe('live')
    expect(dumpStatus({ asof: '2026-10-30' }, '2026-11-05')).toBe('partial')
  })

  it('오늘은 서울 날짜다 — 서버 시간대를 따르지 않는다', () => {
    /* UTC 15:00 = KST 다음날 00:00. 서버가 UTC 면 하루 밀린다. */
    expect(seoulToday(new Date('2026-11-02T15:30:00Z'))).toBe('2026-11-03')
    expect(seoulToday(new Date('2026-11-02T14:30:00Z'))).toBe('2026-11-02')
  })
})
