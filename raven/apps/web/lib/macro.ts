/* 매크로·FX 탭의 셈과 읽기 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. `lib/today.ts` 가 「오늘」 탭에 하는 일을 이 파일이
 * 매크로·FX 탭에 한다. 화면은 서식만 입히고, 수를 고르는 규칙은 전부 여기 있다.
 *
 * ⚠ 아래쪽 파일 읽기는 **서버에서만** 돈다(`node:fs`). 클라이언트 컴포넌트에서 import 하면
 *   번들이 터진다. 그래서 순수한 셈(위쪽)과 파일 읽기(아래쪽)를 한 줄로 갈라 뒀다 —
 *   `lib/today.ts` 와 같은 배치다.
 *
 * ── 좋/나쁨 색을 **어디에 쓰고 어디에 안 쓰는가** ─────────────────────────────────
 * [OWNER 2026-11-02] 색은 「수가 올랐나」가 아니라 **「우리에게 좋은가」**를 뜻한다.
 * 매크로 탭에서 이게 가장 까다로운 자리라 **칸마다 적어 둔다**(`GOOD` 지도).
 *
 *   `'down'`  금리·수익률. 내리면 채권 강세라 좋다. (원화·미·유로 커브 · 정책금리 · CRS/IRS)
 *   `'up'`    가격. 오르면 좋다. (국채선물·금 선물 종가)
 *   `'none'`  **좋/나쁨이 정해지지 않는 양.** 색을 아예 안 입힌다.
 *
 * `'none'` 이 매크로에서 **기본**인 까닭: CPI 가 오르는 게 좋은가? 포지션에 달렸다.
 * 원화가 약해지는 게 좋은가? 포지션에 달렸다. **우리는 포지션을 모른다.** 기본값
 * `'down'` 에 맡기면 화면이 없는 판단을 색으로 지어낸다 — 그건 수를 지어내는 것과 같다.
 * 그래서 거시 지표·환율·실효환율·금융여건 지수·스프레드·기간프리미엄은 전부 `'none'` 이다.
 *
 * ★ 성분과 합을 다르게 칠한다: ACM 의 `ACMY`(적합 수익률)는 수익률이라 `'down'` 이고,
 *   `ACMRNY`·`ACMTP`(위험중립·기간프리미엄)는 **성분**이라 `'none'` 이다. 기간프리미엄이
 *   오르는 게 좋은지는 포지션이 말한다. 둘을 같은 색으로 칠하면 분해가 판단처럼 보인다.
 *
 * ★★ `'none'` 으로 두기로 **적어 둔 것**(2026-11-03, bbg 247계열을 올리며):
 *   정책 변경 확률 · 기대인플레이션(BEI) · CPI·근원CPI·PPI · 실업률 · PMI 셋 ·
 *   CD 스왑 − 기준금리 스프레드 · 커브 기울기 · 환율.
 *   「인상 확률이 오르는 게 좋은가」는 **포지션이 말한다.** 우리는 포지션을 모른다.
 *   색을 입히면 화면이 없는 판단을 지어내고, 색이 틀려도 오류가 안 난다.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Good } from '@/lib/format'
import type { ScreenStatus } from '@/lib/ia'
import { DIRECTION, asGood } from '@/lib/registry'

/* ══ 원천 ════════════════════════════════════════════════════════════════════ */

export type Cadence = 'daily' | 'weekly' | 'monthly' | 'quarterly'
export type FreshLevel = 'current' | 'behind' | 'stale'

export type MacroSource = {
  id: string
  file: string
  rows: number
  min: string
  max: string
  cadence: Cadence
  /** **달력일**이다. `lib/today.ts` 의 영업일 나이와 섞지 않으려고 이름이 다르다. */
  ageDays: number | null
  level: FreshLevel
  note: string
}

export type Gap = { id: string; label: string; reason: string }

export type Point = { t: string; v: number | null }
export type Range1y = { min: number; max: number; avg: number; pct: number | null } | null

/* ══ 매크로 — `public/data/macro_core.json` ═══════════════════════════════════ */

export type EmbargoProof = 'schedule' | 'market-daily' | 'unscheduled'
export type EmbargoRow = {
  statCode: string
  statName: string
  proof: EmbargoProof
  used: boolean
  usedOnThisScreen: boolean
  detail: string
  lastRelease: string | null
}

