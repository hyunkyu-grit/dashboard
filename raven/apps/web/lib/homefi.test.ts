import { describe, expect, it } from 'vitest'
import {
  AXIS_ORDER,
  CARRY_MONTHS,
  CURVE_PAIRS,
  FILL_MAX,
  FLY_LEGS,
  IRS_TENORS,
  MOM_DEFAULT,
  MOM_WINDOWS,
  ROLL_YEARS,
  Z_CLAMP,
  Z_LOOKBACK,
  Z_MIN_OBS,
  carryBp,
  clampZ,
  crossKrwPer100,
  crossSeries,
  curveBp,
  deltaOf,
  factorGrid,
  fillForward,
  flyBp,
  interpLinear,
  lastTwo,
  momentumBp,
  normAxes,
  normUnitOf,
  pickFirstLive,
  rebase,
  rollBp,
  swapSpreadBp,
  zObs,
  zScore,
  type Pt,
} from './homefi'

/* 홈의 파생 수 — **단위와 부호**를 못박는다.
 *
 * 왜 이 시험이 있나: 아래 수들은 전부 **덤프에 없어서 우리가 짓는 것**이다. 지어내는 수는
 * 틀려도 오류가 안 나고 그럴듯해 보인다 — 커브 부호가 뒤집혀도 그림은 멀쩡하고, 캐리에
 * `3/12` 를 빼먹어도 「캐리가 좀 크네」로 읽힌다. 그래서 **부호·단위·개수**를 수로 건다.
 */

const P = (xs: readonly (number | null)[], from = 0): Pt[] =>
  xs.map((v, i) => ({ t: `2026-01-${`${from + i + 1}`.padStart(2, '0')}`, v }))

describe('선형 보간 — KRX 가 선형을 쓴다', () => {
  const YS = [1, 2, 3, 5, 10]
  const LV = [3.0, 3.2, 3.4, 3.8, 4.4]

  it('마디 위에서는 마디 값 그대로다', () => {
    expect(interpLinear(YS, LV, 3)).toBeCloseTo(3.4, 12)
    expect(interpLinear(YS, LV, 10)).toBeCloseTo(4.4, 12)
  })

  it('마디 사이는 선형이다 — 2.75Y 는 2Y 와 3Y 를 3:1 로 가른다', () => {
    expect(interpLinear(YS, LV, 2.75)).toBeCloseTo(3.2 + (3.4 - 3.2) * 0.75, 12)
    expect(interpLinear(YS, LV, 4.75)).toBeCloseTo(3.4 + (3.8 - 3.4) * ((4.75 - 3) / 2), 12)
  })

  it('⛔ **외삽을 안 한다** — 축 밖은 `null` 이다(끝 값을 늘이지 않는다)', () => {
    expect(interpLinear(YS, LV, 0.5)).toBeNull()
    expect(interpLinear(YS, LV, 30)).toBeNull()
  })

  it('못 잰 마디는 **없는 마디**다 — 0 으로 읽지 않는다', () => {
    /* 3Y 가 비면 2Y~5Y 를 바로 잇는다. 0 으로 읽으면 커브가 바닥을 친다. */
    const holed = [3.0, 3.2, null, 3.8, 4.4]
    expect(interpLinear(YS, holed, 3)).toBeCloseTo(3.2 + (3.8 - 3.2) / 3, 12)
    expect(interpLinear(YS, holed, 3)).toBeGreaterThan(3)
  })

  it('마디가 하나도 없으면 `null`', () => {
    expect(interpLinear(YS, [null, null, null, null, null], 3)).toBeNull()
    expect(interpLinear([], [], 3)).toBeNull()
  })
})

