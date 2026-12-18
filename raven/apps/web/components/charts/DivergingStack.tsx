'use client'

import { useCallback, useMemo, useState } from 'react'
import { AxisBottom, AxisRight } from '@visx/axis'
import { GridColumns, GridRows } from '@visx/grid'
import { Group } from '@visx/group'
import { ParentSize } from '@visx/responsive'
import { scaleBand, scaleLinear } from '@visx/scale'
import { BarStack, Line, Polygon } from '@visx/shape'
import { signed } from '@/lib/format'
import { ChartKey } from './ChartKey'
import { ChartTip, useChartTip } from './ChartTip'
import {
  AXIS_UNIT_PX,
  AXIS_BOTTOM_GUTTER,
  axisGutter,
  axisTicks,
  barBand,
  CHART_FONT,
  gridInk,
  seriesColor,
  stackExtent,
  textUnits,
  ZERO_DASH,
  type ChartTokens,
} from './theme'
import { useChartTheme } from './useChartTheme'

/* 발산 스택 — **양수는 0 위, 음수는 0 아래.** 합계는 삼각 마커.
 *
 * ── 왜 visx 인가 (2026-11-09) ────────────────────────────────────────────────
 * [OWNER 2026-11-09] 「차팅은 앞으로 Chart by TradingView 로 전부 교체, 이걸로 고정」인데
 * **`lightweight-charts` 에 «쌓은 막대»가 없다**(히스토그램은 있고 쌓기가 없다). ⇒ 「자연스럽고
 * 최대한 라이브러리를 존중하는 방법으로」 ⇒ `visx` 의 `BarStack` 이다.
 * ★ ECharts 의 `stackStrategy: 'samesign'` 자리에 **`offset="diverging"`** 이 있다 — 둘 다
 *   d3 의 `stackOffsetDiverging` 과 같은 말이고, 그 한 낱말이 발산 스택을 만든다.
 *   `none` 으로 두면 음수가 양수 더미 위에서 아래로 자라 **0 선이 뜻을 잃는다.**
 *
 * 왜 이 모양인가: 주체별 순매수는 「누가 샀고 누가 팔았나」와 「시장 전체로 얼마가 들어왔나」
 * 두 질문을 **같이** 받는다. 한쪽으로만 쌓으면(일반 누적 막대) 산 쪽과 판 쪽이 서로를 지워
 * 둘 다 안 보이고, 그룹 막대로 펼치면 전체 합을 눈으로 더해야 한다. 0 을 기준으로 갈라 쌓고
 * 합계를 **따로 찍으면** 둘이 한 그림에 선다.
 *
 * ★ 합계 마커가 «쌓은 막대와 맞는» 수여야 한다. 그래서 `totals` 에는 원천의 `총거래` 가
 *   아니라 **쌓은 값들의 합**이 들어온다(덤프가 그렇게 넘긴다). 원천 총거래와 0.06% 쯤
 *   다르고, 그 차는 그림이 아니라 표에서 나란히 보인다 — 그림이 대사까지 하려 들면 어느
 *   수가 막대인지 못 읽는다.
 *
 * ★★ **좋/나쁨 색을 쓰지 않는다.** `--sr-good`/`--sr-bad` 는 [OWNER 2026-11-02] 로
 *   **「우리에게 좋은가」** 하나만 뜻한다. 쌓는 것은 분류별 **수량**이고, 「외국인이 샀다」가
 *   우리에게 좋은지는 **우리 북을 알아야** 말할 수 있다. 색은 **계열색**(분류 구분)이고
 *   부호는 **자리**(0 위냐 아래냐)가 말한다.
 *
 * ── 2026-11-03 오너 지적으로 고친 넷 (전부 그대로 옮겼다) ───────────────────
 * ① **11분류가 전부 파랑이었다.** 이제 열한 색이고 재서 골랐다(`theme.ts` 머리).
 * ② **막대가 굵고 사이가 비었다.** 폭을 `theme.ts::barBand` 가 칸 수로 정하고, 범주축에
 *    **세로 격자선**이 생겨 막대가 제 칸 안에 선다(공중에 뜨지 않는다).
 * ③ **값 라벨이 합계 삼각과 겹쳤다.** 칸이 **여덟 이하일 때만** 적고 라벨을 띄웠다.
 * ④ **값 범위가 좁아 빈 공간이 대부분이었다.** `stackExtent` 가 양수 더미·음수 더미·합계
 *    마커의 끝을 보고 축을 잡는다.
 * ⑤ **범례 11개가 한 줄을 다 먹었다.** 그림 밖 HTML 칩(`ChartKey`)으로 옮겼다.
 *
 * ⚠ `next/dynamic({ ssr: false })` 를 **안 쓴다.** Next 16 에서 `ssr: false` 는 서버
 * 컴포넌트 안에서 금지돼 있고(던진다) 이 그림을 쓰는 화면은 전부 서버 컴포넌트다. 대신
 * **토큰이 effect 뒤에 오므로**(`useChartTheme`) SSR 에서는 빈 상자만 나가고 브라우저에서
 * 한 번 그린다.
 */

