'use client'

import {
  CandlestickSeries,
  CrosshairMode,
  HistogramSeries,
  type IChartApi,
  LineStyle,
  type Time,
  createChart,
} from 'lightweight-charts'
import {useEffect, useRef, useState} from 'react'
import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {useTheme} from '@astryxdesign/core/theme'
import * as stylex from '@stylexjs/stylex'
import {level} from '@/lib/format'
import {TipBox, TipRow} from './ChartTip'
import {AXIS_FONT, RIGHT_OFFSET} from './constants'

/* 캔들 — **시 · 고 · 저 · 종**과 거래량. 옛 `components/charts/Candles.tsx` 를 옮긴 것이다.
 *
 * ★ 옮기면서 **셈과 계약은 그대로** 뒀다: 봉 배열의 열 순서 검사(`order`), `aria-label` 의
 *   글자(`<이름> 캔들 N거래일|N분`), 축 수를 **우리 서식기**(`level`)가 짓는 것, 거래량이
 *   아래 20% 를 제 눈금으로 쓰는 것. 바뀐 것은 **색을 어디서 받나**(Astryx 토큰)와
 *   말풍선 부품(`ChartTip`)뿐이다.
 *
 * ⚠⚠ **열 순서가 어긋나면 그리지 않는다.** 덤프가 `['o','h','l','c']` 가 아닌 순서로 주면
 *   조용히 뒤집힌 봉을 그리는 대신 **한 줄로 말한다** — 캔들은 모양이 곧 주장이라
 *   뒤집힌 봉은 거짓말이다.
 */
/** 덤프가 보낸 순서 글자와 **글자 그대로** 대 본다(옛 판과 같은 자). */
export const OHLC_ORDER = '시 · 고 · 저 · 종'

export type CandleSeries = {
  /** `YYYY-MM-DD`. 장중이면 `times` 가 대신 선다. */
  dates: readonly string[]
  /** `[시, 고, 저, 종]` — `order` 가 그 순서를 **글자로** 증명한다. */
  bars: readonly (readonly (number | null)[])[]
  order: string
  /** 장중 1분봉의 **초 단위 시각**. 주면 하루가 아니라 분이 한 칸이다. */
  times?: readonly number[]
  /** 거래량(계약) — 주면 아래 20% 에 막대가 선다. */
  volume?: readonly (number | null)[]
}

/*  말풍선 자리 — 치수는 램프 안이고 **좌표만** 런타임이다(`SeriesChart` 와 같은 자).
    ★ 오른쪽 끝에서는 **반대쪽으로 넘긴다** — 안 넘기면 상자 밖으로 나가 잘린다. */
const TIP_W = 180
const TIP_GAP = 12
const styles = stylex.create({
  frame: {position: 'relative', minWidth: 0},
  box: {flex: '1 1 0', minHeight: 160, width: '100%'},
  at: (x: number, y: number, left: boolean) => ({
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: 0,
    transform:
      'translate(' +
      (left ? x - TIP_W - TIP_GAP : x + TIP_GAP) +
      'px, ' +
      (y + TIP_GAP) +
      'px)',
    //   말풍선이 십자선 사건을 **가로채면** 그림이 깜빡인다.
    pointerEvents: 'none',
    zIndex: 3,
  }),
})

/** 오른쪽 끝에 닿았나 — 닿으면 말풍선을 커서 **왼쪽**에 둔다. */
function flipTip(x: number, el: HTMLElement | null): boolean {
  return el != null && x + TIP_W + TIP_GAP * 2 > el.clientWidth
}

function cell(bar: readonly (number | null)[], i: number): number | null {
  const v = bar[i]
  return v == null || !Number.isFinite(v) ? null : v
}

