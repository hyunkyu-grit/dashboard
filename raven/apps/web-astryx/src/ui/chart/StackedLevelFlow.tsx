'use client'

import {VStack} from '@astryxdesign/core/VStack'
import {CHART_H} from './constants'
import {ChartLegend, SeriesChart} from './SeriesChart'

/* **수준 선 + 발산 막대**, 두 칸 한 그림 — 수급의 두 아래칸이 같은 자다 (2026-11-20).
 *
 * ── 왜 한 부품인가 ──────────────────────────────────────────────────────────
 * 「크레딧 스프레드(bp) 위 · 일별 순매수(억원) 아래」와 「대차잔량 위 · Δ잔량 아래」는
 * **같은 그림**이다: 위는 수준의 선, 아래는 0 을 가운데 둔 막대, 가로축과 십자선은 하나.
 * 두 자리에 따로 짜면 한쪽이 갈린다(이 리포가 되풀이한 병).
 *
 * ── 왜 두 «칸»인가 (한 축에 뭉개지 않는다) ──────────────────────────────────
 * 수준과 흐름은 단위도 자릿수도 다르다. 한 칸에 두 축을 세우면(`axis: 'left'`) 둘이
 * 같은 높이에서 교차해 **없던 인과가 보인다**. 칸을 쌓으면 축이 칸마다라 그 거짓이 없고,
 * lightweight-charts 5.2.1 은 한 그림 그릇 안의 칸들이 **시간축과 십자선을 나눠 쓴다** —
 * 그릇을 둘 만들어 십자선을 손으로 맞출 까닭이 없다.
 *
 * ★ 막대 칸은 **0 을 반드시 품는다**(`zeroBase`) — 품지 않으면 전부 음수인 구간에서
 *   0 선이 화면 밖으로 나가 음수가 큰 양수로 읽힌다(`./domain` 머리말).
 */

/** 위·아래 칸의 키 비율 — 수준이 조금 넓다(읽는 것은 위 칸의 모양이다). */
const PANES: readonly number[] = [0.62, 0.38]

export function StackedLevelFlow({
  dates,
  level,
  bars,
  digits = 1,
  height = CHART_H,
  label,
  tipExtra,
  zones,
}: {
  dates: readonly string[]
  /** 위 칸 — **수준**의 선(스프레드 bp · 잔량 억원). */
  level: {id: string; label: string; values: readonly (number | null)[]}
  /** 아래 칸 — 0 을 가운데 둔 **발산 막대**(일별 순매수 · Δ잔량). */
  bars: {id: string; label: string; values: readonly (number | null)[]}
  digits?: number
  height?: number | 'fill'
  /** `aria-label` — **값 명세가 이 글자를 센다.** */
  label: string
  /** 말풍선에 더할 **그리지 않은 내역**(날짜 → 줄들). */
  tipExtra?: (at: string) => readonly {name: string; value: string}[]
  /**
   * **국면 세로 띠** [OWNER 2026-12-02 2.2]. `dates` 와 같은 길이이고 `null` 인 날은
   * 안 칠한다. 규칙은 부르는 쪽(`lib/flowmonitor.ts::regimeBands`)이 정한다 —
   * **대차는 `invert` 로 뒤집어서** 넘긴다(잔량이 늘면 매도 우위).
   */
  zones?: readonly ('buy' | 'sell' | null)[] | null
}) {
  return (
    <VStack gap={2} height={height === 'fill' ? '100%' : undefined}>
      <ChartLegend series={[level, bars]} />
      <SeriesChart
        dates={dates}
        zones={zones ?? null}
        series={[
          {id: level.id, label: level.label, values: level.values, pane: 0},
          //   ★ [OWNER 2.2] 「Daily bars one neutral gray」 — 위 칸의 수준 선만 계열색이다.
          {id: bars.id, label: bars.label, values: bars.values, kind: 'bars', neutral: true, pane: 1},
        ]}
        digits={digits}
        height={height}
        paneRatio={PANES}
        zeroBase
        label={label}
        tipExtra={tipExtra}
      />
    </VStack>
  )
}
