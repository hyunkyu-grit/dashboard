import { DivergingStack, type StackSeries } from '@/components/charts/DivergingStack'
import { DeltaCell } from '@/components/DeltaCell'
import { investorLabel } from '@/lib/format'
import { EmptyState } from '@/components/EmptyState'
import { Panel, type PanelSpan } from '@/components/Panel'
import type { FlowCumCol, FlowStack } from './_data'

/* 수급 탭의 **발산 스택 패널**과 **누적 표** — 한 벌.
 *
 * ── 왜 올라왔나 (2026-11-09) ──────────────────────────────────────────────────
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 **양을 늘리면 그만임**」으로
 * `flow/daily`(본문 783px 넘침 · 1440×900)가 둘로 갈렸다 — 「오늘 테너별로 누가」(`daily`)와
 * 「기간을 따라 누가」(`period`). 두 화면이 **같은 부품**을 쓰므로 페이지 안에 있던 조각을
 * 탭 뿌리로 올렸다. 화면마다 제 스택 패널을 지으면 같은 그림이 둘이 되고 한쪽만 고쳐진다
 * (`macro/_Spark.tsx` 머리말이 적은 그 사고 — 사삿본이 셋까지 갔다).
 *
 * ⚠ `components/` 로 안 올린 까닭은 `flow/_parts.tsx` 머리말과 같다 — 쓰는 탭이 아직 하나다.
 * ⚠ 자료 입구는 `./_data` 다(`@/lib/flow` 직접 import 금지 — `guards/calc-import.test.ts` ②).
 */

/** 표의 단위 머리 — 수에 단위를 붙이지 않고 열 머리에 둔다. */
export function unitHead(unit: string) {
  return `순매수 (${unit})`
}

export function CumTable({
  title,
  unitLabel,
  cols,
  rows,
  total,
  span,
}: {
  title: string
  span?: PanelSpan
  unitLabel: string
  cols: FlowCumCol[]
  rows: { investor: string; values: (number | null)[] }[]
  total: (number | null)[]
}) {
  return (
    <Panel title={title} source={`${rows.length}분류 · ${unitLabel}`} span={span}>
      <table className="sr-table">
        <thead>
          <tr>
            <th>주체</th>
            {cols.map((c) => (
              <th key={c.id} className="sr-num">
                {c.label} ({unitLabel})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.investor}>
              {/* 열쇠는 원천 열 이름, **보이는 글자는 지도에서** — [OWNER 2026-11-10]
                  「증권사 = 금융투자」. 두 자리에 적으면 한 자리가 낡는다. */}
              <td>{investorLabel(r.investor)}</td>
              {r.values.map((x, i) => (
                /* 순매수는 오르면 좋다 ⇒ good="up". 기본값 'down' 이면 거꾸로 칠해진다. */
                <td key={cols[i]?.id ?? i} className="sr-num">
                  <DeltaCell delta={x} good="up" digits={0} />
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <td className="text-strong">합계</td>
            {total.map((x, i) => (
              <td key={cols[i]?.id ?? i} className="sr-num">
                <DeltaCell delta={x} good="up" digits={0} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
        {cols.map((c) => `${c.label} ${c.from} ~ ${c.to} (${c.days}영업일)`).join(' · ')}
      </p>
    </Panel>
  )
}

export function StackPanel({
  title,
  stack,
  investors,
  unit,
  caption,
  status,
  source,
  height,
  totalLabels,
  span,
  children,
}: {
  title: string
  stack: FlowStack
  investors: string[]
  unit: string
  caption: string
  status?: 'live' | 'partial'
  source: string
  height?: number
  totalLabels?: boolean
  span?: PanelSpan
  /** 같은 자료의 **표** — 그림은 모양이고 표가 기록이라 한 패널에 둔다. */
  children?: React.ReactNode
}) {
  const series: StackSeries[] = investors.map((name, i) => ({
    name: investorLabel(name),
    values: stack.rows.map((r) => r.values[i] ?? null),
  }))
  return (
    <Panel title={title} source={source} status={status} span={span}>
      {stack.rows.length === 0 ? (
        <EmptyState kind="no-data" what={`${stack.from} ~ ${stack.to} 구간에 행이 없습니다`} />
      ) : (
        <DivergingStack
          categories={stack.rows.map((r) => r.label)}
          series={series}
          totals={stack.rows.map((r) => r.total)}
          unit={unit}
          caption={caption}
          height={height}
          totalLabels={totalLabels}
        />
      )}
      {children}
    </Panel>
  )
}
