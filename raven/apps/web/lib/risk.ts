/* 위험 탭(손실·헤지)과 커브 탭(변화·변동성)의 셈 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. `lib/curve.ts` 가 커브 화면에 하는 일을 이 파일이 네
 * 화면에 한다. 화면은 서식만 입히고, 수를 만드는 규칙은 전부 여기 있다. 여기 있어야
 * **시험이 걸린다** — `lib/risk.test.ts` 가 정의와 단위를 못박는다.
 *
 * ── 어디서 왔나 ─────────────────────────────────────────────────────────────
 * 네 화면 모두 `04_deliverables/금리리스크단위/금리리스크단위주간_2026-08-24.pdf` 의
 * 블록을 그대로 옮긴 것이다. 그 PDF 와 부록을 열어 블록 구성을 읽고(2026-11-02),
 * 아래 상수는 리포트 맨 아래 「규약」 줄에서 **글자 그대로** 옮겨 적었다:
 *
 *   「σ = 연율 bp · 백분위 룩백 10년 · RV z 창 2년 · 전 계열 종가-종가 표본 STDEV × √252
 *     · VaR/CVaR 는 주간 실현분포 95% · MDD 는 63영업일 창 최악 · 캐리 조달 CD 91D.」
 *
 * ── ⚠ 포지션이 없다 ────────────────────────────────────────────────────────
 * [OWNER] 「내 북이 어떤가는 확인하기 힘들다」. 북 포지션은 어디에도 없다. 그래서 이
 * 파일의 모든 금액은 **명목 100억 매수 1단위** 기준이고, 그것이 리포트 [E] 의 기준과
 * 같다(「명목 100억 매수 기준 · 만원」). 없는 포지션을 가정해 수를 지어내지 않는다 —
 * 화면은 「1단위 기준」을 글자로 적는다.
 *
 * ── ⚠ 중첩 창을 쓰지 않는다 ────────────────────────────────────────────────
 * 주간 분포는 **겹치지 않는 5영업일 간격**으로 센다. 겹치는 창(매일 5일 변화)은 관측을
 * 다섯 배로 늘려 주지만 같은 움직임을 다섯 번 세고, 그 때문에 꼬리가 실제보다 두꺼워
 * 보인다. 이 데스크에서 겹친 창이 가짜 모양을 만든 전례가 세 번 있다. 관측 수를
 * `weeks` 로 같이 넘겨 화면이 「무엇으로 센 95%인가」를 적을 수 있게 한다.
 *
 * ── 단위 ────────────────────────────────────────────────────────────────────
 *   수준       %      (커브·CD91)
 *   변화·σ     bp     (수준 차 × 100)
 *   금액       만원    (명목 100억 · 1bp → PV01 × 100 만원)
 *   캐리       bp     (해당 테너 − CD 91일)
 * 단위 환산을 화면에 적으면 반드시 한쪽을 잊는다 — `lib/curve.ts` 머리에 같은 경고가 있다.
 */

import fs from 'node:fs'
import path from 'node:path'
import type { Universe, UniverseRow } from '@/lib/api'
import type { Headline } from '@/lib/curve'
import type { Good } from '@/lib/format'

/* ══ 규약 상수 — 리포트 「규약」 줄에서 옮긴 것 ═══════════════════════════════ */

/** 연율화 계수의 뿌리. 「표본 STDEV × √252」. */
export const TRADING_DAYS = 252
/** 한 주 = 5영업일. 주간 분포를 이 간격으로 **겹치지 않게** 센다. */
export const WEEK_DAYS = 5
/** σ20 — 단기 변동성 창(영업일). */
export const SIGMA_SHORT_DAYS = 20
/** σ250 — 1년 변동성 창(영업일). */
export const SIGMA_LONG_DAYS = 250
/** MDD 창 — 「63영업일 창 최악」. */
export const MDD_WINDOW_DAYS = 63
/** σ20 분포의 룩백 — 「520주」 = 10년. */
export const DIST_WEEKS = 520
/** 헤지 β 의 창 — 리포트 [F] 의 「β(26주)」. */
export const BETA_WEEKS = 26
/** 헐거워짐을 재는 최근 창. */
export const LOOSE_WEEKS = 4
/** 「헐거워짐 1.25 이상이면 헤지가 헐거워진 것」 — 리포트 [F] 각주 그대로. */
export const LOOSE_THRESHOLD = 1.25
/** VaR·CVaR 의 신뢰수준. */
export const VAR_P = 0.95

/**
 * PV01 → 만원/bp. **명목 100억 매수** 기준.
 *
 *   100억 × PV01 × 1bp = 100e8 × PV01 × 1e-4 원 = PV01 × 1e6 원 = PV01 × 100 만원
 *
 * 실측 대사(2026-10-30 IRS 대 리포트 2026-08-21 국고): 6M 49.4/49 · 1Y 97.9/97 ·
 * 1.5Y 145.4/145 · 2Y 192.1/191 · 3Y 282.9/281 · 10Y 829/803. 두 커브가 다른 악기라
 * 완전히 같을 수는 없고, 같아야 하는 것은 **자리수와 단위**다.
 */
export const MANWON_PER_PV01 = 100

/** 명목 기준 — 화면이 글자로 적는다. */
export const NOTIONAL_LABEL = '명목 100억 매수 · 만원'

/* ══ 덤프 모양 — `scripts/dump_risk.py` 가 쓰는 것 ════════════════════════════ */

export type Freshness = { asOf: string; today: string; ageBusinessDays: number; level: string }

export type RiskSource = {
  id: string
  label: string
  table: string
  from: string
  to: string
  obs: number
  note: string
}

export type Gap = { id: string; label: string; reason: string }

/** 테너 × 날짜 수준 판. `levels[테너][날짜]` 이고 **못 잰 칸은 `null`** — 0 이 아니다. */
export type LevelPanel = {
  label: string
  table: string
  unit: string
  asof: string
  tenors: string[]
  years: number[]
  dates: string[]
  levels: (number | null)[][]
}

export type HedgeSeries = {
  cashId: string
  cashLabel: string
  futId: string
  futLabel: string
  unit: string
  dates: string[]
  cash: (number | null)[]
  fut: (number | null)[]
}

export type RiskDump = {
  generated: string
  today: string
  asof: string
  freshness: Freshness
  notionalEok: number
  swap: LevelPanel
  dv01: Record<string, number>
  cd91: { label: string; table: string; unit: string; dates: string[]; values: (number | null)[] }
  hedge: Record<string, HedgeSeries>
  sources: RiskSource[]
  absent: Gap[]
}

/* ══ 산수 — 작고 순수한 것들 ═════════════════════════════════════════════════ */

function mean(xs: number[]): number | null {
  if (xs.length === 0) return null
  let s = 0
  for (const x of xs) s += x
  return s / xs.length
}

/** 표본 표준편차(n−1). 관측 둘 미만은 **못 잰 것**이다 — 0 이 아니다. */
export function stdev(xs: number[]): number | null {
  if (xs.length < 2) return null
  const m = mean(xs) as number
  let q = 0
  for (const x of xs) q += (x - m) * (x - m)
  return Math.sqrt(q / (xs.length - 1))
}

