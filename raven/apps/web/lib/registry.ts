import { slotOf } from '@/components/charts/series'
import DOC from '@/lib/registry.json'

/* 레지스트리 — **타입과 로더만.** 자료는 `lib/registry.json` 에 산다.
 *
 * [OWNER 2026-11-05 결정 ②] 「레지스트리 자료를 **언어 중립 JSON 한 파일**로. 웹이
 * import 하고 **텔레그램 브리프 트리가 같은 파일을 읽는다.** TS 는 타입과 로더만.」
 *
 * ★★★ **왜 JSON 인가.** 브리프(`02_apps/imx-brief`)는 **파이썬이고 별 트리**다 — TS 를
 *   import 할 수 없다. 자료가 TS 안에 있으면 브리프는 제 레이블·소수·방향을 다시 적게
 *   되고, 그 순간 「같은 뜻 같은 모양」(A1①)이 **브리프에서만 거짓**이 된다. 가장 찾기
 *   어려운 꼴이다: 웹을 고쳐도 브리프는 안 따라오고 둘 다 「맞다」고 보고한다.
 *
 * ★★ **색은 JSON 에 없다.** 계열색 지도는 `components/charts/series.ts` 하나이고 값은
 *   `globals.css` 다. 브리프는 글자라 색이 필요 없다 — 넣으면 지도가 둘이 된다.
 *   이 파일이 `colorSlot` 으로 **가리키기만** 한다.
 *
 * ⚠ **스키마를 지키는 것은 가드다**(`guards/registry.test.ts`). JSON 은 타입이 없으니
 *   로더가 모양을 믿지 않고 **읽을 때 확인한다** — 틀린 JSON 이 조용히 서면 그게 제일 나쁘다.
 */

export type Direction = 'down-good' | 'up-good' | 'none' | 'magnitude'
export type Cadence = 'intraday' | 'daily' | 'weekly' | 'monthly'
export type Unit = '%' | 'bp' | '원' | '억' | 'x' | 'σ' | 'z' | ''

export type Kind = {
  unit: Unit
  decimals: number
  signed: boolean
  direction: Direction
  cadence: Cadence
}

/** 계열별 소수 덮어쓰기 — **까닭이 없으면 로더가 던진다**. */
export type Override = {
  decimals?: number
  /** 그 계열의 **변화** 소수(정수 bp 면 0). */
  changeDecimals?: number
  reason: string
}

export type Entry = {
  id: string
  kind: string
  /** 영어 레이블. **`null` = 아직 안 정했다**(오너 검토 대기) — 「없다」가 아니다. */
  label: string | null
  labelKo: string
  /** 자료 원천 목록. **순서가 되돌아가는 순서(fallback order)** 다. */
  sources: string[]
  /**
   * 주 원천의 **선언** — `sources[0]`.
   *
   * ⚠ **그날 실제로 값을 준 원천이 아니다.** 주 원천이 비는 날 뒤의 것이 값을 주고,
   *   소수가 통일돼 있으면 **수가 똑같아서 눈으로는 안 잡힌다**. 「실제로 준 원천」은
   *   읽는 경로가 기록한다(`lib/data.ts` 의 `resolve()` → `source`).
   */
  primarySource: string
  /** `--color-series-N` 의 N. `series.ts` 가 정본이고 여기서는 가리킨다. */
  colorSlot: number | undefined
  /** 단위 기본값과 다른 소수. 없으면 갈래의 값을 쓴다. */
  override?: Override
}

type RawKind = { unit: string; decimals: number; signed: boolean; direction: string; cadence: string }
/** 원천이 **실제로 줄 수 있는** 정밀도. 안 적힌 원천은 로더가 던진다. */
export type Source = { precision: number; what: string }

type Raw = {
  version: number
  sources: Record<string, { precision?: number; what?: string }>
  direction: Record<string, string>
  staleMultiple: number
  cadenceSpanBusinessDays: Record<string, number>
  kinds: Record<string, RawKind>
  creditCodes: string[]
  series: Record<
    string,
    {
      kind: string
      label: string | null
      labelKo: string
      sources: string[]
      override?: { decimals?: number; changeDecimals?: number; reason?: string }
    }
  >
}

const RAW = DOC as unknown as Raw

/*  ── 읽을 때 확인한다 ───────────────────────────────────────────────────────
    JSON 은 타입이 없다. 모양이 틀리면 **import 때 던진다** — 화면이 뜬 뒤에 `undefined`
    로 번지는 것보다 낫다(그쪽은 수가 조용히 `-` 가 되고 아무것도 그 까닭을 안 말한다). */
const DIRECTIONS = new Set<Direction>(['down-good', 'up-good', 'none', 'magnitude'])
const CADENCES = new Set<Cadence>(['intraday', 'daily', 'weekly', 'monthly'])

function bad(why: string): never {
  throw new Error(`lib/registry.json 이 틀렸다: ${why}`)
}

