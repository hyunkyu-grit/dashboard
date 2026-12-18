import { type Reading, resolve, type SourceReader } from '@/lib/data'
import { CURVE_HIST_SOURCE, readCurveHist } from './_data'

/* 커브 화면의 **값 입구 하나** — 화면이 보는 모든 수가 여기를 지난다.
 *
 * [OWNER 2026-11-05 결정 ①] 「화면도 원시형도 셈 모듈을 **직접 import 하지 않는다**.
 * 값은 **오직 한 함수**를 통해 받는다(`lib/data.ts`).」 이 파일은 그 함수에게
 * **덤프를 어떻게 읽는지**만 알려 주는 얇은 껍데기다 — 소수·상태·되돌아감의 판단은
 * 전부 `resolve` 와 레지스트리의 것이다.
 *
 * ★ 수직 조각이 이 자리에서 **구멍 하나를 찾았다**: 화면은 `1 2 3 5 10 20 30 50` 을
 *   그리는데 레지스트리에 **20·30·50년이 없었다**(62계열 목록만 보면 다 있는 것처럼
 *   보였다). 넓게 깔아 둔 것이 **실제로 닿는지**는 한 화면을 끝까지 꿰어야 안다.
 *
 * ⚠ **테너 글자를 계열 id 로 지어내지 않는다.** `'1Y' → 'ktb-1y'` 같은 규칙을 코드에
 *   박으면 덤프가 `1.5Y` 를 들고 오는 날 **조용히 아무 계열도 못 찾는다**(그리고 화면은
 *   `-` 로 완벽하게 조용하다 — 이 리포에서 가장 비싼 고장 모양이다). 표를 **적어 두고**
 *   없는 테너는 **즉시 던진다**.
 */

export { CURVE_HIST_SOURCE }

/** 덤프의 테너 글자 → 레지스트리 계열 id. **적어 둔다**(지어내지 않는다). */
const TENOR_TO_ID: Record<string, string> = {
  '1Y': 'ktb-1y',
  '2Y': 'ktb-2y',
  '3Y': 'ktb-3y',
  '5Y': 'ktb-5y',
  '10Y': 'ktb-10y',
  '20Y': 'ktb-20y',
  '30Y': 'ktb-30y',
  '50Y': 'ktb-50y',
}

export function seriesIdOf(tenor: string): string {
  const id = TENOR_TO_ID[tenor]
  if (!id) {
    /*  조용히 `-` 로 떨어지지 않는다. 덤프가 모르는 테너를 들고 오면 그것은
        **우리가 모르는 사실**이고, 화면이 아니라 레지스트리가 답할 일이다. */
    throw new Error(`커브: 테너 ${tenor} 에 맞는 계열이 레지스트리에 없다 — 먼저 등록하라`)
  }
  return id
}

/** 한 커브(겹쳐 보는 한 줄)가 화면에 내는 것. */
export type CurveLine = {
  id: string
  label: string
  /** 덤프가 **실제로 쓴** 영업일. 휴장이면 앞으로 당긴 날이다. */
  used: string
  /** 테너 순서대로의 읽은 것 — 값·소수·상태가 한 벌로 들어 있다. */
  readings: Reading[]
}

/** 테너 하나의 1년 범위 — 덤프(`range1y`)가 셈한 것. `pct` 는 min-max 안의 자리(%). */
export type TenorRange = { min: number; max: number; pct: number | null }

export type CurveScreen = {
  tenors: string[]
  dates: string[]
  /** 오늘 · 1주 전 · 1개월 전 · 3개월 전 — 그림의 range-dot 과 표의 줄이 **같은 넷**이다. */
  lines: CurveLine[]
  /** 테너마다 1년 최소~최대와 오늘의 자리. 못 재면 `null`. */
  ranges: (TenorRange | null)[]
  /** 그림·표의 기준일 — 오늘 줄이 실제로 쓴 영업일. */
  asof: string
  /** 화면에 안 적는 원천 글자(표·날짜 수) — ⓘ 로 간다. */
  info: string
}

/** 「3개월 전」 — 덤프 overlays 에는 없어 날짜축에서 **63영업일 전**을 집는다(`CurveRows` 의 수와 같다). */
const Q1_ROWS = 63
/** 그림에 세우는 겹침 — **1년 전 선은 뺐다**(FIX_SPEC §4.1 · 1년은 범위 막대가 말한다). */
const DRAWN = ['now', 'w1', 'm1'] as const

/**
 * 커브 화면이 쓰는 것 전부. 못 읽으면 `null` — **까닭을 지어내지 않는다**.
 *
 * `today` 는 신선도를 세는 기준이다. 덤프의 `generated` 를 쓴다 — 벽시계를 쓰면
 * 같은 덤프가 **자정을 넘기며** 갑자기 묵은 것이 되고, 그건 자료가 아니라 시계의 말이다.
 */
export function readCurveScreen(): CurveScreen | null {
  const d = readCurveHist()
  if (!d) return null
  const g = d.govt
  const tenors = g.tenors.map((t) => t.id)
  const today = (d.generated ?? '').slice(0, 10)

  const line = (id: string, label: string, used: string, points: readonly (number | null)[]): CurveLine => ({
    id,
    label,
    used,
    readings: tenors.map((tn, i) => {
      /*  이 커브 줄의 **그 테너 값**을 주는 읽개. `asof` 는 덤프가 쓴 영업일이다 —
          값이 `null` 인데 `asof` 가 있으면 **「그 날 그 테너를 못 쟀다」**는 답이고,
          `resolve` 는 그것을 뒤 원천으로 넘기지 않는다(그게 규약이다). */
      const read: SourceReader = (name) =>
        name === 'curve_hist.json' ? { value: points[i] ?? null, asof: used } : null
      return resolve(seriesIdOf(tn), read, { today })
    }),
  })

  const lines: CurveLine[] = g.overlays
    .filter((o) => (DRAWN as readonly string[]).includes(o.id))
    .map((o) => line(o.id, o.label, o.used, o.points))
  const qi = g.dates.length - 1 - Q1_ROWS
  const qDate = g.dates[qi]
  if (qi >= 0 && qDate) lines.push(line('q1', '3개월 전', qDate, g.tenors.map((t) => t.values?.[qi] ?? null)))

  return {
    tenors,
    dates: g.dates,
    lines,
    ranges: g.tenors.map((t) => (t.range1y ? { min: t.range1y.min, max: t.range1y.max, pct: t.range1y.pct } : null)),
    asof: g.overlays.find((o) => o.id === 'now')?.used ?? today,
    info: `${g.table} · ${g.dates.length}영업일 · 테너 ${tenors.length}개 · 1년 범위는 덤프의 range1y(min-max 자리)`,
  }
}
