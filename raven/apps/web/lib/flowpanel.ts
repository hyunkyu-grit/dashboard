import fs from 'node:fs'
import path from 'node:path'

import { type Side, sideOf } from '@/lib/signal'
import {
  POSITION_ANCHOR,
  WIN_1Y,
  WIN_3Y,
  absScale,
  changeOver,
  gap,
  positionFrom,
  rank1d,
  rollFlags,
  rollingBand,
  streak,
  tintStep,
  windowPercentile,
} from '@/lib/stats'
import { BASE_CODE, SECTOR_CODES, sectorLabel } from '@/lib/sectors'

/* Flow 명세의 **Panel A 자료 층** — `lib/flow.ts` 옆에 둔다.
 *
 * 왜 따로인가: `lib/flow.ts` 머리말이 **「여기서 셈하지 않는다」**다(덤프가 집계한 것을
 * 읽어 넘기는 자리). Panel A 는 그 반대 — 1Y·3Y 창을 날마다 다시 세므로 덤프에 못 굽는다.
 * 섞으면 다음 사람이 그 머리말을 믿고 여기 셈을 지운다.
 *
 * ★★★ **셈은 전부 `lib/stats.ts` 를 부른다**(명세: 「implement once in a shared module,
 *   unit-tested」). 백분위·연속·순위·포지션·격차·롤을 여기서 다시 짓지 마라.
 *
 * ★★★ **1Y·3Y 는 «포지션» 백분위다**(명세: 「percentile of P(today) within the trailing
 *   250 and 750 days」). 흐름 f 의 백분위가 **아니다** — 2026-11-12 에 한 번 흐름으로
 *   세어 놓고 명세를 다시 읽고 고쳤다. 흐름은 「오늘 얼마 샀나」이고 포지션은 **「얼마나
 *   쌓였나」**다. 섞으면 「하루 크게 산 날」이 「많이 쌓인 줄」로 읽힌다.
 *
 * ★ `null` 은 0 이 아니다. 창이 안 차면 `windowPercentile` 이 `null` 을 주고 화면이 `-` 다.
 */

/* ── 덤프 모양 ────────────────────────────────────────────────────────────── */

export type FlowPanelSource = {
  table: string
  rows: number
  dates: number
  min: string | null
  max: string | null
}

export type FlowAbsentNote = { what: string; why: string }

/** `flow_futures.json` — 선물 일별 투자자별(계약) + 롤 만기. */
export type FlowFuturesDump = {
  generated: string
  unit: string
  source: FlowPanelSource & { rollTable: string }
  dates: string[]
  groups: string[]
  series: Record<string, Record<string, (number | null)[]>>
  expiries: { month: string; last: string }[]
  absent: FlowAbsentNote[]
}

/** `flow_credit.json` — 크레딧 섹터별 투자자 순매수(억원). */
export type FlowCreditDump = {
  generated: string
  unit: string
  source: FlowPanelSource & { side: string }
  dates: string[]
  sectors: string[]
  sectorTotal: string
  groups: string[]
  investorTotal: string
  nameMap: { spec: string; source: string; note: string }[]
  series: Record<string, Record<string, (number | null)[]>>
  caveats: string[]
  absent: FlowAbsentNote[]
}

/** `flow_daily.json` 중 이 층이 쓰는 블록만. 나머지는 `lib/flow.ts` 가 읽는다. */
export type FlowCashDump = {
  unit: string
  asof: string
  source: { table: string; dates: number; min: string; max: string }
  series: {
    from: string
    to: string
    days: number
    dates: string[]
    /** `live` = 값이 실린 날 수. **0 이면 그 주체는 계열이 없다**(못 잼이지 0 이 아니다) —
     *  덤프가 세어 준다(`dump_flow_daily.py`). 화면은 그 줄을 안 세운다. */
    rows: { investor: string; values: (number | null)[]; live?: number }[]
  }
  /** 테너(칩)별 주체별 일별 순매수 — [OWNER 2026-11-12 추가]. 덤프가 없으면 테너 줄이 안 선다. */
  byTenor?: { dates: string[]; tenors: string[]; rows: Record<string, Record<string, (number | null)[]>> }
}