export type StackSeries = {
  name: string
  /** `categories` 와 같은 길이. 못 잰 칸은 `null` — **0 이 아니다.** */
  values: (number | null)[]
}

/** 합계 수를 막대 위에 적는 칸 수 상한. 넘으면 글자끼리 겹친다 —
 *  Koyfin 실측도 같다(점이 적으면 라벨, 많으면 배지·툴팁). */
const LABEL_MAX_CATEGORIES = 8

/** 합계 삼각의 **외접반지름**. ECharts 판 `symbolSize: 7`(지름)과 같은 그림이고
 *  램프의 4 를 쓴다 — 삼각의 높이가 `1.5 × 4 = 6` 이다. */
const TOTAL_R = 4

export function DivergingStack({
  categories,
  series,
  totals,
  unit,
  caption,
  height,
  totalLabels,
}: {
  /** x축 — 테너·날짜·연도. */
  categories: string[]
  /** 분류별 막대. 순서가 계열색 번호다. */
  series: StackSeries[]
  /** 합계 마커. `null` 칸은 찍지 않는다(못 잰 것을 0 으로 찍지 않는다). */
  totals?: (number | null)[]
  /** 수의 단위 — 툴팁·열쇠와 읽어 주는 글에만. 숫자마다 붙이지 않는다. */
  unit: string
  /** 그림이 말하는 것 한 줄. 스크린리더가 읽는다(수는 아래 표가 들고 있다). */
  caption: string
  height?: number
  /** 합계 수를 막대 위에 적나. 안 주면 칸이 적을 때만 적는다(많으면 서로 겹친다). */
  totalLabels?: boolean
}) {
  const t = useChartTheme()
  /** 꺼 둔 계열. 열쇠 칩이 켜고 끈다 — 11분류가 쌓이면 하나를 빼고 보는 것이 읽는 방법이다. */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())

  const toggle = useCallback((name: string) => {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }, [])

  const keyItems = useMemo(
    () => (t ? series.map((s, i) => ({ name: s.name, color: seriesColor(t, i) })) : []),
    [series, t],
  )

  return (
    <div className="flex flex-col">
      {/* 열쇠가 그림 **위**에 선다 — Koyfin 이 칩을 차트 위에 두는 자리와 같다. */}
      {keyItems.length > 0 && (
        <ChartKey items={keyItems} hidden={hidden} onToggle={toggle} note={unit} />
      )}
      {/* 고를 것이 없는 그림이라 `role="img"` 가 맞다(프런트 규약은 **고를 것이 있는** 그림에
          `role="img"` 를 금한다 — 고르는 일은 위의 칩이 하고 그건 버튼이다).
          수는 같은 화면의 표가 전부 들고 있다. */}
      <div
        role="img"
        aria-label={caption}
        style={{ height: height ?? 'var(--chart-h)', width: '100%' }}
      >
        {t && (
          <ParentSize debounceTime={60}>
            {({ width, height: h }) =>
              width > 0 && h > 0 ? (
                <DivergingStackFigure
                  width={width}
                  height={h}
                  t={t}
                  categories={categories}
                  series={series}
                  hidden={hidden}
                  totals={totals}
                  unit={unit}
                  totalLabels={totalLabels}
                />
              ) : null
            }
          </ParentSize>
        )}
      </div>
    </div>
  )
}