export type Revision = {
  period: string
  firstEdition: string
  firstValue: number | null
  latestEdition: string
  latestValue: number | null
  /** 수준의 차. **단위가 계열마다 다르다**(지수 포인트·%p·원) — 화면은 `deltaPct` 를 쓴다. */
  delta: number | null
  /** 첫 공표 대비 %. 한 열에 세울 수 있는 유일한 모양이다. */
  deltaPct: number | null
  editions: number
}

/** 국제수지 — ECOS 다섯 코드 중 **엠바고 문을 `schedule` 로 지나는 유일한 통계**. */
export type BopRow = {
  id: string
  label: string
  group: string
  unit: string
  period: string
  now: number | null
  d1m: number | null
  d12m: number | null
  range: Range1y
  series: Point[]
}

export type Bop = {
  ok: boolean
  asof: string | null
  statCode?: string
  release?: string | null
  why: string
  rows: BopRow[]
}

/** 대외 대사 — OECD(원화) 대 한은 국제수지(달러), 차를 **그 달 평균 환율**로 맞춘다.
 *
 *  ★ 이 표가 있는 까닭은 이 자리에서 두 번 틀렸기 때문이다(`dump_macro_core.py` 머리 ★★★).
 *    한 원천만 보면 「계열 단절」로 읽고, 환율을 최신 종가로 보면 부호가 뒤집힌다. */
export type ReconRow = {
  id: string
  label: string
  period: string
  yearAgo: string
  krwYoY: number | null
  usdYoY: number | null
  fxLabel: string
  fxNow: number | null
  fxYear: number | null
  fxYoY: number | null
  impliedKrwYoY: number | null
  /** 원화 실측 − 환율 환산. 정의가 다른 두 통계라 0 이 되지는 않는다. */
  residual: number | null
  oecdSource: string
  bopSource: string
}

export type DashRow = {
  id: string
  label: string
  group: string
  unit: string
  period: string | null
  now: number | null
  d1m: number | null
  d12m: number | null
  range: Range1y
  revision: Revision | null
  /** 수집기가 `_is_outlier_candidate` 로 찍은 달. **우리가 지우지 않는다.** */
  outliers: string[]
  series: Point[]
}

export type FinRow = {
  id: string
  label: string
  unit: string
  source: string
  asof: string | null
  now: number | null
  d1: number | null
  d1m: number | null
  range: Range1y
  series: Point[]
}

export type RateRow = {
  id: string
  label: string
  group: string
  unit: string
  now: number | null
  d1: number | null
  d1m: number | null
  range: Range1y
  series: Point[]
}

export type CurveLine = {
  id: string
  label: string
  asof: string | null
  unit: '%' | 'bp'
  points: (number | null)[]
  source?: string
}

export type CurveCell = { tenor: string; level: number | null; d1: number | null; d1m: number | null }

export type PolicyRow = {
  area: string
  label: string
  unit: string
  asof: string
  now: number | null
  changedAt: string | null
  prev: number | null
  lastMove: number | null
  series: Point[]
}

export type AcmPair = {
  asof: string
  overlapDays: number
  rows: { id: string; label: string; unit: string; now: number | null; d1: number | null }[]
}

/* 금통위 — `bok-mpc-sentiment` 레인의 **동결** 피처표. 정의는 그 레인의
 * `PHASE1_PREREG01.md` §4 에 있고 덤프가 글자로 같이 넘긴다(`defs`) — 화면이 정의를
 * 제 손으로 적으면 레인의 정의와 갈려도 아무도 모른다. */
export type MpcDef = { id: string; label: string; unit: string; def: string }

export type MpcMeeting = {
  date: string
  /** 인하·동결·인상. 못 읽은 회의는 `null` — 「동결」이 아니다. */
  decision: string | null
  decisionValue: number | null
  emergency: boolean
  /** 서프라이즈. 2016+ 는 Δirs_1y(%p), 그 전은 Δ기준금리(%p). 계단을 섞어 평균하지 않는다. */
  surprise: number | null
  surpriseRung: number | null
  values: Record<string, number | null>
}

export type Mpc = {
  asof: string
  from: string
  meetings: number
  measured: number
  defs: MpcDef[]
  latest: MpcMeeting
  recent: MpcMeeting[]
  series: Record<string, Point[]>
  tally: Record<string, number>
  rungs: Record<string, number>
  /** 잘라낸 꼬리 — 톤이 비었는데 결정이 0 으로 적힌 회의(그중 일부는 미래다). */
  cut: { rows: number; dates: string[]; future: string[]; why: string }
}