/** `flow_pd.json` — 금융투자·은행의 유통 ↔ PD 보정. */
export type FlowPdBasis = {
  split: { value: string; kind: string }
  share: { value: number; kind: string }
  supplyDefn: string
}

export type FlowPdDump = {
  unit: string
  source: { table: string }
  /** 가정과 사실을 **갈라** 적은 것 — 화면이 글자로 싣는다(`guards/flow-pd`). */
  basis: FlowPdBasis
  rows: {
    date: string
    fiFlow: number | null
    bkFlow: number | null
    fiAdj: number | null
    bkAdj: number | null
  }[]
}

export const FLOW_FUTURES_FILE = 'public/data/flow_futures.json'
/** 크레딧 3Y 스프레드의 **일별 이력**이 사는 자리 — `credit_curve.json` 은 단면뿐이다(`FlowCreditPanel` 머리말). */
export const CURVE_HIST_FILE = 'public/data/curve_hist.json'
export const FLOW_CREDIT_FILE = 'public/data/flow_credit.json'
export const FLOW_CASH_FILE = 'public/data/flow_daily.json'
export const FLOW_PD_SRC_FILE = 'public/data/flow_pd.json'

function read<T>(file: string): T | null {
  try {
    const p = path.join(process.cwd(), file)
    if (!fs.existsSync(p)) return null
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T
  } catch {
    return null
  }
}

export const readFlowFutures = () => read<FlowFuturesDump>(FLOW_FUTURES_FILE)

/** `curve_hist.json` 중 Panel C 가 읽는 블록 — 쌍 행렬의 `bsw-3Y-<코드>`(IRS 3Y − 현물 3Y, bp) 750일. */
export type CurveHistMatrixDump = {
  matrix?: { dates: string[]; cells: { id: string; values?: (number | null)[] }[] }
}
export const readCurveHistMatrix = () => read<CurveHistMatrixDump>(CURVE_HIST_FILE)
export const readFlowCredit = () => read<FlowCreditDump>(FLOW_CREDIT_FILE)
export const readFlowCash = () => read<FlowCashDump>(FLOW_CASH_FILE)
export const readFlowPdSrc = () => read<FlowPdDump>(FLOW_PD_SRC_FILE)

/* ── 상수 ─────────────────────────────────────────────────────────────────── */

/** 명세의 「5D Chg」. */
export const CHG_DAYS = 5
/** 명세의 「60-day fingerprint」. 좁으면 화면이 5의 배수로 줄이고 그 수를 머리에 적는다. */
export const FINGERPRINT_DAYS = 60
/** 지문 칠 단계 — 명세 「4 tint steps by |f| quartile」. */
export const TINT_STEPS = 4
/**
 * 5D % 의 가드 — 명세: 「show "-" when |previous position| is below **5% of that row's
 * 1Y max |position|**」. 분모가 0 에 가까우면 % 가 폭발해 **그럴듯하게 틀린 수**가 된다.
 */
export const PCT_FLOOR_SHARE = 0.05

/* ── 줄 하나 ──────────────────────────────────────────────────────────────── */

/**
 * 지문 한 칸 — 그날의 흐름과 **칠 단계**.
 *
 * `step` 은 0‥3(`TINT_STEPS` − 1)이고 **`null` 은 중립**이다 — 흐름이 0 이거나 못 잰 날,
 * 또는 그 줄의 1년 |f| 가 전부 0 인 경우. 명세의 「Zero = neutral surface」가 그 자리다.
 * ⚠ `null` 을 0 으로 접지 마라 — 0 은 **가장 옅은 칠**이고 중립은 **안 칠함**이다.
 */
