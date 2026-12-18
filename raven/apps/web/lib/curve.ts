/* 커브 화면이 쓰는 셈. **화면은 셈하지 않는다**(캐논) — 그래서 여기 있다.
 *
 * 왜 한 곳인가: 스프레드를 화면에서 `(a - b) * 100` 로 적으면, 그 100 이 「%→bp」인지
 * 「비율→퍼센트」인지 코드가 말하지 않는다. 단위 환산이 화면에 흩어지면 어느 날 한 자리만
 * 안 고쳐지고, 그 화면만 100배 틀린 수를 멀쩡한 얼굴로 그린다.
 */

import type { Universe, UniverseRow } from '@/lib/api'
import type { Good } from '@/lib/format'
import { RANGE_POS_WORD } from '@/lib/format'

/* ⚠ 이 파일은 **순수**다 — `node:fs` 가 없다. 커브 화면의 쌍 행렬이 클라이언트 컴포넌트라
 *   브라우저도 이 파일을 import 한다. 읽기는 `app/(shell)/curve/curve/_data.ts` 가 맡는다
 *   (`app/(shell)/scan/_data.ts` 와 같은 갈림이고, 그 파일 머리에 까닭이 적혀 있다). */

/** 머리에 세우는 한 칸. 수준과 변화는 **단위가 다르다**(수준 %, 변화 bp). */
export type Headline = {
  key: string
  /** 눈썹 라벨 — 이 수가 무엇인지. */
  eyebrow: string
  /** 수준. 색을 입히지 않는다. */
  level: number | null
  /** 수준의 단위. 숫자에 붙이지 않고 **옆에** 둔다. */
  unit: string
  /** 전일 변화(bp). 색은 여기에만 붙는다. */
  d1: number | null
  /** 이 수가 어느 쪽으로 가면 우리에게 좋은가. `'none'` 이면 색을 안 입힌다. */
  good: Good
  /** **변화**의 소수 자리. `digits`(수준의 자리)와 다른 수다 —
   *  금리 수준은 3자리인데 변화는 bp 라 1자리다.
   *  안 적으면 **수준이 정수면 변화도 정수**로 본다(계약·건 같은 셈한 수),
   *  그 밖은 bp 관례대로 1자리. 2026-11-03 실측에서 계약 수가 `7,992.0` 으로 떴다. */
  dDigits?: number
  /** 소수 자리. `fmt` 가 없을 때만 쓴다 — 가격·지수의 고정 자리가 그 자리다. */
  digits: number
  /**
   * 수 표기 규칙 [OWNER 2026-11-03]. **없으면 예전대로**(`digits` 고정 자리)라서
   * 이 필드를 안 쓰는 화면은 글자가 한 자도 안 바뀐다.
   *   `'rate'` — 금리·수준(%). 뒤따르는 0 을 버리고 최대 3자리. `3.740 → 3.74`
   *   `'bp'`   — bp. 필요 없어도 정확히 1자리. `3 → 3.0`
   */
  fmt?: 'rate' | 'bp'
}

const tenorOf = (label: string) => label.replace(/^\S+\s*/, '')

const find = (rows: UniverseRow[], tenor: string) =>
  rows.find((r) => tenorOf(r.label) === tenor) ?? null

/** 둘 다 있을 때만 뺀다. 한쪽이 **못 잰 것**이면 결과도 못 잰 것이지 0 이 아니다. */
function diff(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a == null || b == null) return null
  return a - b
}

/**
 * 화면 머리에 세우는 큰 수 셋.
 *
 * 왜 이 셋인가: 데스크의 질문 순서가 **요인 → 보상 → 위험 → 사건 → 손실** 이고,
 * 커브 화면이 답하는 것은 첫 칸인 「요인」이다. 요인을 셋으로 쪼개면 수준(3Y)·장기(10Y)·
 * 기울기(3s10s)다. 주간 리포트 [A] 블록이 쓰는 쪼갬과 같다.
 *
 * ⚠ 단위가 섞인다. 수준은 **%**, 스프레드와 변화는 **bp** 다.
 *   · 스프레드 = (10Y − 3Y) × 100 — 둘 다 %라 빼면 %p 이고, bp 로 보려면 100 을 곱한다.
 *   · 스프레드의 변화 = (10Y 변화 − 3Y 변화) — 둘 다 **이미 bp** 라 곱하지 않는다.
 *   이 비대칭이 이 함수가 존재하는 까닭이다. 화면에 적으면 반드시 한쪽을 잊는다.
 */