if (RAW.version !== 1) bad(`version ${RAW.version} 을 이 로더가 모른다`)
if (!(RAW.staleMultiple >= 1)) bad('staleMultiple 이 1 아래다')
for (const [name, d] of Object.entries(RAW.direction)) {
  if (!DIRECTIONS.has(d as Direction)) bad(`direction.${name} = ${d}`)
}
for (const c of CADENCES) {
  const span = RAW.cadenceSpanBusinessDays[c]
  if (span == null || !(span >= 1)) bad(`cadenceSpanBusinessDays.${c} 이 없거나 1 아래다`)
}

/** 지표 갈래별 방향 — **이 표가 방향의 정본이다.** 다른 곳에 글자로 적지 않는다. */
export const DIRECTION = RAW.direction as Record<string, Direction> & {
  rate: Direction
  price: Direction
  unknown: Direction
  curve: Direction
}

export const KIND: Record<string, Kind> = (() => {
  const out: Record<string, Kind> = {}
  for (const [name, k] of Object.entries(RAW.kinds)) {
    const dir = RAW.direction[k.direction]
    if (!dir) bad(`kinds.${name}.direction = ${k.direction} 이 direction 에 없다`)
    if (!CADENCES.has(k.cadence as Cadence)) bad(`kinds.${name}.cadence = ${k.cadence}`)
    if (!(k.decimals >= 0 && k.decimals <= 3)) bad(`kinds.${name}.decimals = ${k.decimals}`)
    out[name] = {
      unit: k.unit as Unit,
      decimals: k.decimals,
      signed: k.signed,
      direction: dir as Direction,
      cadence: k.cadence as Cadence,
    }
  }
  return out
})()

export const STALE_MULTIPLE = RAW.staleMultiple

/** 섹터 코드 여덟(기준 `KTB` 포함) — 크레딧 묶음의 정본 순서. */
export const CREDIT_CODES = RAW.creditCodes

/*  원천 표 — **정밀도가 없는 원천은 못 쓴다.** 「모른다」를 조용히 넘기면 그 원천을 쓰는
    계열이 아무 소수나 선언할 수 있고, 그러면 이 검사가 있으나 마나다. */
export const SOURCES: Record<string, Source> = (() => {
  const out: Record<string, Source> = {}
  for (const [name, v] of Object.entries(RAW.sources ?? {})) {
    if (v?.precision == null) bad(`sources.${name}.precision 이 없다 — 재서 적어라`)
    if (!(v.precision >= 0 && v.precision <= 6)) bad(`sources.${name}.precision = ${v.precision}`)
    out[name] = { precision: v.precision, what: v.what ?? '' }
  }
  return out
})()

export function source(name: string): Source {
  const s = SOURCES[name]
  if (!s) throw new Error(`레지스트리에 없는 원천: ${name}`)
  return s
}

const ENTRIES: Map<string, Entry> = (() => {
  const m = new Map<string, Entry>()
  for (const [id, e] of Object.entries(RAW.series)) {
    if (!KIND[e.kind]) bad(`series.${id}.kind = ${e.kind} 이 kinds 에 없다`)
    if (!e.labelKo) bad(`series.${id}.labelKo 가 비었다`)
    if (!Array.isArray(e.sources) || e.sources.length === 0) bad(`series.${id}.sources 가 비었다`)
    for (const sn of e.sources) if (!SOURCES[sn]) bad(`series.${id}.sources 의 ${sn} 이 원천 표에 없다`)
    const primarySource = e.sources[0] as string
    if (!/\.json$/.test(primarySource)) {
      bad(`series.${id}.sources[0] = ${primarySource} — 첫 원천은 덤프여야 한다`)
    }
    /*  ★★★ **까닭 없는 override 는 못 쓴다** [OWNER 2026-11-05].
        단위 규칙은 **기본값이고 법이 아니다** — 계열이 다를 수 있다. 다만 다르면
        **왜 다른지**가 그 항목에 붙어 있어야 한다. 까닭이 없으면 다음 사람은 그것이
        결정인지 실수인지 못 가르고, 못 가르는 값은 고칠 수도 지킬 수도 없다. */
    let override: Override | undefined
    if (e.override) {
      if (!e.override.reason) bad(`series.${id}.override 에 reason 이 없다 — 까닭 없는 덮어쓰기는 못 쓴다`)
      if (e.override.decimals != null && !(e.override.decimals >= 0 && e.override.decimals <= 3)) {
        bad(`series.${id}.override.decimals = ${e.override.decimals}`)
      }
      if (e.override.changeDecimals != null && !(e.override.changeDecimals >= 0 && e.override.changeDecimals <= 3)) {
        bad(`series.${id}.override.changeDecimals = ${e.override.changeDecimals}`)
      }
      override = { ...e.override, reason: e.override.reason }
    }
    m.set(id, {
      id,
      kind: e.kind,
      label: e.label,
      labelKo: e.labelKo,
      sources: e.sources,
      primarySource,
      colorSlot: slotOf(id),
      ...(override ? { override } : {}),
    })
  }
  return m
})()