/* ★★★ **2026-11-12 에 마디가 여섯이 됐다.** [OWNER] 「6m 9m 가 궁금한 건 … **Curve Fly
   BSS 에서** 궁금한거임」 ⇒ `risk.json::swap` 이 이미 싣고 있던 `6M`·`9M` 을 마디로 올리고
   **단기가 다리로 든 줄만** 더했다(커브 셋 · 플라이 하나).
   ⇒ 그래서 이 시험이 묻는 것이 바뀌었다: 앞 판은 「**모든** 조합인가」였는데 이제 조합이
   전부가 아니다(6C2=15 중 아홉 · 6C3=20 중 다섯). 「모든 조합」을 단언하면 35줄을 세우라는
   말이 되고 그건 상자를 굴린다 ⇒ **「목록이 이것이고, 순서가 지켜졌나」**를 묻는다. */
describe('커브와 플라이 — IRS 6M·9M·1·3·5·10 에서', () => {
  it('마디는 여섯이고 커브가 **아홉**, 플라이가 **다섯**이다', () => {
    expect(IRS_TENORS).toHaveLength(6)
    expect(CURVE_PAIRS).toHaveLength(9)
    expect(FLY_LEGS).toHaveLength(5)
  })

  it('커브 아홉 — 목록 그대로이고 **짧은 것이 앞**이다', () => {
    const ord = new Map(IRS_TENORS.map((t, i) => [t, i]))
    expect(CURVE_PAIRS.map((p) => p.id)).toEqual([
      '6Ms9Ms',
      '6Ms1s',
      '9Ms1s',
      '1s3s',
      '1s5s',
      '1s10s',
      '3s5s',
      '3s10s',
      '5s10s',
    ])
    for (const p of CURVE_PAIRS) {
      expect(ord.get(p.short)).toBeLessThan(ord.get(p.long) as number)
    }
    expect(new Set(CURVE_PAIRS.map((p) => p.id)).size).toBe(9)
  })

  it('플라이 다섯 — 목록 그대로이고 **가운데가 가운데**다', () => {
    const ord = new Map(IRS_TENORS.map((t, i) => [t, i]))
    expect(FLY_LEGS.map((f) => f.id)).toEqual([
      '6Ms9Ms1s',
      '1s3s5s',
      '1s3s10s',
      '1s5s10s',
      '3s5s10s',
    ])
    for (const f of FLY_LEGS) {
      expect(ord.get(f.a)).toBeLessThan(ord.get(f.m) as number)
      expect(ord.get(f.m)).toBeLessThan(ord.get(f.b) as number)
    }
  })

  it('★ **달 마디는 이름에 `M` 을 단다** — `6s` 는 6년으로 읽힌다', () => {
    /* [OWNER 2026-11-12] 「그냥 6s라고 해버리면 헷갈리니까 6Ms1s 이런식으로」.
       `5s10s` 와 한 표에 서므로 `6s9s` 로 적으면 **6년-9년**으로 읽힌다. */
    const ids = [...CURVE_PAIRS.map((p) => p.id), ...FLY_LEGS.map((f) => f.id)]
    const monthly = [...CURVE_PAIRS, ...FLY_LEGS].filter((x) =>
      Object.values(x).some((v) => typeof v === 'string' && /^\d+M$/.test(v)),
    )
    expect(monthly.length, '달 마디가 든 줄이 하나도 없다').toBeGreaterThan(0)
    for (const x of monthly) expect(x.id, `${x.id} 에 달 표시가 없다`).toContain('M')
    /* 해 마디만 든 줄에는 `M` 이 **없어야** 한다 — 안 그러면 위 단언이 공짜로 통과한다. */
    for (const id of ids.filter((i) => !i.includes('M'))) expect(id).toMatch(/^\d+s/)
  })

  it('커브 = **긴 − 짧은** 이고 단위는 bp — 우상향에서 양수', () => {
    expect(curveBp(3.0, 3.25)).toBeCloseTo(25, 10)
    expect(curveBp(3.25, 3.0)).toBeCloseTo(-25, 10)
    expect(curveBp(3.0, null)).toBeNull()
  })

  it('플라이 = **2 × 가운데 − 양 날개** 이고 단위는 bp', () => {
    /* 1Y 3.00 · 3Y 3.30 · 5Y 3.50 ⇒ 2×3.30 − 3.00 − 3.50 = +0.10% = +10bp */
    expect(flyBp(3.0, 3.3, 3.5)).toBeCloseTo(10, 10)
    /* 직선 커브(볼록 0)는 0 이다 — 부호가 아니라 **값**으로 건다. */
    expect(flyBp(3.0, 3.25, 3.5)).toBeCloseTo(0, 10)
    expect(flyBp(3.0, null, 3.5)).toBeNull()
  })

  it('스왑스프레드 = **IRS − 국고**(같은 테너, bp)', () => {
    expect(swapSpreadBp(3.7425, 3.737)).toBeCloseTo(0.55, 8)
    /* 부호를 못박는다 — 국고가 더 높으면 음수다. */
    expect(swapSpreadBp(3.8225, 4.0)).toBeLessThan(0)
    expect(swapSpreadBp(null, 3.737)).toBeNull()
  })
})