/**
 * 분위 — 오름차순 배열에서 선형보간(numpy 기본과 같은 규칙).
 *
 * 규칙을 글자로 적어 두는 까닭: 「95%」는 구현마다 다른 수가 나온다(가장 가까운 순위 ·
 * 아래쪽 · 선형보간). 어느 규칙인지 코드가 말하지 않으면 다른 자리에서 다시 셀 때 같은
 * 수가 안 나오고, 둘 중 어느 쪽이 맞는지 화면에서는 알 수 없다.
 */
export function quantile(sortedAsc: number[], p: number): number | null {
  const n = sortedAsc.length
  if (n === 0) return null
  if (n === 1) return sortedAsc[0] as number
  const pos = (n - 1) * p
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  const a = sortedAsc[lo] as number
  const b = sortedAsc[hi] as number
  return a + (b - a) * (pos - lo)
}

/**
 * 꼬리 평균 — 상위 `ceil(n·(1−p))` 개의 평균. CVaR 이 VaR 보다 작아질 수 없는 쪽으로 센다.
 *
 * ★ `1 - 0.95` 가 **0.05 가 아니다**(0.050000000000000044). n=200 에서 곧바로 `ceil` 하면
 *   10 이 아니라 **11** 이 나온다 — 꼬리에 한 관측이 더 들어가고 아무도 모른다. 그래서
 *   엡실론을 빼고 올린다. 시험이 이걸 잡았다.
 */
export function tailMean(sortedAsc: number[], p: number): { value: number | null; obs: number } {
  const n = sortedAsc.length
  if (n === 0) return { value: null, obs: 0 }
  const k = Math.max(1, Math.ceil(n * (1 - p) - 1e-9))
  const tail = sortedAsc.slice(n - k)
  return { value: mean(tail), obs: tail.length }
}

/** 값이 분포 안에서 몇 분위인가(0~100). 못 잴 것은 `null`. */
export function pctRank(xs: number[], v: number | null): number | null {
  if (v == null || xs.length === 0) return null
  let below = 0
  for (const x of xs) if (x < v) below += 1
  return (below / xs.length) * 100
}

/**
 * 수준(%) 판 한 줄 → 변화분(bp). **한쪽이 못 잰 값이면 그 관측은 없다** — 이어 붙이면
 * 건너뛴 구간의 움직임이 하루에 몰린 것처럼 보인다.
 *
 * `step` 이 1 이면 일별, 5 면 **겹치지 않는** 주간이다(0·5·10… 만 센다).
 */
export function changesBp(levels: (number | null)[], step = 1): number[] {
  const out: number[] = []
  for (let i = step; i < levels.length; i += step) {
    const a = levels[i - step]
    const b = levels[i]
    if (a == null || b == null) continue
    out.push((b - a) * 100)
  }
  return out
}

/** 연율 σ(bp) — 「표본 STDEV × √252」. */
export function annualSigmaBp(dailyBp: number[]): number | null {
  const s = stdev(dailyBp)
  return s == null ? null : s * Math.sqrt(TRADING_DAYS)
}

/** 마지막 `window` 영업일의 연율 σ(bp). 자료가 모자라면 `null`. */
export function sigmaOverLast(levels: (number | null)[], window: number): number | null {
  const daily = changesBp(levels.slice(-(window + 1)), 1)
  if (daily.length < window) return null
  return annualSigmaBp(daily)
}

/**
 * 구르는 σ20 — 날짜마다 한 값. 길이는 `levels` 와 같고 창이 안 차는 앞쪽은 `null` 이다.
 * [B] 블록의 「520주 분포」는 이 계열의 분위다.
 */
export function rollingSigmaBp(levels: (number | null)[], window: number): (number | null)[] {
  const daily: (number | null)[] = [null]
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1]
    const b = levels[i]
    daily.push(a == null || b == null ? null : (b - a) * 100)
  }
  const out: (number | null)[] = []
  for (let i = 0; i < levels.length; i++) {
    if (i < window) {
      out.push(null)
      continue
    }
    const win: number[] = []
    for (let j = i - window + 1; j <= i; j++) {
      const d = daily[j]
      if (d != null) win.push(d)
    }
    out.push(win.length < window ? null : annualSigmaBp(win))
  }
  return out
}

/**
 * 「63영업일 창 최악」 — 창 안에서 금리가 가장 많이 **오른** 폭(bp).
 *
 * 매수 포지션의 평가손은 금리 상승이므로 오른 쪽만 센다. 창의 양 끝만 보고(경로의 최저점을
 * 찾지 않는다) — 리포트가 「63영업일 창 최악」이라 적은 그대로다.
 */
export function maxRiseBp(levels: (number | null)[], window: number): number | null {
  let worst: number | null = null
  for (let i = window; i < levels.length; i++) {
    const a = levels[i - window]
    const b = levels[i]
    if (a == null || b == null) continue
    const rise = (b - a) * 100
    if (worst == null || rise > worst) worst = rise
  }
  return worst
}

/** 계열의 마지막 값. 뒤에서부터 **처음 만나는 값**이다(끝이 비어도 수가 선다). */
export function lastValue(xs: (number | null)[]): number | null {
  for (let i = xs.length - 1; i >= 0; i--) {
    const v = xs[i]
    if (v != null) return v
  }
  return null
}

/** 최소제곱 기울기 · 상관계수 · 잔차. `x`·`y` 는 같은 길이여야 한다. */
export function regress(
  x: number[],
  y: number[],
): { beta: number | null; rho: number | null; resid: number[] } {
  const n = Math.min(x.length, y.length)
  if (n < 3) return { beta: null, rho: null, resid: [] }
  const mx = mean(x.slice(0, n)) as number
  const my = mean(y.slice(0, n)) as number
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    const dx = (x[i] as number) - mx
    const dy = (y[i] as number) - my
    sxy += dx * dy
    sxx += dx * dx
    syy += dy * dy
  }
  if (sxx === 0 || syy === 0) return { beta: null, rho: null, resid: [] }
  const beta = sxy / sxx
  const rho = sxy / Math.sqrt(sxx * syy)
  const resid: number[] = []
  for (let i = 0; i < n; i++) resid.push((y[i] as number) - beta * (x[i] as number))
  return { beta, rho, resid }
}

