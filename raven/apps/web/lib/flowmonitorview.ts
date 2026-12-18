import fs from 'node:fs'
import path from 'node:path'

import { readFlowCash, readFlowCredit, readFlowFutures, readFlowPdSrc } from '@/lib/flowpanel'
import {
  LEND_RULER_MAX,
  type LendMonitorRow,
  MON_LOOKBACK,
  MON_WINDOWS,
  type MonWindow,
  type MonitorInput,
  type MonitorRow,
  type RangeBand,
  type RankLists,
  type RankPair,
  SIGMA_MIN_OBS,
  type ShareRow,
  barFill,
  intensity,
  intensityText,
  lendMonitorRows,
  monitorRows,
  rollingSum,
  scoreText,
  shareRows,
  shortIssue,
  tenEqvSeries,
  topBottom,
} from '@/lib/flowmonitor'

/* FLOW 모니터의 **자료 층** — 덤프를 읽어 화면이 그대로 그릴 모양으로 묶는다.
 *
 * 왜 `lib/flowmonitor.ts` 와 따로인가: 저쪽은 **순수**다(`node:fs` 가 없다) — 그래서 시험이
 * 수를 직접 걸고, 고정물 하나로 식 전체를 지킨다. 읽기를 거기 섞으면 그 시험이 덤프에
 * 매이고 **날마다 빨개진다**. 이쪽은 읽고·고르고·묶기만 하고 **새 셈을 안 짓는다**.
 *
 * ★★★ 화면에 넘기는 것은 **이미 다 센 수**다. 클라이언트 조각이 창을 다시 세면 같은 수가
 *   두 자리에서 갈린다(이 리포의 단골). 눌러서 바뀌는 것(보기 셋 · 고른 줄)도 **미리 다**
 *   세어 넘긴다 — 250일 × 6주체 × 보기 셋이라 그래도 작다.
 */

/* ── 10년등가 환산자 ──────────────────────────────────────────────────────── */

/** `risk.json` 중 이 층이 읽는 블록 — 선물 내재금리 두 줄. */
export type RiskHedgeDump = {
  hedge?: Record<string, { dates?: string[]; fut?: (number | null)[] }>
  dv01?: Record<string, number>
}
export const RISK_FILE = 'public/data/risk.json'
export const FLOW_MONITOR_FILE = 'public/data/flow_monitor.json'

function read<T>(file: string): T | null {
  try {
    const p = path.join(process.cwd(), file)
    if (!fs.existsSync(p)) return null
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T
  } catch {
    return null
  }
}

export const readRiskHedge = () => read<RiskHedgeDump>(RISK_FILE)

/** 그림이 받는 날 수 — 점수 창(250)이 아니라 **기간 램프의 끝**(`3Y` 750)이 정한다. */
export const MON_KEEP = 750 + 60

/** 국채선물 명목채 — 5% 쿠폰 · 반기 · 액면 1억. KRX 규격이고 둘이 같다. */
const FUT_COUPON = 0.05
const FUT_FREQ = 2
const FUT_FACE = 100_000_000
/** 환산자를 못 재면 이 수를 쓴다 — 2026-11-20 실측. 화면이 「고정값」이라 적는다. */
export const TEN_EQV_FALLBACK = 3.0159

function futPrice(yieldPct: number, years: number): number {
  const r = yieldPct / 100 / FUT_FREQ
  const n = years * FUT_FREQ
  const cpn = (FUT_FACE * FUT_COUPON) / FUT_FREQ
  let pv = 0
  for (let k = 1; k <= n; k++) pv += cpn / (1 + r) ** k
  return pv + FUT_FACE / (1 + r) ** n
}

/** 1bp 당 값(원/계약) — 중앙차분. */
function futDv01(yieldPct: number, years: number): number {
  return (futPrice(yieldPct - 0.005, years) - futPrice(yieldPct + 0.005, years)) / 10
}

export type TenEqv = { ratio: number; basis: string }

/**
 * **3선 → 10년등가 배수.** 선물 내재금리로 명목채를 가격 매겨 DV01 비를 잰다.
 *
 * ★ 레거시 IRS PV01 비(`risk.json.dv01` 10Y/3Y)와 **2.3% 안에서 같다**(실측 2026-11-20:
 *   3.0159 ↔ 2.9483) ⇒ 어느 쪽을 써도 합산이 안 흔들린다. 내재금리 쪽을 고른 까닭은
 *   **같은 축의 자료라 날마다 다시 잴 수 있어서**다.
 */
export function tenEqvRatio(risk: RiskHedgeDump | null): TenEqv {
  const last = (xs: readonly (number | null)[] | undefined) => {
    if (!xs) return null
    for (let i = xs.length - 1; i >= 0; i--) {
      const v = xs[i]
      if (v != null && Number.isFinite(v)) return v
    }
    return null
  }
  const y3 = last(risk?.hedge?.['3Y']?.fut)
  const y10 = last(risk?.hedge?.['10Y']?.fut)
  if (y3 != null && y10 != null) {
    const r = futDv01(y10, 10) / futDv01(y3, 3)
    if (Number.isFinite(r) && r > 0) {
      return { ratio: Math.round(r * 1e4) / 1e4, basis: '선물 내재금리 DV01 비' }
    }
  }
  const a = risk?.dv01?.['3Y']
  const b = risk?.dv01?.['10Y']
  if (a && b) return { ratio: Math.round((b / a) * 1e4) / 1e4, basis: 'IRS PV01 비(대체)' }
  return { ratio: TEN_EQV_FALLBACK, basis: '2026-11-20 고정값(원천 미수신)' }
}


/* ── 줄 보기 — 화면이 그대로 그린다 ───────────────────────────────────────── */

/** 창 한 칸 — 점수 · 막대 채움 · 글자 · 창 합. 셋이 **같은 자리에서** 나온다. */
export type MonWinCell = {
  id: MonWindow
  label: string
  z: number | null
  fill: number | null
  text: string
  sum: number | null
}

/**
 * 모니터 표의 **줄 하나, 그릴 모양 그대로**.
 *
 * ★★★ 서식이 왜 여기 있나 — 클라이언트 조각은 탭 창구(`_data.ts`)를 **못 들인다**
 *   (그 입구가 `node:fs` 를 끌고 온다). 조각 안에서 다시 서식을 지으면 같은 수가
 *   두 꼴로 서고, 그게 이 리포가 되풀이한 사고다. ⇒ 글자까지 서버에서 짓는다.
 */