export type FlowCell = { date: string; flow: number | null; step: number | null }

/**
 * Panel A 의 **줄 하나**. 수만 담는다 — 색·서식·판정은 표현층이다.
 *
 * ⚠ `p1y`·`p3y`·`rank`·`pct5` 는 창이 안 차거나 가드에 걸리면 `null` 이다. 화면은 **`-`**
 *   로 그려야 하고 **0 으로 그리면 거짓말**이다.
 * ⚠ **표는 신호를 하나도 안 적는다**(명세). `side`·`sides` 는 **그림 음영**이 쓰는 칸이고
 *   표 부품이 읽으면 명세를 깬 것이다.
 */
export type FlowPanelRow = {
  /** 테너 칩으로 켜는 줄이면 그 테너(`2Y`·`통안`…). 없으면 늘 서는 줄. */
  tenor?: string
  id: string
  group: string
  label: string
  unit: string
  /** 마지막으로 값이 있는 날. 계열마다 다를 수 있다. */
  asof: string | null
  /** 명세의 「60-day fingerprint」 — 오래된 것이 왼쪽. */
  fingerprint: FlowCell[]
  /** 명세의 「누적」 = 기준점부터의 포지션 P(today). */
  position: number | null
  /** 명세의 「5D Chg」 = P(t) − P(t−5). */
  chg5: number | null
  /** 명세의 「5D %」. 가드에 걸리면 `null`. */
  pct5: number | null
  streak: number
  /** 포지션의 1년·3년 백분위 — **흐름이 아니다**(머리말 ★★★). */
  p1y: number | null
  p3y: number | null
  /** 하루 순위 — |f| 의 250일 백분위. 표엔 안 세우고 신호가 쓴다. */
  rank: number | null
  /** 지문 창에 **롤 구간이 겹치나**. 겹치면 이름 뒤에 「롤」 꼬리표(명세). */
  roll: boolean
  /** 그림이 그릴 날짜축과 선. 표는 안 읽는다. */
  dates: string[]
  flows: (number | null)[]
  positions: (number | null)[]
  /** 날마다의 우위 — **그림 음영 전용**(명세). */
  sides: Side[]
  side: Side
  /** 포지션의 **60일 롤링 ±1σ**(FIX_SPEC §3.2 Panel B 띠). 창이 안 차면 `null`. */
  band: ({ lo: number; hi: number } | null)[]
}

function lastObserved(
  dates: readonly string[],
  xs: readonly (number | null)[],
): { asof: string | null; value: number | null } {
  for (let i = xs.length - 1; i >= 0; i--) {
    const v = xs[i]
    if (v != null && Number.isFinite(v)) return { asof: dates[i] ?? null, value: v }
  }
  return { asof: null, value: null }
}

/** 창 안 최대 |P| — 5D % 가드의 기준(명세). */
function maxAbs(xs: readonly (number | null)[], win: number): number {
  let m = 0
  for (const v of xs.slice(Math.max(0, xs.length - win))) {
    if (v != null && Number.isFinite(v)) m = Math.max(m, Math.abs(v))
  }
  return m
}

/**
 * 계열 하나 → 줄 하나. **이 함수가 Panel A 의 유일한 셈 자리다.**
 *
 * ★ 줄마다 다시 쓰지 마라 — 선물·현물·크레딧이 **같은 정의**를 받아야 한다는 것이 명세가
 *   공유 모듈을 요구한 까닭이다. 자리가 셋이면 한 자리는 반드시 갈린다.
 */