describe('덤프에서 고르기 — **있는 필드 먼저**', () => {
  const cells = [
    { id: 'fsw-3Y-KTB', now: -2.6 },
    { id: 'fsw-10Y-KTB', now: null },
    { id: 'bsw-3Y-KTB', now: 0.6 },
  ]

  it('적은 순서대로 보고 **값이 든 첫 칸**을 고른다', () => {
    expect(pickFirstLive(cells, ['fsw-3Y-KTB', 'bsw-3Y-KTB'])?.id).toBe('fsw-3Y-KTB')
  })

  it('이름은 있는데 **값이 없으면** 넘어간다 — 「선언만 하고 빈 칸」을 안 세운다', () => {
    expect(pickFirstLive(cells, ['fsw-10Y-KTB', 'bsw-3Y-KTB'])?.id).toBe('bsw-3Y-KTB')
  })

  it('하나도 없으면 `null` — 화면이 `-` 를 둔다', () => {
    expect(pickFirstLive(cells, ['fsw-10Y-KTB'])).toBeNull()
    expect(pickFirstLive(cells, ['없는이름'])).toBeNull()
  })
})

describe('앞메우기 — **2영업일 한도**', () => {
  it('한도가 2 다', () => {
    expect(FILL_MAX).toBe(2)
  })

  it('빈 칸 둘까지는 앞 값으로 메운다', () => {
    expect(fillForward(P([1, null, null, 4])).map((p) => p.v)).toEqual([1, 1, 1, 4])
  })

  it('셋째 칸부터는 **안 메운다** — 선이 끊긴다', () => {
    expect(fillForward(P([1, null, null, null, 5])).map((p) => p.v)).toEqual([1, 1, 1, null, 5])
  })

  it('끊긴 뒤 값이 다시 오면 거기서 다시 센다', () => {
    expect(fillForward(P([1, null, null, null, null, 6, null])).map((p) => p.v)).toEqual([
      1,
      1,
      1,
      null,
      null,
      6,
      6,
    ])
  })

  it('앞에 값이 **하나도 없으면** 안 메운다(뒤에서 끌어오지 않는다)', () => {
    expect(fillForward(P([null, null, 3])).map((p) => p.v)).toEqual([null, null, 3])
  })
})

describe('끝 두 점과 전일 변화', () => {
  it('마지막 값과 **바로 앞 칸**을 본다', () => {
    expect(lastTwo(P([1, 2, 3]))).toEqual({ now: 3, prev: 2 })
    expect(deltaOf(P([3.0, 3.2]))).toBeCloseTo(0.2, 12)
  })

  it('바로 앞 칸이 비면 `null` — 건너뛴 날을 「전일」로 치지 않는다', () => {
    expect(lastTwo(P([1, null, 3]))).toEqual({ now: 3, prev: null })
    expect(deltaOf(P([1, null, 3]))).toBeNull()
  })
})

