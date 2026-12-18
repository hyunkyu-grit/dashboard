/* 모멘텀 — 목업 15 「추세 신호와 전환 가격 · 시나리오별 신호 변화」(GS CTA corner 식).
 *
 * 자료는 국채선물 일봉 종가(`scan_ta.json` instruments[].ohlc, 250거래일). 셈은 전부 여기.
 *   신호(n)     = 종가 > SMA_n 이면 매수, 아니면 매도
 *   전환 가격   = 그 기간 신호가 반대로 뒤집히는 종가 — SMA_n 에 오늘 종가가 들어가므로
 *                 p* = (n·SMA_n − 오늘 종가) / (n − 1) 가 「내일 종가가 이 값이면 SMA 와 같다」
 *   σ 거리      = (오늘 종가 − 전환 가격) / σ20(종가 하루 변화의 표본 σ)
 *   신호 강도   = (매수 수 − 매도 수) / 3 ∈ [−1, +1]
 *   퍼센타일    = 오늘 종가가 창(250일) 안에서 몇 % 자리 — 자료가 1년이라 「1Y」다(목업은 3Y)
 *   시나리오    = 종가 ± kσ (1주 σ√5 · 1개월 σ√21). SMA 는 오늘 것 그대로 둔다(단순화 — 적어 둔다) */

import { stdev } from './risk'

export const MOM_WINDOWS = [
  { id: 'short', label: '단기 20D', n: 20 },
  { id: 'mid', label: '중기 60D', n: 60 },
  { id: 'long', label: '장기 200D', n: 200 },
] as const

export type MomSignal = {
  id: string
  label: string
  n: number
  signal: '매수' | '매도' | null
  flipPx: number | null
  /** 오늘 종가 − 전환 가격. */
  vsFlip: number | null
  sigmaDist: number | null
}

export type MomView = {
  close: number | null
  d1: number | null
  sigmaDaily: number | null
  strength: number | null
  pct1y: number | null
  signals: MomSignal[]
  sma20: (number | null)[]
  sma200: (number | null)[]
  /** SMA20 > SMA200 이면 'buy', 아래면 'sell' — 그림 음영. */
  regime: ('buy' | 'sell' | null)[]
  scenarios: { label: string; shock: number; signals: ('매수' | '매도' | null)[] }[]
}

/** 사다리 문턱 — **오늘 종가가 X 였다면** 그 기간의 신호가 켜지는 X.
 *
 * ★★★ `flipPx` 와 **다른 물음**이다. 섞으면 둘 다 거짓이 된다:
 *   · `flipPx`             「**내일** 종가가 얼마면 신호가 뒤집히나」 —
 *                          `(n·SMA_n − 오늘 종가) / (n − 1)`. 창에서 **오늘 종가**를 뺀다.
 *   · `ladderThresholds`   「**오늘** 종가가 X 였다면 지금 신호가 켜졌을까」 —
 *                          X 도 창 안에 들어가므로 창에서 빠지는 것은 **n 봉 전 종가**다.
 *
 *   SMA_n(X) = SMA_n + (X − x_{t−n}) / n  이고  X > SMA_n(X)  를 풀면
 *       X > (n·SMA_n − x_{t−n}) / (n − 1)
 *   둘은 **오늘 종가와 n 봉 전 종가가 같을 때만** 일치한다(시험이 그 자리를 못 박는다).
 *
 * ⚠ 창이 덜 찼거나 n 봉 전 종가가 없으면 `null` 이다 — 0 으로 메우면 사다리의 띠가
 *   거짓 자리에서 갈린다.
 */
export function ladderThresholds(
  closes: readonly (number | null)[],
  n: number,
): number | null {
  const s = last(sma(closes, n))
  if (s == null) return null
  //   창에서 **빠지는** 봉 — 오늘이 마지막이므로 `length − 1 − n` 번째다.
  const dropped = closes[closes.length - 1 - n]
  if (dropped == null || n < 2) return null
  return (n * s - dropped) / (n - 1)
}

export function sma(xs: readonly (number | null)[], n: number): (number | null)[] {
  const out: (number | null)[] = []
  let sum = 0
  let cnt = 0
  const q: (number | null)[] = []
  for (const x of xs) {
    q.push(x)
    if (x != null) {
      sum += x
      cnt++
    }
    if (q.length > n) {
      const y = q.shift()
      if (y != null) {
        sum -= y
        cnt--
      }
    }
    out.push(q.length === n && cnt === n ? sum / n : null)
  }
  return out
}

function last<T>(xs: readonly (T | null)[]): T | null {
  for (let i = xs.length - 1; i >= 0; i--) if (xs[i] != null) return xs[i] as T
  return null
}

/** 그 기간의 신호 — **규칙은 이 한 줄이다**: 「종가 > SMA_n 이면 매수」.
 *
 * ★★★ **지역 함수였던 것을 꺼냈다** (2026-12-02). [OWNER 2026-12-02 5.1 · 5.2] 가
 *   **지난 60거래일의 같은 판정**을 요구한다(실행 기록 backfill · 신호 이력 띠). 그때까지
 *   이 규칙은 `momentumView` 안에만 있었고, 60일치를 세려면 **어디선가 다시 적어야**
 *   했다 — `_events.ts` 가 「파이썬 작업이 SMA 를 다시 셈하면 같은 수가 두 자리에 생긴다」
 *   라 적어 둔 바로 그 함정이다. ⇒ 규칙을 **한 자리에 두고 둘이 부른다.**
 */
