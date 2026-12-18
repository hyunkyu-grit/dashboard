'use client'

import {Bar, BarChart, Cell, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis} from 'recharts'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
//  ⚠ 이름이 recharts 의 `Tooltip` 과 부딪친다 — 말풍선 부품은 **별명**으로 들인다.
import {Tooltip as Hint} from '@astryxdesign/core/Tooltip'
import {TipBox, TipNote, TipRow} from '@/src/ui/chart/ChartTip'
import {dotTicks} from '@/src/ui/chart/DotPlot'
import {toneInk} from '@/src/ui/finance/semantics'
import {level, signed} from '@/lib/format'
import {NA, cellText} from '@/lib/calfmt'
import {ToneNum} from './_Tone'
import type {ReleaseRow} from './_buckets'

/* **지난 발표** — 승인 목업 `CAL_Week` 「US Core PCE m/m - Past Releases」.
 *
 * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「`CAL_Week` 「US Core PCE m/m - Past
 *   Releases」는 **쪼갠 판**(왼쪽 묶은 막대 · 오른쪽 표: Release · Actual · Cons. · z ·
 *   3Y bp · 10Y bp)」
 *
 * ── 왜 막대 **옆에** 검은 눈금인가 ──────────────────────────────────────────
 * 목업은 회차마다 **실제를 막대로, 예상을 검은 가로 눈금으로** 그린다. 둘을 나란한 막대
 * 둘로 그리면 「실제가 예상보다 셌나」를 **두 막대의 키를 재서** 알아야 한다 — 눈금이면
 * 막대가 눈금을 넘었는지만 본다. 그래서 눈금 쪽이 묻는 물음에 맞다.
 *
 * ★ 막대 색은 **좋/나쁨이 아니라 방향**이다: 실제 > 예상이면 금리에 불리(빨강), 실제 <
 *   예상이면 유리(초록), 같으면 중립 회색. `toneInk(실제 − 예상, 'down')` 한 지도에서 온다
 *   — 서프라이즈가 위로 나오면 금리가 오르고 그것이 롱에 불리하다(`OWNER_RULES` §2.4).
 *
 * ⚠ **축이 0 에서 시작하지 않는다** — 지표 수준(2.6~3.0%)이라 0 을 넣으면 막대 열둘이
 *   천장에 붙어 차이가 안 보인다. 목업도 그렇게 그렸다(눈금 셋이 2.6·2.8·3.0).
 *   ⇒ 「뜻 없는 큰 머리 수 금지」와 어긋나지 않는다 — 이것은 **수준 그림**이고 막대의
 *     길이가 아니라 **눈금과의 위아래**가 뜻을 진다.
 */

/**
 * **수정 이력 한 줄** — 앞 vintage 를 글자로.
 *
 * [OWNER 2026-12-02] 「Keep the latest vintage and put the revision in the tooltip.」
 * ★ 글자를 **한 자리에서** 짓는다 — 막대 말풍선과 표의 `Release` 칸이 같은 함수를 쓴다.
 *   두 자리에 적으면 같은 사실이 두 꼴로 선다(2026-12-01 에 「N more」 창과 칸의 극성이
 *   갈린 그 사고와 같은 모양).
 * ⚠ 수정이 없으면 `null` 이고 말풍선도 안 붙는다 — 「수정 없음」을 적으면 모든 줄에
 *   아무 뜻 없는 말풍선이 하나씩 붙는다.
 */
function revisedText(r: ReleaseRow): string | null {
  if (r.revised == null || r.revised.length === 0) return null
  const olds = r.revised
    .map((o) => `${o.date} 실제 ${o.actual ?? NA} - 예상 ${o.consensus ?? NA}`)
    .join(' - ')
  return `${r.label} 은 수정됐다 - 선 줄은 마지막 ${r.date} 이고 앞 발표는 ${olds}`
}

/** 막대를 세우는 회차 수 — 목업이 열둘이다. 넘치면 **최근** 쪽을 남긴다. */
const BARS = 12