describe('엔원 — **파생이지 받은 수가 아니다**', () => {
  it('달러원 ÷ 달러엔 × 100', () => {
    expect(crossKrwPer100(1346.1, 157.93)).toBeCloseTo((1346.1 / 157.93) * 100, 10)
  })

  it('한쪽이 못 잰 값이면 **결과도 못 잰 값**이다 — 0 으로 메우지 않는다', () => {
    expect(crossKrwPer100(1346.1, null)).toBeNull()
    expect(crossKrwPer100(null, 157.93)).toBeNull()
    expect(crossKrwPer100(1346.1, 0)).toBeNull()
  })

  it('계열은 **날짜 교집합**에서만 선다 — 한쪽만 있는 날은 버린다', () => {
    const krw: Pt[] = [
      { t: '2026-11-02', v: 1333.55 },
      { t: '2026-11-03', v: 1346.1 },
      { t: '2026-11-04', v: 1350 },
    ]
    const jpy: Pt[] = [
      { t: '2026-11-02', v: 157.5 },
      { t: '2026-11-03', v: 157.93 },
    ]
    const out = crossSeries(krw, jpy)
    expect(out.map((p) => p.t)).toEqual(['2026-11-02', '2026-11-03'])
    expect(out[1]?.v).toBeCloseTo((1346.1 / 157.93) * 100, 10)
    /* 변화율을 **빼서 어림하지 않는다** — 날마다 다시 셈한 두 수의 차다. */
    const d = (out[1]?.v as number) - (out[0]?.v as number)
    expect(d).toBeCloseTo((1346.1 / 157.93) * 100 - (1333.55 / 157.5) * 100, 10)
  })
})

describe('정규화 — **단위가 정한다**', () => {
  it('금리·스프레드는 bp, 가격·환율은 %', () => {
    expect(normUnitOf('%')).toBe('bp')
    expect(normUnitOf('bp')).toBe('bp')
    expect(normUnitOf('px')).toBe('%')
  })

  it('bp 모드는 **0 에서 출발**하고 수준 차 × 100 이다', () => {
    const out = rebase(P([3.5, 3.52, 3.48]), '%')
    expect(out[0]?.v).toBe(0)
    expect(out[1]?.v).toBeCloseTo(2, 8)
    expect(out[2]?.v).toBeCloseTo(-2, 8)
  })

  it('이미 bp 인 계열은 **곱하지 않는다**', () => {
    const out = rebase(P([0.6, 2.6, -1.4]), 'bp')
    expect(out[0]?.v).toBe(0)
    expect(out[1]?.v).toBeCloseTo(2, 10)
  })

  it('% 모드도 **0 에서 출발**하고 비율이다', () => {
    const out = rebase(P([100, 110, 90]), 'px')
    expect(out[0]?.v).toBe(0)
    expect(out[1]?.v).toBeCloseTo(10, 10)
    expect(out[2]?.v).toBeCloseTo(-10, 10)
  })

  it('기준은 **창 안에서 값이 있는 첫 점**이다 — 앞이 비어도 0 에서 출발한다', () => {
    const out = rebase(P([null, 3.5, 3.55]), '%')
    expect(out[0]?.v).toBeNull()
    expect(out[1]?.v).toBe(0)
    expect(out[2]?.v).toBeCloseTo(5, 8)
  })

  it('기준이 없거나 % 모드의 기준이 0 이면 계열이 통째로 `null` — ∞ 를 안 그린다', () => {
    expect(rebase(P([null, null]), '%').every((p) => p.v == null)).toBe(true)
    expect(rebase(P([0, 10]), 'px').every((p) => p.v == null)).toBe(true)
  })

  it('단위가 섞이면 **축이 둘**이고 순서는 왼쪽 bp · 오른쪽 %', () => {
    expect(normAxes(['%', 'bp'])).toEqual(['bp'])
    expect(normAxes(['px'])).toEqual(['%'])
    expect(normAxes(['%', 'px'])).toEqual(['bp', '%'])
    expect(normAxes(['px', '%'])).toEqual(['bp', '%'])
    expect(AXIS_ORDER).toEqual(['bp', '%'])
  })

  it('⛔ 한 축에 bp 와 % 가 같이 설 수 없다 — 섞이면 반드시 둘이다', () => {
    expect(normAxes(['%', 'bp', 'px'])).toHaveLength(2)
  })
})

