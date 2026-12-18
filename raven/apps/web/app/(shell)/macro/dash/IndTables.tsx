'use client'

import { useMemo } from 'react'
import { DataTable, type DataColumn } from '@/components/DataTable'
import type { IndRow } from '@/lib/macro'

/* 경제지표 — **지표(행) × 지역(열)** 두 표(수준 · 직전 발표 대비).
 *
 * ── 어디서 왔나 ───────────────────────────────────────────────────────────────
 * `app/(shell)/macro/global/page.tsx` 에 있던 패널이다. 2026-11-04 에 이리로 옮겼다:
 * 글로벌 화면의 물음은 **「세계 금리가 어디로 가나」**이고 물가·PMI·실업률은 그 물음의 답이
 * 아니라 **옆 화면의 답**이다. 같은 탭에 거시 지표가 두 화면으로 갈려 있던 것을 한쪽으로
 * 모았다 [OWNER 2026-11-03 「합칠 수 있는 거는 합칠까」].
 * ⚠ 자료를 **복사하지 않았다** — 옮겼다. 두 화면에 같은 수를 세우면 한쪽이 반드시 낡는다.
 *
 * ── 손으로 쓴 표를 **표 원시형으로** 바꿨다 ────────────────────────────────────
 * 앞 판은 `global/page.tsx` 안의 사삿 `DataTable`(열 배열을 받아 `<table>` 을 그리는 20줄)이
 * 그렸다. 캐논 규칙 ②가 「표 원시형이 생기면 그걸 쓴다」이고 그 부품은 이미 있다
 * (`components/DataTable.tsx`) ⇒ 옮기면서 갈아 끼웠다. 덤으로 정렬·열 고르개가 생긴다.
 *
 * ── 왜 행이 지표인가 ──────────────────────────────────────────────────────────
 * **한 행 안에서 단위가 하나**이기 때문이다. 행을 지역으로 두면 한 행에 %와 지수가 섞여
 * 어느 축에도 못 올린다(덤프 `IND_COMMON` 머리의 같은 수).
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 수준 표는 **색이 없다**(레벨은 잉크다). 변화 표는 전부 `good='none'` — 물가가 오르는 게
 * 우리에게 좋은지는 **포지션이 말하고 우리는 포지션을 모른다.** 색을 입히면 화면이 없는
 * 판단을 지어낸다(`lib/macro.ts` 머리 ★★).
 * ⚠ 모양은 격자이지만 **틴트를 안 켠다.** 좋/나쁨이 없는 양이라 칠할 색이 원리상 없다 —
 *   켜 두면 「켰는데 안 보인다」로 다음 사람을 속인다(`guards/plain-delta` 의 같은 수).
 */

function regionCols(
  regions: { id: string; label: string }[],
  kind: 'level' | 'delta',
): DataColumn<IndRow>[] {
  return regions.map((rg) =>
    kind === 'level'
      ? {
          id: rg.id,
          header: rg.label,
          accessor: (r: IndRow) => r.cells.find((c) => c.region === rg.id)?.now ?? null,
          align: 'num',
          format: 'level',
          digits: 1,
          width: 9,
        }
      : {
          id: rg.id,
          header: rg.label,
          accessor: (r: IndRow) => r.cells.find((c) => c.region === rg.id)?.chg ?? null,
          align: 'num',
          kind: 'delta',
          /* 물가·PMI·실업률이 오르는 게 우리에게 좋은가 — 포지션이 말한다. 색 없음. */
          good: 'none',
          digits: 1,
          width: 9,
        },
  )
}

export function IndTables({
  regions,
  rows,
}: {
  regions: { id: string; label: string }[]
  rows: IndRow[]
}) {
  const levelCols = useMemo<DataColumn<IndRow>[]>(
    () => [
      {
        id: 'ind',
        header: '지표',
        accessor: (r) => r.label,
        align: 'text',
        width: 18,
        hideable: false,
      },
      { id: 'unit', header: '단위', accessor: (r) => r.unit, align: 'text', width: 6 },
      ...regionCols(regions, 'level'),
    ],
    [regions],
  )
  const chgCols = useMemo<DataColumn<IndRow>[]>(
    () => [
      {
        id: 'ind',
        header: '지표',
        accessor: (r) => r.label,
        align: 'text',
        width: 18,
        hideable: false,
      },
      ...regionCols(regions, 'delta'),
    ],
    [regions],
  )

  return (
    <div className="flex flex-col gap-2">
      <DataTable rows={rows} columns={levelCols} rowId={(r) => r.id} label="경제지표 수준" />
      <p className="sr-eyebrow">직전 발표 대비 — 단위는 위 표와 같다 · 색 없음</p>
      <DataTable
        rows={rows}
        columns={chgCols}
        rowId={(r) => r.id}
        label="경제지표 직전 발표 대비"
        tools={false}
      />
    </div>
  )
}
