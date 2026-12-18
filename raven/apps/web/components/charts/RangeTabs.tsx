'use client'

import { useMemo } from 'react'

/* 기간 고르개 — **그림의 창을 사람이 바꾼다.**
 *
 * 왜 짓나(실측 2026-11-03): 우리 39화면에서 **시간 창을 바꿀 수 있는 곳이 0** 이었다.
 * 코이핀은 모든 그림에 `MTD 1M QTD 3M 6M YTD 1Y 3Y 5Y 10Y` 가 붙는다 — 화면 하나하나가
 * 연장인 까닭의 큰 몫이 여기다. 우리는 「한 번 그리고 끝」인 보고서였다.
 *
 * ★ **가진 것만 내건다.** 눌러도 1년이 나오는 칸을 두면 화면이 거짓말을 한다 —
 *   「0 과 아직 못 잰다를 섞지 않는다」가 이 자리에도 그대로 선다. 그래서 칸은 **덤프가
 *   싣는 길이**까지만 만든다.
 *   [OWNER 2026-11-03] **덤프 연수 = 3년(약 750영업일).** 덤프 레인이 커브 이력을 그만큼
 *   싣는다 ⇒ `3Y` 칸을 더했다. **`5Y`·`10Y` 는 없다** — 오너가 3년을 골랐다.
 *   ★ 아직 250영업일만 실은 계열에서는 `rangeFits()` 가 3Y 를 **자동으로 끈다**(창의 8할을
 *     날짜로 못 채우므로). 칸을 지우는 것이 아니라 끄는 것이고, 덤프가 길어지는 날 그 칸이
 *     저절로 켜진다 — 코드를 안 고쳐도 된다.
 *
 * ★ 자료가 짧아 못 채우는 칸은 **지우지 않고 끈다**(`disabled`). 지우면 「이 그림엔 6M 이
 *   없다」가 「6M 이라는 개념이 없다」로 읽힌다.
 *
 * ── ⛔ 2026-11-03: 첫 판이 창을 «점 수»로 셌고, 그게 거짓말이었다 ─────────────
 * ★★★ 첫 판의 `sliceRange` 는 `points.slice(-21)` 이었다. 자료가 **영업일 간격**이라는
 *   전제가 숨어 있었고, 실측해 보니 그 전제가 쓰려는 계열 절반에서 깨진다:
 *     · `macro_bbg.policy` 정책금리 다섯 — **7.0일 간격**(주간). 21점 = **5개월**이다.
 *     · `KORP7DR`(한국 기준금리)·`bok.base` — **117.9일 간격**(금통위 때만). 22점 = **7년**.
 *     · `fx.reer` 실효환율 — 30.7일 간격(월간).
 *   ⇒ 「1M」을 눌러 **5개월**이나 **7년**이 나오는데 탭은 1M 이라고 적혀 있었다. 가짜 탭을
 *     안 만든다고 머리말에 적어 두고서 **가짜 창**을 만들고 있었던 것이다.
 *
 * ⇒ **창은 날짜로 센다.** `span`(달력일)을 자로 쓰고, 마지막 점의 날짜에서 거꾸로 자른다.
 *   영업일 계열에서는 결과가 전과 거의 같고(1M ≈ 21점), 주간·월간·사건 계열에서는
 *   **처음으로 맞는 수**가 나온다. `bd`(영업일 환산)는 「가진 것만 내건다」 시험이 읽는
 *   자리로만 남긴다 — 자르는 데는 쓰지 않는다.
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
  { key: '5D', label: '5D', bd: 5, span: 7 },
  { key: '1M', label: '1M', bd: 21, span: 31 },
  { key: '3M', label: '3M', bd: 63, span: 92 },
  { key: '6M', label: '6M', bd: 126, span: 183 },
  { key: 'YTD', label: 'YTD', bd: 'ytd', span: 'ytd' },
  { key: '1Y', label: '1Y', bd: 250, span: 366 },
  /* [OWNER 2026-11-03] 덤프 연수 = 3년. 750영업일 ≈ 1,096 달력일(3×365+1).
     아직 1년만 실은 계열에서는 `rangeFits()` 가 이 칸을 **끈다** — 지우지 않는다. */
  { key: '3Y', label: '3Y', bd: 750, span: 1096 },
]

/**
 * **기본으로 내거는 칸.** 2026-11-04 까지 서 있던 여섯 그대로다.
 *
 * ★ `5D` 를 램프에 더하면서도 기본에는 안 넣는다 — 넣으면 다른 레인 화면 넷의 탭이
 *   말없이 하나씩 늘어난다. 칸을 더 내걸 화면이 `keys` 로 **제 목록을 적는다.**
 */
export const DEFAULT_RANGE_KEYS: readonly RangeKey[] = [
  '1M',
  '3M',
  '6M',
  'YTD',
  '1Y',
  '3Y',
]

/** `v` 가 `null` 이면 **못 잰 날**이다(휴장·미수집). 0 이 아니다 — 그림은 선을 끊는다. */
export type Point = { t: string; v: number | null }

const YMD = /^\d{4}-\d{2}-\d{2}$/
const YM = /^(\d{4})-(\d{2})$/
const YYYYMM = /^(\d{4})(\d{2})$/