/* ══ 선물 롤 게이트 ══════════════════════════════════════════════════════════
 * 국채선물 최종거래일 = **3·6·9·12월 셋째 화요일**. 부록이 「미결제 +348% 로 검증」이라
 * 적어 둔 규칙이고, 레거시의 선물 내재금리 계열이 그날 다음 월물로 갈아탄다.
 *
 * ★ 안 빼면 β 가 조용히 망가진다(실측 2026-11-02, 26주 창):
 *     3Y   전부 β 0.721 ρ 0.906 잔차σ 1.879  →  최종거래일만 빼면 β 0.865 ρ 0.979 잔차σ 0.906
 *     10Y  전부 β 0.926 ρ 0.980 잔차σ 1.077  →                     β 0.957 ρ 0.990 잔차σ 0.752
 *   2022-06-21 하루에 선물 내재금리 +27.2bp · 같은 날 국고 −0.8bp 가 찍힌다.
 *   부록이 적어 둔 ρ(3년) = −0.98 과 **빼고 난 쪽**이 맞는다.
 *
 * ★★ 창을 넓히지 않는다. 최종거래일 −5 ~ +1 영업일까지 넓혀도 β·ρ 는 거의 그대로이고
 *   잔차σ 만 더 줄어든다(3Y 0.906 → 0.742) — 그건 수를 좋게 만드는 자료 고르기다.
 *   **가장 좁은 창**(그 하루)만 뺀다. 몇 개를 뺐는지 `rollDropped` 로 넘겨 화면이 적는다.
 */

/** 그 달 `nth` 번째 `weekday`(0=일). 달력만 보고 센다 — 휴일은 모른다. */
function nthWeekdayOfMonth(year: number, month1: number, weekday: number, nth: number): number {
  const first = new Date(Date.UTC(year, month1 - 1, 1)).getUTCDay()
  const shift = (weekday - first + 7) % 7
  return 1 + shift + (nth - 1) * 7
}

/** 국채선물 최종거래일인가 — 3·6·9·12월 셋째 화요일. */
export function isFuturesRollDay(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return false
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month % 3 !== 0) return false
  return day === nthWeekdayOfMonth(year, month, 2, 3)
}

/* ══ [E] 손실 — 리포트 「얼마나 잃을 수 있나」 ════════════════════════════════
 * 리포트의 열 순서 그대로: 만기 · DV01 · 주간 1σ · VaR 95% · CVaR 95% · CVaR÷1σ ·
 * MDD 3개월 · 캐리3M(bp).
 *
 * ★ `캐리3M` 의 「3M」은 **보유기간이 아니라 조달 만기**다(CD 91일). 즉
 *   캐리 = 해당 테너 금리 − CD91, bp. 리포트 2026-08-21 판의 열을 세로로 읽으면
 *   −2.1 · +3.5 · +9.2 · +11.8 · +15.3 · +19.2 · +20.9 · +22.9 · +29.2 · +35.8 로
 *   **커브 모양 그대로 단조 증가**한다 — 보유기간 수익이면 그런 모양이 안 된다.
 */

export type LossRow = {
  tenor: string
  years: number
  /** 만원/bp · 명목 100억. **「수취냐 지급이냐」라 방향이 아니다** ⇒ 화면에서 `good='none'`. */
  dv01: number | null
  /** 주간 1σ (만원). */
  weeklySigma: number | null
  /** VaR 95% (만원) — 주간 실현분포의 95분위. */
  var95: number | null
  /** CVaR 95% (만원) — 그 꼬리의 평균. */
  cvar95: number | null
  /** CVaR ÷ 1σ — 꼬리가 정규보다 두꺼운가(정규면 약 2.06). */
  cvarRatio: number | null
  /** MDD 3개월 (만원) — 63영업일 창 최악. */
  mdd3m: number | null
  /** 캐리 (bp) — 해당 테너 − CD 91일. */
  carry3m: number | null
  /** 수준 (%) — 캐리를 되짚을 수 있게 같이 넘긴다. */
  level: number | null
  /** 겹치지 않는 주간 관측 수. */
  weeks: number
  /** 95% 꼬리에 든 관측 수. 이게 작으면 CVaR 을 액면대로 믿지 않는다. */
  tailWeeks: number
}

export function lossRows(d: RiskDump): LossRow[] {
  const cd = lastValue(d.cd91.values)
  return d.swap.tenors.map((tenor, i) => {
    const levels = d.swap.levels[i] ?? []
    const pv01 = d.dv01[tenor] ?? null
    const dv01 = pv01 == null ? null : pv01 * MANWON_PER_PV01

    const weekly = changesBp(levels, WEEK_DAYS)
    const sorted = [...weekly].sort((a, b) => a - b)
    const sigma = stdev(weekly)
    const q = quantile(sorted, VAR_P)
    const t = tailMean(sorted, VAR_P)
    const rise = maxRiseBp(levels, MDD_WINDOW_DAYS)
    const level = lastValue(levels)

    const money = (bp: number | null) => (bp == null || dv01 == null ? null : dv01 * bp)

    return {
      tenor,
      years: d.swap.years[i] ?? 0,
      dv01,
      weeklySigma: money(sigma),
      var95: money(q),
      cvar95: money(t.value),
      cvarRatio: t.value == null || sigma == null || sigma === 0 ? null : t.value / sigma,
      mdd3m: money(rise),
      carry3m: level == null || cd == null ? null : (level - cd) * 100,
      level,
      weeks: weekly.length,
      tailWeeks: t.obs,
    }
  })
}

/**
 * [E] 를 한 문장으로. 리포트가 블록 위에 적는 그 문장이고, **화면이 짓지 않게** 여기서 짓는다.
 * 숫자가 없으면 문장도 없다 — 「0」을 적어 그럴듯하게 만들지 않는다.
 */
export function lossSentence(rows: LossRow[]): string | null {
  const pick = (t: string) => rows.find((r) => r.tenor === t) ?? null
  const a = pick('3Y')
  const b = pick('10Y')
  if (!a || !b || a.var95 == null || b.var95 == null) return null
  const n = (v: number) => Math.round(v).toLocaleString('ko-KR')
  const tail =
    a.cvar95 == null || b.cvar95 == null
      ? ''
      : ` 그 5%에 들어갔을 때의 평균 손실은 3년 ${n(a.cvar95)}만원, 10년 ${n(b.cvar95)}만원이다.`
  return (
    `명목 100억을 들고 있으면 이번 주 손실이 95% 확률로 3년 ${n(a.var95)}만원,` +
    ` 10년 ${n(b.var95)}만원 안에 든다.${tail}`
  )
}

/* ══ [B] 분포 — 「지금 위험이 평소보다 큰가」 ═════════════════════════════════
 * 리포트 그림의 네 계열 그대로: P10 · 중앙값 · P90 · 현재. 넷이 **같은 단위(연율 bp)**
 * 라 한 축에 선다 — 단위가 다른 계열을 한 축에 올리면 커브가 평평해 보인다.
 */

export type VolRow = {
  tenor: string
  years: number
  /** 연율 bp. */
  sigma20: number | null
  /** 목업 07 — σ60(60영업일). */
  sigma60: number | null
  sigma250: number | null
  /** σ20 의 520주 분포. */
  p10: number | null
  median: number | null
  p90: number | null
  /** 지금 σ20 이 그 분포 안에서 몇 분위인가. */
  pct: number | null
  /** 분포를 센 관측 수. */
  obs: number
  /** 전일 대비 σ20 변화(bp). **좋/나쁨이 없는 양**이라 색을 안 입힌다. */
  sigma20Chg: number | null
}