export type MacroCore = {
  generated: string
  today: string
  sources: MacroSource[]
  absent: Gap[]
  embargo: { rule: string; rows: EmbargoRow[] }
  dash: {
    kr: { edition: string; rows: DashRow[] }
    bop: Bop
    recon: { rows: ReconRow[]; note: string }
    fin: { rows: FinRow[] }
    rates: { asof: string | null; from: string; days: number; rows: RateRow[] }
  }
  global: {
    curves: { axis: string[]; levels: CurveLine[]; deltas: CurveLine[]
      table: { id: string; label: string; asof: string; cells: CurveCell[] }[] }
    policy: { rows: PolicyRow[] }
    spreads: { rows: FinRow[] }
  }
  transmission: {
    tenors: string[]
    asof: string
    /** `ACMY = ACMRNY + ACMTP` 항등식의 최대 오차(bp). 0 이 아니면 열을 잘못 집었다. */
    identityWorstBp: number | null
    levels: CurveLine[]
    deltas: CurveLine[]
    series: { t: string; y: number | null; rny: number | null; tp: number | null }[]
    pair: AcmPair | null
  }
  mpc: Mpc | null
}

/* ══ FX — `public/data/macro_fx.json` ════════════════════════════════════════ */

export type FxRow = {
  id: string
  label: string
  unit: string
  source: string
  note: string
  asof: string | null
  from: string
  obs: number
  now: number | null
  chg1d: number | null
  chg1m: number | null
  chg1y: number | null
  range: Range1y
  series: Point[]
}

export type EerRow = {
  area: string
  label: string
  unit: string
  asof: string
  obs: number
  now: number | null
  chgPrev: number | null
  chgYear: number | null
  range: Range1y
  series: Point[]
}

export type EerSide = {
  kind: 'N' | 'R'
  label: string
  prevLabel: string
  asof: string | null
  obs: number
  rows: EerRow[]
}

export type FutLeaf = {
  name: string
  /** 거래대금(원). **칸 크기**가 이것이다. */
  size: number
  contract: string
  close: number | null
  chg: number | null
  chgPct: number | null
  volume: number | null
  openInterest: number | null
  months: number
}

export type FutGroup = { name: string; size: number; children: FutLeaf[] }

export type Futures = {
  asof: string
  from: string
  days: number
  unit: string
  groups: FutGroup[]
  mapped: Record<string, string[]>
  excluded: {
    calendarSpreads: number
    zeroTurnoverProducts: number
    drawnProducts: number
    nightSessionRows: number
    why: string
  }
}

export type BasisRow = {
  tenor: string
  unit: string
  crs: number | null
  irs: number | null
  basis: number | null
  crsD1: number | null
  irsD1: number | null
  basisD1: number | null
  basisD1m: number | null
}

export type MacroFx = {
  generated: string
  today: string
  sources: MacroSource[]
  absent: Gap[]
  fx: { rows: FxRow[]; eer: { nominal: EerSide; real: EerSide }; futures: Futures }
  basis: {
    asof: string
    from: string
    days: number
    fullDays: number
    ageDays: number
    stale: boolean
    /** CRS 는 있고 IRS 가 없는 꼬리. 마지막 날을 그냥 집으면 베이시스가 전부 빈 칸이 된다. */
    crsOnlyTail: string[]
    tenors: string[]
    rows: BasisRow[]
    basisSeries: Record<string, Point[]>
  } | null
  commodity: { gold: { asof: string; unit: string; rows: FutLeaf[] } }
}

/* ══ bbg_data.timeseries — `public/data/macro_bbg.json` ══════════════════════
 * `scripts/dump_macro_bbg.py` 가 쓴다. core 와 **파일이 다른 까닭**은 원천이 다르기
 * 때문이다 — core 는 `store_clean` parquet, 이쪽은 원격 MariaDB 다. 하나가 죽으면
 * 그쪽 패널만 비어야 하고, 한 파일에 섞으면 둘이 같이 빈다.
 */

