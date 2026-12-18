import {PCA_FACTORS, PCA_WINDOW, PCA_Z_WINDOW, eigSym} from '@/app/(shell)/curve/_data'
import {GAP_SCALE, MOVE_SCALE, WEEK_DAYS, type FactorState, type PcaBoard, type TenorGap} from './_scale'

/*  자와 칸 모양은 `_scale.ts` 에 있다 — 그림 부품이 **서버 모듈을 안 지나고** 같은 수를
    받게 하려는 것이다(그 파일 머리에 까닭이 적혀 있다). 여기서 **다시 내보낸다**:
    부르는 쪽이 「셈이 쓰는 자」와 「그림이 쓰는 자」를 두 곳에서 찾지 않게. */
export {GAP_SCALE, MOVE_SCALE, WEEK_DAYS}
export type {FactorState, PcaBoard, TenorGap}

/* 커브 › 커브 아래 두 판의 **셈 한 벌** — IRS **수준**의 3인자 적합.
 *
 * ★★★ **적합은 하나다.** 왼쪽 판(테너별 적정가 대비)과 오른쪽 판(요인 상태)이 **같은 평균·
 *   같은 고유벡터**를 본다. 둘이 따로 적합하면 「스팁이 −3σ 인데 2Y 가 안 싸다」처럼 서로를
 *   반박하는 두 수가 한 화면에 서고, 그게 틀린 쪽인지 알 길이 없다.
 *
 * ★★★ **값은 `lib/curvePca.ts::pcaResidualZ` 와 같은 수여야 한다** — 같은 수가 `curve/spreads`
 *   의 「PCA z」 열에 이미 서 있다. 여기서 다시 적합하는 까닭은 저쪽이 **오늘의 z 하나만**
 *   돌려주기 때문이고(적정가 대비 bp 도, 5일 전 값도, 요인 점수 계열도 없다), 그래서
 *   `guards/curve-pca.test.ts` 가 **두 셈이 1e-12 안에서 같다**를 못박는다. 어긋나면 빨개진다.
 *
 * ★ **평균을 뺀다**(2026-11-23) — z 는 `(잔차 − 평균250) ÷ σ250` 이다. 잔차는 **적합 창
 *   위에서만** 평균이 0 이고 z 를 재는 꼬리 250일에서는 0 이 아니라, 안 빼면 쏠린 만큼이
 *   통째로 z 에 실렸다. `lib/curvePca.ts` 와 **같이** 고쳤다 — 그 둘이 갈리면 같은 수가
 *   두 화면에서 다르게 선다(ⓑ 가 1e-12 로 지킨다).
 * ⚠ **앞을 보는 적합이다**(창 750일이 오늘을 품는다). 서술이지 신호가 아니라 그대로 두고,
 *   패널 출처 줄이 창을 글자로 적는다.
 *
 * ── 부호 규약 ──────────────────────────────────────────────────────────────
 * 고유벡터의 ±는 임의라 **고정하지 않으면 다시 돌릴 때마다 뒤집히고 아무도 모른다.**
 * `scripts/dump_risk_factor.py::sign_fix` 와 **같은 셋**을 쓴다:
 *   PC1 레벨 — 로딩 합이 양수   ⇒ 점수 +면 커브 전체가 올랐다
 *   PC2 스팁 — (장기 − 단기)가 양수 ⇒ 점수 +면 스티프닝
 *   PC3 커브 — (2×벨리 − 양끝)이 양수 ⇒ 점수 +면 벨리가 비싸진다
 * ★ 부호 고정은 **적정가 대비를 한 수도 안 바꾼다** — 직선 위로의 사영은 ± 에 안 걸린다.
 *   바뀌는 것은 요인 **점수**의 부호뿐이고, 그게 오른쪽 판이 말이 되는 유일한 까닭이다.
 */

/** 표본 표준편차(ddof=1). 두 점 미만이거나 0 이면 `null` — 0 으로 나눈 큰 수를 안 짓는다. */
function sd(xs: readonly number[]): number | null {
  if (xs.length < 2) return null
  const mu = xs.reduce((a, b) => a + b, 0) / xs.length
  const v = xs.reduce((a, b) => a + (b - mu) ** 2, 0) / (xs.length - 1)
  const s = Math.sqrt(v)
  return s > 0 ? s : null
}

