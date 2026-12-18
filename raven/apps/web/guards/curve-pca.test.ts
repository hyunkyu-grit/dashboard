import { describe, expect, it } from 'vitest'
import {
  type CurvePcaModel,
  FLY_DEFS,
  MODEL_TENORS,
  PCA_SIGNAL_Z,
  SPREAD_DEFS,
  curvePcaModel,
  flyHedge,
  halfLife,
  spreadHedge,
} from '@/lib/curvePcaModel'

/* 커브 트레이드 PCA 모형의 관문 — **합성 커브만 쓴다. 덤프를 안 읽는다.**
 *
 * ★★★ **왜 덤프를 끊었나** [OWNER 2026-12-01 14:05]. 앞 판은 `public/data/risk.json` 과
 *   `risk_factor.json` 을 **그날 것으로** 읽었고, 그래서 **같은 코드가 어제는 17/17 이고
 *   오늘은 16/17** 이었다. 그런 관문은 모형이 깨졌는지를 못 말한다 — 덤프가 움직였는지를
 *   말한다. ⇒ 입력을 **이 파일 안에서 짓는다.** 덤프 대사는 관문의 일이 아니라
 *   `check_dump_consumers.py` 와 화면의 「없는 idiom」 몫이다.
 *
 * ★ 합성 커브는 **명세의 테너 전부**로 짓는다(2026-12-02 부터 **열넷**: 6M~30Y).
 *   덤프가 테너를 잃는 날에도 모형은 있는 것만으로 서야 하고, 그것은 ⓖ 가 묻는다.
 *
 * ★★★ **햇수를 «손으로 적지 않는다» — 2026-12-02.** 앞 판은 `YEARS = [1,2,3,5,7,10,15,20]`
 *   을 박아 뒀고, 테너가 여덟에서 열넷으로 늘자 `YEARS[8..13]` 이 `undefined` 가 되어
 *   로딩이 전부 `NaN` 이 됐다 — 관문 **31개가 한꺼번에** 빨개졌는데 그 빨강은 모형이
 *   아니라 **고정표가 낡았다**는 뜻이었다. ⇒ 테너 이름에서 **센다**. 이 리포의 「손으로
 *   적은 수는 늘 낡은 쪽에 선다」가 시험 파일에도 그대로 걸린다.
 */

//  `string[]` 로 넓혀 둔다 — 좁은 합집합이면 `indexOf(변수)` 가 타입에서 막힌다.
const TENORS: string[] = [...MODEL_TENORS]

/** `6M`·`1.5Y`·`30Y` → 햇수. 모형의 테너 이름 짜임을 **한 자리**에서 읽는다. */
function yearsOf(t: string): number {
  const m = /^([0-9.]+)([MY])$/.exec(t)
  if (!m) throw new Error(`테너 이름을 못 읽었다: ${t}`)
  const v = Number(m[1])
  return m[2] === 'M' ? v / 12 : v
}

const YEARS = TENORS.map(yearsOf)
const N = TENORS.length

/** 되풀이되는 난수 — 씨를 적으면 빨간 줄을 **그대로 다시** 만들 수 있다. */
function lcg(seed: number): () => number {
  let s = (seed * 1103515245 + 12345) & 0x7fffffff
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff - 0.5
  }
}

