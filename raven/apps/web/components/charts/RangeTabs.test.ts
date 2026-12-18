import { describe, expect, it } from 'vitest'
import {
  RANGES,
  daySpan,
  hasMonthlyTime,
  medianStepDays,
  normalizeTime,
  rangeFits,
  rangeStart,
  sliceRange,
  type Point,
} from './RangeTabs'

/* 기간 고르개의 산수 — **창을 자르는 일과 「그 창을 보여 줄 수 있나」는 다른 물음**이다.
 *
 * 둘을 섞으면 화면이 거짓말을 한다: 1년치뿐인 자료에 `5Y` 칸을 두면 눌러도 1년이 나오고,
 * 사람은 「5년 동안 이랬구나」로 읽는다. 그래서 자르는 함수와 **켤지 정하는 함수**를 나눴고
 * 여기서 둘 다 잡는다.
 *
 * ★ 2026-11-03 둘째 판: **점 수로 세던 자를 날짜로 바꿨다.** 아래 「간격이 다른 계열」
 *   묶음이 그 결함을 직접 집는다 — 옛 판(`points.slice(-21)`)으로 되돌리면 그 묶음이
 *   빨개진다(되돌려서 확인했다: 4건 실패). */

/** 달력일로 연속한 날들. **영업일이 아니다** — 자가 날짜라 간격만 맞으면 된다. */
const days = (n: number, from = '2026-01-01', stepDays = 1): Point[] => {
  const out: Point[] = []
  const d = new Date(`${from}T00:00:00Z`)
  for (let i = 0; i < n; i++) {
    out.push({ t: d.toISOString().slice(0, 10), v: i })
    d.setUTCDate(d.getUTCDate() + stepDays)
  }
  return out
}

/** **영업일** 픽스처 — 주말을 건너뛴다. 덤프가 싣는 250점이 이 꼴이고, 달력일로
 *  250점을 만들면 249일밖에 안 걸쳐 「1Y」가 못 찬다(실제로 첫 판이 그렇게 빨개졌다). */
