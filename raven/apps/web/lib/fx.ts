/* FX·원자재 탭이 블룸버그 창고에서 읽는 것 — 셈은 **한 곳**.
 *
 * `lib/macro.ts` 가 `macro_fx.json`(parquet 창고)을 맡는다. 이 파일은 `fx_bbg.json`
 * (MariaDB `bbg_data.timeseries`)을 맡는다. 둘을 **합치지 않는** 까닭은 같은 이름의 수가
 * 서로 다른 수이기 때문이다:
 *
 *   달러원     bbg `USDKRW Curncy`(서울 종가) 대 FRED `DEXKOUS`(뉴욕 종가)
 *              — 실측 1,617일 겹치는데 **똑같은 날이 4일뿐**이고 최대 34.84원 벌어진다.
 *   실효환율   bbg `BISB??R Index` 대 `bis_eer.parquet` — 날짜 규약이 다르고(앞은 월말,
 *              뒤는 월초) 한국은 같은 달에 7.23포인트 차이가 난다. ★ bbg 쪽은 **월별이
 *              아니라 계단**이다(마지막 공표값을 영업일마다 끌고 온다) — `ReerRow` 참고.
 *   금         bbg `GC1 Comdty`(달러/트로이온스) 대 KRX 금 선물(원/그램)
 *              — 단위가 다르고, 환산해도 잔차가 남는다(국내 프리미엄·시각·월물).
 *
 * 하나의 `FxRow` 로 묶어 버리면 어느 수인지 코드가 말하지 않게 되고, 어느 날 둘이 벌어질
 * 때 **화면은 멀쩡해 보인다.** 그래서 창고마다 모듈이 하나다.
 *
 * ── 좋/나쁨 색 ─────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」다. 이 탭의 수는 **거의 다 `'none'`** 이다:
 *   · 환율 — 원화가 약해지는 게 좋은지는 포지션이 말한다. 우리는 포지션을 모른다.
 *   · 실효환율·백분위 — 「싸냐 비싸냐」이고 좋/나쁨이 아니다.
 *   · 원자재 — ★**`'none'` 이다.** 앞 판은 KRX 금 선물 칸에 `GOOD.price`('up')를 걸고
 *     「가격이 오르면 보유자에게 좋다」고 적어 뒀는데, **우리는 금을 들고 있지 않다.**
 *     게다가 이 데스크는 금리 데스크라 유가가 오르면 기대인플레를 밀어 채권에 나쁜 쪽이
 *     그럴듯하다 — 즉 부호가 정해지지 않는다. 캐논이 `'up'` 을 붙이라고 한 것은
 *     **우리가 들고 있는** 가격(국채선물·현물)이다. 원자재는 그게 아니다.
 *     ⇒ 같은 화면에서 KRX 금은 초록이고 COMEX 금은 무채색이 되는 일이 생기지 않게
 *       **둘 다 `'none'`** 으로 맞췄다(같은 양이 한 화면에서 두 색이면 둘 중 하나는 거짓).
 *
 * ── 트리맵 ─────────────────────────────────────────────────────────────────────
 * [OWNER] 「트리맵은 GDP 또는 거래량으로 해서 사이즈 가늠」. 통화 칸은 **GDP**로 잡는다.
 * KRX 선물 칸은 거래대금으로 남는다 — 선물 상품에는 GDP 가 없다(둘 다 지시 안이다).
 *
 * ★ `size` 와 `delta` 가 **다른 창고에서 온다**(GDP 는 연간 GMD, 변화는 일별 bbg).
 *   그래서 화면이 **두 기준일을 같이 적어야** 한다 — 하나만 적으면 읽는 사람이 면적도
 *   오늘 수라고 읽는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Headline } from '@/lib/curve'
import type { Good } from '@/lib/format'
import type { Gap, MacroSource, Point, Range1y } from '@/lib/macro'
import { GOOD } from '@/lib/macro'

/* ══ 모양 — `scripts/dump_fx_bbg.py` 가 쓰는 그대로 ══════════════════════════ */

