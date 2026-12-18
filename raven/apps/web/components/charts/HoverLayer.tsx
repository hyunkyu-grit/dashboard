'use client'

import { useState } from 'react'
import { CHART_FONT } from './theme'

/* 손수 SVG 그림(`FitChart`·`RangeDots`)의 **말풍선 층**.
 *
 * [OWNER 2026-11-16] 「왜 손대면 말풍선 안 뜨냐 — 다 하게 해주라 그랬지」. LWC 그림은
 * `TimeSeries` 가 십자선에 붙여 띄우는데, 손수 SVG 쪽은 아예 없었다. 저쪽과 **같은 모양**
 * (세로선 + 계열별 말풍선 · 35% 넘으면 왼쪽으로 뒤집기 · 흰 바탕)을 여기서 낸다.
 *
 * ★ 그림 상자(`position: relative`)에 **덮어 깔리는 한 겹**이다. 부모는 서버 부품이어도
 *   되고, 넘어오는 것은 **수와 글자뿐**(함수 없음)이라 RSC 경계를 지난다.
 * ★ x 는 **자리순**이다(`xAt(i, n)` 과 같은 식) — 커서 비율로 칸을 고르고 그 칸의 값을 읽는다. */

export type HoverSeries = {
  id: string
  name: string
  color: string
  /** 칸마다 이미 **글자로 바꾼** 값. `null` 이면 그 칸에 안 뜬다. */
  text: readonly (string | null)[]
  /** 0~100 세로 자리. 말풍선을 그 높이에 건다. 없으면 차례대로 쌓는다. */
  y?: readonly (number | null)[]
}

const GAP = 22
const FLIP_AT = 0.35

export function HoverLayer({
  n,
  series,
  labels,
  inset = 0,
}: {
  /** 칸 수. `FitChart` 의 `n` 과 같은 수여야 세로선이 점에 선다. */
  n: number
  series: readonly HoverSeries[]
  /** 칸 이름(날짜·테너·창). 없으면 머리줄을 안 세운다. */
  labels?: readonly string[]
  /** 막대 그림처럼 칸 가운데가 밀려 있으면 그만큼(%) 민다. */
  inset?: number
}) {
  const [at, setAt] = useState<{ i: number; x: number } | null>(null)
  if (n <= 0 || series.length === 0) return null

  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width <= 0) return
    const r = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
    const i = n === 1 ? 0 : Math.round(r * (n - 1))
    setAt({ i, x: r })
  }

  const rows =
    at == null
      ? []
      : series
          .map((s, k) => ({ s, text: s.text[at.i] ?? null, y: s.y?.[at.i] ?? null, k }))
          .filter((r): r is { s: HoverSeries; text: string; y: number | null; k: number } => r.text != null)
  const flip = at != null && at.x > FLIP_AT
  //   말풍선 세로 자리 — 값이 있으면 그 높이, 없으면 위에서부터 차례로. 겹치면 22px 씩 민다.
  const placed = rows.map((r, idx) => ({ ...r, top: r.y == null ? 8 + idx * GAP : 0, pct: r.y }))

  return (
    <div
      className="absolute inset-0 z-10"
      onPointerMove={pick}
      onPointerLeave={() => setAt(null)}
      role="presentation"
    >
      {at != null && (
        <>
          {/* 세로선 — 어느 칸을 읽고 있는지. */}
          <span
            aria-hidden
            className="absolute top-0 bottom-0 w-px bg-[var(--color-fg-muted)]"
            style={{ left: `${n === 1 ? 50 : (at.i / (n - 1)) * 100 + inset}%` }}
          />
          <span
            className="sr-tnum absolute rounded-control border border-[var(--color-hairline)] bg-[var(--color-popover)] px-1"
            style={{
              top: 0,
              ...(flip ? { right: `${100 - at.x * 100}%`, marginRight: 4 } : { left: `${at.x * 100}%`, marginLeft: 4 }),
              fontSize: CHART_FONT.tooltip,
              lineHeight: '16px',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            {labels?.[at.i] ?? `${at.i + 1} / ${n}`}
          </span>
          {placed.map((r, idx) => (
            <span
              key={r.s.id}
              className="sr-tnum absolute flex items-center gap-1.5 rounded-control border border-[var(--color-hairline)] bg-[var(--color-popover)] px-1"
              style={{
                ...(r.pct == null
                  ? { top: 20 + idx * GAP }
                  : { top: `${r.pct}%`, transform: 'translateY(-50%)' }),
                ...(flip ? { right: `${100 - at.x * 100}%`, marginRight: 4 } : { left: `${at.x * 100}%`, marginLeft: 4 }),
                fontSize: CHART_FONT.tooltip,
                lineHeight: '16px',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
              }}
            >
              <span aria-hidden style={{ width: 8, height: 8, borderRadius: 2, background: r.s.color }} />
              <span>{r.s.name}</span>
              <span className="sr-tnum">{r.text}</span>
            </span>
          ))}
        </>
      )}
    </div>
  )
}
