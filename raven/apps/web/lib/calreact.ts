/* 지표 서프라이즈 → 다음 날 국고 3Y 반응 — 목업 10 「US 근원 CPI MoM」 판.
 *
 *   서프라이즈 z = (실제 − 예상) / σ(실제 − 예상, 이력 전체)
 *   반응 = 발표 뒤 **첫 국내 거래일**의 국고 3Y 하루 변화(bp) — 미국 지표는 22:30 KST 에
 *          나오므로 「다음 날」이 맞고, 유럽·일본도 같은 자로 잰다(발표일 뒤 첫 거래일).
 *   베타 = OLS 기울기(bp / σ) · 기대 = 베타 × z · 밴드 = 잔차의 25~75% · 수염 5~95%
 *
 * 화면은 셈하지 않는다 — 전부 여기. 못 재는 회차(예상 없음·거래일 없음)는 뺀다. */

import { quantile, stdev } from './risk'

/*  ±1 표준오차는 **읽지 않는 모듈**에 산다(`calfmt.ts` 머리 ★★★) — 산점도가
    클라이언트 조각이라 이 모듈에서 값을 들이면 `node:fs` 가 같이 끌려온다. */
export { fitSeAt } from './calfmt'

export type ReactPoint = {
  date: string
  z: number
  reactBp: number | null
  /** 베타 × z — 기대 중앙. */
  expBp: number
}

export type ReactView = {
  n: number
  betaBpPerSigma: number | null
  /** 잔차 분위(bp) — 25·75 · 5·95. */
  band: { q25: number; q75: number; q05: number; q95: number } | null
  points: ReactPoint[]
  /** 과거 적중 — 반응이 25~75 / 5~95 밴드 안에 든 회차. */
  hit: { q50: number; q90: number; of: number }
}

export function nextTradingDelta(dates: readonly string[], values: readonly (number | null)[], release: string): number | null {
  const i = dates.findIndex((d) => d > release)
  if (i <= 0) return null
  const a = values[i - 1]
  const b = values[i]
  return a == null || b == null ? null : (b - a) * 100
}

export function reactView(
  points: readonly { date: string; actualNum: number | null; consensusNum: number | null }[],
  ktb: { dates: readonly string[]; values: readonly (number | null)[] },
  show = 8,
): ReactView | null {
  const rounds = points
    .filter((p) => p.actualNum != null && p.consensusNum != null)
    .map((p) => ({ date: p.date, s: (p.actualNum as number) - (p.consensusNum as number) }))
  const sd = stdev(rounds.map((r) => r.s))
  if (rounds.length < 4 || sd == null || sd === 0) return null
  const zs = rounds.map((r) => ({ date: r.date, z: r.s / sd, react: nextTradingDelta(ktb.dates, ktb.values, r.date) }))
  const fit = zs.filter((x): x is { date: string; z: number; react: number } => x.react != null)
  if (fit.length < 4) return null
  // OLS with intercept
  const mx = fit.reduce((a, x) => a + x.z, 0) / fit.length
  const my = fit.reduce((a, x) => a + x.react, 0) / fit.length
  const sxx = fit.reduce((a, x) => a + (x.z - mx) ** 2, 0)
  const beta = sxx === 0 ? null : fit.reduce((a, x) => a + (x.z - mx) * (x.react - my), 0) / sxx
  const alpha = beta == null ? my : my - beta * mx
  const resid = fit.map((x) => x.react - (alpha + (beta ?? 0) * x.z)).sort((a, b) => a - b)
  const band =
    beta == null
      ? null
      : {
          q25: quantile(resid, 0.25) ?? 0,
          q75: quantile(resid, 0.75) ?? 0,
          q05: quantile(resid, 0.05) ?? 0,
          q95: quantile(resid, 0.95) ?? 0,
        }
  let q50 = 0
  let q90 = 0
  for (const x of fit) {
    const e = x.react - (alpha + (beta ?? 0) * x.z)
    if (band && e >= band.q25 && e <= band.q75) q50++
    if (band && e >= band.q05 && e <= band.q95) q90++
  }
  const tail = zs.slice(-show)
  return {
    n: fit.length,
    betaBpPerSigma: beta,
    band,
    points: tail.map((x) => ({ date: x.date, z: x.z, reactBp: x.react, expBp: alpha + (beta ?? 0) * x.z })),
    hit: { q50, q90, of: fit.length },
  }
}