/** 블룸버그 계열 한 줄.
 *
 *  변화가 **두 모양**인 까닭: `chg*` 는 %이고 `abs*` 는 그 계열의 단위 그대로다.
 *  표의 열은 %를 쓴다(한 표에 달러/배럴과 달러/톤이 섞여 수준 차로는 열이 안 선다).
 *  머리의 큰 수는 `abs*` 를 쓴다(데스크는 「12.55원 올랐다」로 읽는다). */
export type BbgRow = {
  id: string
  label: string
  ticker: string
  unit: string
  asof: string | null
  from: string
  obs: number
  now: number | null
  /** % 변화. 표의 열. */
  chg1d: number | null
  chg1m: number | null
  chg1y: number | null
  /** 수준 차 — 단위는 `unit` 과 같다. 머리의 큰 수. */
  abs1d: number | null
  abs1m: number | null
  /** **연초 대비 %** — 전년 **마지막 거래일** 종가 대비 [R-9b · `dump_fx_bbg::row_of`].
   *
   * ⚠ `chg1y` 와 **다른 수**다: 저쪽은 열두 달 전 대비이고 이쪽은 올해 들어 얼마나다.
   * ⚠ `ytdAt` 은 그 **닻 날짜**다 — 전년 말은 **12-31 이 아니다**(휴장이면 없고 계열마다
   *   다르다. 실측: WTI 의 2025-12 월 닻은 2025-12-24 다). 날짜를 안 들면 읽는 쪽이
   *   「12-31 대비」로 읽는다.
   * ⚠ `null` 은 **전년에 이력이 없다**는 뜻이고 **0 이 아니다**(올해 상장한 계열).
   * ⚠ 옛 덤프에는 이 칸이 **없다** ⇒ 선택이다. 화면은 `?? null` 로 받는다. */
  ytd?: number | null
  ytdAt?: string | null
  range: Range1y
  series: Point[]
  digits?: number
  note?: string
  source?: string
  /** 직전 거래일의 날. 「전 영업일」이 실제로 어느 날인지 화면이 말할 수 있어야 한다. */
  prevAt?: string | null
  /** 직전 값과 **한 자리도 안 다른가.** 참이면 그 칸의 0.00 을 그냥 읽으면 안 된다. */
  repeatOfPrev?: boolean | null
  /** 250일 창에서 직전과 같은 값이던 날의 비율. 「평소에도 그런 계열인가」. */
  repeatRate?: number | null
}

/**
 * 직전과 값이 같은 계열 원장.
 *
 * ★★★ 실측(2026-11-03): 2026-11-02 은 월요일이고 직전 거래일이 금요일(10-30)인데
 *     원자재 22 중 **9개**(LME 여섯 · 옥수수 · BDI · 유조선운임), 통화 27 중 **2개**
 *     (브라질 · 필리핀)가 금요일 값과 한 자리도 안 다르다. 그 계열들의 평소 중복 비율은
 *     1.2~5.6% 라 **오늘이 평소와 다른 날**이다. 같은 날 BCOM 은 143.69 → 138.03 으로
 *     움직였으니 창고가 통째로 끌어온 것도 아니다.
 *     ⇒ 그 칸의 「전 영업일 0.00」은 「안 움직였다」가 아닐 수 있다.
 *
 * ⚠ 자료만으로는 **끌어온 값인지 참으로 안 움직인 값인지 가를 수 없다.** 페그된
 *   `USDHKD` 는 평소에도 자주 같다. 그래서 까닭을 적지 않고 **둘을 수로** 보인다.
 */
export type RepeatWatch = {
  asof: string | null
  checked: number
  sameAsPrev: number
  rare: {
    label: string
    ticker: string
    asof: string | null
    prevAt: string | null
    now: number | null
    repeatRate: number | null
  }[]
  rareThreshold: number
  why: string
}

export type CmdtyGroup = { id: string; label: string; note: string; rows: BbgRow[] }