export type MonRowView = {
  id: string
  label: string
  unit: string
  roll: boolean
  wins: MonWinCell[]
  pos: {
    now: number | null
    prev: number | null
    raw: number | null
    scale: number | null
    text: string
    prevText: string
    /** 52주 띠 — 풋볼 필드 [OWNER 2026-12-02 2.1]. 창이 모자라면 `null`. */
    band: BandView | null
  }
  intensity: string
  mix: string
  verdict: string
  /** 보기 환산 밖 — 판의 단위 글자(「10년등가」)를 이 줄엔 안 붙인다. */
  rawUnit: boolean
  /** 1년 일별 표준편차 — 말풍선이 적는다(σ 바닥 판정의 근거). */
  sigma: number | null
  obs: number
  last: number | null
}

function rowView(r: MonitorRow): MonRowView {
  return {
    id: r.id,
    label: r.roll ? `${r.label} 롤` : r.label,
    unit: r.unit,
    rawUnit: r.rawUnit,
    roll: r.roll,
    wins: MON_WINDOWS.map((w) => ({
      id: w.id,
      label: w.label,
      z: r.scores.z[w.id],
      fill: barFill(r.scores.z[w.id]),
      text: scoreText(r.scores.z[w.id]),
      sum: r.scores.sum[w.id],
    })),
    pos: {
      now: r.ruler.now,
      prev: r.ruler.prev,
      raw: r.ruler.raw,
      scale: r.ruler.scale,
      text: scoreText(r.ruler.now),
      prevText: scoreText(r.ruler.prev),
      //   ★ 자와 **같은 서식**으로 띠를 적는다 — 둘이 다르면 같은 수가 두 꼴로 선다.
      band: bandView(r.ruler.band, scoreText),
    },
    intensity: intensityText(r.intensity, r.last),
    mix: r.mix == null ? NA_TEXT : `${r.mix.near} : ${r.mix.far}`,
    verdict: r.verdict,
    sigma: r.scores.sd,
    obs: r.scores.obs,
    last: r.last,
  }
}

/* ── 52주 범위 띠 — **그릴 모양 그대로** [OWNER 2026-12-02 2.1] ──────────────── */

/**
 * 풋볼 필드 한 줄의 재료. **수와 글자를 같이** 들고 나간다.
 *
 * ★★★ 글자를 여기서 짓는 까닭은 이 파일 머리말의 그것과 같다 — 클라이언트 조각은 탭
 *   창구를 못 들이고, 조각 안에서 다시 서식을 지으면 **같은 수가 두 꼴로** 선다.
 * ★ 세 판(수급 포지션 · 보유 비중 · 대차 비율)이 **이 한 꼴**을 쓴다.
 */
export type BandView = {
  lo: number
  q1: number
  med: number
  q3: number
  hi: number
  now: number
  prevM: number | null
  /** **1년 자리**(%) — 풋볼 필드의 가로축. 랭크 백분위가 아니다(DEFS-LOCK D1). */
  pos: number | null
  /** **랭크 백분위**(%) — 말풍선에만. */
  rank: number | null
  obs: number
  /** 창이 52주를 다 채웠나. 거짓이면 화면이 「짧은 창」이라 적어야 한다. */
  full: boolean
  loText: string
  hiText: string
  medText: string
  nowText: string
  prevText: string
}

/** `RangeBand` 를 그릴 모양으로. 서식은 **부르는 쪽이 준다**(판마다 단위가 다르다). */
export function bandView(
  b: RangeBand,
  fmt: (v: number) => string,
): BandView | null {
  if (b == null) return null
  return {
    lo: b.lo,
    q1: b.q1,
    med: b.med,
    q3: b.q3,
    hi: b.hi,
    now: b.now,
    prevM: b.prevM,
    pos: b.pos,
    rank: b.pct,
    obs: b.obs,
    full: b.full,
    loText: fmt(b.lo),
    hiText: fmt(b.hi),
    medText: fmt(b.med),
    nowText: fmt(b.now),
    prevText: b.prevM == null ? NA_TEXT : fmt(b.prevM),
  }
}

/** 못 잰 칸의 글자 — `lib/flowmonitor.ts::NA` 와 같은 자여야 한다. */
const NA_TEXT = 'n/a'

/** 종목 한 줄, **그릴 모양 그대로**. 수급의 `MonRowView` 와 같은 갈래다. */
export type LendRowView = {
  code: string
  short: string
  name: string
  wins: { id: MonWindow; label: string; z: number | null; fill: number | null; text: string; chgText: string }[]
  ratio: number | null
  ratioPrev: number | null
  ratioText: string
  prevText: string
  band: { lo: number; hi: number } | null
  /** 52주 다섯 수 — 풋볼 필드 [OWNER 2026-12-02 2.1]. 옛 `band` 는 **그대로 둔다**. */
  band5: BandView | null
  bandText: string
  /** 1년 범위 안의 자리(%) — 사분면의 x 축이기도 하다. */
  pct: number | null
  pctText: string
  intensity: string
  verdict: string
  rulerMax: number
  balance: number | null
  issue: number | null
  obs: number
}

/** 외국인 보유 비중 한 줄. */
export type ShareRowView = {
  id: string
  label: string
  share: number | null
  shareText: string
  wins: { id: MonWindow; label: string; z: number | null; fill: number | null; text: string }[]
  pctText: string
  /** 52주 다섯 수 — 풋볼 필드 [OWNER 2026-12-02 2.1]. 관측이 모자라면 `full: false`. */
  band5: BandView | null
  codes: number | null
  listedEok: number | null
  frgnEok: number | null
}

const pctText = (p: number | null | undefined) =>
  p == null ? NA_TEXT : `${Math.round(p)}%`

function lendRowView(r: LendMonitorRow, max: number): LendRowView {
  return {
    code: r.code,
    short: r.short,
    name: r.name,
    wins: MON_WINDOWS.map((w) => ({
      id: w.id,
      label: w.label,
      z: r.scores.z[w.id],
      fill: barFill(r.scores.z[w.id]),
      text: scoreText(r.scores.z[w.id]),
      chgText:
        r.scores.sum[w.id] == null
          ? NA_TEXT
          : scoreText(r.scores.sum[w.id]),
    })),
    ratio: r.ratio,
    ratioPrev: r.ratioPrev,
    ratioText: r.ratio == null ? NA_TEXT : `${r.ratio.toFixed(1)}%`,
    prevText: r.ratioPrev == null ? NA_TEXT : `${r.ratioPrev.toFixed(1)}%`,
    band: r.band == null ? null : { lo: r.band.lo, hi: r.band.hi },
    band5: bandView(r.band, (v) => `${v.toFixed(1)}%`),
    bandText:
      r.band == null
        ? NA_TEXT
        : `${r.band.lo.toFixed(1)}% ~ ${r.band.hi.toFixed(1)}%`,
    pct: r.band?.pct ?? null,
    pctText: pctText(r.band?.pct),
    //   대차는 **매수/매도가 아니다** — 「상위 N%」만 적는다. 방향은 판정 칸이 말한다.
    //   ⚠ 「매수 상위 27%」로 적었더니 100px 칸에서 두 줄로 접혀 줄 키가 30 → 51 이
    //     됐고 일곱 줄이 판을 104px 넘겼다(실측 2026-11-23).
    intensity: r.intensity == null ? NA_TEXT : `상위 ${Math.max(0, Math.round(100 - r.intensity))}%`,
    verdict: r.verdict,
    rulerMax: max,
    balance: null,
    issue: null,
    obs: r.obs,
  }
}
/* ── 수급 — 선물 모니터 ───────────────────────────────────────────────────── */

