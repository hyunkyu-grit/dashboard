'use client'

/* 테너 단면 커브 — **가로축이 시간이 아니라 만기**다.
 *
 * [OWNER 2026-11-16] 「Recharts is allowed ONLY for non-time-axis charts that
 * lightweight-charts cannot draw (tenor cross-section curves …).」
 *
 * ★★★ **그런데 LWC 가 그릴 수 있다 — 이 리포가 이미 그렇게 그리고 있었다.**
 *   옛 `components/charts/CurveChart.tsx` 가 같은 그림을 LWC 로 그리고 그 까닭을
 *   머리에 적어 뒀다: `createYieldCurveChart` 는 가로축이 **개월 선형**이라 오너가 고른
 *   **로그 간격**([OWNER 2026-11-09] 「로그스케일 사용하는 방향성으로」)을 못 싣는다
 *   ⇒ 일반 `createChart` 에 **자리를 수로 실어** 보내고 축 글자를 테너로 되돌린다.
 *   ⇒ Recharts 를 들일 까닭이 **여기서는 없다.** 라이브러리를 하나 덜 들이고,
 *     커브 간격 셈(`curveAxis`)도 **한 자리**에 남는다(두 벌이 되면 어느 날 갈린다).
 *   되돌릴 결정이면 `docs/rebuild/DECISIONS.md` 의 그 줄을 보라.
 */

import { curveAxis } from '@/components/charts/curveAxis'
import { type ChartSeries, SeriesChart } from './SeriesChart'
import { CHART_H } from './constants'

/** 자리(로그)를 LWC 시간축이 받아 주는 **수**로 바꾼다. 날짜는 **뜻이 없다**. */
const DAY = 86_400

export function CurveSectionChart({
  tenors,
  series,
  digits = 1,
  height = CHART_H,
  label,
  band,
}: {
  /** `3M` · `1Y` · `10Y` … 축 글자이자 자리의 재료. */
  tenors: readonly string[]
  /** 값은 `tenors` 와 **같은 길이**. */
  series: readonly ChartSeries[]
  digits?: number
  height?: number | 'fill'
  label: string
  /** 분포 띠(P10·중앙값·P90) — `SeriesChart` 로 그대로 넘긴다. */
  band?: {
    lo: readonly (number | null)[]
    mid: readonly (number | null)[]
    hi: readonly (number | null)[]
  } | null
}) {
  const { pos } = curveAxis(tenors)
  /*  못 읽은 테너는 자리가 `null` 이고 그 칸은 **그림이 건너뛴다** — 지어낸 자리에
      점을 찍으면 커브 모양이 거짓이 된다. */
  const times = pos.map((x) => (x == null ? Number.NaN : Math.round(x * 1000) * DAY))
  return (
    <SeriesChart
      dates={[]}
      times={times}
      xLabels={tenors}
      series={series}
      digits={digits}
      height={height}
      label={label}
      band={band}
    />
  )
}
