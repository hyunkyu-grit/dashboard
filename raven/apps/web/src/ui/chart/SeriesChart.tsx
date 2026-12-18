'use client'

/* 시계열 그림 — **엔진은 lightweight-charts, 둘레는 Astryx.**
 *
 * [OWNER 2026-11-16] 「lightweight-charts remains the chart engine for every time-series
 * chart. Astryx alignment goes through useTheme().token() … re-applied when mode changes.
 * Legends, headers and tooltips around the canvas are Astryx components.」
 * [OWNER 2026-11-09] 「차팅은 Chart by TradingView 로 전부 교체, **이걸로 고정**」 — 같은 줄이다.
 *
 * ── 캔버스는 CSS 변수를 못 읽는다 ───────────────────────────────────────────
 * 그래서 `useTheme().token('--color-...')` 로 **값을 풀어** 넣고, `mode` 가 바뀌면
 * effect 가 다시 돈다(`mode` 가 의존성에 있다). 옛 층은 `readTokens()` 가 제 변수
 * (`--color-series-*`)를 풀었다 — 이제 **Astryx 토큰 한 벌**이다.
 *
 * ── 기본값과 싸우지 않고 «갈아 끼운다» (2026-11-03 에 LWC 를 한 번 뺀 까닭 넷) ──
 *   ① 긴 단위가 축 꼬리로 붙어 눈금이 폭 160px → `localization.priceFormatter` 를
 *      **우리 `lib/format::level`** 로 짓는다. 단위는 축에 안 붙인다(패널이 적는다).
 *   ② 한국어 로캘 x축이 `일/2026년/3월/11` 로 섞임 → `tickMarkFormatter` 를 **우리가** 짓는다.
 *   ③ 양 끝 라벨 잘림 → `fixLeftEdge`·`fixRightEdge` + `rightOffset`(공유 상수).
 *   ④ 가로 격자가 거의 안 보임 → 격자 색을 **테마 토큰**에서 준다.
 * 이 넷은 옛 `components/charts/TimeSeries.tsx` 가 이미 푼 것이고 **설정을 그대로 옮겼다** —
 * 안 옮기면 같은 자리에서 또 진다.
 *
 * ⛔ **Recharts 를 여기 쓰지 않는다.** 시간축 그림은 LWC 다(오너 규칙). Recharts 는
 *   시간축이 아닌 그림(테너 단면 커브·순위 막대·범주)만이고 자리는 `src/ui/chart/nontime/`.
 */

import { Button } from '@astryxdesign/core/Button'
import { HStack, StackItem } from '@astryxdesign/core/Layout'
import { Text } from '@astryxdesign/core/Text'
import { useTheme } from '@astryxdesign/core/theme'
import {
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type Time,
  createChart,
} from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import { level } from '@/lib/format'
import { seriesToken } from '../finance/semantics'
import { AXIS_FONT, AXIS_MARGINS, CHART_H, LINE_TYPE_SIMPLE, RIGHT_OFFSET } from './constants'

export type ChartSeries = {
  id: string
  label: string
  /** `dates` 와 **같은 길이**. `null` 은 그 날 못 잰 것이다. */
  values: readonly (number | null)[]
}

