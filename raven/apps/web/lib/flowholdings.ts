import { type Side, sideSeries } from './signal'
import {
  WIN_1Y,
  WIN_3Y,
  changeOver,
  diffs,
  pctChange,
  streak,
  windowPercentile,
  windowRange,
} from './stats'

/* 보유 · 대차 화면(`flow/holdings`)의 **자료 층** — `lib/flowpanel.ts` 와 같은 자리다. (2026-11-13)
 *
 * 왜 따로인가: `lib/flow.ts` 머리말이 「여기서 셈하지 않는다」(덤프가 집계한 것을 읽어 넘기는
 * 자리)다. 연속·1Y·3Y 백분위·비중은 **창이 움직이는 셈**이라 덤프에 못 굽는다(FIX_SPEC §3.4)
 * ⇒ 덤프가 750일 **이력**(`history`)만 싣고 여기서 `lib/stats.ts` 를 불러 줄 모양으로 묶는다.
 *
 * ★ 셈은 전부 `lib/stats.ts`·`lib/signal.ts` 를 부른다 — 백분위·연속·변화·우위를 여기서 다시 짓지
 *   마라. 그래야 Recap 의 1Y·3Y 와 이 화면의 1Y·3Y 가 **같은 정의**다.
 * ★ `null` 은 0 이 아니다. 창이 안 차면 `-`.
 */

export type HoldingsHistory = {
  days: number
  dates: string[]
  bySubject: Record<string, (number | null)[]>
  total: (number | null)[]
}

export type HoldingsLending = {
  days: number
  dates: string[]
  unit: string
  balance: (number | null)[]
  trade: (number | null)[]
  repay: (number | null)[]
}

/** 표의 `Chg·%` 토글 — 명세 `1D · 20D · 60D`. */
export const HOLD_WINDOWS = [
  { id: 'd1', label: '1D', days: 1 },
  { id: 'd20', label: '20D', days: 20 },
  { id: 'd60', label: '60D', days: 60 },
] as const
export type HoldWindow = (typeof HOLD_WINDOWS)[number]['id']

export type HoldRow = {
  subject: string
  /** 잔고(억원) — 수준이라 색이 없다. */
  level: number | null
  /** 창별 변화(억원)와 변화율(%). 토글이 둘 중 하나를 고른다. */
  chg: Record<HoldWindow, number | null>
  pct: Record<HoldWindow, number | null>
  /** 하루 변화의 부호 연속. 0 이면 `-`. */
  streak: number
  p1y: number | null
  p3y: number | null
  /**
   * `p1y` 가 **무엇 안에서의 자리인가** — 그 1년 창의 최저~최고(억원).
   * 창이 안 차면 `null` 이고, 그때는 `p1y` 도 `null` 이다(같은 조건).
   * ★ 화면이 백분위를 **띠 위의 점**으로 그리면서 말풍선이 이 두 수를 적는다
   *   [lane-c · 2026-12-02]. 자리만 주고 범위를 안 주면 「60% 가 얼마냐」를 못 읽는다.
   */
  band1y: { lo: number; hi: number } | null
  /** 잔고 ÷ 주체 합계(%). */
  share: number | null
}

export type HoldKpi = {
  key: string
  eyebrow: string
  level: number | null
  unit: string
  chg: number | null
  pct: number | null
  /** 넷째 칸(대차잔량)만 — 3년 백분위. */
  p3y?: number | null
}

export type LendingChart = {
  dates: string[]
  balance: (number | null)[]
  trade: (number | null)[]
  repay: (number | null)[]
  /** 잔량 **하루 변화**에 §3.1 규칙을 건 것 — 증가(`buy`)/감소(`sell`) 우위. 그림 음영 전용. */
  sides: Side[]
}