export type MonMode = 'sum' | 'near' | 'far'
export const MON_MODES = [
  { id: 'sum', label: '합산' },
  { id: 'near', label: '3년' },
  { id: 'far', label: '10년' },
] as const

/** 줄을 눌렀을 때 서는 그림의 재료. */
export type DetailSeries = {
  dates: string[]
  flows: (number | null)[]
  /** 60일 누적 — 위 칸의 선. */
  cum: (number | null)[]
  /** 20일 누적이 1년 최저~최고 어디쯤인가. 창이 안 차면 `null`. */
  strip: { lo: number; hi: number; now: number } | null
}

export type HeadPick = {
  label: string
  z: number | null
  pos: number | null
  /** 1주 점수를 글자로 — 화면이 다시 서식하지 않는다. */
  zText: string
  /** 포지션 자 위의 수를 글자로. */
  posText: string
}


/** 모니터의 묶음 셋 — [OWNER 2026-11-23] 「같은 열 · 같은 점수 정의」. */
export type MonGroupId = 'fut' | 'cash' | 'credit'

export type MonGroup = {
  id: MonGroupId
  label: string
  unit: string
  /** 보기 — 선물만 셋(합산·3년·10년), 현물은 하나. 비면 고르개를 안 세운다. */
  modes: { id: string; label: string }[]
  /** 보기 → 줄. 보기가 하나면 열쇠가 `'one'` 이다. */
  rows: Record<string, MonRowView[]>
  detail: Record<string, Record<string, DetailSeries>>
  asof: string | null
  days: number
  /**
   * 표를 **못 세우는 까닭**. 있으면 줄 대신 이 한 줄이 선다.
   * ★ 점수를 못 재는 묶음에 **원액수를 대신 넣지 않는다**([OWNER 2026-11-23]) —
   *   같은 열에 다른 뜻의 수가 서면 읽는 사람이 둘을 견준다.
   */
  blocked: string | null
  note: string
  /** ⓘ 뒤로 가는 덧말 — 가정과 사실을 가르는 글(PD). 묶음 머리에 붙이면 줄이 접힌다. */
  pdNote?: string
  /**
   * **축이 다른 줄들** — 이 자들은 표의 나머지와 **다른 원천**에 서 있다 ⇒ 화면이 그 둘을
   * **제 묶음**으로 떼어 세운다 [OWNER 2026-11-24].
   * ★★★ 왜 떼나: 같은 열에 선 수는 **같은 물음의 답**이라고 읽힌다. 현물 아홉 줄은
   *   「현물 창구에서 그 주체가 산 양」이고 PD 두 줄은 「유통에서 산 양 **+ 입찰에서 받은
   *   몫**」이다 — 묶음 머리가 그 차이를 말하지 않으면 열을 가로질러 더하거나 견주게 된다.
   */
  pdIds?: string[]
  /** 그 묶음의 머리 — **몇 자**로 바탕을 적는다(한 줄을 넘기면 표가 판을 넘는다). */
  pdLabel?: string
  /** 그 묶음 머리의 말풍선 — **식과 원천 둘**을 한 문장으로. */
  pdTip?: string
}
export type FlowMonitorView = {
  asof: string | null
  unit: string
  days: number
  ratio: number
  ratioBasis: string
  /** 묶음 셋 — 국채선물(기본) · 국고 현물 · 크레딧. */
  groups: MonGroup[]
  headline: { buy: HeadPick | null; sell: HeadPick | null }
  sources: { label: string; table: string; from: string | null; to: string | null; days: number }[]
  absent: { what: string; why: string }[]
}

function detailOf(
  dates: readonly string[],
  flows: readonly (number | null | undefined)[],
): DetailSeries {
  const cum = rollingSum(flows, 60)
  const p20 = rollingSum(flows, 20)
  const w = p20.slice(Math.max(0, p20.length - MON_LOOKBACK))
  const strip =
    w.length < MON_LOOKBACK
      ? null
      : { lo: Math.min(...w), hi: Math.max(...w), now: w[w.length - 1] as number }
  return { dates: [...dates], flows: flows.map((v) => v ?? null), cum, strip }
}


/**
 * **국고 현물** 묶음 — `flow_daily.json.series`(250거래일 × 11분류, 억원).
 *
 * 선물과 **같은 점수 정의**다(창 합의 z · 250일 룩백). 창이 250 이라 1주·1개월·3개월이
 * 다 서고 포지션 자(60일 누적)도 선다.
 * ★★★ `증권사` 줄은 **안 세운다** [OWNER 2026-11-24]. 원천이 2006-12-15 뒤로 한 번도
 *   안 채웠다(실측 2026-11-23: 250일 중 값이 있는 날 **0일**) ⇒ 모든 칸이 `n/a` 인 줄이고,
 *   `n/a` 한 줄은 「아직 안 쟀다」로 읽혀 **없는 기대를 만든다**. 까닭은 `docs/GAPS.md`.
 *   ⚠ 분류를 **열로 줄여 적지 않는다** — 11분류라는 사실은 덤프의 `absent[]` 가 들고 있다.
 * ⚠ `3년 : 10년` 칸은 **현물에 없는 물음**이라 `n/a` 다 — 선물 두 다리의 구성비다.
 */
