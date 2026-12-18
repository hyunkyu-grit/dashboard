import fs from 'node:fs'
import type { HoldingsHistory, HoldingsLending } from './flowholdings'
import path from 'node:path'

import type { Good } from '@/lib/format'

/* 수급 탭의 자료 모양 — **읽기만 한다.**
 *
 * 왜 파일인가: 수급 다섯 화면의 원천은 전부 MariaDB(`BW_MYSQL_*`)이고 파이썬 백엔드가
 * 아직 없다. Next 는 SQL 에 닿지 못하므로 `scripts/dump_flow_daily.py` 가 질의·집계해
 * `public/data/flow_daily.json` 으로 한 번 떨어뜨린다. 여기는 그걸 **읽어 넘기는** 자리다.
 *
 * ★ 여기서 **셈하지 않는다.** 프런트 규약 「집계는 한 곳」 — 합·창·순서는 전부 덤프
 *   스크립트가 만들고 이 파일은 `JSON.parse` 와 모양 확인만 한다. 화면에서 또 합하면
 *   같은 수를 두 곳에서 짓게 되고, 둘이 갈리는 날 어느 쪽이 맞는지 화면에서는 알 수 없다.
 *
 * ★ `null` 은 **0 이 아니다.** 원천이 그 칸을 한 번도 채우지 않은 것과 「샀다 판 게 0」은
 *   다른 사실이다. 덤프가 `null` 로 넘기고 화면이 빈 칸으로 그린다.
 */

/** 원천 한 줄 — `lib/api.ts` 의 `Freshness` 를 닮게 둔다(단계 3 에서 BFF 로 바뀔 자리). */
export type FlowSource = {
  table: string
  rows: number
  dates: number
  codes: number
  min: string
  max: string
  /** KR 영업일로 센 나이. 「이미 끝났는데 아직 안 들어온 장」의 수 — 덤프가 센다. */
  ageBusinessDays: number
  level: 'current' | 'behind' | 'stale'
}

/** 왜 비었는지를 **이름으로** 말하는 계약. `lib/api.ts` 의 `Absent` 와 같은 모양. */
export type FlowAbsent = { id: string; label: string; reason: string }

/** 발산 스택 한 막대. `values` 는 `investors` 순서 그대로. */
export type FlowBar = {
  label: string
  /** 분류별 값. 못 잰 칸은 `null`. */
  values: (number | null)[]
  /** `values` 의 합 — 삼각 마커가 가리키는 수. 쌓은 막대와 맞는다. */
  total: number | null
  /** 원천이 제 손으로 적은 `총거래`. `total` 과 미세하게 다르다(원천 반올림) — 대사용. */
  sourceTotal: number | null
  /** 테너 막대에만. 그 칸에 든 종목 수(표준코드 기준). */
  bonds?: number
  /** 테너 막대에만. 축약하지 않은 원래 이름(중분류명 + 소분류명) — 표가 이걸 쓴다. */
  full?: string
  /** 일별 막대에만. 라벨은 MM-DD 라 전체 날짜를 따로 둔다. */
  date?: string
  /** 연도 막대에만. */
  tradingDays?: number
  /**
   * 장중 선물 막대에만. 그림에 **안 쌓는** 합계 항목(`기관계`)의 그날 값.
   * 쌓으면 같은 거래를 두 번 센다 — 그래서 막대가 아니라 **대사 칸**으로 들고 온다.
   */
  aggregate?: number | null
}

export type FlowStack = {
  from: string
  to: string
  days: number
  rows: FlowBar[]
}

export type FlowCumCol = { id: string; label: string; from: string; to: string; days: number }

