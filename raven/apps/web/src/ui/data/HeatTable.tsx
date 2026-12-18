'use client'

/* 행렬 — **Astryx `Table` 판.** 옛 `components/curve/HeatMatrix.tsx` 를 대신한다.
 *
 * ── 왜 이 부품부터인가 ──────────────────────────────────────────────────────
 * 0단계 실측: 커브 세 화면이 행렬을 **표가 아니라 `div` 격자**로 짜고 있었고
 * (`curve/credit` 은 표 0개 · 잎 314), 감사의 어긋남 「D 45 · H 32」가 거기 몰려 있었다.
 * `Table` 은 머리와 칸의 정렬을 **열 정의 한 곳**에서 내므로 그 뿌리가 사라진다.
 *
 * ── 그대로 옮긴 규율 (축 A) ─────────────────────────────────────────────────
 *   · **농도 범례를 안 단다** — 코이핀 행렬 둘 어디에도 색 눈금이 없다.
 *   · **못 잰 칸은 `-` 이고 틴트를 안 입는다** — 0 으로 칠하면 「안 움직였다」가 되고 거짓이다.
 *   · **단위는 첫 줄 끝에만** 한 번(`3.632%`).
 *   · 색 토글 셋(`색 없음 · 1D 변화 · 1Y 자리`), 기본 **1D 변화**.
 *   · 「1D 변화」는 **좋/나쁨 4단(분위)**, 「1Y 자리」는 **단색 4단**.
 *
 * ── 셈은 옮기지 않는다 ─────────────────────────────────────────────────────
 * 분위 자르기(`quartileCuts`·`quartileStep`)와 농도 단계(`stepTint`)는
 * `components/curve/heat.ts` 그대로 쓴다 — **토큰 이름을 프롭으로 받는 함수**라
 * 색만 Astryx 쪽으로 갈아 끼우면 된다. 두 번째 판본을 만들면 같은 칸이 두 화면에서
 * 다른 농도로 선다.
 */

import { Button } from '@astryxdesign/core/Button'
import { HStack, StackItem } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { useMemo, useState } from 'react'
import { type Good, quartileCuts, quartileStep, stepTint } from '@/components/curve/heat'
import { Panel } from '../shell/Panel'

export type HeatCell = {
  value: number | null
  text: string
  /** 이 칸을 누르면 켜질 계열. 없으면 **안 눌린다** — 눌리는 척하지 않는다. */
  seriesId?: string
  /** 1D 변화(bp). 「1D 변화」 토글이 읽는다. 없으면 그 칸은 안 칠한다. */
  d1?: number | null
  /** 1년 범위 안의 자리(%). 「1Y 자리」 토글이 읽는다. */
  pct?: number | null
}

const PAINTS = [
  { id: 'none', label: '색 없음' },
  { id: 'd1', label: '1D 변화' },
  { id: 'pct', label: '1Y 자리' },
] as const
type Paint = (typeof PAINTS)[number]['id']

/** 「1Y 자리」의 단색 램프 — 중립색이라 좋/나쁨과 안 섞인다(캐논: 레벨 틴트는 다른 색계단). */
const POSITION_TOKEN = '--color-data-blue-3'
const GOOD_TOKEN = '--color-success'
const BAD_TOKEN = '--color-error'

type Row = Record<string, unknown> & { head: string; cells: readonly (HeatCell | undefined)[] }

export function HeatTable({
  title,
  source,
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
  source?: string
  info?: string
  rowHead?: string
  rowLabels: readonly string[]
  colLabels: readonly string[]
  /** `cells[row][col]`. */
  cells: readonly (readonly HeatCell[])[]
  /** 첫 줄 끝에 **한 번** 붙는 단위(`%`·`bp`). */
  unit?: string
  /** 1D 변화의 좋/나쁨 축. 금리·스프레드는 내리면 좋다. */
  good?: Good
  /** 칸을 누르면 그 계열을 켠다(`seriesId` 가 있는 칸만). */
  onPick?: (seriesId: string) => void
}) {
  const [paint, setPaint] = useState<Paint>('d1')
  const cuts = useMemo(() => quartileCuts(cells.flat().map((c) => c.d1)), [cells])

  const bgOf = (c: HeatCell | undefined): string | undefined => {
    if (!c || c.value == null || paint === 'none') return undefined
    if (paint === 'd1') {
      if (good === 'none' || c.d1 == null || c.d1 === 0) return undefined
      const down = c.d1 < 0
      const isGood = (good === 'down') === down
      return stepTint(quartileStep(Math.abs(c.d1), cuts), isGood ? GOOD_TOKEN : BAD_TOKEN)
    }
    //   「1Y 자리」는 0~100 이라 분위가 아니라 **자리 그대로** 네 단이다.
    if (c.pct == null) return undefined
    return stepTint(Math.min(3, Math.floor(c.pct / 25)), POSITION_TOKEN)
  }

  const data: Row[] = rowLabels.map((head, ri) => ({ head, cells: cells[ri] ?? [] }))

  const columns: TableColumn<Row>[] = [
    {
      key: 'head',
      header: rowHead,
      width: pixel(96),
      renderCell: (r) => <Text type="label">{r.head}</Text>,
    },
    ...colLabels.map((label, ci) => ({
      key: `c${ci}`,
      header: label,
      width: proportional(1, { minWidth: 72 }),
      align: 'center' as const,
      renderCell: (r: Row, _i?: number) => {
        const c = r.cells[ci]
        const none = !c || c.value == null
        const first = data[0]?.head === r.head
        const body = (
          <>
            <Text type="label" hasTabularNumbers color={none ? 'secondary' : 'primary'}>
              {c?.text ?? '-'}
            </Text>
            {first && !none && unit && (
              <Text type="supporting" color="secondary" data-unit="">
                {unit}
              </Text>
            )}
          </>
        )
        const pick = c?.seriesId
        return (
          /*  칸을 **가장자리까지** 칠한다 — 틴트가 맞닿아야 농도가 띠로 읽힌다.
              `style` 은 Astryx 가 보장하는 통로이고 값은 테마 변수다(날 hex 0). */
          <StackItem
            style={{ background: bgOf(c), width: '100%', textAlign: 'center' }}
            data-heat-cell=""
          >
            {pick && onPick ? (
              /*  ⚠ 누를 수 있는 칸은 **버튼**이고 이름표가 있어야 자와 키보드가 닿는다.
                  옛 판은 글자 없는 `button` 이라 접근 이름이 칸의 «수»뿐이었다. */
              <Button
                label={`${r.head} 계열 켜기`}
                variant="ghost"
                size="sm"
                width="100%"
                onClick={() => onPick(pick)}
              >
                {body}
              </Button>
            ) : (
              body
            )}
          </StackItem>
        )
      },
    })),
  ]

  return (
    <Panel
      title={title}
      source={source}
      info={info}
      actions={
        <HStack gap={2} vAlign="center">
          <SegmentedControl
            label="칸 색"
            value={paint}
            onChange={(v) => setPaint(v as Paint)}
          >
            {PAINTS.map((p) => (
              <SegmentedControlItem key={p.id} value={p.id} label={p.label} />
            ))}
          </SegmentedControl>
        </HStack>
      }
    >
      <Table
        data={data}
        columns={columns}
        idKey="head"
        density="compact"
        dividers="grid"
      />
    </Panel>
  )
}