function cashGroup(
  cash: ReturnType<typeof readFlowCash>,
  pd: ReturnType<typeof readFlowPdSrc>,
): MonGroup | null {
  const se = cash?.series
  if (!se || !Array.isArray(se.rows) || se.rows.length === 0) return null
  //   값이 한 날도 없는 줄은 **안 세운다**(머리말 ★★★). `live` 는 덤프가 세어 준다.
  const live = se.rows.filter((r) => (r.live ?? 0) > 0)
  const unit = cash?.unit ?? '억원'
  /*  ★★★ **PD 인수 보정을 되살린다** [OWNER 2026-11-24 · 규칙은 2026-10-20].
      「금융투자가 60%면 남는 40%는 은행이 하는 거 알고있지?」 — **둘이 나눠 받는다는 것은
      제도(사실)**이고 **60 이라는 수가 가정**이다. 그 가름을 화면의 출처 줄이 글자로 싣는다.
      · 유통 자료(`ktb_investor`)는 주체 합이 0 인 **완결 회계**라 입찰로 «받은» 물량이
        없다 ⇒ PD 인 금융투자·은행만 수가 어긋난다. 보정 계열이 `flow_pd.json` 에 있다.
      · **은행 줄은 보정 계열로 갈아끼우고**(옛 판과 같다) **금융투자 줄을 새로 세운다** —
        현물 원천의 순매수 축에는 그 주체가 아예 없다(`증권사` 열은 2006 이후 빈칸).
      · 관측 **250일**로 다른 줄과 **같다** ⇒ 같은 `windowZ` 점수가 선다(실측 2026-11-24). */
  const pdAt = (k: 'bkAdj' | 'fiAdj'): (number | null)[] | null => {
    if (!pd) return null
    const m = new Map(pd.rows.map((r) => [r.date, r[k] ?? null]))
    return se.dates.map((d) => m.get(d) ?? null)
  }
  const bkAdj = pdAt('bkAdj')
  const fiAdj = pdAt('fiAdj')
  const inputs: MonitorInput[] = live.map((r) => ({
    id: `cash:${r.investor}`,
    label: r.investor,
    unit,
    //   은행은 **보정 계열**이다. 원천의 미보정 열은 그 자리에 안 선다(옛 판과 같다).
    flows: r.investor === '은행' && bkAdj ? bkAdj : r.values,
  }))
  for (const r of inputs) {
    if (r.id === 'cash:은행' && bkAdj) r.label = '은행 (PD 보정)'
  }
  if (fiAdj) {
    /*  ★ **은행 바로 뒤**에 넣는다 — 맨 뒤에 붙였더니 1920×911 에서 맞춤에 잘려
        「외 1」 뒤로 숨었다(실측 2026-11-24). PD 두 줄은 짝이라 떨어뜨리지 않는다. */
    const at = inputs.findIndex((r) => r.id === 'cash:은행')
    const row = { id: 'cash:금융투자', label: '금융투자 (PD 보정)', unit, flows: fiAdj }
    if (at >= 0) inputs.splice(at + 1, 0, row)
    else inputs.push(row)
  }
  const rows = monitorRows(inputs).map(rowView)
  const detail = Object.fromEntries(inputs.map((r) => [r.id, detailOf(se.dates, r.flows)]))
  return {
    id: 'cash',
    label: '국고 현물',
    unit: cash?.unit ?? '억원',
    modes: [],
    rows: { one: rows },
    detail: { one: detail },
    asof: se.to,
    days: se.days,
    blocked: null,
    /*  ⚠ 묶음 머리는 **한 줄**이어야 한다 — PD 가정 문장을 여기 붙였더니 1920 에서 두 줄로
        접혀 머리가 37 → 85 가 됐고 표가 판을 48px 넘겼다(실측 2026-11-24 · 자가 잡았다).
        가정과 사실을 가르는 글은 **ⓘ 뒤**가 제자리다(옛 판도 거기였다). */
    note: `${se.from} ~ ${se.to} · ${se.days}거래일 · 주체 ${rows.length}`,
    //   ★ **축이 둘**이다 — 아래 둘만 유통+입찰이고 위의 줄들은 현물 창구다.
    pdIds: bkAdj || fiAdj ? [...(bkAdj ? ['cash:은행'] : []), ...(fiAdj ? ['cash:금융투자'] : [])] : [],
    pdLabel: pd
      ? `PD 보정 — 유통 + 입찰 몫 ${Math.round(pd.basis.share.value * 100)}:${100 - Math.round(pd.basis.share.value * 100)}`
      : 'PD 보정',
    pdTip: pd
      ? `줄 = 유통 순매수(infomax_API.ktb_investor · 주체 합이 0 인 완결 회계) + ` +
        `그 날 입찰 공급 × 몫(금융투자 ${Math.round(pd.basis.share.value * 100)}% · ` +
        `은행 ${100 - Math.round(pd.basis.share.value * 100)}%, ` +
        `infomax_API.ktb_auction_result) — 위의 현물 줄들은 ` +
        `DB_FI(by ky).국고통안_주체별순매수 라 **다른 표**다. 나눠 받는다는 것은 ` +
        `${pd.basis.split.kind}이고 ${Math.round(pd.basis.share.value * 100)} 이라는 수가 ` +
        `${pd.basis.share.kind}다.`
      : undefined,
    pdNote: pd
      ? `PD 보정 — ${pd.basis.split.value}(${pd.basis.split.kind}) · ` +
        `금융투자 몫 ${Math.round(pd.basis.share.value * 100)}%(${pd.basis.share.kind}) · ` +
        `공급 = ${pd.basis.supplyDefn}`
      : 'PD 보정 없음(flow_pd.json 미수신)',
  }
}

/**
 * **크레딧 묶음은 안 만든다 — 자료가 찰 때까지** [OWNER 2026-11-24].
 *
 * `bis_otc_investor_daily` 가 2026-10-12 부터라 거래일이 **30**이다. 점수의 분모가
 * 1년 일별 표준편차이고 그걸 재려면 관측 `SIGMA_MIN_OBS`(125)가 필요하다 ⇒ 창 셋·
 * 포지션 자·강도가 **전부 `n/a`** 다.
 *
 * ★ 앞 판은 고르개에 칸을 두고 **까닭 한 줄**을 세웠는데, 그러면 아래 줄의 판 배치가
 *   그 자리에서만 달라졌다(사분면·단축 그림이 그릴 것이 없어 각각 410px 비었다).
 *   ⇒ **칸 자체를 뺀다.** 열리는 날과 까닭은 `docs/GAPS.md` 와 덤프의 `absent[]` 에.
 * ⚠ 되살릴 때 고칠 자리는 **이 함수 하나**다 — 관측이 125 를 넘으면 `cashGroup` 과
 *   같은 모양으로 지으면 된다(열도 점수 정의도 같다).
 */
export function creditBlockedReason(cre: ReturnType<typeof readFlowCredit>): string | null {
  if (!cre) return null
  const days = cre.dates.length
  if (days >= SIGMA_MIN_OBS) return null
  return `크레딧 — 관측 ${days}거래일(${cre.dates[0]} ~)이라 1년 표준편차를 못 잰다`
}

