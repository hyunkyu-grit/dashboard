/* ORDERBOOK — `public/data/orderbook.json` 의 거울. 정본은 `apps/web/scripts/dump_orderbook.py` 다.
 *
 * ★ **없으면 `null` 이고 0 이 아니다.** 덤프는 크기 때문에 **빈 열쇠를 아예 싣지 않는다**
 *   (4,725행에 전 칸을 실으면 1.29MB 로 목표를 넘었다) ⇒ 여기 타입이 `?` 를 쓰고 읽는 쪽은
 *   `?? null` 로 받는다. 「없는 열쇠」와 「null」은 같은 뜻이고 **0 은 아니다**.
 */

export type Room = {
  name: string
  /** `log` = 라이브 폴더의 로그 · `sql` = 그 방 로그가 없어 SQL `rawdata` 로 메움 · `null` = 못 메움. */
  source: 'log' | 'sql' | null
  nMsg: number
  lastTime: string | null
}

export type Bucket = {
  bucket: string
  shiftBp: number | null
  /** `bucket` 제 호가 · `interp` 이웃 칸 · `curve` 커브 한 값 · `held` 조용해서 붙든 것 · `null` 못 냄.
   *  ⚠ `<1Y` 는 `bucket` 이 아니면 **늘 `null`** 이다(그 칸 보간 오차가 5.28bp 였다). */
  shiftSource: 'bucket' | 'interp' | 'curve' | 'held' | null
  /** 붙든 흐름이 **언제 것**인가 (`HH:MM`). 붙들지 않았으면 `null`. */
  heldSince?: string | null
  dispersionBp: number | null
  nQuote: number
  nDealer: number
}

export type Issue = {
  code: string
  group: 'KTB' | 'MSB'
  isin: string | null
  name: string | null
  short: string | null
  maturity: string | null
  ttmYears: number | null
  bucket: string | null
  tenorLabel: string | null
  bench: boolean
  prevBench: boolean
  mp: number | null
  /** 칸 흐름(bp) — 그 종목이 아니라 **칸**의 수다. */
  moveBp: number | null
  shiftSource?: 'bucket' | 'interp' | 'curve' | 'held' | null
  heldSince?: string | null
  consY: number | null
  dispersionBp: number | null
  nDealer: number | null
  /** 비드를 낸 딜러 ÷ 호가를 낸 딜러. 0~1. */
  bidShare: number | null
  axeBuy: number | null
  axeSell: number | null
  bestBidY: number | null
  bestOfferY: number | null
  bestBidAgeSec: number | null
  bestOfferAgeSec: number | null
  midY: number | null
  widthBp: number | null
  lock: boolean
  midVsConsBp: number | null
}

export type Quote = {
  id: number
  t: string
  ageSec: number
  code?: string | null
  group: 'KTB' | 'MSB'
  side?: 'BID' | 'OFFER' | 'SWAP' | null
  kind: 'quote' | 'atMp' | 'noLevel' | 'axe' | 'inquiry'
  y?: number | null
  vsMpBp?: number | null
  vsConsBp?: number | null
  z?: number | null
  dealer?: string | null
  room?: string | null
  sizeEok?: number | null
  /** `stated`·`implied`·`oddlot`·`bare` 만 `sizeEok` 가 선다. `default` 는 **안 보인다**. */
  sizeSource?: string | null
  /** **살아 있는 책**에 든 줄 — TTL 30분 안의 (딜러,종목,방향) 마지막 하나.
   *  순위가 보는 모집단이고 **자료 층이 골라 둔 것**이다(화면이 다시 접지 않는다). */
  rank?: true | null
  /** 이 줄의 `vsConsBp` 를 **무엇으로 낸 자**인지. `bucket` 만 제 칸 호가로 낸 것이다. */
  consSource?: 'bucket' | 'interp' | 'curve' | 'held' | null
}

export type Thick = {
  row: '<=3Y' | '>3Y' | 'MSB'
  code: string
  isin: string | null
  widthBp: number | null
  lock: boolean
  midVsConsBp: number | null
  name: string | null
  consSource?: 'bucket' | 'interp' | 'curve' | 'held' | null
}

export type Intraday = Record<
  string,
  {t: string[]; bid: (number | null)[]; offer: (number | null)[]; cons: (number | null)[]; mp: number | null}
>

export type Book = {
  asof: string
  /** 책·흐름·순위·트리맵의 기준 시각 `HH:MM` (`--asof`). */
  bookAt: string
  day: string
  mpRefDate: string
  mpSource: {ktb: string; msb: string}
  window: number
  /** 잡음 띠(bp) — 이 안의 차이는 칠하지 않는다. 실측 자 오차 0.92bp. */
  noiseBp: number
  /** 「눈에 띄게 싸다」 문턱(bp) — 거르개 줄의 수가 이것으로 센다. */
  cheapBp: number
  holdMaxMin: number
  lastMsgTime: string | null
  rooms: Room[]
  parse: {nRaw: number; nRecord: number; elapsedMs: number}
  ageSteps: [number, number]
  ttlSec: number
  unidentified: number
  buckets: Bucket[]
  issues: Issue[]
  quotes: Quote[]
  thickness: Thick[]
  intraday: Intraday
  /** 살아 있는 매도 중 `vs Cons >= cheapBp` 인 건수. */
  cheapCount: number
  /** 문턱은 넘었지만 **자가 대체값**이어서 안 센 매도 수. */
  cheapExcluded: number
}
