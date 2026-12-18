'use client'

import {Button} from '@astryxdesign/core/Button'
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {signed} from '@/lib/format'

/* 시뮬레이션의 시나리오 표 — **클라이언트 쪽**(`renderCell` 은 함수라 RSC 경계를 못 넘는다).
 *
 * ★ 폭은 `lib/scenariobook::CASE_COLS` 가 정본이다. 곁칸(466px) 안에 서야 하는데 옛 판은
 *   **고정 폭만 472px** 이라 표가 568 로 서서 102px 이 잘려 있었다(실측 2026-11-23). */

export type CaseRow = Record<string, unknown> & {
  id: string
  label: string
  on: boolean
  editing: boolean
  shockBp: number
  spread1y: number
  spread10y: number
  events: number
}

export function CaseTable({
  rows,
  onToggle,
  onEdit,
}: {
  rows: readonly CaseRow[]
  onToggle: (id: string, on: boolean) => void
  onEdit: (id: string) => void
}) {
  const num = (
    key: string,
    header: string,
    p: number,
    min: number,
    of: (r: CaseRow) => number,
    muted = false,
  ): TableColumn<CaseRow> => ({
    key,
    header,
    width: proportional(p, {minWidth: min}),
    align: 'end',
    /* 목표·스프레드는 **수준**이라 색을 안 입힌다. */
    renderCell: (r) => (
      <Text hasTabularNumbers color={muted ? 'secondary' : undefined}>
        {signed(of(r), 0)}
      </Text>
    ),
  })

  const columns: TableColumn<CaseRow>[] = [
    {
      key: 'on',
      header: '켬',
      width: pixel(48),
      renderCell: (r) => (
        <CheckboxInput
          label={`${r.label} 켬`}
          isLabelHidden
          value={r.on}
          onChange={(v) => onToggle(r.id, v)}
        />
      ),
    },
    {
      key: 'label',
      header: '케이스',
      width: proportional(1, {minWidth: 84}),
      renderCell: (r) => <Text>{r.label}</Text>,
    },
    num('shockBp', '목표 (bp)', 0.8, 68, (r) => r.shockBp),
    num('spread1y', '1Y', 0.6, 50, (r) => r.spread1y, true),
    num('spread10y', '10Y', 0.6, 50, (r) => r.spread10y, true),
    num('events', '이벤트', 0.6, 50, (r) => r.events, true),
    {
      key: 'edit',
      header: '편집',
      //  ★ 「편집 중」이 72px 에서 잘렸다 - 말줄임 금지(`lib/scenariobook::CASE_COLS`).
      width: pixel(88),
      renderCell: (r) => (
        <Button
          label={r.editing ? '편집 중' : '편집'}
          variant="ghost"
          size="sm"
          onClick={() => onEdit(r.id)}
        />
      ),
    },
  ]
  return (
    <Table data={rows as CaseRow[]} columns={columns} idKey="id" density="compact" dividers="rows" />
  )
}