export function Candles({
  dates,
  bars,
  order,
  times,
  volume,
  label,
  digits = 2,
}: CandleSeries & {
  /** 무엇의 캔들인가 — `aria-label` 에 쓴다. */
  label: string
  /** 소수 자리. 가격 2 · 계약 0. 단위 글자는 축에 **안 붙인다**. */
  digits?: number
}) {
  const box = useRef<HTMLDivElement | null>(null)
  const [tip, setTip] = useState<{
    at: string
    rows: {k: string; v: string}[]
    x: number
    y: number
  } | null>(null)
  const {mode, token} = useTheme()
  const mismatch = order !== OHLC_ORDER

  useEffect(() => {
    const el = box.current
    if (!el || mismatch) return
    const ink = token('--color-border')
    const text = token('--color-text-secondary')
    const axis = token('--color-border-emphasized')
    //   [OWNER 2026-11-09] 「일봉 캔들은 지금 쓰는 녹색빨간색 그게 디자인이 맞고」.
    const up = token('--color-text-green')
    const down = token('--color-text-red')

    const c: IChartApi = createChart(el, {
      autoSize: true,
      layout: {
        background: {color: 'transparent'},
        textColor: text,
        fontSize: AXIS_FONT,
        attributionLogo: false,
      },
      grid: {
        horzLines: {color: ink, style: LineStyle.Solid},
        vertLines: {color: ink, style: LineStyle.Solid},
      },
      crosshair: {mode: CrosshairMode.Normal},
      rightPriceScale: {borderColor: axis, scaleMargins: {top: 0.08, bottom: 0.08}},
      timeScale: {
        borderColor: axis,
        fixLeftEdge: true,
        fixRightEdge: true,
        rightOffset: RIGHT_OFFSET,
      },
      localization: {
        //   축 눈금의 수는 **우리 서식기**가 짓는다 — 표와 그림이 같은 수를 보인다.
        priceFormatter: (p: number) => level(p, digits),
      },
    })

    const series = c.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      borderUpColor: up,
      borderDownColor: down,
      wickUpColor: up,
      wickDownColor: down,
      priceFormat: {type: 'price', precision: digits, minMove: 10 ** -digits},
    })
    //   못 잰 봉은 **줄을 안 세운다** — 0 으로 적으면 「그날 0 이었다」가 된다.
    series.setData(
      bars.flatMap((b, i) => {
        const o = cell(b, 0)
        const h = cell(b, 1)
        const l = cell(b, 2)
        const cl = cell(b, 3)
        if (o == null || h == null || l == null || cl == null) return []
        const t = (times ? times[i] : dates[i]) as Time | undefined
        return t == null ? [] : [{time: t, open: o, high: h, low: l, close: cl}]
      }),
    )

    /*  거래량 — **아래 20% 를 제 눈금으로** 쓴다. 가격 눈금과 섞으면 막대가 봉을 덮는다.
        ⚠ 색은 중립 한 색이다 — 레벨에 좋/나쁨을 입히지 않는다. */
    if (volume) {
      const vol = c.addSeries(HistogramSeries, {
        color: ink,
        priceScaleId: 'vol',
        priceFormat: {type: 'volume'},
        lastValueVisible: false,
        priceLineVisible: false,
      })
      vol.setData(
        volume.flatMap((v, i) => {
          const t = (times ? times[i] : dates[i]) as Time | undefined
          return v == null || t == null ? [] : [{time: t, value: v}]
        }),
      )
      c.priceScale('vol').applyOptions({scaleMargins: {top: 0.8, bottom: 0}})
    }

    c.timeScale().fitContent()

    //   말풍선 — 시·고·저·종 넷을 한 상자에(선 그림과 같은 부품).
    c.subscribeCrosshairMove((p) => {
      const d =
        p.time == null || p.point == null
          ? null
          : (p.seriesData.get(series) as
              | {open?: number; high?: number; low?: number; close?: number}
              | undefined)
      if (!d || d.open == null || p.point == null) {
        setTip(null)
        return
      }
      const at =
        typeof p.time === 'number'
          ? new Date(p.time * 1000).toISOString().slice(0, 16).replace('T', ' ')
          : String(p.time)
      setTip({
        at,
        rows: [
          {k: '시', v: level(d.open as number, digits)},
          {k: '고', v: level(d.high as number, digits)},
          {k: '저', v: level(d.low as number, digits)},
          {k: '종', v: level(d.close as number, digits)},
        ],
        x: p.point.x,
        y: p.point.y,
      })
    })

    return () => c.remove()
  }, [dates, bars, times, volume, digits, mismatch, mode, token])

  if (mismatch) {
    //   건조하게 한 줄. 설명하지 않는다.
    return (
      <Text type="supporting" color="secondary">
        {`캔들 자료 순서 불일치 · 덤프 ${order} · 부품 ${OHLC_ORDER}`}
      </Text>
    )
  }

  return (
    <VStack xstyle={styles.frame} height="100%">
      {/*  ⚠ **여기만 날 `div` 다** — LWC 가 이 원소를 제 것으로 삼는다. 이 원소가
           `role="img"` + `aria-label` 를 들고 있어 **값 명세의 그림 손잡이**다.
           ★ 세는 단위가 **자료의 박자**를 따른다 — 장중 2,100칸을 「거래일」이라 읽어 주면
             화면이 거짓말을 한다(`times` 가 있으면 1분봉이다). */}
      <div
        ref={box}
        role="img"
        aria-label={`${label} 캔들 ${dates.length}${times ? '분' : '거래일'}`}
        {...stylex.props(styles.box)}
      />
      {tip ? (
        <VStack xstyle={styles.at(tip.x, tip.y, flipTip(tip.x, box.current))}>
          <TipBox head={tip.at}>
            {tip.rows.map((r) => (
              <TipRow key={r.k} name={r.k} value={r.v} />
            ))}
          </TipBox>
        </VStack>
      ) : null}
    </VStack>
  )
}
