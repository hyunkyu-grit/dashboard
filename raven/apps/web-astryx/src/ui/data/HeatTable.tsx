'use client'

/* ★ **`apps/web/src/ui` 에서 가져온 사본 (2026-11-16).** 새 앱이 제 키트를 가진다 —
 *   옛 앱은 `:3177` 로 돌고 있어서 거기서 고치면 쓰는 사람 화면이 같이 바뀐다.
 *   가져온 뒤의 수정은 **여기서만** 한다(옛 사본은 그날로 얼어붙는다). */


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
import { HStack } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import { colW, labelWidth } from './cols'
import { TintCell, TintCellBody, TintLegend } from './TintCell'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { signed } from '@/lib/format'
import { CellTipBody } from '../chart/ChartTip'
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
      //   ★ 줄 이름 폭은 **글자가 정한다**(`cols.ts`) — 96 은 「캐피탈채 AA-」(85)를 겨우 담았다.
      width: pixel(labelWidth(data.map((r) => r.head), { header: rowHead })),
      renderCell: (r) => <Text type="label">{r.head}</Text>,
    },
    ...colLabels.map((label, ci) => ({
      key: `c${ci}`,
      /*  ★★★ **단위는 열 머리에 선다** [OWNER 2026-11-30 · R-3]. 앞 판은 **첫 줄
          끝에 한 번만** 붙여서 둘째 줄부터는 단위가 **없었다** — 「units not only
          on the first row」가 가리킨 그 자리다. 머리에 올리면 **모든 줄에** 걸리고,
          `cols.ts::colW(header)` 가 그 글자를 폭에 이미 세고 있다.
          ⚠ 단위가 **열마다 다른** 표(`cal/moef` 의 억원 ↔ 만원)에서도 이 자리가
            맞다 — 출처 줄에 한 번 적으면 그 표는 **거짓말**을 한다. */
      header: unit ? `${label} ${unit}` : label,
      /*  칸 열은 **고르게 나눠 갖는다** — 행렬이라 칸이 같은 폭이어야 눈이 읽는다.
          하한은 머리 글자가 정한다(머리는 접히지도 잘리지도 못한다). */
      width: proportional(1, { minWidth: Math.max(72, colW(label)) }),
      align: 'center' as const,
      renderCell: (r: Row, _i?: number) => {
        const c = r.cells[ci]
        const none = !c || c.value == null
        //   ★ 칸의 생김새는 **공유 부품**이 진다(`TintCell` 머리말 · R-3).
        const body = <TintCellBody text={c?.text ?? '-'} missing={none} />
        const pick = c?.seriesId
        /*  ★ **색이 말하는 수를 커서 아래에 적는다** [OWNER 2026-11-25 2.3]. 칸은 수준
            하나만 글자로 세우고 1D·1년 자리는 **농도 네 단**으로만 서 있었다 — 「얼마나」를
            읽을 길이 없었다.
            머리는 **줄 · 열**(그 칸의 가로 좌표)이고 줄은 단위 붙은 값 셋이다.
            ⚠ 1D 는 **bp** 다(부르는 둘이 변화를 bp 로 싣는다 · 머리말). 수준의 단위는
              표가 들고 있는 `unit` 이다. 말풍선 글자는 칸의 `textContent` 에 안 든다. */
        const tip = {
          head: `${r.head} · ${label}`,
          rows: [
            { name: '수준', value: none ? null : `${c?.text}${unit ?? ''}` },
            ...(c?.d1 == null ? [] : [{ name: '1D', value: `${signed(c.d1, 1)}bp` }]),
            ...(c?.pct == null ? [] : [{ name: '1년 범위 자리', value: `${c.pct.toFixed(1)}%` }]),
          ],
        }
        return (
          /*  ★ 글자는 `body`(=`TintCellBody`)가 들고 이 칸은 **부품을 받는 쪽**이다 —
              누를 수 있는 칸은 그 글자를 `Button` 안에 넣어야 하기 때문이다. 둘을 같이
              넘기면 합집합 타입이 거절한다(`TintCell` 머리말의 그 까닭). */
          <TintCell missing={none} tint={bgOf(c)} tip={<CellTipBody tip={tip} />}>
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
          </TintCell>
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
          {/*  ★★★ **범례가 판 머리에 선다** [OWNER 2026-11-30 · R-3]. 앞 규율은
               「농도 범례를 안 단다」였고(코이핀 실측에서 왔다) 이 결정이 덮었다.
               색 없음일 때는 **안 세운다** — 설명할 농도가 없다. */}
          {paint === 'none' ? null : paint === 'pct' ? (
            <TintLegend single="1Y 자리" />
          ) : (
            <TintLegend good="내림" bad="오름" />
          )}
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
      {/*  ★★★ **흰 틈이 없다** [OWNER 2026-11-30 · R-3]. `dividers="grid"` 는 칸
           사이에 세로 선을 그어 그 1px 이 **흰 틈**이 되고, 그러면 틴트가 맞닿지
           않아 농도가 **띠로 안 읽힌다**. `scan/rv` 의 행렬 둘은 전부터 `'rows'`
           였고 — 같은 격자가 두 가지로 서 있었다. 이쪽을 그쪽에 맞춘다.
           ⚠ `DESIGN_SPEC` §7 의 「칸 사이 1px 흰 틈」은 이 결정이 대체했다. */}
      <Table
        data={data}
        columns={columns}
        idKey="head"
        density="compact"
        dividers="rows"
      />
    </Panel>
  )
}
