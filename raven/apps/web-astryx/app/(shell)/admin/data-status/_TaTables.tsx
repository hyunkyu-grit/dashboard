'use client'

import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'

/* FIX › 대사 — 국채선물 지표의 **원장 표 셋**(종별 전수 · 가드 원장 · 원천 모순).
 *
 * ★★★ **옛 `scan/ta/_Tables.tsx` 에서 옮겨 왔다 — 2026-11-23.** Rule Test 탭이 통째로
 *   빠지면서(SCAN 이 셋으로 준다) 「지표 N종 — 지금 자리」 표(`CatalogTable`)는 **같이
 *   지웠다** — 그 표를 그리던 화면이 없어졌고, 소비자 없는 부품은 다음 사람이 되살린다.
 *   원장 셋은 **FIX 가 그리고 있었으므로**(`admin/data-status?v=recon`) 여기로 온다.
 *
 * ★★ **수준은 잉크다** — 지표 값에 색을 안 입힌다. 「RSI 70」이 우리에게 좋은지는
 *   포지션이 말하고 화면은 포지션을 모른다.
 * ⚠ 묶음 이름은 **그 묶음의 첫 줄에만** 찍는다(옛 화면 그대로) — 줄마다 찍으면 값 관문의
 *   줄 열쇠가 뭉쳐 수십 줄이 한 줄이 된다.
 */
type Row<T> = T & Record<string, unknown>

function txt<T>(
  key: string,
  header: string,
  width: number,
  pick: (r: T) => string,
  kind: 'ink' | 'muted' | 'num' = 'ink',
): TableColumn<Row<T>> {
  return {
    key,
    header,
    width: width === 0 ? proportional(1) : pixel(width),
    ...(kind === 'num' ? {align: 'end' as const} : {}),
    renderCell: (r) =>
      kind === 'muted' ? (
        <Text type="supporting" color="secondary">
          {pick(r)}
        </Text>
      ) : (
        <Text hasTabularNumbers={kind === 'num'}>{pick(r)}</Text>
      ),
  }
}

export type FullRow = {
  key: string
  group: string
  family: string
  member: string
  value: string
  unit: string
  obs: string
  bounded: string
  note: string
}

export function FullTable({rows}: {rows: readonly FullRow[]}) {
  return (
    <Table<Row<FullRow>>
      data={rows as Row<FullRow>[]}
      idKey="key"
      density="compact"
      columns={[
        txt<FullRow>('group', '묶음', 104, (r) => r.group, 'muted'),
        txt<FullRow>('family', '지표', 160, (r) => r.family),
        txt<FullRow>('member', '수', 136, (r) => r.member),
        txt<FullRow>('value', '값', 104, (r) => r.value, 'num'),
        txt<FullRow>('unit', '단위', 88, (r) => r.unit, 'muted'),
        txt<FullRow>('obs', '관측', 88, (r) => r.obs, 'num'),
        txt<FullRow>('bounded', '정의역', 112, (r) => r.bounded, 'muted'),
        txt<FullRow>('note', '적어 둔 것', 0, (r) => r.note, 'muted'),
      ]}
    />
  )
}

/* ── ③ 가드 원장 ────────────────────────────────────────────────────────── */
export type GuardRow = {key: string; name: string; expect: string; got: string; passed: string}

export function GuardTable({rows}: {rows: readonly GuardRow[]}) {
  return (
    <Table<Row<GuardRow>>
      data={rows as Row<GuardRow>[]}
      idKey="key"
      density="compact"
      columns={[
        txt<GuardRow>('name', '가드', 240, (r) => r.name),
        txt<GuardRow>('expect', '기대', 0, (r) => r.expect, 'muted'),
        txt<GuardRow>('got', '실측', 240, (r) => r.got, 'muted'),
        txt<GuardRow>('passed', '결과', 96, (r) => r.passed),
      ]}
    />
  )
}

/* ── ④ 원천이 자기 자신과 모순인 자리 ──────────────────────────────────── */
export type DefectRow = {
  key: string
  instrument: string
  table: string
  label: string
  rows: string
  worst: string
  dates: string
}

export function DefectTable({rows}: {rows: readonly DefectRow[]}) {
  return (
    <Table<Row<DefectRow>>
      data={rows as Row<DefectRow>[]}
      idKey="key"
      density="compact"
      columns={[
        txt<DefectRow>('instrument', '종목', 160, (r) => r.instrument),
        txt<DefectRow>('table', '표', 200, (r) => r.table, 'muted'),
        txt<DefectRow>('label', '무엇이', 200, (r) => r.label),
        txt<DefectRow>('rows', '행', 88, (r) => r.rows, 'num'),
        txt<DefectRow>('worst', '최대 이탈', 112, (r) => r.worst, 'num'),
        txt<DefectRow>('dates', '날', 0, (r) => r.dates, 'muted'),
      ]}
    />
  )
}