export function Releases({
  rows,
  unit,
  next,
  chartW,
}: {
  rows: readonly ReleaseRow[]
  /** 그 지표의 단위 글자(`%`·`K`…). 서프라이즈 말풍선이 쓴다. */
  unit: string
  /** 「다음 발표」 한 줄 — 목업의 각주. 없으면 안 적는다. */
  next?: string | null
  /** 막대 쪽의 못 박힌 폭 — 목업의 `579px`. 부르는 쪽이 준다. */
  chartW: number
}) {
  if (rows.length === 0)
    return (
      <Text type="supporting" color="secondary">
        {NA}
      </Text>
    )
  return (
    <HStack gap={3} height="100%" vAlign="stretch">
      {/*  ★ 막대 쪽이 **못 박힌 폭**이고 표가 나머지를 받는다 — 목업의
           `grid-template-columns: 579px 1fr` 가 그 꼴이다.
           ★★★ **키를 `VStack height="100%"` 로 내린다.** `ResponsiveContainer
             height="100%"` 는 **부모의 키가 확정이어야** 그린다 — `StackItem size="fill"`
             만 두면 recharts 가 0 으로 읽고 **svg 를 아예 안 세운다**(실측 2026-12-01:
             이 판의 그림 자리가 0 이었고 표만 섰다. risk `Waterfall.tsx` 머리에 같은
             덫이 적혀 있다). 칠한 점을 세는 자가 그것을 잡았다. */}
      <StackItem>
        <VStack width={chartW} height="100%">
          <ReleaseBars rows={rows.slice(-BARS)} unit={unit} />
        </VStack>
      </StackItem>
      <StackItem size="fill">
        <ReleaseTable rows={[...rows].reverse()} next={next} />
      </StackItem>
    </HStack>
  )
}

/** 실제 막대 + 예상 눈금. 수준 축이라 0 을 안 품는다(위 ⚠). */
function ReleaseBars({rows, unit}: {rows: readonly ReleaseRow[]; unit: string}) {
  const data = rows
    .filter((r) => r.actualNum != null)
    .map((r) => ({
      ...r,
      a: r.actualNum as number,
      c: r.consensusNum,
      /** 서프라이즈 — 색의 근거. `null` 이면 중립이다(모르는 것에 색을 안 입힌다). */
      s: r.consensusNum == null ? null : (r.actualNum as number) - r.consensusNum,
    }))
  if (data.length === 0) return null
  const vals = data.flatMap((d) => [d.a, ...(d.c == null ? [] : [d.c])])
  //   ★ 눈금이 축의 두 끝을 정한다(`dotTicks` 머리말) — 수준이라 0 을 **안 넣는다**.
  const {ticks, digits} = dotTicks(Math.min(...vals), Math.max(...vals))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{top: 10, right: 6, left: 0, bottom: 4}}>
        <XAxis
          dataKey="label"
          interval={1}
          tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={(v: number) => level(v, digits)}
          tick={{fontSize: 11, fill: 'var(--color-text-secondary)'}}
          axisLine={false}
          tickLine={false}
          width={38}
        />
        <Tooltip cursor={false} isAnimationActive={false} content={<BarTip unit={unit} />} />
        <Bar dataKey="a" isAnimationActive={false} radius={[2, 2, 0, 0]} maxBarSize={28}>
          {data.map((d) => (
            <Cell key={d.id} fill={toneInk(d.s, 'down')} fillOpacity={0.85} />
          ))}
        </Bar>
        {/*  **예상 눈금** — 회차마다 검은 가로 막대. 자료 마크이고 기준선이 아니다
            (§2.3 은 σ·평균·띠를 회색으로 하라는 것이고, 예상은 **잰 값**이다). */}
        <Scatter dataKey="c" isAnimationActive={false} shape={<ConsTick />} legendType="none" />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** 예상 눈금 하나 — 막대 폭보다 조금 넓은 납작한 사각. */
function ConsTick(props: {cx?: number; cy?: number}) {
  const {cx, cy} = props
  if (cx == null || cy == null) return null
  const w = 17
  return (
    <rect x={cx - w} y={cy - 1.25} width={w * 2} height={2.5} fill="var(--color-text-primary)" />
  )
}

function BarTip({
  active,
  payload,
  unit,
}: {
  active?: boolean
  payload?: {payload?: ReleaseRow & {s: number | null}}[]
  unit?: string
}) {
  const r = payload?.[0]?.payload
  if (!active || r == null) return null
  const u = unit ? ` ${unit}` : ''
  return (
    <TipBox head={`${r.label} 발표`}>
      <TipRow name="실제" value={r.actual ?? null} />
      <TipRow name="예상" value={r.consensus ?? null} />
      <TipRow name="서프라이즈" value={r.s == null ? null : `${signed(r.s, 2)}${u}`} />
      <TipRow name="국고 3Y" value={r.bp3 == null ? null : `${signed(r.bp3, 1)} bp`} />
      <TipRow name="국고 10Y" value={r.bp10 == null ? null : `${signed(r.bp10, 1)} bp`} />
      <TipNote>막대가 실제 - 검은 눈금이 예상</TipNote>
      {/*  ★ 수정된 회차만 한 줄 더 — 앞 vintage 를 적는다. */}
      {revisedText(r) == null ? null : <TipNote>{revisedText(r) as string}</TipNote>}
    </TipBox>
  )
}

