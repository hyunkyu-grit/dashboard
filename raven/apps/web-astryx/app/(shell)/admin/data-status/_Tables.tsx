'use client'

import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'

/* FIX › 자료 상태 — 표 둘(단위 대사 · 잔량 항등식).
 *
 * ★★ **레벨에는 색이 없다**(옛 `flow/_grid` 의 `kind: 'ink'`). 어긋남도 「우리에게 좋은가」가
 *   아니라 **맞나 틀리나**라 색을 안 입힌다.
 * ⚠ 수 글자는 **서버가** `signed(v, digits)` 로 짓는다 — 이 조각은 세우기만 한다.
 */
type Row<T> = T & Record<string, unknown>

function col<T>(
  key: string,
  header: string,
  width: number,
  pick: (r: T) => string,
  kind: 'text' | 'muted' | 'num' = 'text',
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

/* ── 단위 대사 — 우리 억원 ↔ DB_FI ──────────────────────────────────────── */
export type CrossRow = {
  key: string
  code: string
  name: string
  bal: string
  dbfi: string
  frgn: string
}

export function CrossTable({rows, unit}: {rows: readonly CrossRow[]; unit: string}) {
  return (
    <Table<Row<CrossRow>>
      data={rows as Row<CrossRow>[]}
      idKey="key"
      density="compact"
      columns={[
        col<CrossRow>('code', '종목코드', 136, (r) => r.code),
        col<CrossRow>('name', '채권명', 0, (r) => r.name, 'muted'),
        col<CrossRow>('bal', `우리 대차잔량 (${unit})`, 168, (r) => r.bal, 'num'),
        //   우리 백만원 → 억원 환산이 DB_FI 의 억원과 **같아야 한다**.
        col<CrossRow>('dbfi', `DB_FI (${unit})`, 136, (r) => r.dbfi, 'num'),
        //   「외국인 보유」는 대차의 외국인 몫이 **아니다** — 그 종목의 외국인 보유잔량이다.
        col<CrossRow>('frgn', `외국인 보유 (${unit})`, 160, (r) => r.frgn, 'num'),
      ]}
    />
  )
}

/* ── 잔량 항등식 — 당일 − 전일 = 거래 − 상환 ────────────────────────────── */
export type WorstRow = {
  key: string
  code: string
  date: string
  bal: string
  prev: string
  trade: string
  repay: string
  gap: string
}

export function WorstTable({rows, unit}: {rows: readonly WorstRow[]; unit: string}) {
  return (
    <Table<Row<WorstRow>>
      data={rows as Row<WorstRow>[]}
      idKey="key"
      density="compact"
      columns={[
        col<WorstRow>('code', '종목코드', 136, (r) => r.code),
        col<WorstRow>('date', '일자', 112, (r) => r.date, 'muted'),
        col<WorstRow>('bal', `당일잔량 (${unit})`, 136, (r) => r.bal, 'num'),
        col<WorstRow>('prev', `전일잔량 (${unit})`, 136, (r) => r.prev, 'num'),
        col<WorstRow>('tr', `거래 (${unit})`, 120, (r) => r.trade, 'num'),
        col<WorstRow>('rp', `상환 (${unit})`, 120, (r) => r.repay, 'num'),
        col<WorstRow>('gap', `어긋남 (${unit})`, 128, (r) => r.gap, 'num'),
      ]}
    />
  )
}
