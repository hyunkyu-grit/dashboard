'use client'

import { useCallback, useMemo, useState } from 'react'
import { AxisBottom, AxisLeft } from '@visx/axis'
import { GridColumns, GridRows } from '@visx/grid'
import { Group } from '@visx/group'
import { ParentSize } from '@visx/responsive'
import { scaleLinear } from '@visx/scale'
import { Circle, Line } from '@visx/shape'
import { ChartKey } from './ChartKey'
import { ChartTip, useChartTip } from './ChartTip'
import { fitText, linearFit } from './fit'
import {
  AXIS_UNIT_PX,
  AXIS_BOTTOM_GUTTER,
  axisGutter,
  axisTicks,
  gridInk,
  placeLabels,
  seriesPalette,
  SERIES_COUNT,
  textUnits,
  tickDigits,
  tickSuffix,
  unitFormatter,
  valueExtent,
  ZERO_DASH,
  type ChartTokens,
} from './theme'
import { useChartTheme } from './useChartTheme'

/** 점 하나. `lib/scan.ts::ScatterPoint` 가 이 모양이고, 다른 화면도 같은 모양으로 넘긴다
 *  — 그 파일을 import 하면 이 부품이 `scan` 전용이 되고, 실제로 그렇게 묶여 있었다. */
export type ScatterPoint = { x: number; y: number; label: string; group: string }

/* 산점도 — **두 축이 서로 다른 것을 말할 때.**
 *
 * ── 왜 visx 인가 (2026-11-09) ────────────────────────────────────────────────
 * [OWNER 2026-11-09] 「차팅은 앞으로 **Chart by TradingView** 로 전부 교체, 이걸로 고정」.
 * 그런데 **`lightweight-charts` 에 산점 계열이 없다** — 그쪽은 시간축 위의 선·캔들·히스토그램
 * 이고 여기 x 축은 시간이 아니라 양(bp)이다. 가짜 시각을 지어 넣는 것은 자료를 거짓으로
 * 만드는 것이라 안 한다. ⇒ [OWNER 2026-11-09] 「자연스럽고 **최대한 라이브러리를 존중**하는
 * 방법으로」 ⇒ `visx` 의 조각들(`@visx/scale`·`@visx/axis`·`@visx/grid`·`@visx/shape`)이다.
 * SVG 라 ① 토큰을 우리가 100% 쥐고 ② **가드가 DOM 으로 잴 수 있다**(`guards/chart-dom`).
 *
 * ⚠ **visx 축의 기본값과 싸우지 않고 «갈아 끼운다».** `AxisLeft`·`AxisBottom` 의 기본
 *   `tickLabelProps` 에는 `fill: '#222'` · `fontFamily: 'Arial'` · `fontSize: 10` 이 박혀
 *   있다. 객체로 넘기면 **합쳐져서** 그 세 값이 살아남는다 — 그래서 **함수로** 넘긴다
 *   (함수면 visx 가 합치지 않고 그대로 쓴다). 치수·색은 `.sr-axis` 한 자리에서 온다.
 *
 * 왜 표가 아닌가: 「싸고, 틀려도 버티나」는 **두 열을 눈으로 짝지어야** 읽히는 질문이고
 * 56줄에서는 그게 안 된다. 한 열만 보면 「싼데 캐리가 없는 칸」이 「싸고 캐리도 있는 칸」과
 * 같아 보인다. 그 짝짓기를 평면이 공짜로 해 준다.
 *
 * 색은 **계열색**(`--color-series-*`)이다. 방향색이 아니다 — 점은 오른 것도 내린 것도 아니다.
 *
 * ── 2026-11-03 ──────────────────────────────────────────────────────────────
 * · 계열색이 여덟 → **열하나**로 늘었다. 「색이 돌아간다」 경고의 문턱도 같이 올라간다.
 * · 범례를 그림 밖 HTML 칩으로 옮겼다 — 56칸이 여러 묶음이면 범례가 두 줄을 먹었다.
 *   칩은 누르면 묶음을 끈다(겹친 점을 가르는 가장 빠른 길이다).
 * · **0 선을 그었다.** 「싸다/비싸다」와 「캐리가 있다/없다」의 경계가 0 인데 앞판에는
 *   그 선이 없어서 사분면이 안 보였다 — 이 그림의 전부가 사분면이다.
 *
 * ── 2026-11-03 둘째 판 — 코이핀 틀 ④ 「산점 + 적합선」 ──────────────────────
 * 저쪽(`mov`·`ms`) 실측: **점마다 이름표**가 붙고, **구석에 `y = ax + b · R² = …` 를 글자로**
 * 적고, 아래에 **같은 자료의 표**가 선다. 셋을 더했다.
 *   · `labels` — 점 이름표. 자리는 **`theme.ts::placeLabels` 가 센다**(아래 ★★★).
 *   · `fit` — 최소제곱 직선. **셈은 `fit.ts` 가** 하고(시험이 거기 붙어 있다) 여기는 선과
 *     글자를 놓는다. 식을 그림이 아니라 **HTML 한 줄**로 적는다 — 글자를 고를 수 있고,
 *     화면 읽개가 읽는다.
 *   · R² 옆에 **`n` 을 같이** 적는다. R² 0.9 는 점 열 개에서 아무 말도 못 한다.
 *
 * ── ★★★ 이름표를 **하나도 안 숨긴다** (2026-11-09) ──────────────────────────
 * ECharts 판은 `labelLayout.moveOverlap: 'shiftY'` 에 맡겼고, 그것은 밀 자리가 없으면
 * **조용히 숨겼다**(3bp 차 배지 넷 중 셋만 보였다). 숨은 이름표는 「그 점이 없다」로 읽힌다.
 * 상한(`LABEL_MAX`)을 둔 까닭도 그 밀기가 **세로로만** 밀어서였다. 이제 자리를 우리가
 * 세므로(`placeLabels` — 가로로 겹치는 것만 민다) 상한은 남겨 두되 **아무것도 안 숨긴다.**
 */