/* ══ 산점도가 쓰는 **회귀 요약** ═════════════════════════════════════════════
 *
 * [OWNER 2026-11-23] 「if this prints 1 sigma strong, how many bp does the selected tenor
 * move, and how reliable is it」 ⇒ 상자그림(회차별 기대 띠)이 아니라 **표본 전부의 산점**과
 * 그 위의 직선 하나다. 그래서 `reactView` 와 **다른 수를 내지 않는다** — 같은 z, 같은 반응,
 * 같은 OLS 기울기를 쓰고 **R²·방향 일치·표본 전부**를 더 내놓을 뿐이다.
 *
 * ★ `reactView` 는 **안 고쳤다** — 그 자는 꼬리 여덟 회차만 싣고(그림이 그랬다) 이 자는
 *   전부를 싣는다. 둘이 같은 입력에서 **같은 베타**를 내는 것을 시험이 지킨다.
 * ⚠ **σ 는 이력 전체의 (실제 − 예상) 표준편차**다(오늘 쓰는 자 그대로). 속보·확정을 가르지
 *   않는다 — 그 가름은 자료에 없고(아래 ★★★), 지어내면 z 가 통째로 달라진다.
 * ★★★ **한 달에 두 번 찍히는 지표가 있다**(실측 2026-11-23 · S&P 제조업 PMI: 10-23 에
 *   56.0, 11-02 에 54.9 이고 **뒤 회차의 「전기」가 앞 회차의 실제**다 — 속보와 확정이다).
 *   그 둘을 **한 계열로** 센다(덤프의 `seriesKey` 가 이름 접미를 떼어 묶는다). 가르려면
 *   덤프가 회차마다 기준월을 실어야 하고, 지금은 **안 싣는다** ⇒ `monthIdx` 로 「그 달
 *   몇 번째 발표인가」만 적는다. 기준월을 날짜에서 유추하지 않는다(그건 우리가 짓는 분류다).
 */

/** 산점 한 점 — 말풍선이 읽을 것이 다 들어 있다. */
export type FitPoint = {
  date: string
  /** 서프라이즈(σ). */
  z: number
  /** 발표 뒤 첫 국내 거래일의 하루 변화(bp). */
  reactBp: number
  /** 원천 글자 그대로 — 단위가 붙어 있다. */
  actual: string | null
  consensus: string | null
  /** 그 달의 **몇 번째** 발표인가(1 = 속보, 2 = 확정 꼴). 기준월이 아니다. */
  monthIdx: number
  /** 그 달에 발표가 몇 번 있었나. 1 이면 가를 것이 없다. */
  monthOf: number
}

export type ReactFit = {
  n: number
  /** bp / σ. `reactView.betaBpPerSigma` 와 **같은 수**다. */
  beta: number | null
  alpha: number | null
  /** 결정계수. 분산이 0 이면 `null`(나눌 수가 없다 — 0 이 아니다). */
  r2: number | null
  /** 부호가 같은 회차의 비율(%). z 나 반응이 0 인 회차는 **세지 않는다**. */
  agreePct: number | null
  /** 부호를 셀 수 있었던 회차 수 — `agreePct` 의 분모다. */
  agreeOf: number
  /** 직선의 90% 띠 — 잔차의 5·95 분위다(정규 가정을 안 둔다). */
  band: { lo: number; hi: number } | null
  /**
   * 베타의 **표준오차**. 판정이 이것으로 선다 — 95% 구간이 0 을 품으면 「관계 약함」.
   *
   * ★ R² 문턱(앞 판)과 다른 물음이다. R² 는 「흩어짐이 얼마나 설명되나」이고 이쪽은
   *   **「기울기가 0 이 아니라고 말할 수 있나」**다. 표본 42 에 R² 0.02 면 R² 문턱으로는
   *   「반응 약함」이고 구간으로도 0 을 품는다 — 같은 결론이지만 **까닭이 세다.**
   * ⚠ `n < 3` 이면 자유도가 없어 `null` 이다(0 이 아니다).
   */
  seBeta: number | null
  /** 잔차 표준편차(bp) — 띠의 높이가 여기서 난다. */
  sigma: number | null
  /** z 의 평균과 제곱합. 띠가 중앙에서 좁고 끝에서 벌어지는 까닭이다. */
  mx: number
  sxx: number
  points: FitPoint[]
}

/**
 * 판정 글자 — **고정 어휘 셋**이다.
 *
 * [OWNER 2026-11-23] 「관계 약함 when the beta CI includes 0 · 표본 부족 when n < 30」.
 *
 * ★★★ **앞 판은 R² 문턱 셋이었다**(0.25 / 0.10). 바뀐 까닭: R² 는 「흩어짐이 얼마나
 *   설명되나」라 표본이 적으면 쉽게 커진다 — 열두 점에 R² 0.3 은 흔하고 그때 화면이
 *   「반응 뚜렷」이라 적었다. 구간은 **표본 수를 제 안에 담고 있다.**
 * ★ 문턱이 12 → **30** 으로 올랐다 [OWNER]. 그 아래는 수를 적지 않고 표본만 적는다.
 */
export type FitVerdict = '관계 뚜렷' | '관계 약함' | '표본 부족' | null
/** 이보다 적으면 **판정을 안 한다** — 「표본 부족」 한 글자다. */
export const FIT_MIN_N = 30
/** 95% 구간의 자. 정규 근사다(t 표를 싣지 않는다 — n ≥ 30 에서 차이가 1% 안이다). */
const CI_Z = 1.96

