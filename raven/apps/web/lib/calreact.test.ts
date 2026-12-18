import { describe, expect, it } from 'vitest'
import { FIT_MIN_N, fitSeAt, fitVerdict, nextTradingDelta, reactFit, reactView } from './calreact'

describe('calreact — 서프라이즈 → 다음 거래일 반응', () => {
  const dates = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08']
  const vals = [3.0, 3.1, 3.05, 3.2]
  it('발표일 뒤 첫 거래일의 하루 변화(bp)', () => {
    expect(nextTradingDelta(dates, vals, '2026-01-06')).toBeCloseTo(-5, 6) // 01-07: 3.05−3.1
    expect(nextTradingDelta(dates, vals, '2026-01-04')).toBeNull() // 앞에 전일이 없다
    expect(nextTradingDelta(dates, vals, '2026-01-09')).toBeNull()
  })
  it('회차 넷 미만이면 null — 지어내지 않는다', () => {
    expect(reactView([{ date: '2026-01-05', actualNum: 1, consensusNum: 0 }], { dates, values: vals })).toBeNull()
  })
  it('베타가 완전 선형이면 잔차 밴드가 0', () => {
    const d = Array.from({ length: 12 }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`)
    const z = [1, -1, 2, -2, 1, -1, 2, -2, 1, -1, 2]
    // 반응 = 10bp × z 가 되도록 다음 날 수준을 짓는다
    const v: number[] = [3]
    for (let i = 0; i < 11; i++) v.push((v[i] as number) + ((z[i] as number) * 10) / 100)
    const pts = z.map((s, i) => ({ date: d[i] as string, actualNum: s, consensusNum: 0 }))
    const r = reactView(pts, { dates: d, values: v })
    expect(r).not.toBeNull()
    expect((r?.betaBpPerSigma ?? 0) > 0).toBe(true)
    expect(r?.band?.q75).toBeCloseTo(0, 6)
  })
})

/* ══ `reactFit` — 산점도가 읽는 네 수 ════════════════════════════════════════
 *
 * [OWNER 2026-11-23] 「Compute beta, R², direction-agreement rate and n in apps/web/lib
 * with unit tests」. 재는 것은 **불변식**이다 — 오늘의 수를 베껴 적지 않는다(덤프가
 * 바뀌면 그 시험은 하루살이가 된다 · `RULE_CHANGES` 2026-11-20 의 그 교훈).
 */
describe('reactFit — 베타 · R² · 방향 일치 · 표본', () => {
  /** 반응 = slope × z + 잡음 인 자료를 짓는다. 날짜는 **연속 거래일**이다. */
  function make(zs: readonly number[], slope: number, noise: readonly number[] = []) {
    const d: string[] = []
    for (let i = 0; i < zs.length * 2 + 2; i++)
      d.push(`2026-03-${String(i + 1).padStart(2, '0')}`)
    const v: number[] = [3]
    const pts: {date: string; actualNum: number; consensusNum: number}[] = []
    for (let i = 0; i < zs.length; i++) {
      //   발표는 짝수 자리에, 반응은 그 다음 거래일에 넣는다.
      const at = i * 2
      pts.push({date: d[at] as string, actualNum: zs[i] as number, consensusNum: 0})
      while (v.length <= at) v.push(v[v.length - 1] as number)
      const step = ((zs[i] as number) * slope + (noise[i] ?? 0)) / 100
      v.push((v[v.length - 1] as number) + step)
    }
    while (v.length < d.length) v.push(v[v.length - 1] as number)
    return {pts, axis: {dates: d, values: v}}
  }

  it('완전 선형이면 R² = 1 이고 방향 일치 100%', () => {
    const z = [1, -1, 2, -2, 1.5, -1.5, 0.5, -0.5, 2.5, -2.5, 1, -1]
    const {pts, axis} = make(z, 8)
    const f = reactFit(pts, axis)
    expect(f).not.toBeNull()
    expect(f?.n).toBe(12)
    expect(f?.r2 ?? 0).toBeCloseTo(1, 6)
    expect(f?.agreePct ?? 0).toBeCloseTo(100, 6)
    //   z 는 σ 로 나눈 뒤라 기울기의 **단위가 bp/σ** 로 바뀐다 — 부호와 꼴만 잰다.
    expect((f?.beta ?? 0) > 0).toBe(true)
  })

  it('`reactView` 와 **같은 베타**를 낸다 — 두 자가 갈리면 화면이 두 수를 보인다', () => {
    const z = [1, -1, 2, -2, 1.5, -1.5, 0.5, -0.5, 2.5, -2.5, 1, -1]
    const {pts, axis} = make(z, 8, [1, -1, 2, 0, -2, 1, 0, 1, -1, 2, -1, 0])
    const f = reactFit(pts, axis)
    const v = reactView(pts, axis)
    expect(f?.beta ?? 0).toBeCloseTo(v?.betaBpPerSigma ?? -999, 9)
    //   `reactView` 는 꼬리 여덟만 싣고 이 자는 **전부**를 싣는다.
    expect(v?.points.length).toBe(8)
    expect(f?.points.length).toBe(12)
  })

  it('반응이 한 번도 안 움직이면 R² 는 **`null`** 이다 — 「설명력 100%」가 아니다', () => {
    const z = [1, -1, 2, -2, 1, -1, 2, -2]
    const {pts, axis} = make(z, 0)
    const f = reactFit(pts, axis)
    expect(f?.r2).toBeNull()
    //   부호를 셀 수 있는 회차가 없다 ⇒ 비율도 `null` 이고 0% 가 아니다.
    expect(f?.agreePct).toBeNull()
    expect(f?.agreeOf).toBe(0)
  })

  it('방향 일치는 **베타 부호** 기준이고 0 인 회차를 분모에서 뺀다', () => {
    //   여덟 중 둘은 반응이 0 이다 — 분모가 여섯이어야 한다.
    const z = [1, -1, 2, -2, 1, -1, 2, -2]
    const {pts, axis} = make(z, 8, [-8, 8, 0, 0, 0, 0, 0, 0])
    const f = reactFit(pts, axis)
    expect(f?.agreeOf).toBe(6)
    expect(f?.agreePct ?? 0).toBeCloseTo(100, 6)
  })

  it('그 달 몇 번째 발표인가를 센다 — 속보와 확정을 가르는 유일한 사실', () => {
    const pts = [
      {date: '2026-04-01', actualNum: 1, consensusNum: 0},
      {date: '2026-04-03', actualNum: -1, consensusNum: 0},
      {date: '2026-05-01', actualNum: 2, consensusNum: 0},
      {date: '2026-05-03', actualNum: -2, consensusNum: 0},
    ]
    const d = ['2026-04-01', '2026-04-02', '2026-04-03', '2026-04-04', '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04']
    const v = [3, 3.1, 3.0, 3.1, 3.0, 3.1, 3.0, 3.1]
    const f = reactFit(pts, {dates: d, values: v})
    expect(f?.points.map((p) => p.monthIdx)).toEqual([1, 2, 1, 2])
    expect(f?.points.every((p) => p.monthOf === 2)).toBe(true)
  })

  it('판정은 **베타의 95% 구간**이고 표본 30 미만은 「표본 부족」이다', () => {
    //   구간이 0 을 품으면 약함 — 베타가 커도 표준오차가 크면 못 믿는다
    expect(fitVerdict(1.0, 0.3, 50)).toBe('관계 뚜렷')
    expect(fitVerdict(1.0, 0.6, 50)).toBe('관계 약함')
    //   ★ 같은 베타가 표준오차만 두 배면 판정이 뒤집힌다 — R² 문턱은 이걸 못 봤다
    expect(fitVerdict(0.577, 0.29, 42)).toBe('관계 뚜렷')
    expect(fitVerdict(0.577, 0.30, 42)).toBe('관계 약함')
    expect(fitVerdict(9.9, 0.01, FIT_MIN_N - 1)).toBe('표본 부족')
    expect(fitVerdict(null, 0.1, 50)).toBeNull()
    expect(fitVerdict(1.0, null, 50)).toBeNull()
  })

  it('±1 표준오차 띠는 **가운데서 좁고 끝에서 벌어진다**', () => {
    const z = [1, -1, 2, -2, 1.5, -1.5, 0.5, -0.5, 2.5, -2.5, 1, -1]
    const {pts, axis} = make(z, 8, [1, -1, 2, 0, -2, 1, 0, 1, -1, 2, -1, 0])
    const f = reactFit(pts, axis)
    expect(f).not.toBeNull()
    const g = f as NonNullable<typeof f>
    const mid = fitSeAt(g, g.mx) as number
    const edge = fitSeAt(g, g.mx + 3) as number
    expect(mid).toBeGreaterThan(0)
    //   ★ 평행한 띠로 그리면 이 사실이 사라진다 — 끝에서 선을 덜 믿는다
    expect(edge).toBeGreaterThan(mid)
    //   베타의 표준오차는 잡음이 있으면 0 이 아니다
    expect(g.seBeta as number).toBeGreaterThan(0)
  })

  it('잡음이 없으면 베타의 표준오차가 0 이고 판정이 **뚜렷**이다', () => {
    const z = Array.from({length: 40}, (_, i) => ((i % 5) - 2) * (1 + (i % 3) * 0.1))
    const {pts, axis} = make(z, 8)
    const f = reactFit(pts, axis) as NonNullable<ReturnType<typeof reactFit>>
    expect(f.seBeta ?? -1).toBeCloseTo(0, 6)
    expect(fitVerdict(f.beta, f.seBeta, f.n)).toBe('관계 뚜렷')
  })
})