export function volRows(d: RiskDump): VolRow[] {
  const lookback = DIST_WEEKS * WEEK_DAYS
  return d.swap.tenors.map((tenor, i) => {
    const levels = d.swap.levels[i] ?? []
    const roll = rollingSigmaBp(levels, SIGMA_SHORT_DAYS)
    const window = roll.slice(-lookback).filter((v): v is number => v != null)
    const sorted = [...window].sort((a, b) => a - b)
    const now = lastValue(roll)
    const prev = lastValue(roll.slice(0, -1))
    return {
      tenor,
      years: d.swap.years[i] ?? 0,
      sigma20: now,
      sigma60: sigmaOverLast(levels, 60),
      sigma250: sigmaOverLast(levels, SIGMA_LONG_DAYS),
      p10: quantile(sorted, 0.1),
      median: quantile(sorted, 0.5),
      p90: quantile(sorted, 0.9),
      pct: pctRank(window, now),
      obs: window.length,
      sigma20Chg: now == null || prev == null ? null : now - prev,
    }
  })
}

/* ── 변동성 콘 — 커브 명세 Tab 5 「콘」 ──────────────────────────────────────
 *
 *   x = 측정 창 5 · 10 · 20 · 60 · 120 · 250 거래일(등간격).
 *   창마다 **굴린 실현 σ**(연율 bp, σ20 과 같은 식을 창만 바꾼 것)를 **트레일링 750일**의
 *   모든 날에 세고 그 분포의 최소 · 25 · 50 · 75 백분위 · 최대, 그리고 **오늘 값**.
 *   750일이 안 차면 **있는 만큼** 세고 `n` 을 같이 돌려준다(명세: 「show n= in the tooltip」).
 *
 * ★ 새 σ 식을 짓지 않는다 — `rollingSigmaBp` 가 그 식이다. 창이 긴 쪽은 앞 `window` 날이
 *   `null` 이라 분포의 `n` 이 조금 작다 — 그게 사실이고 숨기지 않는다.
 */
export const CONE_WINDOWS = [5, 10, 20, 60, 120, 250] as const
export const CONE_LOOKBACK = 750

export type ConeStep = {
  days: number
  min: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  max: number | null
  today: number | null
  /** 분포에 든 날 수 — 750 보다 작으면 창이 덜 찬 것이다. */
  n: number
}

export type VolCone = { tenor: string; steps: ConeStep[] }

export function volCone(d: RiskDump, tenor: string): VolCone | null {
  const i = d.swap.tenors.indexOf(tenor)
  if (i < 0) return null
  const levels = d.swap.levels[i] ?? []
  const steps: ConeStep[] = CONE_WINDOWS.map((days) => {
    const roll = rollingSigmaBp(levels, days)
    const window = roll.slice(-CONE_LOOKBACK).filter((v): v is number => v != null)
    const sorted = [...window].sort((a, b) => a - b)
    return {
      days,
      min: sorted.length ? (sorted[0] as number) : null,
      p25: quantile(sorted, 0.25),
      p50: quantile(sorted, 0.5),
      p75: quantile(sorted, 0.75),
      max: sorted.length ? (sorted[sorted.length - 1] as number) : null,
      today: lastValue(roll),
      n: window.length,
    }
  })
  return { tenor, steps }
}

/** [B] 의 머리 — σ20·σ250 을 큰 수로. 좋/나쁨이 없는 양이라 **색을 안 입힌다**. */
export function volHeadlines(rows: VolRow[]): Headline[] {
  const pick = (t: string) => rows.find((r) => r.tenor === t) ?? null
  const y3 = pick('3Y')
  const y10 = pick('10Y')
  const cell = (key: string, eyebrow: string, v: number | null, chg: number | null): Headline => ({
    key,
    eyebrow,
    level: v,
    unit: '연율 bp',
    d1: chg,
    /* σ 가 커지는 게 우리에게 좋은지는 **포지션을 알아야** 말할 수 있고 우리는 모른다. */
    good: 'none' as Good,
    digits: 1,
  })
  return [
    cell('s20-3y', '3년 σ20', y3?.sigma20 ?? null, y3?.sigma20Chg ?? null),
    cell('s20-10y', '10년 σ20', y10?.sigma20 ?? null, y10?.sigma20Chg ?? null),
    cell('s250-3y', '3년 σ250', y3?.sigma250 ?? null, null),
  ]
}

/* ══ 커브 표면 — 레거시 `/api/surface` ══════════════════════════════════════
 * `lib/api.ts` 는 남의 파일이라 여기서 거울을 든다. **쓰는 것만** 적는다 — 999줄을 또
 * 베끼면 같은 병을 하나 더 만든다(`lib/api.ts` 머리의 경고).
 *
 * 실측(2026-11-02): {asof, unit:'%', stride:5, tenors[9], dates[533], z[9][533],
 *                    inversionPair:'2Y-10Y', inversionBp[533], missingNodes[]}
 *   · `stride` 5 = **닷새마다 한 칸**이다. 일별이 아니므로 「하루」를 읽을 수 없다.
 *   · `z[구간][날짜]` 이고 **3M 은 앞 두 칸이 비어 있다**(2016-01-22 부터) — 0 이 아니다.
 */
export type CurveSurface = {
  asof: string
  unit: string
  stride: number
  tenors: string[]
  dates: string[]
  z: (number | null)[][]
  inversionPair: string
  inversionBp: (number | null)[]
  missingNodes: string[]
}

/* ══ [F] 헤지 — 「헤지해도 남는 위험」 ════════════════════════════════════════
 * 리포트 열: 만기 · β(26주) · 잔차σ · 헤지 후 주간 · 헐거워짐.
 *
 * ★ 열 셋의 관계를 **역산해서 확인했다**(2026-08-21 판):
 *     3Y  잔차σ 1.079 × DV01 281 × √5 = 677  ← 리포트의 「헤지 후 주간」 677 과 일치
 *     10Y 잔차σ 0.859 × DV01 803 × √5 = 1,542 ← 리포트의 1,542 와 일치
 *   ⇒ **잔차σ 는 일별 bp** 이고 **헤지 후 주간 = DV01 × 잔차σ × √5 만원**이다.
 *   이 대사가 없었으면 잔차σ 를 주간으로 읽어 √5 를 두 번 곱했을 것이다.
 *
 * ★ 부호. 리포트의 β 는 **선물 «가격»** 에 대한 회귀라 음수(−0.969 · −1.005)다. 우리는
 *   레거시가 주는 **선물 «내재금리»** 에 회귀하므로 같은 관계가 **양수**로 나온다
 *   (금리 대 금리). 함의 듀레이션 보정을 우리가 재현할 수 없으니 그 길을 흉내 내지 않고,
 *   **비교할 수 있는 수는 |β|** 라고 화면에 적는다.
 *
 * ⚠ **「헐거워짐」의 정의는 리포트에도 부록에도 없다.** 각주가 문턱(1.25)만 적어 둔다.
 *   그래서 우리 정의를 **글자로 박고** 그 이름을 화면에 적는다:
 *     헐거워짐 = 최근 4주 잔차σ ÷ 26주 잔차σ
 *   같은 질문(「요즘 헤지가 헐거워졌나」)에 답하는, 셀 수 있는 양이다. 리포트의 수와
 *   같다고 주장하지 않는다 — 같은 수인 척하는 것이 지어내기다.
 */

