'use client'

import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { useState } from 'react'
import { CurveSectionChart } from '@/src/ui/chart/CurveSectionChart'
import { level, signed } from '@/src/ui/finance/formatters'
import { Panel } from '@/src/ui/shell/Panel'
import type { ScreenStatus } from '@/lib/ia'

/* 목업 02: 설명력·로딩은 **한 판**이고 「250일 / 전체」 토글이 창을 고른다(두 판 세로 쌓기 아님).
 * 자료는 서버 부품(`FactorPanels`)이 읽어 프롭으로 준다 — 여기는 모양만.
 *
 * ★ **2026-11-16 패널 안쪽을 Astryx 로 다시 지었다**(본은 `docs/rebuild/PATTERNS.md`).
 *   그림은 `CurveChart`(LWC) → `CurveSectionChart`(같은 LWC 엔진 · 같은 `curveAxis` 로그 자리).
 */

export type LoadingBlock = {
  obs: number
  tenors: string[]
  components: readonly {
    k: number
    name: string
    means: string
    share: number
    cumShare: number
    sigma: number
    loadings: number[]
  }[]
}

type Row = Record<string, unknown> & {
  key: string
  factor: string
  means: string
  share: string
  cum: string
  sigma: string
  loadings: readonly number[]
}

export function Loadings({
  blocks,
  info,
  status,
}: {
  blocks: readonly { id: string; label: string; blk: LoadingBlock }[]
  info: string
  status: ScreenStatus
}) {
  const [id, setId] = useState<string>(blocks[blocks.length - 1]?.id ?? '')
  const cur = blocks.find((b) => b.id === id) ?? blocks[0]
  if (!cur) return null
  const blk = cur.blk

  const rows: Row[] = blk.components.map((c) => ({
    key: String(c.k),
    factor: `PC${c.k} ${c.name}`,
    means: c.means,
    share: `${level(c.share, 1)}%`,
    cum: `${level(c.cumShare, 1)}%`,
    sigma: level(c.sigma, 3),
    loadings: c.loadings,
  }))

  const num = (key: string, header: string, width: number, pick: (r: Row) => string) => ({
    key,
    header: (
      <Text type="supporting" color="secondary">
        {header}
      </Text>
    ),
    width: pixel(width),
    align: 'end' as const,
    renderCell: (r: Row) => (
      <Text type="label" hasTabularNumbers>
        {pick(r)}
      </Text>
    ),
  })

  const columns: TableColumn<Row>[] = [
    {
      key: 'factor',
      header: '요인',
      width: pixel(112),
      renderCell: (r) => <Text type="label">{r.factor}</Text>,
    },
    {
      key: 'means',
      header: '무엇인가',
      width: proportional(1, { minWidth: 120 }),
      renderCell: (r) => (
        <Text type="label" color="secondary">
          {r.means}
        </Text>
      ),
    },
    //   폭은 **재서** 적는다(`PATTERNS.md` §열 폭) — Astryx 머리 칸은 안 접힌다.
    num('share', '설명력', 64, (r) => r.share),
    num('cum', '누적', 60, (r) => r.cum),
    num('sigma', '요인 σ (일, bp)', 108, (r) => r.sigma),
    ...blk.tenors.map((t, i) => num(`t${i}`, t, 56, (r) => signed(r.loadings[i] ?? null, 2))),
  ]

  return (
    <Panel
      title="주성분 로딩 · IRS"
      source={`관측 ${blk.obs}일 · bp`}
      info={info}
      status={status}
      fill
      actions={
        <SegmentedControl label="창" value={cur.id} onChange={setId}>
          {blocks.map((b) => (
            <SegmentedControlItem key={b.id} value={b.id} label={b.label} />
          ))}
        </SegmentedControl>
      }
    >
      <CurveSectionChart
        tenors={blk.tenors}
        series={blk.components.map((c) => ({
          id: `pc${c.k}`,
          label: `PC${c.k} ${c.name} (1σ, bp)`,
          values: c.loadings,
        }))}
        digits={2}
        height={200}
        label={`주성분 로딩 ${blk.components.length}인자 · 테너 ${blk.tenors.length} · 관측 ${blk.obs}일`}
      />
      <Table data={rows} columns={columns} idKey="key" density="compact" dividers="rows" />
    </Panel>
  )
}