export type BbgStore = {
  table: string
  rows: number
  tickers: number
  categories: number
  min: string
  max: string
  /** 수집 시각. **22:20 KST** 라 미 계열의 PX_LAST 가 미 당일 종가가 아닐 수 있다. */
  insertedAt: string
  note: string
}

export type MatrixCell = {
  tenor: string
  level: number | null
  d1: number | null
  d1m: number | null
  /** 1년 레인지 안의 자리. 커브 표에만 있다. */
  pct?: number | null
}

export type CountryCurve = { id: string; label: string; asof: string; cells: MatrixCell[] }

export type SwapArea = {
  id: string
  label: string
  /** 「OIS 가 아니다」처럼 **바닥이 다른 계열**을 적는 자리. 한국이 CD 스왑이다. */
  note: string
  asof: string
  cells: MatrixCell[]
}

export type IndCell = {
  region: string
  label: string
  ticker: string | null
  now: number | null
  prev: number | null
  /** 직전 **계단**의 날짜. 「전월」이 아니다 — 저장 간격이 두 체계라 달력으로 못 센다. */
  prevDate: string | null
  chg: number | null
  asof: string | null
}

export type IndRow = { id: string; label: string; unit: string; cells: IndCell[] }

export type StepRow = {
  id: string
  label: string
  unit: string
  /** **그 값이 처음 나온 날.** 오늘 날짜가 아니다. */
  asof: string | null
  latestSeen?: string
  now: number | null
  prev: number | null
  prevDate: string | null
  chg: number | null
  steps: number
  range: Range1y
  series: Point[]
}

/** FedWatch 식 결과 한 칸. `rung` 은 25bp 계단 수이고 `p` 는 %다. */
export type Outcome = {
  rung: number
  rungBp: number
  label: string
  p: number | null
  /** 그 결과가 나면 목표 범위 상단이 몇 %가 되나. 수준으로도 읽히게 둔다. */
  targetHigh: number | null
}

export type MeetingSolve = {
  meeting: string
  contract: string
  /** 어느 계약을 어떻게 썼나. 월말 꼬리 규칙이 걸린 회의는 글자가 달라진다. */
  how: string | null
  why?: string
  postWeight?: number
  implied?: number | null
  before?: number | null
  after?: number | null
  deltaBp?: number | null
  outcomes?: Outcome[]
}

export type FfLeg = {
  n: number
  ticker: string
  month: string
  implied: number | null
  d1: number | null
  vsEffrBp: number | null
}

export type ReconRowFed = {
  meeting: string
  asof: string
  how: string
  impliedBp: number | null
  p: number | null
  rungBp: number
  label: string
  actualBp: number
  hit: boolean
}

export type Check = {
  n: number
  meanAbsBp: number | null
  maxAbsBp: number | null
  worst?: { t: string; contract: string; ff: number | null; effr: number | null; gapBp: number | null } | null
  rows: Record<string, unknown>[]
}

export type Fed = {
  ok: boolean
  why?: string
  asof: string
  frontMonth: string
  /** 앞달을 **어떻게 알았나**. 만기일에는 재서 가르므로 그 사실이 화면에 서야 한다. */
  frontHow: string
  frontResolved: boolean
  effr: number | null
  targetHigh: number | null
  targetLow: number | null
  targetMid: number | null
  anchor: string | null
  meetings: number
  from: string | null
  calendarUntil: string | null
  next: MeetingSolve | null
  path: MeetingSolve[]
  strip: FfLeg[]
  /** 계산 방법. **화면이 글자로 적는다** — 방법을 안 적은 확률은 못 읽는 수다. */
  method: string
  limits: string[]
  anchorCheck: Check
  settleCheck: Check
  recon: {
    n: number
    hits: number
    hitRate: number | null
    meanAbsErrBp: number | null
    maxAbsErrBp: number | null
    misses: ReconRowFed[]
    rows: ReconRowFed[]
  }
}

export type BokMeeting = {
  date: string
  /** 원천의 결정 칸. 빈 회의가 있다(실측 6회) — **「동결」로 메우지 않는다.** */
  decision: string | null
  srcMoveBp: number | null
  baseBefore: number | null
  baseAfter: number | null
  baseMoveBp: number | null
  /** 원천 변동폭과 기준금리 계열 변화가 맞나. 못 센 회의는 `null`. */
  agree: boolean | null
  swap1y: number | null
  spreadBp: number | null
}

export type BokSwapRow = FinRow & { tenor: string; spreadBp: number | null }