const bdays = (n: number, from = '2025-11-03'): Point[] => {
  const out: Point[] = []
  const d = new Date(`${from}T00:00:00Z`)
  while (out.length < n) {
    const wd = d.getUTCDay()
    if (wd !== 0 && wd !== 6) out.push({ t: d.toISOString().slice(0, 10), v: out.length })
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

describe('시각 꼴 고르기', () => {
  it('세 꼴을 하나로 — 달만 있는 것은 그 달 1일', () => {
    expect(normalizeTime('2026-11-02')).toBe('2026-11-02')
    expect(normalizeTime('2021-09')).toBe('2021-09-01')
    expect(normalizeTime('202109')).toBe('2021-09-01')
  })

  it('못 읽는 꼴은 `null` — 0 이나 오늘로 메우지 않는다', () => {
    expect(normalizeTime('2026')).toBeNull()
    expect(normalizeTime('')).toBeNull()
    expect(normalizeTime('2026-13-99x')).toBeNull()
  })

  it('달만 있는 계열을 **이름으로** 가른다', () => {
    expect(hasMonthlyTime([{ t: '2021-09', v: 1 }])).toBe(true)
    expect(hasMonthlyTime(days(3))).toBe(false)
  })

  it('달력일 셈이 월말·윤년을 넘는다', () => {
    expect(daySpan('2026-01-01', '2026-02-01')).toBe(31)
    expect(daySpan('2024-02-28', '2024-03-01')).toBe(2) // 2024 는 윤년
  })
})

describe('기간 자르기', () => {
  it('뒤에서부터 센다 — 가장 최근이 끝에 남는다', () => {
    const p = days(250)
    const cut = sliceRange(p, '1M')
    expect(cut[cut.length - 1]).toEqual(p[p.length - 1])
    // 1M = 달력 31일이라 **일별 계열에서는 32점**(양 끝 포함)
    expect(cut.length).toBe(32)
  })

  it('창의 왼쪽 끝은 **마지막 점의 날짜**에서 센다 — 오늘이 아니다', () => {
    const p = days(40, '2020-01-01')
    expect(rangeStart(p, '1M')).toBe('2020-01-09') // 2020-02-09 − 31일
  })

  it('자료가 창보다 짧으면 **있는 만큼만** 준다 — 없는 날을 지어내지 않는다', () => {
    expect(sliceRange(days(10), '1Y').length).toBe(10)
  })

  it('빈 자료는 빈 채로 — 경계에서 안 터진다', () => {
    for (const r of RANGES) expect(sliceRange([], r.key)).toEqual([])
  })

  it('YTD 는 **마지막 점의 해**로 자른다 — 오늘 날짜가 아니다', () => {
    const p = [...days(4, '2025-12-28'), ...days(5, '2026-01-02')] // 12-28~31 · 01-02~06
    expect(p.filter((x) => x.t < '2026-01-01').length).toBe(4)
    const cut = sliceRange(p, 'YTD')
    expect(cut.every((x) => x.t >= '2026-01-01')).toBe(true)
    expect(cut.length).toBe(5)
  })
})

/* ⛔ **심은 결함을 집는 묶음.** 옛 판은 `points.slice(-21)` 이었다 — 「영업일 간격」이라는
 *   전제가 숨어 있었고, 실측한 계열 절반에서 그 전제가 깨진다. */
describe('간격이 다른 계열 — 점 수로 세면 창이 거짓말을 한다', () => {
  it('주간 계열(7일 간격)의 1M 은 **다섯 점 안쪽**이다 — 21점이 아니다', () => {
    const weekly = days(357, '2020-01-01', 7) // macro_bbg.policy 실측 간격
    const cut = sliceRange(weekly, '1M')
    expect(cut.length).toBeLessThanOrEqual(5)
    // 옛 판은 21점 = 147일 = 약 5개월을 「1M」이라 적었다
    expect(daySpan(cut[0]!.t, cut[cut.length - 1]!.t)).toBeLessThanOrEqual(31)
  })

  it('사건 계열(금통위, 약 118일 간격)의 1Y 는 **7년이 아니다**', () => {
    const events = days(22, '2020-01-17', 118) // KORP7DR·bok.base 실측 간격
    const cut = sliceRange(events, '1Y')
    expect(daySpan(cut[0]!.t, cut[cut.length - 1]!.t)).toBeLessThanOrEqual(366)
    expect(cut.length).toBeLessThan(events.length)
  })

  it('월간 계열(약 30일)의 6M 은 **일곱 점 안쪽**이다', () => {
    const monthly = days(81, '2020-01-31', 31) // fx.reer 실측 간격
    expect(sliceRange(monthly, '6M').length).toBeLessThanOrEqual(7)
  })

  it('계열의 간격을 **재서** 말할 수 있다', () => {
    expect(medianStepDays(days(50, '2026-01-01', 1))).toBe(1)
    expect(medianStepDays(days(50, '2026-01-01', 7))).toBe(7)
    expect(medianStepDays([])).toBeNull()
  })
})

describe('계단 계열은 창 왼쪽 밖의 점 하나를 끌어온다', () => {
  it('창 안에 점이 한 개뿐이면 바로 앞 관측을 붙여 **선이 되게** 한다', () => {
    const events = days(22, '2020-01-17', 118)
    const plain = sliceRange(events, '1M')
    const anchored = sliceRange(events, '1M', { anchor: true })
    expect(plain.length).toBeLessThan(2)
    expect(anchored.length).toBe(plain.length + 1)
    // 끌어온 점은 **지어낸 것이 아니라 원래 자료의 점**이다
    expect(events).toContainEqual(anchored[0])
  })

  /* ⛔ 실측 2026-11-03: 「창 안에 둘 미만일 때만」으로 뒀더니 **한국 기준금리 선이 1Y 창의
   *   3월에서 시작**했다(창 안 관측이 둘이라 안 걸렸다). 선이 창 한가운데서 갑자기 시작하면
   *   「그 전에는 자료가 없다」로 읽히는데, 사실은 그 전 값이 그대로 이어지고 있었다. */
  it('창 안에 둘 이상 있어도 **늘** 끌어온다 — 계단선이 창 왼쪽에서 시작하게', () => {
    const events = days(22, '2020-01-17', 118)
    const plain = sliceRange(events, '1Y')
    const anchored = sliceRange(events, '1Y', { anchor: true })
    expect(plain.length).toBeGreaterThanOrEqual(2)
    expect(anchored.length).toBe(plain.length + 1)
    expect(anchored[0]!.t < plain[0]!.t).toBe(true)
  })

  it('끌어온 점은 **원래 자료의 점**이다 — 날짜를 창 끝으로 옮겨 적지 않는다', () => {
    const events = days(22, '2020-01-17', 118)
    const anchored = sliceRange(events, '1Y', { anchor: true })
    expect(events).toContainEqual(anchored[0])
    expect(anchored[0]!.t).not.toBe(rangeStart(events, '1Y'))
  })

  it('창 왼쪽 밖에 점이 없으면 아무것도 안 붙인다', () => {
    const p = days(30)
    expect(sliceRange(p, '1Y', { anchor: true })).toEqual(sliceRange(p, '1Y'))
  })

  it('`anchor` 를 안 주면 창 밖을 절대 안 넘본다 — 기본값이 창을 넓히지 않는다', () => {
    const events = days(22, '2020-01-17', 118)
    const from = rangeStart(events, '1Y') as string
    for (const p of sliceRange(events, '1Y')) expect(p.t >= from).toBe(true)
  })
})

describe('그 창을 보여 줄 수 있나', () => {
  it('창의 8할을 **날짜로** 못 채우면 끈다', () => {
    // 덤프가 싣는 꼴 — 250영업일은 364일을 걸치므로 1Y 가 찬다
    expect(rangeFits(bdays(250), '1Y')).toBe(true)
    expect(rangeFits(bdays(100), '1Y')).toBe(false)
    expect(rangeFits(bdays(100), '3M')).toBe(true)
  })

  it('달력일로 촘촘한 250점은 1Y 를 **못 채운다** — 점 수가 아니라 걸친 날짜가 자다', () => {
    expect(daySpan(days(250)[0]!.t, days(250)[249]!.t)).toBe(249)
    expect(rangeFits(days(250), '1Y')).toBe(false)
  })

  it('주간 계열은 짧은 창도 **켠다** — 점이 적은 것과 창이 빈 것은 다르다', () => {
    const weekly = days(357, '2020-01-01', 7)
    for (const r of RANGES) expect(rangeFits(weekly, r.key)).toBe(true)
  })

  it('창 안에 값이 하나뿐이면 끈다 — 점 하나는 선이 아니다', () => {
    const events = days(22, '2020-01-17', 118)
    expect(rangeFits(events, '1M')).toBe(false)
    expect(rangeFits(events, '1Y')).toBe(true)
  })

  it('값이 전부 `null` 이면 어느 창도 못 채운다 — 못 잰 것은 0 이 아니다', () => {
    const blank = days(250).map((p) => ({ ...p, v: null }))
    for (const r of RANGES) expect(rangeFits(blank, r.key)).toBe(false)
  })

  it('빈 자료는 어느 창도 못 채운다', () => {
    for (const r of RANGES) expect(rangeFits([], r.key)).toBe(false)
  })

  it('못 채우는 창이 **실제로 생긴다** — 전부 true 로 통과하지 않는다', () => {
    const short = days(30)
    expect(RANGES.filter((r) => !rangeFits(short, r.key)).length).toBeGreaterThan(0)
  })
})

describe('가진 것만 내건다', () => {
  it('덤프가 싣는 것보다 긴 창을 칸으로 두지 않는다 (3년 = 750영업일)', () => {
    /* ★ 상한이 250 → **750** 으로 올랐다. [OWNER 2026-11-03] 「덤프 연수가 3년(약
     *   750영업일)으로 정해졌다」 — 덤프 레인이 커브 이력을 그만큼 싣는다. `5Y` 는 넣지
     *   않는다(오너가 3년을 골랐다). 이 상한이 「가진 것만 내건다」의 못이고, 다음 사람이
     *   `5Y`·`10Y` 를 더하면 **여기가 먼저 빨개진다.** */
    const longest = RANGES.map((r) => (r.bd === 'ytd' ? 0 : r.bd))
    expect(Math.max(...longest)).toBeLessThanOrEqual(750)
  })

  it('★ 1년치 계열에서 3Y 는 **꺼진다** — 눌러도 1년이 나오는 칸을 켜지 않는다', () => {
    expect(rangeFits(bdays(250), '3Y')).toBe(false)
    expect(rangeFits(bdays(250), '1Y')).toBe(true)
  })

  it('★ 3년치 계열에서 3Y 가 **켜진다** — 덤프가 길어지면 코드를 안 고쳐도 된다', () => {
    expect(rangeFits(bdays(750), '3Y')).toBe(true)
  })

  it('창은 짧은 것부터 긴 것 순이다 — 눈이 왼쪽에서 오른쪽으로 읽는다', () => {
    const num = RANGES.filter((r) => r.bd !== 'ytd').map((r) => r.bd as number)
    expect([...num].sort((a, b) => a - b)).toEqual(num)
  })

  it('영업일 환산과 달력일 자가 **서로 어긋나지 않는다** (영업일 ≈ 달력일 × 5/7)', () => {
    for (const r of RANGES) {
      if (r.bd === 'ytd' || r.span === 'ytd') continue
      expect(r.span).toBeGreaterThan(r.bd)
      expect(Math.abs(r.bd / r.span - 5 / 7)).toBeLessThan(0.08)
    }
  })
})