/**
 * 점 이름표를 붙이는 상한.
 *
 * ⚠ 첫 판은 24 였다. 실물(`mov_산점.jpg`)은 **100개 전부에 이름표를 붙인다** — 글자를
 *   9px 로 줄이고 점과 같은 색으로 두니 빽빽해도 읽힌다. 우리 쪽 그림은 칸이 수십 개라
 *   그 수에 맞춰 **60** 에서 끊는다. 넘으면 안 붙이고 **그 사실을 적는다.**
 * ⚠ 이 수는 **읽히는가**의 문턱이지 라이브러리의 한계가 아니다(ECharts 판에서는 둘이
 *   섞여 있었다 — 세로로만 밀어서 못 붙이는 것이기도 했다).
 */
const LABEL_MAX = 60

/** 이름표 한 줄의 높이. 배지 글자 10px 에 램프의 12 한 칸이다. */
const LABEL_H = 12

/** 점의 **반지름**. ECharts 판 `symbolSize: 8`(지름)과 같은 그림이다. */
const DOT_R = 4

export function Scatter({
  points,
  xLabel,
  yLabel,
  ariaLabel,
  height,
  labels = false,
  fit = false,
  fitDigits = 2,
  xUnit = '',
  yUnit = '',
}: {
  points: ScatterPoint[]
  xLabel: string
  yLabel: string
  ariaLabel: string
  height?: number
  /**
   * 눈금 라벨 뒤에 붙는 **작은 꼬리**(`38.3bp`·`10.00%`).
   *
   * [OWNER 2026-11-03] 「겹치면 코이핀이 이긴다」의 단위 조항. 실물(`mov_산점.jpg`) 실측:
   * **눈금 라벨이 단위를 달고**(`10.00%`·`0.0x`) 축 **이름**은 뜻을 적는다(`1 Day Return`·
   * `Relative Volume (10d)`). 둘이 서로 다른 일을 하므로 겹치지 않는다.
   *
   * ★★★ 2026-11-09 — **이 꼬리가 눈금의 수까지 정한다.** 앞판은 `x.toFixed(digits)` 로
   *   눈금을 **따로** 셌고, 그러면 같은 수가 표와 그림에서 다르게 찍힌다(규약 「축·배지의
   *   수는 `lib/format.ts` 가 짓는다」). 이제 `unitFormatter(unit)` 이 짓는다 — `bp` 면
   *   `bp()`, `%`·빈칸이면 `rate()`, 그 밖은 `level()` 이다. ⇒ **부르는 쪽이 단위를 줘야
   *   한다.** 안 주면 `rate()` 가 서고 bp 축이 % 자로 찍힌다.
   */
  xUnit?: string
  yUnit?: string
  /** 점마다 이름표(코이핀 틀 ④). 점이 `LABEL_MAX` 를 넘으면 자동으로 끈다. */
  labels?: boolean
  /** 최소제곱 적합선 + 구석의 식. */
  fit?: boolean
  fitDigits?: number
}) {
  const t = useChartTheme()
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())

  const toggle = useCallback((name: string) => {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }, [])

  const groups = useMemo(() => {
    const out: string[] = []
    for (const p of points) if (!out.includes(p.group)) out.push(p.group)
    return out
  }, [points])

  /* 적합선은 **보이는 점들**로 낸다 — 칩으로 끈 묶음을 세면 그림과 식이 어긋난다.
     셈이 `fit.ts` 에 있으므로 여기서는 부르기만 한다(「화면은 셈하지 않는다」). */
  const shownPoints = useMemo(() => points.filter((p) => !hidden.has(p.group)), [points, hidden])
  const line = useMemo(() => (fit ? linearFit(shownPoints) : null), [fit, shownPoints])
  const showLabels = labels && shownPoints.length <= LABEL_MAX

  if (points.length === 0) {
    /* 「0」과 「아직 못 잰다」를 섞지 않는다 — 좌표를 가진 점이 없으면 그렇게 말한다. */
    return (
      <p className="text-body py-4 text-[var(--color-fg-muted)]">
        좌표를 가진 칸이 없습니다. 두 축 중 하나가 비어 있으면 점을 찍을 수 없습니다.
      </p>
    )
  }

  return (
    <div className="flex flex-col">
      {t && (
        <ChartKey
          items={(() => {
            const p = seriesPalette(t, groups.length)
            return groups.map((g, i) => ({ name: g, color: p[i] as string }))
          })()}
          hidden={hidden}
          onToggle={toggle}
        />
      )}
      {/* ★ y 축 이름 — 그림 **위 왼쪽** 한 줄(저쪽 실측). 그림 밖이라 잘릴 자리가 없다.
          ⛔ 앞 판은 이름을 그림 안에 그렸고 「민평 대비 (bp)」가 **「!평 대비 (bp)」로
            잘렸다**(실측 2026-11-03). 비울 자리를 늘리는 것은 끝이 없는 싸움이다. */}
      <span className="text-label text-[var(--color-fg-muted)]">{yLabel}</span>
      <div
        role="img"
        aria-label={
          line ? `${ariaLabel} 적합선은 ${fitText(line, fitDigits)} 입니다.` : ariaLabel
        }
        style={{ width: '100%', height: height ?? 'var(--chart-h)' }}
      >
        {/* 크기 관찰은 `ParentSize` 가 한다 — 여섯 그림이 `ResizeObserver` 열 줄을 저마다
            베끼던 자리다(`useChartTheme` 머리에 같은 이야기가 있다). */}
        {t && (
          <ParentSize debounceTime={60}>
            {({ width, height: h }) =>
              width > 0 && h > 0 ? (
                <ScatterFigure
                  width={width}
                  height={h}
                  t={t}
                  points={shownPoints}
                  groups={groups}
                  xLabel={xLabel}
                  yLabel={yLabel}
                  xUnit={xUnit}
                  yUnit={yUnit}
                  showLabels={showLabels}
                  fitLine={line}
                />
              ) : null
            }
          </ParentSize>
        )}
      </div>
      {/* ★ x 축 이름 — 그림 **아래 오른쪽** 한 줄(저쪽 실측). */}
      <span className="text-label text-right text-[var(--color-fg-muted)]">{xLabel}</span>
      {/* ★ 식은 **글자로** — 코이핀이 구석에 적는 그 줄이다. 그림이 아니라 HTML 이라
          고를 수 있고 화면 읽개가 읽는다. R² 뒤에 `n` 을 붙이는 까닭은 `fit.ts` 머리에 있다. */}
      {fit && (
        <p className="text-label sr-tnum text-[var(--color-fg-secondary)]">
          {fitText(line, fitDigits)}
          {line
            ? ' · 점선은 최소제곱 직선이고 자료의 x 범위 안에서만 그었어요 — R² 는 「좋다」가 아니라 「흩어짐이 얼마나 설명되나」이고, n 과 같이 읽어야 해요.'
            : ''}
        </p>
      )}
      {labels && !showLabels && (
        <p className="text-label text-[var(--color-fg-muted)]">
          점이 {shownPoints.length}개라 이름표를 안 붙였어요(상한 {LABEL_MAX}개) — 글자가
          서로를 덮고, 우리는 말줄임을 쓰지 않아요. 위의 칩으로 묶음을 줄이면 이름표가 섭니다.
        </p>
      )}
      {/* 계열색이 열하나뿐이다. 묶음이 더 많으면 색이 돌아가고, 그 사실을 숨기지 않는다. */}
      {groups.length > SERIES_COUNT && (
        <p className="text-label text-[var(--color-fg-muted)]">
          묶음이 {groups.length}개이고 계열색은 {SERIES_COUNT}개라 색이 돌아갑니다. 같은 색인
          묶음은 위의 칩으로 가려 주세요.
        </p>
      )}
    </div>
  )
}