export function flowRow(args: {
  id: string
  group: string
  label: string
  unit: string
  dates: readonly string[]
  values: readonly (number | null)[]
  /** 미리 셈한 포지션(격차 줄처럼 흐름에서 못 만드는 경우). 없으면 기준점부터 누적한다. */
  positions?: readonly (number | null)[]
  /** 롤 깃발 — 선물 줄만. 지문 창에 겹치는지 본다. */
  rolls?: readonly boolean[]
  tenor?: string
}): FlowPanelRow {
  const { id, group, label, unit, dates, values, rolls, tenor } = args
  const pos = args.positions ? [...args.positions] : positionFrom(dates, values)
  const last = lastObserved(dates, pos)

  //   5D 변화는 **포지션의 차**다(흐름의 합이 아니다 — 못 잰 날이 섞이면 둘이 갈린다).
  const i = pos.length - 1
  const j = i - CHG_DAYS
  const now = i >= 0 ? (pos[i] ?? null) : null
  const prev = j >= 0 ? (pos[j] ?? null) : null
  const chg5 = now != null && prev != null ? now - prev : null
  //   명세의 가드: 분모가 **1년 최대 |P| 의 5% 미만**이면 % 를 안 적는다.
  const floor = maxAbs(pos, WIN_1Y) * PCT_FLOOR_SHARE
  const pct5 =
    chg5 != null && prev != null && Math.abs(prev) >= floor && Math.abs(prev) > 0
      ? (chg5 / Math.abs(prev)) * 100
      : null

  //   지문 — 뒤에서 60날. 칠 단계는 **그 줄의 1년 |f|** 안에서 정한다(명세).
  const scale = absScale(values.slice(Math.max(0, values.length - WIN_1Y)))
  const from = Math.max(0, values.length - FINGERPRINT_DAYS)
  const fingerprint: FlowCell[] = []
  for (let k = from; k < values.length; k++) {
    const f = values[k] ?? null
    fingerprint.push({
      date: dates[k] ?? '',
      flow: f,
      step: tintStep(f, scale, TINT_STEPS),
    })
  }

  //   날마다 **그날까지의 자료만** 보고 정한다 — 뒤를 보면 그림이 미래를 아는 것이 된다.
  const sides = dates.map((_, k) =>
    sideOf({ flows: values.slice(0, k + 1), positions: pos.slice(0, k + 1) }),
  )

  return {
    id,
    group,
    label,
    unit,
    asof: last.asof,
    fingerprint,
    position: last.value,
    chg5,
    pct5,
    streak: streak(values),
    p1y: windowPercentile(pos, WIN_1Y),
    p3y: windowPercentile(pos, WIN_3Y),
    rank: rank1d(values),
    roll: rolls ? rolls.slice(from).some(Boolean) : false,
    ...(tenor ? { tenor } : {}),
    dates: [...dates],
    flows: [...values],
    positions: pos,
    sides,
    side: sides[sides.length - 1] ?? null,
    band: rollingBand(pos),
  }
}

/* ── Panel A ──────────────────────────────────────────────────────────────── */

export const GROUP_FUT = '국채선물 (계약)'
export const GROUP_CASH = '국고 현물 (억원)'
export const GROUP_CREDIT = '크레딧 (억원)'

/** 크레딧 묶음의 보기 — 명세의 segmented control(직접 선택은 아직 안 세웠다). */
export type CreditMode = 'top-buy' | 'top-sell'
/** 명세의 크레딧 섹터 넷. 원천 이름이 다른 자리는 `nameMap` 이 말한다. */
export const CREDIT_SECTORS = ['특수채', '은행채', '기타금융채', '회사채'] as const
/** 명세의 「20-day net buy」 — 상위 매수/매도를 고르는 창. */
export const CREDIT_PICK_DAYS = 20

/**
 * 크레딧 **코드 → `flow_credit.json` 의 섹터 이름**(매수 주체를 찾는 열쇠).
 * ⚠ 투자자별 수급은 등급 없이 큰 섹터로만 온다(`bis_otc_investor_daily`) ⇒ 특은채(KDB)는
 *   은행채 안에, 카드·캐피탈은 기타금융채 안에 있다 — 그 **상위 분류**의 주체를 세운다(대체물이
 *   아니라 그 코드를 담은 분류다). 공사채=특수채는 `nameMap` 이 말한다.
 */