export type Commodity = {
  asof: string | null
  from: string
  /** 그린 계열 수. 손으로 적지 않고 덤프가 센다. */
  series: number
  window: number
  groups: CmdtyGroup[]
  negativeHistory: { ticker: string; date: string; note: string }[]
  repeats: RepeatWatch
}

/** 통화 한 줄. `ccy*` 는 **호가 방향을 맞춘** 「달러 대비 그 통화」 변화율이다. */
export type PairRow = BbgRow & {
  group: string
  country: string
  iso3: string | null
  /** `XXX/USD` 호가인가. 참이면 수가 오를 때 그 통화가 **강해진다**. */
  inverse: boolean
  ccy1d: number | null
  ccy1m: number | null
  ccy1y: number | null
  gdpUsd: number | null
  gdpYear: number | null
  /** GDP 원천이 준 나라 이름. 우리 표기와 다를 수 있어 **원천 표기를 그대로** 들고 온다. */
  gdpName: string | null
  /** 트리맵에 칸이 서는가. 거짓이면 `why` 가 까닭을 들고 있다. */
  inTreemap: boolean
  why: string
}

/** 트리맵 색계단의 끝과 **그 정의**. 정의 없는 자는 마법 숫자다. */
export type ColorLadder = { max: number | null; unit: string; def: string; n: number }

export type GdpMatch = {
  pairs: number
  matched: number
  unmatched: { ticker: string; label: string; country: string; iso3: string | null; reason: string }[]
  iso3Asked: number
  iso3MissingInGdp: string[]
  inTreemap: number
  note: string
}

export type KrwRecon = {
  overlapDays: number
  meanDiff: number | null
  meanAbsDiff: number | null
  maxAbsDiff: number | null
  /** 두 수가 **똑같은** 날. 1,617일 중 4일이면 「같은 수」가 아니다. */
  sameDays: number
  recent: { t: string; seoul: number; ny: number; diff: number }[]
  worst: { t: string; seoul: number; ny: number; diff: number }[]
  /** 서울에는 있고 뉴욕 쪽이 아직 안 온 날. 신선도 차를 **날짜로** 센다. */
  seoulOnlyAfterNy: string[]
  why: string
}

/**
 * 실효환율 한 줄 — **계단**이다.
 *
 * ★★★ 창고가 영업일마다 찍으면서 마지막 공표값을 끌고 온다. 실측: 한국 135행 중 값이
 *     바뀐 자리는 81곳뿐이고 같은 값이 최대 25행 이어진다. 처음에 「월말 관측」으로 읽고
 *     한 칸 전을 전월로 셌더니 **머리의 전월 변화가 정확히 0.0 으로 섰다** — 안 움직인
 *     게 아니라 **같은 관측을 두 번 센 것**이다(캐논이 금지한 「0 과 못 잰 것을 섞기」).
 *     ⇒ 덤프가 이어진 같은 값을 접고, 「직전 공표 대비」와 그 수준이 **선 날**을 같이 준다.
 *
 * 그래서 날짜가 둘이다 — `seenAt`(창고가 마지막으로 찍은 날)과 `levelSince`(이 수준이
 * 처음 선 날). 하나만 적으면 10-22 에 공표된 수가 11-02 의 수로 읽힌다.
 */
export type ReerRow = BbgRow & {
  iso3: string | null
  /** 직전 **공표 수준** 대비. 「전월」이 아니다 — 계단이 달 경계가 아니다. */
  chgPrev: number | null
  absPrev: number | null
  /** 이 수준이 처음 선 날. */
  levelSince: string | null
  prevSince: string | null
  /** 창고가 마지막으로 이 계열을 찍은 날. `levelSince` 와 다르다. */
  seenAt: string | null
  /** 접기 전 행 수. `obs` 는 접은 뒤(= 공표 수준 수)다. */
  rawRows: number
}

export type ReerSide = {
  asof: string | null
  levelAsof: string | null
  rows: ReerRow[]
  rawRows: number
  levels: number
  note: string
}

