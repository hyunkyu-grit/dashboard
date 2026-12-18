/* 규칙 테스트 — 목업 16 「고정 양식 · 조건 최대 3개」.
 *
 * [OWNER 2026-11-09] 「블록 쌓아서 테크니컬 테스트해보는 것 폐기」는 **낱말을 쌓아 조건을 짓는
 * 문법**을 폐기한 것이다. 이 판은 목업 16 그대로 **고정 양식**(대상 · 방향 · 조건 ≤3 · 청산 N일 ·
 * 비용)이고 지표 다섯만 고른다 — 쌓지 않는다. [OWNER 2026-11-13] 「목업 기준으로 밀기」.
 *
 * 자료: 국채선물 일봉 250거래일(`scan_ta.json`). 목업은 3년이지만 덤프가 1년이라 **1년**이다(적는다).
 * 틱 = 0.01. 비용은 왕복 틱. 진입 = 조건 전부 참(포지션 없을 때) · 청산 = N거래일 뒤 종가.
 *   적중률     = 손익 > 0 인 거래 비율
 *   균형 정확도 = (상승 거래일 중 매수 신호 비율 + 하락 거래일 중 매도 신호 비율) / 2 — 신호일 기준
 *   샤프(연)   = 거래 손익(틱)의 평균/표본σ × √(250/N)
 *   최대 낙폭  = 누적 손익(틱) 고점 대비 */

import { stdev } from './risk'
import { sma } from './trendsig'

export const RULE_INDICATORS = [
  { id: 'rsi14', label: 'RSI(14)', unit: '' },
  { id: 'smaGap', label: 'SMA20 − SMA200', unit: '가격' },
  { id: 'smaGapAbs', label: '|SMA20 − SMA200|', unit: '가격' },
  { id: 'roc10', label: 'ROC(10) %', unit: '%' },
  { id: 'pctB', label: '%B(20, 2σ)', unit: '' },
] as const
export type RuleIndicator = (typeof RULE_INDICATORS)[number]['id']
export type RuleOp = '>=' | '<='
export type RuleCond = { ind: RuleIndicator; op: RuleOp; value: number }
export type Rule = { dir: '매수' | '매도'; conds: RuleCond[]; exitDays: number; costTicks: number }
export const TICK = 0.01

export type Trade = { entry: string; exit: string; entryPx: number; exitPx: number; pnlTicks: number }
export type RuleResult = {
  trades: Trade[]
  hitRate: number | null
  balancedAcc: number | null
  avgTicks: number | null
  maxDdTicks: number | null
  sharpe: number | null
  equity: { t: string; v: number }[]
  holdEquity: { t: string; v: number }[]
  byYear: { year: string; n: number; acc: number | null }[]
}

export function rsi(closes: readonly (number | null)[], n = 14): (number | null)[] {
  const out: (number | null)[] = []
  let ag = 0
  let al = 0
  let seeded = 0
  for (let i = 0; i < closes.length; i++) {
    const a = closes[i - 1]
    const b = closes[i]
    if (i === 0 || a == null || b == null) {
      out.push(null)
      continue
    }
    const d = b - a
    const g = Math.max(d, 0)
    const l = Math.max(-d, 0)
    if (seeded < n) {
      ag += g / n
      al += l / n
      seeded++
      out.push(seeded === n ? (al === 0 ? 100 : 100 - 100 / (1 + ag / al)) : null)
      continue
    }
    ag = (ag * (n - 1) + g) / n
    al = (al * (n - 1) + l) / n
    out.push(al === 0 ? 100 : 100 - 100 / (1 + ag / al))
  }
  return out
}

export function indicatorSeries(closes: readonly (number | null)[]): Record<RuleIndicator, (number | null)[]> {
  const s20 = sma(closes, 20)
  const s200 = sma(closes, 200)
  const gap = closes.map((_, i) => (s20[i] == null || s200[i] == null ? null : (s20[i] as number) - (s200[i] as number)))
  const roc = closes.map((c, i) => {
    const p = closes[i - 10]
    return c == null || p == null || p === 0 ? null : ((c - p) / p) * 100
  })
  const pctB = closes.map((c, i) => {
    if (c == null || i < 19) return null
    const w = closes.slice(i - 19, i + 1).filter((x): x is number => x != null)
    if (w.length < 20) return null
    const m = w.reduce((a, b) => a + b, 0) / 20
    const sd = stdev(w)
    if (sd == null || sd === 0) return null
    return (c - (m - 2 * sd)) / (4 * sd)
  })
  return { rsi14: rsi(closes, 14), smaGap: gap, smaGapAbs: gap.map((g) => (g == null ? null : Math.abs(g))), roc10: roc, pctB }
}