export type Bok = {
  base: PolicyRow & { id: string; unit: string; note: string }
  swaps: BokSwapRow[]
  meetings: BokMeeting[]
  recon: { n: number; agree: number }
  source?: string
  note: string
  reconNote?: string
  absent: boolean
}

export type MacroBbg = {
  generated: string
  today: string
  store: BbgStore
  sources: MacroSource[]
  absent: Gap[]
  used: { count: number; tickers: string[] }
  unused: {
    count: number
    rows: { ticker: string; category: string; item: string; fields: string; reason: string }[]
    groups: { category: string; reason: string }[]
  }
  curves: { axis: string[]; levels: CurveLine[]; deltas: CurveLine[]; matrix: CountryCurve[] }
  bei: { rows: FinRow[] }
  swaps: { tenors: string[]; areas: SwapArea[]; lines: CurveLine[] }
  /** ★ `cc` 는 **덤프의 원장에서** 온다(`dump_macro_bbg.POLICY` 다섯째 칸). 줄 id 가
   *  블룸버그 티커(`FDTR Index`)라 화면이 글자를 보고 나라를 **유추할 수 없다** —
   *  유추하면 「지어내면 나라가 틀린다」에 걸린다. 호주 줄은 **없다**(창고에 RBA 계열이
   *  없다) — 호주 정책금리는 `macro_econ.json` 의 정책금리 열에 BIS 로 선다. */
  policy: { rows: (PolicyRow & { id: string; note: string; cc: string })[] }
  indicators: {
    regions: { id: string; label: string }[]
    common: IndRow[]
    others: { region: string; label: string; rows: StepRow[] }[]
    note: string
  }
  fed: Fed
  bok: Bok
}

/* ══ 좋/나쁨 지도 ════════════════════════════════════════════════════════════
 * 「이 칸의 변화분은 어느 쪽으로 가면 우리에게 좋은가」. 화면이 제 손으로 고르지 않게
 * 여기 한 곳에 둔다 — 화면마다 고르면 같은 양이 화면마다 다른 색이 된다.
 */
/* ══ 좋/나쁨 지도 — **레지스트리로 옮겼다** (2026-11-05) ══════════════════════
 *
 * ★★★ 이 상수가 **두 파일에 글자까지 같게** 있었다(`lib/macro.ts` · `lib/scan.ts`).
 *   한쪽만 고치면 매크로 탭과 탐색 탭이 갈리고 **화면은 그래도 멀쩡해 보인다**.
 *   `REGISTRY_INVENTORY.md` §4 가 그걸 세었고, 재작업 헌법 A1③(「값 하나의 정의는
 *   레지스트리 한 곳」)이 가리키는 첫 자리다.
 * ⇒ 정의는 `lib/registry.ts` 의 `DIRECTION` 이고, 여기는 **옛 이름으로 다시 내보낸다**.
 *   호출자(화면 여섯 + 이 파일들)는 한 줄도 안 바뀐다 — 화면 이사는 뒤 세션이다.
 * ⚠ **여기에 값을 다시 적지 않는다.** 적으면 이 주석이 거짓이 되고 `guards/registry.test.ts`
 *   가 빨개진다(방향 글자를 레지스트리 밖에서 찾는다).
 */
export const GOOD = {
  rate: asGood(DIRECTION.rate),
  price: asGood(DIRECTION.price),
  unknown: asGood(DIRECTION.unknown),
} as const satisfies Record<string, Good>

/** ACM 성분별 좋/나쁨. 합(`ACMY`)은 수익률이고 성분은 판단이 없다. */
export function acmGood(id: string): Good {
  return id === 'ACMY' ? GOOD.rate : GOOD.unknown
}

/* ══ 신선도 → 패널 상태 ══════════════════════════════════════════════════════ */

/** 가장 낡은 원천 하나. 패널 배지가 「일부」로 내려가는 근거를 **수로** 들고 있어야 한다. */
export function stalest(sources: MacroSource[]): MacroSource | null {
  const order: Record<FreshLevel, number> = { current: 0, behind: 1, stale: 2 }
  let worst: MacroSource | null = null
  for (const s of sources) {
    if (!worst || order[s.level] > order[worst.level]) worst = s
  }
  return worst
}

