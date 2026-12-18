'use client'

import { useState } from 'react'
import { seriesColor } from '../charts/series'
import { PANEL_BOX, PANEL_HEAD } from '../Panel'
import { ScrollPort } from '../ScrollPort'
import { StaleChip } from './controls'

/* 빽빽한 목록 — 커브 섹션 네 탭(금리·스프레드·크레딧·변동성)이 **이 하나**를 쓴다.
 *
 * [OWNER 2026-11-04 명세] 「group header rows (name, short note, collapse, select-all);
 * rows on one CSS grid `28px | name | level | chg | extra`; checkbox per row; checked row
 * = 3px series swatch + tinted background; max 8 checked (9th disabled with tooltip);
 * internal scroll only.」
 *
 * ★★★ **격자가 한 벌이다.** 줄마다 제 `grid-template-columns` 를 쓰면 묶음마다 수 열이
 *   어긋나고, 그러면 세로로 훑어 비교할 수 없다 — 빽빽한 목록의 존재 이유가 사라진다.
 *   그래서 격자는 `.cv-row`(globals.css) 한 자리에 산다.
 *
 * ★★ **여덟에서 멈춘다.** 색이 열한 칸이고 그 위로는 선끼리 구별이 안 된다. 아홉째를
 *   조용히 무시하면 「왜 안 켜지지」가 되므로 **끄고 까닭을 단다**(`title`).
 *
 * ⚠ 묵은 계열은 줄에 날짜 칩이 서고 **아래 패널에서 빠진다**(명세의 data rule).
 *   여기서는 칩만 세우고, 빼는 일은 탭이 한다 — 목록이 남의 패널을 알면 안 된다.
 */

/** 한 줄. `id` 는 **계열색 지도의 열쇠**이자 고른 것의 신원이다. */
export type ListRow = {
  id: string
  label: string
  /** 수 셋. `null` 은 못 잰 것이고 0 이 아니다. 글자 대신 마디(`<b>`)를 줄 수도 있다 — |z|≥2 굵게. */
  cells: readonly (React.ReactNode | null)[]
  /** 이 계열의 마지막 날짜가 탭 기준일과 다르면 그 날짜. */
  staleAt?: string | null
  /** 고를 수 없는 줄(참고용). 체크칸이 빈다. */
  pickable?: boolean
}

export type ListGroup = {
  id: string
  label: string
  /** 묶음 머리의 짧은 덧말 — 「10Y vs 3Y」 같은 것. */
  note?: string
  /** 묶음 머리에 찍는 색 점(크레딧의 섹터색). */
  dotColor?: string
  /** 고르는 단위가 **줄이 아니라 묶음**일 때(크레딧 — 그림이 섹터마다 한 선이다).
   *  주면 머리에 체크칸이 서고 「전부 켜기」 대신 이것이 선다. */
  pickId?: string
  rows: readonly ListRow[]
}

export const MAX_CHECKED = 8