export function headlines(u: Universe): Headline[] {
  const govt = u.rows.filter((r) => r.kind === 'govt')
  const y3 = find(govt, '3Y')
  const y10 = find(govt, '10Y')

  const spread = diff(y10?.now, y3?.now)

  return [
    {
      key: 'govt3y',
      eyebrow: '국고 3년',
      level: y3?.now ?? null,
      unit: '%',
      d1: y3?.deltas.d1 ?? null,
      good: 'down',
      digits: 3,
      fmt: 'rate',
    },
    {
      key: 'govt10y',
      eyebrow: '국고 10년',
      level: y10?.now ?? null,
      unit: '%',
      d1: y10?.deltas.d1 ?? null,
      good: 'down',
      digits: 3,
      fmt: 'rate',
    },
    {
      key: 'spread3s10s',
      eyebrow: '3s10s 기울기',
      level: spread == null ? null : spread * 100,
      unit: 'bp',
      d1: diff(y10?.deltas.d1, y3?.deltas.d1),
      /* 스티프닝이 좋은지 나쁜지는 **커브 포지션에 달렸고** 우리는 포지션을 모른다.
         색을 입히면 없는 판단을 지어내는 것이다. */
      good: 'none',
      digits: 1,
      fmt: 'bp',
    },
  ]
}

/**
 * 국채선물 표의 행 하나가 **무엇인지** 보고 「어느 쪽이 좋은가」를 고른다.
 *
 * 한 표에 셋이 섞여 있다 — 가격 · 내재금리 · 저평가. 셋의 좋/나쁨이 서로 다르므로
 * 표 전체에 한 값을 주면 둘은 반드시 거꾸로 칠해진다.
 *
 * ⚠ 이름표로 판정한다. 레거시가 `label` 말고 종류를 안 주기 때문인데, **이름이 바뀌면
 * 조용히 틀린다.** 레거시에 `kind` 가 생기면 이 함수부터 그걸로 갈아탄다.
 */
export function futuresGood(label: string): Good {
  if (label.includes('저평가')) return 'none' // 「싸냐 비싸냐」는 좋/나쁨이 아니다
  if (label.includes('가격')) return 'up'
  return 'down' // 내재금리
}

/* ══ 우리가 보는 크레딧은 여덟 — 레거시 라벨에서 거르기 ═════════════════════════
 *
 * [OWNER 2026-11-03 「지워」] 회사채 **AA+ · AA · AA− · A** 넷은 화면에서도 덤프에서도 뺀다.
 * 덤프(`credit_curve.json`)는 `scripts/dump_credit_curve.py::CODES` 한 줄에서 이미 걸렀다.
 *
 * ★ **레거시 `/api/universe` 는 못 거른다** — 그쪽은 흡수한 코드라 응답을 안 고친다
 *   (CLAUDE.md 「흡수한 코드의 숫자를 바꾸지 않는다」). 그래서 그 응답을 쓰는 화면은
 *   **화면이 거른다.** 그 판정을 화면마다 따로 쓰면 한 화면은 반드시 안 고쳐지므로
 *   판정을 여기 한 곳에 둔다.
 *
 * ⚠ 레거시의 AA− 는 **U+2212 빼기표**이고 덤프의 AA- 는 ASCII 하이픈이다
 *   (`lib/today.ts` 가 같은 함정을 적어 뒀다). 글자를 그대로 비교하지 않고 **둘 다** 센다.
 * ⚠ 이 판정은 **레거시 라벨 공간**의 것이다. 덤프의 bond_type 코드(`CB2`…`CB5`)와 섞지
 *   않는다 — 이름이 다른 두 공간이다.
 *
 * ★★ 2026-11-03: 그 라벨 공간이 **둘이었다**. 레거시가 두 모양을 쓴다:
 *      `/api/universe`        — `회사 AA+ 3Y`   (테너 꼬리 있음)
 *      `/api/lab/creditdts`   — `회사채 AA+`     (테너 꼬리 **없음**)
 *    앞판은 마지막 토막을 **무조건** 뗐다. 그래서 둘째 모양에서는 `'AA+'` 가 통째로 떨어져
 *    등급이 빈 글자가 됐고, 판정이 늘 `false` 였다 ⇒ **지운 네 등급이 `credit/curve` 의
 *    DTS 표에 열 줄 그대로 서 있었다**(실측: 섹터 10 = 여덟 + CB2·CB3·CB4·CB5). 가드도
 *    화면도 초록이었다 — 테너가 늘 붙어 있다고 **가정**한 자리라 아무도 안 봤다.
 *    ⇒ 꼬리는 **테너 모양일 때만** 뗀다. 모양이 아니면 그대로 등급으로 읽는다.
 */