describe('FI 팩터 — 셋 다 양수가 롱에 유리', () => {
  it('캐리 = (수익률 − 조달) × **3/12** 이고 bp 다', () => {
    expect(CARRY_MONTHS).toBe(3)
    /* 3.737% − 3.34% = 0.397% = 39.7bp · × 3/12 ⇒ 9.925bp */
    expect(carryBp(3.737, 3.34)).toBeCloseTo(9.925, 8)
    /* 3/12 를 빼먹으면 **네 배**가 된다 — 그 자리를 수로 건다. */
    expect(carryBp(3.737, 3.34)).toBeCloseTo((3.737 - 3.34) * 100 * 0.25, 8)
  })

  it('조달이 더 높으면 캐리가 **음수**다', () => {
    expect(carryBp(3.0, 3.5)).toBeLessThan(0)
    expect(carryBp(null, 3.34)).toBeNull()
  })

  it('롤은 **0.25년** 내려간 자리를 보고, 우상향 커브에서 **양수**다', () => {
    expect(ROLL_YEARS).toBe(0.25)
    const YS = [1, 2, 3, 5, 10]
    const UP = [3.0, 3.2, 3.4, 3.8, 4.4]
    expect(rollBp(YS, UP, 3)).toBeGreaterThan(0)
    expect(rollBp(YS, UP, 5)).toBeGreaterThan(0)
    expect(rollBp(YS, UP, 10)).toBeGreaterThan(0)
    /* 3Y: 3.40 − y(2.75) = 3.40 − 3.35 = 0.05% = 5bp */
    expect(rollBp(YS, UP, 3)).toBeCloseTo(5, 8)
  })

  it('우하향 커브에서는 롤이 **음수**다', () => {
    const YS = [1, 2, 3, 5, 10]
    const DOWN = [4.4, 3.8, 3.4, 3.2, 3.0]
    expect(rollBp(YS, DOWN, 3)).toBeLessThan(0)
  })

  it('롤의 아래 다리가 축 밖이면 `null` — 외삽하지 않는다', () => {
    expect(rollBp([1, 2, 3], [3, 3.2, 3.4], 1)).toBeNull()
  })

  it('모멘텀은 **금리가 내렸을 때 양수**다', () => {
    /* 3영업일 전 3.80 → 오늘 3.70 ⇒ −(3.70 − 3.80) = +10bp */
    expect(momentumBp([3.8, 3.78, 3.75, 3.7], 3)).toBeCloseTo(10, 8)
    expect(momentumBp([3.6, 3.65, 3.68, 3.7], 3)).toBeCloseTo(-10, 8)
  })

  it('창보다 짧은 계열에서는 `null` — 0 이 아니다', () => {
    expect(momentumBp([3.7, 3.7], 3)).toBeNull()
    expect(momentumBp([], 3)).toBeNull()
  })

  it('모멘텀 토글은 셋이고 기본이 3M 이다', () => {
    expect(MOM_WINDOWS.map((w) => w.key)).toEqual(['1M', '3M', '6M'])
    expect(MOM_WINDOWS.map((w) => w.days)).toEqual([21, 63, 126])
    expect(MOM_DEFAULT).toBe('3M')
  })
})

