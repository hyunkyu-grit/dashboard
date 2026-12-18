'use client'

import { useCallback, useState, type ReactNode } from 'react'
import { TooltipWithBounds } from '@visx/tooltip'
import { CHART_FONT, type ChartTokens } from './theme'

/* 그림의 **뜨는 글자** 한 벌 — visx 쪽.
 *
 * ECharts 는 `tooltip` 을 제 옵션으로 들고 있었고 `theme.ts::tooltipBox` 가 그 상자의
 * 토큰을 지었다. visx 에서는 상자가 **HTML** 이라 여기서 짓는다. 한 벌로 두는 까닭은
 * ECharts 때와 같다 — 그림마다 상자를 따로 지으면 같은 데스크에 상자가 넷이 생기고,
 * 하나를 고칠 때 셋이 남는다(`render.ts` 가 `echarts.init` 을 한 자리로 모은 그 까닭).
 *
 * ★ **`TooltipWithBounds` 를 쓰는 까닭은 «잘림»이다.** 그냥 absolute div 로 두면 패널
 *   오른쪽 끝 점의 상자가 패널 밖으로 나가 잘린다. 저 부품은 제 크기를 재서 안쪽으로
 *   뒤집는다 — 우리가 다시 짤 일이 아니다(「라이브러리를 존중한다」).
 * ⚠ `unstyled` + `applyPositionStyle` 로 **visx 의 기본 상자를 끈다.** 기본값에는
 *   흰 바탕·그림자·`font-size: 14px` 가 박혀 있어 토큰 밖 치수가 생긴다.
 */

export function ChartTip({
  t,
  left,
  top,
  children,
}: {
  t: ChartTokens
  left: number
  top: number
  children: ReactNode
}) {
  return (
    <TooltipWithBounds
      unstyled
      applyPositionStyle
      left={left}
      top={top}
      /* 치수는 램프(글자 12 · 패널 반지름 2 · 안쪽 여백 4·8), 색은 토큰이다. hex 0개. */
      style={{
        position: 'absolute',
        zIndex: 10,
        pointerEvents: 'none',
        background: 'var(--color-popover)',
        color: t.ink,
        border: `${t.strokeThin}px solid ${t.hair}`,
        borderRadius: 'var(--radius-panel)',
        padding: '4px 8px',
        fontFamily: t.font,
        fontSize: CHART_FONT.tooltip,
        fontWeight: CHART_FONT.weightBody,
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </TooltipWithBounds>
  )
}

export type ChartTipState<D> = {
  open: boolean
  left: number
  top: number
  data: D | null
  show: (a: { left: number; top: number; data: D }) => void
  hide: () => void
}

/**
 * 뜨는 글자의 **상태** 한 벌.
 *
 * ⚠ `@visx/tooltip` 의 `useTooltip` 을 그대로 쓰지 않는 까닭: 저쪽은 `tooltipData` 가
 *   `undefined` 일 수 있는 열린 상태를 허용해서 부르는 쪽마다 `?.` 가 번진다. 여기서
 *   **「열렸으면 자료가 있다」**로 좁히면 그림 쪽 코드가 자료를 그냥 읽는다.
 */
export function useChartTip<D>(): ChartTipState<D> {
  const [st, setSt] = useState<{ left: number; top: number; data: D } | null>(null)
  const show = useCallback((a: { left: number; top: number; data: D }) => setSt(a), [])
  const hide = useCallback(() => setSt(null), [])
  return {
    open: st != null,
    left: st?.left ?? 0,
    top: st?.top ?? 0,
    data: st?.data ?? null,
    show,
    hide,
  }
}