/**
 * 선물 모니터 — 보기 셋 × 주체 여섯.
 *
 * ⚠ 뒤 `MON_KEEP` 날만 넘긴다. 점수는 250일 창이고 포지션 자는 그 창 안의 60일 누적이라
 *   310 이면 **셈은 다 된다** — 그런데 [OWNER 2026-11-30] 「Long time series so a trend can
 *   be read」라 **그림이 더 길어야** 한다. 창고는 1,695일(2020-01-02~)을 들고 있고 기간
 *   램프의 끝은 `3Y`(750영업일)다 ⇒ **750 + 60 = 810**. 1,695 를 통째로 넘기지는 않는다.
 */
export function flowMonitorView(args?: {
  futures?: ReturnType<typeof readFlowFutures>
  cash?: ReturnType<typeof readFlowCash>
  credit?: ReturnType<typeof readFlowCredit>
  pd?: ReturnType<typeof readFlowPdSrc>
  risk?: RiskHedgeDump | null
}): FlowMonitorView {
  const fut = args?.futures === undefined ? readFlowFutures() : args.futures
  const cash = args?.cash === undefined ? readFlowCash() : args.cash
  const cre = args?.credit === undefined ? readFlowCredit() : args.credit
  const pdSrc = args?.pd === undefined ? readFlowPdSrc() : args.pd
  const risk = args?.risk === undefined ? readRiskHedge() : args.risk
  const { ratio, basis } = tenEqvRatio(risk)
  const empty: FlowMonitorView = {
    asof: null,
    unit: '계약',
    days: 0,
    ratio,
    ratioBasis: basis,
    groups: [],
    headline: { buy: null, sell: null },
    sources: [],
    absent: [],
  }
  if (!fut) return empty

  const keep = MON_KEEP
  const from = Math.max(0, fut.dates.length - keep)
  const dates = fut.dates.slice(from)
  const cut = (xs: (number | null)[] | undefined) => (xs ? xs.slice(from) : null)

  const series: Record<MonMode, Record<string, (number | null)[]>> = {
    sum: {},
    near: {},
    far: {},
  }
  const near20: Record<string, number> = {}
  const far20: Record<string, number> = {}
  const tail20 = (xs: (number | null)[]) =>
    xs.slice(-20).reduce<number>((s, v) => s + (v ?? 0), 0)
  for (const g of fut.groups) {
    const a = cut(fut.series['3선']?.[g])
    const b = cut(fut.series['10선']?.[g])
    if (!a || !b) continue
    series.near[g] = a
    series.far[g] = b
    series.sum[g] = tenEqvSeries(a, b, ratio)
    near20[g] = tail20(a)
    far20[g] = tail20(b) * ratio
  }

  /*  ★★★ **격차 줄을 되살린다** [OWNER 2026-11-24]. 옛 Panel A 의 `외국인 10선−3선 격차`
      이고 재건 첫 판에서 조용히 빠져 있었다(대체물 없이).
      · 흐름 = **그날의 두 다리 차**(`f10 − f3`, 계약) — 옆 줄들이 「그날 순매수」인 것과
        같은 갈래라 같은 열이 그대로 뜻을 가진다. 포지션 자는 그 차의 60일 누적이고,
        그것이 옛 판의 「포지션의 차」와 **같은 수**다(누적은 선형이라 차의 누적 = 누적의 차).
      · 보기(합산·3년·10년)와 **무관하게 계약**이다 — 두 다리의 «차»는 10년등가로 환산할
        대상이 아니다(환산하면 더는 격차가 아니다). 단위는 말풍선이 적는다.
      · `3년 : 10년` 구성비는 이 줄에 **없는 물음**이라 `n/a` 다. */
  const GAP_ID = 'fut:gap:외국인'
  const gapNear = series.near['외국인']
  const gapFar = series.far['외국인']
  const gapFlows =
    gapNear && gapFar
      ? gapNear.map((a, i) => {
          const b = gapFar[i]
          return a == null || b == null ? null : b - a
        })
      : null

  const modes = {} as Record<MonMode, MonRowView[]>
  const detail = {} as Record<MonMode, Record<string, DetailSeries>>
  for (const m of MON_MODES) {
    const per = series[m.id]
    const rows: MonitorInput[] = Object.entries(per).map(([g, flows]) => ({
      id: g,
      label: g,
      unit: fut.unit,
      flows,
        //   구성비는 **보기와 무관하게** 20일 10년등가 두 다리다 — 「3년 보기」에서
        //   구성비가 100:0 이 되면 그 칸이 보기에 끌려다니는 것이고 뜻을 잃는다.
      near20: near20[g] ?? null,
      far20: far20[g] ?? null,
    }))
    if (gapFlows) {
      //   ★ 차는 **환산 밖**이다 — 10년등가로 바꾸면 더는 격차가 아니다(머리말).
      //     `rawUnit` 이 없던 동안 말풍선이 `오늘 -3,189 **10년등가** 계약` 으로 적혔다.
      rows.push({
        id: GAP_ID,
        label: '외국인 10선−3선',
        unit: fut.unit,
        flows: gapFlows,
        rawUnit: true,
      })
    }
    modes[m.id] = monitorRows(rows).map(rowView)
    detail[m.id] = Object.fromEntries([
      ...Object.entries(per).map(([g, flows]) => [g, detailOf(dates, flows)]),
      ...(gapFlows ? [[GAP_ID, detailOf(dates, gapFlows)] as const] : []),
    ])
  }

  //   머리 한 줄 — 합산 1주 점수가 가장 센 매수·매도. 타일을 안 세운다(명세).
  const z1 = (r: MonRowView) => r.wins[0]?.z ?? null
  const sum = modes.sum.filter((r) => r.id !== GAP_ID && z1(r) != null)
  sum.sort((a, b) => (z1(b) as number) - (z1(a) as number))
  const pick = (r: MonRowView | undefined): HeadPick | null =>
    r == null
      ? null
      : {
          label: r.label,
          z: z1(r),
          pos: r.pos.now,
          zText: r.wins[0]?.text ?? NA_TEXT,
          posText: r.pos.text,
        }


  const futGroup: MonGroup = {
    id: 'fut',
    label: '국채선물',
    unit: fut.unit,
    modes: MON_MODES.map((m) => ({ id: m.id, label: m.label })),
    rows: modes,
    detail,
    asof: dates[dates.length - 1] ?? null,
    days: dates.length,
    blocked: null,
    note: `${fut.source.table} · ${dates.length}거래일`,
  }
  const groups: MonGroup[] = [futGroup]
  const cg = cashGroup(cash, pdSrc)
  if (cg) groups.push(cg)
  //   크레딧은 **칸을 안 만든다**(위 `creditBlockedReason` 의 까닭). `cre` 는 순위 판이 쓴다.
  void cre

  return {    asof: dates[dates.length - 1] ?? null,
    unit: fut.unit,
    days: dates.length,
    ratio,
    ratioBasis: basis,
    groups,
    headline: {
      buy: pick(sum[0]),
      sell: pick(sum[sum.length - 1]),
    },
    sources: [
      {
        label: '선물 일별 투자자별',
        table: fut.source.table,
        from: fut.source.min,
        to: fut.source.max,
        days: fut.source.dates,
      },
    ],
    absent: fut.absent,
  }
}

