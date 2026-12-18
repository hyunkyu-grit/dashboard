'use client'

import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { DeltaCell } from '@/components/DeltaCell'
import { MISSING, signed } from '@/src/ui/finance/formatters'

/* 분해 표 — 최근 창의 변화를 요인 셋 + 잔차로.
 *
 * ★ **왜 파일이 따로인가.** Astryx `Table` 의 `renderCell` 은 함수 프롭이라
 *   `'use client'` 가 필요하고(`astryx component Table` 의 「Data-driven API is RSC-safe …
 *   renderCell requires a "use client" wrapper」), `FactorPanels` 는 덤프를 읽는
 *   **서버 부품**이다 ⇒ 그릴 부분만 떼어 낸다. 자료는 그대로 프롭으로 흘러온다.
 */

export type DecompRow = {
  tenor: string
  total: number | null
  parts: readonly (number | null)[]
  residual: number | null
}

type Row = Record<string, unknown> & DecompRow & { key: string; score: boolean }

export function Decomp({
  rows,
  parts,
  scores,
}: {
  rows: readonly DecompRow[]
  /** 요인 이름 — 열 머리. */
  parts: readonly string[]
  /** 맨 아래 「요인 점수」 줄. */
  scores: readonly (number | null)[]
}) {
  const data: Row[] = [
    ...rows.map((r) => ({ ...r, key: r.tenor, score: false })),
    {
      key: '요인 점수',
      tenor: '요인 점수',
      total: null,
      parts: scores,
      residual: null,
      score: true,
    },
  ]

  const head = (t: string) => (
    <Text type="supporting" color="secondary">
      {t}
    </Text>
  )

  const columns: TableColumn<Row>[] = [
    {
      key: 'tenor',
      header: '구간',
      width: proportional(1, { minWidth: 96 }),
      renderCell: (r) => <Text type="label">{r.tenor}</Text>,
    },
    {
      key: 'total',
      header: head('전체 변화'),
      width: pixel(84),
      align: 'end',
      //   금리 변화라 내리면 채권 강세다.
      renderCell: (r) =>
        r.score ? (
          <Text type="label" color="secondary">
            {MISSING}
          </Text>
        ) : (
          <DeltaCell delta={r.total} good="down" digits={2} />
        ),
    },
    ...parts.map((name, i) => ({
      key: `p${i}`,
      header: head(name),
      width: pixel(88),
      align: 'end' as const,
      renderCell: (r: Row) =>
        r.score ? (
          <Text type="label" hasTabularNumbers>
            {signed(r.parts[i] ?? null, 2)}
          </Text>
        ) : (
          //   요인 **기여도**다 — 어느 쪽이 좋은지 말할 수 없다.
          <DeltaCell delta={r.parts[i] ?? null} good="none" digits={2} />
        ),
    })),
    {
      key: 'residual',
      header: head('잔차'),
      width: pixel(72),
      align: 'end',
      renderCell: (r) =>
        r.score ? (
          <Text type="label" color="secondary">
            {MISSING}
          </Text>
        ) : (
          <DeltaCell delta={r.residual} good="none" digits={2} />
        ),
    },
  ]

  return <Table data={data} columns={columns} idKey="key" density="compact" dividers="rows" />
}