/** 영업일 날짜 — 「주 1회 재추정」이 **ISO 주**를 보므로 실제 날짜가 있어야 한다. */
function businessDays(start: string, n: number): string[] {
  const out: string[] = []
  const d = new Date(Date.parse(`${start}T00:00:00Z`))
  while (out.length < n) {
    const wd = d.getUTCDay()
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

const L_LEVEL = YEARS.map(() => 1)
const MID = Math.log(YEARS[0] as number) / 2 + Math.log(YEARS[N - 1] as number) / 2
const L_SLOPE = YEARS.map((y) => Math.log(y) - MID)
const L_BELLY = YEARS.map((y) => -((Math.log(y) - Math.log(5)) ** 2) + 1)

/**
 * 합성 IRS 커브 — 요인 **셋이 지은 일간 변화**를 누적해 수준(%)을 만든다.
 * `idio` 는 테너 하나에만 얹는 고유 잡음(잔차 z 를 시험하는 자리).
 */
function syntheticCurve(
  opts: { days?: number; seed?: number; noise?: number; idio?: { tenor: string; sd: number } } = {},
): { levels: (number | null)[][]; tenors: string[]; dates: string[] } {
  const days = opts.days ?? 400
  const rnd = lcg(opts.seed ?? 7)
  const noise = opts.noise ?? 0
  const idioAt = opts.idio ? TENORS.indexOf(opts.idio.tenor) : -1
  const dates = businessDays('2023-01-02', days)
  //  수준(bp)을 누적한다 — 0 일은 평평한 300bp 에서 시작.
  const lvBp: number[][] = [Array.from({ length: N }, () => 300)]
  for (let t = 1; t < days; t++) {
    const f1 = rnd() * 6
    const f2 = rnd() * 3
    const f3 = rnd() * 1.5
    const prev = lvBp[t - 1] as number[]
    lvBp.push(
      Array.from({ length: N }, (_, i) => {
        const step =
          f1 * (L_LEVEL[i] as number) + f2 * (L_SLOPE[i] as number) + f3 * (L_BELLY[i] as number) + rnd() * noise
        return (prev[i] as number) + step
      }),
    )
  }
  /*  고유 잡음은 **수준에 바로** 얹고 **AR(1)** 로 둔다 — 까닭 둘.
      ⒈ 누적하면(랜덤워크) 요인이 흡수한다.
      ⒉ ★★★ **너무 크면 제가 «넷째 요인»이 되어 상위 셋에 올라탄다.** 처음 판은
        σ=4bp 를 i.i.d. 로 얹었고, 그 **일간 변화** σ(≈5.7bp)가 참 요인 셋보다 커서
        PCA 가 그것을 요인으로 집어 **잔차에서 사라졌다**(그래서 20Y 가 이겼다).
        AR(1) 은 수준에선 또렷하고 **변화에선 작아** 상위 셋 밖에 머문다. */
  if (idioAt >= 0 && opts.idio) {
    const r2 = lcg(991)
    const phi = 0.8
    const inno = opts.idio.sd * Math.sqrt(1 - phi * phi) * 3.464
    let e = 0
    for (let t = 0; t < days; t++) {
      e = phi * e + r2() * inno
      ;(lvBp[t] as number[])[idioAt] = (lvBp[t]?.[idioAt] as number) + e
    }
  }
  const levels: (number | null)[][] = Array.from({ length: N }, (_, i) =>
    Array.from({ length: days }, (_, t) => (lvBp[t]?.[i] as number) / 100),
  )
  return { levels, tenors: TENORS, dates }
}

const SMALL = { windowBd: 120, zWindowBd: 60 } as const

function build(
  o: Parameters<typeof syntheticCurve>[0] = {},
  opts: { windowBd?: number; zWindowBd?: number } = SMALL,
): CurvePcaModel {
  const { levels, tenors, dates } = syntheticCurve(o)
  const m = curvePcaModel(levels, tenors, dates, opts)
  expect(m).not.toBeNull()
  return m as CurvePcaModel
}

/* ───────────────────────────── ⓐ 부호 규약 ───────────────────────────── */

describe('ⓐ 부호 규약 — 고유벡터의 ±를 고정한다', () => {
  /*  ★ 씨를 여덟 개 돌린다. 뒤집기 코드를 지우면 **적어도 하나**가 빨개진다 —
      고유분해의 부호는 입력에 따라 임의로 나오기 때문이다. 한 씨로는 조용히 통과한다. */
  for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
    it(`씨 ${seed} — PC1 전부상승 · PC2 스티프닝 · PC3 벨리(5Y)`, () => {
      const m = build({ seed, noise: 0.4 })
      const l1 = m.loadings[0]?.points.map((p) => p.now as number) as number[]
      const l2 = m.loadings[1]?.points.map((p) => p.now as number) as number[]
      const l3 = m.loadings[2]?.points.map((p) => p.now as number) as number[]
      //  PC1 + = 전부 상승 ⇒ 로딩 합이 양수
      expect(l1.reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
      //  PC2 + = 스티프닝 ⇒ 장기(20Y) 로딩 > 단기(1Y) 로딩
      expect(l2[TENORS.indexOf('20Y')] as number).toBeGreaterThan(l2[TENORS.indexOf('1Y')] as number)
      //  PC3 + = 벨리(**5Y**) 상승 vs 양끝 — 명세가 5Y 라 적었다(가운데 칸이 아니다)
      const belly = 2 * (l3[TENORS.indexOf('5Y')] as number) - (l3[0] as number) - (l3[N - 1] as number)
      expect(belly).toBeGreaterThan(0)
    })
  }

  it('로딩은 단위벡터다 — 적정가가 자를 두 번 먹지 않는다', () => {
    const m = build()
    for (const pc of m.loadings) {
      const norm = Math.sqrt(pc.points.reduce((a, p) => a + (p.now as number) ** 2, 0))
      expect(norm).toBeCloseTo(1, 9)
    }
  })
})

/* ──────────────────── ⓑ 헤지 비율 — 중립이 1e-9 안 ──────────────────── */

describe('ⓑ 헤지 비율 — 요인 노출이 0 이다', () => {
  it('플라이가 PC1·PC2 노출을 1e-9 안에서 지운다', () => {
    const m = build()
    const l1 = m.loadings[0]?.points.map((p) => p.now as number) as number[]
    const l2 = m.loadings[1]?.points.map((p) => p.now as number) as number[]
    //  명세의 플라이 넷 전부 — 합성 커브는 20Y 가 있어 `5s10s20s` 도 선다.
    const legs: [string, string, string][] = [
      ['1Y', '2Y', '3Y'],
      ['2Y', '5Y', '10Y'],
      ['3Y', '5Y', '10Y'],
      ['5Y', '10Y', '20Y'],
    ]
    for (const [w1, belly, w2] of legs) {
      const i1 = TENORS.indexOf(w1)
      const ib = TENORS.indexOf(belly)
      const i2 = TENORS.indexOf(w2)
      const ab = flyHedge(
        [l1[i1] as number, l1[ib] as number, l1[i2] as number],
        [l2[i1] as number, l2[ib] as number, l2[i2] as number],
      )
      expect(ab).not.toBeNull()
      const [a, b] = ab as [number, number]
      //  자리 = 날개 −a · 벨리 +1 · 날개 −b (DV01 단위)
      const e1 = (l1[ib] as number) - a * (l1[i1] as number) - b * (l1[i2] as number)
      const e2 = (l2[ib] as number) - a * (l2[i1] as number) - b * (l2[i2] as number)
      expect(Math.abs(e1)).toBeLessThan(1e-9)
      expect(Math.abs(e2)).toBeLessThan(1e-9)
    }
  })

  it('스프레드가 PC1 노출을 1e-9 안에서 지운다', () => {
    const m = build()
    const l1 = m.loadings[0]?.points.map((p) => p.now as number) as number[]
    for (const [short, long] of [
      ['2Y', '5Y'],
      ['2Y', '10Y'],
      ['3Y', '10Y'],
      ['5Y', '10Y'],
      ['10Y', '20Y'],
    ] as [string, string][]) {
      const il = TENORS.indexOf(long)
      const is = TENORS.indexOf(short)
      const x = spreadHedge(l1[il] as number, l1[is] as number) as number
      expect(x).not.toBeNull()
      expect(Math.abs((l1[il] as number) - x * (l1[is] as number))).toBeLessThan(1e-9)
    }
  })

  it('특이한 2×2 는 비율을 지어내지 않고 `null` 이다', () => {
    //  두 날개가 PC1·PC2 에서 완전히 같으면 벨리를 둘로 못 가른다.
    expect(flyHedge([1, 2, 1], [3, 4, 3])).toBeNull()
    expect(spreadHedge(1, 0)).toBeNull()
  })

  it('화면 글자가 모양을 지킨다 — 「1 : x」와 「a : 1 : b」', () => {
    const m = build()
    for (const t of m.trades) {
      if (t.hedge == null) continue
      if (t.kind === 'spread') expect(t.hedge).toMatch(/^1 : -?\d+\.\d{2}$/)
      else expect(t.hedge).toMatch(/^-?\d+\.\d{2} : 1 : -?\d+\.\d{2}$/)
    }
  })
})

/* ──────────────── ⓒ 반감기 — 아는 phi 를 되찾는다 ──────────────── */

describe('ⓒ 반감기 — 합성 AR(1)', () => {
  function ar1(phi: number, n: number, seed = 42): number[] {
    const rnd = lcg(seed)
    const out: number[] = [0]
    for (let t = 1; t < n; t++) out.push(phi * (out[t - 1] as number) + rnd() * 2)
    return out
  }

  for (const phi of [0.5, 0.8, 0.9, 0.95]) {
    it(`phi ${phi} → 반감기 ${(-Math.LN2 / Math.log(phi)).toFixed(2)}일을 되찾는다`, () => {
      const got = halfLife(ar1(phi, 20000))
      expect(got).not.toBeNull()
      //  추정이라 정확히 같을 수 없다 — 참값의 ±8% 안이면 된다.
      const want = -Math.LN2 / Math.log(phi)
      expect(Math.abs((got as number) - want) / want).toBeLessThan(0.08)
    })
  }

  it('진동·상수·너무 짧은 계열은 `null` — 「-」로 적을 자리다', () => {
    //  부호가 번갈아 뒤집히는 계열(phi<0)
    expect(halfLife(Array.from({ length: 400 }, (_, t) => (t % 2 === 0 ? 1 : -1)))).toBeNull()
    //  상수 계열 — 분모가 0
    expect(halfLife(Array.from({ length: 50 }, () => 3))).toBeNull()
    expect(halfLife([1, 2])).toBeNull()
    //  발산하는 계열(phi>1)은 추정값도 1 을 넘어 `null` 이다
    const up: number[] = [1]
    for (let t = 1; t < 300; t++) up.push(1.02 * (up[t - 1] as number))
    expect(halfLife(up)).toBeNull()
  })

  /*  ★★★ **실측으로 드러난 구멍 — 랜덤워크는 「-」로 안 떨어진다.**
      OLS 의 phî 는 **아래로 치우친다**(Dickey–Fuller). 참 phi 가 1 이어도 표본 4,000 에서
      phî ≈ 0.9973 이 나오고 반감기가 **258일**로 선다 — z 창이 261일인데 반감기가 258일이면
      그 창으로는 **못 잰 것**이고, 그런데도 화면에는 수가 선다.
      ⇒ 명세의 `phi >= 1` 문은 **실제 자료에서 거의 안 울린다.** 수를 가릴지(창보다 긴
        반감기는 「-」) 는 **오너 결정**이라 여기서는 고치지 않고 **사실을 못으로 박는다.** */
  it('⚠ 랜덤워크의 반감기는 창보다 길게 나온다 — 명세의 phi>=1 문이 안 울린다', () => {
    const rnd = lcg(5)
    const rw: number[] = [0]
    for (let t = 1; t < 4000; t++) rw.push((rw[t - 1] as number) + rnd() * 2)
    const hl = halfLife(rw)
    expect(hl).not.toBeNull()
    //  창(261일)보다 길다 = 이 창으로는 평균회귀를 못 봤다는 뜻이다
    //  실측 258.3일 — 창 261일에 거의 같다(= 이 창으로는 평균회귀를 못 봤다)
    expect(hl as number).toBeGreaterThan(200)
  })
})

/* ──────────────── ⓓ 잔차와 z — 정의대로 서는가 ──────────────── */

describe('ⓓ 잔차·z', () => {
  it('잔차가 로딩 셋에 **직교**한다 — 3인자가 설명한 몫이 안 남았다', () => {
    const m = build({ noise: 0.5 })
    const gap = m.tenorRows.map((r) => r.gapBp as number)
    for (const pc of m.loadings) {
      let dot = 0
      for (let i = 0; i < N; i++) dot += (gap[i] as number) * (pc.points[i]?.now as number)
      expect(Math.abs(dot)).toBeLessThan(1e-9)
    }
  })

  it('`z = gapBp / sigmaBp` 다 — 평균을 빼지 않는다(명세)', () => {
    const m = build({ noise: 0.5, idio: { tenor: '10Y', sd: 3 } })
    for (const r of [...m.tenorRows, ...m.trades]) {
      if (r.z == null || r.sigmaBp == null || r.gapBp == null) continue
      expect(Math.abs(r.gapBp / r.sigmaBp - r.z)).toBeLessThan(1e-12)
      //  부호가 **반드시 같다** — 평균을 빼면 갈릴 수 있고, 이 모형은 안 뺀다.
      expect(Math.sign(r.z)).toBe(Math.sign(r.gapBp))
    }
  })

  it('`gapBp = nowBp − fairBp` 가 1e-9 안에서 선다', () => {
    const m = build({ noise: 0.5 })
    for (const r of [...m.tenorRows, ...m.trades]) {
      if (r.gapBp == null || r.nowBp == null || r.fairBp == null) continue
      expect(Math.abs(r.nowBp - r.fairBp - r.gapBp)).toBeLessThan(1e-9)
    }
  })

  it('스프레드·플라이의 잔차는 **테너 잔차의 같은 조합**이다', () => {
    const m = build({ noise: 0.5 })
    const g = Object.fromEntries(m.tenorRows.map((r) => [r.tenor, r.gapBp as number]))
    const sp = m.trades.find((t) => t.name === '2Y/10Y')
    expect(sp).toBeDefined()
    expect(Math.abs((sp?.gapBp as number) - ((g['10Y'] as number) - (g['2Y'] as number)))).toBeLessThan(1e-9)
    const fly = m.trades.find((t) => t.name === '2Y/5Y/10Y')
    expect(fly).toBeDefined()
    const want = 2 * (g['5Y'] as number) - (g['2Y'] as number) - (g['10Y'] as number)
    expect(Math.abs((fly?.gapBp as number) - want)).toBeLessThan(1e-9)
  })

  it('고유 잡음을 얹은 테너의 σ 가 가장 크다 — z 가 그 자료를 본다', () => {
    /*  ⚠ `noise` 를 **0 으로** 둔다. 걸음에 얹는 잡음은 **누적**돼 랜덤워크가 되고
        3인자가 덜 먹은 꼬리가 양끝(20Y)에 쌓인다 — 그러면 이 시험이 고유 잡음을
        **못 가린다**(처음에 20Y 가 이겨서 빨개졌다). 원인을 하나로 두고 묻는다. */
    const m = build({ noise: 0, idio: { tenor: '7Y', sd: 0.25 } })
    const byTenor = Object.fromEntries(m.tenorRows.map((r) => [r.tenor, r.sigmaBp as number]))
    const biggest = m.tenorRows.reduce((a, b) => ((b.sigmaBp ?? -1) > (a.sigmaBp ?? -1) ? b : a))
    expect(biggest.tenor).toBe('7Y')
    //  나머지 테너는 **정확히** 3인자라 잔차가 0 에 붙는다 ⇒ 7Y 만 또렷하다
    //  실측: 7Y σ=0.1838bp · 그 밖 0.024~0.061bp · 20Y 는 자의 바닥 아래라 `null`
    expect(byTenor['7Y'] as number).toBeGreaterThan(0.05)
    for (const r of m.tenorRows) {
      if (r.tenor === '7Y') continue
      //  ⚠ `null` 을 수로 비교하지 않는다 — 바닥 아래로 떨어진 자리는 **못 잰 것**이다
      if (r.sigmaBp == null) continue
      expect(r.sigmaBp).toBeLessThan(byTenor['7Y'] as number)
    }
  })

  it('잡음 없는 순수 3인자 커브는 잔차가 0 이라 z 를 **안 짓는다**', () => {
    const m = build({ noise: 0 })
    for (const r of m.tenorRows) {
      expect(Math.abs(r.gapBp as number)).toBeLessThan(1e-6)
      /*  ⚠ 「σ 가 0 이면 null」을 **부동소수에 기대하지 않는다** — 잔차가 1e-14 쯤이면
          σ 도 1e-14 라 0 이 아니고 z 는 0/0 아닌 유한한 수가 된다(처음에 그래서 빨개졌다).
          못으로 박을 참된 불변식은 **자와 수가 둘 다 0 에 붙는다**는 것이다. */
      expect(r.sigmaBp == null || (r.sigmaBp as number) < 1e-6).toBe(true)
      /*  ★★★ 이 자리가 **모형의 결함을 하나 드러냈다**(실측 2026-12-01). 자와 수가 둘 다
          1e-7 쯤이면 `z = 잔차 ÷ σ` 가 **0÷0** 이라 O(1) 로 나오고, 처음 판은 |z| 가
          1.5 를 넘어 **잡음을 「Cheap」으로** 읽었다. `sd()` 는 **정확히 0** 일 때만
          `null` 을 주므로 그 문이 안 막았다. ⇒ 모형에 자의 바닥
          `PCA_SIGMA_FLOOR_BP = 0.01bp` 를 두고, 여기서 **「못 잰다」로 떨어지는지**를 센다. */
      expect(r.z).toBeNull()
    }
  })

  /* ★★★ **신호는 «Cheap» 하나다 — 2026-12-02** [OWNER 4.3] 「신호 = "Cheap" only when
   *   z >= +1.5; **otherwise blank**」. 앞 판은 `z <= -1.5` 에 `'Rich'` 를 줬다.
   * ⚠ 이 시험이 **그 구멍을 지킨다**: `'Rich'` 를 되살리면 아래 `not.toBe('Rich')` 가
   *   아니라 **`toBeNull()`** 이 빨개진다(비싼 줄이 실제로 생기는 씨를 골랐다). */
  it('신호는 z ≥ +1.5 의 Cheap 하나다 — 비싼 쪽은 빈 칸이다', () => {
    expect(PCA_SIGNAL_Z).toBe(1.5)
    const m = build({ noise: 0.5, idio: { tenor: '10Y', sd: 3 } })
    let cheap = 0
    let rich = 0
    for (const t of m.trades) {
      if (t.z == null) {
        expect(t.signal).toBeNull()
        continue
      }
      if (t.z >= 1.5) {
        expect(t.signal).toBe('Cheap')
        cheap += 1
      } else {
        //  −1.5 아래도 **빈 칸**이다. 여기서 'Rich' 가 나오면 명세가 되돌려진 것이다.
        expect(t.signal).toBeNull()
        if (t.z <= -1.5) rich += 1
      }
    }
    //  둘 다 0 이면 시험이 아무것도 안 물은 것이다 — 씨가 쓸모없어진 날 알아야 한다.
    expect(cheap).toBeGreaterThan(0)
    expect(rich).toBeGreaterThan(0)
  })
})

/* ─────────── ⓔ 「10Y 에 +10bp」 — z 가 «오른다»(최대가 아니다) ─────────── */

describe('ⓔ 10Y 에 +10bp', () => {
  /*  ★★★ [OWNER 2026-12-01 14:05] 이 자리는 **「10Y 가 최대가 된다」를 묻지 않는다.**
      3인자가 그 충격의 일부를 흡수하므로 다른 테너의 잔차도 같이 움직이고, 10Y 가
      최대가 되는지는 **그날 커브의 다른 잔차에 달린 우연**이다. 앞 판이 그것을 못으로
      박아 덤프가 움직이면 빨개졌다. 물어야 하는 것은 **방향**이다. */
  it('10Y 잔차 z 가 오르고, 잔차는 10bp 에서 흡수분만큼 깎인 만큼 오른다', () => {
    const base = syntheticCurve({ noise: 0.5 })
    const before = curvePcaModel(base.levels, base.tenors, base.dates, SMALL) as CurvePcaModel
    expect(before).not.toBeNull()

    const i10 = TENORS.indexOf('10Y')
    const lifted = base.levels.map((row, i) =>
      i === i10 ? row.map((v, t) => (t === row.length - 1 ? (v as number) + 0.1 : v)) : row,
    )
    const after = curvePcaModel(lifted, base.tenors, base.dates, SMALL) as CurvePcaModel
    expect(after).not.toBeNull()

    const z0 = before.tenorRows[i10]?.z as number
    const z1 = after.tenorRows[i10]?.z as number
    const g0 = before.tenorRows[i10]?.gapBp as number
    const g1 = after.tenorRows[i10]?.gapBp as number

    //  ⒈ z 가 **오른다**
    expect(z1).toBeGreaterThan(z0)
    //  ⒉ 잔차가 오른다 — 그러나 **10bp 보다 적다**(3인자가 일부를 먹는다)
    const rise = g1 - g0
    expect(rise).toBeGreaterThan(1)
    expect(rise).toBeLessThan(10)
    //  ⒊ 「먹힌 몫」이 실제로 0 이 아니다 — 아니면 ⒉ 의 상한이 공허해진다
    expect(10 - rise).toBeGreaterThan(0.1)
  })

  it('+10bp 가 10Y 를 **최대로 만들 의무는 없다** — 조합 수가 같이 움직인다', () => {
    //  충격은 10Y 를 쓰는 스프레드/플라이에도 반드시 비친다(여기가 참된 불변식이다).
    const base = syntheticCurve({ noise: 0.5 })
    const i10 = TENORS.indexOf('10Y')
    const lifted = base.levels.map((row, i) =>
      i === i10 ? row.map((v, t) => (t === row.length - 1 ? (v as number) + 0.1 : v)) : row,
    )
    const b = curvePcaModel(base.levels, base.tenors, base.dates, SMALL) as CurvePcaModel
    const a = curvePcaModel(lifted, base.tenors, base.dates, SMALL) as CurvePcaModel
    const gap = (m: CurvePcaModel, name: string) => m.trades.find((t) => t.name === name)?.gapBp as number
    //  2Y/10Y = 10Y − 2Y ⇒ 10Y 가 오르면 이 스프레드의 잔차도 오른다
    expect(gap(a, '2Y/10Y')).toBeGreaterThan(gap(b, '2Y/10Y'))
    //  2Y/5Y/10Y = 2×5Y − 2Y − 10Y ⇒ 10Y 가 오르면 이 플라이의 잔차는 내린다
    expect(gap(a, '2Y/5Y/10Y')).toBeLessThan(gap(b, '2Y/5Y/10Y'))
  })
})

/* ──────────── ⓕ 요인 움직임 · 설명력 · 유사도 · 재추정 ──────────── */

describe('ⓕ 요인·신뢰도', () => {
  it('순수 3인자 커브의 설명력 합이 99.9% 를 넘는다', () => {
    const m = build({ noise: 0 })
    const sum = m.explained.reduce<number>((acc, x) => acc + (x ?? 0), 0)
    expect(sum).toBeGreaterThan(99.9)
    //  내림차순이다 — PC1 이 가장 크다
    expect(m.explained[0] as number).toBeGreaterThan(m.explained[1] as number)
    expect(m.explained[1] as number).toBeGreaterThan(m.explained[2] as number)
  })

  it('요인 움직임 셋이 1주 변화와 그 z 를 다 센다', () => {
    const m = build({ noise: 0.4 })
    expect(m.factors).toHaveLength(3)
    expect(m.factors.map((f) => f.name)).toEqual(['레벨 PC1', '커브 PC2', '플라이 PC3'])
    //  PC 색은 오너가 정한 셋이고 **회색이 없다**(회색은 기준 표시 몫이다)
    expect(m.factors.map((f) => f.color)).toEqual(['#474747', '#3E6496', '#C08A3E'])
    for (const f of m.factors) {
      expect(Number.isFinite(f.chg1wBp as number)).toBe(true)
      expect(Number.isFinite(f.z as number)).toBe(true)
      //  1년 자로 잰 1주 변화가 6σ 를 넘으면 자가 틀린 것이다
      expect(Math.abs(f.z as number)).toBeLessThan(6)
    }
  })

  it('로딩 유사도가 [0,1] 안이고 같은 자료면 1 에 붙는다', () => {
    const m = build({ noise: 0.4 })
    for (const s of m.similarity) {
      if (s == null) continue
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(1 + 1e-12)
    }
    //  PC1 은 1년이 지나도 모양이 거의 안 바뀐다 — 그게 이 수의 쓸모다
    expect(m.similarity[0] as number).toBeGreaterThan(0.9)
  })

  it('재추정 날이 **그 주의 첫 거래일**이고 마지막 날보다 뒤가 아니다', () => {
    const m = build()
    expect(m.refitDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(m.refitDate <= m.asof).toBe(true)
    //  한 주 안이다 — 영업일 다섯을 넘으면 「주 1회」가 아니다
    const gapDays = (Date.parse(m.asof) - Date.parse(m.refitDate)) / 86400000
    expect(gapDays).toBeGreaterThanOrEqual(0)
    expect(gapDays).toBeLessThanOrEqual(6)
  })

  it('창이 글자 그대로 보고된다 — 화면이 출처 줄에 적는 수다', () => {
    const m = build()
    expect(m.windowBd).toBe(SMALL.windowBd)
    expect(m.zWindowBd).toBe(SMALL.zWindowBd)
    expect(m.obs).toBeGreaterThanOrEqual(SMALL.windowBd)
  })
})

/* ──────────── ⓖ 자료가 모자랄 때 — 지어내지 않는다 ──────────── */

describe('ⓖ 모자란 자료', () => {
  it('적합 창보다 짧으면 `null` — 짧은 표본으로 요인을 안 짓는다', () => {
    const { levels, tenors, dates } = syntheticCurve({ days: 80 })
    expect(curvePcaModel(levels, tenors, dates, SMALL)).toBeNull()
  })

  it('z 창이 안 차면 z·σ·반감기가 `null` 이고 수준은 그대로 선다', () => {
    //  적합은 되지만 꼬리가 모자란 자리 — 날 130, 적합 120, z 창 400
    const { levels, tenors, dates } = syntheticCurve({ days: 130, noise: 0.4 })
    const m = curvePcaModel(levels, tenors, dates, { windowBd: 120, zWindowBd: 400 })
    expect(m).not.toBeNull()
    for (const r of (m as CurvePcaModel).tenorRows) {
      expect(r.z).toBeNull()
      expect(r.sigmaBp).toBeNull()
      //  수준과 적정가는 그대로 선다 — 못 세는 것은 **자**(σ)뿐이다
      expect(Number.isFinite(r.nowBp as number)).toBe(true)
      expect(Number.isFinite(r.fairBp as number)).toBe(true)
    }
    for (const t of (m as CurvePcaModel).trades) {
      expect(t.z).toBeNull()
      expect(t.halfLifeBd).toBeNull()
      expect(t.signal).toBeNull()
    }
  })

  it('★ 덤프가 테너를 잃으면 **있는 것만** 쓰고 없는 것을 이름으로 적는다', () => {
    /*  옛 `risk.json::swap` 이 바로 이 꼴이었다 — 그래서 7Y·15Y·20Y 가 빈 줄이었다.
        ★ 기대값을 **이름으로 나열하지 않는다**: 테너가 열넷이면 못 지은 이름이 400을
          넘고, 그 목록을 손으로 적으면 테너가 또 늘 때 **이 줄이 낡는다**(위 `YEARS` 사고).
          묻는 것은 수가 아니라 **규칙**이다: 남은 테너로 지을 수 있는 것만 서고,
          나머지는 전부 `skippedTrades` 에 **빠짐없이** 적힌다. */
    const keep = ['1Y', '2Y', '3Y', '5Y', '10Y']
    const idx = keep.map((t) => TENORS.indexOf(t))
    const { levels, dates } = syntheticCurve({ noise: 0.4 })
    const m = curvePcaModel(
      idx.map((i) => levels[i] as (number | null)[]),
      keep,
      dates,
      SMALL,
    ) as CurvePcaModel
    expect(m).not.toBeNull()
    expect(m.tenors).toEqual(keep)
    //  없는 테너는 **명세에서 빠진 것 전부**다
    expect([...m.missingTenors]).toEqual(TENORS.filter((t) => !keep.includes(t)))
    //  선 트레이드의 다리는 **전부 남은 테너**다
    const kept = new Set(keep)
    for (const t of m.trades) {
      for (const leg of t.name.split('/')) expect(kept.has(leg)).toBe(true)
    }
    //  후보 = 선 것 + 건너뛴 것, 빠짐없이. C(5,2)+C(5,3) = 10+10 = 20
    expect(m.trades.length + m.skippedTrades.length).toBe(
      SPREAD_DEFS.length + FLY_DEFS.length,
    )
    expect(m.trades.length).toBe(20)
    //  건너뛴 것에는 **없는 테너가 반드시** 끼어 있다
    for (const name of m.skippedTrades) {
      expect(name.split('/').some((leg) => !kept.has(leg))).toBe(true)
    }
  })

  it('테너가 넷 미만이면 모형을 안 짓는다', () => {
    const { levels, dates } = syntheticCurve()
    expect(curvePcaModel([levels[0] as (number | null)[]], ['1Y'], dates, SMALL)).toBeNull()
  })

  /* ★ 2026-12-02: 옛 판은 **6M·1.5Y** 를 「명세 밖」의 예로 썼는데 그 둘은 이제 **명세
   *   안**이다(테너 열넷). 창고에 **있으나 명세에 없는** 다섯(6Y·8Y·9Y·11Y·25Y) 중
   *   하나로 갈았다 — 덤프가 더 주더라도 적합이 **안 받아야** 한다(로딩이 바뀐다). */
  it('명세에 없는 테너(25Y)는 **적합에 안 들인다**', () => {
    const { levels, dates } = syntheticCurve({ noise: 0.4 })
    expect(TENORS).not.toContain('25Y')
    const m = curvePcaModel(
      [...levels, levels[0] as (number | null)[]],
      [...TENORS, '25Y'],
      dates,
      SMALL,
    ) as CurvePcaModel
    expect(m).not.toBeNull()
    expect(m.tenors).toEqual(TENORS)
    expect(m.tenors).not.toContain('25Y')
  })

  it('빈 칸이 있는 날은 통째로 빠진다 — 0 으로 메우지 않는다', () => {
    const { levels, tenors, dates } = syntheticCurve({ noise: 0.4 })
    const holed = levels.map((row, i) => (i === 3 ? row.map((v, t) => (t === 10 ? null : v)) : row))
    const m = curvePcaModel(holed, tenors, dates, SMALL) as CurvePcaModel
    const full = curvePcaModel(levels, tenors, dates, SMALL) as CurvePcaModel
    expect(m.obs).toBe(full.obs - 1)
  })
})

/* ─────── ⓘ 물려받은 못 하나 — «옛» 두 셈의 1e-12 일치를 합성 자료로 지킨다 ─────── */

describe('ⓘ 옛 수준 PCA 둘이 여전히 같은 수다', () => {
  /*  ★★★ **왜 이 묶음이 남았나.** 앞 판의 관문은 `_pca.ts::pcaBoard`(화면)와
      `lib/curvePca.ts::pcaResidualZ`(스프레드 탭의 「PCA z」 열)가 **1e-12 안에서 같다**를
      못으로 박고 있었다. 그 둘은 **수준**을 적합하는 옛 셈이고 새 모형과는 다른 물건이라
      새 모형에는 걸리지 않는다 — 그러나 **둘 다 아직 살아 있다**(`/curve/rates` 와
      `/curve/spreads` 가 쓴다). 그 못을 그냥 빼면 **쓰이는 코드의 유일한 대사가 없어진다.**
      ⇒ 못은 남기고 **입력만 덤프에서 합성으로** 바꾼다(오너 규칙 ⒈).
      ⚠ 새 모형(`curvePcaModel`)과는 **같을 수 없다** — 저쪽은 변화를 적합하고 평균을 빼지
        않는다. 세 수를 한 자리에서 견주지 않도록 묶음을 갈라 뒀다. */
  it('`pcaBoard` 의 z 와 `pcaResidualZ` 의 z 가 1e-12 안에서 같다', async () => {
    const { pcaBoard } = await import('../../web-astryx/app/(shell)/curve/curve/_pca')
    const { pcaResidualZ } = await import('@/lib/curvePca')
    const { levels, tenors, dates } = syntheticCurve({ days: 700, noise: 0.5 })
    const win = 600
    const zWin = 250
    const b = pcaBoard(levels, tenors, dates, win, zWin)
    const prev = pcaResidualZ(levels, win, 3, zWin)
    expect(b).not.toBeNull()
    for (let i = 0; i < tenors.length; i++) {
      const mine = b?.gaps[i]?.z
      const theirs = prev.z[i]
      expect(mine).not.toBeNull()
      expect(theirs).not.toBeNull()
      expect(Math.abs((mine as number) - (theirs as number))).toBeLessThan(1e-12)
      //  넷을 같이 내보내는 계약도 그대로 — 부르는 쪽이 제 손으로 다시 세지 않는다
      expect(Math.abs((b?.gaps[i]?.gapBp as number) - (prev.gapBp[i] as number))).toBeLessThan(1e-12)
      expect(Math.abs((b?.gaps[i]?.sigmaBp as number) - (prev.sigmaBp[i] as number))).toBeLessThan(1e-12)
      expect(Math.abs((b?.gaps[i]?.mu250Bp as number) - (prev.mu250Bp[i] as number))).toBeLessThan(1e-12)
    }
  })
})

/* ──────────── ⓗ 덤프를 안 읽는다 — 이 파일 제 소스를 센다 ──────────── */

describe('ⓗ 관문이 덤프를 안 읽는다', () => {
  /*  ★★★ **주석을 걷고 «코드»만 센다.** 처음 판은 날 글자를 훑어서 ⓖ 의 **설명 한 줄**
      (덤프 이름을 인용한 자리)에 제가 걸려 빨개졌다. 그러면 다음 사람은 검사를 고치는
      대신 **설명을 지워** 초록을 얻는다 — 그것이 제일 나쁜 결과다.
      `_source.ts::stripComments` 가 이미 그 일을 하는 공유 도구다(줄 번호를 살려 둔다). */
  it('코드에 덤프 경로도 파일 읽기도 없다', async () => {
    const fs = await import('node:fs')
    const { stripComments } = await import('./_source')
    const code = stripComments(fs.readFileSync(new URL(import.meta.url), 'utf8'))
    //  이 파일이 여는 유일한 파일은 **자기 자신**이다(바로 이 줄). 그 밖은 없어야 한다.
    //  낱말을 **쪼개 지어** 이 줄이 제 셈에 안 들어가게 한다(아니면 늘 하나가 더 세어진다).
    const readCall = new RegExp(`read${'File'}Sync`, 'g')
    expect(code.match(readCall)).toHaveLength(1)
    expect(code).toContain('import.meta.url')
    //  덤프를 가리키는 경로가 코드에 없다
    expect(code).not.toMatch(/public[\\/]+data/)
    expect(code).not.toMatch(/\brisk(_factor)?\.json\b/)
    //  `_source` 의 `ROOT`(= apps/web)를 **경로로 쓰지 않는다** — 쓰면 덤프에 닿는다
    expect(code).not.toMatch(/\bROOT\b/)
  })
})

/* ─────── ⓙ 테너 열넷과 **싼 쪽 셋** — 2026-12-02 (4.2 · 4.3) ─────── */

describe('ⓙ 우주와 정렬 — 테너에서 짓고 z 로 세운다', () => {
  /* ★★★ [OWNER 4.2] 「every KRW IRS tenor … that has daily history in MySQL」.
   *   창고를 전수로 보고 고른 **열넷**이고, 3M·50Y 는 어느 표에도 없다.
   *   ⚠ 이 수를 못박는 까닭: 테너를 조용히 줄이면 로딩이 바뀌고 **어제의 z 가 오늘
   *     다른 수**가 되는데 화면은 아무 말도 안 한다. */
  it('명세의 테너가 열넷이고 3M·50Y 가 **없다**', () => {
    expect(MODEL_TENORS.length).toBe(14)
    expect([...MODEL_TENORS]).toEqual([
      '6M', '9M', '1Y', '1.5Y', '2Y', '3Y', '4Y', '5Y', '7Y', '10Y', '12Y', '15Y', '20Y', '30Y',
    ])
    //  창고에 없는 둘 — 지어내면 이 줄이 빨개진다
    expect(MODEL_TENORS).not.toContain('3M')
    expect(MODEL_TENORS).not.toContain('50Y')
  })

  /* ★★★ [OWNER 4.3] 「Universe: **every** 2-leg spread and 3-leg fly from the full
   *   tenor set」 ⇒ C(14,2)=91 · C(14,3)=364. **세어서** 못박는다. */
  it('후보가 스프레드 91 · 플라이 364 — 테너에서 «지어진» 전부다', () => {
    expect(SPREAD_DEFS.length).toBe(91)
    expect(FLY_DEFS.length).toBe(364)
    //  다리가 **만기 순서**다 — 뒤집힌 짝이 있으면 부호가 거꾸로 선다
    const ix = (t: string) => TENORS.indexOf(t)
    for (const d of SPREAD_DEFS) expect(ix(d.short)).toBeLessThan(ix(d.long))
    for (const d of FLY_DEFS) {
      expect(ix(d.w1)).toBeLessThan(ix(d.belly))
      expect(ix(d.belly)).toBeLessThan(ix(d.w2))
    }
    //  중복이 없다 — `flatMap` 의 경계를 하나 틀리면 같은 짝이 두 번 선다
    expect(new Set(SPREAD_DEFS.map((d) => d.name)).size).toBe(91)
    expect(new Set(FLY_DEFS.map((d) => d.name)).size).toBe(364)
  })

  /* ★★★ [OWNER 4.3] 「sorted by **z descending**」. 앞 판은 `|z|` 로 세웠고 그러면
   *   「싼 쪽 셋」 상자의 첫 줄이 **가장 비싼 줄**이 된다 — 표가 거짓말을 한다. */
  it('묶음마다 z 내림차순이고 못 센 z 는 맨 뒤다', () => {
    const m = build({ noise: 0.5, idio: { tenor: '10Y', sd: 3 } })
    for (const kind of ['spread', 'fly'] as const) {
      const rows = m.trades.filter((t) => t.kind === kind)
      expect(rows.length).toBeGreaterThan(3)
      let sawNull = false
      let prev = Number.POSITIVE_INFINITY
      for (const r of rows) {
        if (r.z == null) {
          sawNull = true
          continue
        }
        //  `null` 뒤에 수가 오면 정렬이 깨진 것이다
        expect(sawNull).toBe(false)
        expect(r.z).toBeLessThanOrEqual(prev + 1e-12)
        prev = r.z
      }
    }
  })

  /* ★ 등수의 분모가 **후보 전체**다 — 보이는 셋이 아니다(말풍선이 「3 / 91」로 적는다). */
  it('등수가 1..n 이고 분모가 그 묶음의 후보 수다', () => {
    const m = build({ noise: 0.5 })
    for (const [kind, n] of [['spread', 91], ['fly', 364]] as const) {
      const rows = m.trades.filter((t) => t.kind === kind)
      expect(rows.length).toBe(n)
      expect(rows.map((r) => r.rank)).toEqual(Array.from({ length: n }, (_, i) => i + 1))
      for (const r of rows) expect(r.nCandidates).toBe(n)
    }
  })

  /* ★ 테너 열넷이 다 있으면 **못 지은 트레이드가 없다** [OWNER 4.3] 「Remove the
   *   "못 지은 트레이드" note if all are buildable」 — 화면의 그 줄이 사라지는 근거다. */
  it('테너가 다 있으면 건너뛴 트레이드가 0 이다', () => {
    const m = build({ noise: 0.4 })
    expect([...m.skippedTrades]).toEqual([])
    expect([...m.missingTenors]).toEqual([])
    expect(m.trades.length).toBe(91 + 364)
  })
})