export type HedgeRow = {
  tenor: string
  cashLabel: string
  futLabel: string
  /** 26주 β — Δ현물금리(bp) 를 Δ선물내재금리(bp) 에 회귀한 기울기. */
  beta: number | null
  rho: number | null
  /** 잔차σ — **일별 bp**. */
  residSigma: number | null
  /** 헤지 후 주간 (만원) = DV01 × 잔차σ × √5. */
  hedgedWeekly: number | null
  /** 헤지 안 한 주간 1σ (만원) — 같은 창·같은 자료로 센 비교 기준. */
  rawWeekly: number | null
  /** 헐거워짐 = 최근 4주 잔차σ ÷ 26주 잔차σ. */
  loosening: number | null
  /** 문턱을 넘었나. 못 쟀으면 `null` — 「아니다」가 아니다. */
  loose: boolean | null
  /** 회귀에 쓴 관측 수. */
  obs: number
  /** 롤 때문에 뺀 관측 수. */
  rollDropped: number
}

export function hedgeRows(d: RiskDump): HedgeRow[] {
  const win = BETA_WEEKS * WEEK_DAYS
  return Object.entries(d.hedge).map(([tenor, s]) => {
    /* 하루 변화분을 만들며 **롤 날짜를 뺀다.** 뺀 날의 변화분만 버리고 수준은 그대로 둔다. */
    const xs: number[] = []
    const ys: number[] = []
    let dropped = 0
    for (let i = 1; i < s.dates.length; i++) {
      const day = s.dates[i] as string
      const c0 = s.cash[i - 1]
      const c1 = s.cash[i]
      const f0 = s.fut[i - 1]
      const f1 = s.fut[i]
      if (c0 == null || c1 == null || f0 == null || f1 == null) continue
      if (isFuturesRollDay(day)) {
        dropped += 1
        continue
      }
      xs.push((f1 - f0) * 100)
      ys.push((c1 - c0) * 100)
    }

    const x = xs.slice(-win)
    const y = ys.slice(-win)
    const { beta, rho, resid } = regress(x, y)
    const rs = stdev(resid)
    const pv01 = d.dv01[tenor] ?? null
    const dv01 = pv01 == null ? null : pv01 * MANWON_PER_PV01
    const week = Math.sqrt(WEEK_DAYS)
    const recent = stdev(resid.slice(-(LOOSE_WEEKS * WEEK_DAYS)))
    /* 비교 기준 — **같은 창·같은 자료**로 센 헤지 안 한 주간 1σ. 다른 창으로 재면
       「헤지가 얼마나 줄였나」가 창 차이를 섞어 버린다. */
    const rawDaily = stdev(y)

    return {
      tenor,
      cashLabel: s.cashLabel,
      futLabel: s.futLabel,
      beta,
      rho,
      residSigma: rs,
      hedgedWeekly: rs == null || dv01 == null ? null : dv01 * rs * week,
      rawWeekly: rawDaily == null || dv01 == null ? null : dv01 * rawDaily * week,
      loosening: rs == null || recent == null || rs === 0 ? null : recent / rs,
      loose: rs == null || recent == null || rs === 0 ? null : recent / rs >= LOOSE_THRESHOLD,
      obs: x.length,
      rollDropped: dropped,
    }
  })
}

/* ══ 커브 변화 — 리포트 폼 1·2 ═══════════════════════════════════════════════
 * 이 화면만 **라이브**(`/api/universe`)로 선다. 수준과 세 변화분(전일·월초·연초)이
 * 거기 다 있어서 긴 시계열이 필요 없다.
 *
 * ⚠ `basisValues` 는 `/api/universe` 에서 **전부 `null`** 이다(실측 2026-11-02 — 같은
 *   필드가 `/api/volatility` 에서는 찬다). 그래서 기준일 수준을 되짚는다:
 *       Δbp = (지금 − 기준) × 100   ⇒   기준 = 지금 − Δbp / 100      (단위가 % 인 행)
 *       Δbp = (지금 − 기준)         ⇒   기준 = 지금 − Δbp            (단위가 bp 인 행)
 *   **이 비대칭이 이 함수가 존재하는 까닭이다.** 화면에 적으면 반드시 한쪽을 잊는다.
 */

export type ChangeBasis = 'd1' | 'mtd' | 'ytd'

export const BASIS_LABEL: Record<ChangeBasis, string> = {
  d1: '전일',
  mtd: '월초',
  ytd: '연초',
}

export type ChangeRow = {
  id: string
  label: string
  /** 라벨에서 떼어 낸 구간 이름. 열 머리로 쓴다. */
  tenor: string
  unit: string
  /** 지금 수준. 단위는 행의 `unit`. */
  now: number | null
  /** 기준일 수준 — 같은 단위. */
  base: number | null
  /** 변화분 (bp). 색은 여기에만 붙는다. */
  deltaBp: number | null
  /** 1년 레인지 안의 자리. */
  pct: number | null
}

/**
 * 「국고 3Y」 → 「3Y」. 레거시가 종류를 `kind` 로만 주므로 구간은 라벨에서 뗀다.
 *
 * ⚠ **`lib/curve.ts` 의 같은 이름 함수와 규칙이 다르다.** 거기는 「첫 낱말을 버린다」이고
 * 여기는 「마지막 낱말을 집는다」다. 커브 화면은 국고·BSS 만 다뤄서 둘이 같은 답을 내지만,
 * 이 화면은 **크레딧 섹터 이름이 두 낱말**인 행을 다룬다:
 *
 *     「회사 AAA 3Y」  첫 낱말 버리기 → 「AAA 3Y」  (틀렸다)
 *                      마지막 집기   → 「3Y」      (맞다)
 *
 * 실측으로 잡았다 — 섹터 표의 회사채 다섯 줄이 **전부 빈 칸**이었고, 그 빈 칸이 「스프레드가
 * 없다」처럼 보였다(캐논이 섞지 말라는 바로 그 둘). 짝인 섹터 이름 떼기(`sectorChange`)도
 * 「마지막 낱말을 버린다」라 두 규칙이 서로 맞는다.
 */
export function tenorOf(label: string): string {
  const parts = label.trim().split(/\s+/)
  return parts[parts.length - 1] ?? label
}

/** 기준일 수준을 되짚는다. %행은 bp→%p 로 100 을 나누고 bp행은 그대로 뺀다. */
export function baseLevel(row: UniverseRow, basis: ChangeBasis): number | null {
  const d = row.deltas[basis]
  if (row.now == null || d == null) return null
  return row.unit === '%' ? row.now - d / 100 : row.now - d
}

function changeRow(row: UniverseRow, basis: ChangeBasis): ChangeRow {
  return {
    id: row.id,
    label: row.label,
    tenor: tenorOf(row.label),
    unit: row.unit,
    now: row.now,
    base: baseLevel(row, basis),
    deltaBp: row.deltas[basis],
    pct: row.range1y?.pct ?? null,
  }
}

