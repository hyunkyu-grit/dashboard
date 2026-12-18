'use client'

import { useState } from 'react'
import { PANEL_BOX, PANEL_HEAD } from '../Panel'
import { Unit } from '../prim/Unit'
import { PeriodToggle } from './controls'
import { type Good, positionTint, quartileCuts, signedStepTint } from './heat'

/* 행렬 — 금리·스프레드 탭이 **이 하나**를 쓴다(감사 2026-11-12 D5 · FIX_SPEC §4.2).
 *
 *   열 폭    줄머리 56px · 나머지 등분(`<colgroup>` — 고정 레이아웃은 colgroup 이 있을 때만 선다)
 *   머리 줄  바탕 `--color-surface-2` · 글자 `--color-fg-secondary` 11px
 *   값       가운데 · `sr-tnum` · 단위는 **첫 줄 끝에만**(`3.632%`)
 *   선       칸마다 `0.5px solid --color-hairline`
 *   색 토글  머리 오른쬽 `색 없음 · 1D 변화 · 1Y 자리`, 기본 **1D 변화**
 *            1D 변화 = 좋/나쁨 토큰 4단(분위) · 1Y 자리 = 단색 파랑 4단 · 색 없음 = 전부 카드색
 *   높이     **내용 높이**(`flex: none`) — 아래 빈 띠가 없다. 남는 자리는 왼쬽 표가 가져간다.
 *
 * ⚠ 흰 칸이 없다 — 못 잰 칸은 `-` 에 카드색이다. 0 으로 칠하면 「안 움직였다」가 되고 그건 거짓이다.
 * ⚠ 농도 범례를 안 단다 — 코이핀 행렬 둘 어디에도 색 눈금이 없다(`guards/spread-matrix.test.ts`).
 */

export type MatrixCell = {
  value: number | null
  text: string
  /** 1D 변화(bp). 색 토글 「1D 변화」가 읽는다. 없으면 그 칸은 안 칠한다. */
  d1?: number | null
  /** 1년 범위 안의 자리(%). 색 토글 「1Y 자리」가 읽는다. */
  pct?: number | null
  /** 이 칸을 누르면 켜질 계열. 없으면 안 눌린다. */
  seriesId?: string
}

const PAINTS = [
  { id: 'none', label: '색 없음' },
  { id: 'd1', label: '1D 변화' },
  { id: 'pct', label: '1Y 자리' },
] as const
type Paint = (typeof PAINTS)[number]['id']

/* FIX_SPEC §4.2 — 줄머리 열의 폭과 칸 선. 램프 밖의 수지만 명세가 못박은 둘이다. `0.5px` 은
   `--mark-hair`(1px)와 다른 수라 인라인으로 둔다 — `spreads.css` 는 날 px 가드가 막는다. */
const ROW_HEAD_W = '56px'
const CELL_BORDER = '0.5px solid var(--color-hairline)'

export function HeatMatrix({
  title,
  meta,
  info,
  rowHead = '구간',
  rowLabels,
  colLabels,
  cells,
  unit,
  good = 'down',
  onPick,
}: {
  title: string
  meta?: string
  info?: React.ReactNode
  /** 줄머리 열의 머리 글자. */
  rowHead?: string
  rowLabels: readonly string[]
  colLabels: readonly string[]
  /** `cells[row][col]`. */
  cells: readonly (readonly MatrixCell[])[]
  /** 첫 줄 끝에 한 번 붙는 단위(`%`·`bp`). */
  unit?: string
  /** 1D 변화의 좋/나쁨 축. 금리·스프레드는 내리면 좋다. */
  good?: Good
  onPick?: (seriesId: string) => void
}) {
  const [paint, setPaint] = useState<Paint>('d1')
  const cuts = quartileCuts(cells.flat().map((c) => c.d1))
  const bgOf = (c: MatrixCell | undefined) => {
    if (!c || c.value == null) return undefined
    if (paint === 'd1') return signedStepTint(c.d1, cuts, good)
    if (paint === 'pct') return positionTint(c.pct)
    return undefined
  }

  return (
    <section className={`${PANEL_BOX} shrink-0`}>
      <header
        className={`${PANEL_HEAD} shrink-0 border-b border-[var(--color-hairline)]`}
        style={{ height: 'var(--row-head)' }}
      >
        <h2 className="whitespace-nowrap" style={{ font: 'var(--text-panel)' }}>
          {title}
        </h2>
        <span className="text-label flex items-center gap-2 text-[var(--color-fg-muted)]">
          {meta}
          {info}
        </span>
        <span className="ml-auto flex items-center">
          <PeriodToggle label="칸 색" options={PAINTS} value={paint} onChange={setPaint} />
        </span>
      </header>
      <table className="sr-table w-full" style={{ fontSize: 'var(--text-cell)' }}>
        <colgroup>
          <col style={{ width: ROW_HEAD_W }} />
          {colLabels.map((c) => (
            <col key={c} style={{ width: `calc((100% - ${ROW_HEAD_W}) / ${colLabels.length})` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {[rowHead, ...colLabels].map((c) => (
              <th
                key={c}
                scope="col"
                className="whitespace-nowrap bg-[var(--color-surface-2)] text-center text-[var(--color-fg-secondary)]"
                style={{ fontSize: 'var(--text-label)', border: CELL_BORDER }}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowLabels.map((r, ri) => (
            <tr key={r}>
              <th
                scope="row"
                className="whitespace-nowrap text-center"
                style={{ fontSize: 'var(--text-label)', border: CELL_BORDER }}
              >
                {r}
              </th>
              {colLabels.map((c, ci) => {
                const cell = cells[ri]?.[ci]
                const none = cell?.value == null
                const pick = cell?.seriesId
                const body = (
                  <span className="sr-tnum">
                    {cell?.text ?? '-'}
                    {ri === 0 && !none && unit ? <Unit>{unit}</Unit> : null}
                  </span>
                )
                return (
                  <td
                    key={c}
                    className={`text-center ${none ? 'text-[var(--color-fg-muted)]' : ''}`}
                    style={{ border: CELL_BORDER, background: bgOf(cell) }}
                  >
                    {pick && onPick ? (
                      <button type="button" onClick={() => onPick(pick)} className="w-full text-center">
                        {body}
                      </button>
                    ) : (
                      body
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
