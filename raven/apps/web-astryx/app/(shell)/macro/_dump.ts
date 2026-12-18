/* GLOBAL 이 읽는 **덤프의 모양** — 2단계에서 더한 열쇠들의 타입.
 *
 * ★★★ **왜 여기 있나.** 타입 정본은 `apps/web/lib/macro.ts` 이지만 이 레인의 허용 파일에
 *   그 파일이 **없다**(옛 앱 `:3177` 과 홈·FICC 레인이 같이 읽는다 — 거기서 타입을 고치면
 *   다른 레인의 빌드가 같이 움직인다). ⇒ **이 탭이 읽는 모양만** 여기 적고, 읽는 자리
 *   한 곳에서 한 번 `as` 로 좁힌다. 캐스트가 둘 이상 생기면 그 둘이 갈린다.
 * ⚠ 이 글은 **계약이 아니라 거울**이다 — 정본은 `apps/web/scripts/dump_macro_bbg.py` 다.
 *   거기서 열을 고치면 여기가 낡는다. 낡으면 값 검사(`--values`)가 「없는 칸」으로 잡는다.
 */

/** 1년 창의 자리 — `dump_macro_common.range_pos` 가 낸 네 수. `pct` 는 폭이 0 이면 `null`. */
/** 1년 범위 — **수준 셋만**. 분위는 곁열 `pct` 다(한 자리 규칙). */
export type Range1y = {min: number; max: number; avg: number}

/** 창 넷 — 전부 **bp** 다(`spans()`). `null` 은 **못 잰 것**이고 0 이 아니다. */
export type Spans = {
  asof: string | null
  now: number | null
  d1: number | null
  d1w: number | null
  d1m: number | null
  ytd: number | null
  range1y: Range1y | null
  /** 1년 범위 안의 자리 %. **곁열이다** — `range1y.pct` 는 없다. */
  pct: number | null
  /** 창마다 **닻 날짜** — 「-14.8bp」 만으로는 어느 날에서 센 것인지 못 읽는다. */
  from: {d1: string | null; d1w: string | null; d1m: string | null; ytd: string | null}
}

/** 그림이 그리는 한 줄 — 값은 `chart.dates` 와 **같은 길이**다. */
export type ChartRow = Spans & {
  id: string
  label: string
  group: string
  unit: '%' | 'bp'
  axis: 'left' | 'right'
  values: (number | null)[]
  /** 창마다 **그 창 첫 값**. 「Change」 모드의 0 선이다. */
  base: Record<string, number | null>
  /** 창마다 **마지막 − 첫**(bp). 범례가 글자로 적는 수 — 화면이 안 센다. */
  changeBp: Record<string, number | null>
  /** 수익률 줄에만 있는 것 — 스프레드 줄에는 없다. */
  src?: string
  ticker?: string
  tenor?: string
  country?: string
  /** 스프레드 줄에만 있는 것. */
  legA?: {id: string; src: string; asof: string}
  legB?: {id: string; src: string; asof: string}
  sharedDays?: number
}

export type ChartBlock = {
  dates: string[]
  rows: ChartRow[]
  /** 창 → 축을 자르는 자리. 화면이 세지 않고 이 수로 자른다. */
  cuts: Record<string, number>
  ranges: {id: string; obs: number}[]
  note: string
}

/** 다리 — 변화는 **스프레드의 닻**에서 잰 것이다(제 계열의 닻이 아니다). */
export type SpreadLeg = {
  id: string
  src: string
  asof: string
  level: number | null
  d1: number | null
  d1w: number | null
  d1m: number | null
  ytd: number | null
}

export type SpreadRow = Spans & {
  id: string
  label: string
  unit: 'bp'
  legA: SpreadLeg
  legB: SpreadLeg
  /** `spread − (legA − legB)` — 0 이 아니면 닻이 갈린 것이다. */
  identityBp: Record<string, number | null>
  sharedDays: number
  base: Record<string, number | null>
  changeBp: Record<string, number | null>
}

export type PolicyPathBlock = {
  dates: string[]
  banks: {
    id: string
    label: string
    cc: string | null
    asof: string | null
    unit: string
    kind: 'step'
    values: (number | null)[]
  }[]
  implied: {
    id: string
    label: string
    unit: string
    kind: 'line'
    dashed: true
    asof: string
    values: (number | null)[]
    months: {month: string; at: string; implied: number; vsEffrBp: number | null; d1: number | null}[]
  } | null
  firstFuture: string | null
  note: string
}

/** 커브 칸 — 옛 열 + 2단계가 더한 셋. */
export type MatrixCell = {
  tenor: string
  level: number | null
  d1: number | null
  d1m: number | null
  pct: number | null
  src: string | null
  asof: string | null
  lagDays: number | null
  d1From: string | null
  d1Aligned: number | null
  d1w: number | null
  ytd: number | null
  range1y: Range1y | null
  /** 전일·1개월 전의 **수준** — 「Yield Curve」 가 그린다. 화면이 되짚지 않는다. */
  prior: number | null
  m1: number | null
  m1From: string | null
}