/**
 * 한 주체의 **일별 순매수 계열** — 축이 시간이고 한 주체가 한 계열이다.
 *
 * [OWNER 2026-11-10] 「자리는 `flow/intraday` 말고도 **그냥 일별 외국인 매수세** 이런거
 * (이런거 할 때는 어쩔 수 없이 **OHLC를 포기**해야겠지..)」 — 하루가 **한 수**라 시·고·저·
 * 종이 없다. 그래서 캔들이 아니고 **막대(일별) + 선(누적)** 이다.
 *
 * ⚠ `values` 의 `null` 은 **0 이 아니다.** `증권사` 는 원천이 2006-12-15 뒤로 한 번도
 *   안 채웠고(실측 250거래일 중 **0일**), 0 으로 그리면 「안 샀다」가 된다. 그래서
 *   `live`(값이 실린 날 수)를 같이 싣는다 — 화면이 「계열 11」만 세면 **빈 계열이 섞여도
 *   같은 수**다.
 * ⚠ `cum` 은 **덤프가 셈한 것**이다(화면은 셈하지 않는다). 못 잰 날은 이전 누적을 들고
 *   가므로 그 날 `values` 는 `null` 이고 `cum` 은 그대로다.
 */
export type FlowInvestorSeries = {
  investor: string
  values: (number | null)[]
  cum: (number | null)[]
  /** 값이 실린 날 수. `0` 이면 그 주체는 **계열이 없다**(못 잼이지 0 이 아니다). */
  live: number
}

/** 주체 추이 한 벌. `dates` 는 **오름차순**이고 `rows[].values` 가 그 순서를 따른다. */
export type FlowSeries = {
  from: string
  to: string
  days: number
  dates: string[]
  rows: FlowInvestorSeries[]
}

export type FlowDaily = {
  generated: string
  today: string
  /** 수의 단위. 열 머리에 둔다 — 숫자에 붙이지 않는다. */
  unit: string
  source: FlowSource
  /** 11분류의 이름과 **순서**. 계열색 번호가 이 순서에서 나온다. */
  investors: string[]
  absent: FlowAbsent[]
  asof: string
  tenor: FlowStack
  //   ⛔ `tenorWindow` 는 **덤프가 더 안 낸다**(2026-11-23 · `dump_flow_daily.py` 머리말).
  //     타입에 남겨 두면 다음 사람이 「있다」고 믿고 읽으러 간다 ⇒ 같이 뗀다.
  byDate: FlowStack
  /**
   * 주체 추이 — **250거래일**. 창이 `dump_flow_intraday.OHLC_DAYS`·선물 일봉과 **같은 수**다
   * (`docs/DECISIONS.md` #3): 다르면 두 화면을 나란히 놓고 겹쳐 읽다가 틀린다.
   *
   * ⚠ **낡은 덤프에는 없다.** 2026-11-10 에 더한 자리라 그 전 덤프를 읽으면 `undefined`
   *   이고, 화면은 「아직 안 지었다」가 아니라 **「덤프를 다시 떠라」**를 말해야 한다.
   */
  series?: FlowSeries
  byYear: FlowStack
  cum: {
    cols: FlowCumCol[]
    rows: { investor: string; values: (number | null)[] }[]
    total: (number | null)[]
  }
}

/** 덤프가 떨어뜨린 자리. `public/` 밑이라 리포 안이고, 읽기 전용이다. */
export const FLOW_DAILY_FILE = 'public/data/flow_daily.json'

/** 덤프 뜨는 법 — 화면이 비었을 때 사람에게 보여 줄 한 줄. */
export const FLOW_DAILY_HOWTO = 'python scripts/dump_flow_daily.py --write'

/* ⚠ 파일이 없는 것은 **예외가 아니다.** 덤프를 아직 안 뜬 PC 에서는 정상이고, 그때
 * 화면은 「아직 안 지었다」가 아니라 「원천 파일이 없다」를 말해야 한다. 그래서 던지지
 * 않고 `null` 을 준다 — 화면이 까닭을 적을 기회를 가진다. */
export function readFlowDaily(): FlowDaily | null {
  const file = path.join(process.cwd(), FLOW_DAILY_FILE)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const data = JSON.parse(text) as FlowDaily
  /* 모양만 본다. 수를 고치거나 빈 자리를 메우지 않는다 — 메우면 화면이 거짓말을 한다. */
  if (!Array.isArray(data.investors) || !data.source || !data.tenor) return null
  return data
}

/** 신선도 → 패널 배지. 「낡았다」를 수로 적어 둔 것을 이름으로 바꿀 뿐이다. */
export function flowStatus(level: FlowSource['level']): 'live' | 'partial' {
  return level === 'current' ? 'live' : 'partial'
}

