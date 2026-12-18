'use client'

import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, level} from '@/lib/format'

/* 계보 표 둘 — 「직전과 값이 같은 계열」 원장.
 *
 * ★★★ `'use client'` 인 까닭: `renderCell` 은 함수라 서버에서 못 넘긴다.
 * ★ 열 · 자릿수 · 글자는 옛 `_RepeatPanel.tsx` 그대로다.
 */
export type RepeatRow = {
  key: string
  label: string
  ticker: string
  prevAt: string | null
  asof: string | null
  now: number | null
  repeatRate: number | null
}

export function RepeatTable({rows}: {rows: readonly RepeatRow[]}) {
  const columns: TableColumn<RepeatRow & Record<string, unknown>>[] = [
    {
      key: 'label',
      header: '계열',
      width: proportional(2),
      renderCell: (r) => <Text>{r.label}</Text>,
    },
    {
      key: 'ticker',
      header: '티커',
      width: pixel(144),
      renderCell: (r) => (
        <Text type="supporting" color="secondary">
          {r.ticker}
        </Text>
      ),
    },
    {
      key: 'prevAt',
      header: '직전 거래일',
      width: pixel(112),
      renderCell: (r) => <Text hasTabularNumbers>{r.prevAt ?? MISSING}</Text>,
    },
    {
      key: 'asof',
      header: '이 날',
      width: pixel(112),
      renderCell: (r) => <Text hasTabularNumbers>{r.asof ?? MISSING}</Text>,
    },
    {
      //   수준은 잉크다 — 색을 입히지 않는다.
      key: 'now',
      header: '두 날의 값',
      width: pixel(112),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{level(r.now, 4)}</Text>,
    },
    {
      key: 'repeatRate',
      header: '평소 중복 비율 (%)',
      width: pixel(144),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers>
          {r.repeatRate == null ? MISSING : level(r.repeatRate * 100, 1)}
        </Text>
      ),
    },
  ]
  return (
    <Table<RepeatRow & Record<string, unknown>>
      data={rows as (RepeatRow & Record<string, unknown>)[]}
      columns={columns}
      idKey="key"
      density="compact"
    />
  )
}