/** 국고 커브 — 수준 둘(현재·기준)과 변화분. 막대 + 선 둘의 자료다. */
export function govtChange(u: Universe, basis: ChangeBasis): ChangeRow[] {
  return u.rows.filter((r) => r.kind === 'govt').map((r) => changeRow(r, basis))
}

/** 스왑스프레드(BSS) — 이미 bp 라 수준도 변화도 bp 다. */
export function bssChange(u: Universe, basis: ChangeBasis): ChangeRow[] {
  return u.rows.filter((r) => r.kind === 'bss').map((r) => changeRow(r, basis))
}

export type SectorRow = {
  id: string
  label: string
  /** 열 순서는 `cols` 와 같다. 없는 칸은 `null` — 0 이 아니다. */
  cells: { now: number | null; deltaBp: number | null; pct: number | null }[]
}

/** 섹터 표의 열 — 리포트 [크레딧] 이 쓰는 넷. */
export const SECTOR_COLS = ['1Y', '3Y', '5Y', '10Y'] as const

/**
 * 섹터 × 구간 스프레드. **행 순서를 바꾸지 않는다** — 레거시가 신용 사다리 순으로
 * 주고 있고, 여기서 다시 정렬하면 두 제품이 같은 자료를 다른 순서로 보인다.
 */
export function sectorChange(u: Universe, basis: ChangeBasis): SectorRow[] {
  const credit = u.rows.filter((r) => r.kind === 'credit')
  const order: string[] = []
  const bucket = new Map<string, UniverseRow[]>()
  for (const r of credit) {
    const name = r.label.replace(/\s*\S+$/, '')
    if (!bucket.has(name)) {
      bucket.set(name, [])
      order.push(name)
    }
    bucket.get(name)?.push(r)
  }
  return order.map((name) => {
    const rows = bucket.get(name) ?? []
    return {
      id: rows[0]?.id ?? name,
      label: name,
      cells: SECTOR_COLS.map((t) => {
        const hit = rows.find((r) => tenorOf(r.label) === t)
        return {
          now: hit?.now ?? null,
          deltaBp: hit?.deltas[basis] ?? null,
          pct: hit?.range1y?.pct ?? null,
        }
      }),
    }
  })
}

/**
 * 변화 화면의 머리 — 커브 화면과 **같은 생김새**를 쓰되 변화분의 기준이 다르다.
 * 수준은 %, 변화는 bp. 기울기는 좋/나쁨이 없으므로 색을 안 입힌다.
 */
export function changeHeadlines(u: Universe, basis: ChangeBasis): Headline[] {
  const govt = u.rows.filter((r) => r.kind === 'govt')
  const find = (t: string) => govt.find((r) => tenorOf(r.label) === t) ?? null
  const y3 = find('3Y')
  const y10 = find('10Y')
  const lab = BASIS_LABEL[basis]
  const slope =
    y3?.now == null || y10?.now == null ? null : (y10.now - y3.now) * 100
  const slopeChg =
    y3?.deltas[basis] == null || y10?.deltas[basis] == null
      ? null
      : (y10.deltas[basis] as number) - (y3.deltas[basis] as number)
  return [
    {
      key: `chg-3y-${basis}`,
      eyebrow: `국고 3년 · Δ${lab}`,
      level: y3?.now ?? null,
      unit: '%',
      d1: y3?.deltas[basis] ?? null,
      good: 'down',
      digits: 3,
    },
    {
      key: `chg-10y-${basis}`,
      eyebrow: `국고 10년 · Δ${lab}`,
      level: y10?.now ?? null,
      unit: '%',
      d1: y10?.deltas[basis] ?? null,
      good: 'down',
      digits: 3,
    },
    {
      key: `chg-slope-${basis}`,
      eyebrow: `3s10s 기울기 · Δ${lab}`,
      level: slope,
      unit: 'bp',
      /* 스티프닝이 좋은지는 커브 포지션에 달렸고 우리는 포지션을 모른다. */
      good: 'none',
      d1: slopeChg,
      digits: 1,
    },
  ]
}

/* ══ 팩터 분해 — PCA ═════════════════════════════════════════════════════════
 * 고유분해는 `scripts/dump_risk_factor.py`(numpy) 가 한다. 여기서는 **읽고 표로 돌릴 뿐**
 * 셈하지 않는다 — 8×8 고유분해를 TS 로 손으로 짜면 수치가 조용히 틀리는 자리가 된다.
 *
 * ⚠ **고유벡터의 부호와 스케일은 임의다.** 덤프가 규약을 글자로 같이 넘기고(`signRule`·
 *   `scaleRule`) 화면이 그걸 **그대로 적는다.** 적지 않으면 다음에 다시 돌렸을 때 부호가
 *   뒤집혀도 아무도 모른다.
 * ⚠ 설명력(%)은 **좋/나쁨이 아니다** — 커브가 평행하게 움직이는 비중이 높은 게 우리에게
 *   좋은지는 포지션을 알아야 말할 수 있다. 화면에서 `good='none'`.
 */

export type FactorComponent = {
  k: number
  name: string
  means: string
  /** 설명력(%). 좋/나쁨이 없는 양이다. */
  share: number
  cumShare: number
  /** 요인 하루 움직임의 σ(bp). */
  sigma: number
  /** 그 1σ 가 테너별로 미는 bp. `tenors` 와 같은 순서. */
  loadings: number[]
  /** 단위 없는 고유벡터 — 부호 규약을 되짚을 수 있게 같이 온다. */
  vector: number[]
}

export type FactorBlock = {
  tenors: string[]
  obs: number
  totalVariance: number
  components: FactorComponent[]
  eigenvalues: number[]
}

export type FactorDecomposition = {
  window: number
  /** 테너별 누적 변화(bp). 못 쟀으면 `null`. */
  total: number[] | null
  parts: {
    k: number
    name: string
    score: number
    bp: number[]
    /** **이격의 자** — 지난 `normDays` 영업일에 걸쳐 잰 같은 수의 |평균|(bp). */
    normBp?: number[] | null
    normScore?: number | null
  }[]
  residual: number[] | null
  /** 자를 잰 창(영업일). 자료가 모자라면 자가 `null` 이다. */
  normDays?: number
  normTotal?: number[] | null
  normResidual?: number[] | null
}

export type FactorDump = {
  generated: string
  today: string
  asof: string
  freshness: Freshness
  basis: string
  signRule: string[]
  scaleRule: string
  from: string | null
  to: string | null
  full: FactorBlock
  recent: FactorBlock | null
  recentDays: number
  decomposition: FactorDecomposition
  sources: RiskSource[]
  absent: Gap[]
}

