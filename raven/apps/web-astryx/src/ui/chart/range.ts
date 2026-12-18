/* 그림의 **가로 창** — 순수 함수만. 새 앱이 제 것으로 든다 (2026-11-20).
 *
 * ★ 옛 앱 `apps/web/components/charts/RangeTabs.tsx` 에서 **헬퍼만** 옮겨 왔다. 그 파일의
 *   `<RangeTabs>` 부품은 이 앱 어디에서도 안 그린다(다섯 화면 전부 Astryx `SegmentedControl`) —
 *   그런데도 `.tsx` 를 수입하고 있어서 「옛 앱 UI 수입 0」 규칙에 걸렸다. 셈은 한 글자도 안 바꿨다.
 * ★ `CURVE_RANGES` 는 옛 `components/curve/controls.tsx` 의 `RANGES` 다 — 커브 섹션 둘이 쓰는
 *   **다른 램프**(MTD·QTD·5Y 가 있다)라 이름을 갈라 둔다. 둘을 합치면 어느 화면 탭이 조용히 는다.
 */

export type RangeKey = '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y'

export const RANGES: readonly {
  key: RangeKey
  label: string
  /** 영업일 환산 — 「이 창을 덤프가 실을 수 있나」를 세는 자리에만 쓴다. */
  bd: number | 'ytd'
  /** **자르는 자.** 마지막 점에서 거꾸로 센 달력일. */
  span: number | 'ytd'
}[] = [
  /* 한 주 — 영업일 5 / 달력일 7. 일별 종가로 채워진다.
     ⛔ `1D` 는 **안 둔다**: 일중 자료가 없어 종가 두 점이 되고, 위 불변식
       (`bd/span ≈ 5/7`)에 정수 해가 없다(span=1 이면 bd<1). 가진 것만 내건다. */
  {key: '5D', label: '5D', bd: 5, span: 7},
  {key: '1M', label: '1M', bd: 21, span: 31},
  {key: '3M', label: '3M', bd: 63, span: 92},
  {key: '6M', label: '6M', bd: 126, span: 183},
  {key: 'YTD', label: 'YTD', bd: 'ytd', span: 'ytd'},
  {key: '1Y', label: '1Y', bd: 250, span: 366},
  /* [OWNER 2026-11-03] 덤프 연수 = 3년. 750영업일 ≈ 1,096 달력일(3×365+1).
     아직 1년만 실은 계열에서는 `rangeFits()` 가 이 칸을 **끈다** — 지우지 않는다. */
  {key: '3Y', label: '3Y', bd: 750, span: 1096},
]

/** **기본으로 내거는 칸.** `5D` 는 램프에 있지만 기본에는 안 넣는다 — 화면이 `keys` 로 제 목록을 적는다. */
export const DEFAULT_RANGE_KEYS: readonly RangeKey[] = ['1M', '3M', '6M', 'YTD', '1Y', '3Y']

/** 커브 섹션(금리·스프레드)의 가로 범위 단추. 명세: MTD 1M QTD 3M 6M YTD 1Y 3Y 5Y. */
export const CURVE_RANGES = [
  {id: 'mtd', label: 'MTD', days: null},
  {id: '1m', label: '1M', days: 21},
  {id: 'qtd', label: 'QTD', days: null},
  {id: '3m', label: '3M', days: 63},
  {id: '6m', label: '6M', days: 126},
  {id: 'ytd', label: 'YTD', days: null},
  {id: '1y', label: '1Y', days: 252},
  {id: '3y', label: '3Y', days: 756},
  {id: '5y', label: '5Y', days: 1260},
] as const

export type CurveRangeId = (typeof CURVE_RANGES)[number]['id']

/** `v` 가 `null` 이면 **못 잰 날**이다(휴장·미수집). 0 이 아니다 — 그림은 선을 끊는다. */
export type Point = {t: string; v: number | null}

const YMD = /^\d{4}-\d{2}-\d{2}$/
const YM = /^(\d{4})-(\d{2})$/
const YYYYMM = /^(\d{4})(\d{2})$/

/**
 * 시각을 **`YYYY-MM-DD` 하나로** 만든다. 덤프가 세 꼴을 섞어 싣는다(실측):
 * `2026-11-02`(일별) · `2021-09`(월별) · `202109`(월별, 한은 통계코드 꼴).
 * 달만 있는 계열은 **그 달 1일**에 찍는다. 못 읽는 꼴은 `null` — 조용히 0 으로 만들지 않는다.
 */