/** 원천 신선도 → 패널 배지. `stale` 은 「일부」다 — 「빈칸」이 아니다(수는 있다). */
export function statusOf(level: FreshLevel | undefined): ScreenStatus {
  return level === 'current' ? 'live' : 'partial'
}

/** 패널 머리의 출처 글자. 「어디서 왔나 · 언제까지인가」를 한 줄로. */
export function badge(s: MacroSource | null | undefined, extra?: string): string {
  if (!s) return extra ?? ''
  const age = s.ageDays == null ? '' : ` · ${s.ageDays}일 전`
  return [`${s.file} ${s.max}${age}`, extra].filter(Boolean).join(' · ')
}

/** 여러 원천을 묶어 한 줄로. 가장 낡은 것을 **앞에** 둔다. */
export function badgeAll(sources: MacroSource[]): string {
  return sources.map((s) => `${s.file} ${s.max}`).join(' · ')
}

export function pickSources(all: MacroSource[], ids: string[]): MacroSource[] {
  return ids.map((id) => all.find((s) => s.id === id)).filter((s): s is MacroSource => !!s)
}

/* ══ 그림용 모양 만들기 — 셈이 아니라 자리계산 ═══════════════════════════════
 * 캐논이 「자리계산·클램프·서식은 셈이 아니다」라고 적은 자리다. 집계(합·평균)는 덤프
 * 스크립트가 파이썬으로 끝냈고, 여기서는 **이미 난 수를 좌표로 옮긴다**.
 */

/** 커브 선 → `CurveChart` 가 받는 모양. 단위가 섞이면 **던진다** —
 *  %(3.3~4.0)와 bp(−20~+7)를 한 축에 올려 커브가 평평해 보인 전례가 있다. */
export function curveSeries(lines: CurveLine[]): { name: string; points: (number | null)[] }[] {
  const units = new Set(lines.map((l) => l.unit))
  if (units.size > 1) {
    throw new Error(`한 축에 단위가 둘이다: ${[...units].join(' · ')}`)
  }
  return lines.map((l) => ({ name: `${l.label} (${l.unit})`, points: l.points }))
}

/** 스파크라인 `d` 속성. 칸 안 그림은 inline SVG `<path>` 로 그린다(프런트 규약).
 *
 *  ★ 못 잰 점(`null`)에서 **선을 끊는다.** 이어 그리면 없는 값을 있는 것처럼 보인다
 *    (`CurveChart` 가 `connectNulls: false` 를 쓰는 것과 같은 까닭).
 *  ★ 폭이 0 인 계열(전부 같은 값)은 **가운데 수평선**이다 — 0 으로 나누지 않는다. */
export function sparkPath(points: Point[], w: number, h: number, pad = 1): string {
  const vals = points.map((p) => p.v)
  const live = vals.filter((v): v is number => v != null && !Number.isNaN(v))
  if (live.length < 2) return ''
  const lo = Math.min(...live)
  const hi = Math.max(...live)
  const span = hi - lo
  const n = vals.length
  const x = (i: number) => (n === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1))
  const y = (v: number) =>
    span === 0 ? h / 2 : pad + (h - 2 * pad) * (1 - (v - lo) / span)
  let d = ''
  let open = false
  for (let i = 0; i < n; i++) {
    const v = vals[i]
    if (v == null || Number.isNaN(v)) {
      open = false
      continue
    }
    d += `${open ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`
    open = true
  }
  return d
}

/** 시장금리 18계열을 머리말 묶음으로. 순서는 덤프가 정한 데스크 순서를 지킨다. */
export function byGroup<T extends { group: string }>(rows: T[]): { group: string; rows: T[] }[] {
  const out: { group: string; rows: T[] }[] = []
  for (const r of rows) {
    const last = out[out.length - 1]
    if (last && last.group === r.group) last.rows.push(r)
    else out.push({ group: r.group, rows: [r] })
  }
  return out
}

/** 조 단위. 데스크는 K/M/B 를 안 읽는다 — 억/조로 읽는다.
 *  부호·쉼표는 `lib/format.ts::signed` 가 맡으므로 여기서는 **크기만** 바꾼다.
 *  ⚠ 앞 판은 「`accounting` 이 **음수 괄호**를 맡으므로」라 적었고 거짓이었다 — 괄호는
 *    [OWNER 2026-11-05] 「어디서나 마이너스」로 없어졌다(2026-11-11 대사). */