/** 분해 표의 한 줄 — 테너마다 「전체 = 레벨 + 스팁 + 커브 + 잔차」가 맞는지 눈으로 본다. */
export type DecompRow = {
  tenor: string
  total: number | null
  parts: (number | null)[]
  residual: number | null
  /**
   * **이격** — 이번 5일 변화가 「지난 20영업일에 걸쳐 잰 같은 수」의 몇 배인가
   * [OWNER 2026-11-18]. `1` 이면 평소만큼, `2` 면 두 배, 부호는 방향이다.
   *
   * 왜 필요한가: bp 로만 보면 **레벨이 늘 제일 크다**(실측 2026-11-18 점수 레벨 23.7 ·
   * 스팁 3.7 · 커브 1.8). 그런데 **제 크기 대비**로는 레벨 1.24배 · 스팁 0.75배 ·
   * 커브 1.32배라 **이번 주에 특이한 것은 커브**다 — bp 그림에서는 안 보인다.
   * ⚠ 분모가 **절댓값의 평균**이라 0 이 아니다. 그래도 0 이면 `null`(몫이 없다).
   */
  dev: { total: number | null; parts: (number | null)[]; residual: number | null }
}

/**
 * 요인 **점수**의 이격 — 「레벨이 평소의 몇 배로 움직였나」. 패널의 머리 수다.
 *
 * 테너별 기여(`DecompRow.dev`)와 **같은 자**이고 요인 하나당 한 수라 더 읽기 쉽다.
 */
export function decompScoreDevs(d: FactorDump): (number | null)[] {
  return d.decomposition.parts.map((p) => ratio(p.score, p.normScore))
}

/** 값 ÷ 자. 자가 없거나 0 이면 **몫이 없다** — 0 으로 나눈 큰 수를 지어내지 않는다. */
function ratio(v: number | null | undefined, norm: number | null | undefined): number | null {
  if (v == null || norm == null || !Number.isFinite(v) || !Number.isFinite(norm)) return null
  return norm === 0 ? null : v / norm
}

export function decompRows(d: FactorDump): DecompRow[] {
  const { tenors } = d.full
  const dec = d.decomposition
  return tenors.map((tenor, i) => ({
    tenor,
    total: dec.total?.[i] ?? null,
    parts: dec.parts.map((p) => p.bp[i] ?? null),
    residual: dec.residual?.[i] ?? null,
    dev: {
      total: ratio(dec.total?.[i], dec.normTotal?.[i]),
      parts: dec.parts.map((p) => ratio(p.bp[i], p.normBp?.[i])),
      residual: ratio(dec.residual?.[i], dec.normResidual?.[i]),
    },
  }))
}

/**
 * 「세 요인이 커브 변화의 몇 %를 설명했나」 — 잔차의 크기로 잰다.
 *
 * 분산 비중(`share`)과 **다른 수**다. `share` 는 10년 표본 전체의 이야기이고 이것은
 * **이번 한 주**의 이야기다. 둘을 같은 열에 두면 읽는 사람이 하나로 읽는다.
 */
/**
 * 팩터 화면의 첫 문장. **화면이 짓지 않게** 여기서 짓는다 — 조각으로 끼우면 한글 조사가
 * 수에서 떨어져 「90.4% 가」처럼 선다(실측으로 잡았다).
 */
export function factorSentence(d: FactorDump): string | null {
  const one = d.full.components[0]
  const three = d.full.components[2] ?? d.full.components[d.full.components.length - 1]
  if (!one) return null
  const pc = (x: number) => `${x.toFixed(1)}%`
  const tail = three ? ` 셋을 더하면 ${pc(three.cumShare)}다.` : ''
  return `커브 일별 움직임의 ${pc(one.share)}가 ${one.name} 하나로 설명된다.${tail}`
}

export function decompFit(d: FactorDump): number | null {
  const { total, residual } = d.decomposition
  if (!total || !residual) return null
  let num = 0
  let den = 0
  for (let i = 0; i < total.length; i++) {
    const t = total[i]
    const r = residual[i]
    if (t == null || r == null) continue
    num += r * r
    den += t * t
  }
  if (den === 0) return null
  return (1 - Math.sqrt(num / den)) * 100
}

/* ══ 페이퍼 북 — 레거시 라이브 ═══════════════════════════════════════════════
 * `/api/paper` 와 `/api/paper/risk` 를 **GET 만** 한다. 북을 건드리지 않는다.
 *
 * ★ 상태기계가 1급이다. 레거시가 상태를 낱말로 주지 않으므로 **다리의 수로** 가린다:
 *     등록  `entry` 와 `knobs`(동결된 손잡이)가 있다 — 그 다리는 사전등록된 것이다
 *     진행  `open === true` — 아직 들고 있다
 *     판정  `open === false` — 청산됐고 **그제서야 채점된다**
 *     판정불가  `pending > 0` 또는 `mark == null` — 수를 못 매겼다
 *   **미판정에 색을 입히지 않는다.** 아직 판정 안 난 손익을 초록으로 칠하면 「벌었다」로
 *   읽히는데, 그건 판정이 끝난 뒤에만 할 수 있는 말이다.
 */

export type PaperState = 'open' | 'scored' | 'pending'

export const PAPER_STATE_LABEL: Record<PaperState, string> = {
  open: '진행',
  scored: '판정',
  pending: '판정불가',
}

export type PaperSplit = {
  exec: number | null
  carry: number | null
  rolldown: number | null
  startup: number | null
  funding: number | null
  valuation: number | null
  cost: number | null
  total: number | null
  legs: number
}

export type PaperLeg = {
  n: number
  kind: string
  tenor: string
  side: string
  entry: string
  level: number | null
  notional: number | null
  dv01: number | null
  tag: string
  series: string | null
  exit: string | null
  exitLevel: number | null
  mark: number | null
  markT: string | null
  open: boolean
  bp: number | null
  pnl: number | null
  why: string | null
  knobs: Record<string, number | string> | null
  knobsAt: string | null
}

/** 진행 중인 레인의 **계기판** — 지금 z 와 청산·손절 문턱까지의 거리. 청산된 레인은 `null`. */
export type PaperTrack = {
  series: string
  z: number | null
  entryZ: number | null
  dir: number | null
  asof: string | null
  hit: string | null
  why: string | null
  unit: string | null
  v: number | null
  exitLevel: number | null
  stopLevel: number | null
  exitGap: number | null
  stopGap: number | null
  nearest: { kind: string; gap: number | null } | null
}

/**
 * 레인(묶음) 하나.
 *
 * ⚠ **`legs` 는 다리 «번호» 배열이다**(`[1, 2]`), 다리 객체가 아니다. 실측으로 잡았다 —
 * 객체로 읽었더니 「동결된 손잡이」 표가 네 줄 전부 「적혀 있지 않습니다」로 섰다. 화면은
 * 멀쩡해 보이고 **자료가 없는 것처럼** 읽혔다. 다리는 `legsOf()` 로 `position.legs` 에서
 * 번호로 찾는다.
 */
export type PaperGroup = {
  key: string
  label: string
  total: boolean
  legs: number[]
  open: number
  closed: number
  pnl: number | null
  scoredPnl: number | null
  scored: number
  pending: number
  netDv01: number | null
  grossDv01: number | null
  openNotional: number | null
  clock: string | null
  staleLegs: number[] | null
  split: PaperSplit | null
  unit: string | null
  /** 레인이 보는 계열(스프레드·플라이 식). */
  series: string | null
  /** **동결된** 손잡이 — 사전등록의 증거다. */
  knobs: Record<string, number | string> | null
  /** 다리마다 손잡이가 다른가. 참이면 「한 벌로 동결됐다」고 말할 수 없다. */
  knobsMixed: boolean | null
  entryT: string | null
  exitT: string | null
  entryV: number | null
  now: number | null
  nowBasis: string | null
  delta: number | null
  track: PaperTrack | null
}

