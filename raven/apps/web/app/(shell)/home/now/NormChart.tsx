'use client'

import { useMemo } from 'react'
import { ChartKey } from '@/components/charts/ChartKey'
import { seriesPalette } from '@/components/charts/theme'
import { TimeSeries, type Series } from '@/components/charts/TimeSeries'
import { useChartTheme } from '@/components/charts/useChartTheme'
import type { FiccRow } from '@/lib/home'
import type { RangeKey } from '@/components/charts/RangeTabs'
import { normAxes, normUnitOf, rebase, type NativeUnit } from '@/lib/homefi'

/* 정규화 그림 — 코이핀 `082311` 의 `Normalized Performance` 자리.
 *
 * ── 무엇이 다른가 ────────────────────────────────────────────────────────────
 * 저쪽은 주식이라 **전부 % 누적수익률**이고 축이 하나다. 우리는 한 그림에 금리(bp)와
 * 환율·유가(%)가 같이 올라온다 ⇒ **축이 둘**이다. 한 축에 뭉개면 「3bp 올랐다」와
 * 「3% 올랐다」가 같은 높이에 서서 그림이 거짓말을 한다.
 *
 * ── 정규화는 **단위가 정한다** ───────────────────────────────────────────────
 * 사용자가 고르는 설정이 아니다(`lib/homefi.ts::rebase` 머리 참조):
 *   금리·스프레드 → 창 첫날 대비 **bp** · 가격·환율 → 창 첫날 대비 **%**
 * 「수익률을 % 로 정규화」는 뜻이 없는 수이고(수준이지 수익률이 아니다), 거꾸로도 같다.
 *
 * ★ 눕히는 일은 **창을 자른 뒤** 일어난다 — `Series.rebase` 를 `TimeSeries` 가 그 자리에서
 *   부른다. 미리 눕혀 놓고 자르면 1M 을 눌러도 선이 0 에서 출발하지 않는다.
 */

/**
 * 홈이 내거는 기간 칸. 명세는 `1D 5D 1M 3M 6M YTD 1Y 3Y 5Y 10Y` 열이고 **일곱만** 선다:
 *   ⛔ `1D`      — 일중 자료가 없다(전부 종가). 그 칸은 종가 두 점이다
 *   ⛔ `5Y·10Y`  — 덤프 연수가 **3년**이다[OWNER 2026-11-03]. 눌러도 3년이 나오는
 *                 칸은 화면이 하는 거짓말이고, `RangeTabs.test.ts` 의 「가진 것만
 *                 내건다」가 그 못을 박아 뒀다
 * ★ 덤프가 길어지는 날 이 줄에 한 칸을 더하면 된다 — 그때 그 시험이 먼저 말한다.
 */
const HOME_RANGES: readonly RangeKey[] = ['5D', '1M', '3M', '6M', 'YTD', '1Y', '3Y']

/** 축 이름. 「무엇의 bp 인가」를 축이 말한다 — 꼬리(`bp`·`%`)만으로는 기준을 모른다. */
const AXIS_NAME: Record<string, string> = { bp: '첫날 대비 bp', '%': '첫날 대비 %' }

export function NormChart({
  rows,
  calendars,
  onDrop,
}: {
  /** 켜진 줄 — 표의 체크박스가 고른다. 계열이 있는 줄만 들어온다. */
  rows: readonly FiccRow[]
  calendars: Record<string, string[]>
  /** 칩의 × — 그 줄의 체크를 끈다. */
  onDrop: (id: string) => void
}) {
  const t = useChartTheme()

  const series = useMemo<Series[]>(
    () =>
      rows.map((r) => {
        const w = r.series as NonNullable<FiccRow['series']>
        const dates = calendars[w.cal] ?? []
        const native = w.native as NativeUnit
        return {
          id: r.id,
          /* 표에서 짧은 이름(`3Y`)은 묶음 머리가 뜻을 들고 있다 — 그림에는 그 머리가 없으므로
             줄이 들고 온 **그림용 이름**을 쓴다(`FiccRow.chartLabel`). */
          label: r.chartLabel ?? r.label,
          unit: normUnitOf(native),
          points: dates.map((d, i) => ({ t: d, v: w.v[i] ?? null })),
          rebase: (pts) => rebase(pts, native),
        }
      }),
    [rows, calendars],
  )

  /* 축은 **쓰인 단위가** 정한다. 하나면 하나, 섞이면 왼쪽 bp · 오른쪽 %. */
  const axes = useMemo(
    () =>
      normAxes(rows.map((r) => (r.series as NonNullable<FiccRow['series']>).native)).map((u) => ({
        unit: u,
        name: AXIS_NAME[u] ?? u,
      })),
    [rows],
  )

  const palette = t ? seriesPalette(t, series.length) : []
  const items = series.map((s, i) => ({ id: s.id, name: s.label, color: palette[i] ?? '' }))

  if (series.length === 0) {
    /* 건조하게 — 명사로 끝낸다. 체크를 전부 끄면 여기로 온다. */
    return <p className="text-label text-[var(--color-fg-muted)]">계열 0 — 표의 체크박스로 고름</p>
  }

  return (
    <TimeSeries
      series={series}
      height="fill"
      initial="1Y"
      axes={axes}
      ranges={HOME_RANGES}
      legend={<ChartKey items={items} hidden={EMPTY} onToggle={onDrop} wrap />}
    />
  )
}

/** 칩은 **고르개가 아니라 지우개**다 — 켜진 것만 서므로 꺼진 집합은 늘 비어 있다. */
const EMPTY: ReadonlySet<string> = new Set<string>()