export type GoldRecon = {
  date: string
  krxClose: number
  krxContract: string
  krxUnit: string
  gc1: number
  gc1Unit: string
  usdkrw: number
  gPerOz: number
  implied: number | null
  residual: number | null
  residualPct: number | null
  note: string
}

/** 상관 한 칸 — **구간 없이 상관을 적지 않는다.** 0.05 와 0.35 를 둘 다 「약한 상관」으로
 *  읽게 두면 수가 수 노릇을 못 한다. */
export type Corr = {
  corr: number | null
  n: number
  ciLo: number | null
  ciHi: number | null
  from: string
  to: string
}

/** 유가 × 기대인플레 — **창을 둘 다** 들고 있다.
 *
 *  창이 둘인 까닭은 전표본 한 줄로 냈을 때 WTI 0.2116 대 Brent 0.4289 가 나왔기 때문이다.
 *  두 유가가 두 배 차이 나면 「WTI 는 상관이 약하다」로 읽히는데 틀렸다 — 2021 이후로
 *  자르면 **0.4331 대 0.4328 로 같다.** 차이의 전부가 **2020-04-20 하루**(WTI 일변화
 *  **−306.0%**, 종가가 음수로 떨어진 날)다. Brent 는 같은 날 −24.4% 라 두 창이 거의 안
 *  움직인다 ⇒ 창을 고르지 않고 둘 다 두고 `maxMovePct` 로 까닭을 보인다. */
export type BeiCell = {
  oil: string
  oilTicker: string
  bei: string
  beiCode: string
  full: Corr
  post: Corr
  /** 그 창에서 가장 큰 일간 유가 변화율(%)과 그 날. 두 창이 왜 다른지의 증거다. */
  maxMovePct: number | null
  maxMoveDate: string
}

export type FxBbg = {
  generated: string
  today: string
  sources: MacroSource[]
  absent: Gap[]
  commodity: Commodity
  gold: GoldRecon | null
  bei: { cells: BeiCell[]; postFrom: string; unitX: string; unitY: string; note: string }
  fx: {
    krw: { seoul: BbgRow; ny: BbgRow; recon: KrwRecon }
    dollar: BbgRow[]
    pairs: {
      rows: PairRow[]
      groupOrder: string[]
      repeats: RepeatWatch
      colorLadder: ColorLadder
      gdpMatch: GdpMatch
    }
    reer: ReerSide
  }
  gdp: {
    indicator: string
    dataset: string
    /** 우리가 쓰는 단위(달러). `sourceUnit` 은 원천이 준 단위(백만달러)다. */
    unit: string
    sourceUnit: string
    fetched: string
    release: string
    year: number
    prevYear: number
    /** ★ **예측이 아니라 실측인가.** `max_points` 로 그냥 받으면 예측 꼬리가 온다. */
    isForecast: boolean
    countries: number
    countriesAsked: number
    euroArea: { asked: string[]; missing: string[]; note: string }
    note: string
  } | null
}

/* ══ 좋/나쁨 ════════════════════════════════════════════════════════════════ */

/** 이 탭의 수는 좋/나쁨이 정해지지 않는다. **한 이름으로 한 곳에서** 쓴다 —
 *  화면마다 고르면 같은 양이 화면마다 다른 색이 된다(머리 주석의 금 이야기가 그 예다). */
export const FX_GOOD: Good = GOOD.unknown

