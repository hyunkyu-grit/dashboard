/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 `_Sim.tsx` 가 진다(`_book/BookPanel.tsx` 머리).
 *
 * ── 결과 표 하나, 쓰임 둘 ───────────────────────────────────────────────────
 * ⛔⛔ **줄을 열로 두지 않는다 — 2026-11-23.** 옛 판은 `시나리오 × 줄` 이라 열두 줄짜리
 *   북에서 열이 **열다섯**(12 + 합계·헤지·헤지 후)이 되고 1440 패널(1,124px)을 넘었다.
 *   케이스는 **넷으로 묶여 있고** 줄은 열둘까지 는다 ⇒ **케이스를 열, 줄을 행**으로
 *   돌리면 열 수가 원리상 안 는다. 세로로 자라는 것은 패널 몸통이 받는다(허용된 스크롤).
 * ★ 그래서 「성분 × 케이스」와 「줄 × 케이스」가 **같은 표**다 — 같은 물음의 두 쪼개기라
 *   나란히 읽혀야 하고, 두 벌을 지으면 한 벌이 낡는다.
 */
import {Button} from '@astryxdesign/core/Button'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Table, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, signed} from '@/lib/format'
import {ChgCell} from '@/src/ui/data/ChgCell'

export type CaseColumn = {id: string; label: string}

/** 행 하나 — 성분이든 줄이든. `cells` 는 **케이스 순서** 그대로. */
export type ByCaseRow = Record<string, unknown> & {
  id: string
  name: string
  cells: (number | null)[]
  /** 흐리게 — 헤지 후보처럼 「본 북이 아닌」 줄. */
  muted?: boolean
}

export function ByCaseTable({
  rows,
  cases,
  firstHeader,
  onPick,
}: {
  rows: readonly ByCaseRow[]
  cases: readonly CaseColumn[]
  firstHeader: string
  /** 누르면 그 케이스로 「상세」 걸음이 열린다. */
  onPick?: (id: string) => void
}) {
  const columns: TableColumn<ByCaseRow>[] = [
    {
      key: 'name',
      header: firstHeader,
      width: proportional(1.4, {minWidth: 150}),
      renderCell: (r) => <Text color={r.muted ? 'secondary' : undefined}>{r.name}</Text>,
    },
    ...cases.map((c, i) => ({
      key: `c${i}`,
      header: c.label,
      width: proportional(1, {minWidth: 104}),
      align: 'end' as const,
      renderCell: (r: ByCaseRow) => {
        const v = r.cells[i] ?? null
        /*  ★ **% 줄을 안 세운다** [B6 · 2026-12-01] — 이 칸에는 % 의 **밑변이 없다**
         *  (성분·줄 손익이고 그 줄의 명목은 이 표에 안 들어온다). `ofRate={false}` 로
         *  두면 `ChgCell` 이 둘째 줄에 `-` 를 적고, 그러면 **절대도 % 도 색을 못 받는다**
         *  — 오너가 B6 에서 가리킨 하이픈이 여기에도 **서른두 칸** 서 있었다(실측
         *  2026-12-01, 두 줄 북 × 케이스 넷). % 가 없으면 **절대가 색을 받는다**
         *  (`OWNER_RULES` §2.2). 꼭지 이름 이야기는 `_book/PnlTable.tsx::Money` 머리와
         *  `docs/SHARED_QUEUE.md` 「ChgCell: % 의 밑변이 없는 돈 칸」에 있다. */
        return <ChgCell abs={v} absText={v == null ? MISSING : signed(v, 0)} good="up" ofRate />
      },
    })),
  ]
  return (
    <VStack gap={1.5} height="100%">
      {onPick ? (
        <HStack gap={1} wrap="wrap" vAlign="center">
          <Text type="supporting" color="secondary">
            상세로 열기
          </Text>
          {cases.map((c) => (
            <Button
              key={c.id}
              label={c.label}
              variant="ghost"
              size="sm"
              onClick={() => onPick(c.id)}
            />
          ))}
        </HStack>
      ) : null}
      <StackItem size="fill">
        <Table
          data={rows as ByCaseRow[]}
          columns={columns}
          idKey="id"
          density="compact"
          dividers="rows"
          hasHover
        />
      </StackItem>
    </VStack>
  )
}
