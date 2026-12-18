'use client'

import { seriesColor } from '../charts/series'

/* 커브 섹션의 작은 컨트롤 넷 — **한 벌**로 둔다.
 *
 * ⚠ 탭마다 따로 지으면 다섯 가지 모양이 된다(이 리포가 「부품은 한 벌」을 네 번 적었다).
 * ⚠ 값은 전부 토큰에서 온다 — 여기 hex 도 날 px 도 없다.
 */

/* ★ 높이는 **칩 토큰**(`--row-chip` 28px). 2026-11-12 까지 `--row-colhead`(표 머리
   **40px**)였다 — 작은 컨트롤이 표 머리 높이로 서 있었다(`globals.css` 주석). */
const BTN =
  'text-label h-[var(--row-chip)] rounded-control px-2 whitespace-nowrap ' +
  'border border-[var(--color-hairline)] bg-[var(--color-card)] ' +
  'text-[var(--color-fg-secondary)] hover:bg-[var(--color-surface-2)]'
const BTN_ON =
  'text-label h-[var(--row-chip)] rounded-control px-2 whitespace-nowrap ' +
  'border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] text-[var(--color-fg)]'

/** 기간 고르개. 탭마다 보기가 달라서 **목록을 받는다**(크레딧은 1D|5D|21D|MTD). */
export function PeriodToggle<T extends string>({
  options,
  value,
  onChange,
  label = '기간',
  disabled,
  disabledWhy,
}: {
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label?: string
  /** 못 쓰는 보기들. **지우지 않고 끈다** — 지우면 「원래 없는 것」으로 읽힌다. */
  disabled?: readonly T[]
  /** 왜 못 쓰나. 끄기만 하고 까닭을 안 적으면 「고장」으로 읽힌다. */
  disabledWhy?: string
}) {
  return (
    <span className="flex items-center gap-1" role="group" aria-label={label}>
      {options.map((o) => {
        const off = disabled?.includes(o.id) ?? false
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === value}
            disabled={off}
            title={off ? disabledWhy : undefined}
            className={`${o.id === value ? BTN_ON : BTN}${off ? ' opacity-40' : ''}`}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        )
      })}
    </span>
  )
}

/** 그림의 **가로 범위** 단추. 명세: MTD 1M QTD 3M 6M YTD 1Y 3Y 5Y. */
export const RANGES = [
  { id: 'mtd', label: 'MTD', days: null },
  { id: '1m', label: '1M', days: 21 },
  { id: 'qtd', label: 'QTD', days: null },
  { id: '3m', label: '3M', days: 63 },
  { id: '6m', label: '6M', days: 126 },
  { id: 'ytd', label: 'YTD', days: null },
  { id: '1y', label: '1Y', days: 252 },
  { id: '3y', label: '3Y', days: 756 },
  { id: '5y', label: '5Y', days: 1260 },
] as const

export type RangeId = (typeof RANGES)[number]['id']

export function RangeButtons({
  value,
  onChange,
}: {
  value: RangeId
  onChange: (v: RangeId) => void
}) {
  return (
    <span className="flex flex-wrap items-center gap-1" role="group" aria-label="보는 범위">
      {RANGES.map((r) => (
        <button
          key={r.id}
          type="button"
          aria-pressed={r.id === value}
          className={r.id === value ? BTN_ON : BTN}
          onClick={() => onChange(r.id)}
        >
          {r.label}
        </button>
      ))}
    </span>
  )
}

/** 묵은 계열 표시. **「stale」이라고만 적지 않는다** — 멈춘 날짜를 적는다. */
export function StaleChip({ lastAt }: { lastAt: string }) {
  return (
    <span
      className="text-label rounded-control px-1 whitespace-nowrap text-[var(--color-accent)]"
      title={`이 계열의 마지막 자료는 ${lastAt} 이고 탭의 기준일과 다르다 — 아래 패널에서 뺐다`}
    >
      {lastAt}
    </span>
  )
}

/** 고른 계열 칩 — 색 점 + 이름 + 끄는 단추. */
export function SeriesChip({
  id,
  label,
  onRemove,
}: {
  id: string
  label: string
  onRemove: () => void
}) {
  return (
    <span className="text-label flex items-center gap-1 rounded-control border border-[var(--color-hairline)] px-1">
      <span
        aria-hidden
        className="inline-block"
        style={{
          width: 'var(--spacing-2)',
          height: 'var(--chart-stroke)',
          background: seriesColor(id),
        }}
      />
      <span className="whitespace-nowrap text-[var(--color-fg-secondary)]">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${label} 빼기`}
        className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
      >
        ×
      </button>
    </span>
  )
}

/** 「i」 — 표 이름·경로·행 수처럼 **화면에 안 쓰는 것**이 여기 들어간다(명세). */
export function InfoDot({ text }: { text: string }) {
  return (
    <span
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
      className="text-label inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-fg-muted)]"
    >
      i
    </span>
  )
}