/* ══ 나라 크기 ════════════════════════════════════════════════════════════════
 *
 * ⛔ **트리맵 셈(`currencyTreemap`·`CcyWindow`·`CCY_WINDOW_LABEL`)을 지웠다 — 2026-11-09.**
 *
 * 부르는 화면이 **0** 이었다. [OWNER 2026-11-09] 「다섯으로 줄이기」로 통화가 27 → 4줄이
 * 되어 트리맵 칸이 **3** 이 됐고, 같은 날 `fx/reer` 가 그 패널을 **표로** 바꿨다. 캐논이
 * 이미 그 자리를 정해 뒀다(`frontend.md` §코이핀 ⛔): 「트리맵·순위는 우리 여덟 개짜리
 * 세계에서 **빈 그림**이 된다. 그건 취향이 아니라 **산수**다.」
 *
 * ⇒ ECharts 를 떼는 판에 `components/charts/Treemap.tsx` 를 **visx 로 옮기지 않고 지웠다**
 *   (소비자 0 인 부품을 지운 선례가 이 리포에 있다 — `Surface.tsx`). 받을 타입이 없어졌으니
 *   이 셈도 같이 간다. 되살리려면 `git log` 에서 한 커밋을 꺼내면 둘이 같이 나온다.
 * ★ **수는 하나도 안 버렸다** — GDP·합·못 맞춤은 `treemapGdpTotal` 과 `fx/reer` 의 표가
 *   들고 있고, 달러 대비 변화는 `fx/ccy`(통화) 표가 적는다.
 */

/** 조달러. 데스크는 trillion 을 안 읽는다 — 조로 읽는다. 서식은 `signed` 이 맡는다. */
export function trillionUsd(usd: number | null | undefined): number | null {
  if (usd == null || Number.isNaN(usd)) return null
  return usd / 1e12
}

/** 트리맵에 선 칸의 GDP 합. 「세계 GDP 의 얼마를 보고 있나」를 화면이 적을 수 있어야 한다. */
export function treemapGdpTotal(rows: PairRow[]): number | null {
  const live = rows.filter((r) => r.inTreemap && r.gdpUsd != null)
  if (live.length === 0) return null
  return live.reduce((a, r) => a + (r.gdpUsd as number), 0)
}

/* ══ 머리의 큰 수 ══════════════════════════════════════════════════════════
 * 프런트 규약 「한 화면은 한 질문」: 맨 위에 **답**이 큰 수 서넛으로 선다.
 * `lib/curve.ts::headlines` 가 커브 화면에 하는 일을 여기서 FX·원자재에 한다.
 *
 * ⚠ 큰 수의 변화는 `abs1d`(단위 그대로)다. %로 두면 「달러원이 0.94 올랐다」가 되는데
 *   그 수는 원이 아니고, 화면에 단위가 안 적힌다.
 */

function head(
  key: string,
  eyebrow: string,
  r: BbgRow | null | undefined,
  unit: string,
  digits: number,
  which: 'abs1d' | 'abs1m' = 'abs1d',
): Headline {
  return {
    key,
    eyebrow,
    level: r?.now ?? null,
    unit,
    d1: r ? (r[which] ?? null) : null,
    /* 환율·실효환율·원자재 전부 좋/나쁨이 없다 — 색 없이 글리프와 수만 선다. */
    good: FX_GOOD,
    digits,
  }
}

/** FX 화면의 답 — **서울 종가와 뉴욕 종가를 둘 다 맨 위에.** 이 화면의 질문이
 *  「달러원이 얼마인가」이고, 그 답이 **두 개**라는 사실이 답의 일부다. */
export function fxHeadlines(d: FxBbg): Headline[] {
  const dxy = d.fx.dollar.find((r) => r.ticker === 'DXY Index')
  const krw = d.fx.reer.rows.find((r) => r.iso3 === 'KOR')
  return [
    head('krw-seoul', '달러원 · 서울 종가', d.fx.krw.seoul, '원/달러', 2),
    head('krw-ny', '달러원 · 뉴욕 종가', d.fx.krw.ny, '원/달러', 2),
    head('dxy', '달러지수 (ICE DXY)', dxy, '지수', 3),
    {
      key: 'reer-kr',
      /* 눈썹이 **언제 것인지** 말한다 — 이 칸만 날마다 새 수가 아니다. */
      eyebrow: `원화 실질실효환율 · ${krw?.levelSince ?? ''} 공표`,
      level: krw?.now ?? null,
      unit: '지수',
      /* ★ `abs1m` 이 아니라 `absPrev` 다. `abs1m` 은 끌고 온 값끼리 빼서 늘 0 이었다. */
      d1: krw?.absPrev ?? null,
      good: FX_GOOD,
      digits: 2,
    },
  ]
}