export function normalizeTime(t: string): string | null {
  if (YMD.test(t)) return t
  const m1 = YM.exec(t)
  if (m1) return `${m1[1]}-${m1[2]}-01`
  const m2 = YYYYMM.exec(t)
  if (m2) return `${m2[1]}-${m2[2]}-01`
  return null
}

/** 그 계열이 **달만 있는 것**이었나. 부르는 쪽이 화면에 적는다. */
export function hasMonthlyTime(points: readonly Point[]): boolean {
  return points.some((p) => !YMD.test(p.t) && normalizeTime(p.t) != null)
}

/** 날짜에서 달력일을 뺀다. 월말·윤년을 `Date` 가 맡는다 — 손으로 세면 2월에 틀린다. */
function minusDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

/** 두 날짜 사이 달력일. */
export function daySpan(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.round((b - a) / 86_400_000)
}

/**
 * 창의 **왼쪽 끝 날짜**. 마지막 점의 날짜에서 거꾸로 센다 — 오늘이 아니다.
 * (오늘로 세면 자료가 낡은 화면에서 창이 통째로 비어 「값이 없다」로 읽힌다.)
 */
export function rangeStart(points: readonly Point[], key: RangeKey): string | null {
  if (points.length === 0) return null
  const last = normalizeTime(points[points.length - 1]?.t ?? '')
  if (last == null) return null
  const spec = RANGES.find((r) => r.key === key)
  if (!spec) return null
  if (spec.span === 'ytd') return `${last.slice(0, 4)}-01-01`
  return minusDays(last, spec.span)
}

/**
 * 창을 자른다. **날짜로** 센다(점 수가 아니다).
 *
 * `anchor` 는 창 **왼쪽 밖의 가장 가까운 점 하나**를 **늘** 같이 준다. 계단 계열(정책금리)은
 * 바뀐 날에만 점이 있어서 창의 왼쪽 절반에 관측이 없는 일이 흔하다 — 그러면 선이 창 한가운데서
 * 갑자기 시작하고 「그 전에는 자료가 없다」로 읽힌다. 끌어온 점은 **실제 관측**이고 제 날짜에 선다.
 */
export function sliceRange(
  points: readonly Point[],
  key: RangeKey,
  opts?: {anchor?: boolean},
): Point[] {
  if (points.length === 0) return []
  const from = rangeStart(points, key)
  if (from == null) return [...points]
  const inside: Point[] = []
  let before: Point | null = null
  for (const p of points) {
    const t = normalizeTime(p.t)
    if (t == null) continue
    if (t >= from) inside.push(p)
    else before = p
  }
  if (opts?.anchor && before) return [before, ...inside]
  return inside
}

/**
 * 이 자료로 **채울 수 있는** 창인가. 못 채우면 칸을 끈다.
 * ① 창 안에 값이 든 점이 둘 이상 ② 자료가 창의 8할을 **날짜로** 덮나 — 둘을 같이 묻는다.
 */
export function rangeFits(points: readonly Point[], key: RangeKey): boolean {
  const spec = RANGES.find((r) => r.key === key)
  if (!spec || points.length === 0) return false
  const from = rangeStart(points, key)
  const first = normalizeTime(points[0]?.t ?? '')
  const last = normalizeTime(points[points.length - 1]?.t ?? '')
  if (from == null || first == null || last == null) return false
  const cut = sliceRange(points, key)
  if (cut.filter((p) => p.v != null).length < 2) return false
  if (spec.span === 'ytd') return true
  return daySpan(first, last) >= spec.span * 0.8
}

/** 점 사이 **중앙 간격(일)**. 「이 계열은 일별인가 주간인가」를 화면이 말할 수 있게. */
export function medianStepDays(points: readonly Point[]): number | null {
  const ts = points.map((p) => normalizeTime(p.t)).filter((t): t is string => t != null)
  if (ts.length < 2) return null
  const gaps: number[] = []
  for (let i = 1; i < ts.length; i++) gaps.push(daySpan(ts[i - 1] as string, ts[i] as string))
  gaps.sort((a, b) => a - b)
  return gaps[Math.floor(gaps.length / 2)] ?? null
}
