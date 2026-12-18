'use client'

import {HStack} from '@astryxdesign/core/HStack'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, signed} from '@/lib/format'
import type {AbsorbRow} from '@/lib/calendar'
import type {AuctionRow} from '@/lib/issuance'
import {PrevDelta} from '../../cal/_fmt'

/* FIX › 대사 가 쓰는 표 둘 — **캘린더에서 옮겨 왔다 (2026-11-23).**
 *
 * ★★★ 원래 자리는 `cal/bok/_Tables.tsx` 와 `cal/moef/_StatsTables.tsx` 였다. 캘린더가
 *   세 탭으로 줄면서 그 두 파일의 **소비자가 이 두 화면만** 남았다 — 쓰지 않는
 *   표 아홉이 캘린더 폴더에 서 있으면 다음 사람이 「캘린더가 아직 그걸 그린다」고 읽는다.
 * ⚠ 응찰률은 원천이 **%** 로 준다(303.0 = 3.03배). **배수로 안 바꾼다** — 바꾸면 v2 와 갈린다.
 * ⚠ 둘 다 **잉크**다 — 대사 화면은 「두 수가 같은가」를 묻고 좋/나쁨을 묻지 않는다.
 */
export type Prev = {delta: number | null; outside1Sd: boolean | null}
type RecentRow = AuctionRow & Record<string, unknown> & {id: string; prevCover: Prev}

type Absorb = AbsorbRow & Record<string, unknown>

function eok<T extends Record<string, unknown>>(
  key: string,
  header: string,
  width: number,
  of: (r: T) => number | null,
): TableColumn<T> {
  return {
    key,
    header,
    width: pixel(width),
    align: 'end',
    renderCell: (r) => {
      const v = of(r)
      return (
        <Text hasTabularNumbers color="secondary">
          {v == null ? MISSING : signed(v, 0)}
        </Text>
      )
    },
  }
}

export function AbsorbTable({rows}: {rows: readonly AbsorbRow[]}) {
  const columns: TableColumn<Absorb>[] = [
    {
      key: 'date',
      header: '일자',
      width: proportional(1, {minWidth: 104}),
      renderCell: (r) => (
        <Text hasTabularNumbers color="secondary">
          {r.date}
        </Text>
      ),
    },
    eok('rp', 'RP매각 억원', 124, (r) => r.rpSellEok),
    eok('acct', '통안계정 억원', 128, (r) => r.msbAccountEok),
    {
      key: 'total',
      header: '흡수 합 억원',
      width: pixel(124),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers>{r.totalEok == null ? MISSING : signed(r.totalEok, 0)}</Text>
      ),
    },
  ]
  return (
    <Table data={rows as Absorb[]} columns={columns} idKey="date" density="compact" dividers="rows" />
  )
}

export function RecentTable({
  rows,
  unit,
  prevRounds,
}: {
  rows: readonly RecentRow[]
  unit: string
  /** 몇 회차를 직전으로 봤나 — **화면이 수를 진다**(덤프가 짧으면 여섯을 못 채운다). */
  prevRounds: number
}) {
  const ink = (
    key: string,
    header: string,
    width: number,
    of: (r: RecentRow) => number | null,
    digits: number,
    muted = false,
  ): TableColumn<RecentRow> => ({
    key,
    header,
    width: pixel(width),
    align: 'end',
    renderCell: (r) => {
      const v = of(r)
      return (
        <Text hasTabularNumbers color={muted ? 'secondary' : undefined}>
          {v == null ? MISSING : signed(v, digits)}
        </Text>
      )
    },
  })

  const columns: TableColumn<RecentRow>[] = [
    {
      key: 'date',
      header: '입찰일',
      width: pixel(104),
      renderCell: (r) => <Text hasTabularNumbers>{r.date}</Text>,
    },
    {
      key: 'tenor',
      header: '만기',
      width: pixel(76),
      renderCell: (r) => <Text>{r.tenor == null ? MISSING : `${r.tenor}년`}</Text>,
    },
    {
      key: 'name',
      header: '종목',
      width: proportional(1, {minWidth: 148}),
      renderCell: (r) => <Text color="secondary">{r.name}</Text>,
    },
    ink('offered', `입찰 (${unit})`, 108, (r) => r.offered, 0, true),
    ink('bid', `응찰 (${unit})`, 108, (r) => r.bid, 0, true),
    ink('bidToCover', '응찰률 %', 96, (r) => r.bidToCover, 1),
    {
      /*  ★ [OWNER 2026-11-17] 「요런거는 **과거대비 강했다 약했다** 표시 해줘야지」.
          같은 만기의 **직전 6회 평균**과의 차다. 1σ 밖이면 글자로 「강함/약함」을 적는다 —
          **색은 안 쓴다**: 응찰이 센 것이 우리에게 좋은지는 포지션이 정하고 이 화면은
          포지션을 모른다(캐논). 1σ 안은 수만 두고 글자를 안 붙인다 — 그 자리는 「또래와
          같다」이고, 거기에 이름을 붙이면 없는 판정을 지어낸다. */
      key: 'coverVs',
      header: `vs 직전 ${prevRounds}회`,
      width: pixel(148),
      align: 'end',
      renderCell: (r) => (
        <HStack gap={1} vAlign="center" hAlign="end">
          <PrevDelta value={r.prevCover.delta} digits={1} />
          {r.prevCover.outside1Sd ? (
            <Text type="supporting" color="secondary">
              {(r.prevCover.delta ?? 0) > 0 ? '강함' : '약함'}
            </Text>
          ) : null}
        </HStack>
      ),
    },
    ink('stopYield', '낙찰금리', 96, (r) => r.stopYield, 3),
    {
      key: 'range',
      header: '최저 ~ 최고',
      width: pixel(152),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers color="secondary">
          {r.lowYield == null || r.highYield == null
            ? MISSING
            : `${signed(r.lowYield, 3)} ~ ${signed(r.highYield, 3)}`}
        </Text>
      ),
    },
    ink('partial', '부분낙찰 %', 104, (r) => r.partial, 1),
  ]
  return (
    <Table
      data={rows as RecentRow[]}
      columns={columns}
      idKey="id"
      density="compact"
      dividers="rows"
      hasHover
    />
  )
}