/* ── 수급 — 현물 상위·하위 5 ──────────────────────────────────────────────── */

/** `flow_monitor.json` 중 이 층이 읽는 모양. */
export type FlowMonitorDump = {
  asof: string
  level: string
  lending?: {
    unit: string
    days: number
    dates: string[]
    byType: Record<string, string[]>
    issues: {
      code: string
      name: string
      sub: string
      type: string
      ratios: (number | null)[]
      balance: number | null
      issue: number | null
    }[]
    pctMax: number | null
  }
  maturity?: {
    unit: string
    asof: string
    from: string
    buckets: string[]
    investors: string[]
    wins: number[]
    sums: Record<string, Record<string, Record<string, number>>>
  }
  frgn?: {
    unit: string
    dates: string[]
    rows: Record<
      string,
      { share: (number | null)[]; codes: number | null; listedEok: number | null; frgnEok: number | null }
    >
    stripNote?: string
  }
  /** A.5 — 외국인 **만기 구성**(`dump_flow_monitor.py::frgn_mix_block`). */
  frgnMix?: {
    unit: string
    asof: string
    codes: number
    total: number | null
    /** 구간의 **정의** — 말풍선이 이 글자를 그대로 쓴다(두 자리에 안 적는다). */
    bucketDef: string
    source: string
    rows: { id: string; label: string; qty: number | null; pct: number | null; codes: number }[]
  }
  absent?: { id: string; label: string; reason: string }[]
}

export const readFlowMonitorDump = () => read<FlowMonitorDump>(FLOW_MONITOR_FILE)

/**
 * 순위에 넘기는 **짝 수** — 화면이 들어가는 만큼만 그린다(`flow/_fit`).
 *
 * ★ 1440 에서는 다섯 남짓이 서고 1920 에서는 열 남짓이 선다. 열둘을 넘기는 것은
 *   **순위를 새로 짓는 것이 아니다** — 같은 정렬의 꼬리를 더 보여 주는 것이고,
 *   1920 에서 판이 비는 것(빈 흰 자리)을 막는 유일한 재료다([OWNER 2026-11-23]).
 */
export const RANK_N = 12

export const KTB_SOURCE = '국고·통안 (국고통안_주체별순매수)'
export const CREDIT_SOURCE = '크레딧 (bis_otc_investor_daily)'

export type FlowRanksView = {
  wins: { id: string; label: string }[]
  /** 창 자 → 순위. 원천마다 **따로**다(결정 ③ — 한 목록에 안 섞는다). */
  ktb: Record<string, RankLists>
  credit: Record<string, RankLists>
  ktbDays: number
  creditDays: number
  ktbFrom: string | null
  note: string
}

/**
 * 상위·하위 5 — **두 원천을 따로** 낸다.
 *
 * ★★★ 섞으면 안 되는 까닭이 실측에 있다(2026-11-20 20일 합): 크레딧 1위
 *   `운용(공모)/은행채 +176,782억` 이 국고통 1위 `보험+기금/국고 10Y 초과 +44,161억` 의
 *   네 배다. 유니버스도 주체 어휘도 달라 **비교 가능한 양이 아니다.**
 *   `topBottom()` 이 원천 둘을 받으면 터지므로 여기서 갈라 넣는다.
 */
export function flowRanksView(args?: {
  monitor?: FlowMonitorDump | null
  credit?: ReturnType<typeof readFlowCredit>
}): FlowRanksView {
  const mon = args?.monitor === undefined ? readFlowMonitorDump() : args.monitor
  const cre = args?.credit === undefined ? readFlowCredit() : args.credit

  const wins = (mon?.maturity?.wins ?? [5, 20]).map((n) => ({ id: `d${n}`, label: `${n}일` }))
  const ktb: Record<string, RankLists> = {}
  for (const w of wins) {
    const cell = mon?.maturity?.sums?.[w.id] ?? {}
    const pairs: RankPair[] = []
    for (const [bucket, per] of Object.entries(cell)) {
      for (const [investor, v] of Object.entries(per)) {
        if (v == null || !Number.isFinite(v)) continue
        pairs.push({ source: KTB_SOURCE, investor, bucket, value: v })
      }
    }
    ktb[w.id] = topBottom(pairs, RANK_N)
  }

  const credit: Record<string, RankLists> = {}
  const cdays = cre?.dates.length ?? 0
  for (const w of wins) {
    const n = Number(w.id.slice(1))
    const pairs: RankPair[] = []
    for (const sector of cre?.sectors ?? []) {
      if (sector === cre?.sectorTotal) continue
      for (const investor of cre?.groups ?? []) {
        if (investor === cre?.investorTotal) continue
        const xs = cre?.series[sector]?.[investor]
        if (!xs) continue
        const v = xs.slice(-n).reduce<number>((s, x) => s + (x ?? 0), 0)
        pairs.push({ source: CREDIT_SOURCE, investor, bucket: sector, value: v })
      }
    }
    credit[w.id] = topBottom(pairs, RANK_N)
  }

  return {
    wins,
    ktb,
    credit,
    ktbDays: mon?.maturity ? Number(wins[wins.length - 1]?.id.slice(1) ?? 20) : 0,
    creditDays: cdays,
    ktbFrom: mon?.maturity?.from ?? null,
    note: '두 원천은 유니버스도 주체 어휘도 달라 한 순위에 안 섞는다',
  }
}

/* ── 보유 · 대차 ──────────────────────────────────────────────────────────── */

export type FlowLendView = {
  asof: string | null
  days: number
  pctMax: number | null
  types: { id: string; label: string }[]
  byType: Record<string, LendRowView[]>
  absent: { id: string; label: string; reason: string }[]
}