describe('z 점수 — ±2 에서 자르고, 120 미만이면 색이 없다', () => {
  const steady = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i))

  it('창은 1년(250영업일)이고 문턱이 120 · 자르는 자리가 2 다', () => {
    expect(Z_LOOKBACK).toBe(250)
    expect(Z_MIN_OBS).toBe(120)
    expect(Z_CLAMP).toBe(2)
  })

  it('관측이 **120 미만이면 `null`** — 수는 서고 색만 없다', () => {
    const short = steady(119, (i) => i % 7)
    expect(zScore(short, 3)).toBeNull()
    expect(zObs(short)).toBe(119)
  })

  it('120 이 되면 센다', () => {
    const ok = steady(120, (i) => i % 7)
    expect(zScore(ok, 3)).not.toBeNull()
  })

  it('못 잰 날은 **창에서 빠진다** — 0 으로 세지 않는다', () => {
    const holed: (number | null)[] = [...steady(119, (i) => i % 7), null, null]
    expect(zScore(holed, 3)).toBeNull()
    expect(zObs(holed)).toBe(119)
  })

  it('표준편차가 0 이면 `null` — 「늘 같은 값」과 「평균이다」를 안 섞는다', () => {
    expect(zScore(steady(200, () => 5), 5)).toBeNull()
  })

  it('±2 **밖은 잘린다** — 색이 더 짙어지지 않는다', () => {
    expect(clampZ(5)).toBe(1)
    expect(clampZ(-5)).toBe(-1)
    expect(clampZ(2)).toBe(1)
    expect(clampZ(-2)).toBe(-1)
    expect(clampZ(1)).toBeCloseTo(0.5, 12)
    expect(clampZ(0)).toBe(0)
    expect(clampZ(null)).toBeNull()
  })
})

describe('3 × 3 판 — 토글은 **모멘텀 열만** 바꾼다', () => {
  /* 200일 × 마디 다섯. 날마다 조금씩 내려가는 우상향 커브(롤 양수·모멘텀 양수). */
  const YEARS = [1, 2, 3, 5, 10]
  const BASE = [3.0, 3.2, 3.4, 3.8, 4.4]
  const N = 200
  const dates = Array.from({ length: N }, (_, i) => `d${i}`)
  const levels = BASE.map((b) => Array.from({ length: N }, (_, i) => b - i * 0.002))
  const funding = Array.from({ length: N }, () => 2.5)
  const rows = [
    { id: 'short', label: 'Short', tenor: '3Y', years: 3 },
    { id: 'mid', label: 'Mid', tenor: '5Y', years: 5 },
    { id: 'long', label: 'Long', tenor: '10Y', years: 10 },
  ]
  const input = { dates, years: YEARS, levels, funding, rows }

  it('줄이 셋이고 Short·Mid·Long 이다', () => {
    const g = factorGrid(input, 63)
    expect(g.map((r) => r.id)).toEqual(['short', 'mid', 'long'])
    expect(g.map((r) => r.tenor)).toEqual(['3Y', '5Y', '10Y'])
  })

  it('우상향·하락 커브에서 **셋 다 양수**다', () => {
    for (const r of factorGrid(input, 63)) {
      expect(r.carry.bp, `${r.id} carry`).toBeGreaterThan(0)
      expect(r.roll.bp, `${r.id} roll`).toBeGreaterThan(0)
      expect(r.mom.bp, `${r.id} mom`).toBeGreaterThan(0)
    }
  })

  it('★ 토글을 바꾸면 **모멘텀만** 바뀐다 — 캐리·롤은 한 자리도 안 움직인다', () => {
    const a = factorGrid(input, 21)
    const b = factorGrid(input, 126)
    expect(a.map((r) => r.carry)).toEqual(b.map((r) => r.carry))
    expect(a.map((r) => r.roll)).toEqual(b.map((r) => r.roll))
    expect(a.map((r) => r.mom.bp)).not.toEqual(b.map((r) => r.mom.bp))
  })

  it('관측이 120 미만이면 z 가 `null` 이고 `n` 이 그 수를 들고 있다', () => {
    const short = { ...input, dates: dates.slice(0, 100), levels: levels.map((v) => v.slice(0, 100)), funding: funding.slice(0, 100) }
    for (const r of factorGrid(short, 63)) {
      expect(r.carry.z).toBeNull()
      expect(r.carry.n).toBeLessThan(120)
    }
  })

  it('캐리가 `3/12` 를 쓴다 — 판이 낱개 함수와 같은 수를 낸다', () => {
    const g = factorGrid(input, 63)
    const last = N - 1
    const y3 = (levels[2] as number[])[last] as number
    expect(g[0]?.carry.bp).toBeCloseTo(carryBp(y3, 2.5) as number, 10)
  })
})