/* ══ 그림 한 장 ════════════════════════════════════════════════════════════
 * 크기와 토큰을 **받는다** — 훅도 관찰자도 없다. 그래서 `guards/chart-dom.test.ts` 가
 * 이 부품만 떠서 **DOM 으로 잴 수 있다**(캔버스 시절에는 못 하던 일이다).
 */
export function DivergingStackFigure({
  width,
  height,
  t,
  categories,
  series,
  hidden,
  totals,
  unit,
  totalLabels,
}: {
  width: number
  height: number
  t: ChartTokens
  categories: readonly string[]
  series: readonly StackSeries[]
  hidden: ReadonlySet<string>
  totals?: readonly (number | null)[]
  unit: string
  totalLabels?: boolean
}) {
  const tip = useChartTip<{ cat: string; rows: { name: string; color: string; text: string }[] }>()

  /* 축 범위는 **보이는 계열**로만 잰다. 하나를 끄면 남은 것이 그림을 다시 채워야 한다 —
   * 안 그러면 끈 계열이 차지하던 빈 자리가 그대로 남는다. */
  const visible = series.filter((s) => !hidden.has(s.name))
  const extent = stackExtent(
    visible,
    hidden.size === 0 ? totals : undefined,
    categories.length,
  )
  if (!extent) return null

  const showTotals = totalLabels ?? categories.length <= LABEL_MAX_CATEGORIES
  const yTicks = axisTicks(extent)
  const yText = (v: number) => signed(v)
  /* 값축은 **오른쪽**이다 — ECharts 판 `valueAxis` 의 기본 자리와 같다. */
  /* ⛔ **칸 이름의 «반쪽»도 자리를 먹는다 — 안 비우면 첫 글자가 잘린다.** 실측 2026-11-09:
     `flow/holdings` 의 40거래일 판에서 첫 라벨이 `09-08` 이 아니라 **`3-08`** 로 섰다.
     칸 이름은 띠 **가운데**에 서는데 첫 띠의 가운데가 그림 왼쪽 끝에 가깝기 때문이다
     (ECharts 는 `outerBoundsContain: 'axisLabel'` 이 이 자리를 제가 비웠다).
     ⇒ 양 끝 라벨의 **반폭**을 비운다. 잘림은 말줄임과 같은 등급의 읽기 결함이다. */
  const halfLabel = (s: string) => Math.ceil((textUnits(s) * AXIS_UNIT_PX) / 2)
  const right = Math.max(
    axisGutter(yTicks.map(yText)),
    halfLabel(categories[categories.length - 1] ?? ''),
  )
  const left = halfLabel(categories[0] ?? '')
  const top = 14
  /*  ⛔ 손으로 `20` 을 적어 뒀다가 축 라벨 219건이 바닥 밖으로 2~4px 잘렸다(2026-11-11 글자
      가드). 식은 `theme.ts::AXIS_BOTTOM_GUTTER` 한 자리다 — `Scatter` 와 같이 움직인다. */
  const bottom = AXIS_BOTTOM_GUTTER
  const iw = Math.max(0, width - left - right)
  const ih = Math.max(0, height - top - bottom)
  if (iw <= 0 || ih <= 0) return null

  const band = barBand(categories.length)
  const xs = scaleBand<string>({
    domain: [...categories],
    range: [0, iw],
    padding: band.padding,
  })
  const ys = scaleLinear<number>({ domain: [extent.min, extent.max], range: [ih, 0] })

  /* ★★★ **칸 이름이 겹치면 «세어서» 건너뛴다 — 라이브러리에 안 맡긴다.**
     2026-11-11 글자 가드 실측: `flow/daily` 1200px 에서 칸 열둘(「국고 2Y」「국고 3Y」…)의
     이름이 **12px 씩 겹쳤다**(55건). visx 는 ECharts 의 `interval:'auto'` 같은 자동 건너뛰기가
     없어 띠마다 라벨을 다 세운다. 겹친 글자는 읽기 어렵지만 **없는 값은 거짓**이다 — 그래서
     라벨만 건너뛰고 **막대는 전부 그린다**(값은 툴팁과 끝 배지에 그대로 있다).
     k = 가장 긴 이름 폭 ÷ 띠 간격(올림) ⇒ k 개마다 하나. 첫 칸은 늘 선다. */
  const stepPx = categories.length > 0 ? iw / categories.length : iw
  const widestPx = categories.reduce((a, c) => Math.max(a, textUnits(c) * AXIS_UNIT_PX), 0)
  const every = Math.max(1, Math.ceil((widestPx + 6) / Math.max(1, stepPx)))
  const shownCats = categories.filter((_, i) => i % every === 0)

  /* `BarStack` 은 **칸 하나가 한 줄인 표**를 받는다 — 계열 배열을 그 모양으로 뒤집는다.
     `null`(못 잰 칸)은 쌓기 셈에서 0 으로 놓이지만 **네모를 안 그린다**(아래 `raw`). */
  type Row = { cat: string } & Record<string, number>
  const rows: Row[] = categories.map((c, i) => {
    const row = { cat: c } as Row
    for (const s of visible) row[s.name] = s.values[i] ?? 0
    return row
  })
  const keys = visible.map((s) => s.name)
  /* 색은 **원래 순서**가 정한다 — 칩으로 하나를 끄면 남은 계열의 색이 바뀌면 안 된다. */
  const colorOf = (name: string) => {
    const i = series.findIndex((s) => s.name === name)
    return i < 0 ? t.ink : seriesColor(t, i)
  }
  const rawOf = (name: string, i: number) =>
    series.find((s) => s.name === name)?.values[i] ?? null

  const barW = band.maxWidth == null ? xs.bandwidth() : Math.min(band.maxWidth, xs.bandwidth())
  const dash = ZERO_DASH.join(' ')

  const totalPoints = (totals ?? []).map((v, i) => ({ v, i }))
  /* 계열을 하나라도 끄면 합계를 **숨긴다.** 남은 막대와 안 맞는 수가 되기 때문이다 —
     그림이 거짓말을 하느니 한 칸을 비우는 쪽이 맞다. */
  const showTotalMarks = hidden.size === 0

  const tipFor = (cat: string, i: number) => {
    /* 못 잰 칸(`null`)은 **줄을 만들지 않는다.** 0 으로 적으면 「안 샀다」가 된다. */
    const rowsOut = visible
      .map((s) => ({ s, v: s.values[i] ?? null }))
      .filter((e) => e.v != null)
      .map((e) => ({
        name: e.s.name,
        color: colorOf(e.s.name),
        text: `${signed(e.v as number)}${unit}`,
      }))
    const total = showTotalMarks ? (totals?.[i] ?? null) : null
    if (total != null) {
      rowsOut.push({ name: '합계', color: t.ink, text: `${signed(total)}${unit}` })
    }
    return { cat, rows: rowsOut }
  }

  return (
    <div style={{ position: 'relative', width, height }}>
      <svg width={width} height={height}>
        <Group left={left} top={top}>
          <GridRows
            scale={ys}
            width={iw}
            tickValues={yTicks}
            stroke={gridInk(t)}
            strokeWidth={t.strokeThin}
          />
          {/* 칸을 가르는 **세로 격자**(오너 지적 ②). 칸마다 줄을 그으면 어수선하므로
              ECharts 판 `categoryAxis` 와 같은 문턱 — **16 이하**에서만 켠다.
              ⚠ 줄은 칸 **사이**에 선다. `GridColumns` 에 띠 자(`scaleBand`)를 그대로 주면
                visx 가 띠의 **가운데**에 그어서 막대마다 줄이 꿰뚫고 위아래로 삐져나온다
                (실측 2026-11-09: 선이 막대 중심 91.8 에 섰다). ECharts 의 범주축 `splitLine`
                은 칸의 **경계**에 긋는다 — 그 모양을 지키려고 경계를 세는 자를 따로 준다. */}
          {categories.length <= 16 && categories.length > 1 && (
            <GridColumns
              scale={scaleLinear<number>({
                domain: [0, categories.length],
                range: [0, iw],
              })}
              tickValues={Array.from({ length: categories.length - 1 }, (_, i) => i + 1)}
              height={ih}
              stroke={gridInk(t)}
              strokeWidth={t.strokeThin}
            />
          )}
          <BarStack<Row, string>
            data={rows}
            keys={keys}
            x={(d) => d.cat}
            xScale={xs}
            yScale={ys}
            color={colorOf}
            offset="diverging"
          >
            {(stacks) =>
              stacks.map((stack) =>
                stack.bars.map((bar) => {
                  if (rawOf(stack.key, bar.index) == null) return null
                  if (!(bar.height > 0)) return null
                  return (
                    <rect
                      key={`${stack.key} ${bar.index}`}
                      x={bar.x + (xs.bandwidth() - barW) / 2}
                      y={bar.y}
                      width={barW}
                      height={bar.height}
                      fill={bar.color}
                      /* 칸과 칸 사이를 패널 바탕색 실선으로 가른다 — 같은 더미의 이웃이
                         붙어 보이지 않게. 막대가 얇아서 1px 이면 충분하다. */
                      stroke={t.card}
                      strokeWidth={t.strokeThin}
                      onMouseMove={() =>
                        tip.show({
                          left: left + bar.x + xs.bandwidth() / 2,
                          top: top + bar.y,
                          data: tipFor(categories[bar.index] as string, bar.index),
                        })
                      }
                      onMouseLeave={tip.hide}
                    />
                  )
                }),
              )
            }
          </BarStack>
          {/* 0 선 — 발산 스택에서 0 은 축이 아니라 **기준**이다. 점선이라 격자와 꼴이 다르다. */}
          {extent.min <= 0 && extent.max >= 0 && (
            <Line
              from={{ x: 0, y: ys(0) }}
              to={{ x: iw, y: ys(0) }}
              stroke={t.strong}
              strokeWidth={t.strokeThin}
              strokeDasharray={dash}
            />
          )}
          {showTotalMarks &&
            totalPoints.map(({ v, i }) => {
              if (v == null) return null
              const cx = (xs(categories[i] as string) ?? 0) + xs.bandwidth() / 2
              const cy = ys(v)
              return (
                <Group key={`tot ${i}`}>
                  <Polygon
                    sides={3}
                    size={TOTAL_R}
                    rotate={90}
                    center={{ x: cx, y: cy }}
                    fill={t.ink}
                  />
                  {showTotals && (
                    <text
                      className="sr-axis"
                      x={cx}
                      y={v < 0 ? cy + TOTAL_R + 5 : cy - TOTAL_R - 5}
                      textAnchor="middle"
                      dy={v < 0 ? '0.8em' : '0'}
                      fill={t.ink}
                      fontFamily={t.font}
                      fontWeight={CHART_FONT.weightStrong}
                    >
                      {signed(v)}
                    </text>
                  )}
                </Group>
              )
            })}
          {/* ⚠ `tickLabelProps` 를 **함수로** 넘긴다 — 객체면 visx 가 제 기본값
              (`fill:'#222'` · `fontFamily:'Arial'` · `fontSize:10`)과 합쳐서 그 셋이
              살아남는다. 치수·색은 `.sr-axis` 에서만 온다. */}
          <AxisRight
            left={iw}
            scale={ys}
            tickValues={yTicks}
            tickFormat={(v) => yText(Number(v))}
            hideAxisLine
            hideTicks
            tickLabelProps={() => ({
              className: 'sr-axis',
              dx: '0.25em',
              dy: '0.25em',
              textAnchor: 'start' as const,
              fontFamily: t.font,
            })}
          />
          <AxisBottom
            top={ih}
            scale={xs}
            tickValues={shownCats}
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
          <span>{tip.data.cat}</span>
          {tip.data.rows.map((r) => (
            <span key={r.name} style={{ display: 'block', color: r.color }}>
              {r.name} {r.text}
            </span>
          ))}
        </ChartTip>
      )}
    </div>
  )
}