/* 목업의 표 — `Release · Actual · Cons. · z · 3Y bp · 10Y bp`.
 *
 * ★ **단위는 열 머리에** 둔다 [`OWNER_RULES` §3 · 2026-11-30 S3] — 한 표가 열마다 다른
 *   단위를 가지므로 판 제목이나 출처 줄에 한 번 적어서는 안 된다.
 * ★ `z` 는 **색이 없다** [`OWNER_RULES` §2.1] — `good:'none'` 인 양이다(좋/나쁨이 없다).
 *   반응 bp 둘은 색을 받는다(내리면 롱 유리).
 */
function ReleaseTable({rows, next}: {rows: readonly ReleaseRow[]; next?: string | null}) {
  type R = Record<string, unknown>
  const columns: TableColumn<R>[] = [
    {
      key: 'label',
      header: 'Release',
      /*  ★ **정의역이 열 폭을 정한다** — 그런데 여기서 가장 넓은 것은 값(`26-10`)이 아니라
          **열 머리**(`Release`)다. 56 으로 뒀다가 `check_cal_tabs` 가 머리 9px(56→65) ·
          칸 1px(56→57) 가려짐을 잡았다(실측 2026-12-01). 머리까지 품는 수로 올렸다. */
      width: pixel(72),
      renderCell: (r) => {
        const rev = revisedText(r as unknown as ReleaseRow)
        const cell = (
          <Text hasTabularNumbers textWrap="nowrap">
            {String(r.label)}
          </Text>
        )
        //  ★ 수정된 회차는 말풍선이 붙는다 — 줄은 **마지막 vintage 하나**다.
        return rev == null ? cell : <Hint content={rev}>{cell}</Hint>
      },
    },
    {
      key: 'actual',
      /*  ★ **열 머리에 단위를 안 적는다** — 이 표의 값은 **원천 글자 그대로**(`2.9%` ·
          `676K`)라 단위가 **칸 안에** 이미 있다. 머리에 또 적으면 `실제 % … 2.9%` 가 된다.
          `OWNER_RULES` §3(단위는 열 머리에)의 전제는 「칸이 맨 수」인 표이고 여기는 아니다. */
      header: '실제',
      width: proportional(1, {minWidth: 62}),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.actual == null ? 'secondary' : undefined}>
          {(r.actual as string | null) ?? NA}
        </Text>
      ),
    },
    {
      key: 'consensus',
      header: '예상',
      width: proportional(1, {minWidth: 62}),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.consensus == null ? 'secondary' : undefined}
        >
          {(r.consensus as string | null) ?? NA}
        </Text>
      ),
    },
    {
      key: 'z',
      header: 'z',
      width: pixel(52),
      align: 'end',
      /*  ⚠ **색 없음** — z 는 좋/나쁨이 아니다(`OWNER_RULES` §2.1 의 `good:'none'`). */
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.z == null ? 'secondary' : undefined}>
          {cellText(r.z as number | null, 1, true)}
        </Text>
      ),
    },
    {
      key: 'bp3',
      header: '3Y bp',
      width: pixel(66),
      align: 'end',
      renderCell: (r) => (
        <ToneNum
          value={r.bp3 as number | null}
          good="down"
          text={cellText(r.bp3 as number | null, 1, true)}
        />
      ),
    },
    {
      key: 'bp10',
      header: '10Y bp',
      width: pixel(70),
      align: 'end',
      renderCell: (r) => (
        <ToneNum
          value={r.bp10 as number | null}
          good="down"
          text={cellText(r.bp10 as number | null, 1, true)}
        />
      ),
    },
  ]
  return (
    <>
      <Table
        data={rows as unknown as R[]}
        columns={columns}
        idKey="id"
        density="compact"
        dividers="rows"
      />
      {next ? (
        <Text type="supporting" color="secondary">
          {next}
        </Text>
      ) : null}
    </>
  )
}