export function fitVerdict(beta: number | null, seBeta: number | null, n: number): FitVerdict {
  if (n < FIT_MIN_N) return '표본 부족'
  if (beta == null || seBeta == null || !Number.isFinite(seBeta)) return null
  return Math.abs(beta) > CI_Z * seBeta ? '관계 뚜렷' : '관계 약함'
}

/**
 * 표본 **전부**의 산점 + OLS 요약.
 *
 * `reactView` 와 같은 길을 걷는다: 예상·실제가 둘 다 있는 회차만 → σ 로 나눠 z →
 * 발표 뒤 첫 거래일의 변화 → 그 둘로 OLS. **다른 점은 꼬리를 안 자르는 것뿐**이다.
 */
export function reactFit(
  points: readonly { date: string; actual?: string | null; consensus?: string | null; actualNum: number | null; consensusNum: number | null }[],
  ktb: { dates: readonly string[]; values: readonly (number | null)[] },
): ReactFit | null {
  const rounds = points
    .filter((p) => p.actualNum != null && p.consensusNum != null)
    .map((p) => ({ p, s: (p.actualNum as number) - (p.consensusNum as number) }))
  const sd = stdev(rounds.map((r) => r.s))
  if (rounds.length < 4 || sd == null || sd === 0) return null

  //   그 달에 몇 번째인가 — 날짜만으로 세는 **사실**이다(기준월을 유추하지 않는다).
  const perMonth = new Map<string, number>()
  for (const r of rounds) {
    const m = r.p.date.slice(0, 7)
    perMonth.set(m, (perMonth.get(m) ?? 0) + 1)
  }
  const seen = new Map<string, number>()

  const fit: FitPoint[] = []
  for (const r of rounds) {
    const react = nextTradingDelta(ktb.dates, ktb.values, r.p.date)
    const m = r.p.date.slice(0, 7)
    const idx = (seen.get(m) ?? 0) + 1
    seen.set(m, idx)
    if (react == null) continue
    fit.push({
      date: r.p.date,
      z: r.s / sd,
      reactBp: react,
      actual: r.p.actual ?? null,
      consensus: r.p.consensus ?? null,
      monthIdx: idx,
      monthOf: perMonth.get(m) ?? 1,
    })
  }
  if (fit.length < 4) return null

  const n = fit.length
  const mx = fit.reduce((a, x) => a + x.z, 0) / n
  const my = fit.reduce((a, x) => a + x.reactBp, 0) / n
  const sxx = fit.reduce((a, x) => a + (x.z - mx) ** 2, 0)
  const beta = sxx === 0 ? null : fit.reduce((a, x) => a + (x.z - mx) * (x.reactBp - my), 0) / sxx
  const alpha = beta == null ? my : my - beta * mx

  /*  R² = 1 − SSE/SST. **SST 가 0 이면 `null`** — 반응이 한 번도 안 움직인 것이고,
      그때 「설명력 100%」라고 적으면 거짓이다. */
  const sse = fit.reduce((a, x) => a + (x.reactBp - (alpha + (beta ?? 0) * x.z)) ** 2, 0)
  const sst = fit.reduce((a, x) => a + (x.reactBp - my) ** 2, 0)
  const r2 = sst === 0 || beta == null ? null : Math.max(0, 1 - sse / sst)

  /*  방향 일치 — **베타의 부호**와 같은 쪽으로 움직인 회차의 비율. z 나 반응이 0 인
      회차는 방향이 없으므로 분모에서도 뺀다(0 을 「틀렸다」로 세면 비율이 낮아진다). */
  let agree = 0
  let of = 0
  for (const x of fit) {
    if (x.z === 0 || x.reactBp === 0 || beta == null || beta === 0) continue
    of += 1
    if (Math.sign(x.z * beta) === Math.sign(x.reactBp)) agree += 1
  }

  const resid = fit.map((x) => x.reactBp - (alpha + (beta ?? 0) * x.z)).sort((a, b) => a - b)
  const band =
    beta == null ? null : { lo: quantile(resid, 0.05) ?? 0, hi: quantile(resid, 0.95) ?? 0 }

  /*  잔차 표준편차와 베타의 표준오차. **자유도는 n − 2** 다(절편과 기울기 둘을 썼다).
      n ≤ 2 면 나눌 수가 없어 `null` — 0 으로 적으면 「완벽하게 믿을 만하다」가 된다. */
  const sigma = n > 2 ? Math.sqrt(sse / (n - 2)) : null
  const seBeta = sigma == null || sxx <= 0 ? null : sigma / Math.sqrt(sxx)

  return {
    n,
    beta,
    alpha,
    r2,
    agreePct: of === 0 ? null : (agree / of) * 100,
    agreeOf: of,
    band,
    seBeta,
    sigma,
    mx,
    sxx,
    points: fit,
  }
}