export const CREDIT_FLOW_SECTOR: Record<string, string> = {
  KTB: '국채',
  MSB: '통안증권',
  SPB: '특수채',
  KDB: '은행채',
  BD: '은행채',
  CARD: '기타금융채',
  OFB: '기타금융채',
  CB1: '회사채',
}

/** `bsw-3Y-<코드>` 두 줄을 같은 날짜로 빼서 **섹터 − 국고** 3Y 스프레드(bp)를 만든다. 없으면 `null`. */
export function creditSpread3Y(
  m: CurveHistMatrixDump | null,
  code: string,
): { dates: string[]; values: (number | null)[] } | null {
  const mat = m?.matrix
  if (!mat) return null
  const base = mat.cells.find((c) => c.id === `bsw-3Y-${BASE_CODE}`)?.values
  const lane = mat.cells.find((c) => c.id === `bsw-3Y-${code}`)?.values
  if (!base || !lane) return null
  const values = mat.dates.map((_, i) => {
    const a = base[i]
    const b = lane[i]
    //   부호: bsw = IRS − 현물 ⇒ (IRS−국고) − (IRS−섹터) = 섹터 − 국고. 소수는 bp 1자리(오너 규칙).
    return a == null || b == null ? null : Math.round((a - b) * 10) / 10
  })
  return { dates: mat.dates, values }
}

/** Panel B 머리의 **격차 칩** — 주체마다 `P_3선 − P_10선`(계약)과 그 5D 변화(색은 이 부호). */
export type FlowGap = { inv: string; now: number | null; chg5: number | null }

/**
 * Panel C 의 섹터 하나 — **3Y 스프레드(bp, 선) vs 20일 순매수 1위 주체의 일별 순매수(억원, 막대)**.
 *
 * ★★★ 스프레드 이력은 `credit_curve.json` 에 **없다**(단면 + 범위 통계뿐) ⇒ `curve_hist.json`
 *   쌍 행렬의 `bsw-3Y`(IRS 3Y − 현물 3Y)에서 **같은 파일·같은 날짜**로 뺀다:
 *   `(IRS − 국고) − (IRS − 섹터) = 섹터 − 국고`. 두 다리가 한 파일이라 CLAUDE.md 「기준일이
 *   다른 패널끼리 빼지 않는다」를 지킨다. 국고(`KTB`)는 기준이라 스프레드가 **없다**(`null`).
 * ★ x 범위는 **흐름 자료 길이**(FIX_SPEC §3.3 「자료 23일」)다 — 스프레드도 그 날부터 자른다.
 *   지어내지 않는다; 쌓이면 저절로 길어진다.
 */
export type FlowCreditPanel = {
  code: string
  label: string
  /** 20일 순매수 1위 주체. 섹터 자료가 없으면 `null`. */
  buyer: string | null
  dates: string[]
  flows: (number | null)[]
  spreadDates: string[]
  spread: (number | null)[]
}

export type FlowPanelA = {
  rows: FlowPanelRow[]
  groups: string[]
  gaps: FlowGap[]
  credit: FlowCreditPanel[]
  /** 크레딧 흐름 자료의 날 수 — 머리에 「자료 N일」로 선다. */
  creditDays: number
  /** 선물 날짜축과 롤 깃발 — 그림이 쓴다. */
  dates: string[]
  rolls: boolean[]
  anchor: string
  /** PD 토글이 켜졌나와 그 가정. 명세: 가정 글자는 **툴팁**에 간다(단독 표 없음). */
  pdOn: boolean
  pdBasis: FlowPdBasis | null
  sources: { label: string; table: string; dates: number; min: string | null; max: string | null }[]
  nameMap: FlowCreditDump['nameMap']
  caveats: string[]
  absent: FlowAbsentNote[]
}