export function joWon(won: number | null | undefined): number | null {
  if (won == null || Number.isNaN(won)) return null
  return won / 1e12
}

/** 억 단위. */
export function eokWon(won: number | null | undefined): number | null {
  if (won == null || Number.isNaN(won)) return null
  return won / 1e8
}

/* ⛔ **`countUndrawable` 을 지웠다 — 2026-11-09.** 「트리맵에서 면적 0 이라 못 그린 칸
 * 수」를 세던 셈이고, 트리맵 부품과 `lib/fx.ts::currencyTreemap` 이 같은 날 지워져
 * **부르는 곳이 0** 이 됐다(둘을 지운 까닭은 `lib/fx.ts` 의 그 자리에 적혀 있다). */

/* ══ 세계 거시 — `public/data/macro_econ.json` ═══════════════════════════════
 * 코이핀 `ECON`(World Economic Dashboard) 복제. 나라 × 지표 한 표.
 *
 * ★ **한 열은 한 박자다.** 열마다 원천이 하나이고 `cadence` 가 그 박자를 적는다 — 월간
 *   공표치와 연평균을 한 열에 섞으면 같은 이름 아래 다른 양이 선다. 덤프 머리에 왜
 *   GMD 의 연간 물가·실업률(18국)을 **일부러 안 썼는지** 적혀 있다.
 * ★ **좋/나쁨이 없다.** 열 열셋이 전부 수준이고 변화 열이 없다 — 색을 입힐 자리가 아예
 *   없다(`EconTable.tsx` 머리 ★★). 이 타입에 `good` 이 없는 것이 그 사실이다.
 */

export type EconCell = {
  /** 못 잰 칸은 **0 이 아니라 `null`** 이다. 화면이 `-` 한 글자로 그린다. */
  v: number | null
  /** 그 값의 기준일. 열마다 박자가 달라서 칸마다 적어 둔다. */
  asof: string | null
  /** 어느 계열에서 왔나(ticker · parquet · GMD 릴리스). 수가 이상할 때 볼 자리다. */
  src: string
  /** **뜨는 창**이 띄우는 과거 이력(`components/Sheet.tsx`).
   *
   * ★ 깊이가 **박자마다 다르다** — 월간·분기는 값이 바뀐 지점 60개, 일별 10년물은 월말
   *   60개월, 일별 정책금리는 **바뀐 날** 40회. 까닭은 `scripts/dump_macro_econ.py`
   *   머리의 표에 있다. 한 깊이로 맞추면 일별이 수천 점, 연간이 한 점이 된다.
   * ⚠ **빈 배열인 칸이 있다.** 구조 네 열(GDP·부채·경상·인구)은 `econ_gmd.json` 이 한
   *   해만 들고 있어서 계열이 없다 — 「값이 찬 칸」과 「창이 열리는 칸」은 다른 수다.
   *   까닭은 `macro_econ.json::seriesAbsent` 가 칸마다 이름으로 적는다. */
  series: Point[]
}

export type EconCol = {
  id: string
  /** 열 머리. **단위를 안 적는다** — 단위는 칸 꼬리다(코이핀 ECON 과 같다). */
  header: string
  unit: string
  digits: number
  /** `components/DataTable.tsx::DataNumFormat` 의 둘. **음수는 어느 쪽이든 빼기표**이고
   *  갈리는 것은 천단위 쉼표뿐이다 — % 는 `level`(쉼표 없음), 조달러·백만명은
   *  `accounting`(쉼표). ⚠ 이름이 「회계 관례」인데 **괄호는 없다**([OWNER 2026-11-05]
   *  「어디서나 마이너스」) — 호출부가 많아 태그 이름만 남겼다. */
  format: 'accounting' | 'level'
  /** 이 열의 박자 — 연간 · 분기 · 월간 · 일별. 한 열 안에서 **하나**다. */
  cadence: string
  how: string
  /** 열아홉 나라 중 **몇 나라를 채웠나.** 덤프가 센다(화면은 셈하지 않는다). */
  filled: number
}

export type EconRow = {
  id: string
  /** ISO 3166 alpha-2. 깃발 그림 대신 **두 글자**를 세운다(`cal/_parts.tsx` 의 같은 판정). */
  cc: string
  iso3: string | null
  label: string
  cells: Record<string, EconCell>
  filled: number
}