/** 종목별 대차 모니터 — 묶음 셋(국고 · 통안 · 전체). 줄은 **비율 순**이다. */
export function flowLendView(args?: { monitor?: FlowMonitorDump | null }): FlowLendView {
  const mon = args?.monitor === undefined ? readFlowMonitorDump() : args.monitor
  const lg = mon?.lending
  const empty: FlowLendView = {
    asof: mon?.asof ?? null,
    days: 0,
    pctMax: null,
    types: [],
    byType: {},
    absent: mon?.absent ?? [],
  }
  if (!lg) return empty

  const by = new Map(lg.issues.map((i) => [i.code, i]))
  //   자의 오른쪽 끝 — 오늘 최대가 자를 넘으면 그만큼 늘린다(잘라 그리지 않는다).
  const max = Math.max(LEND_RULER_MAX, Math.ceil((lg.pctMax ?? 0) / 10) * 10)
  const byType: Record<string, LendRowView[]> = {}
  for (const [type, codes] of Object.entries(lg.byType)) {
    const got = codes.flatMap((c) => {
      const i = by.get(c)
      return i ? [{ code: i.code, name: i.name, sub: i.sub, ratios: i.ratios }] : []
    })
    byType[type] = lendMonitorRows(got).map((r) => {
      const src = by.get(r.code)
      return { ...lendRowView(r, max), balance: src?.balance ?? null, issue: src?.issue ?? null }
    })
  }
  return {
    asof: mon?.asof ?? null,
    days: lg.days,
    pctMax: lg.pctMax,
    //   「전체」를 **맨 앞**에 둔다 — 기본 보기다.
    types: ['전체', '국고', '통안']
      .filter((t) => (byType[t]?.length ?? 0) > 0)
      .map((t) => ({ id: t, label: t })),
    byType,
    absent: mon?.absent ?? [],
  }
}

export type FlowFrgnView = {
  rows: ShareRowView[]
  dates: string[]
  obs: number
  from: string | null
  /** 패널 꼬리표 — [OWNER 2026-11-23] 「자료 2026-01 이후」. */
  tag: string
  note: string
  absent: { id: string; label: string; reason: string }[]
}

/** 외국인 보유 모니터 — 합계 / 국고 / 통안. 분자는 **진짜 보유**다(잔고수량이 아니다). */
export function flowFrgnView(args?: { monitor?: FlowMonitorDump | null }): FlowFrgnView {
  const mon = args?.monitor === undefined ? readFlowMonitorDump() : args.monitor
  const fg = mon?.frgn
  const dates = fg?.dates ?? []
  const from = dates[0] ?? null
  return {
    rows: shareRows(
      ['합계', '국고', '통안'].flatMap((k) => {
        const r = fg?.rows?.[k]
        return r ? [{ id: k, label: k, shares: r.share, codes: r.codes }] : []
      }),
    ).map((r: ShareRow): ShareRowView => ({
      id: r.id,
      label: r.label,
      share: r.share,
      shareText: r.share == null ? NA_TEXT : `${r.share.toFixed(2)}%`,
      wins: MON_WINDOWS.map((w) => ({
        id: w.id,
        label: w.label,
        z: r.scores.z[w.id],
        fill: barFill(r.scores.z[w.id]),
        text: scoreText(r.scores.z[w.id]),
      })),
      pctText: pctText(r.band?.pct),
      band5: bandView(r.band, (v) => `${v.toFixed(2)}%`),
      codes: r.codes,
      listedEok: fg?.rows?.[r.id]?.listedEok ?? null,
      frgnEok: fg?.rows?.[r.id]?.frgnEok ?? null,
    })),
    dates,
    obs: dates.length,
    from,
    tag: from ? `자료 ${from.slice(0, 7)} 이후` : '자료 없음',
    note:
      fg?.stripNote ??
      '분모는 상장잔액이고 원금이자분리채권은 뺀다 — 원채권에서 쪼갠 것이라 이중계상이다',
    absent: mon?.absent ?? [],
  }
}

/**
 * 외국인 **만기 구성** 한 줄 — [OWNER 2026-12-02 A.5].
 *
 * ★ 수와 **글자를 같이** 들고 나간다(이 파일 머리말의 그 까닭 — 조각이 다시 서식을
 *   지으면 같은 수가 두 꼴로 선다).
 * ⚠ 「못 이음」 줄은 **버리지 않는다** — 버리면 구성비의 분모가 조용히 줄어
 *   「100% 가 아닌 100%」가 된다. 덤프가 그 줄을 세우면 화면도 세운다.
 */
export type FrgnMixRow = {
  id: string
  label: string
  pct: number | null
  pctText: string
  qtyText: string
  codes: number
}

export type FrgnMixView = {
  rows: FrgnMixRow[]
  asof: string
  codes: number
  /** 구간 정의 — **덤프가 지은 글자** 그대로. */
  bucketDef: string
  source: string
} | null

/** 외국인 만기 구성. 덤프에 그 블록이 없으면 `null` — 화면이 「데이터 없음」을 세운다. */
export function flowFrgnMixView(args?: { monitor?: FlowMonitorDump | null }): FrgnMixView {
  const mon = args?.monitor === undefined ? readFlowMonitorDump() : args.monitor
  const mx = mon?.frgnMix
  if (mx == null || !mx.rows || mx.rows.length === 0) return null
  return {
    rows: mx.rows.map((r) => ({
      id: r.id,
      label: r.label,
      pct: r.pct,
      pctText: r.pct == null ? NA_TEXT : `${r.pct.toFixed(1)}%`,
      //   수량은 **조 단위**로 적는다 — 원 단위 열한 자리는 칸에 안 들어가고 읽히지도 않는다.
      qtyText: r.qty == null ? NA_TEXT : `${(r.qty / 1e12).toFixed(1)}조`,
      codes: r.codes,
    })),
    asof: mx.asof,
    codes: mx.codes,
    bucketDef: mx.bucketDef,
    source: mx.source,
  }
}

/** 보유 모니터가 그릴 흐름 — 비중 한 줄의 하루 변화 강도(`shareRows` 가 안 세는 칸). */
export function shareIntensity(shares: readonly (number | null)[]): number | null {
  const d = shares.map((x, i) => {
    const p = i > 0 ? shares[i - 1] : null
    return x == null || p == null ? null : x - p
  })
  return intensity(d)
}

/* ── 종목 축 — `flow_src.json` (TAB_WIRING FLOW ⬜1·⬜3·⬜4) ─────────────────── */

export const FLOW_SRC_FILE = 'public/data/flow_src.json'

