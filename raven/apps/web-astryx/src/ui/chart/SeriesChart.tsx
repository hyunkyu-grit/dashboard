'use client'

/* ★ **`apps/web/src/ui` 에서 가져온 사본 (2026-11-16).** 새 앱이 제 키트를 가진다 —
 *   옛 앱은 `:3177` 로 돌고 있어서 거기서 고치면 쓰는 사람 화면이 같이 바뀐다.
 *   가져온 뒤의 수정은 **여기서만** 한다(옛 사본은 그날로 얼어붙는다). */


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

import * as stylex from '@stylexjs/stylex'
import { Button } from '@astryxdesign/core/Button'
import { HStack, VStack } from '@astryxdesign/core/Layout'
import { Text } from '@astryxdesign/core/Text'
import { useTheme } from '@astryxdesign/core/theme'
import {
  HistogramSeries,
  type IChartApi,
  type MouseEventParams,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type Time,
  createChart,
} from 'lightweight-charts'

import {BandSeries} from './bandSeries'
import {ZoneSeries, type ZoneKind} from './zoneSeries'
import { useEffect, useRef, useState } from 'react'
import { signed } from '@/lib/format'
import { seriesColorName, seriesToken } from '../finance/semantics'
//   폭 자는 **표가 쓰는 그 자**다(`cols.ts`) — 두 벌로 재면 어긋난다.
import { textW } from '../data/cols'
import { SeriesDot } from './swatch'
import { zeroDomain } from './domain'
import { TipBox, TipRow } from './ChartTip'
import {
  AXIS_FONT,
  AXIS_MARGINS,
  CHART_H,
  LINE_TYPE_SIMPLE,
  LINE_TYPE_STEP,
  RIGHT_OFFSET,
} from './constants'