export type HoldingsView = {
  kpi: HoldKpi[]
  rows: HoldRow[]
  total: HoldRow
  lending: LendingChart | null
  /** 대차잔량 **시장 전체** 한 줄 — 주체 줄들과 **같은 `rowOf`** 를 지난다 (2026-11-20).
   *
   * ★ 왜 여기인가: 보유 표가 대차잔량을 **같은 표의 한 묶음**으로 들게 되면서 그 줄도
   *   창별 변화·연속·1Y·3Y 가 필요해졌다. 앞서는 `kpi` 가 1D 변화와 3Y 자리만 들고 있었다.
   *   화면에서 다시 세면 「주체의 1Y」와 「대차의 1Y」가 **다른 정의**가 되는 날이 온다 —
   *   이 모듈 머리말이 막으려는 바로 그것이다. */
  lendRow: HoldRow | null
}

function last<T>(xs: readonly (T | null | undefined)[]): T | null {
  for (let i = xs.length - 1; i >= 0; i--) {
    const v = xs[i]
    if (v != null) return v
  }
  return null
}

/** 재고(잔고)는 빈 날을 **앞값으로 잇는다** — 휴일 한 칸(2026-11-13 실측: 750일 중 1) 때문에
 *  3Y 창이 안 차서 전 주체가 `-` 였다. 흐름이 아니라 수준이므로 잇는 것이 맞다. */
export function ffill(xs: readonly (number | null)[]): (number | null)[] {
  let prev: number | null = null
  return xs.map((x) => {
    if (x != null) prev = x
    return prev
  })
}

function rowOf(subject: string, raw: readonly (number | null)[], total: number | null): HoldRow {
  const xs = ffill(raw)
  const chg = {} as Record<HoldWindow, number | null>
  const pct = {} as Record<HoldWindow, number | null>
  const now = last(xs)
  for (const w of HOLD_WINDOWS) {
    chg[w.id] = changeOver(xs, w.days)
    pct[w.id] = pctChange(now, chg[w.id])
  }
  return {
    subject,
    level: now,
    chg,
    pct,
    streak: streak(diffs(xs)),
    p1y: windowPercentile(xs, WIN_1Y),
    p3y: windowPercentile(xs, WIN_3Y),
    band1y: windowRange(xs, WIN_1Y),
    share: now != null && total != null && total !== 0 ? (now / total) * 100 : null,
  }
}

/** KPI 머리 칸 셋 — 명세 「외국인 · 보험기금 · 은행 잔고」. */
export const HOLD_KPI = ['외국인', '보험기금', '은행'] as const

export function holdingsView(args: {
  subjects: readonly string[]
  history: HoldingsHistory
  unit: string
  lending: HoldingsLending | null
}): HoldingsView {
  const { subjects, history, unit, lending } = args
  const totalNow = last(history.total)
  const rows = subjects.map((s) => rowOf(s, history.bySubject[s] ?? [], totalNow))
  const total = rowOf('합계', history.total, totalNow)

  const kpi: HoldKpi[] = HOLD_KPI.map((s) => {
    const r = rows.find((x) => x.subject === s)
    return { key: s, eyebrow: `${s} 잔고`, level: r?.level ?? null, unit, chg: r?.chg.d1 ?? null, pct: r?.pct.d1 ?? null }
  })

  let lend: LendingChart | null = null
  if (lending) {
    const bal = lending.balance
    const d = diffs(bal)
    kpi.push({
      key: 'lend',
      eyebrow: '대차잔량',
      level: last(bal),
      unit: lending.unit,
      chg: changeOver(bal, 1),
      pct: pctChange(last(bal), changeOver(bal, 1)),
      p3y: windowPercentile(bal, WIN_3Y),
    })
    //   「증가/감소 우위」 — 흐름 = 잔량의 하루 변화 · 포지션 = 잔량 그 자체(FIX_SPEC §3.4).
    lend = { dates: lending.dates, balance: bal, trade: lending.trade, repay: lending.repay, sides: sideSeries(d, bal) }
  }

  return {
    kpi,
    rows,
    total,
    lending: lend,
    //   비중은 **뜻이 없다**(주체 합의 몫이 아니다) ⇒ 분모를 안 준다.
    lendRow: lending ? rowOf('대차잔량', lending.balance, null) : null,
  }
}