export type FlowSrcDump = {
  asof?: { hold?: string; net?: string }
  subjects?: { hold?: string[]; net?: string[]; netTotal?: string; paired?: string[] }
  codes?: number
  rows?: {
    code: string
    name: string | null
    sub: string | null
    issued: number | null
    hold: (number | null)[]
    net: (number | null)[]
    netTotal: number | null
    netOther: number | null
  }[]
  recon?: { n: number; zero: number; maxAbs: number | null; what: string }
  absent?: { id: string; label: string; reason: string }[]
}

export const readFlowSrc = () => read<FlowSrcDump>(FLOW_SRC_FILE)

/* ★★★ **단위를 재서 고쳤다 — 덤프의 글자가 두 쪽 중 한 쪽에서 틀렸다** (실측 2026-11-30).
 *
 * `dump_flow_src.py` 머리말은 「잔고·순매수 **다** 만원」이라 적는다. 두 쪽을 믿을 수 있는
 * 덤프와 **같은 날로** 맞대 봤다:
 *   · 잔고 ÷ 10,000 → `flow_holdings.rows` 와 **아홉 주체 전부 소수 첫째 자리까지 같다**
 *     (정부 393,659.6 · 외국인 3,321,544.7 · 보험기금 5,299,655.1 …) ⇒ **만원이 맞다.**
 *   · 순매수 ÷ 10,000 → 정부 **−3,440,000** 인데 `flow_daily` 의 그날 정부는 **−344.0 억원**
 *     이다. 1만 배 어긋난다. ÷ 100,000,000 으로 재면 정부 **−344.0**(정확히 같다) ·
 *     외국인 **−703.7**(저쪽 −701.0) ⇒ **순매수 표는 «원»이다.**
 * ⇒ 두 쪽을 **억원 하나로** 세운다(÷1e4 · ÷1e8). 환산을 지어낸 것이 아니라 **두 원천에
 *   맞대어 잰 것**이고, 안 고치면 한 열이 1만 배 틀린 채 선다(TAB_WIRING 의 그 함정).
 * ⚠ 나머지 주체(은행·보험기금·운용사)는 `flow_daily` 와 **수가 다르다** — 표가 다르다
 *   (`infomax.국고통_*_순매수거래량` ↔ `DB_FI.국고통안_주체별순매수`). 맞춘 것은 **자**이지
 *   두 표가 같다는 주장이 아니다. */
const HOLD_TO_EOK = 1e4
const NET_TO_EOK = 1e8

export type SrcIssueRow = {
  code: string
  /** 온전한 채권명 — 없으면 코드다(지어내지 않는다). 말풍선이 이것을 든다. */
  label: string
  /** 표에 서는 **짧은 꼴**(`30Y 21-2`) — 대차 표와 같은 어법.
   *  ★ **서버가 짓는다.** 조각이 `shortIssue` 를 부르려면 셈 모듈을 들여야 하는데
   *    그 입구(`_data.ts`)가 `node:fs` 를 끌고 와 **빌드가 터진다**(실측 2026-11-30:
   *    `Failed to write app endpoint /(shell)/flow/holdings/page`).
   *  ⚠ 긴 이름을 그대로 쓰면 136px 칸에서 접혀 줄 키가 커지고 표가 상자를 **114px**
   *    넘긴다(실측 @1440). */
  short: string
  sub: string | null
  /** 발행액(억원). `issued` 는 이미 억원이다(실측: 30Y 20.3조 = 202,780). */
  issued: number | null
  /** 고른 주체의 값(억원). */
  value: number | null
  /** 발행액 대비 비중(%) — 잔고 보기에만 있다. */
  share: number | null
  /** 순매수 보기의 `전체`(억원). */
  total: number | null
  /** 순매수 보기의 「표 없는 묶음」(억원) — 누구인지 **모른다**. */
  other: number | null
}

export type FlowSrcView = {
  asofHold: string | null
  asofNet: string | null
  codes: number
  /** 두 축의 주체 — **나란히 세우지 않는다**(짝은 `paired` 여섯뿐). */
  hold: string[]
  net: string[]
  paired: string[]
  /** 어느 축에만 있는 주체 — 화면이 토글을 끌 때 쓴다. */
  holdOnly: string[]
  netOnly: string[]
  reconNote: string | null
  absent: { id: string; label: string; reason: string }[]
}

export function flowSrcView(args?: { src?: FlowSrcDump | null }): FlowSrcView {
  const d = args?.src === undefined ? readFlowSrc() : args.src
  const hold = d?.subjects?.hold ?? []
  const net = d?.subjects?.net ?? []
  const paired = d?.subjects?.paired ?? []
  const r = d?.recon
  return {
    asofHold: d?.asof?.hold ?? null,
    asofNet: d?.asof?.net ?? null,
    codes: d?.codes ?? 0,
    hold,
    net,
    paired,
    holdOnly: hold.filter((s) => !net.includes(s)),
    netOnly: net.filter((s) => !hold.includes(s)),
    reconNote:
      r == null
        ? null
        : `\`전체\` 가 있는 ${r.n}줄 중 여덟의 합과 같은 줄 ${r.zero} — 나머지는 «표 없는 묶음»이 움직인 종목이다`,
    absent: d?.absent ?? [],
  }
}

/** 한 주체의 종목 줄 — **비중 순**(잔고) · **|값| 순**(순매수). `null` 은 버린다(0 이 아니다). */
export function srcIssueRows(
  view: FlowSrcView,
  subject: string,
  mode: 'hold' | 'net',
  src?: FlowSrcDump | null,
): SrcIssueRow[] {
  const d = src === undefined ? readFlowSrc() : src
  const axis = mode === 'hold' ? view.hold : view.net
  const at = axis.indexOf(subject)
  if (at < 0) return []
  const scale = mode === 'hold' ? HOLD_TO_EOK : NET_TO_EOK
  const out: SrcIssueRow[] = []
  for (const row of d?.rows ?? []) {
    const raw = (mode === 'hold' ? row.hold : row.net)[at]
    if (raw == null || !Number.isFinite(raw)) continue
    const value = raw / scale
    out.push({
      code: row.code,
      label: row.name ?? row.code,
      short: shortIssue(row.name ?? '', row.sub ?? '', row.code),
      sub: row.sub,
      issued: row.issued,
      value,
      share: mode === 'hold' && row.issued ? (value / row.issued) * 100 : null,
      total: mode === 'net' && row.netTotal != null ? row.netTotal / scale : null,
      other: mode === 'net' && row.netOther != null ? row.netOther / scale : null,
    })
  }
  out.sort((a, b) =>
    mode === 'hold'
      ? (b.share ?? Number.NEGATIVE_INFINITY) - (a.share ?? Number.NEGATIVE_INFINITY)
      : Math.abs(b.value ?? 0) - Math.abs(a.value ?? 0),
  )
  return out
}
