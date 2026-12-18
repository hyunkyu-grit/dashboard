'use client'

import { PANEL_BOX, PANEL_HEAD } from '../Panel'
import { ScrollPort } from '../ScrollPort'
import { type Good, quartileCuts, signedStepTint } from './heat'

/* 변화 순위 — **세로 한 목록**(감사 2026-11-12 D6 · FIX_SPEC §4.4).
 *
 *   줄 = 섹터 × 테너 하나. `라벨 | 가로 막대 | 값`. 막대 길이 = |Δ| ÷ 패널 최대(공통 축).
 *   좁힘(−)이 위, 벌어짐(+)이 아래 — **변화 오름차순**(`sortTiles`). 못 잰 줄은 맨 아래.
 *   틴트 4단(분위) — 색은 좋/나쁨(좁히면 초록 · 벌어지면 빨강), 단은 크기.
 *
 * ★ 2026-11-13 까지는 섹터마다 한 열의 타일이었다(7열). 명세가 한 목록으로 바꿨다 — 열이 일곱이면
 *   섹터끼리 비교가 안 되고(열마다 제 순서), 좁은 창에서 글자가 겹쳤다.
 * ⚠ 정렬은 **값**으로 하지 글자로 하지 않는다. 못 잰 칸을 위에 두면 「가장 많이 좁혀졌다」 자리에
 *   빈 칸이 선다.
 */

export type Tile = {
  id: string
  label: string
  value: number | null
  text: string
  /** 누르면 켜질 계열. */
  seriesId?: string
}

export type TileColumn = {
  id: string
  label: string
  dotColor?: string
  tiles: readonly Tile[]
}

/** 변화 오름차순 · 못 잰 것은 뒤로. **순수 함수라 시험이 읽는다.** */
export function sortTiles<T extends Tile>(tiles: readonly T[]): T[] {
  return [...tiles].sort((a, b) => {
    const av = a.value
    const bv = b.value
    const aNull = av == null || !Number.isFinite(av)
    const bNull = bv == null || !Number.isFinite(bv)
    if (aNull && bNull) return 0
    if (aNull) return 1
    if (bNull) return -1
    return (av as number) - (bv as number)
  })
}

export function RankingTiles({
  title,
  meta,
  info,
  columns,
  good = 'down',
  onPick,
}: {
  title: string
  meta?: string
  info?: React.ReactNode
  columns: readonly TileColumn[]
  good?: Good
  onPick?: (seriesId: string) => void
}) {
  /* 섹터 열을 **한 목록으로 편다** — 줄 라벨에 섹터 이름이 든다. */
  const cuts = quartileCuts(columns.flatMap((col) => col.tiles.map((t) => t.value)))

  return (
    <section className={`${PANEL_BOX} min-h-0 flex-1`} style={{ minHeight: '200px' }}>
      <header
        className={`${PANEL_HEAD} shrink-0 border-b border-[var(--color-hairline)]`}
        style={{ height: 'var(--row-head)' }}
      >
        <h2 className="whitespace-nowrap" style={{ font: 'var(--text-panel)' }}>
          {title}
        </h2>
        <span className="text-label ml-auto flex items-center gap-2 text-[var(--color-fg-muted)]">
          {meta}
          {info}
        </span>
      </header>
      <ScrollPort label={title} className="min-h-0 min-w-0 flex-1">
        {/* 목업 06: 열마다 0선(열 이름 띠) 위에 좁힘(음수, 작은 것부터 위로 멀리), 아래에 벌어짐. */}
        <div className="grid gap-3 px-3 py-2" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
          {columns.map((col) => {
            const ts = sortTiles(col.tiles)
            const live = ts.filter((t) => t.value != null && Number.isFinite(t.value))
            const tight = live.filter((t) => (t.value as number) < 0)
            const wide = live.filter((t) => (t.value as number) >= 0)
            const pill = (t: Tile) => (
              <button
                key={t.id}
                type="button"
                disabled={!(t.seriesId && onPick)}
                onClick={() => t.seriesId && onPick?.(t.seriesId)}
                className="flex items-center justify-between gap-2 rounded-control px-2 text-left"
                style={{ height: 'var(--row-tile)', fontSize: 'var(--text-cell)', background: signedStepTint(t.value, cuts, good) }}
              >
                <span className="whitespace-nowrap">{t.label}</span>
                <span className="sr-tnum">{t.text}</span>
              </button>
            )
            return (
              <div key={col.id} className="flex min-w-0 flex-col gap-1">
                {tight.map(pill)}
                <div
                  className="text-label flex items-center justify-center rounded-control bg-[var(--color-surface-2)] text-[var(--color-fg-secondary)]"
                  style={{ height: 'var(--row-tile)' }}
                >
                  {col.label}
                </div>
                {wide.map(pill)}
              </div>
            )
          })}
        </div>
      </ScrollPort>
    </section>
  )
}