const DROPPED_CREDIT_GRADES = ['AA+', 'AA', 'AA−', 'AA-', 'A'] as const

/** 테너 꼬리 — `3Y` · `1.5Y` · `3M`. **이 모양일 때만** 뗀다(위 ★★). */
const TENOR_TAIL = /\s*\d+(?:\.\d+)?[YM]$/i

/** 레거시 라벨이 **지운 네 등급**인가. 두 라벨 공간(꼬리 있음·없음)을 **둘 다** 받는다. */
export function isDroppedCreditGrade(label: string): boolean {
  if (!label.includes('회사')) return false
  const grade = label.replace(/^회사채?\s*/, '').replace(TENOR_TAIL, '').trim()
  return (DROPPED_CREDIT_GRADES as readonly string[]).includes(grade)
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 커브 이력 · 스프레드 쌍 — `public/data/curve_hist.json`
 * ══════════════════════════════════════════════════════════════════════════════
 *
 * 덤프는 `scripts/dump_curve_hist.py` 가 쓴다. 두 창고에서 뜬다:
 *   `bbg_data.timeseries` `category='금리-한국'` — 테너 여덟의 수준(%) 일별 이력
 *   `sim_portfolio.credit_matrix` — 쌍 × 여덟(CLAUDE.md 「우리가 보는 크레딧 — 여덟」)
 *
 * **셈은 전부 덤프에서 끝났다.** 여기 있는 것은 고르기·짝짓기·낱말이고, 그것은 셈이 아니다.
 */

/** 날짜축을 공유하는 한 계열. 점을 `{t,v}` 로 부풀려 싣지 않는 까닭은 **크기**다 —
 *  39,750점을 객체로 싣자 같은 수가 두 배가 됐다(덤프 머리의 실측). */
export type HistSeries = {
  id: string
  label: string
  unit: string
  asof: string | null
  now: number | null
  /** 구간별 변화. 단위는 **언제나 bp** 다(수준이 %라도 변화는 bp). */
  changes: Record<string, number | null> | null
  /** 그 변화가 **무엇 대비**인가. 화면이 날짜를 적는다. */
  changeFrom: Record<string, string | null> | null
  range1y: { min: number; max: number; avg: number; pct: number | null } | null
  range1yN: number
  values: (number | null)[] | null
}

export type CurveHistTenor = HistSeries & { ticker: string; obs: number }

/** 오늘 커브 위에 겹치는 한 선. **원한 날짜와 실제로 쓴 날짜가 다를 수 있다.** */
export type CurveOverlay = {
  id: string
  label: string
  /** 규칙이 가리킨 날짜(1주 전 · 1개월 전 · 1년 전). */
  wanted: string
  /** 실제로 쓴 영업일. 휴장이면 **앞으로 당긴다.** */
  used: string
  /** 며칠 당겼나. 0 이면 그 날이 영업일이었다. */
  shiftDays: number
  focus: boolean
  points: (number | null)[]
}

/** 스프레드 **종류** 넷 [OWNER 2026-11-04]. 행 축이 이것으로 갈리고 열 축(여덟)은 그대로다. */
export type SpreadFamily = 'curve' | 'fly' | 'bondswap' | 'futureswap'

/**
 * 한 칸이 **무엇의 차인지**. 국고 행과 나머지 일곱은 같은 뺄셈인데 **다른 물건**이라
 * 이름이 갈린다 — 국고의 `3s10s` 는 커브 기울기이고 은행채의 `3s10s` 는 국고 대비
 * 스프레드의 기울기다. 덤프가 칸마다 적어 주고 화면은 그걸 글자로 옮긴다.
 */
export type CellKind =
  | 'curve'
  | 'spreadCurve'
  | 'fly'
  | 'spreadFly'
  | 'bondSwap'
  | 'assetSwap'
  | 'futureSwap'

/** 읽는 뜻 → 화면 글자. **이름 짓는 자리는 한 곳**이다(규약: `lib/format.ts` 와 같은 결). */
export const CELL_KIND_LABEL: Record<CellKind, string> = {
  curve: '커브 기울기',
  spreadCurve: '국고 대비 스프레드의 기울기',
  fly: '플라이',
  spreadFly: '국고 대비 스프레드의 플라이',
  bondSwap: '본드스왑 (현물 − IRS)',
  assetSwap: '자산스왑 (현물 − IRS)',
  futureSwap: '퓨처스왑 (선물 내재금리 − IRS)',
}

export type PairCell = HistSeries & {
  pair: string
  /** 어느 종류의 줄인가. 화면의 고르개가 이 값으로 행을 거른다. */
  family: SpreadFamily
  lane: string
  laneLabel: string
  kind: CellKind
  obs: number
  why: string | null
}

export type CurveHist = {
  generated: string
  today: string
  histRows: number
  rangeRows: number
  govt: {
    table: string
    category: string
    rows: number
    allDates: number
    firstDate: string | null
    dates: string[]
    tenors: CurveHistTenor[]
    overlays: CurveOverlay[]
    overlaysSkipped: { id: string; label: string; wanted: string; reason: string }[]
  }
  matrix: {
    table: string
    /** 이 행렬이 읽은 표·주소 전부. 퓨처스왑이 안 서면 레거시 주소가 빠진다. */
    tables: string[]
    irsTable: string
    irsRows: number
    futSource: string
    /** 선물 내재금리를 **못 받은 까닭**. `null` 이면 받았다. */
    futWhy: string | null
    rows: number
    allDates: number
    firstDate: string | null
    dates: string[]
    lanes: { code: string; label: string; labelSource: string; isBase: boolean }[]
    /** 종류 넷 — 줄 수와 **채운 칸 / 전체**를 덤프가 세어 준다(화면은 안 센다). */
    families: {
      id: SpreadFamily
      label: string
      note: string
      rows: number
      cells: number
      live: number
    }[]
    /** 줄. `name` 은 표 첫 칸의 짧은 이름이고 `id` 는 **종류를 가로질러 고유**하다. */
    pairs: {
      id: string
      family: SpreadFamily
      name: string
      label: string
      tenors: string[]
    }[]
    lags: { id: string; label: string; rows: number | null }[]
    cells: PairCell[]
  }
  pos: { obs: number; series: number; ecdf: number[] | null; note: string }
  sources: { id: string; file: string; rows: number | null; range: string | null; note: string }[]
  absent: { id: string; label: string; reason: string }[]
}

/** 공유 날짜축 + 값 배열 → 그림이 읽는 점. `null` 은 **못 잰 날**이고 선이 끊긴다.
 *  짝짓기이지 집계가 아니다 — 그래서 `lib/windows.ts` 가 아니라 여기다. */
export function pointsOf(
  dates: readonly string[],
  values: readonly (number | null)[] | null,
): { t: string; v: number | null }[] {
  if (!values) return []
  const n = Math.min(dates.length, values.length)
  const out: { t: string; v: number | null }[] = []
  for (let i = 0; i < n; i++) out.push({ t: dates[i] as string, v: values[i] ?? null })
  return out
}

/**
 * `want` **이하**의 가장 가까운 날짜의 색인 — 「가장 가까운 **앞** 영업일로 당긴다」.
 *
 * 덤프의 `dump_curve_hist.py::nearest_before` 와 **같은 규칙**이다. 두 곳에 있는 까닭:
 * 기본 네 줄은 덤프가 미리 당겨 주고, 사람이 **새 줄을 더할 때**는 브라우저에서 당겨야 한다.
 * 규칙이 갈리면 기본 줄과 더한 줄이 다른 자를 쓰게 되므로 **규칙 문장을 양쪽에 같이** 적는다.
 *
 * `dates` 는 오름차순이어야 한다. 창 앞을 벗어나면 `null` — 가장 이른 날로 **메우지 않는다**
 * (메우면 「2023년을 1년 전이라고 적은 줄」이 생긴다).
 */
export function nearestBefore(dates: readonly string[], want: string): number | null {
  let out: number | null = null
  for (let i = 0; i < dates.length; i++) {
    const d = dates[i] as string
    if (d <= want) out = i
    else break
  }
  return out
}

/** 그 날짜 색인의 커브 한 벌 — 테너 순서는 덤프가 준 순서(짧은 것부터). */
export function curveAt(d: CurveHist, i: number): (number | null)[] {
  return d.govt.tenors.map((t) => t.values?.[i] ?? null)
}

/** 한 쌍의 행 — 레인 순서를 덤프가 준 대로 지킨다(위험 사다리순). */
export function pairRow(d: CurveHist, pair: string): PairCell[] {
  const order = new Map(d.matrix.lanes.map((l, i) => [l.code, i]))
  return d.matrix.cells
    .filter((c) => c.pair === pair)
    .sort((a, b) => (order.get(a.lane) ?? 99) - (order.get(b.lane) ?? 99))
}

export function pairCell(d: CurveHist, pair: string, lane: string): PairCell | null {
  return d.matrix.cells.find((c) => c.pair === pair && c.lane === lane) ?? null
}

/* ══ 판정어 — 1년 레인지 «안의 자리»를 낱말로 ═══════════════════════════════════
 *
 * [OWNER 2026-11-03] 「판정어는 그냥 **가치중립적 단어로 자연스럽게** 말하기」.
 *
 * ★ 「싸다/비싸다」를 쓰지 않는다. 그건 **포지션을 알아야** 말할 수 있는 판단이고 이 화면은
 *   포지션을 모른다. 우리가 아는 사실은 「1년 레인지 안에서 어디쯤」 하나다. 그래서 낱말이
 *   자리만 말한다. 색도 입히지 않는다(`good='none'`) — 색은 좋/나쁨의 것이다.
 *
 * ★★ **문턱은 자료로 정했다.** 이 자리는 min-max 위치이고 순위 백분위가 **아니다** —
 *   균등분포가 아니라서 문턱이 가르는 「날 수」가 눈대중과 다르다. 두 번 쟀다(2026-11-03):
 *
 *     국고 테너·쌍 14계열 20,160관측  분위 q10 8.8 · q35 36.1 · q50 54.3 · q65 75.2 · q90 97.2
 *     덤프가 싣는 53계열 26,447관측   문턱 10/35/65/90 이 가르는 몫
 *                                     17.5% · 25.3% · 25.4% · 19.4% · 12.4%
 *
 *   ⇒ 「정확히 5등분」하는 문턱은 모집단마다 달라진다(14계열에서는 18.4/41.8/68.8/90.3).
 *     그 자를 쓰면 **자료가 바뀔 때마다 낱말의 뜻이 바뀐다** — 「1년 최저 부근」이 어제는
 *     아래 18%, 오늘은 아래 21%가 된다. 그래서 문턱은 **외우기 쉬운 10/35/65/90 으로 고정**
 *     하고, **화면이 그 문턱이 실제로 가르는 몫을 자료에서 뽑아 말한다.** 어느 쪽이든
 *     20%에서 크게 벗어나지 않는다(최대 7.6%p).
 *   ⚠ 위 수는 **근거를 적어 둔 것**이고 화면이 읽는 수가 아니다. 화면은 덤프의 `pos.ecdf`
 *     에서 그때그때 뽑는다 — 여기 적은 수를 화면이 읽으면 다음 수집에서 낡는다.
 */

/** 칸을 가르는 백분위. **여기 한 곳**에만 있다(덤프에도 적지 않았다). */
export const RANGE_CUTS = [10, 35, 65, 90] as const

/** 자리 → 낱말. **사실만** 적고 **명사로 끝낸다.**
 *
 *  「1년 레인지 하위 8%」가 아니라 **「1년 최저 부근」**이다 — 수는 옆에 이미 있다.
 *
 *  ⚠ 2026-11-03 에 **말끝을 잘랐다.** 앞 판은 스탁이지의 빈 상태 말투를 따라
 *  「1년 레인지 위쪽이에요」였고, 그 자리 머리에 「코이핀에 대응물이 없는 칸이라
 *  그쪽을 따라도 된다」고 적혀 있었다. [OWNER 2026-11-03] 「건조한 게 낫고 … 코이핀이랑
 *  생긴 거를 거의 카피캣」 ⇒ **말투는 예외 칸이 아니다.** 가치중립은 그대로다
 *  (싸다·비싸다를 안 쓴다 — 시험이 그걸 못박는다). */
export const RANGE_WORDS = [
  '1년 최저 부근',
  '1년 레인지 아래쪽',
  '1년 레인지 한가운데',
  '1년 레인지 위쪽',
  '1년 최고 부근',
] as const

export type RangeWord = (typeof RANGE_WORDS)[number]

/** 못 쟀을 때 화면이 적는 글. 빈칸으로 두면 「가운데」로 읽힌다. */
export const RANGE_WORD_UNKNOWN = `${RANGE_POS_WORD} 미측정`

/**
 * 1년 레인지 안의 자리(0~100) → 낱말. `null` 이면 `null` — **「가운데」로 메우지 않는다.**
 *
 * 경계는 **아래가 열리고 위가 닫힌다**(`pct < 10` 이 최저 부근). 100 은 「1년 최고」이고
 * 0 은 「1년 최저」이므로 양 끝이 제 낱말에 들어가야 한다.
 */
export function rangeWord(pct: number | null | undefined): RangeWord | null {
  if (pct == null || !Number.isFinite(pct)) return null
  let i = 0
  for (const cut of RANGE_CUTS) {
    if (pct < cut) break
    i++
  }
  return RANGE_WORDS[i] ?? null
}

/**
 * 「이 문턱이 가르는 날의 비율(%)」 — 낱말마다 하나. 근거는 덤프의 ECDF 다.
 *
 * ⚠ 2026-11-04 부터 **화면이 이 수를 안 찍는다.** 그걸 적던 문단이 코이핀 복제(「설명 문단
 *   없음」)에서 걷혔다. 함수를 지우지 않는 까닭: 문턱 10/35/65/90 이 **「거의 5등분」인지**를
 *   재는 자가 이것뿐이고, 자료가 바뀌어 한 칸이 40% 를 먹는 날 그 사실을 셀 수 있어야 한다.
 *   시험(`curve.test.ts`)이 계약을 들고 있다 — 화면에 안 서는 것과 없는 것은 다르다.
 *
 * `ecdf[k]` = 「위치가 k 이하인 관측의 비율(%)」. 칸의 비율은 두 끝의 **차**다.
 * 차를 내는 것은 집계가 아니라 **읽기**다 — 분포를 센 것은 덤프이고 여기는 그 표를 본다.
 * ECDF 가 없으면 `null`(0 이 아니다 — 못 잰 것이다).
 */
export function rangeWordShares(ecdf: readonly number[] | null | undefined): number[] | null {
  if (!ecdf || ecdf.length < 101) return null
  const at = (k: number) => ecdf[Math.max(0, Math.min(100, k))] ?? 0
  /* 첫 칸은 **0 에서** 시작한다(`at(0)` 를 빼지 않는다) — 자리가 정확히 0 인 날은
     「1년 최저」이고 첫 칸의 것이다. 마지막 칸은 100 까지다. */
  const out: number[] = []
  let prev = 0
  for (const cut of RANGE_CUTS) {
    const here = at(cut)
    out.push(Math.round((here - prev) * 10) / 10)
    prev = here
  }
  out.push(Math.round((100 - prev) * 10) / 10)
  return out
}

/** 문턱을 사람 말로 — 화면이 「문턱 10 · 35 · 65 · 90 백분위」라고 적을 수 있게. */
export const RANGE_CUTS_TEXT = RANGE_CUTS.join(' · ')