/** 옛 `Good` 꼴(`'up' | 'down' | 'none'`)로 돌린다 — 화면을 옮기기 전까지의 다리. */
export function asGood(d: Direction): 'up' | 'down' | 'none' {
  if (d === 'down-good') return 'down'
  if (d === 'up-good') return 'up'
  return 'none'
}

/** 단위가 라틴·숫자만인가. 8px 예외는 **이것이 참일 때만** 허용된다(명세 §7). */
export function isLatinUnit(u: Unit): boolean {
  return u !== '' && !/[㄰-㆏가-힯]/.test(u)
}

export function entry(id: string): Entry {
  const e = ENTRIES.get(id)
  if (!e) throw new Error(`레지스트리에 없는 계열: ${id}`)
  return e
}

export function has(id: string): boolean {
  return ENTRIES.has(id)
}

export function allIds(): string[] {
  return [...ENTRIES.keys()]
}

export function kindOf(id: string): Kind {
  return kindByName(entry(id).kind)
}

/** 그 계열의 **수준 소수** — override 가 있으면 그것, 없으면 갈래의 기본값. */
export function decimalsOf(id: string): number {
  const e = entry(id)
  return e.override?.decimals ?? kindByName(e.kind).decimals
}

/** 그 계열의 **변화 소수** — override 가 있으면 그것, 없으면 `changeBp` 의 기본값. */
export function changeDecimalsOf(id: string): number {
  return entry(id).override?.changeDecimals ?? kindByName('changeBp').decimals
}

/** 그 계열이 **실제로 받을 수 있는** 가장 거친 정밀도 — 원천 중 최솟값.
 *
 * ★★★ [OWNER 2026-11-05] 「계열은 제 원천 중 **가장 거친 것**보다 더 고운 소수를 선언할
 *   수 없다.」 더 고운 소수를 적으면 **없는 자리를 지어내는** 것이고, 지어낸 자리는
 *   진짜 자리와 구별할 수 없다. 대체 원천이 거친 계열은 이제 **기계가** 잡는다. */
export function coarsestPrecisionOf(id: string): number {
  return Math.min(...entry(id).sources.map((n) => source(n).precision))
}

/*  갈래를 **이름으로** 집는다. `KIND[name]` 을 직접 쓰면 `undefined` 가 타입에 섞여
    호출자마다 `?.` 를 달게 되고, 그러면 **없는 갈래가 조용히 넘어간다**. 던지는 쪽이 맞다. */
export function kindByName(name: string): Kind {
  const k = KIND[name]
  if (!k) throw new Error(`레지스트리에 없는 갈래: ${name}`)
  return k
}

/* ══ 묵음 ═════════════════════════════════════════════════════════════════════
 *
 * [OWNER 2026-11-05 Q4] 「박자 2배보다 오래되면 묵음, KRX 영업일로 센다」.
 *
 * ★ 박자 1배로 두면 **크레딧이 상시 묵음**이 된다 — `credit_matrix` 는 범위가 전일로
 *   끝나 **구조적으로 하루 늦다**(`CLAUDE.md`). 상시 경고는 아무도 안 읽는다.
 * ⚠ 영업일로 센다 — 달력일로 세면 **월요일 아침마다** 일간 계열이 전부 묵음이 된다.
 */
export function staleAfterBusinessDays(c: Cadence): number {
  const span = RAW.cadenceSpanBusinessDays[c]
  if (span == null) throw new Error(`모르는 박자: ${c}`)
  return span * STALE_MULTIPLE
}

/** 주말을 뺀 영업일 차이. ⚠ 공휴일은 **안 뺀다** — 달력이 레지스트리에 들어오면 그때. */
export function businessDaysBetween(fromIso: string, toIso: string): number | null {
  const a = new Date(`${fromIso}T00:00:00Z`)
  const b = new Date(`${toIso}T00:00:00Z`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null
  let n = 0
  const d = new Date(a)
  while (d < b) {
    d.setUTCDate(d.getUTCDate() + 1)
    const w = d.getUTCDay()
    if (w !== 0 && w !== 6) n++
  }
  return n
}

export type Freshness = 'fresh' | 'stale' | 'missing'

/** `asof` 가 `today` 기준으로 묵었나. `asof` 가 없으면 **「없음」**이고 묵음이 아니다. */
export function freshness(asof: string | null | undefined, today: string, c: Cadence): Freshness {
  if (!asof) return 'missing'
  const gap = businessDaysBetween(asof, today)
  if (gap == null) return 'missing'
  return gap > staleAfterBusinessDays(c) ? 'stale' : 'fresh'
}