/* ⛔ 여기 `EOK_PER_JO` + `toJo`(억원 → 조원)가 있었고 **지웠다.**
 * 「`DeltaCell` 이 천단위 쉼표를 안 찍어서 긴 창은 조원으로 적어야 한다」는 전제로 넣었는데,
 * 정본 `lib/format.ts::unsignedDelta` 가 `toLocaleString` 으로 바뀌어 **쉼표를 찍는다**.
 * 전제가 사라진 환산 함수를 남겨 두면 다음 사람이 「단위가 둘인가」를 다시 재야 한다.
 * ⇒ 덤프가 억원 하나로 넘기고 화면도 억원 하나로 적는다. 단위는 **열 머리**에만 있다.
 *
 * ⚠ 다만 **머리의 큰 수**(`HeadlineStrip`)는 조원이다. `lib/format.ts::level` 이
 * `toFixed` 라 **쉼표를 안 찍고**, 억원은 일곱 자리까지 가므로 `5354478` 이 선다.
 * 그래서 덤프가 머리용 수만 조원으로 **미리 환산해** 넘기고(`unitHead`) 표는 억원으로 둔다 —
 * 환산을 화면에서 하지 않는다(화면은 셈하지 않는다). */

/* ─────────────────────────────────────────────────────────────────────────────
 * 수급 나머지 넷 — 장중 · 잔고 · 대차 · 해외.
 *
 * 2026-11-03 에 네 덤프(`scripts/dump_flow_{intraday,holdings,lending,offshore}.py`)가
 * 서면서 넷 다 실제 수를 그린다. 위 `flow/daily` 와 **같은 길**이다: 파이썬이 질의·집계해
 * `public/data/flow_*.json` 으로 떨어뜨리고 여기는 **읽어 넘길** 뿐이다.
 *
 * ★ 여기서 셈하지 않는다. 합·창·백분위·환산은 전부 덤프가 만든다. 두 자리에서 셈하면
 *   둘이 갈리는 날 어느 쪽이 맞는지 화면에서는 알 수 없다.
 * ★ `null` 은 0 이 아니다. 원천이 그 칸을 한 번도 채우지 않은 것과 「샀다 판 게 0」은
 *   다른 사실이다 — 덤프가 `null` 로 넘기고 화면이 빈 칸으로 그린다.
 * ───────────────────────────────────────────────────────────────────────────── */

/** 머리의 큰 수. `components/HeadlineStrip` 이 읽는 모양과 **구조가 같아야** 한다. */
export type FlowHeadline = {
  key: string
  eyebrow: string
  level: number | null
  /** 수준의 단위. 숫자에 붙이지 않고 **옆에** 둔다. */
  unit: string
  d1: number | null
  /** 이 수가 어느 쪽으로 가면 우리에게 좋은가. `'none'` 이면 색을 안 입힌다. */
  good: Good
  digits: number
}

/** `FlowSource` 에 없는 칸이 원천마다 달라서 억지로 한 모양에 넣지 않는다. */
export type FlowSource2 = {
  table: string
  rows: number
  dates: number
  min: string
  max: string
  ageBusinessDays: number
  level: FlowSource['level']
  codes?: number
  tables?: number
  /** 단위 앵커 — 두 원천의 비. 덤프가 **돌 때마다 다시 잰다**(적어 두면 낡는다). */
  unitRatio?: number
  unitRows?: number
  unitSpread?: number | null
  unitProbe?: string
}

/* ⛔ [job3 2026-11-06] 장중 수급(`FlowBand`·`FlowIntradayRow`·`FlowIntradaySeries`·
 * `FlowIntradayPath`·`FlowIntradayPair`·`FlowIntraday`)을 뺐다 — 유일한 소비자
 * `flow/intraday/page.tsx` 가 「지어낸 화면, 연 적이 없다」로 은퇴했다
 * (`docs/DECISIONS.md` 「은퇴 여덟」).
 *
 * ★ 2026-11-09 — **그중 캔들 하나만 되살아났다.** [OWNER] 「flow ohlc로 ㄱㄱ」.
 *   앞 판을 통째로 되살리지 않는다: 그 화면이 은퇴한 까닭은 자료가 아니라 **지어낸 칸들**
 *   이었고, 지금 되살리는 것은 **덤프가 실제로 내고 대사까지 붙은 한 블록**뿐이다.
 *   ⇒ 아래 타입 셋만 둔다. 나머지 여섯은 돌아오지 않았다. */