/* ══ 그림 한 장 ════════════════════════════════════════════════════════════
 * 크기와 토큰을 **받는다** — 훅도 관찰자도 없다. 그래서 `guards/chart-dom.test.ts` 가
 * 이 부품만 떠서 **DOM 으로 잴 수 있다**(캔버스 시절에는 못 하던 일이다).
 */
export function ScatterFigure({
  width,
  height,
  t,
  points,
  groups,
  xLabel,
  yLabel,
  xUnit,
  yUnit,
  showLabels,
  fitLine,
}: {
  width: number
  height: number
  t: ChartTokens
  points: readonly ScatterPoint[]
  groups: readonly string[]
  xLabel: string
  yLabel: string
  xUnit: string
  yUnit: string
  showLabels: boolean
  fitLine: { a: number; b: number; x0: number; x1: number } | null
}) {
  const tip = useChartTip<{ label: string; x: string; y: string; color: string }>()

  const xExt = valueExtent(points.map((p) => p.x))
  const yExt = valueExtent(points.map((p) => p.y))
  if (!xExt || !yExt) return null

  const xTicks = axisTicks(xExt)
  const yTicks = axisTicks(yExt)
  /* 눈금의 **소수 자리**는 자료의 폭이 정한다 — 0~2bp 축에 0 자리를 박으면 눈금이
     `0 0 0 1 1 1` 로 선다(실측 2026-11-03). 긴 단위는 `unitFormatter` 가 받는다. */
  const fx = unitFormatter(xUnit, tickDigits(xExt.max - xExt.min))
  const fy = unitFormatter(yUnit, tickDigits(yExt.max - yExt.min))
  const sx = tickSuffix(xUnit)
  const sy = tickSuffix(yUnit)
  const xText = (v: number) => `${fx(v)}${sx}`
  const yText = (v: number) => `${fy(v)}${sy}`

  const left = axisGutter(yTicks.map(yText))
  /* 마지막 x 눈금 라벨이 **반쪽만** 그림 밖에 나간다 — 그 반을 비운다. */
  const lastX = xTicks.length > 0 ? xText(xTicks[xTicks.length - 1] as number) : ''
  const right = Math.max(12, Math.ceil((textUnits(lastX) * AXIS_UNIT_PX) / 2) + 4)
  const top = 10
  /*  `DivergingStack` 과 같은 식(`theme.ts::AXIS_BOTTOM_GUTTER`) — 손으로 적은 22 는 축 라벨
      받침을 2px 잘랐다(2026-11-11 글자 가드 `scan/carry` 21건). */
  const bottom = AXIS_BOTTOM_GUTTER
  const iw = Math.max(0, width - left - right)
  const ih = Math.max(0, height - top - bottom)
  if (iw <= 0 || ih <= 0) return null

  const xs = scaleLinear<number>({ domain: [xExt.min, xExt.max], range: [0, iw] })
  const ys = scaleLinear<number>({ domain: [yExt.min, yExt.max], range: [ih, 0] })
  const palette = seriesPalette(t, groups.length)
  const colorOf = (g: string) => (palette[groups.indexOf(g)] as string) ?? t.ink
  const dash = ZERO_DASH.join(' ')

  /* 이름표 자리 — **하나도 안 숨긴다**(머리 ★★★). 셈은 `theme.ts::placeLabels` 다.
     ⚠ 오른쪽 끝 점의 이름표는 **그림 밖으로 나가 잘린다**(실측 2026-11-09: 폭 530 그림에서
       x=520 짜리 이름표). 잘림은 말줄임과 같은 등급의 읽기 결함이라 **왼쪽으로 뒤집는다** —
       자르지도, 숨기지도 않는다. */
  const labelBoxes = points.map((p) => {
    const w = Math.ceil(textUnits(p.label) * AXIS_UNIT_PX)
    const rightX = xs(p.x) + DOT_R + 4
    const flip = rightX + w > iw
    return {
      x: flip ? Math.max(0, xs(p.x) - DOT_R - 4 - w) : rightX,
      y: ys(p.y) - LABEL_H / 2,
      w,
      h: LABEL_H,
      flip,
    }
  })
  const labelDy = showLabels ? placeLabels(labelBoxes, 0, ih) : []

  return (
    <div style={{ position: 'relative', width, height }}>
      <svg width={width} height={height}>
        <Group left={left} top={top}>
          {/* 격자 — 잉크는 `gridInk(t)` 한 자리에서 온다(rgba 셈을 베끼지 않는다). */}
          <GridRows
            scale={ys}
            width={iw}
            tickValues={yTicks}
            stroke={gridInk(t)}
            strokeWidth={t.strokeThin}
          />
          <GridColumns
            scale={xs}
            height={ih}
            tickValues={xTicks}
            stroke={gridInk(t)}
            strokeWidth={t.strokeThin}
          />
          {/* 사분면의 경계. 「싸다」와 「캐리가 있다」가 갈리는 자리가 0 이다.
              **점선**이라 격자와 꼴이 다르다 — 격자 중 하나로 읽히면 기준이 아니다. */}
          {xExt.min <= 0 && xExt.max >= 0 && (
            <Line
              from={{ x: xs(0), y: 0 }}
              to={{ x: xs(0), y: ih }}
              stroke={t.strong}
              strokeWidth={t.strokeThin}
              strokeDasharray={dash}
            />
          )}
          {yExt.min <= 0 && yExt.max >= 0 && (
            <Line
              from={{ x: 0, y: ys(0) }}
              to={{ x: iw, y: ys(0) }}
              stroke={t.strong}
              strokeWidth={t.strokeThin}
              strokeDasharray={dash}
            />
          )}
          {/* ★ 적합선 — **자료의 x 범위 안에서만** 긋는다. 축 끝까지 늘이면 자료가 없는
              구간까지 「이렇게 간다」로 읽힌다. 식은 그림이 아니라 HTML 줄에 적는다. */}
          {fitLine && (
            <Line
              from={{ x: xs(fitLine.x0), y: ys(fitLine.a * fitLine.x0 + fitLine.b) }}
              to={{ x: xs(fitLine.x1), y: ys(fitLine.a * fitLine.x1 + fitLine.b) }}
              stroke={t.strong}
              strokeWidth={t.strokeThin}
              strokeDasharray={dash}
            />
          )}
          {points.map((p) => (
            <Circle
              key={`${p.group}|${p.label}|${p.x}|${p.y}`}
              cx={xs(p.x)}
              cy={ys(p.y)}
              r={DOT_R}
              fill={colorOf(p.group)}
              stroke={t.card}
              strokeWidth={t.strokeThin}
              onMouseMove={() =>
                tip.show({
                  left: left + xs(p.x),
                  top: top + ys(p.y),
                  data: {
                    label: p.label,
                    x: `${xLabel} ${xText(p.x)}`,
                    y: `${yLabel} ${yText(p.y)}`,
                    color: colorOf(p.group),
                  },
                })
              }
              onMouseLeave={tip.hide}
            />
          ))}
          {/* ★ 이름표는 **점과 같은 색**이고 점 바로 옆에 붙는다(실물 실측) — 회색으로
              쓰면 점과 이름표가 다른 층으로 읽힌다. **말줄임은 안 쓴다.** */}
          {showLabels &&
            points.map((p, i) => {
              const b = labelBoxes[i] as { x: number; y: number; w: number; flip: boolean }
              return (
                <text
                  key={`t|${p.group}|${p.label}|${p.x}|${p.y}`}
                  className="sr-axis"
                  x={b.flip ? b.x + b.w : b.x}
                  textAnchor={b.flip ? 'end' : 'start'}
                  y={b.y + (labelDy[i] ?? 0) + LABEL_H / 2}
                  dy="0.32em"
                  fill={colorOf(p.group)}
                  fontFamily={t.font}
                >
                  {p.label}
                </text>
              )
            })}
          {/* ⚠ `tickLabelProps` 를 **함수로** 넘긴다 — 객체면 visx 가 제 기본값
              (`fill:'#222'` · `fontFamily:'Arial'` · `fontSize:10`)과 합쳐서 그 셋이
              살아남는다. 치수·색은 `.sr-axis` 에서만 온다. */}
          <AxisLeft
            scale={ys}
            tickValues={yTicks}
            tickFormat={(v) => yText(Number(v))}
            hideAxisLine
            hideTicks
            tickLabelProps={() => ({
              className: 'sr-axis',
              dx: '-0.25em',
              dy: '0.25em',
              textAnchor: 'end' as const,
              fontFamily: t.font,
            })}
          />
          <AxisBottom
            top={ih}
            scale={xs}
            tickValues={xTicks}
            tickFormat={(v) => xText(Number(v))}
            hideAxisLine
            hideTicks
            tickLabelProps={() => ({
              className: 'sr-axis',
              dy: '0.25em',
              textAnchor: 'middle' as const,
              fontFamily: t.font,
            })}
          />
        </Group>
      </svg>
      {tip.open && tip.data && (
        <ChartTip t={t} left={tip.left} top={tip.top}>
          <span style={{ color: tip.data.color }}>{tip.data.label}</span>
          <br />
          {tip.data.x}
          <br />
          {tip.data.y}
        </ChartTip>
      )}
    </div>
  )
}