export type MacroEcon = {
  generated: string
  today: string
  store: { parquet: number; bbgTickers: number }
  gmd: { release: string | null; year: number | null; asof: string | null; fetched: string | null }
  cols: EconCol[]
  rows: EconRow[]
  /** 박자별 열 수. 화면이 「월간 여섯」이라 적었다가 틀렸다(다섯이었다) ⇒ 덤프가 센다. */
  cadences: Record<string, number>
  /** 칸을 **세어 둔 것**. `247칸 중 107` 같은 수를 화면이 다시 세지 않는다. */
  fill: { cells: number; filled: number; pct: number | null; byCol: Record<string, number> }
  /** 뜨는 창이 **실제로 띄울 수 있는** 칸. `fill.filled` 와 **다른 수**다 — 값은 있어도
   *  계열이 없는 칸(구조 네 열)이 있다. 화면이 두 수를 섞어 적지 않게 따로 싣는다. */
  seriesFill: {
    cells: number
    points: number
    depth: { steps: number; months: number; moves: number }
  }
  sources: MacroSource[]
  absent: Gap[]
  /** 값은 있는데 **계열이 빈** 칸의 까닭. 빈 창을 띄우고 설명이 없으면 다음 사람이
   *  배선 결함으로 읽는다. */
  seriesAbsent: Gap[]
  /** 거른 나라 — **이름으로** 들고 있다. 「없다」와 「안 본다」는 다르다. */
  excluded: { label: string; reason: string }[]
}

/* ══ 파일 읽기 — 서버에서만 ══════════════════════════════════════════════════
 * `lib/today.ts::readCalendar` 와 같은 자리·같은 모양이다. 브라우저는 `/api/macro` 로
 * 같은 바이트를 받는다.
 */

export const MACRO_CORE_SOURCE = 'public/data/macro_core.json (scripts/dump_macro_core.py)'
export const MACRO_FX_SOURCE = 'public/data/macro_fx.json (scripts/dump_macro_fx.py)'
export const MACRO_BBG_SOURCE = 'public/data/macro_bbg.json (scripts/dump_macro_bbg.py)'
export const MACRO_ECON_SOURCE = 'public/data/macro_econ.json (scripts/dump_macro_econ.py)'

function readJson<T>(name: string): T | null {
  const file = path.join(process.cwd(), 'public', 'data', `${name}.json`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

export function readMacroCore(): MacroCore | null {
  return readJson<MacroCore>('macro_core')
}

export function readMacroFx(): MacroFx | null {
  return readJson<MacroFx>('macro_fx')
}

export function readMacroBbg(): MacroBbg | null {
  return readJson<MacroBbg>('macro_bbg')
}

export function readMacroEcon(): MacroEcon | null {
  return readJson<MacroEcon>('macro_econ')
}

/* ══ bbg 판 자리계산 — 셈이 아니라 고르기 ════════════════════════════════════ */

/** 행렬 한 칸 고르기. 화면이 `cells.find(...)` 를 손으로 쓰면 자리마다 다른 기본값을
 *  고르게 되고(`?? 0` 과 `?? null` 이 섞인다) 「0」과 「못 잰다」가 섞인다. */
export function cellAt(cells: MatrixCell[], tenor: string): MatrixCell | null {
  return cells.find((c) => c.tenor === tenor) ?? null
}

export function indCellAt(cells: IndCell[], region: string): IndCell | null {
  return cells.find((c) => c.region === region) ?? null
}

/** 정책금리 원장 머리의 「목표 범위」 글자. FDTR 은 **상단**이라 범위로 적어 줘야 읽힌다. */
export function targetRange(f: Fed): string {
  if (f.targetLow == null || f.targetHigh == null) return ''
  return `${f.targetLow.toFixed(2)}~${f.targetHigh.toFixed(2)}%`
}

/* ★ 확률 막대를 새로 짓지 않고 `PctBar` 를 쓴다. 프런트 규약 「원시형 넷에 축을 갈아
 *   끼운다」의 ③(조건부 분포)이 이 리포에서는 `PctBar` 하나뿐이고, 두 번째 막대를 만들면
 *   같은 「0~100 중 어디」가 화면마다 다르게 보인다. 뜻이 다른 양이라는 사실은 **열 머리와
 *   패널 글자**가 말하고, 그림은 한 벌로 둔다. */