/** 누적순매수 경로의 캔들 한 계열.
 *
 * ⚠ **가격 캔들이 아니다.** 「고」는 그날 **가장 많이 사 둔 순간**이지 거래된 값이 아니다 —
 *   화면이 그 뜻을 글자로 적어야 한다(안 적으면 가격으로 읽힌다). */
export type FlowOhlcSeries = {
  code: string
  label: string
  investor: string
  /** `'시 · 고 · 저 · 종'`. 부품이 이 글자를 단언한다. */
  order: string
  window: number
  from: string | null
  asof: string | null
  /** 그 창의 **|누적| 최댓값**(계약). 화면이 아홉을 고를 때 쓰는 자 — 손으로 안 고른다. */
  scale: number
  dates: string[]
  /** `[시, 고, 저, 종]` — 계약. 못 잰 칸은 `null`. */
  bars: (number | null)[][]
}

export type FlowOhlc = {
  order: string
  unit: string
  days: number
  investors: string[]
  what: string
  series: FlowOhlcSeries[]
  /** 캔들 종가 == 그날 마지막 슬롯. `diff` 가 0 이 아니면 덤프가 멈춘다. */
  recon: { code: string; investor: string; same: number; diff: number }[]
}

/** 오늘 하루의 **슬롯 누적 경로** + 그 눈금의 **분봉 가격**. 상품마다 하나. */
export type FlowPath = {
  code: string
  label: string
  /** `HH:MM` — 표·툴팁이 읽는다. */
  slots: string[]
  /** 같은 눈금의 **epoch 초**(KST 벽시계를 UTC 로 읽은 것) — 그림의 x 다. */
  times: number[]
  series: { investor: string; values: (number | null)[] }[]
  /** `기관계` — 쌓지 않고 **대사 줄**로만 들고 간다. */
  aggregate: (number | null)[]
  /** 선물 가격(지수 꼴 — **원이 아니다**). 수급과 **다른 축**이다. */
  price: { table: string; unit: string; what: string; digits: number
    values: (number | null)[]; live: number }
}

export type FlowIntradayOhlc = {
  asof: string
  unit: string
  source: { table: string; rows: number; dates: number; ageBusinessDays: number; level: string }
  ohlc: FlowOhlc
  /** 2026-11-11 에 소비자가 생겼다 — 그전까지 캐기만 하고 읽는 화면이 0개였다. */
  paths?: FlowPath[]
}

export const FLOW_INTRADAY_FILE = 'public/data/flow_intraday.json'
export const FLOW_INTRADAY_HOWTO = 'python scripts/dump_flow_intraday.py --write'

/** 덤프의 **캔들 블록만** 읽는다 — 나머지 칸은 아직 주인이 없다. */
export function readFlowIntradayOhlc(): FlowIntradayOhlc | null {
  const file = path.join(process.cwd(), FLOW_INTRADAY_FILE)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const data = JSON.parse(text) as FlowIntradayOhlc
  /* 모양만 본다. 수를 고치거나 빈 자리를 메우지 않는다. */
  if (!data.ohlc || !Array.isArray(data.ohlc.series) || !data.source) return null
  return data
}

export type FlowHoldingsRow = {
  subject: string
  /** 최근일 누적(억원). **수준이라 색이 없다.** */
  level: number | null
  bonds: number
  /** 창별 변화(억원). 순매수라 `good='up'`. */
  chg: Record<string, number | null>
  /** ★ 이 계열이 보유 잔고가 «아니라는» 증거 — 음수 행 비율(%). */
  negShare: number | null
  from: string
}

export type FlowHoldingsMeta = {
  subject: string
  table: string
  rows: number
  dates: number
  codes: number
  min: string
  max: string
  negatives: number
  nulls: number
  negShare: number | null
}