/** 원자재 화면의 답 — 유가 둘 · 금 · 원자재지수. 금리 데스크가 먼저 보는 넷이다. */
export function commodityHeadlines(d: FxBbg): Headline[] {
  const find = (ticker: string) =>
    d.commodity.groups.flatMap((g) => g.rows).find((r) => r.ticker === ticker)
  return [
    head('wti', 'WTI유', find('CL1 Comdty'), '달러/배럴', 2),
    head('brent', 'Brent유', find('CO1 Comdty'), '달러/배럴', 2),
    head('gold', '금 (COMEX)', find('GC1 Comdty'), '달러/트로이온스', 1),
    head('bcom', 'BCOM 원자재지수', find('BCOM Index'), '지수', 2),
  ]
}

/* ══ 셈 ════════════════════════════════════════════════════════════════════ */

/** 묶음별로 접어 센다. 「22계열을 다 그렸나」를 화면이 **수로** 말할 수 있어야 한다.
 *  ★ 덤프가 센 `series` 와 여기서 센 수가 다르면 한쪽이 틀렸다 — 화면이 둘을 같이 적는다. */
export function countCommodity(d: Commodity): { groups: number; rows: number; live: number } {
  const rows = d.groups.flatMap((g) => g.rows)
  return {
    groups: d.groups.length,
    rows: rows.length,
    /* 「0」과 「아직 못 잰다」를 섞지 않는다 — 수준이 `null` 인 계열은 산 계열이 아니다. */
    live: rows.filter((r) => r.now != null).length,
  }
}

/** 상관의 95% 구간이 **0 을 품는가.** 품으면 「못 센 것」이고 「0 이다」가 아니다. */
export function spansZero(c: Corr): boolean {
  if (c.ciLo == null || c.ciHi == null) return true
  return c.ciLo <= 0 && c.ciHi >= 0
}

/** 두 창의 상관 차. **이것이 「사건 하나가 수를 바꿨다」의 수다.**
 *  화면이 두 수를 나란히 두는 것만으로는 읽는 사람이 차를 손으로 센다. */
export function windowGap(cell: BeiCell): number | null {
  if (cell.full.corr == null || cell.post.corr == null) return null
  return cell.post.corr - cell.full.corr
}

/**
 * 레인지의 **양 끝**을 글자로. 백분위 막대 옆에 세운다.
 *
 * [프런트 규약 2026-11-03] 「**분포는 막대가 아니다** — 「지금 값」만 찍지 말고 **무엇의
 * 분포 안인지**를 같이 보여라」. `PctBar` 는 자리(72.3%)만 말하고 **그 자리가 무엇의 자리
 * 인지**를 말하지 않는다. 72.3% 가 「96~104 안의 자리」인지 「19~128 안의 자리」인지에 따라
 * 전혀 다른 뜻인데, 막대만 보면 둘이 같아 보인다.
 *   ⇒ `PctBar`(수정 금지 파일)를 안 건드리고 **옆 열에 양 끝을 적는다.**
 *
 * 평균을 같이 적지 않는 까닭: 양 끝과 자리가 있으면 평균은 셋째 수이고, 열이 하나 더 늘면
 * 표가 가로로 넘친다. 평균은 레인지 객체에 그대로 있으니 필요한 화면이 꺼내 쓴다.
 */
export function rangeText(range: Range1y, digits = 2): string {
  if (!range) return ''
  return `${range.min.toFixed(digits)} ~ ${range.max.toFixed(digits)}`
}

/* ══ 파일 읽기 — 서버에서만 ════════════════════════════════════════════════ */

export const FX_BBG_SOURCE = 'public/data/fx_bbg.json (scripts/dump_fx_bbg.py)'
export const GDP_SOURCE = 'public/data/gdp.json (anansi MCP — 세션이 받아 박음)'

export function readFxBbg(): FxBbg | null {
  const file = path.join(process.cwd(), 'public', 'data', 'fx_bbg.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as FxBbg
  } catch {
    /* 까닭을 지어내지 않는다 — 우리가 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}