/**
 * 시각을 **`YYYY-MM-DD` 하나로** 만든다. 덤프가 세 꼴을 섞어 싣는다(실측):
 * `2026-11-02`(일별) · `2021-09`(월별) · `202109`(월별, 한은 통계코드 꼴).
 *
 * 달만 있는 계열은 **그 달 1일**에 찍는다. 날을 지어내는 것이 아니라 **달을 축에 놓는
 * 관례**이고, 그래서 부르는 쪽이 「월별 계열입니다」를 글자로 같이 적어야 한다
 * (`TimeSeries` 가 적는다). 못 읽는 꼴은 `null` — 조용히 0 으로 만들지 않는다.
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
 * 창을 자른다. **날짜로** 센다(점 수가 아니다 — 머리말 ⛔ 참조).
 *
 * `anchor` 는 창 **왼쪽 밖의 가장 가까운 점 하나**를 **늘** 같이 준다. 계단 계열(정책금리)은
 * 바뀐 날에만 점이 있어서, 창의 왼쪽 절반에 관측이 하나도 없는 일이 흔하다 — 그러면 선이
 * 창 한가운데에서 **갑자기 시작**하고, 읽는 사람은 「그 전에는 자료가 없다」로 읽는다.
 * 실제로는 **그 전 값이 그대로 이어지고 있었다**는 것을 우리가 안다(바로 앞 관측이 그 값이다).
 *   ⛔ 실측 2026-11-03: 한국 기준금리 선이 1Y 창의 **3월에서 시작**했다. 금통위가 드물어
 *     창 안 관측이 둘뿐이었기 때문이고, 「창 안에 둘 미만일 때만 끌어온다」로 둬서 안 걸렸다.
 * ★ 끌어온 점은 **지어낸 것이 아니라 실제 관측**이고 축에 제 날짜로 선다 — 그래서 그림이
 *   탭보다 왼쪽으로 넓어진다. 부르는 쪽이 **실제로 그린 구간**을 글자로 적어야 한다
 *   (`TimeSeries` 가 적는다). 적지 않으면 탭이 다시 거짓말을 한다.
 */
export function sliceRange(
  points: readonly Point[],
  key: RangeKey,
  opts?: { anchor?: boolean },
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
 *
 * 둘을 같이 묻는다:
 *   ① 창 안에 **값이 든 점이 둘** 이상인가 — 하나면 선이 아니라 점이다.
 *   ② 자료가 창의 **8할을 날짜로** 덮나 — 1년치로 「1Y」는 되지만 3개월치로는 안 된다.
 * ①만 보면 주간 계열의 1M 이 두 점으로 통과하고, ②만 보면 긴 공백이 든 창이 통과한다.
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
  // 창의 8할은 **날짜로** 차야 「그 창을 보여 줬다」고 할 수 있다.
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

export function RangeTabs({
  value,
  onChange,
  points,
  label = '기간',
  keys = DEFAULT_RANGE_KEYS,
}: {
  value: RangeKey
  onChange: (k: RangeKey) => void
  /** 칸을 켤지 끌지를 **자료가** 정한다. */
  points: readonly Point[]
  label?: string
  /** 내걸 칸 — 적은 **순서대로** 선다. 안 적으면 기본 여섯이다. */
  keys?: readonly RangeKey[]
}) {
  const shown = useMemo(
    () => keys.map((k) => RANGES.find((r) => r.key === k)).filter((r) => r != null),
    [keys],
  )
  const fits = useMemo(
    () => Object.fromEntries(RANGES.map((r) => [r.key, rangeFits(points, r.key)])),
    [points],
  )

  return (
    <div
      role="tablist"
      aria-label={label}
      /* ★ 높이는 **칩 토큰**이다 — 2026-11-12 까지 `--row-colhead`(표 머리 40px)를 쓰고
         있었고 그래서 그림 위 줄이 40px 로 섰다(`globals.css` `--row-chip` 주석). */
      className="rounded-control flex shrink-0 items-center border border-[var(--color-hairline)]"
      style={{ height: 'var(--row-chip)' }}
    >
      {shown.map((r) => {
        const on = r.key === value
        const usable = fits[r.key]
        return (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={on}
            disabled={!usable}
            onClick={() => usable && onChange(r.key)}
            /* 명세 §2 — 글자 12 · 줄높이 1 · 좌우 10. 줄높이를 1 로 **못박는** 까닭:
               `--text-body` 는 line-height 15px 를 같이 들고 오는데, 28px 칸에서 그
               15px 가 세로 가운데 맞춤을 흔든다(칸마다 1px 씩 달라 보인다). */
            style={{ lineHeight: 1, paddingInline: 'var(--chip-pad-x)' }}
            className={[
              'text-body flex h-full items-center whitespace-nowrap',
              on
                ? 'bg-[var(--color-accent-wash)] text-[var(--color-accent)]'
                : usable
                  ? 'text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]'
                  : 'text-[var(--color-fg-muted)] opacity-40',
            ].join(' ')}
          >
            {r.label}
          </button>
        )
      })}
    </div>
  )
}