export type FlowHoldings = {
  generated: string
  today: string
  asof: string
  prev: string
  unit: string
  unitHead: string
  source: FlowSource2
  subjects: string[]
  windows: { id: string; label: string; days: number }[]
  headline: FlowHeadline[]
  rows: FlowHoldingsRow[]
  total: { level: number | null; chg: Record<string, number | null> }
  byDate: FlowStack
  /** 잔고 750일 이력(억원) — 연속·1Y·3Y·비중을 `lib/flowholdings.ts` 가 센다(2026-11-13). */
  history: HoldingsHistory
  /** 대차 일별 합 750일(억원) — 대차 그림용. 왜 이 덤프에 있는지는 `dump_flow_holdings.py` 머리. */
  lending: HoldingsLending
  meta: FlowHoldingsMeta[]
  absent: FlowAbsent[]
}

/* ── 대차 (숏) ─────────────────────────────────────────────────────────────── */

export type FlowLendingTop = {
  code: string
  name: string
  sub: string
  balance: number | null
  chg: number | null
  trade: number | null
  repay: number | null
  issue: number | null
  /** 잔량 ÷ 발행액(%). **분포 안의 자리**를 말하는 칸이다. */
  pctIssue: number | null
  frgn: number | null
  /** DB_FI 쪽 같은 날 잔량(억원) — **단위 대사 칸**. 우리 환산과 맞아야 한다. */
  dbfi: number | null
}

export type FlowLendingWorst = {
  code: string
  date: string
  bal: number | null
  prev: number | null
  trade: number | null
  repay: number | null
  gap: number | null
}

export type FlowLendingMeta = {
  item: string
  table: string
  rows: number
  dates: number
  codes: number
  min: string
  max: string
  maxValue: number | null
  negatives: number
}

export type FlowLending = {
  generated: string
  today: string
  asof: string
  prev: string
  unit: string
  unitHead: string
  source: FlowSource2
  cross: {
    table: string
    rows: number
    dates: number
    codes: number
    min: string
    max: string
    frgnRows: number
    frgnFrom: string
  }
  headline: FlowHeadline[]
  day: {
    date: string
    codes: number
    balance: number | null
    prev: number | null
    chg: number | null
    trade: number | null
    repay: number | null
    net: number | null
    pctIssueMedian: number | null
    pctIssueMax: number | null
  }
  top: FlowLendingTop[]
  byDate: FlowStack
  recon: {
    from: string
    to: string
    cells: number
    match: number
    share: number | null
    worst: FlowLendingWorst[]
  }
  meta: FlowLendingMeta[]
  absent: FlowAbsent[]
}

/* ⛔ [job3 2026-11-06] 해외 포지셔닝(`FlowOffshoreSeries`·`FlowOffshorePd`·
 * `FlowOffshore`)을 뺐다 — 유일한 소비자 `flow/offshore/page.tsx` 가 「지어낸 화면,
 * 연 적이 없다」로 은퇴했다(`docs/DECISIONS.md` 「은퇴 여덟」). */

/* ── 읽는 자리 ─────────────────────────────────────────────────────────────── */

export const FLOW_HOLDINGS_FILE = 'public/data/flow_holdings.json'
export const FLOW_HOLDINGS_HOWTO = 'python scripts/dump_flow_holdings.py --write'
export const FLOW_LENDING_FILE = 'public/data/flow_lending.json'
export const FLOW_LENDING_HOWTO = 'python scripts/dump_flow_lending.py --write'

/* ⚠ 파일이 없는 것은 **예외가 아니다** — 덤프를 아직 안 뜬 PC 에서는 정상이다. 던지지 않고
 * `null` 을 주고, 화면이 「원천 파일이 없다」와 「뜨는 법」을 적는다.
 *
 * ★ `ok` 로 **모양만** 본다. 수를 고치거나 빈 자리를 메우지 않는다 — 메우면 화면이 거짓말을
 *   한다. 넷이 같은 함수를 쓰는 까닭은 「파일이 없을 때 무엇을 하나」가 네 자리에서 갈리면
 *   한 화면만 다르게 행동하고 아무도 모른다는 것이다. */