export function SeriesChart({
  dates,
  series,
  digits = 3,
  height = CHART_H,
  label,
  times,
  xLabels,
  band,
}: {
  /** `YYYY-MM-DD`. 그린 구간만 넘긴다(기간 토글은 부르는 쪽이 자른다). */
  dates: readonly string[]
  series: readonly ChartSeries[]
  /** 값축 소수 자리. 금리 3 · bp 1 — `lib/format::level` 이 짓는다. */
  digits?: number
  /** `'fill'` 이면 패널 몸통이 남긴 높이를 다 쓴다(부모가 flex column 이어야 한다). */
  height?: number | 'fill'
  /** `aria-label` — **값 명세가 이 글자를 센다**(칸 수가 여기 적힌다). */
  label: string
  /**
   * ★★★ 가로축이 **시간이 아닌** 그림(테너 단면 커브)의 자리.
   *
   * LWC 의 시간축은 **자리를 받아 주는 그릇**일 뿐이고 날짜의 뜻은 안 쓴다 —
   * 옛 `components/charts/CurveChart.tsx` 가 같은 길을 쓰고 그 까닭을 적어 뒀다:
   * `createYieldCurveChart` 는 가로축이 **개월 선형**이라 오너가 고른 **로그 간격**
   * ([OWNER 2026-11-09])을 못 싣는다.
   * ⇒ 자리는 여기로 받고 축 글자는 `xLabels` 가 되돌린다.
   * ⚠ `times` 를 주면 `dates` 는 **안 쓴다**(둘 다 주면 `times` 가 이긴다).
   */
  times?: readonly number[]
  /** `times`(또는 `dates`)와 **같은 길이**의 눈금 글자. 주면 날짜 서식 대신 이것이 선다. */
  xLabels?: readonly string[]
  /**
   * 분포 띠 — P10 · 중앙값 · P90(또는 P25·P50·P75).
   *
   * ⚠ **채운 띠가 아니라 가는 선 셋**이다. LWC 에는 두 계열 **사이를 채우는** 계열이 없고
   *   (`AreaSeries` 는 0 선까지 채운다), 억지로 만들면 겹친 두 영역의 색이 섞여 값이
   *   안 읽힌다. ⇒ 값은 그대로, 모양만 바뀐다(축 B). 패널 아래 한 줄이 그 사실을 적는다.
   * ★ 띠는 **계열색을 안 쓴다** — 자료가 아니라 **배경**이라 중립 잉크다. 범례에도 안 선다.
   */
  band?: { lo: readonly (number | null)[]; mid: readonly (number | null)[]; hi: readonly (number | null)[] } | null
}) {
  const box = useRef<HTMLDivElement | null>(null)
  const chart = useRef<IChartApi | null>(null)
  const { mode, token } = useTheme()

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ink = token('--color-border')
    const text = token('--color-text-secondary')
    const axis = token('--color-border-emphasized')

    //   400일이 넘으면 `YY-MM`, 아니면 `MM-DD` — **축 전체가 한 서식**이다(감사 M8).
    const longSpan =
      !times &&
      dates.length > 1 &&
      Date.parse(dates[dates.length - 1] as string) - Date.parse(dates[0] as string) > 400 * 864e5
    /*  눈금 글자 지도 — 자리(수 또는 ISO 날짜) → 적을 글자. 주지 않으면 날짜 서식이 선다. */
    const tickText = new Map<string | number, string>()
    if (xLabels) {
      const xs: readonly (string | number)[] = times ?? dates
      xs.forEach((x, i) => {
        const t = xLabels[i]
        if (t) tickText.set(x, t)
      })
    }

    const c: IChartApi = createChart(el, {
      autoSize: true,
      layout: {
        background: { color: 'transparent' },
        textColor: text,
        fontSize: AXIS_FONT,
        attributionLogo: false, // 자리를 먹는다. 표기는 패널 출처 줄이 글자로 한다
      },
      grid: {
        horzLines: { color: ink, style: LineStyle.Solid },
        vertLines: { color: ink, style: LineStyle.Solid },
      },
      rightPriceScale: { borderColor: axis, scaleMargins: AXIS_MARGINS },
      leftPriceScale: { visible: false },
      localization: {
        //   ① 축 꼬리에 단위를 안 붙인다 — 단위는 패널 머리가 적는다.
        priceFormatter: (v: number) => level(v, digits),
      },
      timeScale: {
        borderColor: axis,
        fixLeftEdge: true,
        fixRightEdge: true,
        rightOffset: RIGHT_OFFSET,
        //   ② 로캘에 안 맡긴다.
        tickMarkFormatter: (time: Time) => {
          const hit = tickText.get(time as unknown as string | number)
          if (hit !== undefined) return hit
          const d = typeof time === 'string' ? time : ''
          return d ? (longSpan ? `${d.slice(2, 4)}-${d.slice(5, 7)}` : d.slice(5)) : ''
        },
      },
    })
    chart.current = c

    series.forEach((s, i) => {
      const line: ISeriesApi<'Line'> = c.addSeries(LineSeries, {
        color: token(seriesToken(i)),
        lineWidth: 2,
        //   ⛔ 직선 · 애니메이션 없음(브리프). 점 표시도 끈다 — 250점에 점이 서면 선이 안 보인다.
        lineType: LINE_TYPE_SIMPLE,
        pointMarkersVisible: false,
        lastValueVisible: true,
        priceLineVisible: false,
      })
      line.setData(
        s.values
          .map((v, j) => ({ time: (times ? times[j] : dates[j]) as Time, value: v }))
          .filter((p): p is { time: Time; value: number } => p.value != null && p.time != null),
      )
    })
    if (band) {
      const ink = token('--color-border-emphasized')
      const at = (j: number) => (times ? times[j] : dates[j]) as Time
      for (const [key, width] of [['lo', 1], ['mid', 2], ['hi', 1]] as const) {
        const vals = band[key]
        const line = c.addSeries(LineSeries, {
          color: ink,
          lineWidth: width as 1 | 2,
          lineType: LINE_TYPE_SIMPLE,
          pointMarkersVisible: false,
          lastValueVisible: false,
          priceLineVisible: false,
          crosshairMarkerVisible: false,
        })
        line.setData(
          vals
            .map((v, j) => ({ time: at(j), value: v }))
            .filter((pt): pt is { time: Time; value: number } => pt.value != null && pt.time != null),
        )
      }
    }
    c.timeScale().fitContent()

    return () => {
      c.remove()
      chart.current = null
    }
    //   `mode` 가 바뀌면 색을 **다시 입힌다** — 토큰 값이 모드마다 다르다.
  }, [dates, times, xLabels, series, band, digits, mode, token])

  /*  ⚠ **여기만 날 `div` 다.** LWC 가 이 원소를 제 것으로 삼아 캔버스를 그 안에 넣으므로
      Astryx 부품을 끼우면 부품의 상자가 캔버스와 싸운다. 그리고 이 원소가
      `role="img"` + `aria-label` 를 들고 있어 **값 명세의 그림 손잡이**다(0단계 §0.1 —
      헤드리스에서 `canvas` 가 안 서기 때문에 손잡이가 이 쪽이어야 한다). */
  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      style={
        height === 'fill'
          ? { flex: '1 1 0', minHeight: 160, width: '100%' }
          : { height, width: '100%' }
      }
    />
  )
}