export type PolicyRow = {
  id: string
  label: string
  unit: string
  note: string
  asof: string | null
  now: number | null
  changedAt: string | null
  prev: number | null
  lastMove: number | null
  ytdBp: number | null
  ytdFrom: string | null
  cc: string
}

export type IndCell = {
  region: string
  label: string
  ticker: string | null
  now: number | null
  prev: number | null
  prevDate: string | null
  chg: number | null
  asof: string | null
}

/** 이 탭이 읽는 `macro_bbg.json` 의 모양. 정본은 덤프 스크립트다. */
export type GlobalBbg = {
  generated: string
  today: string
  absent: {id: string; label: string; reason: string}[]
  /** `lib/macro.ts::MacroSource` 와 **같은 모양** — `pickSources`·`stalest` 가 그 타입을 받는다. */
  sources: {
    id: string
    file: string
    rows: number
    min: string
    max: string
    cadence: 'daily' | 'weekly' | 'monthly' | 'quarterly'
    ageDays: number | null
    level: 'current' | 'behind' | 'stale'
    note: string
  }[]
  curves: {
    axis: string[]
    matrix: {id: string; label: string; asof: string; cells: MatrixCell[]; origins: string[]; maxLagDays: number}[]
    origins: Record<string, {id: string; label: string; file: string; what: string}>
    crossNote: string
  }
  bei: {rows: (Spans & {id: string; label: string; unit: string})[]}
  policy: {rows: PolicyRow[]}
  indicators: {
    regions: {id: string; label: string}[]
    common: {id: string; label: string; unit: string; cells: IndCell[]}[]
  }
  fed: {
    ok: boolean
    asof: string | null
    /** FOMC **결정일을 아는 마지막 날**. 그 뒤 회의는 날짜가 없어 확률을 못 낸다
     *  (덤프의 `absent.fomc-2027`). 화면이 「왜 한 줄뿐인가」를 이 수로 적는다. */
    calendarUntil: string | null
    effr: number | null
    targetHigh: number | null
    targetLow: number | null
    next: {
      meeting: string
      contract: string
      implied: number
      before: number
      after: number
      deltaBp: number
      afterD1Bp: number | null
      impliedD1Bp: number | null
      outcomes: {rung: number; rungBp: number; label: string; p: number; targetHigh: number}[]
    } | null
    /** FF 선물 열두 달. ⚠ `FFn` 은 **고정 계약이 아니라 상시 n번째 달**이다 — 창 넷은
     *  「같은 계약의 변화」가 아니라 「+n개월 기대의 변화」다(`rollNote` 가 그 말을 든다). */
    strip: {
      n: number
      ticker: string
      month: string
      implied: number | null
      d1: number | null
      vsEffrBp: number | null
      d1w: number | null
      d1m: number | null
      ytd: number | null
      range1y: Range1y | null
      /** 1년 범위 안의 자리 %. **곁열이다**(한 자리 규칙). */
      pct: number | null
      range1yObs: number
      from: {d1: string | null; d1w: string | null; d1m: string | null; ytd: string | null}
      /** 그 창의 **같은 계약월을 FF1~FF12 안에서 못 찾았나** — 화면이 「-」 옆에 까닭을 단다. */
      outOfStrip: {d1: boolean; d1w: boolean; d1m: boolean; ytd: boolean}
      rollNote: string
    }[]
    limits: string[]
  }
  bok: {
    base: {now: number | null; asof: string | null; changedAt: string | null; lastMove: number | null}
    swaps: (Spans & {id: string; label: string; tenor: string; spreadBp: number | null})[]
  }
  spreads: {rows: SpreadRow[]; note: string}
  chart: ChartBlock
  policyPath: PolicyPathBlock
}

/** 이 탭이 읽는 `macro_core.json` 의 모양(ACM 셋만). */
export type GlobalCore = {
  /** ECOS 901Y009 스냅샷 — **엠바고 예외 한 칸**(`dump_macro_core.cpi_snapshot_block`). */
  dash?: {
    krCpiSnap?: {
      ok: boolean
      why: string
      /** 기준월 `YYYY-MM`. 값과 **반드시 같이** 선다 — 공표 시각을 못 증명하는 대신이다. */
      period: string | null
      prevPeriod: string | null
      now: number | null
      prev: number | null
      index: number | null
      indexYearAgo: number | null
      statCode?: string
    } | null
  } | null
  transmission: {
    asof: string
    pair: {
      asof: string
      /** ⚠ 분위는 **곁열 `pct`** 다 — `macro_bbg` 와 같은 한 자리 규칙. */
      rows: {id: string; label: string; unit: string; now: number | null; d1: number | null;
             d1m?: number | null; range1y?: Range1y | null; pct?: number | null}[]
    } | null
  } | null
}