export function sigOf(px: number | null, s: number | null): '매수' | '매도' | null {
  return px == null || s == null ? null : px > s ? '매수' : '매도'
}

/** 추세 점수 — `(매수 − 매도) / 3` ∈ [−1, +1]. 셋 다 못 쟀으면 `null`.
 *
 * ⚠ 분모는 **늘 3** 이다(못 잰 기간이 있어도 그렇다) — 「셋 중 둘이 매수」와 「둘 중
 *   둘이 매수」는 다른 사실이고, 분모를 줄이면 둘이 같은 +1.000 이 된다.
 *   이것은 `momentumView` 가 쓰던 식 그대로다(옮긴 것이고 바꾼 것이 아니다).
 */
export function strengthOf(states: readonly ('매수' | '매도' | null)[]): number | null {
  const live = states.filter((x) => x != null)
  if (live.length === 0) return null
  return (live.filter((x) => x === '매수').length - live.filter((x) => x === '매도').length) / 3
}

/** 날짜 하나의 기간 신호 셋 — 차례는 `MOM_WINDOWS`(20 · 60 · 200)다. */
export type TrendDay = {
  states: ('매수' | '매도' | null)[]
  strength: number | null
}

/**
 * 종가 배열 → **날짜별** 기간 신호. 길이는 `closes` 와 같다.
 *
 * ⚠ **창이 덜 찬 날은 `null` 이다.** SMA_200 은 200봉이 차야 서므로 250봉 창에서
 *   날짜별로 세면 **앞쪽 199일에 그 기간이 비어 있다**(0 도 「매도」도 아니다).
 *   부르는 쪽이 그 사실을 적어야 한다 — 「아직 못 잰다」와 「매도」를 섞으면 띠가
 *   거짓을 그린다.
 */
export function trendHistory(closes: readonly (number | null)[]): TrendDay[] {
  const smas = MOM_WINDOWS.map((w) => sma(closes, w.n))
  return closes.map((px, i) => {
    const states = smas.map((s) => sigOf(px ?? null, s[i] ?? null))
    return { states, strength: strengthOf(states) }
  })
}

export function momentumView(closes: readonly (number | null)[]): MomView {
  const close = last(closes)
  const prev = closes.length > 1 ? closes[closes.length - 2] ?? null : null
  const diffs: number[] = []
  for (let i = 1; i < closes.length; i++) {
    const a = closes[i - 1]
    const b = closes[i]
    if (a != null && b != null) diffs.push(b - a)
  }
  const sigma = diffs.length >= 20 ? stdev(diffs.slice(-20)) : null
  const smas = MOM_WINDOWS.map((w) => ({ w, s: sma(closes, w.n) }))
  const signals: MomSignal[] = smas.map(({ w, s }) => {
    const sv = last(s)
    const flip = sv == null || close == null ? null : (w.n * sv - close) / (w.n - 1)
    return {
      id: w.id,
      label: w.label,
      n: w.n,
      signal: sigOf(close, sv),
      flipPx: flip,
      vsFlip: flip == null || close == null ? null : close - flip,
      sigmaDist: flip == null || close == null || sigma == null || sigma === 0 ? null : (close - flip) / sigma,
    }
  })
  //   ★ 점수는 **`strengthOf` 한 곳**이 센다 — 날짜별 판(`trendHistory`)과 같은 자다.
  const strength = strengthOf(signals.map((x) => x.signal))
  const win = closes.filter((x): x is number => x != null)
  const pct1y = close == null || win.length < 20 ? null : (win.filter((x) => x <= close).length / win.length) * 100
  const s20 = smas[0]?.s ?? []
  const s200 = smas[2]?.s ?? []
  const regime = closes.map((_, i) => {
    const a = s20[i]
    const b = s200[i]
    return a == null || b == null ? null : a > b ? 'buy' : 'sell'
  })
  const shocks = [
    { label: '보합', k: 0 },
    { label: '+1σ 상승', k: 1 },
    { label: '−1σ 하락', k: -1 },
  ]
  const horizons = [
    { label: '1주', d: 5 },
    { label: '1개월', d: 21 },
  ]
  const scenarios = shocks.map((sh) => ({
    label: sh.label,
    shock: sh.k,
    //   열 = (1주 3년 · 1개월 3년) 꼴은 화면이 기간×상품으로 늘어놓는다. 여기는 기간만.
    signals: horizons.flatMap((h) =>
      smas.map(({ s }) => {
        const px = close == null || sigma == null ? null : close + sh.k * sigma * Math.sqrt(h.d)
        return sigOf(px, last(s))
      }),
    ),
  }))
  return {
    close,
    d1: close == null || prev == null ? null : close - prev,
    sigmaDaily: sigma,
    strength,
    pct1y,
    signals,
    sma20: s20,
    sma200: s200,
    regime,
    scenarios,
  }
}