export function runRule(dates: readonly string[], closes: readonly (number | null)[], rule: Rule): RuleResult {
  const ind = indicatorSeries(closes)
  const dir = rule.dir === '매수' ? 1 : -1
  const ok = (i: number) =>
    rule.conds.length > 0 &&
    rule.conds.every((c) => {
      const v = ind[c.ind][i]
      if (v == null) return false
      return c.op === '>=' ? v >= c.value : v <= c.value
    })
  const trades: Trade[] = []
  let i = 0
  const n = closes.length
  while (i < n) {
    const px = closes[i]
    if (px != null && ok(i) && i + rule.exitDays < n && closes[i + rule.exitDays] != null) {
      const j = i + rule.exitDays
      const out = closes[j] as number
      trades.push({
        entry: dates[i] as string,
        exit: dates[j] as string,
        entryPx: px,
        exitPx: out,
        pnlTicks: (dir * (out - px)) / TICK - rule.costTicks,
      })
      i = j + 1
      continue
    }
    i++
  }
  const pnls = trades.map((t) => t.pnlTicks)
  const hit = pnls.length ? pnls.filter((p) => p > 0).length / pnls.length : null
  //   균형 정확도 — 규칙을 「방향 분류기」로 본다: 조건 참이면 규칙 방향, 거짓이면 반대 방향을
  //   예측한다고 치고, N일 뒤 실제 방향과 맞춘 비율을 (규칙 방향 날 · 반대 방향 날) 둘로 갈라 평균.
  //   50% = 동전 던지기(목업 16 의 「50% = 동전 던지기」). 신호가 드물면 반대 날은 거의 다 맞고
  //   규칙 날은 거의 다 틀려 50% 근처로 간다 — 그게 맞는 수다.
  let withAll = 0
  let withHit = 0
  let againstAll = 0
  let againstHit = 0
  for (let k = 0; k + rule.exitDays < n; k++) {
    const a = closes[k]
    const b = closes[k + rule.exitDays]
    if (a == null || b == null || b === a) continue
    const moved = b > a ? 1 : -1
    const predicted = ok(k) ? dir : -dir
    if (moved === dir) {
      withAll++
      if (predicted === moved) withHit++
    } else {
      againstAll++
      if (predicted === moved) againstHit++
    }
  }
  const bal = withAll && againstAll ? ((withHit / withAll + againstHit / againstAll) / 2) * 100 : null
  let cum = 0
  let peak = 0
  let dd = 0
  const equity: { t: string; v: number }[] = []
  for (const t of trades) {
    cum += t.pnlTicks
    peak = Math.max(peak, cum)
    dd = Math.min(dd, cum - peak)
    equity.push({ t: t.exit, v: Math.round(cum * 100) / 100 })
  }
  const first = closes.find((x): x is number => x != null) ?? null
  const holdEquity = dates.map((d, k) => ({ t: d, v: first == null || closes[k] == null ? 0 : Math.round(((dir * ((closes[k] as number) - first)) / TICK) * 100) / 100 }))
  const sd = pnls.length >= 3 ? stdev(pnls) : null
  const avg = pnls.length ? pnls.reduce((a, b) => a + b, 0) / pnls.length : null
  const years = [...new Set(trades.map((t) => t.exit.slice(0, 4)))].sort()
  const byYear = years.map((y) => {
    const ts = trades.filter((t) => t.exit.startsWith(y))
    return { year: y, n: ts.length, acc: ts.length ? (ts.filter((t) => t.pnlTicks > 0).length / ts.length) * 100 : null }
  })
  return {
    trades,
    hitRate: hit == null ? null : hit * 100,
    balancedAcc: bal,
    avgTicks: avg,
    maxDdTicks: trades.length ? dd : null,
    sharpe: sd == null || sd === 0 || avg == null ? null : (avg / sd) * Math.sqrt(250 / rule.exitDays),
    equity,
    holdEquity,
    byYear,
  }
}