/** 범례 — **Astryx 부품으로** 짓는다. 캔버스 밖이라 CSS 변수를 그대로 쓸 수 있다. */
export function ChartLegend({
  series,
  onRemove,
}: {
  series: readonly { id: string; label: string; last?: string }[]
  onRemove?: (id: string) => void
}) {
  return (
    <HStack gap={3} vAlign="center" wrap="wrap">
      {series.map((s, i) => (
        <HStack key={s.id} gap={1} vAlign="center">
          <StackItem
            aria-hidden
            style={{
              width: 8,
              height: 2,
              background: `var(${seriesToken(i)})`,
            }}
          />
          <Text type="supporting">{s.label}</Text>
          {s.last && (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {s.last}
            </Text>
          )}
          {onRemove && (
            /*  옛 판 `SeriesChip` 의 × 자리 — **조작부라 축 A 다**(값 명세가 이름표를 센다).
                ⚠ `width` 를 주지 않는다 — Button 은 좁은 줄에서 이름표를 **말줄임**한다. */
            <Button
              label={`${s.label} 빼기`}
              isIconOnly
              icon={<Text type="supporting">×</Text>}
              variant="ghost"
              size="sm"
              onClick={() => onRemove(s.id)}
            />
          )}
        </HStack>
      ))}
    </HStack>
  )
}