function mean(xs: readonly number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

/** 부호 규약의 잣대 — 양수면 그대로, 음수면 벡터를 뒤집는다. */
function signScore(v: readonly number[], k: number): number {
  const n = v.length
  if (k === 0) return v.reduce((a, b) => a + b, 0)
  if (k === 1) return (v[n - 1] ?? 0) - (v[0] ?? 0)
  return 2 * (v[n >> 1] ?? 0) - (v[0] ?? 0) - (v[n - 1] ?? 0)
}

/** 테너 전부가 있는 날만 남긴 수준 행렬 — 한 칸이 빈 날을 0 으로 메우면 가짜 요인이 된다. */
export function completeRows(
  levels: readonly (readonly (number | null)[])[],
  dates: readonly string[],
): {rows: number[][]; days: string[]} {
  const n = levels.length
  const span = Math.max(0, ...levels.map((r) => r.length))
  const rows: number[][] = []
  const days: string[] = []
  for (let d = 0; d < span; d++) {
    const r: number[] = []
    for (let i = 0; i < n; i++) {
      const x = levels[i]?.[d]
      if (x == null || !Number.isFinite(x)) break
      r.push(x)
    }
    if (r.length === n) {
      rows.push(r)
      days.push(dates[d] ?? '')
    }
  }
  return {rows, days}
}

/** 부호를 고정한 3인자 적합. 돌려주는 `vec[k]` 가 k 번째 고유벡터다. */
export function fitLevels(
  x: readonly (readonly number[])[],
  factors = PCA_FACTORS,
): {mean: number[]; vec: number[][]; explained: number | null} | null {
  const m = x.length
  const n = x[0]?.length ?? 0
  if (m < n + 1 || n === 0) return null
  const mu = Array.from({length: n}, (_, i) => mean(x.map((r) => r[i] ?? 0)))
  const c = x.map((r) => r.map((v, i) => v - (mu[i] ?? 0)))
  const cov: number[][] = Array.from({length: n}, () => Array.from({length: n}, () => 0))
  for (const r of c)
    for (let i = 0; i < n; i++)
      for (let j = i; j < n; j++)
        (cov[i] as number[])[j] = ((cov[i] as number[])[j] ?? 0) + (r[i] ?? 0) * (r[j] ?? 0)
  for (let i = 0; i < n; i++)
    for (let j = i; j < n; j++) {
      const v = (cov[i]?.[j] ?? 0) / (m - 1)
      ;(cov[i] as number[])[j] = v
      ;(cov[j] as number[])[i] = v
    }
  const eig = eigSym(cov)
  const k = Math.min(factors, n)
  const total = eig.values.reduce((a, b) => a + b, 0)
  const vec = eig.vectors.slice(0, k).map((v, i) => (signScore(v, i) < 0 ? v.map((q) => -q) : [...v]))
  return {
    mean: mu,
    vec,
    explained: total > 0 ? (eig.values.slice(0, k).reduce((a, b) => a + b, 0) / total) * 100 : null,
  }
}

/** 한 날의 **적정가 대비** 벡터 — 중심화한 값에서 3인자 재구성을 뺀 나머지. */
export function gapOf(centered: readonly number[], vec: readonly (readonly number[])[]): number[] {
  const out = [...centered]
  for (const v of vec) {
    let s = 0
    for (let i = 0; i < centered.length; i++) s += (centered[i] ?? 0) * (v[i] ?? 0)
    for (let i = 0; i < centered.length; i++) out[i] = (out[i] ?? 0) - s * (v[i] ?? 0)
  }
  return out
}

/** % → bp. 수준이 % 라 어디서나 ×100 이다 — `lib/curvePca.ts` 의 `BP` 와 같은 수. */
const BP = 100

const FACTOR_NAMES = ['레벨', '스팁', '커브'] as const

/**
 * 수준 행렬 → 두 판이 쓰는 수 전부. 날이 `PCA_Z_WINDOW` 보다 적으면 수를 안 짓는다.
 *
 * @param levels `risk.json::swap.levels` — `[테너][날짜]` 수준(%)
 */
export function pcaBoard(
  levels: readonly (readonly (number | null)[])[],
  tenors: readonly string[],
  dates: readonly string[],
  window = PCA_WINDOW,
  zWindow = PCA_Z_WINDOW,
): PcaBoard | null {
  const {rows, days} = completeRows(levels, dates)
  const x = rows.slice(-window)
  const m = x.length
  const n = tenors.length
  const empty = {
    obs: m,
    explained: null,
    window,
    gaps: tenors.map((tenor) => ({
      tenor, z: null, zPrev: null,
      gapBp: null, centeredBp: null, mu250Bp: null, sigmaBp: null,
    })),
    factors: FACTOR_NAMES.map((name) => ({name, moveSigma: null, levelZ: null})),
    series: {dates: [], slope: [], curv: []},
  }
  if (m < zWindow || m < n + 1) return empty
  const f = fitLevels(x)
  if (!f) return empty

  /*  적정가 대비는 **적합 창 전체**에서 센다 — σ 와 5일 전 값이 같은 자 위에 서야 한다. */
  const gaps = x.map((r) => gapOf(r.map((v, i) => v - (f.mean[i] ?? 0)), f.vec))
  const tail = gaps.slice(-zWindow)
  const last = gaps[gaps.length - 1] ?? []
  const prev = gaps[gaps.length - 1 - WEEK_DAYS] ?? []
  const gapRows: TenorGap[] = tenors.map((tenor, i) => {
    const col = tail.map((r) => r[i] ?? 0)
    const s = sd(col)
    //   평균도 **그 꼬리 250일**의 것이다 — 오늘과 5일 전이 같은 자 위에 서야 한다.
    const mu = mean(col)
    const x = last[i] ?? 0
    return {
      tenor,
      z: s == null ? null : (x - mu) / s,
      zPrev: s == null || gaps.length <= WEEK_DAYS ? null : ((prev[i] ?? 0) - mu) / s,
      /*  수준이 % 라 bp 는 ×100 이다. **넷을 같이 낸다** — 부르는 쪽이 제 손으로 다시
          세면 중심이 갈리고, 갈린 둘이 한 말풍선에 서면 부호가 어긋난다. */
      gapBp: x * BP,
      centeredBp: (x - mu) * BP,
      mu250Bp: mu * BP,
      sigmaBp: s == null ? null : s * BP,
    }
  })

  /*  요인 점수 — **적합 창 전체**를 같은 평균·같은 벡터로 사영한다(한 적합이다). */
  const scores = x.map((r) =>
    f.vec.map((v) => {
      let s = 0
      for (let i = 0; i < n; i++) s += ((r[i] ?? 0) - (f.mean[i] ?? 0)) * (v[i] ?? 0)
      return s
    }),
  )
  const factors: FactorState[] = FACTOR_NAMES.map((name, j) => {
    const col = scores.map((r) => r[j] ?? 0)
    const win = col.slice(-zWindow)
    const s = sd(win)
    const mu = mean(win)
    //   5일 변화의 자는 **그 변화의 σ** 다 — 수준의 σ 가 아니다(단위가 다르다).
    const moves = col.slice(WEEK_DAYS).map((v, i) => v - (col[i] ?? 0))
    const ms = sd(moves.slice(-zWindow))
    const lastMove = moves[moves.length - 1]
    return {
      name,
      moveSigma: ms == null || lastMove == null ? null : lastMove / ms,
      levelZ: s == null ? null : ((col[col.length - 1] ?? 0) - mu) / s,
    }
  })

  /*  아래 그림은 **같은 자**다 — 같은 평균·같은 σ 로 창 전체를 z 로 돌린다. 그래야 선의
      오른쪽 끝이 머리의 수와 글자 그대로 같다(다르면 둘 중 하나가 거짓말이다). */
  const zSeries = (j: number): (number | null)[] => {
    const col = scores.map((r) => r[j] ?? 0)
    const win = col.slice(-zWindow)
    const s = sd(win)
    const mu = mean(win)
    return s == null ? win.map(() => null) : win.map((v) => (v - mu) / s)
  }
  const seriesDates = days.slice(-x.length).slice(-zWindow)

  return {
    obs: m,
    explained: f.explained,
    window,
    gaps: gapRows,
    factors,
    series: {dates: seriesDates, slope: zSeries(1), curv: zSeries(2)},
  }
}