export type ChartSeries = {
  id: string
  label: string
  /** `dates` 와 **같은 길이**. `null` 은 그 날 못 잰 것이다. */
  values: readonly (number | null)[]
  /**
   * `'bars'` 면 **막대**로 그린다(일별 순매수 따위 — 하루가 한 수라 선이 거짓말을 한다).
   * 기본은 선이다.
   */
  /**
   * `'bars'` 면 막대, **`'step'` 이면 계단**(값이 바뀐 날에만 점이 있는 계열 —
   * 정책금리·기준금리). 기본은 선이다.
   */
  kind?: 'line' | 'bars' | 'step'
  /**
   * **중립 잉크로 그린다** — 계열색 차례를 안 받는다.
   *
   * [OWNER 2026-12-02 2.2] 「**Daily bars one neutral gray.**」 일별 막대는 **누적 선과
   * 같은 수의 다른 보기**라 제 색을 가지면 「다섯째 계열」로 읽힌다. 뜻은 **칸의 자리**
   * (아래 칸 = 일별)가 이미 지고 있다.
   * ★ **안 주면 지금까지와 똑같다** — 색 차례도 그대로다(`seriesToken(i)` 의 `i` 는
   *   계열의 자리이지 색의 소비 수가 아니다).
   */
  neutral?: boolean
  /**
   * `'right'`(기본) 또는 `'left'` — **단위가 둘인 그림**의 둘째 축.
   * ⚠ 한 축에 뭉개면 「3bp」와 「3,000억」이 같은 높이에 서서 그림이 거짓말을 한다.
   */
  axis?: 'left' | 'right'
  /**
   * 어느 **칸**(LWC pane)에 그리나. 기본 `0` — 주지 않으면 지금까지와 똑같이 한 칸이다.
   *
   * ★★★ 칸을 쌓는 것은 **그림을 둘로 쪼개는 것이 아니다** — 한 `IChartApi` 안의 여러 칸은
   *   시간축과 **십자선을 저절로 나눠 쓴다**(`subscribeCrosshairMove` 의 `seriesData` 가
   *   칸을 넘어 다 담긴다). 그림 그릇을 둘 만들어 십자선을 손으로 맞추면 그 둘이 갈리는
   *   날이 온다(lightweight-charts 5.2.1).
   * ★ 칸마다 **제 값축**이라 「수준(bp)」과 「흐름(억원)」을 한 축에 뭉개지 않는다 —
   *   두 축을 한 칸에 세우는 것(`axis: 'left'`)과 **다른 길**이다.
   */
  pane?: number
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
  fill,
  zones,
  rules,
  zeroBase,
  paneRatio,
  tipExtra,
  gapText,
}: {
  /** `YYYY-MM-DD`. 그린 구간만 넘긴다(기간 토글은 부르는 쪽이 자른다). */
  dates: readonly string[]
  /**
   * 값이 **없는 날**에 말풍선이 그 계열 자리에 적을 글자 — 예: `'자료 없음'`
   * [OWNER 2026-12-02 항목 4].
   *
   * ★ **안 주면 지금까지와 같다**: 값 없는 계열은 말풍선에서 그냥 빠진다. 주는 쪽만
   *   바뀌므로 다른 화면의 글자는 한 자도 안 움직인다.
   * ⚠ 쓰는 자리는 **원천이 그 테너를 아예 안 주는 줄이 섞여 있는 그림**이다. 그런 그림에서
   *   선이 끊기면 「0 이다」와 「못 쟀다」가 구별이 안 된다 — 날짜는 말풍선 머리가 이미 적고,
   *   이 글자가 **무엇이 없는지**를 적는다.
   */
  gapText?: string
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
   * ★★★ **회색 지대 + 중앙선**이다 (2026-11-30 · R-2). 앞 판은 「채운 띠가 아니라 가는
   *   선 셋」이었고 까닭이 「LWC 에 사이를 채우는 계열이 없다」였는데 — **결론이 낡았다**
   *   (5.2.1 의 `addCustomSeries`). 이제 `lo`~`hi` 를 **면**으로 칠하고 `mid` 만 선으로
   *   남긴다. 아래 `fill` 과 **같은 부품**(`./bandSeries`)을 쓴다.
   * ⇒ **lo·hi 선은 안 긋는다** — 면의 가장자리가 그 자리를 말한다. 선을 같이 두면
   *   「선 다섯 중 어느 둘이 값인가」가 다시 흐려진다(2026-11-23 에 그 사고가 있었다).
   * ★ 띠는 **계열색을 안 쓴다** — 자료가 아니라 **배경**이라 중립 잉크다. 범례에도 안 선다.
   * ★ **오늘 값 배지는 자료 계열만** 단다 — 띠는 끝값 배지도 십자선 점도 없다.
   */
  band?: { lo: readonly (number | null)[]; mid: readonly (number | null)[]; hi: readonly (number | null)[] } | null
  /**
   * **채운 띠** — 두 계열(또는 두 상수) **사이**를 면으로 칠한다.
   *
   * ★★★ 위 `band` 의 「LWC 에는 사이를 채우는 계열이 없다」는 **결론이 낡았다** —
   *   5.2.1 의 `addCustomSeries` 로 **제 렌더러**를 끼운다(`./bandSeries`). 두 영역을
   *   겹치는 수법이 아니라 **한 번에 한 면**이라 색이 안 섞인다.
   * ★ 면은 **자료가 아니라 배경**이다 ⇒ 색은 중립 잉크이고 **범례에 안 선다**.
   * ★ **선보다 먼저 추가한다**(LWC 는 추가 순서로 그린다) — 아래 코드가 그렇게 한다.
   * ⚠ `lo`·`hi` 는 `dates`(또는 `times`)와 **같은 길이**다. 한쪽이 없는 칸은 면을 **끊는다**.
   * ⚠ 띠가 **자동 눈금을 넓힌다** — 넓은 띠를 주면 주선이 가운데로 눌린다. 그것이
   *   「값의 자리」를 보여 주는 그림에서는 맞는 쪽이다(눈금을 속이지 않는다).
   */
  /**
   * **국면 세로 띠** — 칸 높이 전체를 옅게 칠한다 [OWNER 2026-12-02 2.2
   * 「full-height light vertical bands, light green = 매수 우위, light red = 매도 우위,
   *  white otherwise」].
   *
   * ★ `dates`(또는 `times`)와 **같은 길이**다. `null` 인 날은 **안 칠한다**(흰 바탕) —
   *   「중립」을 제 색으로 칠하면 색이 셋이 되고 오너가 적은 것은 둘 + 흰 바탕이다.
   * ★ 눈금을 **안 건드린다**(`zoneSeries.ts` 의 ★★★) — 배경이지 값이 아니다.
   * ⚠ 규칙(어느 날이 어느 국면인가)은 **부르는 쪽**이 정한다
   *   (`lib/flowmonitor.ts::regimeBands`). 이 부품은 칠하기만 한다.
   */
  zones?: readonly (ZoneKind | null)[] | null
  fill?: {
    lo: readonly (number | null)[]
    hi: readonly (number | null)[]
    /**
     * 칠할 색 토큰. 안 주면 **`--color-border`**(실측 `rgba(0, 0, 0, 0.08)`)다.
     *
     * ⚠⚠ **없는 토큰을 주면 «검정»이 칠해진다 — 조용히.** 실측 2026-11-30:
     *   `--color-border-subtle` 은 이 테마에 **없고**, 없는 var 를 색으로 쓰면
     *   `rgb(0, 0, 0)` 으로 풀린다 ⇒ 면이 **까맣게** 칠해져 주선을 덮는다.
     *   `tsc` 도 `astryx-check` 도 안 잡는다(색은 글자다) — **스크린샷이 잡았다.**
     *   ⇒ 새 토큰을 주기 전에 **그 이름이 테마에 있는지** 보라:
     *     `getComputedStyle(probe).color` 가 `rgb(0, 0, 0)` 이면 없는 것이다.
     * ★ 반투명 중립을 쓴다 — 불투명한 색은 무엇을 깔든 주선을 가린다.
     */
    token?: string
  } | null
  /**
   * **기준선** — 진입·청산·손절처럼 「자료가 아니라 **규칙**인 가로선」.
   *
   * ★★★ **계열로 긋지 않는다** (2026-11-30 · R-2). 상수 계열로 그으면 ① 계열색이 붙어
   *   **자료와 같은 급으로 보이고** ② 범례를 차지하고 ③ 색 차례를 밀어 진짜 자료의
   *   색이 바뀐다. 실측(`scan/mr`): 선 넷 중 셋이 규칙인데 색이 넷이라 **어느 것이
   *   값인지 눈이 못 골랐다.**
   * ⇒ LWC 의 `createPriceLine` 으로 긋는다 — **이름표가 선 위에** 붙고(`title`),
   *   범례에 안 서고, 계열 색 차례를 **안 민다.**
   * ★ 잉크는 **중립 한 색**이다. 규칙끼리 색으로 구별하지 않는다 — 구별은 **이름표**가 한다.
   * ⚠ 값이 `null` 인 규칙은 **안 긋는다**(「0 에 규칙이 있다」가 되면 안 된다).
   */
  rules?: readonly {id: string; label: string; value: number | null}[] | null
  /**
   * 막대 그림의 값축이 **0 을 반드시 품게** 한다.
   *
   * ★★★ 왜 필요한가(실측 2026-11-18 · 아카이브 타일): 값이 **전부 같은 부호**면
   *   (−3.0 · −2.6) LWC 의 자동 눈금이 [−3.1, −2.5] 쯤을 잡고 **0 선이 화면 밖**으로
   *   나간다. 막대는 상자 밑에서 자라는 것처럼 보여 **음수가 큰 양수로 읽힌다.**
   * ⚠ 기본은 **끔**이다 — 켜면 눈금 글자가 바뀌고, 눈금 글자는 값 관문이 세는 **잎**이다.
   *   이미 선 화면(flow 의 막대들)을 조용히 바꾸지 않으려고 부르는 쪽이 켠다.
   */
  zeroBase?: boolean
  /** 칸마다의 **키 비율**. `[0.62, 0.38]` 이면 위 칸이 62%. 길이가 칸 수와 같아야 한다. */
  paneRatio?: readonly number[]
  /**
   * 말풍선에 **그리지 않은 줄**을 더한다 — 그날의 내역(신규·상환·순증).
   *
   * ★ 막대가 Δ잔량 하나라도 **내역은 안 잃는다**(오너 결정 2026-11-20). 그릴 것과 적을 것은
   *   다른 물음이고, 여섯을 다 그리면 그림이 못 읽힌다.
   * ⚠ 이 함수는 **의존성에 안 든다**(ref 로 받는다) — 들면 부르는 쪽의 화살표 함수가
   *   매 렌더 새로 나서 그림이 통째로 다시 서고 말풍선이 깜빡인다.
   */
  tipExtra?: (at: string) => readonly {name: string; value: string}[]
}) {
  const box = useRef<HTMLDivElement | null>(null)
  /** 커서가 가리키는 칸 — 말풍선이 읽는다. `null` 이면 안 띄운다. */
  const [hover, setHover] = useState<{
    at: string
    rows: {name: string; value: string; at: number}[]
    /** 십자선의 자리 — **상자 안 좌표**다. 말풍선이 여기를 따라간다. */
    x: number
    y: number
  } | null>(
    null,
  )
  const chart = useRef<IChartApi | null>(null)
  const { mode, token } = useTheme()
  /*  ★ 그림을 다시 세우지 않으려고 **ref 로** 든다(위 프롭의 ⚠). */
  const extraRef = useRef(tipExtra)
  extraRef.current = tipExtra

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
      rightPriceScale: {
        borderColor: axis,
        scaleMargins: AXIS_MARGINS,
        //   ★ 이름 든 꼬리표가 들어갈 자리(2.5c 뒤 STEP 3). 아래 `tagWidth` 머리말 참조.
        minimumWidth: tagWidth(series.filter((x) => x.axis !== 'left'), digits),
      },
      leftPriceScale: {
        //   쓰는 계열이 있을 때만 선다 — 빈 축은 그림 폭만 먹는다.
        visible: series.some((s) => s.axis === 'left'),
        borderColor: axis,
        scaleMargins: AXIS_MARGINS,
        minimumWidth: tagWidth(series.filter((x) => x.axis === 'left'), digits),
      },
      localization: {
        //   ① 축 꼬리에 단위를 안 붙인다 — 단위는 패널 머리가 적는다.
        priceFormatter: (v: number) => axisNum(v, digits),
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

    /*  ★ 말풍선이 읽을 계열 목록 [OWNER 2026-11-16] 「말풍선도 차트에 띄울 수 있게」.
        옛 앱(`components/charts/TimeSeries.tsx`)에는 있던 것이 Astryx 재건에서 빠졌다 —
        `subscribeCrosshairMove` 호출이 이 키트에 **0건**이었고 십자선만 떠 있었다. */
    const hoverable: {api: ISeriesApi<'Line'>; name: string; at: number}[] = []

    /*  ★ **국면 띠가 가장 먼저**다 — 배경 중의 배경이라 면과 선 둘 다 그 위에 선다.
        [OWNER 2026-12-02 2.2]. 눈금에는 한 표도 안 던진다(`zoneSeries.ts`). */
    if (zones && zones.some((z) => z != null)) {
      const zoneAt = (j: number) => (times ? times[j] : dates[j]) as Time
      const zoneData = zones
        .map((z, j) => ({time: zoneAt(j), zone: z ?? null}))
        .filter((pt) => pt.time != null)
      /*  ★ **칸마다 한 벌** — [OWNER 2026-12-02 2.2] 「**full-height** vertical bands」.
          custom series 는 제 칸만 그리므로 위 칸에만 붙이면 아래 일별 막대 칸이 안
          칠해지고, 그러면 같은 날이 위에서는 국면이고 아래에서는 아니게 보인다. */
      const panes = [...new Set(series.map((x) => x.pane ?? 0))].sort((a, b) => a - b)
      for (const pane of panes) {
        const bands = c.addCustomSeries(
          new ZoneSeries(),
          {
            /*  ⚠ **방향색 토큰을 옅게 쓴다** — `--color-success-muted` 는 테마의
                **불투명** 연두라 주선을 덮는다. 반투명이어야 하므로 `color-mix` 로 섞는다.
                ⚠⚠ 없는 토큰을 주면 **검정**이 칠해진다(이 리포가 두 번 밟았다) ⇒ 쓰는
                  둘은 `contrast_grid.py` 가 이미 읽고 있는 이름이다. */
            buyColor: `color-mix(in srgb, ${token('--color-text-success')} 12%, transparent)`,
            sellColor: `color-mix(in srgb, ${token('--color-text-error')} 12%, transparent)`,
          },
          pane,
        )
        bands.setData(zoneData)
      }
    }

    /*  ★ **면을 선보다 먼저** 끼운다 — LWC 는 추가한 순서로 그리므로 뒤에 넣으면
        주선을 덮는다(그러면 값이 안 읽힌다). `bandSeries.ts` 머리말 ③. */
    if (fill) {
      const fillAt = (j: number) => (times ? times[j] : dates[j]) as Time
      const area = c.addCustomSeries(new BandSeries(), {
        fillColor: token(fill.token ?? '--color-border'),
      })
      area.setData(
        fill.lo
          .map((lo, j) => ({time: fillAt(j), lo, hi: fill.hi[j] ?? null}))
          .filter((pt) => pt.time != null),
      )
    }

    /*  ★ σ·분포 띠도 **같은 면 부품**으로 깐다 (R-2). `band` 는 위쪽에서 선 셋이었고
        이제 `lo`~`hi` 가 지대, `mid` 만 선이다. 면은 **선보다 먼저**여야 하므로 여기서
        깔고, 중앙선은 아래 `if (band)` 가 선들 뒤에 긋는다. */
    if (band) {
      const bandAt = (j: number) => (times ? times[j] : dates[j]) as Time
      const zone = c.addCustomSeries(new BandSeries(), {
        fillColor: token('--color-border'),
      })
      zone.setData(
        band.lo
          .map((lo, j) => ({time: bandAt(j), lo, hi: band.hi[j] ?? null}))
          .filter((pt) => pt.time != null),
      )
    }

    series.forEach((s, i) => {
      const scale = s.axis === 'left' ? 'left' : 'right'
      const line: ISeriesApi<'Line'> | ISeriesApi<'Histogram'> =
        s.kind === 'bars'
          ? c.addSeries(
              HistogramSeries,
              {
                color: s.neutral === true ? token('--color-text-secondary') : token(seriesToken(i)),
                priceScaleId: scale,
                //   ★ 꺼 둔다 — 까닭은 `BADGE_RULE`(아래 십자선 자리에서 켠다).
                lastValueVisible: false,
                /*  ★ 꼬리표가 **이름을 든다** [OWNER 2026-11-26 2.5c] — 그대로다.
                    다만 **언제 뜨나**가 `BADGE_RULE` 로 바뀌었다: 빈 글자로 나고
                    커서가 올라간 계열에만 `title` 이 들어간다. `lastValueVisible` 만
                    꺼서는 **이름표가 축에 그대로 남는다**(실측 2026-11-30). */
                title: '',
                priceLineVisible: false,
                /*  0 을 품은 눈금 — `zeroBase` 를 켠 그림만. 끄면 LWC 기본 그대로다.
                    셈은 `./domain` 에 있다(시험이 「범위가 그린 점을 다 품나」를 잰다). */
                ...(zeroBase
                  ? {
                      autoscaleInfoProvider: () => {
                        const r = zeroDomain(s.values)
                        return r == null ? null : {priceRange: r}
                      },
                    }
                  : {}),
              },
              s.pane ?? 0,
            )
          : c.addSeries(
              LineSeries,
              {
                color: s.neutral === true ? token('--color-text-secondary') : token(seriesToken(i)),
                lineWidth: 2,
                priceScaleId: scale,
                //   ⛔ 직선 · 애니메이션 없음(브리프). 점 표시도 끈다 — 250점에 점이 서면 선이 안 보인다.
                lineType: s.kind === 'step' ? LINE_TYPE_STEP : LINE_TYPE_SIMPLE,
                pointMarkersVisible: false,
                //   ★ 꺼 둔다 — 까닭은 `BADGE_RULE`(아래 십자선 자리에서 켠다).
                lastValueVisible: false,
                //   ★ 이름은 커서가 올라갈 때만 — 위 막대 쪽과 같은 규칙(`BADGE_RULE`).
                title: '',
                priceLineVisible: false,
              },
              s.pane ?? 0,
            )
      line.setData(
        s.values
          .map((v, j) => ({ time: (times ? times[j] : dates[j]) as Time, value: v }))
          .filter((p): p is { time: Time; value: number } => p.value != null && p.time != null),
      )
      hoverable.push({ api: line as ISeriesApi<'Line'>, name: s.label, at: i })
    })
    /*  ★ 기준선 — **첫 계열**에 건다(가격선은 계열에 매달린다). 자료 계열이 하나도
        없으면 걸 자리가 없으므로 **안 긋는다**(그 그림엔 값도 없다). */
    if (rules && hoverable.length > 0) {
      const ruleInk = token('--color-text-secondary')
      for (const r of rules) {
        if (r.value == null) continue
        hoverable[0].api.createPriceLine({
          price: r.value,
          color: ruleInk,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: r.label,
        })
      }
    }

    if (band) {
      /*  ★★★ **`--color-border-emphasized` 가 아니다** (실측 2026-12-01).
          그 잉크로 그으면 띠 **위에서 안 보인다** — 화소를 재니 선이 **212**, 바탕이
          **217** 이었다(`scan/rv`, ±1σ 틴트 두 겹 위). 격자선조차 200 이라 평균선이
          격자보다 **옅었다.** 「평균은 얇은 회색 선」(§2.3)인데 **안 보이는 선은 선이
          아니다.** ⇒ 기준선(`rules`)이 쓰는 **같은 중립 잉크**로 맞춘다 — 기준 표시가
          한 잉크를 쓰는 것이 규칙과도 맞는다. */
      const ink = token('--color-text-secondary')
      const at = (j: number) => (times ? times[j] : dates[j]) as Time
      /*  ★ **1px 이다** [OWNER §2.3 「평균은 **얇은 회색 선**」]. 2 였을 때는 자료 선과
          **같은 두께**라 회색이어도 같은 급으로 보였다(2026-12-01). */
      for (const [key, width] of [['mid', 1]] as const) {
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
    /*  칸의 키 — **`fitContent()` 뒤**다. 앞에 두면 자리가 아직 안 잡혀 비율이 안 선다. */
    if (paneRatio) {
      const panes = c.panes()
      paneRatio.forEach((f, k) => panes[k]?.setStretchFactor(f))
    }

    /*  커서가 가리키는 **그 칸의 수**를 집어 올린다.
        ⚠ 못 잰 날은 줄을 **안 세운다** — 0 으로 적으면 「그날 0 이었다」가 된다. */
    c.subscribeCrosshairMove((p) => {
      if (p.time == null || p.point == null) {
        setHover(null)
        //   커서가 그림을 떠나면 꼬리표도 다 내린다 — 축이 제 이름표를 되찾는다.
        showBadge(hoverable, null)
        return
      }
      const rows = hoverable.flatMap((h) => {
        const d = p.seriesData.get(h.api) as {value?: number} | undefined
        if (d?.value == null || !Number.isFinite(d.value)) {
          /*  ★★★ **빈 날을 말로 적는다** [OWNER 2026-12-02 항목 4]. 주면 그 계열이
              그 날 값이 없다는 것을 **글자로** 적는다 — 안 주면 지금까지와 같이 그 줄을
              건너뛴다(다른 부르는 쪽은 한 글자도 안 움직인다).
              ⚠ 까닭: 선이 끊긴 자리에서 말풍선이 **아무 말도 안 하면** 읽는 사람은
                「0 이다」와 「못 쟀다」를 가를 수 없다 — 이 리포가 0 과 못 잼을 섞지
                않는다는 규율이 그림에서도 글자를 가져야 한다. */
          return gapText == null ? [] : [{name: h.name, value: gapText, at: h.at}]
        }
        //   말풍선도 **축과 같은 수**다 — 한 그림 안에서 `400,000` 과 `400000` 이 섞이면
        //   읽는 사람이 둘을 다른 수로 본다.
        return [{name: h.name, value: axisNum(d.value, digits), at: h.at}]
      })
      const at = typeof p.time === 'string' ? p.time : (xLabels?.[Number(p.time)] ?? '')
      /*  그리지 않은 내역 — 자리는 **그린 줄 뒤**다(`at: -1` 이라 점이 중립색이다). */
      const more = (extraRef.current?.(at) ?? []).map((r) => ({...r, at: -1}))
      setHover(rows.length === 0 ? null : {at, rows: [...rows, ...more], x: p.point.x, y: p.point.y})
      //   ★ 끝 꼬리표는 **커서가 가리키는 계열 하나**만 — 까닭은 `BADGE_RULE`.
      showBadge(hoverable, nearest(hoverable, c, p))
    })

    return () => {
      c.remove()
      chart.current = null
    }
    //   `mode` 가 바뀌면 색을 **다시 입힌다** — 토큰 값이 모드마다 다르다.
  }, [dates, times, xLabels, series, band, fill, zones, rules, digits, mode, token, zeroBase, paneRatio,
      gapText])

  /*  ⚠ **여기만 날 `div` 다.** LWC 가 이 원소를 제 것으로 삼아 캔버스를 그 안에 넣으므로
      Astryx 부품을 끼우면 부품의 상자가 캔버스와 싸운다. 그리고 이 원소가
      `role="img"` + `aria-label` 를 들고 있어 **값 명세의 그림 손잡이**다(0단계 §0.1 —
      헤드리스에서 `canvas` 가 안 서기 때문에 손잡이가 이 쪽이어야 한다). */
  return (
    //   말풍선이 `position:absolute` 라 **기준 상자**가 필요하다. 그림은 그대로 흐름에 있다.
    <VStack xstyle={tipStyle.frame} height={height === 'fill' ? '100%' : undefined}>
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
      {/*  말풍선 — **십자선을 따라간다.**
           ⚠ 앞 판은 Astryx `Tooltip` 에 `anchorRef={box}` 를 줬다. 그 자는 「앵커 **옆에**
             붙는 힌트」라 앵커가 그림 상자 전체면 말풍선이 **그림 위 한 자리에 고정**되고,
             바탕도 그 부품의 반전색(어두운 쪽)이다 — [OWNER 2026-11-17] 「말풍선 배경이
             검정색이고 차트를 따라다니는게 아니라 위에 고정된 케이스들이 있는데」가 이것이다.
           ⇒ 자리를 **우리가** 잡는다(`p.point` 는 LWC 가 이미 주는 상자 안 좌표다). 바탕은
             `Card` 라 밝은 쪽이고 테두리·반지름도 둘레와 같다.
           ★ 좌표는 **동적 StyleX** 로 넣는다 — 날 `style={{}}` 이 아니라 컴파일되는 규칙이다.
           ★ 오른쪽 끝에서는 **반대쪽으로 넘긴다** — 안 넘기면 상자 밖으로 나가 잘린다. */}
      {hover && (
        <VStack xstyle={tipStyle.at(hover.x, hover.y, flipTip(hover.x, box.current))}>
          {/*  상자와 줄은 **한 벌**(`ChartTip`)이다 — 자리만 여기서 잡는다. */}
          <TipBox head={hover.at}>
            {hover.rows.map((r) => (
              <TipRow
                key={`${r.at}:${r.name}`}
                name={r.name}
                value={r.value}
                tone={r.at < 0 ? undefined : seriesColorName(r.at)}
              />
            ))}
          </TipBox>
        </VStack>
      )}
    </VStack>
  )
}

/*  범례의 색 토막 — 8x2 의 납작한 선. **치수는 StyleX**, 색은 계열 토큰이다.
    ⚠ 색까지 StyleX 로 넣을 수는 없다 — `stylex.create()` 는 **컴파일 때** 풀리는데
      계열색은 **줄 번호로 고르는 런타임 값**이다. 그래서 색만 `style` 로 남는다. */
/*  말풍선 자리 — 치수는 램프 안이고 **좌표만** 런타임이다.
    ★ `TIP_W` 는 「넘길지」를 재는 데만 쓴다(실제 폭은 내용이 정한다). */
const TIP_W = 180
const TIP_GAP = 12
const tipStyle = stylex.create({
  frame: {position: 'relative'},
  at: (x: number, y: number, left: boolean) => ({
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: 0,
    //   커서를 **가리지 않게** 비껴 놓는다. 오른쪽 끝에서는 왼쪽으로 넘긴다.
    transform: 'translate(' + (left ? x - TIP_W - TIP_GAP : x + TIP_GAP) + 'px, ' +
      (y + TIP_GAP) + 'px)',
    //   말풍선이 십자선 사건을 **가로채면** 그림이 깜빡인다.
    pointerEvents: 'none',
    zIndex: 3,
  }),
})

/** 가격축이 **최소한 이만큼**은 돼야 한다 — 이름 든 꼬리표가 눈금을 안 덮게.
 *
 * ★★★ 2.5c 가 꼬리표에 계열 이름을 넣으면서(`3.754` → `국고 10Y 3.754`) 꼬리표가 두 배로
 *   넓어졌다. LWC 는 꼬리표를 **가격축 영역 안에** 그리므로 축이 좁으면 **눈금 글자 위에
 *   앉는다**(실측 2026-11-26: `curve/rates` 의 `3.800` · `curve/credit` 은 계열 여섯이라
 *   네 눈금이 가렸다). 꼬리표끼리 겹치는 것은 LWC 가 스스로 비껴 쌓는다 — 우리가 할 일은
 *   **자리를 주는 것** 하나다.
 * ★ 폭은 이 리포의 자(`cols.ts::textW`)로 센다. 서버가 열 폭을 재는 **같은 자**라
 *   두 벌이 안 된다. 꼬리표 안쪽 여백은 실측 12(좌우 6)이고 눈금과 떨어뜨릴 틈 8 을 더한다.
 * ⚠ 계열이 없으면 **0** 을 준다(LWC 기본에 맡긴다) — 빈 축을 넓히면 그림만 좁아진다.
 */
/**
 * 축 눈금과 끝 꼬리표의 **수 한 벌** [OWNER 아침 브리프 2026-12-01 ·
 * lane-c 2026-12-02] 「Thousands separators everywhere, **including chart axes**」.
 *
 * ★★★ 왜 `level` 이 아닌가: `level` 은 `toFixed` 라 **쉼표를 안 넣는다**
 *   (`apps/web/lib/format.ts:136`). 실측 2026-12-01 `flow/recap` 누적 축: `400000`.
 *   같은 리포의 `signed` 는 `toLocaleString('ko-KR')` 이라 `400,000` 이다 — **같은 일을
 *   두 자리에서 다르게** 하고 있었고(그 파일 머리말이 이미 그 교훈을 적어 뒀다) 축이 낡은
 *   쪽이었다. ⇒ 축은 `signed` 쪽으로 모은다.
 * ⚠ **표 칸은 안 건드린다** — 거기 글자가 바뀌면 값 기준선이 같이 움직인다. 바뀌는 것은
 *   **그림의 축과 끝 꼬리표** 둘뿐이고, 그 둘은 반드시 **같은 함수**여야 폭이 안 어긋난다.
 */
const axisNum = (v: number, digits: number) => signed(v, digits)

function tagWidth(on: readonly ChartSeries[], digits: number): number {
  let w = 0
  for (const s of on) {
    //   ★ 값은 **축과 같은 서식기**로 짓는다(`localization.priceFormatter`) — 다른 서식으로
    //     재면 폭이 어긋나고 어긋난 쪽으로 또 겹친다.
    const live = s.values.filter((v): v is number => v != null)
    const last = live.length ? axisNum(live[live.length - 1] as number, digits) : ''
    const need = textW(`${s.label} ${last}`.trim())
    if (need > w) w = need
  }
  return w === 0 ? 0 : w + TAG_PAD
}

/** 꼬리표 안쪽 여백 + 눈금과의 틈 — 실측(안쪽 좌우 6+6 · 틈 8). */
const TAG_PAD = 20

/** 오른쪽 끝에 닿았나 — 닿으면 말풍선을 커서 **왼쪽**에 둔다. */
function flipTip(x: number, el: HTMLElement | null): boolean {
  return el != null && x + TIP_W + TIP_GAP * 2 > el.clientWidth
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
          {/*  ★ 범례의 색 토막 — **StyleX 로 짓는다**(2026-11-17 컴파일러를 들인 뒤).
               날 `style={{}}` 이 아니라 컴파일되는 규칙이라 화면 규칙 검사에도 안 걸린다. */}
          <SeriesDot index={i} />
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

/*  ★★★ `BADGE_RULE` — **끝값 꼬리표는 커서가 가리키는 계열 하나만** [F1 · 2026-11-30].
 *
 *  ── 무엇이 고장이었나 (실측 2026-11-30 @1920x911 `curve/credit`) ──────────────
 *  계열마다 `lastValueVisible: true` 였다. 여섯 줄짜리 그림에서 꼬리표가 **여섯 장**
 *  오른쪽 가격축에 쌓이고, LWC 는 꼬리표와 **겹치는 축 눈금 이름표를 안 그린다** ⇒
 *  축에서 **50.0 과 20.0 이 통째로 사라졌다**(남은 것은 60.0·40.0·30.0 셋뿐).
 *  ★ 「꼬리표가 눈금을 **가린다**」가 아니라 **눈금이 아예 안 그려진다** — 그래서
 *    DOM 을 보는 글자 가드가 못 봤다(LWC 는 캔버스다). 눈으로만 잡힌다.
 *  ⚠ 그리고 그 여섯 수는 **바로 위 범례에 이미 있었다**(「공사채 33.1 · 특은채 25.2 …」)
 *    — 축의 이름표를 내주고 **같은 수를 두 번** 적고 있었던 셈이다.
 *
 *  ── 고른 규칙 ──────────────────────────────────────────────────────────────
 *  둘 중 **「커서의 계열 + 기준선 꼬리표」**를 골랐다(다른 안은 「겹침 피하기」였는데
 *  꼬리표 배치는 **LWC 안쪽**이라 우리가 못 옮긴다 — 고를 수 있는 안이 아니었다).
 *    · 평소        — 꼬리표 **0 장**. 축이 제 눈금 이름표를 다 그린다.
 *    · 커서가 올라가면 — **가장 가까운 계열 한 장**만 켠다(값은 말풍선에도 같이 선다).
 *    · 기준선(`rules`) 꼬리표는 **그대로 둔다** — 저것은 계열의 끝값이 아니라
 *      「오늘/문턱」 같은 **고정된 자리표**라 쌓이지 않는다.
 *  ⇒ 끝값을 늘 보여야 하는 그림은 **범례가 그 일을 한다**(`ChartLegend`).
 *  ⚠ 한 자리에서 고쳤으므로 **LWC 를 쓰는 화면 전부**에 같이 간다 — 그것이 과녁이다. */
function showBadge(
  all: {api: ISeriesApi<'Line'>; name: string}[],
  on: {api: ISeriesApi<'Line'>} | null,
): void {
  //   ⚠ `title` 도 같이 끈다 — `lastValueVisible` 만 끄면 **이름표가 축에 남는다**.
  for (const h of all) {
    h.api.applyOptions({lastValueVisible: h === on, title: h === on ? h.name : ''})
  }
}

/** 커서에 **가장 가까운** 계열 — 세로 거리로 고른다(그 칸에 값이 있는 것만). */
function nearest(
  all: {api: ISeriesApi<'Line'>; name: string}[],
  c: IChartApi,
  p: MouseEventParams,
): {api: ISeriesApi<'Line'>; name: string} | null {
  if (p.point == null) return null
  let best: {api: ISeriesApi<'Line'>; name: string} | null = null
  let bestD = Number.POSITIVE_INFINITY
  for (const h of all) {
    const d = p.seriesData.get(h.api) as {value?: number} | undefined
    if (d?.value == null || !Number.isFinite(d.value)) continue
    const y = h.api.priceToCoordinate(d.value)
    if (y == null) continue
    const dist = Math.abs(y - p.point.y)
    if (dist < bestD) {
      bestD = dist
      best = h
    }
  }
  //   ⚠ 아무 줄도 가깝지 않으면 **안 켠다** — 멀리 있는 줄의 끝값을 켜면 거짓 신호다.
  return bestD <= BADGE_REACH ? best : null
}

/** 커서에서 이만큼(px) 안에 있는 줄만 꼬리표를 켠다. 줄 간격(2px 두께)보다 넉넉하게. */
const BADGE_REACH = 24