export type PaperNearest = {
  key: string
  label: string
  series: string | null
  kind: string
  gap: number | null
  unit: string | null
} | null

export type Paper = {
  available: boolean
  opened: string | null
  asof: string | null
  today: string | null
  costBp: number | null
  notional: number | null
  position: {
    legs: PaperLeg[]
    groups: PaperGroup[]
    open: number
    closed: number
    pnl: number | null
    scoredPnl: number | null
    scored: number
    pending: number
    netDv01: number | null
    grossDv01: number | null
    openNotional: number | null
    trades: number | null
    tradesOpen: number | null
    nearest: PaperNearest
    split: PaperSplit | null
  } | null
  failed: { key?: string; label?: string; why?: string }[]
}

/** `/api/paper/live` — **3.4초** 걸린다(실측 2026-11-02). 서버에서 기다리지 않는다. */
export type PaperLive = {
  available: boolean
  levels: { tenor?: string; kind?: string; level?: number | null }[]
  asof: string | null
  sources: { name: string; table: string | null; asof?: string | null; ageMin?: number | null; why: string }[]
  why: string | null
}

export type PaperRisk = {
  window: string
  since: string
  to: string
  n: number
  minN: number
  trades: { key: string; label: string; legs: number[] }[]
  matrix: (number | null)[][]
  excluded: { key: string; label: string; why: string }[]
  basis: string
}

export type Funding = {
  basis: string
  basisLabel: string
  spreadBp: number | null
  label: string
  latest: number | null
  from: string
  to: string
}

/** 묶음 하나의 상태. **다리의 수로** 가린다 — 레거시가 낱말을 안 준다. */
export function groupState(g: PaperGroup): PaperState {
  if (g.pending > 0) return 'pending'
  if (g.open > 0) return 'open'
  return 'scored'
}

/** 레인의 다리들. `g.legs` 는 **번호**라 `position.legs` 에서 찾아야 한다. */
export function legsOf(legs: PaperLeg[], g: PaperGroup): PaperLeg[] {
  const want = new Set(g.legs)
  return legs.filter((l) => want.has(l.n))
}

/** 동결된 손잡이를 한 줄로. **사전등록의 증거**라 글자로 남긴다. */
export function knobLine(g: PaperGroup): string {
  if (!g.knobs) return ''
  const bits = Object.entries(g.knobs).map(([k, v]) => `${k} ${v}`)
  return g.knobsMixed ? `${bits.join(' · ')} (다리마다 다름)` : bits.join(' · ')
}

/** 다리 하나의 상태. */
export function legState(l: PaperLeg): PaperState {
  if (l.open) return l.mark == null ? 'pending' : 'open'
  return l.exitLevel == null ? 'pending' : 'scored'
}

/**
 * 묶음의 손익을 화면에 **색으로** 내보낼 수 있나.
 *
 * 판정이 끝난 묶음만 참이다. 진행 중인 묶음의 평가손익에 색을 입히면 「벌었다/잃었다」로
 * 읽히는데 그건 판정 뒤의 말이다. [OWNER] 「미판정은 회색 잠금」의 코드판이다.
 *
 * ⚠ 색이 되더라도 이 데스크 규약에서 손익의 좋/나쁨은 **`good='none'`** 이다 —
 *   페이퍼 북은 사전등록 레인의 성적이고, 수익률의 부호가 「우리에게 좋은가」와 같지 않다
 *   (레인 하나가 벌었다는 것이 북이 벌었다는 말이 아니다). 그래서 이 함수는 **잠금 여부**만
 *   가리고, 색은 아무 칸에도 안 입힌다.
 */
export function isScored(g: PaperGroup): boolean {
  return groupState(g) === 'scored'
}

/** 원 → 만원. 금액 단위를 위험 탭에서 한 가지로 맞춘다(리포트 [E] 와 같은 만원). */
export function toManwon(won: number | null | undefined): number | null {
  if (won == null || Number.isNaN(won)) return null
  return won / 10_000
}

/* ══ 읽기 — **서버에서만** 돈다 ══════════════════════════════════════════════
 * 아래는 `node:fs` 를 쓴다. 클라이언트 컴포넌트에서 import 하면 번들이 터진다.
 * 위쪽(순수한 셈)과 한 줄로 갈라 둔 것은 `lib/macro.ts`·`lib/today.ts` 와 같은 배치다.
 */

export const RISK_SOURCE = 'public/data/risk.json'
export const RISK_HOWTO = 'python scripts/dump_risk.py --write'
export const FACTOR_SOURCE = 'public/data/risk_factor.json'
export const FACTOR_HOWTO = 'python scripts/dump_risk_factor.py --write'

/** 못 읽으면 `null`. **까닭을 지어내지 않는다** — 아는 사실은 「못 읽었다」 하나다. */
function readJson<T>(file: string): T | null {
  try {
    const p = path.join(process.cwd(), 'public', 'data', file)
    return JSON.parse(fs.readFileSync(p, 'utf8')) as T
  } catch {
    return null
  }
}

export function readRisk(): RiskDump | null {
  return readJson<RiskDump>('risk.json')
}

export function readRiskFactor(): FactorDump | null {
  return readJson<FactorDump>('risk_factor.json')
}

/** 덤프가 며칠 낡았나 — **달력일**이다(영업일 나이는 레거시가 `freshness` 로 준다). */
export function dumpAgeDays(d: { asof: string }, today: string): number | null {
  const a = Date.parse(`${d.asof}T00:00:00Z`)
  const b = Date.parse(`${today}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.round((b - a) / 86_400_000)
}

/** 서울 날짜 — 서버의 시간대가 무엇이든 **데스크의 오늘**로 센다. */
export function seoulToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** 덤프가 낡았나 — 패널의 `status` 를 고르는 한 줄. 사흘(달력일)을 넘기면 낡았다고 말한다. */
export const STALE_DAYS = 3

export function dumpStatus(d: { asof: string } | null, today: string): 'live' | 'partial' | 'empty' {
  if (d === null) return 'empty'
  const age = dumpAgeDays(d, today)
  return age != null && age > STALE_DAYS ? 'partial' : 'live'
}

/** σ20 이력 — 목업 07 「σ20 추이」. 테너마다 롤링 σ20(bp, 연율) 전 구간. 셈은 `rollingSigmaBp` 하나. */
export function sigmaTrend(d: RiskDump): { tenor: string; dates: string[]; values: (number | null)[] }[] {
  return d.swap.tenors.map((tenor, i) => ({
    tenor,
    dates: d.swap.dates,
    values: rollingSigmaBp(d.swap.levels[i] ?? [], SIGMA_SHORT_DAYS),
  }))
}