export function DenseList({
  title,
  groups,
  columns,
  checked,
  onToggle,
  actions,
}: {
  title: string
  groups: readonly ListGroup[]
  /** 수 열 머리. **단위는 여기 적는다** — 칸마다 적지 않는다(명세).
   *  `width` 는 가장 넓은 **서식된** 값에 맞춘 `ch` — 말줄임 금지라 좁히면 터진다. */
  /** `help` 는 열 머리의 **한 줄 정의**(DEFS-LOCK D1) — 네이티브 tooltip 으로 선다. */
  columns: readonly { label: string; width?: string; help?: string }[]
  checked: readonly string[]
  onToggle: (id: string) => void
  /** 머리 오른쪽 — 기간 고르개·보기 토글. */
  actions?: React.ReactNode
}) {
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const full = checked.length >= MAX_CHECKED

  /*  격자를 **열 수에서** 짓는다. 열이 셋일 때만 되는 틀을 쓰면 「열 3/6」 고르개가
      섰을 때 수가 열에서 어긋난다 — 그러면 세로로 훑어 비교할 수 없다. */
  const style = {
    gridTemplateColumns: `28px minmax(0, 1fr) ${columns
      .map((c) => c.width ?? '7ch')
      .join(' ')}`,
  } as React.CSSProperties

  return (
    <section className={`${PANEL_BOX} min-h-0 flex-1`}>
      <header
        className={`${PANEL_HEAD} shrink-0 border-b border-[var(--color-hairline)]`}
        style={{ height: 'var(--row-head)' }}
      >
        <h2 className="whitespace-nowrap" style={{ font: 'var(--text-panel)' }}>
          {title}
        </h2>
        <span className="ml-auto flex items-center gap-2">{actions}</span>
      </header>

      {/* 열 머리 — 줄과 **같은 격자**라야 수가 열에 선다. */}
      <div
        className="cv-row shrink-0 border-b border-[var(--color-hairline)] text-[var(--color-fg-muted)]"
        style={{ ...style, height: 'var(--row-colhead)', fontSize: 'var(--text-label)' }}
      >
        <span />
        <span className="text-left">이름</span>
        {columns.map((c) => (
          <span key={c.label} title={c.help}>
            {c.label}
          </span>
        ))}
      </div>

      {/* 넘치면 **여기가** 구른다 — 패널은 안 자란다(명세 「internal scroll only」). */}
      <ScrollPort label={title} className="min-h-0 min-w-0 flex-1">
        {groups.map((g) => {
          const ids = g.rows.filter((r) => r.pickable !== false).map((r) => r.id)
          const allOn = ids.length > 0 && ids.every((i) => checked.includes(i))
          return (
            <div key={g.id}>
              <div
                className="cv-row sticky top-0 z-10 border-b border-[var(--color-hairline)] bg-[var(--color-surface-2)]"
                style={{ ...style, fontSize: 'var(--text-label)' }}
              >
                {g.pickId ? (
                  <input
                    type="checkbox"
                    checked={checked.includes(g.pickId)}
                    disabled={!checked.includes(g.pickId) && full}
                    aria-label={g.label}
                    onChange={() => onToggle(g.pickId as string)}
                  />
                ) : (
                <button
                  type="button"
                  aria-label={`${g.label} ${folded[g.id] ? '펼치기' : '접기'}`}
                  aria-expanded={!folded[g.id]}
                  onClick={() => setFolded((f) => ({ ...f, [g.id]: !f[g.id] }))}
                  className="text-[var(--color-fg-muted)]"
                >
                  {folded[g.id] ? '▸' : '▾'}
                </button>
                )}
                <span className="flex min-w-0 items-center gap-1 text-left">
                  {g.dotColor && (
                    <span
                      aria-hidden
                      className="inline-block rounded-full"
                      style={{
                        width: 'var(--chart-dot)',
                        height: 'var(--chart-dot)',
                        background: g.dotColor,
                      }}
                    />
                  )}
                  <span className="text-[var(--color-fg)]">{g.label}</span>
                  {g.note && <span className="text-[var(--color-fg-muted)]">{g.note}</span>}
                </span>
                <span className="text-right" style={{ gridColumn: `span ${columns.length}` }}>
                  {g.pickId ? (
                    <button
                      type="button"
                      className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                      aria-label={`${g.label} ${folded[g.id] ? '펼치기' : '접기'}`}
                      aria-expanded={!folded[g.id]}
                      onClick={() => setFolded((f) => ({ ...f, [g.id]: !f[g.id] }))}
                    >
                      {folded[g.id] ? '▸' : '▾'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                      title={
                        allOn
                          ? '이 묶음을 전부 끈다'
                          : `이 묶음을 켠다 — 한 번에 ${MAX_CHECKED}개까지`
                      }
                      onClick={() => {
                        for (const i of ids) {
                          const on = checked.includes(i)
                          if (allOn ? on : !on) onToggle(i)
                        }
                      }}
                    >
                      {allOn ? '전부 끄기' : '전부 켜기'}
                    </button>
                  )}
                </span>
              </div>

              {!folded[g.id] &&
                g.rows.map((r) => {
                  const on = checked.includes(r.id)
                  const pickable = r.pickable !== false
                  const blocked = !on && full
                  return (
                    <div
                      key={r.id}
                      className="cv-row border-b border-[var(--color-hairline)]"
                      style={{
                        ...style,
                        background: on
                          ? 'color-mix(in srgb, var(--color-fg) 4%, transparent)'
                          : undefined,
                        boxShadow: on ? `inset 3px 0 0 ${seriesColor(r.id)}` : undefined,
                      }}
                    >
                      {pickable ? (
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={blocked}
                          aria-label={r.label}
                          title={
                            blocked
                              ? `한 번에 ${MAX_CHECKED}개까지 — 하나를 끄고 켜라`
                              : undefined
                          }
                          onChange={() => onToggle(r.id)}
                        />
                      ) : (
                        <span />
                      )}
                      <span className="flex min-w-0 items-center gap-1 text-left">
                        <span className="text-[var(--color-fg)]">{r.label}</span>
                        {r.staleAt && <StaleChip lastAt={r.staleAt} />}
                      </span>
                      {r.cells.map((c, i) => (
                        <span
                          // biome-ignore lint/suspicious/noArrayIndexKey: 열 자리가 열쇠다
                          key={i}
                          className={
                            c == null ? 'text-[var(--color-fg-muted)]' : 'text-[var(--color-fg)]'
                          }
                        >
                          {c ?? '-'}
                        </span>
                      ))}
                    </div>
                  )
                })}
            </div>
          )
        })}
      </ScrollPort>
    </section>
  )
}