function readJson<T>(rel: string, ok: (d: T) => boolean): T | null {
  const file = path.join(process.cwd(), rel)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const data = JSON.parse(text) as T
  return ok(data) ? data : null
}

export function readFlowHoldings(): FlowHoldings | null {
  return readJson<FlowHoldings>(
    FLOW_HOLDINGS_FILE,
    (d) => !!d.source && Array.isArray(d.rows) && Array.isArray(d.headline) && !!d.byDate && !!d.history,
  )
}

/*  보유 화면의 셈 층 — 창이 움직이는 셈(연속·1Y·3Y·비중·우위)이라 덤프에 못 굽는다.
    탭 창구(`flow/_data.ts`)가 셈 모듈을 하나만 직접 부를 수 있어 **여기서 지난다**. */
export { HOLD_WINDOWS, holdingsView } from './flowholdings'
export type { HoldKpi, HoldRow, HoldWindow, HoldingsView, LendingChart } from './flowholdings'

/*  FLOW **모니터** 셈 층(2026-11-23) — 같은 까닭으로 여기서 지난다.
    ⚠ 상대경로(`./flowmonitor`)라 ratchet 에 안 세어진다. 그래서 창구가 **하나**로 남는다 —
      `_data.ts` 가 `@/lib/flowmonitor` 를 직접 부르면 그 파일의 셈 모듈이 둘이 되고
      `guards/calc-import` 가 빨개진다(실제로 한 번 빨개져서 이 줄이 생겼다). */
export {
  BAR_SIGMA,
  FUT_INVESTORS,
  LEND_RULER_MAX,
  MATURITY_BUCKETS,
  MON_LOOKBACK,
  MON_WINDOWS,
  NA,
  POS_SCALE,
  POS_WIN,
  RANGE_MIN_OBS,
  SIGMA_MIN_OBS,
  VERDICT_STEPS,
  barFill,
  changeScores,
  coverageNote,
  deepEnough,
  intensity,
  intensityText,
  lendMonitorRows,
  maturityBucket,
  mixOf,
  monScores,
  monitorRows,
  positionRuler,
  rangeBand,
  rulerFill,
  scoreText,
  shareRows,
  shortIssue,
  tenEqvSeries,
  topBottom,
  verdictOf,
  verdictOfChange,
  windowsThatFit,
  yearsBetween,
} from './flowmonitor'
export type {
  LendMonitorRow,
  MaturityBucket,
  MonScores,
  MonWindow,
  MonitorInput,
  MonitorRow,
  PositionRuler,
  RangeBand,
  RankLists,
  RankPair,
  ShareRow,
  Verdict,
} from './flowmonitor'

/*  모니터의 **자료 층**(읽기·묶기). 셈은 `flowmonitor.ts` 에 있고 저 파일은 순수다 —
    `node:fs` 를 섞으면 고정물 시험이 덤프에 매여 날마다 빨개진다. */
export {
  FLOW_MONITOR_FILE,
  MON_MODES,
  RANK_N,
  creditBlockedReason,
  TEN_EQV_FALLBACK,
  flowFrgnMixView,
  flowFrgnView,
  flowLendView,
  flowMonitorView,
  flowRanksView,
  flowSrcView,
  readFlowMonitorDump,
  readFlowSrc,
  srcIssueRows,
  shareIntensity,
  tenEqvRatio,
} from './flowmonitorview'
export type {
  DetailSeries,
  FlowSrcDump,
  FlowSrcView,
  SrcIssueRow,
  FlowFrgnView,
  FrgnMixRow,
  FrgnMixView,
  FlowLendView,
  FlowMonitorDump,
  FlowMonitorView,
  FlowRanksView,
  HeadPick,
  MonGroup,
  MonGroupId,
  MonMode,
  MonRowView,
  MonWinCell,
  LendRowView,
  ShareRowView,
} from './flowmonitorview'

export function readFlowLending(): FlowLending | null {
  return readJson<FlowLending>(
    FLOW_LENDING_FILE,
    (d) => !!d.source && Array.isArray(d.top) && Array.isArray(d.headline) && !!d.recon,
  )
}