/** 뒤 `n` 날의 흐름 합 — 상위 매수/매도를 고르는 자. 못 잰 날은 0 으로 본다(순위용). */
function tailSum(xs: readonly (number | null)[], n: number): number {
  let s = 0
  for (const v of xs.slice(Math.max(0, xs.length - n))) {
    if (v != null && Number.isFinite(v)) s += v
  }
  return s
}

export function flowPanelA(args?: {
  futures?: FlowFuturesDump | null
  credit?: FlowCreditDump | null
  cash?: FlowCashDump | null
  pd?: FlowPdDump | null
  hist?: CurveHistMatrixDump | null
  /** 명세: 기본 켬. 켜면 금융투자·은행이 **PD 보정** 계열이다. */
  pdOn?: boolean
  creditMode?: CreditMode
}): FlowPanelA {
  const fut = args?.futures === undefined ? readFlowFutures() : args.futures
  const cre = args?.credit === undefined ? readFlowCredit() : args.credit
  const cash = args?.cash === undefined ? readFlowCash() : args.cash
  const pd = args?.pd === undefined ? readFlowPdSrc() : args.pd
  const hist = args?.hist === undefined ? readCurveHistMatrix() : args.hist
  const pdOn = args?.pdOn ?? true
  const mode: CreditMode = args?.creditMode ?? 'top-buy'

  const rows: FlowPanelRow[] = []
  const groups: string[] = []
  const gaps: FlowGap[] = []
  const credit: FlowCreditPanel[] = []
  const sources: FlowPanelA['sources'] = []
  const absent: FlowAbsentNote[] = []

  /* ── 국채선물 — 명세가 줄 다섯을 이름으로 적었다 ───────────────────────── */
  let dates: string[] = []
  let rolls: boolean[] = []
  if (fut) {
    dates = fut.dates
    rolls = rollFlags(
      fut.dates,
      fut.expiries.map((e) => e.last),
    )
    groups.push(GROUP_FUT)
    const pick = (prod: string, inv: string) => fut.series[prod]?.[inv] ?? null
    const add = (prod: string, inv: string) => {
      const v = pick(prod, inv)
      if (!v) return
      rows.push(
        flowRow({
          id: `fut:${prod}:${inv}`,
          group: GROUP_FUT,
          label: `${inv} ${prod}`,
          unit: fut.unit,
          dates: fut.dates,
          values: v,
          rolls,
        }),
      )
    }
    add('3선', '외국인')
    add('10선', '외국인')
    //   격차 줄 — **포지션의 차**다(명세 「P_10Y(t) − P_3Y(t)」). 흐름의 차가 아니다.
    const f3 = pick('3선', '외국인')
    const f10 = pick('10선', '외국인')
    if (f3 && f10) {
      const p3 = positionFrom(fut.dates, f3)
      const p10 = positionFrom(fut.dates, f10)
      const g = gap(p10, p3)
      rows.push(
        flowRow({
          id: 'fut:gap:외국인',
          group: GROUP_FUT,
          label: '외국인 10선−3선 격차',
          unit: fut.unit,
          dates: fut.dates,
          //   흐름 칸은 격차의 **일별 변화**다 — 지문과 연속이 그걸 읽는다.
          values: g.map((v, i) => {
            const p = i > 0 ? g[i - 1] : null
            return v != null && p != null ? v - p : null
          }),
          positions: g,
          rolls,
        }),
      )
    }
    add('3선', '금융투자')
    add('10선', '금융투자')
    //   격차 칩 — 주체마다 `P_3선 − P_10선`(FIX_SPEC §3.2 「3선−10선 = +N계약」). 표의 격차 줄
    //   (10선−3선)과 부호가 **반대**인 것은 명세 글자가 그렇기 때문이다 — 둘 다 같은 두 포지션이다.
    for (const inv of fut.groups) {
      const a = pick('3선', inv)
      const b = pick('10선', inv)
      if (!a || !b) continue
      const g = gap(positionFrom(fut.dates, a), positionFrom(fut.dates, b))
      gaps.push({ inv, now: g[g.length - 1] ?? null, chg5: changeOver(g, CHG_DAYS) })
    }
    sources.push({
      label: '선물 일별 투자자별',
      table: fut.source.table,
      dates: fut.source.dates,
      min: fut.source.min,
      max: fut.source.max,
    })
    absent.push(...fut.absent)
  }

  /* ── 국고 현물 — 명세의 주체 여섯 ─────────────────────────────────────── */
  if (cash) {
    groups.push(GROUP_CASH)
    const cd = cash.series.dates
    const byInv = new Map(cash.series.rows.map((r) => [r.investor, r.values]))
    const sum = (names: string[]): (number | null)[] | null => {
      const got = names.map((n) => byInv.get(n)).filter((v): v is (number | null)[] => v != null)
      if (got.length === 0) return null
      return cd.map((_, i) =>
        got.reduce<number | null>((a, v) => {
          const x = v[i]
          if (x == null || !Number.isFinite(x)) return a
          return (a ?? 0) + x
        }, null),
      )
    }
    const addCash = (label: string, values: (number | null)[] | null) => {
      if (!values) return
      rows.push(
        flowRow({
          id: `cash:${label}`,
          group: GROUP_CASH,
          label,
          unit: cash.unit,
          dates: cd,
          values,
        }),
      )
    }
    //   PD 켜면 은행·금융투자는 **보정 계열**이다(명세). `flow_pd` 가 그 둘만 들고 있다.
    const pdRow = (k: 'bk' | 'fi'): (number | null)[] | null => {
      if (!pd) return null
      const key = pdOn ? (`${k}Adj` as const) : (`${k}Flow` as const)
      const m = new Map(pd.rows.map((r) => [r.date, r[key] ?? null]))
      return cd.map((d) => m.get(d) ?? null)
    }
    addCash('외국인', sum(['외국인']))
    addCash(pdOn ? '은행 (PD 보정)' : '은행', pdRow('bk') ?? sum(['은행']))
    addCash('보험+기금', sum(['보험+기금']))
    addCash('자산운용', sum(['자산운용(공모)', '자산운용(사모)']))
    const fi = pdRow('fi')
    if (fi) addCash(pdOn ? '금융투자 (PD 보정)' : '금융투자', fi)
    else
      absent.push({
        what: '국고 현물 금융투자',
        why: '`flow_pd.json` 이 없다. `국고통안_주체별순매수` 의 `증권사` 열은 2006-12-15 뒤로 비어 있어 대신 못 쓴다',
      })
    addCash('정부', sum(['정부']))
    /* 테너 줄 — 칩을 켠 테너만 화면이 보인다(`tenor` 가 적힌 줄). PD 보정은 총량에만 있어
       테너 줄의 은행·금융투자는 보정 없이 원천 그대로다(라벨에 적는다). */
    const bt = cash.byTenor
    if (bt) {
      const TENOR_INV: [string, string[]][] = [
        ['외국인', ['외국인']],
        ['은행', ['은행']],
        ['보험+기금', ['보험+기금']],
        ['자산운용', ['자산운용(공모)', '자산운용(사모)']],
        ['정부', ['정부']],
      ]
      for (const t of bt.tenors) {
        const byI = bt.rows[t] ?? {}
        for (const [label, names] of TENOR_INV) {
          const got = names.map((n) => byI[n]).filter((v): v is (number | null)[] => v != null)
          if (got.length === 0) continue
          const values = bt.dates.map((_, i) =>
            got.reduce<number | null>((a, v) => {
              const x = v[i]
              if (x == null || !Number.isFinite(x)) return a
              return (a ?? 0) + x
            }, null),
          )
          rows.push(
            flowRow({ id: `cash:${t}:${label}`, group: GROUP_CASH, label: `${label} ${t}`, unit: cash.unit, dates: bt.dates, values, tenor: t }),
          )
        }
      }
    }
    sources.push({
      label: '국고·통안 현물',
      table: cash.source.table,
      dates: cash.series.days,
      min: cash.series.from,
      max: cash.series.to,
    })
    //   ⚠ 덤프가 **의도적으로 250일 창**이라 3년 백분위가 원리상 `-` 다 — 원천의 한계가
    //     아니라 덤프의 창 설계다(원천은 2001-01-02~ 6,397일).
    absent.push({
      what: '국고 현물의 3년 백분위',
      why: '덤프가 250거래일 창만 싣는다(원천은 2001-01-02~ 6,397일) — 창을 넓히면 풀린다',
    })
  }

  /* ── 크레딧 — 섹터마다 «20일 순매수 1위» 주체 한 줄 (명세) ─────────────── */
  if (cre) {
    groups.push(GROUP_CREDIT)
    /** 섹터의 「20일 순매수 1위」(또는 매도 1위) 주체와 그 흐름. 합계 줄(`sectorTotal`)은 섹터가 아니다. */
    const topOf = (sector: string): { inv: string; v: (number | null)[] } | null => {
      if (sector === cre.sectorTotal) return null
      const per = cre.series[sector]
      if (!per) return null
      const cands = cre.groups
        .filter((inv) => inv !== cre.investorTotal)
        .map((inv) => ({ inv, v: per[inv] }))
        .filter((x): x is { inv: string; v: (number | null)[] } => x.v != null)
      if (cands.length === 0) return null
      const scored = cands.map((c) => ({ ...c, s: tailSum(c.v, CREDIT_PICK_DAYS) }))
      scored.sort((a, b) => (mode === 'top-buy' ? b.s - a.s : a.s - b.s))
      return scored[0] ?? null
    }
    //   Panel C — 크레딧 여덟(국고는 기준이라 스프레드 `null`). x 범위는 흐름 자료 길이.
    const from = cre.dates[0] ?? ''
    for (const code of [BASE_CODE, ...SECTOR_CODES]) {
      const top = topOf(CREDIT_FLOW_SECTOR[code] ?? '')
      const sp = code === BASE_CODE ? null : creditSpread3Y(hist, code)
      const keep = sp
        ? sp.dates.map((d, i) => [d, sp.values[i] ?? null] as const).filter(([d]) => d >= from)
        : []
      credit.push({
        code,
        label: sectorLabel(code),
        buyer: top?.inv ?? null,
        dates: cre.dates,
        flows: top?.v ?? cre.dates.map(() => null),
        spreadDates: keep.map(([d]) => d),
        spread: keep.map(([, v]) => v),
      })
    }
    if (!hist?.matrix) {
      absent.push({ what: '크레딧 3Y 스프레드 선', why: `${CURVE_HIST_FILE} 이 없다 — 막대만 선다` })
    }
    for (const sector of CREDIT_SECTORS) {
      const win = topOf(sector)
      if (!win) continue
      rows.push(
        flowRow({
          id: `credit:${sector}`,
          group: GROUP_CREDIT,
          label: `${sector} · ${win.inv}`,
          unit: cre.unit,
          dates: cre.dates,
          values: win.v,
        }),
      )
    }
    sources.push({
      label: '크레딧 섹터별 순매수',
      table: cre.source.table,
      dates: cre.source.dates,
      min: cre.source.min,
      max: cre.source.max,
    })
    absent.push(...cre.absent)
  }

  return {
    rows,
    groups,
    gaps,
    credit,
    creditDays: cre?.dates.length ?? 0,
    dates,
    rolls,
    anchor: POSITION_ANCHOR,
    pdOn,
    pdBasis: pd?.basis ?? null,
    sources,
    nameMap: cre?.nameMap ?? [],
    caveats: cre?.caveats ?? [],
    absent,
  }
}
